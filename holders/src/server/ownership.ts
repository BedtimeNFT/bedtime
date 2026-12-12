import { getAddress, isAddress, parseAbiItem, type Address } from "viem";

import { BEDTIME_CONTRACT, COLLECTION_CONTRACTS } from "@/lib/creation";
import { bedtimeAbi } from "@/server/contract";
import { GateError } from "@/server/errors";
import { client } from "@/server/rpc";

const transferEvent = parseAbiItem(
  "event Transfer(address indexed from, address indexed to, uint256 indexed tokenId)",
);

const LOG_FROM_BLOCK = 15_000_000n;

export function parseAddress(value: unknown): Address {
  if (typeof value !== "string" || !isAddress(value)) {
    throw new GateError("That wallet address is not valid.", 400);
  }
  return getAddress(value);
}

export function parseTokenId(value: unknown): string {
  if (typeof value !== "string" && typeof value !== "number") {
    throw new GateError("That Creation number is not valid.", 400);
  }
  const raw = String(value).trim();
  try {
    if (!/^(\d+|0x[0-9a-fA-F]+)$/.test(raw)) {
      throw new Error("bad id");
    }
    const id = BigInt(raw);
    if (id < 0n || id > 1_000_000n) throw new Error("range");
    return id.toString();
  } catch {
    throw new GateError("That Creation number is not valid.", 400);
  }
}

export async function readCollection() {
  const [name, symbol, totalSupply] = await Promise.all([
    client.readContract({
      address: BEDTIME_CONTRACT,
      abi: bedtimeAbi,
      functionName: "name",
    }),
    client.readContract({
      address: BEDTIME_CONTRACT,
      abi: bedtimeAbi,
      functionName: "symbol",
    }),
    client.readContract({
      address: BEDTIME_CONTRACT,
      abi: bedtimeAbi,
      functionName: "totalSupply",
    }),
  ]);
  return { name, symbol, totalSupply };
}

export async function ownerOf(
  tokenId: string,
  contract: Address = BEDTIME_CONTRACT,
): Promise<Address> {
  try {
    const owner = await client.readContract({
      address: contract,
      abi: bedtimeAbi,
      functionName: "ownerOf",
      args: [BigInt(tokenId)],
    });
    return getAddress(owner);
  } catch {
    throw new GateError("That Creation could not be found on Ethereum.", 404);
  }
}

export function collectionContract(value: string | undefined): Address {
  const wanted = (value || BEDTIME_CONTRACT).toLowerCase();
  const match = COLLECTION_CONTRACTS.find((contract) => contract.toLowerCase() === wanted);
  if (!match) {
    throw new GateError("That collection is not supported.", 400);
  }
  return match;
}

export async function balanceOf(
  address: Address,
  contract: Address = BEDTIME_CONTRACT,
): Promise<number> {
  const balance = await client.readContract({
    address: contract,
    abi: bedtimeAbi,
    functionName: "balanceOf",
    args: [address],
  });
  return Number(balance);
}

async function confirmOwners(address: Address, tokenIds: string[], contract: Address) {
  const unique = [...new Set(tokenIds)];
  const confirmed: string[] = [];
  const chunkSize = 150;
  const wanted = address.toLowerCase();
  for (let index = 0; index < unique.length; index += chunkSize) {
    const chunk = unique.slice(index, index + chunkSize);
    const results = await client.multicall({
      allowFailure: true,
      contracts: chunk.map((tokenId) => ({
        address: contract,
        abi: bedtimeAbi,
        functionName: "ownerOf" as const,
        args: [BigInt(tokenId)] as const,
      })),
    });
    results.forEach((result, resultIndex) => {
      if (
        result.status === "success" &&
        String(result.result).toLowerCase() === wanted
      ) {
        confirmed.push(chunk[resultIndex]!);
      }
    });
  }
  return confirmed.sort((a, b) => Number(a) - Number(b));
}

async function idsFromAlchemy(address: Address, contract: Address): Promise<string[] | null> {
  const key = process.env.ALCHEMY_API_KEY?.trim();
  if (!key) return null;
  const ids: string[] = [];
  let pageKey: string | undefined;
  try {
    for (let page = 0; page < 20; page += 1) {
      const url = new URL(
        `https://eth-mainnet.g.alchemy.com/nft/v3/${key}/getNFTsForOwner`,
      );
      url.searchParams.set("owner", address);
      url.searchParams.append("contractAddresses[]", contract);
      url.searchParams.set("withMetadata", "false");
      url.searchParams.set("pageSize", "100");
      if (pageKey) url.searchParams.set("pageKey", pageKey);
      const response = await fetch(url, { cache: "no-store" });
      if (!response.ok) return null;
      const data = (await response.json()) as {
        ownedNfts?: { tokenId?: string }[];
        pageKey?: string;
      };
      for (const nft of data.ownedNfts ?? []) {
        if (!nft.tokenId) continue;
        try {
          ids.push(parseTokenId(nft.tokenId));
        } catch {
          return null;
        }
      }
      pageKey = data.pageKey;
      if (!pageKey) break;
    }
    return ids;
  } catch {
    return null;
  }
}

async function idsFromLogs(address: Address, contract: Address): Promise<string[] | null> {
  try {
    const [incoming, outgoing] = await Promise.all([
      client.getLogs({
        address: contract,
        event: transferEvent,
        args: { to: address },
        fromBlock: LOG_FROM_BLOCK,
        toBlock: "latest",
      }),
      client.getLogs({
        address: contract,
        event: transferEvent,
        args: { from: address },
        fromBlock: LOG_FROM_BLOCK,
        toBlock: "latest",
      }),
    ]);
    const events = [...incoming, ...outgoing].sort((a, b) => {
      if (a.blockNumber === b.blockNumber) return a.logIndex - b.logIndex;
      return a.blockNumber < b.blockNumber ? -1 : 1;
    });
    const mine = address.toLowerCase();
    const owned = new Set<string>();
    for (const event of events) {
      const tokenId = event.args.tokenId?.toString();
      if (!tokenId) continue;
      if (event.args.from?.toLowerCase() === mine) owned.delete(tokenId);
      if (event.args.to?.toLowerCase() === mine) owned.add(tokenId);
    }
    return [...owned];
  } catch (error) {
    console.error("Bedtime transfer log lookup failed", error);
    return null;
  }
}

async function idsFromScan(address: Address, balance: number, contract: Address) {
  const supply = await client.readContract({
    address: contract,
    abi: bedtimeAbi,
    functionName: "totalSupply",
  });
  const count = Number(supply);
  const chunkSize = 400;
  const chunks: bigint[][] = [];
  for (let index = 0; index < count; index += chunkSize) {
    const chunk: bigint[] = [];
    const end = Math.min(count, index + chunkSize);
    for (let id = index; id < end; id += 1) chunk.push(BigInt(id));
    chunks.push(chunk);
  }

  const found: string[] = [];
  const wanted = address.toLowerCase();
  let cursor = 0;
  const worker = async () => {
    while (cursor < chunks.length && found.length < balance) {
      const chunk = chunks[cursor];
      cursor += 1;
      if (!chunk) return;
      const results = await client.multicall({
        allowFailure: true,
        contracts: chunk.map((tokenId) => ({
          address: contract,
          abi: bedtimeAbi,
          functionName: "ownerOf" as const,
          args: [tokenId] as const,
        })),
      });
      results.forEach((result, index) => {
        if (
          result.status === "success" &&
          String(result.result).toLowerCase() === wanted
        ) {
          found.push(chunk[index]!.toString());
        }
      });
    }
  };
  await Promise.all(
    Array.from({ length: Math.min(4, chunks.length) }, () => worker()),
  );
  return [...new Set(found)].sort((a, b) => Number(a) - Number(b));
}

export type IdSource = "alchemy" | "logs" | "scan";

export async function ownedTokenIds(
  address: Address,
  balance: number,
  contract: Address = BEDTIME_CONTRACT,
) {
  const alchemy = await idsFromAlchemy(address, contract);
  if (alchemy) {
    const confirmed = await confirmOwners(address, alchemy, contract);
    if (confirmed.length >= balance) {
      return { tokenIds: confirmed, source: "alchemy" as const };
    }
  }

  const logs = await idsFromLogs(address, contract);
  if (logs) {
    const confirmed = await confirmOwners(address, logs, contract);
    if (confirmed.length >= balance) {
      return { tokenIds: confirmed, source: "logs" as const };
    }
  }

  const scanned = await idsFromScan(address, balance, contract);
  return { tokenIds: scanned, source: "scan" as const };
}
