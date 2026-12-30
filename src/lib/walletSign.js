const SIGN_METHODS = new Set(["personal_sign", "eth_signTypedData", "eth_signTypedData_v4"]);
const BLOCKED_METHODS = new Set([
  "eth_sendTransaction",
  "eth_sendRawTransaction",
  "eth_signTransaction",
  "wallet_sendCalls",
]);

export function assertSignatureOnly(method) {
  if (BLOCKED_METHODS.has(method)) {
    throw new Error("Wallet linking only asks for a signature. No transaction is sent.");
  }
}

export async function personalSign(provider, address, message) {
  if (!provider?.request) {
    throw new Error("That wallet cannot sign a message.");
  }
  assertSignatureOnly("personal_sign");
  return provider.request({
    method: "personal_sign",
    params: [message, address],
  });
}

export function isSignMethod(method) {
  return SIGN_METHODS.has(method);
}

// WalletConnect's wagmi client requests a network switch before every signature.
// Send the free signature directly to the already connected wallet instead.
export async function signConnectedWallet(provider, address, message) {
  assertSignatureOnly("personal_sign");
  if (!provider?.request) throw new Error("No Ethereum wallet found in this browser.");
  const accounts = provider.accounts || [];
  if (!accounts.some((account) => String(account).toLowerCase() === String(address).toLowerCase())) {
    throw new Error("The connected wallet changed. Connect your wallet and try again.");
  }
  if (Number(provider.chainId) !== 1) {
    throw new Error("Wallet linking is Ethereum mainnet only. Switch your wallet to Ethereum and try again.");
  }
  const encoded =
    "0x" +
    Array.from(new TextEncoder().encode(message), (byte) => byte.toString(16).padStart(2, "0")).join("");
  return provider.request({
    method: "personal_sign",
    params: [encoded, address],
  });
}

export function walletOpenLink(provider) {
  if (!provider?.isWalletConnect) return "";
  const redirect = provider.session?.peer?.metadata?.redirect;
  for (const link of [redirect?.native, redirect?.universal]) {
    if (typeof link !== "string" || !link) continue;
    if (!/^[a-z][a-z0-9+.-]*:/i.test(link)) continue;
    if (/^(javascript|data|vbscript|file|blob|http):/i.test(link)) continue;
    return link;
  }
  return "";
}
