export const BEDTIME_CONTRACT =
  "0x013bb688d14a14185e218208ba07bb501e367edb" as const;

export const COLLECTION_NAME = "Bedtime Creation";
export const COLLECTION_SYMBOL = "BCV2";
export const CHAIN_ID = 1;

export const OPENSEA_COLLECTION =
  "https://opensea.io/collection/bedtime-creation-1";

export const STORY_SITE = "https://bedtimecreations.com";
export const DISCORD_URL = "https://discord.gg/bedtimecreations";
export const X_URL = "https://x.com/bedtimenft";
export const RECOMMENDED_HOST = "app.bedtimecreations.com";

export const TRAIT_ORDER = [
  "Background",
  "Skin",
  "Eyes",
  "Mouth",
  "Head",
  "Clothes",
  "Shield",
  "Staff",
] as const;

export type CreationTrait = {
  trait_type: string;
  value: string;
};

export type Creation = {
  tokenId: string;
  name: string;
  image: string;
  imageIpfs: string | null;
  traits: Record<string, string>;
  attributes: CreationTrait[];
};

export function openSeaItem(tokenId: string) {
  return `https://opensea.io/item/ethereum/${BEDTIME_CONTRACT}/${tokenId}`;
}

export function etherscanAddress() {
  return `https://etherscan.io/address/${BEDTIME_CONTRACT}`;
}

export function shortAddress(address: string) {
  if (address.length < 10) return address;
  return `${address.slice(0, 6)}…${address.slice(-4)}`;
}

export function orderedTraits(traits: Record<string, string>): CreationTrait[] {
  const known = TRAIT_ORDER.filter((name) => traits[name]);
  const rest = Object.keys(traits)
    .filter((name) => !known.includes(name as (typeof TRAIT_ORDER)[number]))
    .sort();
  return [...known, ...rest].map((trait_type) => ({
    trait_type,
    value: traits[trait_type] ?? "",
  }));
}

const DEFAULT_GATEWAYS = [
  "https://ipfs.filebase.io/ipfs/",
  "https://gateway.pinata.cloud/ipfs/",
  "https://dweb.link/ipfs/",
  "https://ipfs.io/ipfs/",
  "https://w3s.link/ipfs/",
];

export function ipfsGateways() {
  const custom = process.env.IPFS_GATEWAY?.trim();
  const bases = custom
    ? [custom.endsWith("/") ? custom : `${custom}/`, ...DEFAULT_GATEWAYS]
    : DEFAULT_GATEWAYS;
  return [...new Set(bases)];
}

export function ipfsToHttp(uri: string | null | undefined): string[] {
  if (!uri) return [];
  if (!uri.startsWith("ipfs://")) return [uri];
  const path = uri.slice("ipfs://".length).replace(/^ipfs\//, "");
  return ipfsGateways().map((base) => `${base}${path}`);
}
