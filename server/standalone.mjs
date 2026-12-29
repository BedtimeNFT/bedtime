// Standalone production server for the Bedtime account API.
// Runs behind Caddy on 127.0.0.1. Browsers authenticate with a bearer token
// (Authorization header); cookies are neither accepted nor issued.
import http from "node:http";
import { createHash, timingSafeEqual } from "node:crypto";

process.env.ACCOUNTS_STANDALONE = "1";
const host = String(process.env.ACCOUNTS_HOST || "").trim();
if (!process.env.BETTER_AUTH_URL && host) process.env.BETTER_AUTH_URL = "https://" + host;
if (!process.env.GAME_JWT_ALG) process.env.GAME_JWT_ALG = "RS256";

const { getConfig } = await import("./config.js");
const { handleAccount, handleGame } = await import("./router.js");
const { getAuth } = await import("./auth.js");
const { getPool, sql } = await import("./db.js");
const { rateLimit } = await import("./rate-limit.js");
const { json } = await import("./http.js");
const { isAllowedOrigin, originOf, siteOrigin } = await import("./origins.js");

const config = getConfig();
if (!config.configured) {
  console.error("Missing configuration: " + config.missing.join(", "));
  process.exit(1);
}
if (!config.authUrl) {
  console.error("Set ACCOUNTS_HOST");
  process.exit(1);
}
const apiOrigin = new URL(config.authUrl).origin;
const port = Number(process.env.API_PORT || 3100);
const MAX_BODY = 512 * 1024;
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

// Only the Better Auth routes the website uses are reachable.
const AUTH_ROUTES = {
  "POST /sign-up/email": { perIp: [10, HOUR] },
  "POST /sign-in/email": { perIp: [15, 5 * MINUTE], perEmail: [10, 15 * MINUTE] },
  "POST /sign-out": {},
  "GET /get-session": {},
  "GET /verify-email": {},
  "GET /reset-password/": {},
  "POST /request-password-reset": { perIp: [5, HOUR], perEmail: [3, HOUR] },
  "POST /reset-password": { perIp: [10, HOUR] },
  "POST /send-verification-email": { perIp: [5, HOUR], perEmail: [3, HOUR] },
};
const GAME_LIMITS = {
  "POST /api/game/login": { perEmail: [10, 15 * MINUTE] },
};

function httpError(status, message) {
  return Object.assign(new Error(message), { status });
}

// Overall per-IP ceiling, kept in memory.
const buckets = new Map();
function overGlobalLimit(ip) {
  const now = Date.now();
  let bucket = buckets.get(ip);
  if (!bucket || bucket.reset <= now) {
    bucket = { count: 0, reset: now + MINUTE };
    buckets.set(ip, bucket);
  }
  bucket.count += 1;
  return bucket.count > Number(process.env.ACCOUNTS_GLOBAL_LIMIT || 300);
}
setInterval(() => {
  const now = Date.now();
  for (const [ip, bucket] of buckets) if (bucket.reset <= now) buckets.delete(ip);
}, MINUTE).unref();

async function cleanup() {
  try {
    await sql("delete from app_rate_limit where reset_at < now() - interval '1 hour'");
    await sql('delete from "session" where "expiresAt" < now()');
    await sql("delete from game_refresh_tokens where expires_at < now() - interval '1 day' or revoked_at < now() - interval '1 day'");
    await sql("delete from mail_outbox where created_at < now() - interval '7 days'");
  } catch (error) {
    console.error("cleanup:", error.message);
  }
}
setInterval(cleanup, HOUR).unref();

function clientAddress(req) {
  // Caddy overwrites X-Forwarded-For, and this process only listens on loopback.
  const forwarded = String(req.headers["x-forwarded-for"] || "").split(",").pop().trim();
  return forwarded || req.socket.remoteAddress || "unknown";
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    if (Number(req.headers["content-length"] || 0) > MAX_BODY) {
      reject(httpError(413, "Request is too large."));
      return;
    }
    const chunks = [];
    let size = 0;
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY) {
        chunks.length = 0;
        reject(httpError(413, "Request is too large."));
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}

function parseJson(text) {
  if (!text) return {};
  let body;
  try {
    body = JSON.parse(text);
  } catch {
    throw httpError(400, "Invalid JSON");
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) throw httpError(400, "Invalid JSON");
  return body;
}

async function enforce(name, rule, ip, email) {
  if (!rule) return;
  const checks = [];
  if (rule.perIp) checks.push([name + ":ip:" + ip, rule.perIp]);
  if (rule.perEmail && email) {
    const digest = createHash("sha256").update(String(email).trim().toLowerCase()).digest("hex").slice(0, 32);
    checks.push([name + ":email:" + digest, rule.perEmail]);
  }
  for (const [key, [limit, windowMs]] of checks) {
    const result = await rateLimit({ key, limit, windowMs });
    if (!result.ok) throw httpError(429, "Too many requests. Try again shortly.");
  }
}

// Turns a redirect target into an absolute URL on an allowed website.
function siteUrl(value, fallbackOrigin, fallbackPath) {
  const raw = String(value || fallbackPath);
  if (raw.startsWith("/") && !raw.startsWith("//") && !raw.includes("\\")) {
    return fallbackOrigin + (raw === "/" ? fallbackPath : raw);
  }
  if (!isAllowedOrigin(originOf(raw))) throw httpError(400, "That redirect address is not allowed.");
  return new URL(raw).toString();
}

async function serveAuth(req, res, url, ip, origin) {
  const sub = url.pathname.slice("/api/auth".length).replace(/\/+$/, "");
  const key = req.method + " " + (/^\/reset-password\/[^/]+$/.test(sub) ? "/reset-password/" : sub);
  const rule = AUTH_ROUTES[key];
  if (!rule) throw httpError(404, "Not found");
  await enforce("auth", { perIp: [60, MINUTE] }, ip);

  const site = origin || siteOrigin();
  let vetted = site;
  let body;
  if (req.method === "POST") {
    body = parseJson(await readBody(req));
    await enforce(sub, rule, ip, body.email);
    delete body.image;
    if (sub === "/sign-up/email") body.name = body.username;
    if (sub === "/sign-up/email" || sub === "/send-verification-email") {
      body.callbackURL = siteUrl(body.callbackURL, site, "/account");
      vetted = originOf(body.callbackURL);
    } else if (sub === "/request-password-reset") {
      body.redirectTo = siteUrl(body.redirectTo, site, "/reset-password");
      vetted = originOf(body.redirectTo);
    } else {
      delete body.callbackURL;
      delete body.redirectTo;
    }
    if (origin && vetted !== origin) throw httpError(400, "That redirect address is not allowed.");
  } else if (sub === "/verify-email" || key === "GET /reset-password/") {
    const fallback = sub === "/verify-email" ? "/account" : "/reset-password";
    const target = siteUrl(url.searchParams.get("callbackURL"), siteOrigin(), fallback);
    url.searchParams.set("callbackURL", target);
    vetted = originOf(target);
  }

  const headers = new Headers({ "x-forwarded-for": ip, "x-bedtime-origin": vetted });
  if (origin) headers.set("origin", origin);
  if (req.headers.authorization) headers.set("authorization", req.headers.authorization);
  if (req.headers["user-agent"]) headers.set("user-agent", req.headers["user-agent"]);
  if (body) headers.set("content-type", "application/json");

  const response = await getAuth().handler(
    new Request(apiOrigin + "/api/auth" + sub + url.search, {
      method: req.method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
      redirect: "manual",
    })
  );
  const payload = Buffer.from(await response.arrayBuffer());
  res.statusCode = response.status;
  for (const name of ["content-type", "location", "set-auth-token", "x-retry-after"]) {
    const value = response.headers.get(name);
    if (value) res.setHeader(name, value);
  }
  res.setHeader("Cache-Control", "no-store");
  res.end(payload);
}

// Admin-only view of test-mode email. Disabled unless ADMIN_MAIL_PASSWORD is set
// and the service is in MAIL_SINK mode.
function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (c) => "&#" + c.charCodeAt(0) + ";");
}
function sameSecret(a, b) {
  const h = (v) => createHash("sha256").update(String(v)).digest();
  return timingSafeEqual(h(a), h(b));
}
async function serveAdminMail(req, res, ip) {
  const password = String(process.env.ADMIN_MAIL_PASSWORD || "");
  if (!config.mailSink || password.length < 24) throw httpError(404, "Not found");
  const page = (status, inner) => {
    res.statusCode = status;
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("Content-Security-Policy", "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'");
    res.end('<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Bedtime test mail</title><body style="font-family:sans-serif;max-width:640px;margin:2em auto;padding:0 1em"><h1>Bedtime test mail</h1>' + inner);
  };
  const form = '<form method="post"><label>Admin password <input type="password" name="password" autocomplete="current-password" required></label> <button>Show links</button></form>';
  if (req.method === "GET") return page(200, form);
  if (req.method !== "POST") throw httpError(405, "Method not allowed");
  await enforce("admin-mail", { perIp: [10, 15 * MINUTE] }, ip);
  const given = new URLSearchParams(await readBody(req)).get("password") || "";
  if (!sameSecret(given, password)) return page(401, "<p>Wrong password.</p>" + form);
  const rows = await sql("select recipient, subject, body_text, created_at from mail_outbox order by id desc limit 50");
  const items = rows.map((row) => {
    const link = (row.body_text.match(/https?:\/\/\S+/) || [""])[0];
    return "<li style=\"margin:1em 0\"><b>" + escapeHtml(row.recipient) + "</b><br>" + escapeHtml(row.subject) +
      " <small>" + escapeHtml(new Date(row.created_at).toISOString()) + "</small><br><a rel=\"noreferrer\" href=\"" + escapeHtml(link) + "\">Open link</a></li>";
  });
  page(200, items.length ? "<ul>" + items.join("") + "</ul>" : "<p>No test emails.</p>");
}

async function handle(req, res) {
  const ip = clientAddress(req);
  const url = new URL(req.url, apiOrigin);
  const path = url.pathname;
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "no-referrer");

  if (path === "/healthz") {
    await sql("select 1");
    return json(res, 200, { ok: true });
  }
  if (path === "/") return json(res, 200, { service: "Bedtime accounts API" });

  // Loopback callers without a forwarded address are local services (the game server).
  const local = !req.headers["x-forwarded-for"];
  if (!local && overGlobalLimit(ip)) throw httpError(429, "Too many requests. Try again shortly.");

  if (path === "/admin/mail") return serveAdminMail(req, res, ip);

  const origin = req.headers.origin || "";
  res.setHeader("Vary", "Origin");
  if (origin) {
    if (!isAllowedOrigin(origin)) throw httpError(403, "Origin not allowed");
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Access-Control-Expose-Headers", "set-auth-token");
    if (req.method === "OPTIONS") {
      res.statusCode = 204;
      res.setHeader("Access-Control-Allow-Methods", "GET,POST,PUT,PATCH,DELETE,OPTIONS");
      res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
      res.setHeader("Access-Control-Max-Age", "600");
      return res.end();
    }
  }

  delete req.headers.cookie;
  delete req.headers["x-real-ip"];
  req.headers["x-forwarded-for"] = ip;
  req.headers["x-forwarded-host"] = new URL(apiOrigin).host;
  req.headers["x-forwarded-proto"] = new URL(apiOrigin).protocol.slice(0, -1);

  if (path.startsWith("/api/auth/")) return serveAuth(req, res, url, ip, origin);

  const handler = path.startsWith("/api/account/")
    ? handleAccount
    : path.startsWith("/api/game/") || path === "/.well-known/jwks.json"
      ? handleGame
      : null;
  if (!handler) throw httpError(404, "Not found");
  req.body = parseJson(await readBody(req));
  await enforce(path, GAME_LIMITS[req.method + " " + path.replace(/\/+$/, "")], ip, req.body.email);
  return handler(req, res);
}

const server = http.createServer((req, res) => {
  handle(req, res).catch((error) => {
    const status = error.status || 500;
    if (status >= 500) console.error(req.method, String(req.url).split("?")[0], error.message);
    if (res.headersSent) return res.end();
    json(res, status, { error: status >= 500 ? "Server error" : error.message }, status === 413 ? { Connection: "close" } : {});
  });
});
server.requestTimeout = 30_000;
server.headersTimeout = 15_000;

await getAuth().$context;
server.listen(port, "127.0.0.1", () => console.log("Bedtime accounts API on 127.0.0.1:" + port + " for " + apiOrigin));
for (const signal of ["SIGTERM", "SIGINT"]) {
  process.on(signal, () => {
    server.close(() => getPool().end().finally(() => process.exit(0)));
    setTimeout(() => process.exit(0), 5000).unref();
  });
}
