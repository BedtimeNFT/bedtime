// The account API runs on its own server. Override the address at build time
// with REACT_APP_ACCOUNTS_API_URL, or set it to "same-origin" to use /api on
// the website itself (local development with npm run dev:api).
const DEFAULT_API_URL = "https://68-183-150-116.sslip.io";
const configuredUrl = (process.env.REACT_APP_ACCOUNTS_API_URL || DEFAULT_API_URL).trim();

export const ACCOUNTS_API_URL = configuredUrl === "same-origin" ? "" : configuredUrl.replace(/\/+$/, "");

// Cross-site cookies are blocked by Safari and other browsers, so the external
// API uses a bearer token instead.
const USE_BEARER = Boolean(ACCOUNTS_API_URL);
const CREDENTIALS = USE_BEARER ? "omit" : "include";
const TOKEN_KEY = "bedtime.accountToken";

function readToken() {
  try {
    return window.localStorage.getItem(TOKEN_KEY) || "";
  } catch {
    return "";
  }
}

function writeToken(token) {
  if (!USE_BEARER) return;
  try {
    if (token) window.localStorage.setItem(TOKEN_KEY, token);
    else window.localStorage.removeItem(TOKEN_KEY);
  } catch {
    // Storage is unavailable (private mode); the session just won't persist.
  }
}

function siteLink(path) {
  return USE_BEARER ? window.location.origin + path : path;
}

async function apiFetch(path, options = {}) {
  const headers = { ...(options.headers || {}) };
  const token = USE_BEARER ? readToken() : "";
  if (token) headers.Authorization = `Bearer ${token}`;
  const response = await fetch(ACCOUNTS_API_URL + path, { ...options, headers });
  if (USE_BEARER) {
    const next = response.headers.get("set-auth-token");
    if (next) writeToken(next);
    else if (token && response.status === 401 && path === "/api/account/me") writeToken("");
  }
  return response;
}

async function parse(response) {
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data.error || data.message || "Request failed");
    error.status = response.status;
    error.data = data;
    throw error;
  }
  return data;
}

export function getAccountStatus() {
  return apiFetch("/api/account/status", { credentials: CREDENTIALS }).then(parse);
}

export function getSession() {
  if (USE_BEARER && !readToken()) return Promise.resolve(null);
  return apiFetch("/api/auth/get-session", { credentials: CREDENTIALS }).then(async (response) => {
    if (response.status === 503) return parse(response);
    if (!response.ok) return null;
    const session = await response.json();
    if (USE_BEARER && !session?.user) writeToken("");
    return session;
  });
}

export function signUp({ email, password, username }) {
  return apiFetch("/api/auth/sign-up/email", {
    method: "POST",
    credentials: CREDENTIALS,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password, username, name: username, callbackURL: siteLink("/account") }),
  }).then(parse);
}

export function signIn({ email, password }) {
  return apiFetch("/api/auth/sign-in/email", {
    method: "POST",
    credentials: CREDENTIALS,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  }).then(parse);
}

export function signOut() {
  return apiFetch("/api/auth/sign-out", {
    method: "POST",
    credentials: CREDENTIALS,
    headers: { "Content-Type": "application/json" },
    body: "{}",
  })
    .then(parse)
    .finally(() => writeToken(""));
}

export function requestPasswordReset(email) {
  return apiFetch("/api/auth/request-password-reset", {
    method: "POST",
    credentials: CREDENTIALS,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, redirectTo: siteLink("/reset-password") }),
  }).then(parse);
}

export function resetPassword({ token, newPassword }) {
  return apiFetch("/api/auth/reset-password", {
    method: "POST",
    credentials: CREDENTIALS,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ token, newPassword }),
  }).then(parse);
}

export function sendVerificationEmail(email) {
  return apiFetch("/api/auth/send-verification-email", {
    method: "POST",
    credentials: CREDENTIALS,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, callbackURL: siteLink("/account") }),
  }).then(parse);
}

export function signInGoogle() {
  return apiFetch("/api/auth/sign-in/social", {
    method: "POST",
    credentials: CREDENTIALS,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ provider: "google", callbackURL: siteLink("/account") }),
  }).then(parse);
}

export function checkUsername(username) {
  return apiFetch(`/api/account/username?u=${encodeURIComponent(username)}`, {
    credentials: CREDENTIALS,
  }).then(parse);
}

export function getMe() {
  if (USE_BEARER && !readToken()) {
    return Promise.reject(Object.assign(new Error("Sign in required"), { status: 401 }));
  }
  return apiFetch("/api/account/me", { credentials: CREDENTIALS }).then(parse);
}

export function saveProfile(body) {
  return apiFetch("/api/account/profile", {
    method: "PATCH",
    credentials: CREDENTIALS,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  }).then(parse);
}

export function saveFaction(faction) {
  return apiFetch("/api/account/faction", {
    method: "POST",
    credentials: CREDENTIALS,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ faction }),
  }).then(parse);
}

export function saveUsername(username) {
  return apiFetch("/api/account/username", {
    method: "POST",
    credentials: CREDENTIALS,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username }),
  }).then(parse);
}

export function getNfts() {
  return apiFetch("/api/account/nfts", { credentials: CREDENTIALS }).then(parse);
}

async function walletRequest(path, body, failure) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  try {
    let response;
    try {
      response = await apiFetch(path, {
        method: "POST",
        credentials: CREDENTIALS,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal: controller.signal,
      });
    } catch {
      throw new Error(
        controller.signal.aborted
          ? failure + " The account server did not respond in time. Try again."
          : failure + " Could not reach the account server. Check your connection and try again."
      );
    }

    let data = null;
    try {
      data = await response.json();
    } catch {
      if (controller.signal.aborted) {
        throw new Error(failure + " The account server did not respond in time. Try again.");
      }
    }
    if (!response.ok) {
      const detail = response.status === 401 && (!data?.error || data.error === "Sign in required" || data.error === "Bearer token required")
        ? "Your sign-in has expired or is missing on this site. Sign in again and retry."
        : data?.error || data?.message || ("Account server error (" + response.status + "). Try again.");
      const error = new Error(failure + " " + (typeof detail === "string" ? detail : "Try again."));
      error.status = response.status;
      error.data = data;
      throw error;
    }
    if (!data || typeof data !== "object") {
      throw new Error(failure + " The account server returned an invalid response. Try again.");
    }
    return data;
  } finally {
    clearTimeout(timer);
  }
}

export async function createWalletNonce(address) {
  const data = await walletRequest(
    "/api/account/wallets/nonce",
    { address },
    "Could not start linking your wallet."
  );
  if (typeof data.message !== "string" || !data.message) {
    throw new Error("Could not start linking your wallet. The account server returned an invalid response. Try again.");
  }
  return data;
}

export async function linkWallet(body) {
  const data = await walletRequest("/api/account/wallets", body, "Could not link your wallet.");
  if (!Array.isArray(data.wallets) || data.wallets.length === 0) {
    throw new Error("Could not link your wallet. The account server did not confirm the link. Reload the page to check.");
  }
  return data;
}

export function unlinkWallet(address) {
  return apiFetch("/api/account/wallets", {
    method: "DELETE",
    credentials: CREDENTIALS,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ address }),
  }).then(parse);
}
