import { getConfig, missingConfigPayload } from "./config.js";
import {
  clientIp,
  handleOptions,
  json,
  methodNotAllowed,
  readJson,
  requireConfigured,
} from "./http.js";
import { rateLimit } from "./rate-limit.js";
import { requireSession } from "./session.js";
import {
  gameProfile,
  loadUser,
  publicUser,
  setFaction,
  setUsername,
  updateProfile,
  usernameAvailable,
} from "./profile.js";
import { FACTIONS, gameFactionId } from "./faction.js";
import { isAllowedOrigin } from "./origins.js";
import { sql } from "./db.js";
import { createWalletNonce, linkWallet, listWallets, unlinkWallet } from "./wallets.js";
import { readOwnedNfts } from "./nfts.js";
import { getAuth, normalizeEmail } from "./auth.js";
import {
  getJwks,
  getPublicKeyPem,
  issueGameTokens,
  readBearer,
  rotateRefreshToken,
  verifyAccessToken,
} from "./game-tokens.js";
import { getSave, putSave } from "./saves.js";

function requestUrl(req) {
  const host = req.headers["x-forwarded-host"] || req.headers.host || "localhost";
  const proto = req.headers["x-forwarded-proto"] || "http";
  return new URL(req.url, `${proto}://${host}`);
}

async function limitOrReject(res, key, limit, windowMs) {
  const result = await rateLimit({ key, limit, windowMs });
  if (!result.ok) {
    json(res, 429, { error: "Too many requests. Try again shortly." });
    return false;
  }
  return true;
}

async function requireGameUser(req, res) {
  const token = readBearer(req);
  if (!token) {
    json(res, 401, { error: "Bearer token required" });
    return null;
  }
  try {
    const payload = await verifyAccessToken(token);
    const user = await loadUser(payload.sub);
    if (!user) {
      json(res, 401, { error: "Unknown player" });
      return null;
    }
    return user;
  } catch {
    json(res, 401, { error: "Invalid or expired token" });
    return null;
  }
}

export async function handleAccount(req, res) {
  if (handleOptions(req, res)) return;
  const url = requestUrl(req);
  const path = url.pathname.replace(/\/+$/, "") || "/";

  if (path === "/api/account/status" && req.method === "GET") {
    const config = getConfig();
    json(res, 200, {
      configured: config.configured,
      missing: config.missing,
      googleEnabled: config.googleEnabled,
      emailEnabled: config.emailEnabled,
      mailSink: config.mailSink,
      islandDeedContractConfigured: Boolean(config.islandDeedContract),
    });
    return;
  }

  if (!requireConfigured(res)) return;

  try {
    if (path === "/api/account/factions" && req.method === "GET") {
      json(res, 200, { factions: FACTIONS });
      return;
    }

    if (path === "/api/account/username" && req.method === "GET") {
      if (!(await limitOrReject(res, `username:${clientIp(req)}`, 40, 60_000))) return;
      const username = url.searchParams.get("u") || "";
      json(res, 200, await usernameAvailable(username));
      return;
    }

    if (path === "/api/account/me" && req.method === "GET") {
      const session = await requireSession(req, res, json);
      if (!session) return;
      const user = await loadUser(session.user.id);
      const wallets = await listWallets(user.id);
      json(res, 200, { user: publicUser(user), wallets });
      return;
    }

    if (path === "/api/account/profile" && req.method === "PATCH") {
      const session = await requireSession(req, res, json);
      if (!session) return;
      if (!(await limitOrReject(res, `profile:${session.user.id}`, 20, 60_000))) return;
      const body = await readJson(req);
      const user = await updateProfile({
        userId: session.user.id,
        displayName: body.displayName,
        avatar: body.avatar,
      });
      json(res, 200, { user: publicUser(user) });
      return;
    }

    if (path === "/api/account/faction" && req.method === "POST") {
      const session = await requireSession(req, res, json);
      if (!session) return;
      if (!(await limitOrReject(res, `faction-set:${session.user.id}`, 8, 60_000))) return;
      const body = await readJson(req);
      const user = await setFaction({
        userId: session.user.id,
        faction: body.faction,
      });
      json(res, 200, { user: publicUser(user) });
      return;
    }

    if (path === "/api/account/username" && req.method === "POST") {
      const session = await requireSession(req, res, json);
      if (!session) return;
      if (!(await limitOrReject(res, `username-set:${session.user.id}`, 8, 60_000))) return;
      const body = await readJson(req);
      const current = await loadUser(session.user.id);
      const user = await setUsername({
        userId: session.user.id,
        username: body.username,
        isChange: Boolean(current.username),
      });
      json(res, 200, { user: publicUser(user) });
      return;
    }

    if (path === "/api/account/wallets/nonce" && req.method === "POST") {
      const session = await requireSession(req, res, json);
      if (!session) return;
      if (!(await limitOrReject(res, `wallet-nonce:${session.user.id}`, 10, 60_000))) return;
      const body = await readJson(req);
      // Wallets compare the SIWE domain with the page the player is on.
      const site =
        getConfig().standalone && isAllowedOrigin(req.headers.origin) ? new URL(req.headers.origin) : url;
      const origin = `${site.protocol}//${site.host}`;
      const nonce = await createWalletNonce({
        userId: session.user.id,
        address: body.address,
        domain: site.host,
        uri: origin,
      });
      json(res, 200, nonce);
      return;
    }

    if (path === "/api/account/wallets" && req.method === "GET") {
      const session = await requireSession(req, res, json);
      if (!session) return;
      json(res, 200, { wallets: await listWallets(session.user.id) });
      return;
    }

    if (path === "/api/account/wallets" && req.method === "POST") {
      const session = await requireSession(req, res, json);
      if (!session) return;
      if (!(await limitOrReject(res, `wallet-link:${session.user.id}`, 10, 60_000))) return;
      const body = await readJson(req);
      const wallets = await linkWallet({
        userId: session.user.id,
        message: body.message,
        signature: body.signature,
      });
      json(res, 200, { wallets });
      return;
    }

    if (path === "/api/account/wallets" && req.method === "DELETE") {
      const session = await requireSession(req, res, json);
      if (!session) return;
      const body = await readJson(req);
      const wallets = await unlinkWallet({
        userId: session.user.id,
        address: body.address,
      });
      json(res, 200, { wallets });
      return;
    }

    if (path === "/api/account/nfts" && req.method === "GET") {
      const session = await requireSession(req, res, json);
      if (!session) return;
      if (!(await limitOrReject(res, `nfts:${session.user.id}`, 12, 60_000))) return;
      const wallets = await listWallets(session.user.id);
      const nfts = await readOwnedNfts(wallets.map((wallet) => wallet.address));
      json(res, 200, nfts);
      return;
    }

    json(res, 404, { error: "Not found" });
  } catch (error) {
    const status = error.status || (error.code === "INVALID_ARGUMENT" ? 400 : 500);
    if (status >= 500 && getConfig().standalone) {
      console.error(`${req.method} ${path}:`, error.message);
      json(res, 500, { error: "Server error" });
      return;
    }
    json(res, status, {
      error: error.code === "INVALID_ARGUMENT" ? "Invalid wallet address or signature." : error.message || "Server error",
      cooldownMs: error.cooldownMs,
    });
  }
}

export async function handleGame(req, res) {
  if (handleOptions(req, res)) return;
  const url = requestUrl(req);
  const path = url.pathname.replace(/\/+$/, "") || "/";

  if ((path === "/api/game/jwks" || path === "/.well-known/jwks.json") && req.method === "GET") {
    if (!getConfig().configured) {
      json(res, 503, missingConfigPayload());
      return;
    }
    json(res, 200, await getJwks(), { "Cache-Control": "public, max-age=60" });
    return;
  }

  if (!requireConfigured(res)) return;

  try {
    if (path === "/api/game/login" && req.method === "POST") {
      if (!(await limitOrReject(res, `game-login:${clientIp(req)}`, 10, 60_000))) return;
      const body = await readJson(req);
      const email = normalizeEmail(body.email);
      const password = String(body.password || "");
      if (!email || !password) {
        json(res, 400, { error: "Email and password are required." });
        return;
      }
      try {
        const signedIn = await getAuth().api.signInEmail({
          body: { email, password },
        });
        // The game only needs its own tokens; drop the website session this created.
        if (signedIn?.token) await sql(`delete from "session" where token = $1`, [signedIn.token]);
      } catch {
        json(res, 401, { error: "Invalid email or password." });
        return;
      }
      const user = await (await import("./db.js")).sqlOne(
        `select * from "user" where lower(email) = $1`,
        [email]
      );
      const tokens = await issueGameTokens(user);
      json(res, 200, tokens);
      return;
    }

    if (path === "/api/game/refresh" && req.method === "POST") {
      if (!(await limitOrReject(res, `game-refresh:${clientIp(req)}`, 20, 60_000))) return;
      const body = await readJson(req);
      const tokens = await rotateRefreshToken(String(body.refreshToken || ""));
      json(res, 200, tokens);
      return;
    }

    if (path === "/api/game/faction" && req.method === "POST") {
      const user = await requireGameUser(req, res);
      if (!user) return;
      if (!(await limitOrReject(res, `game-faction:${user.id}`, 8, 60_000))) return;
      const body = await readJson(req);
      const updated = await setFaction({
        userId: user.id,
        faction: body.faction,
      });
      json(res, 200, { profile: gameProfile(updated) });
      return;
    }

    if (path === "/api/game/me" && req.method === "GET") {
      const user = await requireGameUser(req, res);
      if (!user) return;
      if (!(await limitOrReject(res, `game-me:${user.id}`, 30, 60_000))) return;
      const wallets = await listWallets(user.id);
      const nfts = await readOwnedNfts(wallets.map((wallet) => wallet.address));
      json(res, 200, {
        profile: gameProfile(user),
        wallets: wallets.map((wallet) => wallet.address),
        nfts,
      });
      return;
    }

    if (path === "/api/game/save" && req.method === "GET") {
      const user = await requireGameUser(req, res);
      if (!user) return;
      const slot = url.searchParams.get("slot") || "default";
      const save = await getSave(user.id, slot);
      if (!save) {
        json(res, 404, { error: "No save yet", slot, version: 0 });
        return;
      }
      json(res, 200, save);
      return;
    }

    if (path === "/api/game/save" && req.method === "PUT") {
      const user = await requireGameUser(req, res);
      if (!user) return;
      if (!(await limitOrReject(res, `game-save:${user.id}`, 30, 60_000))) return;
      const body = await readJson(req);
      const save = await putSave({
        userId: user.id,
        slot: body.slot || "default",
        version: body.version,
        payload: body.payload,
      });
      json(res, 200, save);
      return;
    }

    if (path === "/api/game/verify" && req.method === "POST") {
      const body = await readJson(req);
      let payload;
      try {
        payload = await verifyAccessToken(String(body.token || readBearer(req)));
      } catch {
        json(res, 401, { valid: false, error: "Invalid or expired token" });
        return;
      }
      const user = await loadUser(payload.sub);
      if (!user || !user.emailVerified) {
        json(res, 401, { valid: false, error: "Unknown player" });
        return;
      }
      json(res, 200, {
        valid: true,
        sub: user.id,
        username: user.username,
        faction: user.faction || null,
        gameFaction: gameFactionId(user.faction),
        exp: payload.exp,
      });
      return;
    }

    if (path === "/api/game/public-key.pem" && req.method === "GET") {
      const pem = await getPublicKeyPem();
      res.statusCode = 200;
      res.setHeader("Content-Type", "application/x-pem-file");
      res.setHeader("Cache-Control", "public, max-age=60");
      res.end(pem);
      return;
    }

    json(res, 404, { error: "Not found" });
  } catch (error) {
    const status = error.status || (error.code === "INVALID_ARGUMENT" ? 400 : 500);
    if (status >= 500 && getConfig().standalone) {
      console.error(`${req.method} ${path}:`, error.message);
      json(res, 500, { error: "Server error" });
      return;
    }
    json(res, status, {
      error: error.code === "INVALID_ARGUMENT" ? "Invalid wallet address or signature." : error.message || "Server error",
      current: error.current,
    });
  }
}

export async function handleAuth(req, res) {
  if (handleOptions(req, res)) return;
  if (!getConfig().configured) {
    json(res, 503, missingConfigPayload());
    return;
  }
  if (!(await limitOrReject(res, `auth:${clientIp(req)}`, 40, 60_000))) return;
  const { toNodeHandler } = await import("better-auth/node");
  return toNodeHandler(getAuth())(req, res);
}

export { methodNotAllowed };
