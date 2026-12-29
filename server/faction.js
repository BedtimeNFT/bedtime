export const FACTIONS = [
  { id: "woodlanders", label: "Woodlanders" },
  { id: "frostlanders", label: "Frostlanders" },
  { id: "candymen", label: "Candymen" },
  { id: "mystic", label: "Mystics" },
  { id: "demons", label: "Demons" },
];

const ALIASES = {
  mystics: "mystic",
  demon: "demons",
};

export const FACTION_IDS = FACTIONS.map((faction) => faction.id);
export const FACTION_COOLDOWN_MS = 30 * 24 * 60 * 60 * 1000;

export function normalizeFaction(value) {
  const raw = String(value || "").trim().toLowerCase();
  if (!raw) return "";
  return ALIASES[raw] || raw;
}

export function validateFaction(value) {
  const faction = normalizeFaction(value);
  if (!FACTION_IDS.includes(faction)) {
    return {
      ok: false,
      error: `Faction must be one of: ${FACTION_IDS.join(", ")}.`,
    };
  }
  return { ok: true, faction };
}

export function factionCooldownRemainingMs(changedAt) {
  if (!changedAt) return 0;
  const elapsed = Date.now() - new Date(changedAt).getTime();
  return Math.max(0, FACTION_COOLDOWN_MS - elapsed);
}

export function factionLabel(id) {
  return FACTIONS.find((faction) => faction.id === id)?.label || null;
}

// The Godot game spells its faction ids differently (data/factions/factions.json).
export function gameFactionId(id) {
  return factionLabel(id);
}
