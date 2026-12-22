import { cacheObjectKey, PRESIGN_SECONDS, samplePlan, SAMPLE_UNCONFIGURED, type AssetPlan } from "@/lib/manifest";
import {
  parseDetailsManifest,
  parseRootManifest,
  resolveBuild,
  type DetailsManifest,
  type RootManifest,
} from "@/lib/piece-manifest";
import { confirmSession } from "@/server/proof";
import {
  getObjectText,
  objectExists,
  presignGet,
  putPrivateObject,
  readSpacesConfig,
  type SpacesConfig,
} from "@/server/spaces";

const MANIFEST_TTL_MS = 60_000;
type LoadedLibrary = { root: RootManifest; details: DetailsManifest | null };

const manifestCache = new Map<string, { at: number; library: LoadedLibrary | null }>();

export function clearManifestCache() {
  manifestCache.clear();
}

async function readJson(config: SpacesConfig, key: string) {
  const text = await getObjectText(config, key);
  if (text == null) return null;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new Error("Asset manifest is not valid JSON.");
  }
}

export async function loadManifest(config: SpacesConfig) {
  const key = envManifestKey();
  const cacheKey = `${config.bucket}:${key}`;
  const hit = manifestCache.get(cacheKey);
  if (hit && Date.now() - hit.at < MANIFEST_TTL_MS) return hit.library;

  const parsed = await readJson(config, key);
  if (parsed == null) {
    manifestCache.set(cacheKey, { at: Date.now(), library: null });
    return null;
  }
  const root = parseRootManifest(parsed);
  if (!root) throw new Error("Asset manifest is missing version 1 or pieces.");

  let details: DetailsManifest | null = null;
  if (root.detailsKey) {
    const detailsRaw = await readJson(config, root.detailsKey);
    details = detailsRaw ? parseDetailsManifest(detailsRaw) : null;
    if (!details) throw new Error("Piece details manifest could not be read.");
  }

  const library = { root, details };
  manifestCache.set(cacheKey, { at: Date.now(), library });
  return library;
}

function envManifestKey() {
  const value = process.env.SPACES_MANIFEST_KEY;
  const key = typeof value === "string" && value.trim() ? value.trim() : "manifest.json";
  return key;
}

export async function buildAssetPlan(input: {
  tokenId: string;
  traits: Record<string, string>;
  configPresent: boolean;
  library: LoadedLibrary | null;
  cacheKey: string | null;
  cacheExists: boolean;
  presign: (key: string) => Promise<string>;
}): Promise<AssetPlan> {
  const { traits } = input;
  if (!input.configPresent) return samplePlan(traits, SAMPLE_UNCONFIGURED);

  if (!input.library || !input.cacheKey) {
    if (input.cacheExists && input.cacheKey) {
      return {
        mode: "cache",
        url: await input.presign(input.cacheKey),
        cacheKey: input.cacheKey,
        faction: "Candymen",
        background: "#d7eef8",
        expiresIn: PRESIGN_SECONDS,
        missing: [],
      };
    }
    return samplePlan(
      traits,
      "The model library has no manifest yet, so this is a preview built from this Creation's traits.",
    );
  }

  const resolved = resolveBuild(input.tokenId, traits, input.library.root, input.library.details);

  if (input.cacheExists && input.cacheKey) {
    return {
      mode: "cache",
      url: await input.presign(input.cacheKey),
      cacheKey: input.cacheKey,
      faction: resolved.faction,
      background: resolved.background,
      expiresIn: PRESIGN_SECONDS,
      missing: [],
    };
  }

  const [pieces, animations] = await Promise.all([
    Promise.all(
      resolved.pieces.map(async (piece) => ({
        ...piece,
        url: await input.presign(piece.key),
      })),
    ),
    resolved.idleKey
      ? input.presign(resolved.idleKey).then((url) => [
          { pose: "idle" as const, key: resolved.idleKey as string, url },
        ])
      : Promise.resolve([]),
  ]);

  return {
    mode: "pieces",
    cacheKey: input.cacheKey,
    faction: resolved.faction,
    background: resolved.background,
    expiresIn: PRESIGN_SECONDS,
    skeleton: null,
    animations,
    pieces,
    missing: resolved.missing,
  };
}

export async function loadBuilderPlan(token: string): Promise<AssetPlan> {
  const pass = await confirmSession(token);
  const config = readSpacesConfig();
  if (!config) return samplePlan(pass.traits, SAMPLE_UNCONFIGURED);

  try {
    const cacheKey = cacheObjectKey(pass.tokenId);
    const [manifestResult, cacheResult] = await Promise.allSettled([
      loadManifest(config),
      objectExists(config, cacheKey),
    ]);

    const library = manifestResult.status === "fulfilled" ? manifestResult.value : null;
    const cached = cacheResult.status === "fulfilled" ? cacheResult.value : false;
    if (manifestResult.status === "rejected") {
      console.error(
        "builder manifest failed",
        manifestResult.reason instanceof Error ? manifestResult.reason.message : "unknown",
      );
    }
    if (cacheResult.status === "rejected") {
      console.error(
        "builder cache check failed",
        cacheResult.reason instanceof Error ? cacheResult.reason.message : "unknown",
      );
    }

    if (!cached && !library) {
      const reason =
        manifestResult.status === "rejected"
          ? "The model library could not be read, so this is a preview built from this Creation's traits."
          : "The model library has no manifest yet, so this is a preview built from this Creation's traits.";
      return samplePlan(pass.traits, reason);
    }

    return await buildAssetPlan({
      tokenId: pass.tokenId,
      traits: pass.traits,
      configPresent: true,
      library,
      cacheKey,
      cacheExists: cached,
      presign: (key) => presignGet(config, key, PRESIGN_SECONDS),
    });
  } catch (error) {
    console.error("builder plan failed", error instanceof Error ? error.message : "unknown");
    return samplePlan(
      pass.traits,
      "The model library could not be opened, so this is a preview built from this Creation's traits.",
    );
  }
}

export async function storeCachedCharacter(tokenId: string, bytes: Buffer) {
  const config = readSpacesConfig();
  if (!config) return { saved: false as const, reason: "spaces-not-configured" };
  const key = cacheObjectKey(tokenId);
  if (await objectExists(config, key)) return { saved: false as const, reason: "already-cached", key };
  await putPrivateObject(config, key, bytes, "model/gltf-binary");
  return { saved: true as const, key };
}
