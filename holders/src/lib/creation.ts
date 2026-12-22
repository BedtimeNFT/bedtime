export const BEDTIME_CONTRACT =
  "0x013bb688d14a14185e218208ba07bb501e367edb" as const;

export const COMPANIONS_CONTRACT =
  "0xacbc81fe1f56e4138aa1bc1cf0745d5b52bacab5" as const;

export const COLLECTION_CONTRACTS = [BEDTIME_CONTRACT, COMPANIONS_CONTRACT] as const;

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
  contract: string;
  name: string;
  image: string;
  imageIpfs: string | null;
  traits: Record<string, string>;
  attributes: CreationTrait[];
};

export function openSeaItem(tokenId: string, contract: string = BEDTIME_CONTRACT) {
  return `https://opensea.io/item/ethereum/${contract}/${tokenId}`;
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
];

// These hosts still index the collection CID. Path-style URLs on the same
// networks answer with an HTML challenge, which an <img> cannot display.
const SUBDOMAIN_HOSTS = ["ipfs.dweb.link", "ipfs.w3s.link", "ipfs.nftstorage.link"];

export function ipfsGateways() {
  const custom = process.env.IPFS_GATEWAY?.trim();
  const bases = custom
    ? [custom.endsWith("/") ? custom : `${custom}/`, ...DEFAULT_GATEWAYS]
    : DEFAULT_GATEWAYS;
  return [...new Set(bases)];
}

export function ipfsPath(uri: string | null | undefined): { cid: string; rest: string } | null {
  if (!uri || !uri.startsWith("ipfs://")) return null;
  const path = uri.slice("ipfs://".length).replace(/^ipfs\//, "");
  const slash = path.indexOf("/");
  const cid = (slash === -1 ? path : path.slice(0, slash)).trim();
  const rest = slash === -1 ? "" : path.slice(slash + 1);
  if (!/^[A-Za-z0-9]+$/.test(cid)) return null;
  return { cid, rest };
}

export function ipfsToHttp(uri: string | null | undefined): string[] {
  if (!uri) return [];
  const parsed = ipfsPath(uri);
  if (!parsed) return uri.startsWith("ipfs://") ? [] : [uri];
  const { cid, rest } = parsed;
  const suffix = rest ? `/${rest}` : "";
  const urls = [
    ...SUBDOMAIN_HOSTS.map((host) => `https://${cid}.${host}${suffix}`),
    ...ipfsGateways().map((base) => `${base}${cid}${suffix}`),
  ];
  return [...new Set(urls)];
}

export function artworkSources(
  image: string,
  imageIpfs: string | null,
  contract?: string,
  tokenId?: string,
): string[] {
  const ipfs = [imageIpfs, image].find((value) => value?.startsWith("ipfs://"));
  if (ipfs && ipfsPath(ipfs)) {
    const params = new URLSearchParams({
      uri: ipfs,
      contract: (contract || BEDTIME_CONTRACT).toLowerCase(),
    });
    if (tokenId && /^\d+$/.test(tokenId)) params.set("tokenId", tokenId);
    return [`/api/art?${params.toString()}`];
  }
  if (image.startsWith("https://") || image.startsWith("http://")) return [image];
  return [];
}
