import assert from "node:assert/strict";
import { afterEach, test } from "node:test";

import { openPass, seal, type SessionBody } from "@/server/pass";

process.env.SESSION_SECRET = "test-secret-please-use-a-long-value";

const base: SessionBody = {
  kind: "session",
  wallet: "0x0000000000000000000000000000000000000001",
  tokenId: "1",
  name: "Bedtime Creations #1",
  image: "https://example.com/1.png",
  imageIpfs: "ipfs://cid/1.png",
  traits: { Background: "Cold Blue" },
  attributes: [{ trait_type: "Background", value: "Cold Blue" }],
  iat: 1,
  exp: Math.floor(Date.now() / 1000) + 600,
};

afterEach(() => {
  process.env.SESSION_SECRET = "test-secret-please-use-a-long-value";
});

test("a signed pass opens back to the same Creation", () => {
  const token = seal(base);
  const opened = openPass<SessionBody>(token, "session");
  assert.equal(opened.tokenId, "1");
  assert.equal(opened.traits.Background, "Cold Blue");
  assert.equal(opened.wallet, base.wallet);
});

test("a tampered pass is rejected", () => {
  const token = seal(base);
  const [body, signature] = token.split(".");
  assert.ok(body && signature);
  const flipped = `${signature.slice(0, -1)}${signature.endsWith("a") ? "b" : "a"}`;
  assert.throws(() => openPass(`${body}.${flipped}`, "session"), /not valid/);
});

test("an expired pass is rejected", () => {
  const token = seal({ ...base, exp: Math.floor(Date.now() / 1000) - 5 });
  assert.throws(() => openPass(token, "session"), /expired/);
});

test("a pass signed with a different secret is rejected", () => {
  const token = seal(base);
  process.env.SESSION_SECRET = "a-completely-different-secret-value";
  assert.throws(() => openPass(token, "session"), /not valid/);
});

test("a session pass cannot be reused as a sign-in request", () => {
  const token = seal(base);
  assert.throws(() => openPass(token, "challenge"), /not valid/);
});
