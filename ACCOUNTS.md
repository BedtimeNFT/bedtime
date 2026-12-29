# Bedtime accounts

This document covers the Bedtime Creations account system: website sign-up, wallet linking, and the game API used by the Godot client and a future dedicated multiplayer server.

## What players get

- Every account is created with and keyed to an email address.
- Sign-up needs email, password, and a public username.
- Players sign in with email and password. Emails are unique and case-insensitive.
- The email must be verified before the account can log into the game.
- Google sign-in, when configured, creates or attaches an account using Google's verified email. Google cannot create an account without an email.
- Wallets never create accounts. They can only be linked to an existing email account.
- Other players see the username in game and chat. The email stays private and is never put in game-facing tokens.
- Faction can stay unset until the player picks it in game on first login. The first pick is free. Later changes have a 30-day cooldown.

## Stack

The site stays a Create React App on Vercel. Account, wallet, and game routes are Vercel serverless functions under `/api`. Auth is [Better Auth](https://www.better-auth.com/) with Postgres.

## Environment variables

John needs to approve and provision these on the Vercel project `bedtime` (team `bedtime-creations`), for Preview and Production.

### Required

| Name | Purpose |
| --- | --- |
| `DATABASE_URL` | Postgres connection string. Prefer Neon from the Vercel Marketplace. |
| `BETTER_AUTH_SECRET` | Random secret, at least 32 characters. |

### Needed for real email flows

| Name | Purpose |
| --- | --- |
| `RESEND_API_KEY` | Sends verification and password-reset emails. |
| `EMAIL_FROM` | From address, for example `Bedtime Creations <accounts@bedtimecreations.com>`. |

### Optional

| Name | Purpose |
| --- | --- |
| `BETTER_AUTH_URL` | Production URL `https://bedtimecreations.com`. Leave unset on Preview so each preview host works. |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | Enables Google sign-in. Redirect URI: `https://bedtimecreations.com/api/auth/callback/google` and the matching Preview URL. |
| `ETH_RPC_URL` | Ethereum RPC for server-side NFT reads. Defaults to `https://cloudflare-eth.com`. |
| `ALCHEMY_API_KEY` | Faster NFT reads when set. |
| `ISLAND_DEED_CONTRACT` | Island deed ERC-721 address. Creations and Companions addresses are already known. |
| `GAME_JWT_SECRET` | Optional extra secret. Game tokens otherwise use a signing key stored in Postgres. |

If `DATABASE_URL` or `BETTER_AUTH_SECRET` is missing, account pages show a clean not-configured state and `/api/account/status` lists the missing keys.

## Provisioning checklist for John

1. Create a Neon Postgres database from the Vercel Marketplace and attach it to the `bedtime` project.
2. Set `DATABASE_URL` from that integration. Prefer the pooled URL for the app and `DATABASE_URL_UNPOOLED` for migrations if Neon provides both.
3. Generate `BETTER_AUTH_SECRET` with `openssl rand -base64 32` and add it to Preview and Production.
4. Create a Resend account, verify the sending domain, and set `RESEND_API_KEY` plus `EMAIL_FROM`.
5. Optional: create a Google OAuth client and set the Google keys.
6. Optional: set `ISLAND_DEED_CONTRACT` when the island deed collection address is confirmed.
7. Redeploy Preview and Production so `scripts/migrate.mjs` can apply `migrations/`.

The build runs `react-scripts build && node scripts/migrate.mjs`. Migrations are skipped when `DATABASE_URL` is unset, so a preview without a database still builds and shows the not-configured state.

## Website routes

- `/signup` — Create your Bedtime account
- `/signin` — email and password sign-in
- `/account` — profile, username, wallets, NFTs
- `/forgot-password` and `/reset-password`

## Username rules

- 3 to 16 characters
- letters, numbers, underscore
- unique and case-insensitive
- reserved names such as `admin`, `mod`, `bedtime` are blocked
- a short profanity filter is applied
- live availability check: `GET /api/account/username?u=Hero_1`
- later changes have a 14-day cooldown

## Wallet linking

Linking is SIWE-style:

1. The signed-in player asks for a nonce.
2. The site asks the wallet for `personal_sign` only.
3. The server recovers the address and stores the link.

No transaction is sent. Multiple wallets can be linked. A wallet can belong to only one account. Players can unlink a wallet later.

NFT ownership is read server-side:

- Bedtime Creations: `0x013bb688d14a14185e218208ba07bb501e367edb`
- Bedtime Companions: `0xacbc81fe1f56e4138aa1bc1cf0745d5b52bacab5`
- Island deeds: `ISLAND_DEED_CONTRACT`

## Game API

All game tokens are JWTs signed with ES256. Verify them with `GET /api/game/jwks` or `GET /.well-known/jwks.json`.

Issuer: `https://bedtimecreations.com`  
Audience: `bedtime-game`  
Access token lifetime: 15 minutes  
Refresh token lifetime: 30 days, rotated on use

Game claims include `sub`, `username`, `emailVerified`, and `faction`. `faction` is `null` until the player picks one. Claims never include the email. After a faction change, refresh the token or call `/api/game/me` to read the new value.

### `POST /api/game/login`

```json
{ "email": "player@example.com", "password": "password123" }
```

Success:

```json
{
  "tokenType": "Bearer",
  "accessToken": "<jwt>",
  "refreshToken": "<token>",
  "expiresIn": 900,
  "username": "Hero_1"
}
```

Unverified email returns `403` with `Verify your email before logging into the game.`

### `POST /api/game/refresh`

```json
{ "refreshToken": "<token>" }
```

Returns a new access token and refresh token.

### `GET /api/game/me`

Header: `Authorization: Bearer <accessToken>`

```json
{
  "profile": {
    "id": "user_id",
    "username": "Hero_1",
    "displayName": "Hero",
    "avatar": null,
    "emailVerified": true,
    "faction": null
  },
  "wallets": ["0x..."],
  "nfts": {
    "creations": [],
    "companions": [],
    "islandDeeds": [],
    "warnings": []
  }
}
```

### `POST /api/game/faction`

Header: `Authorization: Bearer <accessToken>`

```json
{ "faction": "woodlanders" }
```

Allowed ids: `woodlanders`, `frostlanders`, `candymen`, `mystic`, `demons`. The website also accepts `mystics` as an alias for `mystic`.

The website can set the same field with `POST /api/account/faction` while signed in.

### Cloud save

`GET /api/game/save?slot=default`

`PUT /api/game/save`

```json
{ "slot": "default", "version": 1, "payload": { "level": 3 } }
```

The first write uses `version: 0` and stores version `1`. Later writes must send the current version. A stale version returns `409`.

### Dedicated server verification

Preferred: fetch JWKS and verify the JWT locally.

Helper: `POST /api/game/verify` with `{ "token": "<jwt>" }` or a Bearer header.

## Token economy stubs

These tables exist for a future server-authoritative economy. The game client cannot write them.

- `token_pools`
- `token_ledger`
- `token_daily_caps`

## Security notes

- Passwords are hashed by Better Auth.
- Session cookies are HttpOnly.
- Auth, username, wallet, game login, and save routes are rate limited in Postgres so limits survive serverless restarts.
- Wallet linking accepts a signature only. The site never asks for `eth_sendTransaction`.
- Game login requires a verified email and a username.
- Game tokens carry the username, never the email.
- Refresh tokens are stored hashed and rotated.
- NFT ownership is read on the server, not trusted from the client.
- Secrets stay in environment variables. Do not commit `.env` files.

## Local development

```bash
createdb bedtime
export DATABASE_URL=postgres://bedtime:bedtime@127.0.0.1:5432/bedtime
export BETTER_AUTH_SECRET=replace-with-32-plus-random-characters
export MAIL_SINK=1
npm run migrate
npm run dev:api
npm start
```

`MAIL_SINK=1` writes emails to `mail_outbox` instead of sending them.

API tests:

```bash
npm run test:api
```
