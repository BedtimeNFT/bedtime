import { Interface, JsonRpcProvider, getAddress } from "ethers";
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

const erc721 = new Interface([
  "function balanceOf(address owner) view returns (uint256)",
  "function ownerOf(uint256 tokenId) view returns (address)",
  "function totalSupply() view returns (uint256)",
  "function tokensOfOwner(address owner) view returns (uint256[])",
]);
const multicall = new Interface([
  "function aggregate3(tuple(address target, bool allowFailure, bytes callData)[] calls) payable returns (tuple(bool success, bytes returnData)[] returnData)",
]);
const MULTICALL3 = "0xcA11bde05977b3631167028862bE2a173976CA11";
const FALLBACK_RPCS = [
  "https://ethereum-rpc.publicnode.com",
  "https://eth.drpc.org",
  "https://rpc.mevblocker.io",
  "https://cloudflare-eth.com",
];
const CACHE_MS = 30_000;
const RESPONSE_TIMEOUT_MS = 18_000;
const SCAN_TIMEOUT_MS = 45_000;
const REQUEST_TIMEOUT_MS = 4_000;

const cache = new Map();
const inflight = new Map();
const unsupported = new Set();
const unavailableUntil = new Map();
let requestId = 0;

function providerUrl() {
  const { rpcUrl, alchemyApiKey } = getConfig();
  return alchemyApiKey
    ? `https://eth-mainnet.g.alchemy.com/v2/${alchemyApiKey}`
    : rpcUrl;
}

function provider() {
  return new JsonRpcProvider(providerUrl(), 1, { staticNetwork: true });
}

function endpoints() {
  return [...new Set([providerUrl(), ...FALLBACK_RPCS])];
}

function safeError(error) {
  return String(error?.shortMessage || error?.message || error)
    .replace(/https?:\/\/\S+/g, "[rpc]")
    .replace(/0x[a-fA-F0-9]{40,}/g, (value) => value.slice(0, 6) + "…" + value.slice(-4))
    .slice(0, 300);
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function reverted(error) {
  return error?.code === "CONTRACT_REVERT";
}

async function call(to, data, deadline) {
  const urls = endpoints();
  const now = Date.now();
  const ordered = [
    ...urls.filter((url) => (unavailableUntil.get(url) || 0) <= now),
    ...urls.filter((url) => (unavailableUntil.get(url) || 0) > now),
  ];
  let lastError = new Error("RPC deadline exceeded");
  for (let attempt = 0; attempt < ordered.length; attempt += 1) {
    const remaining = deadline - Date.now();
    if (remaining <= 0) break;
    const url = ordered[attempt];
    const host = new URL(url).hostname;
    try {
      const response = await fetch(url, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: ++requestId,
          method: "eth_call",
          params: [{ to, data }, "latest"],
        }),
        signal: AbortSignal.timeout(Math.max(1, Math.min(REQUEST_TIMEOUT_MS, remaining))),
      });
      if (!response.ok) throw new Error(`${host}: HTTP ${response.status}`);
      const body = await response.json();
      if (body.error) {
        const message = String(body.error.message || "");
        if (body.error.code === 3 || /execution reverted/i.test(message)) {
          throw Object.assign(new Error("execution reverted"), { code: "CONTRACT_REVERT" });
        }
        throw new Error(`${host}: RPC error ${body.error.code ?? "unknown"}`);
      }
      if (typeof body.result !== "string" || !/^0x[0-9a-fA-F]+$/.test(body.result)) {
        throw new Error(`${host}: empty or invalid RPC result`);
      }
      unavailableUntil.delete(url);
      return body.result;
    } catch (error) {
      if (reverted(error)) throw error;
      lastError = error;
      unavailableUntil.set(url, Date.now() + 15_000);
      console.warn(`NFT RPC attempt failed (${host}): ${safeError(error)}`);
      if (attempt + 1 < ordered.length) await sleep(100 * (attempt + 1));
    }
  }
  throw lastError;
}

async function batch(calls, deadline) {
  const data = multicall.encodeFunctionData("aggregate3", [
    calls.map((item) => ({ ...item, allowFailure: true })),
  ]);
  const [results] = multicall.decodeFunctionResult(
    "aggregate3",
    await call(MULTICALL3, data, deadline)
  );
  if (results.length !== calls.length) throw new Error("Incomplete multicall response");
  return results;
}

function decodeTokenList(data) {
  const [ids] = erc721.decodeFunctionResult("tokensOfOwner", data);
  return Array.from(ids, (id) => id.toString());
}

async function scanOwner(collection, owner, deadline) {
  const contractKey = collection.address.toLowerCase();
  if (!unsupported.has(contractKey)) {
    try {
      const data = await call(
        collection.address,
        erc721.encodeFunctionData("tokensOfOwner", [owner]),
        deadline
      );
      return decodeTokenList(data);
    } catch (error) {
      if (!reverted(error)) throw error;
    }
  }

  const [balanceResult, supplyResult] = await batch(
    [
      { target: collection.address, callData: erc721.encodeFunctionData("balanceOf", [owner]) },
      { target: collection.address, callData: erc721.encodeFunctionData("totalSupply", []) },
    ],
    deadline
  );
  if (!balanceResult.success) throw new Error("balanceOf failed");
  const balance = Number(erc721.decodeFunctionResult("balanceOf", balanceResult.returnData)[0]);
  // Confirm that the contract itself is readable before remembering unsupported enumeration.
  unsupported.add(contractKey);
  if (!balance) return [];
  if (!supplyResult.success) throw new Error("totalSupply failed");
  const supply = Number(erc721.decodeFunctionResult("totalSupply", supplyResult.returnData)[0]);
  if (!Number.isSafeInteger(supply) || supply < 0) throw new Error("Invalid total supply");

  const start = collection.startTokenId ?? 0;
  const end = start + supply;
  const batchSize = 250;
  const found = new Set();
  let next = start;
  let failure = null;

  async function worker() {
    while (next < end && found.size < balance && !failure) {
      const first = next;
      next += batchSize;
      try {
        const calls = [];
        for (let id = first; id < Math.min(end, first + batchSize); id += 1) {
          calls.push({
            target: collection.address,
            callData: erc721.encodeFunctionData("ownerOf", [id]),
          });
        }
        const results = await batch(calls, deadline);
        results.forEach((result, index) => {
          if (!result.success || !result.returnData || result.returnData === "0x") return;
          const [holder] = erc721.decodeFunctionResult("ownerOf", result.returnData);
          if (holder.toLowerCase() === owner.toLowerCase()) found.add(first + index);
        });
      } catch (error) {
        failure ||= error;
      }
    }
  }
  await Promise.all(Array.from({ length: 4 }, worker));
  if (failure && found.size < balance) throw failure;
  if (found.size !== balance) {
    throw new Error(`Incomplete ownership scan: expected ${balance}, found ${found.size}`);
  }
  return [...found].sort((a, b) => a - b).map(String);
}

function trimCache() {
  const now = Date.now();
  for (const [key, entry] of cache) {
    if (entry.expires <= now) cache.delete(key);
  }
  while (cache.size >= 1000) cache.delete(cache.keys().next().value);
}

async function cachedScan(collection, owner) {
  const key = `${providerUrl()}|${collection.address.toLowerCase()}|${owner.toLowerCase()}`;
  const hit = cache.get(key);
  if (hit && hit.expires > Date.now()) return hit.ids;
  if (inflight.has(key)) return inflight.get(key);

  const job = (async () => {
    try {
      const ids = await scanOwner(collection, owner, Date.now() + SCAN_TIMEOUT_MS);
      trimCache();
      cache.set(key, { ids, expires: Date.now() + CACHE_MS });
      return ids;
    } catch (error) {
      console.warn(`NFT lookup failed for ${collection.name}: ${safeError(error)}`);
      throw error;
    } finally {
      inflight.delete(key);
    }
  })();
  inflight.set(key, job);
  return job;
}

export function invalidateWalletNfts(wallet) {
  const suffix = "|" + String(wallet).toLowerCase();
  for (const key of cache.keys()) {
    if (key.toLowerCase().endsWith(suffix)) cache.delete(key);
  }
}

async function readCollection(collection, wallets) {
  const lists = await Promise.all(
    wallets.map(async (wallet) => {
      const owner = getAddress(wallet);
      const ids = await cachedScan(collection, owner);
      return ids.map((tokenId) => ({
        collection: collection.key,
        name: collection.name,
        contract: collection.address,
        tokenId,
        wallet: owner,
      }));
    })
  );
  return lists.flat();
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
        readCollection(collection, unique),
        new Promise((_, reject) => {
          timer = setTimeout(() => reject(new Error("timeout")), RESPONSE_TIMEOUT_MS);
        }),
      ]);
    } catch (error) {
      if (error?.message === "timeout") {
        console.warn(`NFT lookup timed out for ${collection.name}; continuing in background.`);
      }
      warnings.push(`${collection.name} ownership could not be read right now. Try again shortly.`);
      return [];
    } finally {
      clearTimeout(timer);
    }
  };
  try {
    const [creations, companions] = await Promise.all([
      safeRead(COLLECTIONS.creations),
      safeRead(COLLECTIONS.companions),
    ]);

    let islandDeeds = [];
    const deedContract = getConfig().islandDeedContract;
    if (deedContract) {
      try {
        islandDeeds = await readCollection(
          {
            key: "islandDeeds",
            name: "Island deeds",
            address: getAddress(deedContract),
            startTokenId: 0,
          },
          unique
        );
      } catch {
        warnings.push("Island deed reads failed. Check ISLAND_DEED_CONTRACT and ETH_RPC_URL.");
      }
    } else {
      warnings.push(
        "Island deed contract is not configured. Set ISLAND_DEED_CONTRACT to read those NFTs."
      );
    }
    return { creations, companions, islandDeeds, warnings };
  } finally {
    rpc.destroy();
  }
}
