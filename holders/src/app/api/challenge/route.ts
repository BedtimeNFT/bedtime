import { NextResponse } from "next/server";

import { clientKey, GateError, rateLimit, readJson } from "@/server/errors";
import { requestOrigin } from "@/server/origin";
import { collectionContract, ownerOf, parseAddress, parseTokenId } from "@/server/ownership";
import { createChallenge } from "@/server/proof";

export async function POST(request: Request) {
  try {
    rateLimit(clientKey(request, "challenge"), 20);
    const body = (await readJson(request)) as {
      address?: unknown;
      tokenId?: unknown;
      contract?: unknown;
    };
    const address = parseAddress(body.address);
    const tokenId = parseTokenId(body.tokenId);
    const contract = collectionContract(typeof body.contract === "string" ? body.contract : undefined);
    const owner = await ownerOf(tokenId, contract);
    if (owner !== address) {
      throw new GateError("This wallet does not hold that Creation.", 403);
    }
    const origin = requestOrigin(request);
    const challenge = createChallenge({ address, tokenId, contract, ...origin });
    return NextResponse.json(challenge);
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
    { error: "The sign-in request could not be started. Please try again." },
    { status: 502 },
  );
}
