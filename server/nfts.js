import { Contract, JsonRpcProvider, getAddress } from "ethers";
import { getConfig } from "./config.js";

export const COLLECTIONS = {
  creations: {
    key: "creations",
    name: "Bedtime Creations",
    address: "0x013bb688d14a14185e218208ba07bb501e367edb",
    startTokenId: 0,
  },
  companions: {
    key: "companions",
    name: "Bedtime Companions",
    address: "0xacbc81fe1f56e4138aa1bc1cf0745d5b52bacab5",
    startTokenId: 1,
  },
};

const ERC721_ABI = [
  "function balanceOf(address owner) view returns (uint256)",
  "function ownerOf(uint256 tokenId) view returns (address)",
  "function totalSupply() view returns (uint256)",
  "function tokensOfOwner(address owner) view returns (uint256[])",
  "function tokenURI(uint256 tokenId) view returns (string)",
];

const MULTICALL_ABI = [
  "function aggregate(tuple(address target, bytes callData)[] calls) view returns (uint256 blockNumber, bytes[] returnData)",
];
const MULTICALL3 = "0xcA11bde05977b3631167028862bE2a173976CA11";

function provider() {
  const { rpcUrl, alchemyApiKey } = getConfig();
  const url = alchemyApiKey
    ? `https://eth-mainnet.g.alchemy.com/v2/${alchemyApiKey}`
    : rpcUrl;
  return new JsonRpcProvider(url, 1, { staticNetwork: true });
}

async function tokensOfOwner(contract, owner) {
  try {
    const ids = await contract.tokensOfOwner(owner);
    return ids.map((id) => id.toString());
  } catch {
    return null;
  }
}

async function scanOwner(providerInstance, collection, owner) {
  const contract = new Contract(collection.address, ERC721_ABI, providerInstance);
  const listed = await tokensOfOwner(contract, owner);
  if (listed) return listed;

  const balance = Number(await contract.balanceOf(owner));
  if (!balance) return [];

  const supply = Number(await contract.totalSupply());
  const start = collection.startTokenId ?? 0;
  const end = start + supply;
  const multicall = new Contract(MULTICALL3, MULTICALL_ABI, providerInstance);
  const found = [];
  const batchSize = 150;

  for (let tokenId = start; tokenId < end && found.length < balance; tokenId += batchSize) {
    const calls = [];
    for (let id = tokenId; id < Math.min(end, tokenId + batchSize); id += 1) {
      calls.push({
        target: collection.address,
        callData: contract.interface.encodeFunctionData("ownerOf", [id]),
      });
    }
    const [, returnData] = await multicall.aggregate(calls);
    returnData.forEach((data, index) => {
      if (!data || data === "0x") return;
      try {
        const [holder] = contract.interface.decodeFunctionResult("ownerOf", data);
        if (holder.toLowerCase() === owner.toLowerCase()) {
          found.push(String(tokenId + index));
        }
      } catch {
        // Burned or nonexistent ids revert; skip them.
      }
    });
  }
  return found;
}

async function readCollection(providerInstance, collection, wallets) {
  const tokens = [];
  for (const wallet of wallets) {
    const owner = getAddress(wallet);
    const ids = await scanOwner(providerInstance, collection, owner);
    for (const tokenId of ids) {
      tokens.push({
        collection: collection.key,
        name: collection.name,
        contract: collection.address,
        tokenId,
        wallet: owner,
      });
    }
  }
  return tokens;
}

export async function readOwnedNfts(wallets) {
  const unique = [...new Set(wallets.map((wallet) => getAddress(wallet)))];
  if (!unique.length) {
    return { creations: [], companions: [], islandDeeds: [], warnings: [] };
  }

  const rpc = provider();
  const warnings = [];
  // A slow or failing RPC must not block sign-in or the profile page.
  const safeRead = async (collection) => {
    let timer;
    try {
      return await Promise.race([
        readCollection(rpc, collection, unique),
        new Promise((_, reject) => {
          timer = setTimeout(() => reject(new Error("timeout")), 12_000);
        }),
      ]);
    } catch {
      warnings.push(`${collection.name} ownership could not be read right now. Try again shortly.`);
      return [];
    } finally {
      clearTimeout(timer);
    }
  };
  const [creations, companions] = await Promise.all([
    safeRead(COLLECTIONS.creations),
    safeRead(COLLECTIONS.companions),
  ]);

  let islandDeeds = [];
  const deedContract = getConfig().islandDeedContract;
  if (deedContract) {
    try {
      islandDeeds = await readCollection(
        rpc,
        {
          key: "islandDeeds",
          name: "Island deeds",
          address: getAddress(deedContract),
          startTokenId: 0,
        },
        unique
      );
    } catch (error) {
      warnings.push("Island deed reads failed. Check ISLAND_DEED_CONTRACT and ETH_RPC_URL.");
    }
  } else {
    warnings.push(
      "Island deed contract is not configured. Set ISLAND_DEED_CONTRACT to read those NFTs."
    );
  }

  rpc.destroy();
  return { creations, companions, islandDeeds, warnings };
}
