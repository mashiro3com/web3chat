"use client";

import { resolveUdName } from "@/app/actions/resolve-ud";
import { resolveEnsAvatar, resolveEnsName } from "@/lib/ens";
import { useQuery } from "@tanstack/react-query";

export interface EnsData {
  name: string | null;
  avatar: string | null;
  udName: string | null;
}

/** 単一アドレスの ENS 名・アバター・UD ドメインを解決するフック */
export function useDisplayName(address: string | null | undefined) {
  return useQuery<EnsData>({
    queryKey: ["display-name", address],
    queryFn: async () => {
      const [name, udName] = await Promise.all([
        resolveEnsName(address!),
        resolveUdName(address!),
      ]);
      const avatar = name ? await resolveEnsAvatar(name) : null;
      return { name, avatar, udName };
    },
    enabled: !!address,
    staleTime: 1000 * 60 * 60,
    gcTime: 1000 * 60 * 60 * 24,
    retry: false,
  });
}

/**
 * 複数アドレスの ENS 名・アバター・UD ドメインを一括解決するフック
 * @returns Record<lowercase_address, EnsData>
 */
export function useDisplayNames(addresses: string[]) {
  return useQuery<Record<string, EnsData>>({
    queryKey: ["display-names", ...addresses.slice().sort()],
    queryFn: async () => {
      const results = await Promise.all(
        addresses.map(async (addr) => {
          const [name, udName] = await Promise.all([
            resolveEnsName(addr),
            resolveUdName(addr),
          ]);
          const avatar = name ? await resolveEnsAvatar(name) : null;
          return [addr.toLowerCase(), { name, avatar, udName }] as const;
        }),
      );
      return Object.fromEntries(results);
    },
    enabled: addresses.length > 0,
    staleTime: 1000 * 60 * 60,
    gcTime: 1000 * 60 * 60 * 24,
    retry: false,
  });
}
