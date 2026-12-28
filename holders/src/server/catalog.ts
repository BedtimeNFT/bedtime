import type { Address } from "viem";

import { COLLECTION_CONTRACTS, type Creation } from "@/lib/creation";
import { balanceOf, ownedTokenIds, type IdSource } from "@/server/ownership";
import { getCreation, mapPool, placeholderCreation } from "@/server/metadata";
import { GateError } from "@/server/errors";

type CacheRow = { at: number; balance: number; source: IdSource; tokens: Creation[] };

const cache = new Map<string, CacheRow>();
const TTL_MS = 30_000;

export async function listCreations(address: Address, fresh = false) {
  const balances = await Promise.all(
    COLLECTION_CONTRACTS.map(async (contract) => {
      try {
        return { contract, balance: await balanceOf(address, contract) };
      } catch (error) {
        console.error(`Balance failed for ${contract}`, error);
        return { contract, balance: 0 };
      }
    }),
  );
  const balance = balances.reduce((sum, row) => sum + row.balance, 0);
  if (balance === 0) {
    return { balance: 0, source: "balance" as const, tokens: [] as Creation[] };
  }

  const key = address.toLowerCase();
  const cached = cache.get(key);
  if (!fresh && cached && Date.now() - cached.at < TTL_MS && cached.balance === balance) {
    return { balance, source: cached.source, tokens: cached.tokens };
  }

  const found: { contract: Address; tokenId: string; source: IdSource }[] = [];
  for (const row of balances) {
    if (row.balance === 0) continue;
    const { tokenIds, source } = await ownedTokenIds(address, row.balance, row.contract);
    for (const tokenId of tokenIds) found.push({ contract: row.contract, tokenId, source });
  }
  if (found.length === 0) {
    throw new GateError(
      "Ethereum says this wallet holds a Creation, but the list could not be loaded. Please try again.",
      502,
    );
  }

  const tokens = await mapPool(found, 6, async (item) => {
    try {
      return await getCreation(item.tokenId, item.contract);
    } catch (error) {
      console.error(`Metadata failed for #${item.tokenId}`, error);
      return placeholderCreation(item.tokenId, item.contract);
    }
  });

  cache.set(key, { at: Date.now(), balance, source: found[0]!.source, tokens });
  return { balance, source: found[0]!.source, tokens };
}
