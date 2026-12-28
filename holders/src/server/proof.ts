import { getAddress, isHex, type Address, type Hex } from "viem";
import { createSiweMessage, parseSiweMessage, verifySiweMessage } from "viem/siwe";

import { CHAIN_ID, type Creation } from "@/lib/creation";
import { GateError } from "@/server/errors";
import { getCreation } from "@/server/metadata";
import { handoffUrl } from "@/server/origin";
import { collectionContract, ownerOf } from "@/server/ownership";
import {
  consumeNonce,
  newNonce,
  openPass,
  seal,
  sessionTtlSeconds,
  type ChallengeBody,
  type SessionBody,
} from "@/server/pass";
import { client } from "@/server/rpc";

const CHALLENGE_TTL_SECONDS = 5 * 60;

export type VerifiedPass = {
  valid: true;
  wallet: Address;
  tokenId: string;
  contract?: string;
  name: string;
  image: string;
  imageIpfs: string | null;
  traits: Record<string, string>;
  attributes: Creation["attributes"];
  issuedAt: string;
  expiresAt: string;
};

export function createChallenge(input: {
  address: Address;
  tokenId: string;
  contract?: string;
  domain: string;
  uri: string;
}) {
  const issuedAt = new Date();
  const expiration = new Date(issuedAt.getTime() + CHALLENGE_TTL_SECONDS * 1000);
  const nonce = newNonce();
  const message = createSiweMessage({
    address: input.address,
    chainId: CHAIN_ID,
    domain: input.domain,
    uri: input.uri,
    version: "1",
    nonce,
    issuedAt,
    expirationTime: expiration,
    requestId: input.tokenId,
    statement: `Sign in to create your avatar from Bedtime Creation #${input.tokenId}. This proves you currently hold it. It will not move, list, approve, or spend your NFT.`,
  });
  const payload: ChallengeBody = {
    kind: "challenge",
    address: input.address,
    tokenId: input.tokenId,
    contract: input.contract,
    nonce,
    domain: input.domain,
    uri: input.uri,
    message,
    exp: Math.floor(expiration.getTime() / 1000),
  };
  return { challengeToken: seal(payload), message };
}

function toVerified(body: SessionBody): VerifiedPass {
  return {
    valid: true,
    wallet: body.wallet,
    tokenId: body.tokenId,
    contract: body.contract,
    name: body.name,
    image: body.image,
    imageIpfs: body.imageIpfs,
    traits: body.traits,
    attributes: body.attributes,
    issuedAt: new Date(body.iat * 1000).toISOString(),
    expiresAt: new Date(body.exp * 1000).toISOString(),
  };
}

export function issueSession(wallet: Address, creation: Creation) {
  const now = Math.floor(Date.now() / 1000);
  const payload: SessionBody = {
    kind: "session",
    wallet,
    tokenId: creation.tokenId,
    contract: creation.contract,
    name: creation.name,
    image: creation.image,
    imageIpfs: creation.imageIpfs,
    traits: creation.traits,
    attributes: creation.attributes,
    iat: now,
    exp: now + sessionTtlSeconds(),
  };
  return { sessionToken: seal(payload), pass: toVerified(payload) };
}

export async function proveAndIssue(input: {
  challengeToken: string;
  signature: string;
  domain: string;
  uri: string;
}) {
  if (!isHex(input.signature)) {
    throw new GateError("That signature could not be read.", 400);
  }
  const challenge = openPass<ChallengeBody>(input.challengeToken, "challenge");
  if (challenge.domain !== input.domain || challenge.uri !== input.uri) {
    throw new GateError("This sign-in request is not valid.", 401);
  }
  consumeNonce(challenge.nonce, challenge.exp);

  const parsed = parseSiweMessage(challenge.message);
  const address = getAddress(challenge.address);
  if (
    parsed.nonce !== challenge.nonce ||
    parsed.requestId !== challenge.tokenId ||
    parsed.chainId !== CHAIN_ID ||
    !parsed.address ||
    getAddress(parsed.address) !== address
  ) {
    throw new GateError("This sign-in request is not valid.", 401);
  }

  let signed = false;
  try {
    signed = await verifySiweMessage(client, {
      message: challenge.message,
      signature: input.signature as Hex,
      address,
      domain: challenge.domain,
      nonce: challenge.nonce,
    });
  } catch (error) {
    console.error("SIWE verification failed", error);
    signed = false;
  }
  if (!signed) {
    throw new GateError("That signature does not match this wallet.", 401);
  }

  const owner = await ownerOf(challenge.tokenId, collectionContract(challenge.contract));
  if (owner !== address) {
    throw new GateError("This wallet does not hold that Creation.", 403);
  }

  const creation = await getCreation(challenge.tokenId, collectionContract(challenge.contract));
  const issued = issueSession(address, creation);
  return {
    ...issued,
    redirectTo: handoffUrl(input.uri, issued.sessionToken),
  };
}

export async function confirmSession(token: string): Promise<VerifiedPass> {
  const body = openPass<SessionBody>(token, "session");
  const wallet = getAddress(body.wallet);
  const owner = await ownerOf(body.tokenId, collectionContract(body.contract));
  if (owner !== wallet) {
    throw new GateError("This Creation is no longer in that wallet.", 403);
  }
  return toVerified({ ...body, wallet });
}
