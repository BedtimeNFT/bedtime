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
  return fetch("/api/account/status", { credentials: "include" }).then(parse);
}

export function getSession() {
  return fetch("/api/auth/get-session", { credentials: "include" }).then(async (response) => {
    if (response.status === 503) return parse(response);
    if (!response.ok) return null;
    return response.json();
  });
}

export function signUp({ email, password, username }) {
  return fetch("/api/auth/sign-up/email", {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password, username, name: username }),
  }).then(parse);
}

export function signIn({ email, password }) {
  return fetch("/api/auth/sign-in/email", {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  }).then(parse);
}

export function signOut() {
  return fetch("/api/auth/sign-out", {
    method: "POST",
    credentials: "include",
  }).then(parse);
}

export function requestPasswordReset(email) {
  return fetch("/api/auth/request-password-reset", {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, redirectTo: "/reset-password" }),
  }).then(parse);
}

export function resetPassword({ token, newPassword }) {
  return fetch("/api/auth/reset-password", {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ token, newPassword }),
  }).then(parse);
}

export function sendVerificationEmail(email) {
  return fetch("/api/auth/send-verification-email", {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, callbackURL: "/account" }),
  }).then(parse);
}

export function signInGoogle() {
  return fetch("/api/auth/sign-in/social", {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ provider: "google", callbackURL: "/account" }),
  }).then(parse);
}

export function checkUsername(username) {
  return fetch(`/api/account/username?u=${encodeURIComponent(username)}`, {
    credentials: "include",
  }).then(parse);
}

export function getMe() {
  return fetch("/api/account/me", { credentials: "include" }).then(parse);
}

export function saveProfile(body) {
  return fetch("/api/account/profile", {
    method: "PATCH",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  }).then(parse);
}

export function saveFaction(faction) {
  return fetch("/api/account/faction", {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ faction }),
  }).then(parse);
}

export function saveUsername(username) {
  return fetch("/api/account/username", {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username }),
  }).then(parse);
}

export function getNfts() {
  return fetch("/api/account/nfts", { credentials: "include" }).then(parse);
}

export function createWalletNonce(address) {
  return fetch("/api/account/wallets/nonce", {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ address }),
  }).then(parse);
}

export function linkWallet(body) {
  return fetch("/api/account/wallets", {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  }).then(parse);
}

export function unlinkWallet(address) {
  return fetch("/api/account/wallets", {
    method: "DELETE",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ address }),
  }).then(parse);
}
