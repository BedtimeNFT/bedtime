const metadataCache = new Map();
const METADATA_CONCURRENCY = 6;
let activeMetadata = 0;
const metadataQueue = [];

function finishMetadataJob() {
  activeMetadata -= 1;
  pumpMetadataQueue();
}

function pumpMetadataQueue() {
  if (activeMetadata >= METADATA_CONCURRENCY || metadataQueue.length === 0) return;
  const job = metadataQueue.shift();
  activeMetadata += 1;
  Promise.resolve()
    .then(job)
    .catch(() => {})
    .finally(finishMetadataJob);
  pumpMetadataQueue();
}

function enqueueMetadata(task) {
  return new Promise((resolve, reject) => {
    metadataQueue.push(() => task().then(resolve, reject));
    pumpMetadataQueue();
  });
}

export function defaultNftName(nft) {
  const collection = nft?.name || "NFT";
  return `${collection} #${nft?.tokenId ?? ""}`.trim();
}

export function thumbnailUrl(imageUrl) {
  if (!imageUrl) return "";
  try {
    const url = new URL(imageUrl, window.location.origin);
    if (url.hostname.endsWith("seadn.io") && !url.searchParams.has("w")) {
      url.searchParams.set("w", "250");
    }
    return url.toString();
  } catch {
    return imageUrl;
  }
}

export function companionImageUrl(tokenId) {
  return `/nft/images/${encodeURIComponent(tokenId)}.png`;
}

async function fetchOpenSeaMetadata(contract, tokenId) {
  const response = await fetch(
    `https://api.opensea.io/api/v2/metadata/ethereum/${contract}/${tokenId}`,
    { headers: { Accept: "application/json" } }
  );
  if (!response.ok) throw new Error("metadata unavailable");
  const data = await response.json();
  return {
    name: typeof data?.name === "string" ? data.name : "",
    image: thumbnailUrl(data?.image || ""),
  };
}

export function loadNftMedia(nft) {
  const key = `${String(nft.contract || "").toLowerCase()}:${nft.tokenId}`;
  if (metadataCache.has(key)) return metadataCache.get(key);

  const pending = enqueueMetadata(async () => {
    try {
      const media = await fetchOpenSeaMetadata(nft.contract, nft.tokenId);
      if (!media.image && nft.collection === "companions") {
        media.image = companionImageUrl(nft.tokenId);
      }
      if (!media.name) media.name = defaultNftName(nft);
      metadataCache.set(key, Promise.resolve(media));
      return media;
    } catch {
      const fallback = {
        name: defaultNftName(nft),
        image: nft.collection === "companions" ? companionImageUrl(nft.tokenId) : "",
      };
      metadataCache.set(key, Promise.resolve(fallback));
      return fallback;
    }
  });

  metadataCache.set(key, pending);
  return pending;
}

export function nftMatchesQuery(nft, query) {
  const needle = query.trim().toLowerCase();
  if (!needle) return true;
  const tokenId = String(nft.tokenId || "").toLowerCase();
  const names = [defaultNftName(nft), nft.name]
    .filter(Boolean)
    .map((value) => String(value).toLowerCase());
  return tokenId.includes(needle.replace(/^#/, "")) || names.some((name) => name.includes(needle));
}
