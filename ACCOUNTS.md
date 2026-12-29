# Bedtime accounts

This document covers the Bedtime Creations account system: website sign-up, wallet linking, and the game API used by the Godot client and a future dedicated multiplayer server.

## What players get

- Every account is created with and keyed to an email address.
- Sign-up needs email, password, and a public username.
- Players sign in with email and password. Emails are unique and case-insensitive.
- The email must be verified before the account can log into the game.
- Google sign-in is switched off on the standalone server (see below).
- Wallets never create accounts. They can only be linked to an existing email account.
- Other players see the username in game and chat. The email stays private and is never put in game-facing tokens.
- Faction can stay unset until the player picks it in game on first login. The first pick is free. Later changes have a 30-day cooldown.

## Architecture

```
bedtimecreations.com (React site on Vercel) ──HTTPS──┐
                                                     ├──> Caddy :443 ──> bedtime-accounts (Node, 127.0.0.1:3100) ──> Postgres (localhost)
Godot game client and game server ───────────────────┘
```

The website only serves pages. Accounts, sessions, wallets and saves live on a DigitalOcean droplet (68.183.150.116, nyc3) that also runs the multiplayer test server. **No Vercel environment variables or Vercel database are needed.**

| Piece | Where |
| --- | --- |
| API URL | `https://68-183-150-116.sslip.io` |
| Service | `bedtime-accounts.service`, code in `/opt/bedtime-accounts/app` |
| Config and secrets | `/etc/bedtime-accounts/accounts.env` (root only) |
| Database | Postgres 16, database `bedtime_accounts`, localhost only |
| HTTPS | Caddy with automatic Let's Encrypt certificates |
| Backups | `bedtime-accounts-backup.timer`, nightly at 08:00 UTC into `/var/backups/bedtime-accounts`, kept 14 days |

The serverless handlers under `api/account`, `api/auth` and `api/game` are left in place but unused.

### Website setting

`src/lib/accountApi.js` reads `REACT_APP_ACCOUNTS_API_URL` at build time and defaults to `https://68-183-150-116.sslip.io`. Set it to `same-origin` to use the old same-site `/api` routes.

### Sessions and CORS

The API is on a different site from the website, and Safari blocks cross-site cookies. So the API uses **bearer tokens**: sign-in returns a signed session token in the `set-auth-token` header, the site keeps it in `localStorage` and sends it as `Authorization: Bearer`. The API ignores and never sets cookies, so there is no CSRF exposure. Signing out or resetting the password revokes the session on the server.

Allowed browser origins (`server/origins.js`):

- `https://bedtimecreations.com` and `https://www.bedtimecreations.com`
- Vercel previews matching `https://bedtime-*-bedtime-creations.vercel.app` (`ACCOUNTS_ALLOW_PREVIEWS=0` turns this off)
- `http://localhost:*` and `http://127.0.0.1:*` (`ACCOUNTS_ALLOW_LOCALHOST=0` turns this off)
- anything listed in `ACCOUNTS_EXTRA_ORIGINS` (comma separated)

Verification and reset links return the player to the site they started from. Game clients send no `Origin` and are unaffected.

Google sign-in needs a same-site OAuth cookie flow, so it is disabled on the standalone server even if Google keys are set.

## Operating the server

Run as root on the droplet:

```bash
bedtime-accounts-admin status
bedtime-accounts-admin mail [email]        # test-mode verification and reset links
bedtime-accounts-admin verify email        # mark an email verified
bedtime-accounts-admin delete-user email
bedtime-accounts-admin backup
journalctl -u bedtime-accounts -f
```

After editing `accounts.env`, run `systemctl restart bedtime-accounts`.

To deploy new server code, copy `server/`, `migrations/`, `scripts/migrate.mjs` and `deploy/` to the droplet and run `bash deploy/accounts/install.sh`. It applies migrations and keeps config and data. Merging website changes does not redeploy the server.

Restore a backup with `runuser -u postgres -- pg_restore --clean --if-exists -d bedtime_accounts FILE`. Backups are on the same disk; copy them elsewhere before relying on this for production.

### Moving to accounts.bedtimecreations.com

1. Add one DNS `A` record: `accounts` → `68.183.150.116`.
2. Run `bedtime-accounts-admin set-host accounts.bedtimecreations.com --keep-old`. Caddy gets the new certificate and keeps serving the old host.
3. Change `DEFAULT_API_URL` in `src/lib/accountApi.js` (or set `REACT_APP_ACCOUNTS_API_URL`) and the URL in the game.

## Email

No email provider is connected yet, so the server runs in test mode (`MAIL_SINK=1`). Emails go to the `mail_outbox` table, are kept 7 days, and the site tells players to ask the test admin.

- `bedtime-accounts-admin mail` lists the links.
- `https://68-183-150-116.sslip.io/admin/mail` shows them in a browser. Get its password with `bedtime-accounts-admin admin-password`. Anyone with that password can reset any account, so give it only to admins.

To switch to real email:

1. Create a Resend account and add the sending domain.
2. Add the DNS records Resend shows (for `bedtimecreations.com` this needs whoever controls that domain).
3. Run `bedtime-accounts-admin use-resend 'Bedtime Creations <noreply@bedtimecreations.com>'` and enter the API key when asked.

That sets `RESEND_API_KEY` and `EMAIL_FROM` and turns off test mode and the admin mail page. On the standalone server a `RESEND_API_KEY` always takes priority over `MAIL_SINK`.

## Server settings

| Name | Purpose |
| --- | --- |
| `ACCOUNTS_HOST` | Public hostname of the API. Change it with `set-host`. |
| `DATABASE_URL`, `BETTER_AUTH_SECRET` | Generated on first install. |
| `RESEND_API_KEY`, `EMAIL_FROM` | Real email delivery. |
| `MAIL_SINK`, `ADMIN_MAIL_PASSWORD` | Test-mode email. |
| `GAME_JWT_ALG` | `RS256` on the server. |
| `ETH_RPC_URL` | Ethereum RPC for NFT reads. |
| `ALCHEMY_API_KEY` | Optional faster NFT reads. |
| `ISLAND_DEED_CONTRACT` | Island deed ERC-721 address, once confirmed. |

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

1. The signed-in player picks a wallet. The account page lists every injected wallet the browser announces (EIP-6963: MetaMask, Brave, Rabby, Coinbase extension, and others), Coinbase Wallet / Smart Wallet, and WalletConnect for phone wallets.
2. The player asks for a nonce.
3. The site asks the wallet for `personal_sign` only.
4. The server recovers the address and stores the link.

No transaction is sent. Multiple wallets can be linked. A wallet can belong to only one account. Players can unlink a wallet later.

WalletConnect reads `REACT_APP_WALLETCONNECT_PROJECT_ID` at build time and defaults to the public Reown project id already used by `app.bedtimecreations.com`. On the Reown dashboard, allowlist `bedtimecreations.com`, `www.bedtimecreations.com`, `localhost`, and the Vercel preview hosts (`bedtime-*-bedtime-creations.vercel.app`).

NFT ownership is read server-side:

- Bedtime Creations: `0x013bb688d14a14185e218208ba07bb501e367edb`
- Bedtime Companions: `0xacbc81fe1f56e4138aa1bc1cf0745d5b52bacab5`
- Island deeds: `ISLAND_DEED_CONTRACT`

## Game API

Base URL: `https://68-183-150-116.sslip.io`

All game tokens from the standalone server are JWTs signed with RS256, which Godot can verify natively. Get the key from `GET /api/game/jwks`, `GET /.well-known/jwks.json` or `GET /api/game/public-key.pem`. (The local `npm run dev:api` server still defaults to ES256; `GAME_JWT_ALG` selects it.)

Issuer: `https://bedtimecreations.com` (a fixed identifier; it does not change when the API host moves)  
Audience: `bedtime-game`  
Access token lifetime: 15 minutes  
Refresh token lifetime: 30 days, rotated on use

Game claims include `sub`, `username`, `emailVerified`, `faction` and `gameFaction`. `gameFaction` is the same faction spelled the way the Godot project expects (`Woodlanders`, `Frostlanders`, `Candymen`, `Mystics`, `Demons`). `faction` is `null` until the player picks one. Claims never include the email. After a faction change, refresh the token or call `/api/game/me` to read the new value.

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
    "faction": null,
    "gameFaction": null,
    "factionChangedAt": 0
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

The first write uses `version: 0` and stores version `1`. Later writes must send the current version. A stale version returns `409`. Up to 10 slots per player, 200 KB each.

### Dedicated server verification

Preferred: fetch the public key and verify the JWT locally.

Helper: `POST /api/game/verify` with `{ "token": "<jwt>" }` or a Bearer header. Returns `{ valid, sub, username, faction, gameFaction, exp }` with the player's current values, or `401` with `valid: false`. On the same machine the game server can call `http://127.0.0.1:3100`.

## Token economy stubs

These tables exist for a future server-authoritative economy. The game client cannot write them.

- `token_pools`
- `token_ledger`
- `token_daily_caps`

## Security notes

- Passwords are hashed by Better Auth.
- Only the Better Auth routes the site uses are exposed.
- Rate limits: 300 requests a minute per IP overall, plus tighter limits per IP and per email on sign-up, sign-in, game login, and verification and reset emails.
- Request bodies are capped at 512 KB.
- Wallet linking accepts a signature only. The site never asks for `eth_sendTransaction`.
- Game login requires a verified email and a username.
- Game tokens carry the username, never the email.
- Refresh tokens are stored hashed, rotated on use, and revoked on password reset.
- NFT ownership is read on the server, not trusted from the client.
- Secrets stay in environment variables. Do not commit `.env` files.

## Local development

`npm start` talks to the live API. To run your own:

```bash
createdb bedtime
export DATABASE_URL=postgres://bedtime:bedtime@127.0.0.1:5432/bedtime
export BETTER_AUTH_SECRET=replace-with-32-plus-random-characters
export MAIL_SINK=1
npm run migrate
npm run dev:api
REACT_APP_ACCOUNTS_API_URL=same-origin npm start
```

API tests (they wipe the users in that database, so never point them at the live one):

```bash
npm run test:api
```
