import { connection } from "next/server";
import { NextResponse } from "next/server";

import { listCreations } from "@/server/catalog";
import { clientKey, GateError, rateLimit } from "@/server/errors";
import { parseAddress } from "@/server/ownership";

export async function GET(request: Request) {
  await connection();
  try {
    rateLimit(clientKey(request, "nfts"));
    const url = new URL(request.url);
    const address = parseAddress(url.searchParams.get("address"));
    const fresh = url.searchParams.get("fresh") === "1";
    const result = await listCreations(address, fresh);
    return NextResponse.json({ address, ...result });
  } catch (error) {
    return fail(error);
  }
}

function fail(error: unknown) {
  if (error instanceof GateError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }
  console.error(error);
  return NextResponse.json(
    { error: "Ethereum could not be reached just now. Please try again." },
    { status: 502 },
  );
}
