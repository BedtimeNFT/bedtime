import { getDefaultConfig } from "@rainbow-me/rainbowkit";
import {
  coinbaseWallet,
  injectedWallet,
  metaMaskWallet,
  rainbowWallet,
  walletConnectWallet,
} from "@rainbow-me/rainbowkit/wallets";
import { http } from "wagmi";
import { mainnet } from "wagmi/chains";

export const walletConnectProjectId =
  process.env.NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID?.trim() ?? "";

export const hasWalletConnect = walletConnectProjectId.length >= 16;

const projectId = hasWalletConnect
  ? walletConnectProjectId
  : "00000000000000000000000000000000";

const browserRpc =
  process.env.NEXT_PUBLIC_RPC_URL?.trim() ||
  "https://ethereum-rpc.publicnode.com";

const phoneWallets = hasWalletConnect
  ? [metaMaskWallet, walletConnectWallet, coinbaseWallet, rainbowWallet, injectedWallet]
  : [injectedWallet, metaMaskWallet, coinbaseWallet];

export const wagmiConfig = getDefaultConfig({
  appName: "Bedtime Creations",
  appDescription: "Prove you hold a Bedtime Creation, then create your avatar.",
  appUrl: process.env.NEXT_PUBLIC_APP_URL || "https://bedtimecreations.com",
  appIcon: "https://bedtimecreations.com/logo192.png",
  projectId,
  chains: [mainnet],
  ssr: true,
  wallets: [
    {
      groupName: "Wallets",
      wallets: phoneWallets,
    },
  ],
  transports: {
    [mainnet.id]: http(browserRpc),
  },
});
