import { BEDTIME_CONTRACT } from "@/lib/creation";
import type { PieceFit, RootSlot } from "@/lib/piece-manifest";

export const PIECE_CATEGORIES = [
  "body",
  "clothes",
  "helmet",
  "hair",
  "hornsHair",
  "staff",
  "shield",
  "gauntlets",
  "eyes",
  "mouth",
  "mouthClosed",
] as const;

export type PieceCategory = (typeof PIECE_CATEGORIES)[number];

export const POSE_NAMES = ["idle", "walk", "run"] as const;

export type PoseName = (typeof POSE_NAMES)[number];

export const PRESIGN_SECONDS = 600;

/** Vercel rejects function bodies over 4.5 MB, so cached GLBs stay under 4 MB. */
export const MAX_CACHED_GLB_BYTES = 4 * 1024 * 1024;

export const SAMPLE_UNCONFIGURED =
  "The character models are not connected yet, so this is a preview built from this Creation's traits.";

const TRAIT_ALIASES: Record<PieceCategory, readonly string[]> = {
  body: ["Skin"],
  clothes: ["Clothes"],
  helmet: ["Helmet", "Head"],
  hair: ["Hair", "Skin"],
  hornsHair: ["Skin"],
  staff: ["Staff"],
  shield: ["Shield"],
  gauntlets: ["Shield"],
  eyes: ["Eyes"],
  mouth: ["Mouth"],
  mouthClosed: ["Mouth"],
};

const FACTION_TRAITS = ["Faction", "Kingdom", "Ultra Kingdom"] as const;

const KNOWN_BACKGROUNDS: Record<string, string> = {
  "Cold Blue": "#8ec8ea",
};

export type AssetManifest = {
  version: 1;
  defaultFaction: string;
  skeletonKey: string | null;
  /** Idle clip per faction. Walk and Run are clips inside every body GLB. */
  idleKeys: Record<string, string>;
  pieces: Record<PieceCategory, Record<string, string>>;
  backgrounds: Record<string, string>;
};

export type MissingPiece = {
  category: RootSlot;
  trait: string;
  reason: string;
};

export type ResolvedPiece = {
  category: RootSlot;
  trait: string;
  key: string;
};

export type AssetPlan =
  | {
      mode: "sample";
      reason: string;
      faction: string;
      background: string;
      missing: MissingPiece[];
    }
  | {
      mode: "cache";
      url: string;
      cacheKey: string;
      faction: string;
      background: string;
      expiresIn: number;
      missing: MissingPiece[];
    }
  | {
      mode: "pieces";
      cacheKey: string;
      faction: string;
      background: string;
      expiresIn: number;
      skeleton: { key: string; url: string } | null;
      animations: { pose: PoseName; key: string; url: string }[];
      pieces: { category: RootSlot; trait: string; key: string; url: string; fit: PieceFit }[];
      missing: MissingPiece[];
    };

const EMPTY_PIECES = (): AssetManifest["pieces"] => ({
  body: {},
  clothes: {},
  helmet: {},
  hair: {},
  hornsHair: {},
  staff: {},
  shield: {},
  gauntlets: {},
  eyes: {},
  mouth: {},
  mouthClosed: {},
});

export function assertSafeKey(key: string) {
  if (
    !key ||
    key.length > 512 ||
    key.startsWith("/") ||
    key.includes("\\") ||
    key.includes("..") ||
    key.includes("://") ||
    key.includes("\0")
  ) {
    throw new Error("Unsafe object key");
  }
}

function safeKey(value: unknown) {
  if (typeof value !== "string") return null;
  const key = value.trim();
  try {
    assertSafeKey(key);
  } catch {
    return null;
  }
  return key;
}

function cleanTrait(value: string | undefined) {
  if (!value) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (/^(none|null|empty|n\/a|na)$/i.test(trimmed)) return null;
  return trimmed;
}

function isHexColor(value: string) {
  return /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(value);
}

function stringMap(value: unknown) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const out: Record<string, string> = {};
  for (const [name, key] of Object.entries(value)) {
    const safe = safeKey(key);
    const trait = name.trim();
    if (!trait || !safe) continue;
    out[trait] = safe;
  }
  return out;
}

export function parseManifest(raw: unknown): AssetManifest | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const record = raw as Record<string, unknown>;
  if (record.version !== 1) return null;
  if (!record.pieces || typeof record.pieces !== "object" || Array.isArray(record.pieces)) {
    return null;
  }
  const source = record.pieces as Record<string, unknown>;
  const body = stringMap(source.body);
  if (!body) return null;

  const pieces = EMPTY_PIECES();
  pieces.body = body;
  for (const category of PIECE_CATEGORIES) {
    if (category === "body") continue;
    pieces[category] = stringMap(source[category]) ?? {};
  }

  const idleKeys = stringMap(record.idleKeys) ?? {};

  const backgrounds: Record<string, string> = {};
  const backgroundMap = stringMap(record.backgrounds);
  if (backgroundMap) {
    for (const [name, color] of Object.entries(backgroundMap)) {
      if (isHexColor(color)) backgrounds[name] = color;
    }
  }

  let defaultFaction = "kingdom";
  if (typeof record.defaultFaction === "string") {
    const faction = record.defaultFaction.trim();
    if (faction && !faction.includes("/")) defaultFaction = faction;
  }

  return {
    version: 1,
    defaultFaction,
    skeletonKey: safeKey(record.skeletonKey),
    idleKeys,
    pieces,
    backgrounds,
  };
}

export function factionFromTraits(
  traits: Record<string, string>,
  manifest?: Pick<AssetManifest, "defaultFaction"> | null,
) {
  for (const name of FACTION_TRAITS) {
    const value = cleanTrait(traits[name]);
    if (value) return value;
  }
  return manifest?.defaultFaction || "kingdom";
}

export function traitForCategory(category: PieceCategory, traits: Record<string, string>) {
  for (const name of TRAIT_ALIASES[category]) {
    const value = cleanTrait(traits[name]);
    if (value) return value;
  }
  return null;
}

export function lookupPieceKey(
  manifest: AssetManifest,
  category: PieceCategory,
  trait: string,
  faction: string,
) {
  const table = manifest.pieces[category] ?? {};
  if (category === "body") {
    return table[`${faction}/${trait}`] ?? table[trait] ?? null;
  }
  return table[trait] ?? null;
}

export function resolvePieces(traits: Record<string, string>, manifest: AssetManifest) {
  const faction = factionFromTraits(traits, manifest);
  const pieces: ResolvedPiece[] = [];
  const missing: MissingPiece[] = [];

  for (const category of PIECE_CATEGORIES) {
    const trait = traitForCategory(category, traits);
    if (!trait) continue;
    const key = lookupPieceKey(manifest, category, trait, faction);
    if (!key) {
      missing.push({
        category,
        trait,
        reason: "Not listed in the asset manifest.",
      });
      continue;
    }
    pieces.push({ category, trait, key });
  }

  const idleKey = manifest.idleKeys[faction];
  const animationKeys = idleKey ? [{ pose: "idle" as const, key: idleKey }] : [];

  return {
    faction,
    background: backgroundFor(traits, manifest),
    pieces,
    missing,
    skeletonKey: manifest.skeletonKey,
    animationKeys,
  };
}

export function backgroundFor(
  traits: Record<string, string>,
  manifest?: { backgrounds?: Record<string, string> } | null,
) {
  const name = cleanTrait(traits.Background);
  if (!name) return "#d7eef8";
  const listed = manifest?.backgrounds?.[name];
  if (listed && isHexColor(listed)) return listed;
  if (KNOWN_BACKGROUNDS[name]) return KNOWN_BACKGROUNDS[name];
  return hashColor(name, 0.42, 0.78);
}

export function hashColor(name: string, saturation = 0.52, lightness = 0.46) {
  let hash = 2166136261;
  for (let index = 0; index < name.length; index += 1) {
    hash ^= name.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  const hue = (hash >>> 0) % 360;
  return hslToHex(hue, saturation, lightness);
}

function hslToHex(hue: number, saturation: number, lightness: number) {
  const chroma = (1 - Math.abs(2 * lightness - 1)) * saturation;
  const channel = chroma * (1 - Math.abs(((hue / 60) % 2) - 1));
  const match = lightness - chroma / 2;
  let red = 0;
  let green = 0;
  let blue = 0;
  if (hue < 60) [red, green, blue] = [chroma, channel, 0];
  else if (hue < 120) [red, green, blue] = [channel, chroma, 0];
  else if (hue < 180) [red, green, blue] = [0, chroma, channel];
  else if (hue < 240) [red, green, blue] = [0, channel, chroma];
  else if (hue < 300) [red, green, blue] = [channel, 0, chroma];
  else [red, green, blue] = [chroma, 0, channel];
  const hex = [red, green, blue]
    .map((value) => Math.round((value + match) * 255).toString(16).padStart(2, "0"))
    .join("");
  return `#${hex}`;
}

export function cacheObjectKey(tokenId: string) {
  if (!/^\d{1,10}$/.test(tokenId)) {
    throw new Error("Invalid token id");
  }
  return `cache/v2/${BEDTIME_CONTRACT.toLowerCase()}/${tokenId}.glb`;
}

export function samplePlan(traits: Record<string, string>, reason: string): AssetPlan {
  return {
    mode: "sample",
    reason,
    faction: factionFromTraits(traits),
    background: backgroundFor(traits),
    missing: [],
  };
}

export function pieceTitle(category: PieceCategory) {
  switch (category) {
    case "body":
      return "Body";
    case "clothes":
      return "Clothes";
    case "helmet":
      return "Helmet";
    case "hair":
    case "hornsHair":
      return "Hair";
    case "gauntlets":
      return "Gauntlets";
    case "mouthClosed":
      return "Mouth";
    case "staff":
      return "Staff";
    case "shield":
      return "Shield";
    case "eyes":
      return "Eyes";
    case "mouth":
      return "Mouth";
    default:
      return category;
  }
}

export function canonicalPose(name: string): PoseName | null {
  const tokens = name.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
  for (const pose of POSE_NAMES) {
    if (tokens.some((token) => token === pose || token.startsWith(pose))) return pose;
  }
  return null;
}

export function isGlb(bytes: Uint8Array) {
  if (bytes.byteLength < 20) return false;
  if (String.fromCharCode(bytes[0]!, bytes[1]!, bytes[2]!, bytes[3]!) !== "glTF") return false;
  const version = bytes[4]! | (bytes[5]! << 8) | (bytes[6]! << 16) | (bytes[7]! << 24);
  return version === 2;
}

export function creationFileName(tokenId: string, extension: "png" | "glb") {
  const safe = /^\d+$/.test(tokenId) ? tokenId : "creation";
  return `bedtime-creation-${safe}.${extension}`;
}
