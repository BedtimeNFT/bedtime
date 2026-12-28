import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

import type { Creation } from "@/lib/creation";
import { GateError } from "@/server/errors";

const DEV_SECRET = "dev-only-change-me-bedtime-session-secret";

export type PassKind = "challenge" | "session";

export type ChallengeBody = {
  kind: "challenge";
  address: `0x${string}`;
  tokenId: string;
  contract?: string;
  nonce: string;
  domain: string;
  uri: string;
  message: string;
  exp: number;
};

export type SessionBody = {
  kind: "session";
  wallet: `0x${string}`;
  tokenId: string;
  contract?: string;
  name: string;
  image: string;
  imageIpfs: string | null;
  traits: Record<string, string>;
  attributes: Creation["attributes"];
  iat: number;
  exp: number;
};

function secret() {
  const value = process.env.SESSION_SECRET?.trim();
  if (value && value.length >= 16) return value;
  if (process.env.NODE_ENV === "production") {
    throw new GateError(
      "The server is missing SESSION_SECRET, so passes cannot be signed.",
      500,
    );
  }
  return DEV_SECRET;
}

function sign(body: string) {
  return createHmac("sha256", secret()).update(body).digest("base64url");
}

function safeEqual(a: string, b: string) {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

export function seal<T extends { kind: PassKind }>(payload: T) {
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${body}.${sign(body)}`;
}

export function openPass<T extends { kind: PassKind; exp: number }>(
  token: string,
  kind: PassKind,
): T {
  if (!token || token.length > 20_000) {
    throw new GateError(
      kind === "session"
        ? "This pass is not valid."
        : "This sign-in request is not valid.",
      401,
    );
  }
  const dot = token.indexOf(".");
  if (dot <= 0) {
    throw new GateError(
      kind === "session"
        ? "This pass is not valid."
        : "This sign-in request is not valid.",
      401,
    );
  }
  const body = token.slice(0, dot);
  const signature = token.slice(dot + 1);
  if (!safeEqual(signature, sign(body))) {
    throw new GateError(
      kind === "session"
        ? "This pass is not valid."
        : "This sign-in request is not valid.",
      401,
    );
  }

  let payload: T;
  try {
    payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as T;
  } catch {
    throw new GateError(
      kind === "session"
        ? "This pass is not valid."
        : "This sign-in request is not valid.",
      401,
    );
  }

  if (!payload || payload.kind !== kind) {
    throw new GateError(
      kind === "session"
        ? "This pass is not valid."
        : "This sign-in request is not valid.",
      401,
    );
  }

  if (typeof payload.exp !== "number" || payload.exp * 1000 <= Date.now()) {
    throw new GateError(
      kind === "session"
        ? "This pass has expired. Please sign in again from the Bedtime gate."
        : "This sign-in request has expired. Please try again.",
      401,
    );
  }

  return payload;
}

export function newNonce() {
  return randomBytes(16).toString("hex");
}

const usedNonces = new Map<string, number>();

export function consumeNonce(nonce: string, exp: number) {
  const now = Date.now();
  for (const [key, until] of usedNonces) {
    if (until < now) usedNonces.delete(key);
  }
  if (usedNonces.has(nonce)) {
    throw new GateError("This sign-in request was already used. Please try again.", 401);
  }
  usedNonces.set(nonce, exp * 1000);
}

export function sessionTtlSeconds() {
  const parsed = Number(process.env.SESSION_TTL_SECONDS || 900);
  if (!Number.isFinite(parsed) || parsed < 60 || parsed > 3600) return 900;
  return Math.floor(parsed);
}
