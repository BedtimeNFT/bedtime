import { assertSafeKey } from "@/lib/manifest";

export const ROOT_SLOTS = [
  "body",
  "clothes",
  "eyes",
  "hair",
  "helmet",
  "mouth",
  "mouthClosed",
  "shield",
  "staff",
  "gauntlets",
  "hornsHair",
] as const;

export type RootSlot = (typeof ROOT_SLOTS)[number];

export type PieceFit = {
  hideBodyParts: string[];
  maskMode: string | null;
  vertexOffsets: Record<string, Record<string, [number, number, number]>>;
  hideFaces: Record<string, number[][]>;
  morph: string | null;
  morphNames: string[];
};

export type RootManifest = {
  version: 1;
  defaultFaction: string;
  detailsKey: string | null;
  factionByToken: Record<string, string>;
  animationKeysByFaction: Record<string, { idle: string | null }>;
  pieces: Record<RootSlot, Record<string, string>>;
  backgrounds: Record<string, string>;
};

export type DetailsManifest = {
  fits: Map<string, PieceFit>;
  tokenOverrides: Record<string, Partial<Record<RootSlot, { key: string; fit: PieceFit }>>>;
};

export type ResolvedBuildPiece = {
  category: RootSlot;
  trait: string;
  key: string;
  fit: PieceFit;
};

const EMPTY_FIT: PieceFit = {
  hideBodyParts: [],
  maskMode: null,
  vertexOffsets: {},
  hideFaces: {},
  morph: null,
  morphNames: [],
};

const KEEP_HORNS_HEADS = new Set(["Crown", "Gold Claws", "Head Wrap"]);

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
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

function stringMap(value: unknown) {
  const record = asRecord(value);
  if (!record) return null;
  const out: Record<string, string> = {};
  for (const [name, key] of Object.entries(record)) {
    const safe = safeKey(key);
    if (!name.trim() || !safe) continue;
    out[name.trim()] = safe;
  }
  return out;
}

function clean(value: string | undefined) {
  if (!value) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (/^(none|null|empty|n\/a|na|no shield|no staff)$/i.test(trimmed)) return null;
  return trimmed;
}

function emptyPieces(): RootManifest["pieces"] {
  return {
    body: {},
    clothes: {},
    eyes: {},
    hair: {},
    helmet: {},
    mouth: {},
    mouthClosed: {},
    shield: {},
    staff: {},
    gauntlets: {},
    hornsHair: {},
  };
}

export function parseRootManifest(raw: unknown): RootManifest | null {
  const record = asRecord(raw);
  if (!record || record.version !== 1) return null;
  const source = asRecord(record.pieces);
  if (!source) return null;
  const body = stringMap(source.body);
  if (!body || Object.keys(body).length === 0) return null;

  const pieces = emptyPieces();
  pieces.body = body;
  for (const slot of ROOT_SLOTS) {
    if (slot === "body") continue;
    pieces[slot] = stringMap(source[slot]) ?? {};
  }

  const factionByToken: Record<string, string> = {};
  const factions = asRecord(record.factionByToken);
  if (factions) {
    for (const [tokenId, faction] of Object.entries(factions)) {
      if (typeof faction === "string" && faction.trim()) factionByToken[tokenId] = faction.trim();
    }
  }

  const animationKeysByFaction: RootManifest["animationKeysByFaction"] = {};
  const byFaction = asRecord(record.animationKeysByFaction);
  if (byFaction) {
    for (const [faction, value] of Object.entries(byFaction)) {
      const entry = asRecord(value);
      const idle = entry ? safeKey(entry.idle) : null;
      animationKeysByFaction[faction] = { idle };
    }
  }

  const backgrounds: Record<string, string> = {};
  const backgroundMap = stringMap(record.backgrounds);
  if (backgroundMap) {
    for (const [name, color] of Object.entries(backgroundMap)) {
      if (/^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(color)) backgrounds[name] = color;
    }
  }

  const defaultFaction =
    typeof record.defaultFaction === "string" && record.defaultFaction.trim()
      ? record.defaultFaction.trim()
      : "Candymen";

  return {
    version: 1,
    defaultFaction,
    detailsKey: safeKey(record.detailsKey),
    factionByToken,
    animationKeysByFaction,
    pieces,
    backgrounds,
  };
}

function parseOffsets(value: unknown): PieceFit["vertexOffsets"] {
  const meshes = asRecord(value);
  if (!meshes) return {};
  const out: PieceFit["vertexOffsets"] = {};
  for (const [mesh, table] of Object.entries(meshes)) {
    const rows = asRecord(table);
    if (!rows) continue;
    const parsed: Record<string, [number, number, number]> = {};
    for (const [vid, delta] of Object.entries(rows)) {
      if (!Array.isArray(delta) || delta.length < 3) continue;
      const xyz = delta.slice(0, 3).map((item) => Number(item));
      if (xyz.some((item) => !Number.isFinite(item))) continue;
      parsed[vid] = [xyz[0]!, xyz[1]!, xyz[2]!];
    }
    out[mesh] = parsed;
  }
  return out;
}

function parseHideFaces(value: unknown): PieceFit["hideFaces"] {
  const meshes = asRecord(value);
  if (!meshes) return {};
  const out: PieceFit["hideFaces"] = {};
  for (const [mesh, faces] of Object.entries(meshes)) {
    if (!Array.isArray(faces)) continue;
    out[mesh] = faces
      .filter((face): face is unknown[] => Array.isArray(face))
      .map((face) => face.map((item) => Number(item)).filter((item) => Number.isFinite(item)));
  }
  return out;
}

function parseFit(entry: Record<string, unknown>): PieceFit {
  const hide = Array.isArray(entry.hide_body_parts)
    ? entry.hide_body_parts.filter((item): item is string => typeof item === "string")
    : [];
  const morphs = asRecord(entry.morphs);
  const morphNames = morphs
    ? Object.values(morphs).flatMap((value) =>
        Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [],
      )
    : [];
  return {
    hideBodyParts: hide,
    maskMode: typeof entry.mask_mode === "string" ? entry.mask_mode : null,
    vertexOffsets: parseOffsets(entry.vertex_offsets),
    hideFaces: parseHideFaces(entry.hide_faces),
    morph: null,
    morphNames,
  };
}

export function parseDetailsManifest(raw: unknown): DetailsManifest | null {
  const record = asRecord(raw);
  if (!record) return null;
  const fits = new Map<string, PieceFit>();
  const factions = asRecord(record.factions);
  if (factions) {
    for (const faction of Object.values(factions)) {
      const categories = asRecord(asRecord(faction)?.categories);
      if (!categories) continue;
      for (const table of Object.values(categories)) {
        const pieces = asRecord(table);
        if (!pieces) continue;
        for (const entry of Object.values(pieces)) {
          const piece = asRecord(entry);
          const key = piece ? safeKey(piece.key) : null;
          if (!piece || !key) continue;
          fits.set(key, parseFit(piece));
        }
      }
    }
  }

  const tokenOverrides: DetailsManifest["tokenOverrides"] = {};
  const overrides = asRecord(record.tokenOverrides);
  if (overrides) {
    for (const [tokenId, slots] of Object.entries(overrides)) {
      const slotMap = asRecord(slots);
      if (!slotMap) continue;
      const parsed: Partial<Record<RootSlot, { key: string; fit: PieceFit }>> = {};
      for (const slot of ROOT_SLOTS) {
        const entry = asRecord(slotMap[slot]);
        const key = entry ? safeKey(entry.key) : null;
        if (!entry || !key) continue;
        const fit = parseFit(entry);
        fits.set(key, fit);
        parsed[slot] = { key, fit };
      }
      tokenOverrides[tokenId] = parsed;
    }
  }

  return { fits, tokenOverrides };
}

function lookup(table: Record<string, string>, faction: string, trait: string) {
  return table[`${faction}/${trait}`] ?? table[trait] ?? null;
}

function morphName(faction: string, headwear: string | null) {
  if (!headwear) return null;
  if (faction === "Candymen") {
    const base = headwear.replace(/\s+Helmet$/i, "").trim().replace(/\s+/g, "_");
    return base ? `Helmet_${base}` : null;
  }
  const token = headwear.trim().replace(/\s+/g, "_");
  if (faction === "Woodlanders") return `Hat_${token}`;
  if (faction === "Frostlanders" || faction === "Demons") return `Head_${token}`;
  return null;
}

function hairChoice(
  faction: string,
  traits: Record<string, string>,
  pieces: RootManifest["pieces"],
): { trait: string; key: string } | null {
  const skin = clean(traits.Skin);
  const head = clean(traits.Helmet) ?? clean(traits.Head);
  const hairTrait = clean(traits.Hair);
  if (faction === "Candymen" && skin) {
    const key = lookup(pieces.hair, faction, skin);
    return key ? { trait: skin, key } : null;
  }
  if (faction === "Demons" && skin) {
    if (head === "Head Wrap") return null;
    const table = head && KEEP_HORNS_HEADS.has(head) ? pieces.hornsHair : pieces.hair;
    const key = lookup(table, faction, skin);
    return key ? { trait: skin, key } : null;
  }
  if (faction === "Frostlanders") {
    if (head || !hairTrait) return null;
    const key = lookup(pieces.hair, faction, hairTrait);
    return key ? { trait: hairTrait, key } : null;
  }
  if (faction === "Woodlanders" && hairTrait) {
    const key = lookup(pieces.hair, faction, hairTrait);
    return key ? { trait: hairTrait, key } : null;
  }
  return null;
}

export function resolveBuild(
  tokenId: string,
  traits: Record<string, string>,
  root: RootManifest,
  details: DetailsManifest | null,
) {
  const faction =
    root.factionByToken[tokenId] ||
    clean(traits.Faction) ||
    clean(traits.Kingdom) ||
    root.defaultFaction;
  const overrides = details?.tokenOverrides[tokenId] ?? {};
  const pieces: ResolvedBuildPiece[] = [];
  const missing: { category: RootSlot; trait: string; reason: string }[] = [];

  const add = (category: RootSlot, trait: string | null, key: string | null, morph: string | null) => {
    const override = overrides[category];
    const chosenKey = override?.key ?? key;
    const chosenTrait = override ? `${trait ?? category} (token)` : trait;
    if (!chosenKey || !chosenTrait) {
      if (trait) missing.push({ category, trait, reason: "Not listed in the asset manifest." });
      return;
    }
    const fit = { ...(override?.fit ?? details?.fits.get(chosenKey) ?? EMPTY_FIT) };
    if ((category === "hair" || category === "hornsHair") && morph && (fit.morphNames.length === 0 || fit.morphNames.includes(morph))) {
      fit.morph = morph;
    }
    pieces.push({ category, trait: chosenTrait, key: chosenKey, fit });
  };

  const skin = clean(traits.Skin);
  add("body", skin, skin ? lookup(root.pieces.body, faction, skin) : null, null);

  const clothes = clean(traits.Clothes);
  add("clothes", clothes, clothes ? lookup(root.pieces.clothes, faction, clothes) : null, null);

  const headwear = clean(traits.Helmet) ?? clean(traits.Head);
  add("helmet", headwear, headwear ? lookup(root.pieces.helmet, faction, headwear) : null, null);

  const hair = hairChoice(faction, traits, root.pieces);
  const hairSlot: RootSlot =
    faction === "Demons" && headwear && KEEP_HORNS_HEADS.has(headwear) && headwear !== "Head Wrap"
      ? "hornsHair"
      : "hair";
  if (overrides.hair) {
    const fit = { ...overrides.hair.fit };
    const morph = morphName(faction, headwear);
    if (morph && (fit.morphNames.length === 0 || fit.morphNames.includes(morph))) fit.morph = morph;
    pieces.push({
      category: "hair",
      trait: hair?.trait ?? "Hair",
      key: overrides.hair.key,
      fit,
    });
  } else if (hair) {
    add(hairSlot, hair.trait, hair.key, morphName(faction, headwear));
  }

  const eyes = clean(traits.Eyes);
  add("eyes", eyes, eyes ? lookup(root.pieces.eyes, faction, eyes) : null, null);

  const mouth = clean(traits.Mouth);
  add("mouth", mouth, mouth ? lookup(root.pieces.mouth, faction, mouth) : null, null);

  const staff = clean(traits.Staff);
  add("staff", staff, staff ? lookup(root.pieces.staff, faction, staff) : null, null);

  const shield = clean(traits.Shield);
  if (shield) {
    const shieldKey = lookup(root.pieces.shield, faction, shield) ?? lookup(root.pieces.gauntlets, faction, shield);
    const slot: RootSlot = lookup(root.pieces.gauntlets, faction, shield) && !lookup(root.pieces.shield, faction, shield)
      ? "gauntlets"
      : "shield";
    add(slot, shield, shieldKey, null);
  }

  const idle = root.animationKeysByFaction[faction]?.idle ?? null;
  const backgroundName = clean(traits.Background);
  const background =
    (backgroundName && root.backgrounds[backgroundName]) || "#d7eef8";

  return { faction, background, pieces, missing, idleKey: idle };
}
