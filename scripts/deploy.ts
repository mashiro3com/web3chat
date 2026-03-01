import * as dotenv from "dotenv";
import { readFileSync } from "fs";
import { dirname, resolve } from "path";
import { fileURLToPath } from "url";
import { createPublicClient, createWalletClient, http } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { polygon, polygonAmoy } from "viem/chains";

dotenv.config({ path: ".env" });

const __dirname = dirname(fileURLToPath(import.meta.url));

const networkName = process.env.HARDHAT_NETWORK ?? "polygonAmoy";
const chain = networkName === "polygon" ? polygon : polygonAmoy;
// Use network-specific RPC (never mix mainnet/testnet)
const rpcUrl =
  networkName === "polygon"
    ? process.env.NEXT_PUBLIC_POLYGON_RPC_URL || "https://polygon-rpc.com"
    : "https://rpc-amoy.polygon.technology";

const rawKey = process.env.DEPLOYER_PRIVATE_KEY;
if (!rawKey) {
  console.error("Error: DEPLOYER_PRIVATE_KEY not set in .env");
  process.exit(1);
}
const privateKey = (
  rawKey.startsWith("0x") ? rawKey : `0x${rawKey}`
) as `0x${string}`;

const account = privateKeyToAccount(privateKey);

const publicClient = createPublicClient({ chain, transport: http(rpcUrl) });
const walletClient = createWalletClient({
  account,
  chain,
  transport: http(rpcUrl),
});

// Load compiled artifact
const artifactPath = resolve(
  __dirname,
  "../artifacts/contracts/ProfileManager.sol/ProfileManager.json",
);
const artifact = JSON.parse(readFileSync(artifactPath, "utf-8"));

async function main() {
  console.log(`Deploying ProfileManager to ${chain.name}...`);
  console.log(`Deployer: ${account.address}`);

  const balance = await publicClient.getBalance({ address: account.address });
  console.log(`Balance: ${Number(balance) / 1e18} POL`);

  // Get current gas price from network and use it directly (legacy tx)
  const gasPrice = await publicClient.getGasPrice();
  console.log(`Gas price: ${Number(gasPrice) / 1e9} gwei`);

  const hash = await walletClient.deployContract({
    abi: artifact.abi,
    bytecode: artifact.bytecode,
    gasPrice,
  });

  console.log(`Transaction: ${hash}`);
  console.log("Waiting for confirmation...");

  const receipt = await publicClient.waitForTransactionReceipt({ hash });
  const contractAddress = receipt.contractAddress;

  console.log(`\nProfileManager deployed to: ${contractAddress}`);
  console.log(
    `\nAdd to .env:\nNEXT_PUBLIC_PROFILE_CONTRACT_ADDRESS_POLYGON=${contractAddress}`,
  );
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
