import { connection } from "next/server";
import { NextResponse } from "next/server";

import { isGlb, MAX_CACHED_GLB_BYTES } from "@/lib/manifest";
import { storeCachedCharacter } from "@/server/builder-assets";
import { clientKey, GateError, rateLimit } from "@/server/errors";
import { confirmSession } from "@/server/proof";

export async function POST(request: Request) {
  await connection();
  try {
    rateLimit(clientKey(request, "builder-cache"), 8);
    const token = request.headers.get("x-bedtime-pass") ?? "";
    const pass = await confirmSession(token);
    const declared = Number(request.headers.get("content-length") || 0);
    if (declared > MAX_CACHED_GLB_BYTES) {
      throw new GateError("This character is too large to store for next time (4 MB limit).", 413);
    }
    const bytes = Buffer.from(await request.arrayBuffer());
    if (bytes.byteLength > MAX_CACHED_GLB_BYTES) {
      throw new GateError("This character is too large to store for next time (4 MB limit).", 413);
    }
    if (!isGlb(bytes)) {
      throw new GateError("That file is not a GLB model.", 400);
    }
    const stored = await storeCachedCharacter(pass.tokenId, bytes);
    return NextResponse.json(stored, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof GateError) {
      return NextResponse.json(
        { saved: false, error: error.message },
        { status: error.status, headers: { "Cache-Control": "no-store" } },
      );
    }
    console.error("builder cache failed", error instanceof Error ? error.message : "unknown");
    return NextResponse.json(
      { saved: false, error: "The character could not be saved for next time." },
      { status: 502, headers: { "Cache-Control": "no-store" } },
    );
  }
}
