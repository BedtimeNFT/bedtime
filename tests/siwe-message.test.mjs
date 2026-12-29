import assert from "node:assert/strict";
import { test } from "node:test";
import { Wallet } from "ethers";
import { buildSiweMessage, parseSiweMessage } from "../server/siweMessage.js";
import { assertSignatureOnly, personalSign } from "../src/lib/walletSign.js";

test("SIWE message names the site, wallet, and free signature", () => {
  const address = "0x013bb688d14a14185e218208ba07bb501e367edb";
  const message = buildSiweMessage({
    domain: "bedtimecreations.com",
    address,
    uri: "https://bedtimecreations.com",
    nonce: "abc123",
    issuedAt: "2026-12-29T00:00:00.000Z",
  });

  assert.equal(
    message,
    [
      "bedtimecreations.com wants you to sign in with your Ethereum account:",
      address,
      "",
      "Link this wallet to your Bedtime account. This is a free signature. No transaction will be sent, and nothing is spent or transferred.",
      "",
      "URI: https://bedtimecreations.com",
      "Version: 1",
      "Chain ID: 1",
      "Nonce: abc123",
      "Issued At: 2026-12-29T00:00:00.000Z",
    ].join("\n")
  );

  const parsed = parseSiweMessage(message);
  assert.equal(parsed.domain, "bedtimecreations.com");
  assert.equal(parsed.address, address);
  assert.equal(parsed.nonce, "abc123");
  assert.equal(parsed.chainId, "1");
  assert.match(parsed.statement, /free signature/);
  assert.match(parsed.statement, /No transaction will be sent/);
});

test("SIWE message can be signed and recovered", async () => {
  const wallet = Wallet.createRandom();
  const message = buildSiweMessage({
    domain: "localhost:3000",
    address: wallet.address,
    uri: "http://localhost:3000",
    nonce: "deadbeef",
    issuedAt: "2026-12-29T12:00:00.000Z",
  });
  const signature = await wallet.signMessage(message);
  const recovered = (await import("ethers")).verifyMessage(message, signature);
  assert.equal(recovered.toLowerCase(), wallet.address.toLowerCase());
});

test("wallet linking refuses transaction methods", async () => {
  assert.throws(() => assertSignatureOnly("eth_sendTransaction"), /signature/);
  const calls = [];
  const provider = {
    request: async ({ method, params }) => {
      calls.push({ method, params });
      return "0xsig";
    },
  };
  const signature = await personalSign(provider, "0xabc", "hello");
  assert.equal(signature, "0xsig");
  assert.deepEqual(calls, [{ method: "personal_sign", params: ["hello", "0xabc"] }]);
});
