# Bedtime Creations avatar gate

This is the front door to the avatar builder. A person connects a wallet, sees the Bedtime Creation NFTs that wallet actually holds, signs a short message, and only then can continue. The message is free. It does not sell, transfer, or spend the NFT.

The collection is **Bedtime Creation** (symbol BCV2) on Ethereum. Contract: `0x013bb688d14a14185e218208ba07bb501e367edb`.

## What the current website is

[bedtimecreations.com](https://bedtimecreations.com) is a custom React website (Create React App) hosted on **Vercel**. The domain’s settings live at **Name.com**. The storybook site does not run a server, and this gate needs one, because the ownership check has to happen somewhere a visitor cannot fake.

Put the gate on its own address:

**https://app.bedtimecreations.com**

Leave the storybook site as it is. Add a button on it that opens the new address. A path like `bedtimecreations.com/avatar` is a poor fit: phone wallets often break when the studio is squeezed inside the existing site, and the existing site has no place to run the security check.

## Try it on a computer

You need Node.js 20 or newer.

1. Open a terminal in this folder.
2. Run `npm install`.
3. Copy `.env.example` to a new file named `.env.local`.
4. Fill in the settings below. The only one you must invent yourself for a local try is `SESSION_SECRET`.
5. Run `npm run dev`.
6. Open `http://127.0.0.1:3847`.

`npm test` checks the real Ethereum contract (it needs the internet). `npm run build` makes the production version.

## Settings, in plain steps

Type these in `.env.local` on your computer, or in Vercel under **Settings → Environment Variables**. If you change a setting whose name starts with `NEXT_PUBLIC_`, redeploy so the site picks it up.

### SESSION_SECRET

A long random password that locks the avatar passes so nobody can forge one.

1. Use a password generator, or ask someone technical to run `openssl rand -hex 32`.
2. Make it at least 32 characters.
3. Paste it as `SESSION_SECRET`.
4. Do not email it around or commit it. If it leaks, make a new one and redeploy.

Passes last 15 minutes (`SESSION_TTL_SECONDS=900` if you want a different length, between 1 minute and 1 hour).

### NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID

This is what lets a phone open MetaMask, Rainbow, or another wallet from Safari or Chrome. Without it, a phone can still connect by opening this site *inside* the wallet’s own browser.

1. On a computer, open [https://cloud.reown.com](https://cloud.reown.com) (this used to be called WalletConnect Cloud).
2. Create a free account.
3. Create a project named **Bedtime Creations**.
4. Copy the **Project ID**.
5. Paste it as `NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID`.

### ALCHEMY_API_KEY (optional, makes the list faster)

The app can already read Ethereum without this. With it, “which Creations does this wallet hold?” is quicker.

1. Open [https://dashboard.alchemy.com](https://dashboard.alchemy.com) and create a free account.
2. Create an app on **Ethereum** mainnet.
3. Copy the API key into `ALCHEMY_API_KEY`.

### The other optional ones

| Name | What to put |
| --- | --- |
| `RPC_URL` | Your own Ethereum address for the server. Leave blank to use a public one. |
| `NEXT_PUBLIC_RPC_URL` | Same idea, for the page in the browser. |
| `BUILDER_URL` | Leave blank until the partner’s builder is ready. Then set it to their web address, for example `https://builder.example.com/create`. Holders are sent there with a pass. |
| `NEXT_PUBLIC_APP_URL` | Once this is live, set `https://app.bedtimecreations.com` so the signature names that site. |
| `IPFS_GATEWAY` | Only if artwork stops loading. A gateway address that ends in `/ipfs/`. |
| `DO_SPACES_ACCESS_KEY` | Access key for the private DigitalOcean Space that stores character pieces. Leave blank to show the built-in preview. |
| `DO_SPACES_SECRET_KEY` | Secret for that Space. |
| `DO_SPACES_BUCKET` | Bucket name, `bedtime-nft-characters`. |
| `DO_SPACES_REGION` | `nyc3`. |
| `DO_SPACES_ENDPOINT` | `https://nyc3.digitaloceanspaces.com`. |

## Put it on the internet (the lasting public link)

This copy of the project is stored on Origin, and this computer is not logged into Vercel, so a lasting public link has to be created from the Vercel account that already hosts the storybook site.

1. Open [https://vercel.com](https://vercel.com) and log in with the account that hosts bedtimecreations.com. If you are not sure which email that is, check the inbox that receives Vercel mail, or ask whoever first put the storybook site online.
2. Click **Add New… → Project**.
3. Import this project. If Vercel asks for GitHub and the code is only on Origin, connect Origin, or have someone who is logged into Vercel run `npx vercel` in this folder.
4. Before the first deploy, open **Environment Variables** and add `SESSION_SECRET` and `NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID`. Add `ALCHEMY_API_KEY` if you made one. Add `NEXT_PUBLIC_APP_URL` as `https://app.bedtimecreations.com`.
5. Deploy. Vercel gives you a long `.vercel.app` address right away. That address is a public link you can send people while the custom domain is being connected.
6. In the Vercel project, open **Settings → Domains** and add `app.bedtimecreations.com`. Vercel will show a DNS record. It is usually a CNAME.
7. Open [https://www.name.com](https://www.name.com) and sign in. The domain bedtimecreations.com already uses Name.com.
8. Go to **My Domains → bedtimecreations.com → DNS records**.
9. Add a record. Do **not** edit or delete the records that already make the main site work (the A record and the `www` CNAME).
   - Type: **CNAME**
   - Host: **app**
   - Answer: whatever Vercel shows (often `cname.vercel-dns.com`)
   - TTL: leave the default
10. Save. Wait a few minutes, sometimes up to an hour. Vercel will mark the domain as valid.
11. Open `https://app.bedtimecreations.com` on a phone and connect a wallet.

If you change a `NEXT_PUBLIC_` setting later, open the Vercel project and click **Redeploy**.

## Add a button on bedtimecreations.com

The storybook site is a React project. Someone who can edit that project should add a link in the top menu:

```jsx
<a href="https://app.bedtimecreations.com">Build your avatar</a>
```

There is also a page in this app, **Add this to the website**, with copy buttons for:

- a styled **Build your avatar** button (HTML you can paste into a site builder)
- the React link above
- an iframe, if you want the studio inside another page

On a phone, use the button that opens the full page. Wallets often cannot pop up inside an iframe. The iframe page is `https://app.bedtimecreations.com/embed`. It is allowed to be framed by bedtimecreations.com and www.bedtimecreations.com.

When a holder finishes inside the frame, the page tells the parent site:

```js
window.addEventListener("message", (event) => {
  if (event.data?.source !== "bedtime-creations") return;
  if (event.data?.type !== "bedtime:avatar-verified") return;
  // event.data.sessionToken, event.data.tokenId, event.data.wallet
});
```

## For the partner who is building the character builder

Two ways to connect, and they can be used together.

**A. Redirect (works now, no merge required)**

1. Agree a URL for the builder.
2. Set `BUILDER_URL` to that URL and redeploy the gate.
3. After a holder signs, the gate sends the browser to `BUILDER_URL?token=...`.
4. Your server calls the gate and checks the pass. Do this on your server, not only in the browser:

```
GET https://app.bedtimecreations.com/api/session?token=THE_TOKEN
```

A good pass looks like:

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

A bad, expired, or tampered pass is rejected. If the NFT was sold after the signature, the answer is `403` with `valid: false` and the message that the Creation is no longer in that wallet. The gate reads `ownerOf` on Ethereum again at this moment. It does not trust the browser.

`POST /api/session` with `{ "token": "…" }` does the same check. Any website may call this endpoint. The token itself is the secret, so don’t log it or leave it in a public URL longer than you need.

**B. Drop the React piece into the builder later**

Copy the `src/bedtime` folder into the builder app and wrap the builder:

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
  const { status, nft, error } = useVerifiedBedtimeNFT();
  if (status === "verified" && nft) {
    // nft.image, nft.traits, nft.tokenId, nft.wallet
  }
}
```

The hook reads `?token=` on the builder’s own URL, checks it with the gate, and keeps the Creation in memory. Until `BUILDER_URL` is set, this app’s `/builder` page does that job: it shows the artwork, the traits, and the Ultra Kingdoms character built from those traits. Traits stay locked to the NFT. Piece files, the manifest format, and the Spaces settings are described in [ASSET-MANIFEST.md](ASSET-MANIFEST.md).

Trait order used on screen: Background, Skin, Eyes, Mouth, Head, Clothes, Shield, Staff. The 3D helmet uses the Helmet trait when the NFT has one, and the Head trait otherwise.

## What “verified” means

1. The wallet signs a Sign-In with Ethereum message that names the site, a one-time nonce, a 5-minute expiry, and the token id. Contract wallets are accepted (ERC-6492), not only regular private keys.
2. The server checks the signature, the nonce, the expiry, and that the message was not edited.
3. The server reads `ownerOf` on Ethereum. The signer must hold that token **right then**.
4. The server makes a signed pass (wallet, token id, image, traits, 15-minute expiry).
5. When the builder asks `/api/session`, the server checks the pass’s seal and expiry, then reads `ownerOf` **again**. A sold Creation cannot be used.

The list of a wallet’s Creations is also checked on-chain. Transfer history is read from Ethereum and each token is confirmed with `ownerOf`. If that list looks short, the app scans the collection. An Alchemy key, when present, is only a head start. `ownerOf` is the source of truth. A wallet with a zero balance is stopped and shown a link to the collection on OpenSea: [bedtime-creation-1](https://opensea.io/collection/bedtime-creation-1).

Artwork comes from the token’s `tokenURI` on IPFS.
