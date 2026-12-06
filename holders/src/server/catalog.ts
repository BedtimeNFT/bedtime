import type { Address } from "viem";

import type { Creation } from "@/lib/creation";
import { balanceOf, ownedTokenIds, type IdSource } from "@/server/ownership";
import { getCreation, mapPool, placeholderCreation } from "@/server/metadata";
import { GateError } from "@/server/errors";

type CacheRow = { at: number; balance: number; source: IdSource; tokens: Creation[] };

const cache = new Map<string, CacheRow>();
const TTL_MS = 30_000;

export async function listCreations(address: Address, fresh = false) {
  const balance = await balanceOf(address);
  if (balance === 0) {
    return { balance: 0, source: "balance" as const, tokens: [] as Creation[] };
  }

  const key = address.toLowerCase();
  const cached = cache.get(key);
  if (!fresh && cached && Date.now() - cached.at < TTL_MS && cached.balance === balance) {
    return { balance, source: cached.source, tokens: cached.tokens };
  }

  const { tokenIds, source } = await ownedTokenIds(address, balance);
  if (tokenIds.length === 0) {
    throw new GateError(
      "Ethereum says this wallet holds a Creation, but the list could not be loaded. Please try again.",
      502,
    );
  }

  const tokens = await mapPool(tokenIds, 6, async (tokenId) => {
    try {
      return await getCreation(tokenId);
    } catch (error) {
      console.error(`Metadata failed for #${tokenId}`, error);
      return placeholderCreation(tokenId);
    }
  });

  cache.set(key, { at: Date.now(), balance, source, tokens });
  return { balance, source, tokens };
}
