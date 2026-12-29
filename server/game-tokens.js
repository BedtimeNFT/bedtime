import { createHash, randomBytes } from "node:crypto";
import { exportJWK, generateKeyPair, importJWK, SignJWT, jwtVerify } from "jose";
import { sql, sqlOne } from "./db.js";
const ACCESS_TTL_SEC = 15 * 60;
const REFRESH_TTL_MS = 30 * 24 * 60 * 60 * 1000;

function hashToken(token) {
  return createHash("sha256").update(token).digest("hex");
}

async function loadOrCreateKey() {
  const existing = await sqlOne(
    `select kid, public_jwk, private_jwk from game_signing_keys
     where retired_at is null
     order by created_at desc
     limit 1`
  );
  if (existing) return existing;

  const { publicKey, privateKey } = await generateKeyPair("ES256", { extractable: true });
  const kid = randomBytes(8).toString("hex");
  const publicJwk = await exportJWK(publicKey);
  const privateJwk = await exportJWK(privateKey);
  publicJwk.kid = kid;
  publicJwk.use = "sig";
  publicJwk.alg = "ES256";
  privateJwk.kid = kid;
  privateJwk.alg = "ES256";
  await sql(
    `insert into game_signing_keys (id, kid, public_jwk, private_jwk)
     values ($1, $2, $3::jsonb, $4::jsonb)
     on conflict (kid) do nothing`,
    [randomBytes(12).toString("hex"), kid, JSON.stringify(publicJwk), JSON.stringify(privateJwk)]
  );
  return (
    (await sqlOne(
      `select kid, public_jwk, private_jwk from game_signing_keys
       where retired_at is null order by created_at desc limit 1`
    )) || { kid, public_jwk: publicJwk, private_jwk: privateJwk }
  );
}

export async function getJwks() {
  const rows = await sql(
    `select public_jwk from game_signing_keys where retired_at is null order by created_at desc`
  );
  if (!rows.length) {
    const created = await loadOrCreateKey();
    return { keys: [created.public_jwk] };
  }
  return { keys: rows.map((row) => row.public_jwk) };
}

export async function issueGameTokens(user) {
  if (!user.emailVerified) {
    const error = new Error("Verify your email before logging into the game.");
    error.status = 403;
    error.code = "EMAIL_NOT_VERIFIED";
    throw error;
  }
  if (!user.username) {
    const error = new Error("Pick a username before logging into the game.");
    error.status = 403;
    error.code = "USERNAME_REQUIRED";
    throw error;
  }

  const key = await loadOrCreateKey();
  const privateKey = await importJWK(key.private_jwk, "ES256");
  const issuer = "https://bedtimecreations.com";
  const accessToken = await new SignJWT({
    username: user.username,
    emailVerified: true,
    faction: user.faction || null,
  })
    .setProtectedHeader({ alg: "ES256", kid: key.kid, typ: "JWT" })
    .setSubject(user.id)
    .setIssuer(issuer)
    .setAudience("bedtime-game")
    .setIssuedAt()
    .setExpirationTime(`${ACCESS_TTL_SEC}s`)
    .sign(privateKey);

  const refreshToken = randomBytes(32).toString("base64url");
  await sql(
    `insert into game_refresh_tokens (id, user_id, token_hash, expires_at)
     values ($1, $2, $3, $4)`,
    [
      randomBytes(12).toString("hex"),
      user.id,
      hashToken(refreshToken),
      new Date(Date.now() + REFRESH_TTL_MS).toISOString(),
    ]
  );

  return {
    tokenType: "Bearer",
    accessToken,
    refreshToken,
    expiresIn: ACCESS_TTL_SEC,
    username: user.username,
  };
}

export async function verifyAccessToken(token) {
  const jwks = await getJwks();
  const header = JSON.parse(Buffer.from(token.split(".")[0], "base64url").toString("utf8"));
  const jwk = jwks.keys.find((key) => key.kid === header.kid) || jwks.keys[0];
  if (!jwk) {
    const error = new Error("No signing key");
    error.status = 401;
    throw error;
  }
  const publicKey = await importJWK(jwk, "ES256");
  const issuer = "https://bedtimecreations.com";
  const { payload } = await jwtVerify(token, publicKey, {
    issuer,
    audience: "bedtime-game",
  });
  if (payload.email) {
    const error = new Error("Invalid token");
    error.status = 401;
    throw error;
  }
  return payload;
}

export async function rotateRefreshToken(refreshToken) {
  const row = await sqlOne(
    `select * from game_refresh_tokens
     where token_hash = $1 and revoked_at is null and expires_at > now()`,
    [hashToken(refreshToken)]
  );
  if (!row) {
    const error = new Error("Refresh token is invalid");
    error.status = 401;
    throw error;
  }
  await sql(`update game_refresh_tokens set revoked_at = now() where id = $1`, [row.id]);
  const user = await sqlOne(`select * from "user" where id = $1`, [row.user_id]);
  return issueGameTokens(user);
}

export function readBearer(req) {
  const header = String(req.headers.authorization || "");
  if (!header.startsWith("Bearer ")) return "";
  return header.slice(7).trim();
}
