import { before, after, test } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { Wallet } from "ethers";
import pg from "pg";

const PORT = 3011;
const BASE = `http://127.0.0.1:${PORT}`;
const DATABASE_URL = process.env.DATABASE_URL || "postgres://bedtime:bedtime@127.0.0.1:5432/bedtime";

let child;
const jar = new Map();

function storeCookies(response) {
  const raw = response.headers.getSetCookie?.() || [];
  for (const cookie of raw) {
    const [pair] = cookie.split(";");
    const idx = pair.indexOf("=");
    jar.set(pair.slice(0, idx), pair.slice(idx + 1));
  }
}

function cookieHeader() {
  return [...jar.entries()].map(([k, v]) => `${k}=${v}`).join("; ");
}

async function api(path, { method = "GET", body, auth } = {}) {
  const headers = {
    cookie: cookieHeader(),
    "x-forwarded-for": "203.0.113.10",
    origin: BASE,
  };
  if (body) headers["Content-Type"] = "application/json";
  if (auth) headers.Authorization = `Bearer ${auth}`;
  const response = await fetch(`${BASE}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
    redirect: "manual",
  });
  storeCookies(response);
  const text = await response.text();
  let data = {};
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = { text };
  }
  return { status: response.status, data, headers: response.headers };
}

async function waitForServer() {
  for (let i = 0; i < 40; i += 1) {
    try {
      const response = await fetch(`${BASE}/api/account/status`);
      if (response.ok) return;
    } catch {
      // still starting
    }
    await new Promise((resolve) => setTimeout(resolve, 150));
  }
  throw new Error("API did not start");
}

before(async () => {
  const client = new pg.Client({ connectionString: DATABASE_URL });
  await client.connect();
  await client.query("delete from mail_outbox");
  await client.query('delete from "rateLimit"');
  await client.query("delete from app_rate_limit");
  await client.query('delete from "user"');
  await client.end();

  child = spawn("node", ["scripts/dev-api.mjs"], {
    env: {
      ...process.env,
      DATABASE_URL,
      BETTER_AUTH_SECRET: "test-secret-test-secret-test-secret",
      BETTER_AUTH_URL: BASE,
      MAIL_SINK: "1",
      API_PORT: String(PORT),
    },
    stdio: "ignore",
  });
  await waitForServer();
});

after(() => {
  if (child) child.kill("SIGTERM");
});

test("username availability rejects reserved names and accepts a free name", async () => {
  const reserved = await api("/api/account/username?u=admin");
  assert.equal(reserved.data.available, false);
  const free = await api("/api/account/username?u=CloudFox");
  assert.equal(free.data.available, true);
});

test("sign-up requires email, stores lowercase email, and blocks game login until verified", async () => {
  const signup = await api("/api/auth/sign-up/email", {
    method: "POST",
    body: {
      email: "Hero@Example.com",
      password: "password123",
      username: "CloudFox",
      name: "CloudFox",
    },
  });
  assert.equal(signup.status, 200);
  assert.equal(signup.data.user.email, "hero@example.com");
  assert.equal(signup.data.user.username, "CloudFox");

  const taken = await api("/api/account/username?u=cloudfox");
  assert.equal(taken.data.available, false);

  const blocked = await api("/api/game/login", {
    method: "POST",
    body: { email: "HERO@example.com", password: "password123" },
  });
  assert.equal(blocked.status, 403);

  const client = new pg.Client({ connectionString: DATABASE_URL });
  await client.connect();
  const mail = await client.query("select body_text from mail_outbox order by id desc limit 1");
  await client.end();
  const token = /token=([^&\s]+)/.exec(mail.rows[0].body_text)[1];
  const verified = await api(`/api/auth/verify-email?token=${token}`);
  assert.equal(verified.status, 200);

  const login = await api("/api/game/login", {
    method: "POST",
    body: { email: "hero@example.com", password: "password123" },
  });
  assert.equal(login.status, 200);
  assert.equal(login.data.username, "CloudFox");
  const payload = JSON.parse(Buffer.from(login.data.accessToken.split(".")[1], "base64url").toString());
  assert.equal(payload.username, "CloudFox");
  assert.equal(payload.email, undefined);
  assert.equal(payload.faction, null);

  const me = await api("/api/game/me", { auth: login.data.accessToken });
  assert.equal(me.status, 200);
  assert.equal(me.data.profile.username, "CloudFox");
  assert.equal(me.data.profile.email, undefined);
  assert.equal(me.data.profile.faction, null);

  const picked = await api("/api/game/faction", {
    method: "POST",
    auth: login.data.accessToken,
    body: { faction: "mystics" },
  });
  assert.equal(picked.status, 200);
  assert.equal(picked.data.profile.faction, "mystic");

  const changed = await api("/api/game/faction", {
    method: "POST",
    auth: login.data.accessToken,
    body: { faction: "woodlanders" },
  });
  assert.equal(changed.status, 429);

  const meAfter = await api("/api/game/me", { auth: login.data.accessToken });
  assert.equal(meAfter.data.profile.faction, "mystic");

  const created = await api("/api/game/save", {
    method: "PUT",
    auth: login.data.accessToken,
    body: { version: 0, payload: { level: 3 } },
  });
  assert.equal(created.status, 200);
  assert.equal(created.data.version, 1);

  const conflict = await api("/api/game/save", {
    method: "PUT",
    auth: login.data.accessToken,
    body: { version: 0, payload: { level: 4 } },
  });
  assert.equal(conflict.status, 409);

  const jwks = await api("/api/game/jwks");
  assert.equal(jwks.status, 200);
  assert.equal(jwks.data.keys[0].alg, "ES256");
});

test("wallet linking uses a signature and can be unlinked", async () => {
  const signin = await api("/api/auth/sign-in/email", {
    method: "POST",
    body: { email: "hero@example.com", password: "password123" },
  });
  assert.equal(signin.status, 200);

  const wallet = Wallet.createRandom();
  const nonce = await api("/api/account/wallets/nonce", {
    method: "POST",
    body: { address: wallet.address },
  });
  assert.equal(nonce.status, 200);
  assert.match(nonce.data.message, /free signature/);
  const signature = await wallet.signMessage(nonce.data.message);
  const linked = await api("/api/account/wallets", {
    method: "POST",
    body: { message: nonce.data.message, signature },
  });
  assert.equal(linked.status, 200);
  assert.equal(linked.data.wallets.length, 1);

  const unlinked = await api("/api/account/wallets", {
    method: "DELETE",
    body: { address: wallet.address },
  });
  assert.equal(unlinked.status, 200);
  assert.equal(unlinked.data.wallets.length, 0);
});
