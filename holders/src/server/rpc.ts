import { createPublicClient, fallback, http } from "viem";
import { mainnet } from "viem/chains";

const PUBLIC_RPCS = [
  "https://mainnet.gateway.tenderly.co",
  "https://ethereum-rpc.publicnode.com",
  "https://eth.drpc.org",
  "https://rpc.mevblocker.io",
  "https://eth-mainnet.public.blastapi.io",
];

export function rpcUrls() {
  const urls: string[] = [];
  const push = (value?: string) => {
    const next = value?.trim();
    if (next && !urls.includes(next)) urls.push(next);
  };
  push(process.env.RPC_URL);
  if (process.env.ALCHEMY_API_KEY) {
    push(`https://eth-mainnet.g.alchemy.com/v2/${process.env.ALCHEMY_API_KEY}`);
  }
  push(process.env.NEXT_PUBLIC_RPC_URL);
  for (const url of PUBLIC_RPCS) push(url);
  return urls;
}

export const client = createPublicClient({
  chain: mainnet,
  transport: fallback(
    rpcUrls().map((url) => http(url, { timeout: 20_000, retryCount: 0 })),
    { rank: false, retryCount: 0 },
  ),
});
