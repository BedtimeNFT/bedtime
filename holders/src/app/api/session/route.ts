import { NextResponse } from "next/server";

import { GateError, readJson } from "@/server/errors";
import { confirmSession } from "@/server/proof";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

export function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: cors });
}

export async function GET(request: Request) {
  const token = new URL(request.url).searchParams.get("token") ?? "";
  return respond(token);
}

export async function POST(request: Request) {
  try {
    const body = (await readJson(request)) as { token?: unknown };
    if (typeof body.token !== "string") {
      throw new GateError("This pass is not valid.", 401);
    }
    return respond(body.token);
  } catch (error) {
    return fail(error);
  }
}

async function respond(token: string) {
  try {
    const pass = await confirmSession(token);
    return NextResponse.json(pass, { headers: cors });
  } catch (error) {
    return fail(error);
  }
}

function fail(error: unknown) {
  if (error instanceof GateError) {
    return NextResponse.json(
      { valid: false, error: error.message },
      { status: error.status, headers: cors },
    );
  }
  console.error(error);
  return NextResponse.json(
    { valid: false, error: "This pass could not be checked. Please try again." },
    { status: 502, headers: cors },
  );
}
