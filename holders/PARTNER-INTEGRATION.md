# Merging the Bedtime wallet gate into the character builder

This app proves that a wallet currently holds a Bedtime Creation (ERC-721, Ethereum mainnet, `0x013bb688d14a14185e218208ba07bb501e367edb`, symbol BCV2), then hands the builder a short-lived pass. The pass carries the wallet, token id, image, and traits. Ownership is checked on the server, and checked again when the pass is verified, so a sold token cannot be used.

Two ways to connect. Use A if the builder stays a separate app. Use B if the wallet screen should live inside the builder.

## A. Separate apps: redirect plus `/api/session`

Leave this gate deployed on its own (planned public URL: `https://app.bedtimecreations.com`). Set `BUILDER_URL` on the gate to the builder’s page, for example `https://builder.example.com/create`.

After a holder signs, the gate sends the browser to:

```
https://builder.example.com/create?token=PASS
```

The builder must not trust that query string by itself. Verify it on your server:

```
GET https://app.bedtimecreations.com/api/session?token=PASS
```

`POST /api/session` with JSON `{ "token": "PASS" }` is the same check. CORS on this route is `*`, so a browser may call it too, but the token is a bearer secret: read it on the server, do not log it, and do not leave it in a public URL longer than you need.

A valid pass (`200`):

```json
{
  "valid": true,
  "wallet": "0x…",
  "tokenId": "1",
  "name": "Bedtime Creations #1",
  "image": "https://…",
  "imageIpfs": "ipfs://…",
  "traits": { "Background": "Cold Blue", "Skin": "Obsidian" },
  "attributes": [{ "trait_type": "Background", "value": "Cold Blue" }],
  "issuedAt": "2026-01-01T00:00:00.000Z",
  "expiresAt": "2026-01-01T00:15:00.000Z"
}
```

Anything else is unusable:

| Status | Meaning |
| --- | --- |
| `401` | Missing, tampered, or expired. Body: `{ "valid": false, "error": "…" }`. |
| `403` | The signature was fine, but `ownerOf` no longer matches that wallet. The Creation was sold or transferred. |
| `502` | Ethereum could not be reached. Ask the holder to try again. |

Passes last 15 minutes (`SESSION_TTL_SECONDS`, default `900`). The image URL is an IPFS gateway address. `imageIpfs` is the original `ipfs://` URI if you want your own gateway.

From React, without copying the server, point the provider at the gate:

```tsx
import { BedtimeNFTProvider, useVerifiedBedtimeNFT } from "@/bedtime";

export function App() {
  return (
    <BedtimeNFTProvider verifyEndpoint="https://app.bedtimecreations.com/api/session">
      <Builder />
    </BedtimeNFTProvider>
  );
}

function Builder() {
  const { status, nft, error, refresh } = useVerifiedBedtimeNFT();
  if (status === "loading") return <p>Checking this Creation on Ethereum…</p>;
  if (status === "error") return <p>{error}</p>;
  if (status !== "verified" || !nft) return <p>Open this page from the Bedtime gate.</p>;
  // nft.wallet, nft.tokenId, nft.image, nft.imageIpfs, nft.traits, nft.attributes
}
```

Copy only `src/bedtime/` for that. `useVerifiedBedtimeNFT` reads `?token=` on the builder’s own URL and calls `verifyEndpoint`. `verifyBedtimePass(token, endpoint)` is the same call without React.

If the gate is iframed, it also posts this to the parent after a successful sign-in (the parent origin is not restricted by the message; the gate’s `frame-ancestors` policy only allows bedtimecreations.com):

```ts
{
  source: "bedtime-creations",
  type: "bedtime:avatar-verified",
  sessionToken: string,
  tokenId: string,
  wallet: string
}
```

Still run that `sessionToken` through `/api/session`.

## B. One app: drop the wallet read into the builder

Copy these into the builder repo (paths assume the `@/*` alias points at `src/`):

| Path | Role |
| --- | --- |
| `src/bedtime/` | `BedtimeNFTProvider`, `useVerifiedBedtimeNFT`, `verifyBedtimePass`, types. |
| `src/server/` | Signature check, `ownerOf`, metadata, HMAC passes. Not a client import. |
| `src/app/api/nfts/route.ts` | `GET /api/nfts?address=0x…` lists Creations that wallet holds. |
| `src/app/api/challenge/route.ts` | `POST /api/challenge` `{ address, tokenId }` returns the SIWE message. Refuses a token the wallet does not hold. |
| `src/app/api/verify/route.ts` | `POST /api/verify` `{ challengeToken, signature }` checks the signature and `ownerOf`, then returns `{ sessionToken, redirectTo, nft }`. |
| `src/app/api/session/route.ts` | `GET` or `POST /api/session`. Re-checks the seal, expiry, and `ownerOf`. |
| `src/lib/creation.ts` | Contract address, trait order, IPFS gateway helper. |
| `src/lib/wagmi.ts` | Wagmi + RainbowKit config (mainnet only). |
| `src/components/gate.tsx` | The connect → grid → sign screen. |
| `src/components/wallet-button.tsx` | RainbowKit connect button styled for the site. |
| `src/components/creation-image.tsx` | Artwork with a logo standby while IPFS loads. |
| `src/components/providers.tsx` | `WagmiProvider`, React Query, RainbowKit, `BedtimeNFTProvider`. |

`src/app/builder/page.tsx` and `src/components/builder-screen.tsx` are the holder studio. The screen keeps using `useVerifiedBedtimeNFT`, so the 3D builder only renders after `/api/session` succeeds. Piece loading is `GET /api/builder/assets?token=...` and the saved model upload is `POST /api/builder/cache`. Both call the same ownership check. The file layout is in [ASSET-MANIFEST.md](ASSET-MANIFEST.md).

Wallet stack to add if the builder does not already have it: `wagmi@2`, `viem@2`, `@rainbow-me/rainbowkit@2`, `@tanstack/react-query@5`. RainbowKit pulls an optional Coinbase payment import that does not resolve; this repo satisfies it with the local packages in `stubs/` (`@x402/core`, `@x402/evm`, `@x402/svm` in `package.json`). Keep those file dependencies or the production build fails.

Env vars the merged app needs (see `.env.example`):

| Name | Required | Purpose |
| --- | --- | --- |
| `SESSION_SECRET` | Yes, in production | HMAC key for challenges and passes. At least 16 characters; use 32+. The server throws in production if it is missing. |
| `NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID` | For phone browsers | Reown / WalletConnect project id. Without it, injected wallets and Coinbase still work; Safari/Chrome cannot deep-link into a mobile wallet. |
| `ALCHEMY_API_KEY` | No | Faster owned-token listing. Every id is still confirmed with `ownerOf`. |
| `RPC_URL` | No | Server Ethereum HTTP endpoint. Falls back to public mainnet RPCs. |
| `NEXT_PUBLIC_RPC_URL` | No | Browser wallet transport. |
| `BUILDER_URL` | No | Only if sign-in should redirect to another origin. Leave unset when the builder is this same app. |
| `NEXT_PUBLIC_APP_URL` | Recommended in production | Origin baked into the SIWE message, e.g. `https://app.bedtimecreations.com`. |
| `SESSION_TTL_SECONDS` | No | Pass lifetime, 60–3600. Default 900. |
| `IPFS_GATEWAY` | No | Prefix ending in `/ipfs/`. |
| `DO_SPACES_ACCESS_KEY`, `DO_SPACES_SECRET_KEY`, `DO_SPACES_BUCKET` | No | Private DigitalOcean Space for character GLBs. Blank uses the built-in preview. |
| `DO_SPACES_REGION`, `DO_SPACES_ENDPOINT` | No | Default `nyc3` and `https://nyc3.digitaloceanspaces.com`. |

`/api/session` is the only route that needs to be reachable from another origin. The other three are called by the gate page itself.

## What the server treats as proof

1. The wallet signs a Sign-In with Ethereum message (domain, nonce, 5-minute expiry, chain id 1, token id in `requestId`). Contract wallets are accepted via ERC-6492.
2. The server checks the HMAC on the challenge, the nonce, the expiry, and the signature.
3. `ownerOf(tokenId)` must equal the signer at that moment.
4. The server seals a pass (wallet, token id, image, traits, expiry). Traits are read from `tokenURI` on IPFS, not from the browser.
5. `/api/session` checks the seal and expiry, then calls `ownerOf` again.

Listing uses Transfer logs (or Alchemy if `ALCHEMY_API_KEY` is set) and confirms each id with `ownerOf`. A zero `balanceOf` returns an empty list and the UI blocks the holder. Trait display order is Background, Skin, Eyes, Mouth, Head, Clothes, Shield, Staff.

Do not import `src/server/` from a client component. It uses `node:crypto` and the RPC client.
