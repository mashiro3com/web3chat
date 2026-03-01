import { Client, Signer } from "@xmtp/browser-sdk";
import { IdentifierKind, type Identifier } from "@xmtp/wasm-bindings";
import type { WalletClient } from "viem";
import { toBytes } from "viem";

let client: Client | null = null;
let currentAddress: string | null = null;

function createXMTPSigner(walletClient: WalletClient): Signer {
  const address = walletClient.account?.address;
  if (!address) throw new Error("Wallet account not found");

  const identifier: Identifier = {
    identifier: address.toLowerCase(),
    identifierKind: IdentifierKind.Ethereum,
  };

  return {
    type: "EOA",
    getIdentifier: () => identifier,
    signMessage: async (message: string) => {
      try {
        const signature = await walletClient.signMessage({
          message,
          account: walletClient.account!,
        });
        return toBytes(signature);
      } catch (error) {
        console.error("[XMTP Signer] User rejected or failed to sign:", error);
        throw error;
      }
    },
  };
}

export async function initXMTP(walletClient: WalletClient) {
  if (typeof window === "undefined" || typeof indexedDB === "undefined") {
    return null;
  }

  const address = walletClient.account?.address.toLowerCase();
  if (!address) return null;

  if (client && currentAddress === address) {
    return client;
  }

  if (client && currentAddress !== address) {
    resetClient();
  }

  try {
    const signer = createXMTPSigner(walletClient);
    const env =
      (process.env.NEXT_PUBLIC_XMTP_ENV as "dev" | "production") ||
      "production";

    const dbPath = `xmtp-v3-${address}`;

    client = await Client.create(signer, {
      env,
      dbPath,
    });

    currentAddress = address;

    if (process.env.NODE_ENV !== "production") {
      console.log(`[XMTP] Client initialized for ${address} on ${env}`);
    }

    return client;
  } catch (error: any) {
    console.error("[XMTP] Initialization failed:", error);
    client = null;
    currentAddress = null;
    throw error;
  }
}

export const getClient = () => client;

export function resetClient() {
  client = null;
  currentAddress = null;
}
