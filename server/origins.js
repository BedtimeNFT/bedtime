// Which websites may call the standalone account API from a browser.

const SITE_ORIGINS = ["https://bedtimecreations.com", "https://www.bedtimecreations.com"];
// Vercel preview deployments of the "bedtime" project on the bedtime-creations team.
const PREVIEW_ORIGIN = /^https:\/\/bedtime-[a-z0-9-]+-bedtime-creations\.vercel\.app$/;
const LOCAL_ORIGIN = /^http:\/\/(localhost|127\.0\.0\.1)(:\d{1,5})?$/;

function extraOrigins() {
  return String(process.env.ACCOUNTS_EXTRA_ORIGINS || "")
    .split(",")
    .map((value) => value.trim().replace(/\/+$/, ""))
    .filter(Boolean);
}

export function siteOrigin() {
  return String(process.env.SITE_ORIGIN || SITE_ORIGINS[0]).trim().replace(/\/+$/, "");
}

export function isAllowedOrigin(origin) {
  if (!origin || typeof origin !== "string") return false;
  if (SITE_ORIGINS.includes(origin) || origin === siteOrigin()) return true;
  if (extraOrigins().includes(origin)) return true;
  if (process.env.ACCOUNTS_ALLOW_PREVIEWS !== "0" && PREVIEW_ORIGIN.test(origin)) return true;
  if (process.env.ACCOUNTS_ALLOW_LOCALHOST !== "0" && LOCAL_ORIGIN.test(origin)) return true;
  return false;
}

export function originOf(value) {
  try {
    const url = new URL(String(value));
    return url.protocol === "https:" || url.protocol === "http:" ? url.origin : "";
  } catch {
    return "";
  }
}
