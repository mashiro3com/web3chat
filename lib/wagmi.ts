import { getDefaultConfig } from "@rainbow-me/rainbowkit";
import { http } from "wagmi";
import { polygon } from "wagmi/chains";

const projectId = process.env.NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID || "";
const polygonRpc = process.env.NEXT_PUBLIC_POLYGON_RPC_URL;

if (!projectId) {
  console.warn("NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID is not set");
}

export const config = getDefaultConfig({
  appName: "Web3Chat",
  projectId,
  chains: [polygon],
  transports: {
    [polygon.id]: polygonRpc ? http(polygonRpc) : http(),
  },
  ssr: true,
});
