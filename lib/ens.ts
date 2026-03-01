import { createPublicClient, http } from "viem";
import { mainnet } from "viem/chains";

// ENS解決専用のMainnetクライアント（パブリックRPC）
const mainnetClient = createPublicClient({
  chain: mainnet,
  transport: http("https://eth.llamarpc.com"),
});

/**
 * Ethereum アドレスから ENS 名を解決する
 * @returns ENS名（例: "vitalik.eth"）またはnull
 */
export async function resolveEnsName(address: string): Promise<string | null> {
  try {
    const name = await mainnetClient.getEnsName({
      address: address as `0x${string}`,
    });
    return name ?? null;
  } catch {
    return null;
  }
}

/**
 * ENS 名からアバター URL を取得する
 * @returns アバターURL またはnull
 */
export async function resolveEnsAvatar(ensName: string): Promise<string | null> {
  try {
    const avatar = await mainnetClient.getEnsAvatar({ name: ensName });
    return avatar ?? null;
  } catch {
    return null;
  }
}
