import {
  backgroundFor,
  cacheObjectKey,
  factionFromTraits,
  parseManifest,
  PRESIGN_SECONDS,
  resolvePieces,
  samplePlan,
  SAMPLE_UNCONFIGURED,
  type AssetManifest,
  type AssetPlan,
} from "@/lib/manifest";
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
const manifestCache = new Map<string, { at: number; manifest: AssetManifest | null }>();

export function clearManifestCache() {
  manifestCache.clear();
}

export async function loadManifest(config: SpacesConfig) {
  const key = envManifestKey();
  const cacheKey = `${config.bucket}:${key}`;
  const hit = manifestCache.get(cacheKey);
  if (hit && Date.now() - hit.at < MANIFEST_TTL_MS) return hit.manifest;

  const text = await getObjectText(config, key);
  if (text == null) {
    manifestCache.set(cacheKey, { at: Date.now(), manifest: null });
    return null;
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(text) as unknown;
  } catch {
    throw new Error("Asset manifest is not valid JSON.");
  }
  const manifest = parseManifest(parsed);
  if (!manifest) throw new Error("Asset manifest is missing version 1 or pieces.");
  manifestCache.set(cacheKey, { at: Date.now(), manifest });
  return manifest;
}

function envManifestKey() {
  const value = process.env.SPACES_MANIFEST_KEY;
  const key = typeof value === "string" && value.trim() ? value.trim() : "manifest.json";
  return key;
}

export async function buildAssetPlan(input: {
  traits: Record<string, string>;
  configPresent: boolean;
  manifest: AssetManifest | null;
  cacheKey: string | null;
  cacheExists: boolean;
  presign: (key: string) => Promise<string>;
}): Promise<AssetPlan> {
  const { traits } = input;
  if (!input.configPresent) return samplePlan(traits, SAMPLE_UNCONFIGURED);

  if (input.cacheExists && input.cacheKey) {
    return {
      mode: "cache",
      url: await input.presign(input.cacheKey),
      cacheKey: input.cacheKey,
      faction: factionFromTraits(traits, input.manifest),
      background: backgroundFor(traits, input.manifest),
      expiresIn: PRESIGN_SECONDS,
      missing: [],
    };
  }

  if (!input.manifest || !input.cacheKey) {
    return samplePlan(
      traits,
      "The model library has no manifest yet, so this is a preview built from this Creation's traits.",
    );
  }

  const resolved = resolvePieces(traits, input.manifest);
  const [pieces, animations, skeleton] = await Promise.all([
    Promise.all(
      resolved.pieces.map(async (piece) => ({
        ...piece,
        url: await input.presign(piece.key),
      })),
    ),
    Promise.all(
      resolved.animationKeys.map(async (animation) => ({
        ...animation,
        url: await input.presign(animation.key),
      })),
    ),
    resolved.skeletonKey
      ? input.presign(resolved.skeletonKey).then((url) => ({
          key: resolved.skeletonKey as string,
          url,
        }))
      : Promise.resolve(null),
  ]);

  return {
    mode: "pieces",
    cacheKey: input.cacheKey,
    faction: resolved.faction,
    background: resolved.background,
    expiresIn: PRESIGN_SECONDS,
    skeleton,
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

    const manifest = manifestResult.status === "fulfilled" ? manifestResult.value : null;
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

    if (!cached && !manifest) {
      const reason =
        manifestResult.status === "rejected"
          ? "The model library could not be read, so this is a preview built from this Creation's traits."
          : "The model library has no manifest yet, so this is a preview built from this Creation's traits.";
      return samplePlan(pass.traits, reason);
    }

    return await buildAssetPlan({
      traits: pass.traits,
      configPresent: true,
      manifest,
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
