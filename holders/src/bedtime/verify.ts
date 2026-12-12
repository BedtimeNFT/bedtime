import type { VerifiedBedtimeNft } from "@/bedtime/types";

function pageOrigin() {
  // Indirect on purpose. The bundler treats `window` as missing and would
  // otherwise send this request to http://localhost with no port.
  try {
    return String(Function("return location.origin")());
  } catch {
    return "";
  }
}

export function sessionVerifyUrl(endpoint: string, token: string, base?: string) {
  const origin = base || pageOrigin() || "http://localhost";
  const url = endpoint.startsWith("http") ? new URL(endpoint) : new URL(endpoint, origin);
  url.searchParams.set("token", token);
  return url.toString();
}

export async function verifyBedtimePass(
  token: string,
  endpoint = "/api/session",
  base?: string,
): Promise<VerifiedBedtimeNft> {
  const response = await fetch(sessionVerifyUrl(endpoint, token, base), {
    cache: "no-store",
    headers: { accept: "application/json" },
  });
  const data = (await response.json()) as VerifiedBedtimeNft | { valid: false; error?: string };
  if (!response.ok || !("valid" in data) || data.valid !== true) {
    const message =
      "error" in data && data.error
        ? data.error
        : "This pass could not be checked.";
    throw new Error(message);
  }
  return data;
}
