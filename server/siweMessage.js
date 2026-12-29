export function buildSiweMessage({ domain, address, uri, nonce, issuedAt, chainId = 1 }) {
  return [
    `${domain} wants you to sign in with your Ethereum account:`,
    address,
    "",
    "Link this wallet to your Bedtime account. This is a free signature. No transaction will be sent, and nothing is spent or transferred.",
    "",
    `URI: ${uri}`,
    "Version: 1",
    `Chain ID: ${chainId}`,
    `Nonce: ${nonce}`,
    `Issued At: ${issuedAt}`,
  ].join("\n");
}

export function parseSiweMessage(message) {
  const lines = String(message || "").split("\n");
  const nonceLine = lines.find((line) => line.startsWith("Nonce: "));
  const uriLine = lines.find((line) => line.startsWith("URI: "));
  const chainLine = lines.find((line) => line.startsWith("Chain ID: "));
  const issuedLine = lines.find((line) => line.startsWith("Issued At: "));
  return {
    domain: lines[0]?.replace(" wants you to sign in with your Ethereum account:", "").trim() || "",
    address: lines[1]?.trim() || "",
    statement: lines[3] || "",
    nonce: nonceLine ? nonceLine.slice(7).trim() : "",
    uri: uriLine ? uriLine.slice(5).trim() : "",
    chainId: chainLine ? chainLine.slice(10).trim() : "",
    issuedAt: issuedLine ? issuedLine.slice(11).trim() : "",
  };
}
