import { randomBytes } from "node:crypto";
import { getAddress, verifyMessage } from "ethers";
import { sql, sqlOne } from "./db.js";

const NONCE_TTL_MS = 10 * 60 * 1000;

export function normalizeAddress(address) {
  return getAddress(address);
}

export function buildSiweMessage({ domain, address, uri, nonce, issuedAt, chainId = 1 }) {
  return [
    `${domain} wants you to sign in with your Ethereum account:`,
    address,
    "",
    "Link this wallet to your Bedtime account. This is a free signature. No transaction will be sent, and nothing is spent or transferred.",
    "",
    `URI: ${uri}`,
    "Version: 1",
    `Chain ID: ${chainId}`,
    `Nonce: ${nonce}`,
    `Issued At: ${issuedAt}`,
  ].join("\n");
}

export async function createWalletNonce({ userId, address, domain, uri }) {
  const checksum = normalizeAddress(address);
  const nonce = randomBytes(16).toString("hex");
  const issuedAt = new Date().toISOString();
  const expiresAt = new Date(Date.now() + NONCE_TTL_MS).toISOString();
  await sql(`delete from wallet_nonces where user_id = $1 or expires_at < now()`, [userId]);
  await sql(
    `insert into wallet_nonces (id, user_id, address_normalized, nonce, expires_at)
     values ($1, $2, $3, $4, $5)`,
    [randomBytes(12).toString("hex"), userId, checksum.toLowerCase(), nonce, expiresAt]
  );
  return {
    nonce,
    message: buildSiweMessage({
      domain,
      address: checksum,
      uri,
      nonce,
      issuedAt,
    }),
    expiresAt,
  };
}

function parseSiwe(message) {
  const lines = String(message || "").split("\n");
  const address = lines[1]?.trim();
  const nonceLine = lines.find((line) => line.startsWith("Nonce: "));
  const uriLine = lines.find((line) => line.startsWith("URI: "));
  const chainLine = lines.find((line) => line.startsWith("Chain ID: "));
  return {
    address,
    nonce: nonceLine ? nonceLine.slice(7).trim() : "",
    uri: uriLine ? uriLine.slice(5).trim() : "",
    chainId: chainLine ? chainLine.slice(10).trim() : "",
  };
}

export async function linkWallet({ userId, message, signature }) {
  const parsed = parseSiwe(message);
  if (!parsed.address || !parsed.nonce) {
    const error = new Error("Invalid sign-in message");
    error.status = 400;
    throw error;
  }
  if (parsed.chainId && parsed.chainId !== "1") {
    const error = new Error("Wallet linking is Ethereum mainnet only");
    error.status = 400;
    throw error;
  }

  const recovered = verifyMessage(message, signature);
  if (recovered.toLowerCase() !== parsed.address.toLowerCase()) {
    const error = new Error("Signature does not match that wallet");
    error.status = 401;
    throw error;
  }

  const nonceRow = await sqlOne(
    `select * from wallet_nonces
     where nonce = $1 and user_id = $2 and expires_at > now()`,
    [parsed.nonce, userId]
  );
  if (!nonceRow) {
    const error = new Error("Wallet nonce is missing or expired");
    error.status = 400;
    throw error;
  }
  if (nonceRow.address_normalized !== parsed.address.toLowerCase()) {
    const error = new Error("Nonce was issued for a different wallet");
    error.status = 400;
    throw error;
  }

  const taken = await sqlOne(
    `select user_id from linked_wallets where address_normalized = $1`,
    [parsed.address.toLowerCase()]
  );
  if (taken && taken.user_id !== userId) {
    const error = new Error("That wallet is already linked to another account");
    error.status = 409;
    throw error;
  }

  await sql(`delete from wallet_nonces where nonce = $1`, [parsed.nonce]);
  if (!taken) {
    await sql(
      `insert into linked_wallets (id, user_id, address, address_normalized)
       values ($1, $2, $3, $4)`,
      [
        randomBytes(12).toString("hex"),
        userId,
        normalizeAddress(parsed.address),
        parsed.address.toLowerCase(),
      ]
    );
  }

  return listWallets(userId);
}

export async function listWallets(userId) {
  return sql(
    `select address, linked_at as "linkedAt"
     from linked_wallets
     where user_id = $1
     order by linked_at asc`,
    [userId]
  );
}

export async function unlinkWallet({ userId, address }) {
  const checksum = normalizeAddress(address);
  await sql(
    `delete from linked_wallets where user_id = $1 and address_normalized = $2`,
    [userId, checksum.toLowerCase()]
  );
  return listWallets(userId);
}
