import { ipfsPath } from "@/lib/creation";

const GATEWAY_TIMEOUT_MS = 4_000;
const INDEX_TIMEOUT_MS = 12_000;
const INDEX_URL_TIMEOUT_MS = 8_000;
const IMAGE_ACCEPT = "image/png,image/jpeg,image/webp,image/gif,image/avif";

const PATH_GATEWAYS = [
  "https://ipfs.io/ipfs/",
  "https://dweb.link/ipfs/",
  "https://w3s.link/ipfs/",
  "https://nftstorage.link/ipfs/",
  "https://gateway.pinata.cloud/ipfs/",
  "https://ipfs.filebase.io/ipfs/",
  "https://4everland.io/ipfs/",
  "https://gw3.io/ipfs/",
];

const SUBDOMAIN_HOSTS = ["ipfs.dweb.link", "ipfs.w3s.link", "ipfs.nftstorage.link"];

const INDEX_HOSTS = ["seadn.io", "alchemy.com", "cloudinary.com"];

const CACHE_CONTROL = "public, max-age=86400, s-maxage=31536000, stale-while-revalidate=604800";

export function gatewayUrls(uri: string): string[] {
  const parsed = ipfsPath(uri);
  if (!parsed) return [];
  const suffix = parsed.rest ? `/${encodeURI(parsed.rest)}` : "";
  const urls = [
    ...SUBDOMAIN_HOSTS.map((host) => `https://${parsed.cid}.${host}${suffix}`),
    ...PATH_GATEWAYS.map((base) => `${base}${parsed.cid}${suffix}`),
  ];
  return [...new Set(urls)];
}

function detectedType(bytes: Uint8Array): string | null {
  if (bytes.length >= 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) {
    return "image/png";
  }
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  if (bytes.length >= 6 && bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x38) {
    return "image/gif";
  }
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return "image/webp";
  }
  if (bytes.length >= 12 && bytes[4] === 0x66 && bytes[5] === 0x74 && bytes[6] === 0x79 && bytes[7] === 0x70) {
    const brand = String.fromCharCode(bytes[8]!, bytes[9]!, bytes[10]!, bytes[11]!);
    if (brand === "avif" || brand === "avis") return "image/avif";
  }
  return null;
}

function isPublicHttps(value: string): boolean {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return false;
  }
  if (url.protocol !== "https:") return false;
  const host = url.hostname.toLowerCase();
  if (host === "localhost" || host.endsWith(".local") || host.endsWith(".internal") || host.includes(":")) {
    return false;
  }
  const match = /^(\d+)\.(\d+)\.(\d+)\.(\d+)$/.exec(host);
  if (!match) return true;
  const a = Number(match[1]);
  const b = Number(match[2]);
  if (a === 0 || a === 10 || a === 127 || (a === 169 && b === 254)) return false;
  if (a === 172 && b >= 16 && b <= 31) return false;
  if (a === 192 && b === 168) return false;
  return true;
}

function indexHost(value: string): boolean {
  if (!isPublicHttps(value)) return false;
  const host = new URL(value).hostname.toLowerCase();
  return INDEX_HOSTS.some((name) => host === name || host.endsWith(`.${name}`));
}

function concat(parts: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}

async function openImage(url: string, signal: AbortSignal, indexed: boolean): Promise<Response> {
  if (indexed && !indexHost(url)) throw new Error("host");
  const response = await fetch(url, {
    redirect: "follow",
    signal,
    headers: { accept: IMAGE_ACCEPT },
  });
  const finalUrl = response.url || url;
  if (!response.ok || !response.body || !isPublicHttps(finalUrl)) throw new Error("status");
  if (indexed && !indexHost(finalUrl)) throw new Error("redirect");

  const reader = response.body.getReader();
  const parts: Uint8Array[] = [];
  let total = 0;
  let ended = false;
  while (!ended && total < 8_000_000) {
    const next = await reader.read();
    if (next.value) {
      parts.push(next.value);
      total += next.value.length;
    }
    ended = next.done;
  }
  if (!ended) {
    await reader.cancel().catch(() => undefined);
    throw new Error("too large");
  }
  const bytes = concat(parts);
  const type = detectedType(bytes);
  if (!type) throw new Error("not image");

  return new Response(Buffer.from(bytes), {
    status: 200,
    headers: {
      "Content-Type": type,
      "Content-Length": String(bytes.length),
      "Cache-Control": CACHE_CONTROL,
      "Vercel-CDN-Cache-Control": CACHE_CONTROL,
    },
  });
}

async function raceUrls(urls: string[], signal: AbortSignal, indexed: boolean): Promise<Response> {
  if (urls.length === 0) throw new Error("none");
  const controllers = urls.map(() => new AbortController());
  const abortAll = () => controllers.forEach((controller) => controller.abort());
  if (signal.aborted) abortAll();
  else signal.addEventListener("abort", abortAll, { once: true });
  try {
    return await Promise.any(
      urls.map((url, index) =>
        openImage(url, controllers[index]!.signal, indexed).then((image) => {
          controllers.forEach((controller, i) => {
            if (i !== index) controller.abort();
          });
          return image;
        }),
      ),
    );
  } finally {
    signal.removeEventListener("abort", abortAll);
  }
}

async function indexedUrls(contract: string, tokenId: string, signal: AbortSignal): Promise<string[]> {
  const keys = [...new Set([process.env.ALCHEMY_API_KEY?.trim(), "demo"].filter((key): key is string => Boolean(key)))];
  for (const key of keys) {
    if (signal.aborted) break;
    try {
      const endpoint = new URL(`https://eth-mainnet.g.alchemy.com/nft/v3/${encodeURIComponent(key)}/getNFTMetadata`);
      endpoint.searchParams.set("contractAddress", contract);
      endpoint.searchParams.set("tokenId", tokenId);
      const response = await fetch(endpoint, { signal, headers: { accept: "application/json" } });
      if (!response.ok) continue;
      const body = (await response.json()) as {
        image?: { pngUrl?: string | null; originalUrl?: string | null; cachedUrl?: string | null; thumbnailUrl?: string | null };
      };
      const image = body.image ?? {};
      return [image.pngUrl, image.originalUrl, image.cachedUrl, image.thumbnailUrl].filter(
        (value): value is string => typeof value === "string" && indexHost(value),
      );
    } catch {
      continue;
    }
  }
  return [];
}

async function fromIndex(contract: string, tokenId: string, signal: AbortSignal): Promise<Response> {
  const urls = await indexedUrls(contract, tokenId, signal);
  let last: unknown = new Error("none");
  for (const url of urls) {
    if (signal.aborted) break;
    try {
      const limit = AbortSignal.timeout(INDEX_URL_TIMEOUT_MS);
      const attempt = AbortSignal.any([signal, limit]);
      return await openImage(url, attempt, true);
    } catch (error) {
      last = error;
    }
  }
  throw last instanceof Error ? last : new Error("none");
}

export async function loadArtwork(input: {
  uri: string;
  contract?: string;
  tokenId?: string;
}): Promise<Response | null> {
  const gateways = gatewayUrls(input.uri);
  if (gateways.length === 0) return null;

  const gatewayAbort = new AbortController();
  const indexAbort = new AbortController();
  const gatewayTimer = setTimeout(() => gatewayAbort.abort(), GATEWAY_TIMEOUT_MS);
  const indexTimer = setTimeout(() => indexAbort.abort(), INDEX_TIMEOUT_MS);
  const tasks: Promise<{ response: Response; source: "gateway" | "index" }>[] = [
    raceUrls(gateways, gatewayAbort.signal, false).then((response) => ({ response, source: "gateway" as const })),
  ];
  if (input.contract && input.tokenId) {
    tasks.push(
      fromIndex(input.contract, input.tokenId, indexAbort.signal).then((response) => ({
        response,
        source: "index" as const,
      })),
    );
  }

  try {
    const winner = await Promise.any(tasks);
    if (winner.source !== "gateway") gatewayAbort.abort();
    if (winner.source !== "index") indexAbort.abort();
    return winner.response;
  } catch {
    return null;
  } finally {
    clearTimeout(gatewayTimer);
    clearTimeout(indexTimer);
  }
}
