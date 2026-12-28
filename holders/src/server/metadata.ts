import {
  BEDTIME_CONTRACT,
  ipfsToHttp,
  orderedTraits,
  type Creation,
} from "@/lib/creation";
import type { Address } from "viem";
import { bedtimeAbi } from "@/server/contract";
import { GateError } from "@/server/errors";
import { client } from "@/server/rpc";

const cache = new Map<string, Creation>();

type RawAttribute = { trait_type?: unknown; value?: unknown };

function asRecord(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  return value as Record<string, unknown>;
}

async function fetchJson(urls: string[]) {
  let last = "no gateway responded";
  for (const url of urls) {
    try {
      const response = await fetch(url, {
        cache: "no-store",
        signal: AbortSignal.timeout(12_000),
        headers: { accept: "application/json,text/plain,*/*" },
      });
      if (!response.ok) {
        last = `HTTP ${response.status}`;
        continue;
      }
      return (await response.json()) as unknown;
    } catch (error) {
      last = error instanceof Error ? error.message : "fetch failed";
    }
  }
  throw new GateError(`Could not load Creation artwork (${last}).`, 502);
}

export function placeholderCreation(
  tokenId: string,
  contract: Address = BEDTIME_CONTRACT,
): Creation {
  return {
    tokenId,
    contract,
    name: `Bedtime Creation #${tokenId}`,
    image: "",
    imageIpfs: null,
    traits: {},
    attributes: [],
  };
}

export async function getCreation(
  tokenId: string,
  contract: Address = BEDTIME_CONTRACT,
): Promise<Creation> {
  const cacheKey = `${contract}:${tokenId}`;
  const cached = cache.get(cacheKey);
  if (cached) return cached;

  const tokenUri = await client.readContract({
    address: contract,
    abi: bedtimeAbi,
    functionName: "tokenURI",
    args: [BigInt(tokenId)],
  });
  const raw = asRecord(await fetchJson(ipfsToHttp(tokenUri)));
  const attributes = Array.isArray(raw.attributes) ? raw.attributes : [];
  const traits: Record<string, string> = {};
  for (const attribute of attributes) {
    const entry = asRecord(attribute as RawAttribute);
    const traitType = entry.trait_type;
    const value = entry.value;
    if (typeof traitType === "string" && (typeof value === "string" || typeof value === "number")) {
      traits[traitType] = String(value);
    }
  }
  const imageIpfs = typeof raw.image === "string" ? raw.image : null;
  const creation: Creation = {
    tokenId,
    name:
      typeof raw.name === "string" && raw.name.trim()
        ? raw.name
        : `Bedtime Creation #${tokenId}`,
    image: ipfsToHttp(imageIpfs)[0] ?? "",
    contract,
    imageIpfs,
    traits,
    attributes: orderedTraits(traits),
  };
  cache.set(cacheKey, creation);
  return creation;
}

export async function mapPool<T, R>(
  items: T[],
  limit: number,
  fn: (item: T) => Promise<R>,
) {
  const results = new Array<R>(items.length);
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const index = next;
      next += 1;
      results[index] = await fn(items[index]!);
    }
  };
  const workers = Math.min(limit, items.length);
  await Promise.all(Array.from({ length: workers }, () => worker()));
  return results;
}
