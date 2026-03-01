"use client";

import {
  getProfileManagerAddress,
  PROFILE_CONTRACT_CHAIN_ID,
  PROFILE_MANAGER_ABI,
} from "@/lib/contracts";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { parseGwei } from "viem";
import { usePublicClient, useWalletClient } from "wagmi";

/** コントラクトがデプロイされているチェーンのpublicClientを返す */
function useContractPublicClient() {
  return usePublicClient({ chainId: PROFILE_CONTRACT_CHAIN_ID });
}

/** Read a single profile from the contract */
export function useProfile(address: string | null | undefined) {
  const publicClient = useContractPublicClient();
  const contractAddress = getProfileManagerAddress();

  return useQuery({
    queryKey: ["profile", address],
    queryFn: async () => {
      if (!publicClient || !contractAddress || !address) return null;
      const [displayName, avatarUrl] = await publicClient.readContract({
        address: contractAddress,
        abi: PROFILE_MANAGER_ABI,
        functionName: "getProfile",
        args: [address as `0x${string}`],
      });
      return { displayName: displayName || null, avatarUrl: avatarUrl || null };
    },
    enabled: !!address && !!publicClient && !!contractAddress,
    staleTime: 1000 * 60 * 5,
    gcTime: 1000 * 60 * 30,
  });
}

/** Read profiles for multiple addresses at once */
export function useProfiles(addresses: string[]) {
  const publicClient = useContractPublicClient();
  const contractAddress = getProfileManagerAddress();

  return useQuery({
    queryKey: ["profiles", ...addresses.slice().sort()],
    queryFn: async () => {
      if (!publicClient || !contractAddress || addresses.length === 0)
        return {} as Record<
          string,
          { displayName: string | null; avatarUrl: string | null }
        >;

      const [displayNames, avatarUrls] = await publicClient.readContract({
        address: contractAddress,
        abi: PROFILE_MANAGER_ABI,
        functionName: "getProfiles",
        args: [addresses as `0x${string}`[]],
      });

      return Object.fromEntries(
        addresses.map((addr, i) => [
          addr.toLowerCase(),
          {
            displayName: displayNames[i] || null,
            avatarUrl: avatarUrls[i] || null,
          },
        ]),
      ) as Record<string, { displayName: string | null; avatarUrl: string | null }>;
    },
    enabled: addresses.length > 0 && !!publicClient && !!contractAddress,
    staleTime: 1000 * 60 * 5,
    gcTime: 1000 * 60 * 30,
  });
}

/** Update the connected wallet's own profile */
export function useUpdateProfile() {
  const { data: walletClient } = useWalletClient();
  const publicClient = useContractPublicClient();
  const queryClient = useQueryClient();
  const contractAddress = getProfileManagerAddress();

  return useMutation({
    mutationFn: async ({
      displayName,
      avatarUrl,
    }: {
      displayName: string;
      avatarUrl: string;
    }) => {
      if (!walletClient || !publicClient || !contractAddress) {
        throw new Error("Wallet not connected or contract address not set");
      }

      // ウォレットが正しいチェーンに接続されているか確認
      if (walletClient.chain?.id !== PROFILE_CONTRACT_CHAIN_ID) {
        throw new Error(
          `ウォレットを Polygon（チェーンID: ${PROFILE_CONTRACT_CHAIN_ID}）に切り替えてください`,
        );
      }

      const hash = await walletClient.writeContract({
        address: contractAddress,
        abi: PROFILE_MANAGER_ABI,
        functionName: "updateProfile",
        args: [displayName, avatarUrl],
        // Polygon mainnet: ネットワーク混雑時でも通るよう余裕を持たせた値に設定
        maxPriorityFeePerGas: parseGwei("30"),
        maxFeePerGas: parseGwei("300"),
      });
      await publicClient.waitForTransactionReceipt({ hash });
      return hash;
    },
    onSuccess: (_, variables) => {
      if (walletClient?.account?.address) {
        const address = walletClient.account.address;
        // Optimistically update cache so soft navigation shows new data immediately
        queryClient.setQueryData(["profile", address], {
          displayName: variables.displayName || null,
          avatarUrl: variables.avatarUrl || null,
        });
        queryClient.invalidateQueries({
          queryKey: ["profile", address],
        });
        queryClient.invalidateQueries({ queryKey: ["profiles"] });
      }
    },
  });
}
