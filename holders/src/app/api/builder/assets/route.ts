import { connection } from "next/server";
import { NextResponse } from "next/server";

import { loadBuilderPlan } from "@/server/builder-assets";
import { clientKey, GateError, rateLimit } from "@/server/errors";

export async function GET(request: Request) {
  await connection();
  try {
    rateLimit(clientKey(request, "builder-assets"), 40);
    const token = new URL(request.url).searchParams.get("token") ?? "";
    const plan = await loadBuilderPlan(token);
    return NextResponse.json(plan, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return fail(error);
  }
}

function fail(error: unknown) {
  if (error instanceof GateError) {
    return NextResponse.json(
      { valid: false, error: error.message },
      { status: error.status, headers: { "Cache-Control": "no-store" } },
    );
  }
  console.error("builder assets failed", error instanceof Error ? error.message : "unknown");
  return NextResponse.json(
    { valid: false, error: "The model library could not be opened. Please try again." },
    { status: 502, headers: { "Cache-Control": "no-store" } },
  );
}
