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
