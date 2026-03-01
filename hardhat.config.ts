import hardhatViem from "@nomicfoundation/hardhat-viem";
import * as dotenv from "dotenv";
import { defineConfig } from "hardhat/config";

dotenv.config({ path: ".env" });
const PRIVATE_KEY = process.env.DEPLOYER_PRIVATE_KEY || "";

export default defineConfig({
  plugins: [hardhatViem],
  solidity: {
    version: "0.8.24",
    settings: {
      optimizer: {
        enabled: true,
        runs: 200,
      },
    },
  },
  networks: {
    polygonAmoy: {
      type: "http",
      url:
        process.env.NEXT_PUBLIC_POLYGON_RPC_URL ||
        "https://rpc-amoy.polygon.technology",
      accounts: PRIVATE_KEY ? [PRIVATE_KEY] : [],

      chainId: 80002,
    },
    polygon: {
      type: "http",
      url: process.env.NEXT_PUBLIC_POLYGON_RPC_URL || "https://polygon-rpc.com",
      chainId: 137,
      accounts: PRIVATE_KEY ? [PRIVATE_KEY] : [],
    },
  },
});
