import { NextResponse } from "next/server";

import { clientKey, GateError, rateLimit, readJson } from "@/server/errors";
import { requestOrigin } from "@/server/origin";
import { proveAndIssue } from "@/server/proof";

export async function POST(request: Request) {
  try {
    rateLimit(clientKey(request, "verify"), 20);
    const body = (await readJson(request)) as {
      challengeToken?: unknown;
      signature?: unknown;
    };
    if (typeof body.challengeToken !== "string" || typeof body.signature !== "string") {
      throw new GateError("The signature could not be read.", 400);
    }
    const origin = requestOrigin(request);
    const result = await proveAndIssue({
      challengeToken: body.challengeToken,
      signature: body.signature,
      ...origin,
    });
    return NextResponse.json({
      valid: true,
      sessionToken: result.sessionToken,
      redirectTo: result.redirectTo,
      nft: result.pass,
    });
  } catch (error) {
    return fail(error);
  }
}

function fail(error: unknown) {
  if (error instanceof GateError) {
    return NextResponse.json(
      { valid: false, error: error.message },
      { status: error.status },
    );
  }
  console.error(error);
  return NextResponse.json(
    { valid: false, error: "Ownership could not be checked. Please try again." },
    { status: 502 },
  );
}
