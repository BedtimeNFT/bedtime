import assert from "node:assert/strict";
import { test } from "node:test";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";
import { getAddress } from "viem";

import { BEDTIME_CONTRACT, COLLECTION_NAME, COLLECTION_SYMBOL } from "@/lib/creation";
import { listCreations } from "@/server/catalog";
import { getCreation } from "@/server/metadata";
import { balanceOf, ownerOf, readCollection } from "@/server/ownership";
import { confirmSession, createChallenge, issueSession, proveAndIssue } from "@/server/proof";

process.env.SESSION_SECRET = "test-secret-please-use-a-long-value";

const origin = { domain: "app.bedtimecreations.com", uri: "https://app.bedtimecreations.com" };

test("the Bedtime Creation contract answers on Ethereum mainnet", { timeout: 60_000 }, async () => {
  const collection = await readCollection();
  assert.equal(collection.name, COLLECTION_NAME);
  assert.equal(collection.symbol, COLLECTION_SYMBOL);
  assert.ok(collection.totalSupply >= 3541n);
});

test("token #1 has an owner, artwork, and the collection traits", { timeout: 60_000 }, async () => {
  const owner = await ownerOf("1");
  assert.equal(getAddress(owner), owner);
  const balance = await balanceOf(owner);
  assert.ok(balance >= 1);
  const creation = await getCreation("1");
  assert.equal(creation.traits.Background, "Cold Blue");
  assert.equal(creation.traits.Staff, "Silver Scythe");
  assert.equal(creation.traits.Skin, "Obsidian");
  assert.equal(creation.traits.Clothes, "Talon Armor");
  assert.equal(creation.traits.Eyes, "Snake Eyes");
  assert.equal(creation.traits.Mouth, "Bored Mouth");
  assert.equal(creation.traits.Head, "Fire");
  assert.equal(creation.traits.Shield, "Kyanite");
  assert.match(creation.image, /^https:\/\//);
  console.log(`Token #1 owner ${owner} holds ${balance} Creation(s).`);
});

test("the owner of token #1 is listed from on-chain checks", { timeout: 120_000 }, async () => {
  const owner = await ownerOf("1");
  const listed = await listCreations(owner, true);
  assert.ok(listed.balance >= 1);
  assert.ok(listed.tokens.some((token) => token.tokenId === "1"));
  assert.ok(listed.tokens.length <= listed.balance || listed.tokens.length === listed.balance);
  console.log(`Listed ${listed.tokens.length} via ${listed.source}.`);
});

test("a wallet with no balance is not given Creations", { timeout: 60_000 }, async () => {
  const stranger = getAddress("0x1111111111111111111111111111111111111111");
  const listed = await listCreations(stranger, true);
  if (listed.balance === 0) {
    assert.deepEqual(listed.tokens, []);
  } else {
    assert.ok(listed.tokens.length > 0);
  }
});

test("a valid signature from a non-holder is rejected", { timeout: 60_000 }, async () => {
  const account = privateKeyToAccount(generatePrivateKey());
  const challenge = createChallenge({
    address: account.address,
    tokenId: "1",
    ...origin,
  });
  const signature = await account.signMessage({ message: challenge.message });
  await assert.rejects(
    () =>
      proveAndIssue({
        challengeToken: challenge.challengeToken,
        signature,
        ...origin,
      }),
    /does not hold/,
  );
});

test("a pass for the real owner of token #1 is accepted, and a sold wallet is not", { timeout: 60_000 }, async () => {
  const owner = await ownerOf("1");
  const creation = await getCreation("1");
  const issued = issueSession(owner, creation);
  const confirmed = await confirmSession(issued.sessionToken);
  assert.equal(confirmed.valid, true);
  assert.equal(confirmed.wallet, owner);
  assert.equal(confirmed.tokenId, "1");
  assert.equal(confirmed.traits.Shield, "Kyanite");

  const stranger = privateKeyToAccount(generatePrivateKey()).address;
  const fake = issueSession(stranger, creation);
  await assert.rejects(() => confirmSession(fake.sessionToken), /no longer in that wallet/);
});

test("a tampered pass is rejected before it can be used", async () => {
  const owner = getAddress("0xfbed65bad144ed73c405600baf182dd2ade4f5f9");
  const issued = issueSession(owner, {
    tokenId: "1",
    contract: BEDTIME_CONTRACT,
    name: "Bedtime Creations #1",
    image: "https://example.com/1.png",
    imageIpfs: null,
    traits: { Background: "Cold Blue" },
    attributes: [{ trait_type: "Background", value: "Cold Blue" }],
  });
  const [body, signature] = issued.sessionToken.split(".");
  assert.ok(body && signature);
  const tampered = `${body}.${signature.slice(0, -1)}${signature.endsWith("a") ? "b" : "a"}`;
  await assert.rejects(() => confirmSession(tampered), /not valid/);
});
