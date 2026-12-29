import { before, after, test } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { Wallet } from "ethers";
import { importSPKI, jwtVerify } from "jose";
import pg from "pg";

const PORT = 3012;
const BASE = "http://127.0.0.1:" + PORT;
const SITE = "https://bedtime-abc123-bedtime-creations.vercel.app";
const DATABASE_URL = process.env.DATABASE_URL || "postgres://bedtime:bedtime@127.0.0.1:5432/bedtime";
const id = randomBytes(3).toString("hex");
const email = "solo" + id + "@example.com";
const username = "Solo" + id;
let child;
let db;

async function api(path, { method = "GET", body, auth, origin = SITE, headers = {} } = {}) {
  const h = { "x-forwarded-for": "203.0.113.20", ...headers };
  if (origin) h.origin = origin;
  if (body) h["Content-Type"] = "application/json";
  if (auth) h.Authorization = "Bearer " + auth;
  const response = await fetch(path.startsWith("http") ? path : BASE + path, {
    method, headers: h, body: body ? JSON.stringify(body) : undefined, redirect: "manual",
  });
  const text = await response.text();
  let data;
  try { data = JSON.parse(text); } catch { data = text; }
  return { status: response.status, data, headers: response.headers };
}
async function lastLink() {
  const { rows } = await db.query("select body_text from mail_outbox where recipient = $1 order by id desc limit 1", [email]);
  return rows[0].body_text.match(/https?:\/\/\S+/)[0];
}

before(async () => {
  db = new pg.Client({ connectionString: DATABASE_URL });
  await db.connect();
  await db.query("delete from app_rate_limit where key like '%203.0.113.20%'");
  await db.query('delete from "rateLimit" where key like \'%203.0.113.20%\'');
  child = spawn("node", ["server/standalone.mjs"], {
    env: { ...process.env, DATABASE_URL, BETTER_AUTH_SECRET: "test-secret-test-secret-test-secret", BETTER_AUTH_URL: BASE, MAIL_SINK: "1", RESEND_API_KEY: "", API_PORT: String(PORT) },
    stdio: "ignore",
  });
  for (let i = 0; i < 60; i += 1) {
    try { if ((await fetch(BASE + "/healthz")).ok) return; } catch {}
    await new Promise((r) => setTimeout(r, 150));
  }
  throw new Error("API did not start");
});
after(async () => {
  child?.kill("SIGTERM");
  await db.query('delete from "user" where email = $1', [email]);
  await db.query("delete from mail_outbox where recipient = $1", [email]);
  await db.end();
});

test("CORS allows only known sites", async () => {
  const ok = await api("/api/account/me", { method: "OPTIONS" });
  assert.equal(ok.status, 204);
  assert.equal(ok.headers.get("access-control-allow-origin"), SITE);
  assert.equal(ok.headers.get("access-control-allow-credentials"), null);
  for (const origin of ["https://evil.example", "https://evil.vercel.app"]) {
    const bad = await api("/api/account/status", { origin });
    assert.equal(bad.status, 403);
    assert.equal(bad.headers.get("access-control-allow-origin"), null);
  }
  assert.equal((await api("/api/auth/update-user", { method: "POST", body: {} })).status, 404);
  assert.equal((await api("/admin/mail", { origin: "" })).status, 404);
});

test("bearer flow, RS256 game tokens and password reset", async () => {
  const signup = await api("/api/auth/sign-up/email", { method: "POST", body: { email, password: "password123", username, callbackURL: SITE + "/account" } });
  assert.equal(signup.status, 200, JSON.stringify(signup.data));
  assert.equal(signup.headers.get("set-cookie"), null);
  const token = signup.headers.get("set-auth-token");
  assert.ok(token);
  assert.equal((await api("/api/account/me", { auth: token })).data.user.username, username);
  assert.equal((await api("/api/account/me", { auth: signup.data.token })).status, 401);

  const verified = await api(await lastLink(), { origin: "" });
  assert.equal(verified.status, 302);
  assert.equal(verified.headers.get("location"), SITE + "/account");

  const wallet = Wallet.createRandom();
  const nonce = await api("/api/account/wallets/nonce", { method: "POST", auth: token, body: { address: wallet.address } });
  assert.ok(nonce.data.message.startsWith(new URL(SITE).host + " "));

  const login = await api("/api/game/login", { method: "POST", origin: "", body: { email, password: "password123" } });
  assert.equal(login.status, 200);
  const pem = (await api("/api/game/public-key.pem", { origin: "" })).data;
  const { payload } = await jwtVerify(login.data.accessToken, await importSPKI(pem, "RS256"), { audience: "bedtime-game" });
  assert.equal(payload.username, username);
  await api("/api/game/faction", { method: "POST", origin: "", auth: login.data.accessToken, body: { faction: "mystic" } });
  const check = await api("/api/game/verify", { method: "POST", origin: "", body: { token: login.data.accessToken } });
  assert.equal(check.data.gameFaction, "Mystics");
  assert.equal((await api("/api/game/verify", { method: "POST", origin: "", body: { token: "nope" } })).status, 401);

  const evil = await api("/api/auth/request-password-reset", { method: "POST", body: { email, redirectTo: "https://evil.example/x" } });
  assert.equal(evil.status, 400);
  const ask = await api("/api/auth/request-password-reset", { method: "POST", body: { email, redirectTo: SITE + "/reset-password" } });
  assert.equal(ask.status, 200, JSON.stringify(ask.data));
  const hop = await api(await lastLink(), { origin: "" });
  const target = new URL(hop.headers.get("location"));
  assert.equal(target.origin + target.pathname, SITE + "/reset-password");
  const reset = await api("/api/auth/reset-password", { method: "POST", body: { token: target.searchParams.get("token"), newPassword: "password456" } });
  assert.equal(reset.status, 200, JSON.stringify(reset.data));
  assert.equal((await api("/api/account/me", { auth: token })).status, 401);
  assert.equal((await api("/api/game/refresh", { method: "POST", origin: "", body: { refreshToken: login.data.refreshToken } })).status, 401);

  const again = await api("/api/auth/sign-in/email", { method: "POST", body: { email, password: "password456" } });
  const next = again.headers.get("set-auth-token");
  assert.equal((await api("/api/auth/sign-out", { method: "POST", auth: next, body: {} })).status, 200);
  assert.equal((await api("/api/account/me", { auth: next })).status, 401);
});
