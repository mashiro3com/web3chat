/**
 * ProfileManager contract ABI and address helpers.
 * ABI is kept minimal (only functions used by the frontend).
 */

export const PROFILE_MANAGER_ABI = [
  // Read
  {
    name: "getProfile",
    type: "function",
    stateMutability: "view",
    inputs: [{ name: "user", type: "address" }],
    outputs: [
      { name: "displayName", type: "string" },
      { name: "avatarUrl", type: "string" },
    ],
  },
  {
    name: "getProfiles",
    type: "function",
    stateMutability: "view",
    inputs: [{ name: "users", type: "address[]" }],
    outputs: [
      { name: "displayNames", type: "string[]" },
      { name: "avatarUrls", type: "string[]" },
    ],
  },
  // Write
  {
    name: "updateProfile",
    type: "function",
    stateMutability: "nonpayable",
    inputs: [
      { name: "displayName", type: "string" },
      { name: "avatarUrl", type: "string" },
    ],
    outputs: [],
  },
  {
    name: "clearProfile",
    type: "function",
    stateMutability: "nonpayable",
    inputs: [],
    outputs: [],
  },
  // Events
  {
    name: "ProfileUpdated",
    type: "event",
    inputs: [
      { name: "user", type: "address", indexed: true },
      { name: "displayName", type: "string", indexed: false },
      { name: "avatarUrl", type: "string", indexed: false },
    ],
  },
] as const;

export function getProfileManagerAddress(): `0x${string}` | null {
  const addr = process.env.NEXT_PUBLIC_PROFILE_CONTRACT_ADDRESS_POLYGON;
  if (!addr) return null;
  return addr as `0x${string}`;
}

/**
 * コントラクトがデプロイされているチェーンID。
 * NEXT_PUBLIC_PROFILE_CONTRACT_CHAIN_ID が未設定の場合は Polygon mainnet (137) を使用。
 */
export const PROFILE_CONTRACT_CHAIN_ID: number = parseInt(
  process.env.NEXT_PUBLIC_PROFILE_CONTRACT_CHAIN_ID ?? "137",
  10,
);
