import { connection } from "next/server";

import { BEDTIME_CONTRACT } from "@/lib/creation";
import { loadArtwork } from "@/server/artwork";
import { collectionContract } from "@/server/ownership";

export async function GET(request: Request) {
  await connection();
  const params = new URL(request.url).searchParams;
  const uri = params.get("uri") || "";
  const tokenId = params.get("tokenId") || "";
  const wanted = params.get("contract") || (tokenId ? BEDTIME_CONTRACT : undefined);
  let contract: string | undefined;
  if (wanted) {
    try {
      contract = collectionContract(wanted);
    } catch {
      return new Response("That collection is not supported.", { status: 400, headers: { "Cache-Control": "no-store" } });
    }
  }
  if (!uri.startsWith("ipfs://")) {
    return new Response("Bad artwork address", { status: 400, headers: { "Cache-Control": "no-store" } });
  }

  const image = await loadArtwork({
    uri,
    contract,
    tokenId: /^\d{1,10}$/.test(tokenId) ? tokenId : undefined,
  });
  if (!image) {
    return new Response("Artwork unavailable", { status: 404, headers: { "Cache-Control": "no-store" } });
  }
  return image;
}
