const USERNAME_RE = /^[A-Za-z0-9_]{3,16}$/;

const RESERVED = new Set(
  [
    "admin",
    "administrator",
    "mod",
    "moderator",
    "staff",
    "support",
    "system",
    "official",
    "bedtime",
    "bedtimecreations",
    "lucid",
    "lucidrealm",
    "gm",
    "game",
    "server",
    "null",
    "undefined",
    "owner",
    "root",
    "help",
    "api",
    "www",
    "mail",
    "security",
    "team",
    "dev",
    "developer",
    "npc",
    "bot",
    "you",
    "local",
  ].map((name) => name.toLowerCase())
);

const PROFANITY = [
  "fuck",
  "shit",
  "bitch",
  "asshole",
  "bastard",
  "cunt",
  "dick",
  "piss",
  "slut",
  "whore",
  "nigger",
  "nigga",
  "faggot",
  "retard",
  "rape",
  "porn",
  "nazi",
];

export const USERNAME_COOLDOWN_MS = 14 * 24 * 60 * 60 * 1000;

export function normalizeUsername(value) {
  return String(value || "").trim();
}

export function usernameKey(value) {
  return normalizeUsername(value).toLowerCase();
}

export function validateUsername(value) {
  const username = normalizeUsername(value);
  if (!USERNAME_RE.test(username)) {
    return {
      ok: false,
      error: "Username must be 3 to 16 characters: letters, numbers, or underscore.",
    };
  }
  const key = username.toLowerCase();
  if (RESERVED.has(key) || key.startsWith("admin") || key.startsWith("mod")) {
    return { ok: false, error: "That username is reserved." };
  }
  if (PROFANITY.some((word) => key.includes(word))) {
    return { ok: false, error: "That username is not allowed." };
  }
  return { ok: true, username, key };
}

export function cooldownRemainingMs(changedAt) {
  if (!changedAt) return 0;
  const elapsed = Date.now() - new Date(changedAt).getTime();
  return Math.max(0, USERNAME_COOLDOWN_MS - elapsed);
}
