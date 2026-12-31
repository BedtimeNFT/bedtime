import { getDefaultConfig } from "@rainbow-me/rainbowkit";
import {
  coinbaseWallet,
  injectedWallet,
  rainbowWallet,
  walletConnectWallet,
} from "@rainbow-me/rainbowkit/wallets";
import { http } from "wagmi";
import { mainnet } from "wagmi/chains";

// Public Reown / WalletConnect project id already used by the holder app at
// app.bedtimecreations.com. Override at build time with
// REACT_APP_WALLETCONNECT_PROJECT_ID.
export const DEFAULT_WALLETCONNECT_PROJECT_ID = "325305b7bc5e3aa13e8b6877f103d532";

export const walletConnectProjectId = (
  process.env.REACT_APP_WALLETCONNECT_PROJECT_ID || DEFAULT_WALLETCONNECT_PROJECT_ID
).trim();

export const hasWalletConnect = walletConnectProjectId.length >= 16;

const projectId = hasWalletConnect
  ? walletConnectProjectId
  : "00000000000000000000000000000000";

// MetaMask, Brave, Rabby, and other extensions appear through EIP-6963 injected
// discovery. The dedicated MetaMask SDK connector is omitted because its
// analytics bundle crashes Create React App on iPhone Safari.
const wallets = hasWalletConnect
  ? [injectedWallet, coinbaseWallet, rainbowWallet, walletConnectWallet]
  : [injectedWallet, coinbaseWallet];

export const wagmiConfig = getDefaultConfig({
  appName: "Bedtime Creations",
  appDescription: "Link a wallet to your Bedtime account with a free signature.",
  appUrl: typeof window !== "undefined" ? window.location.origin : "https://bedtimecreations.com",
  appIcon: "https://bedtimecreations.com/favicon.ico",
  projectId,
  chains: [mainnet],
  ssr: false,
  multiInjectedProviderDiscovery: true,
  wallets: [
    {
      groupName: "Wallets",
      wallets,
    },
  ],
  transports: {
    [mainnet.id]: http("https://ethereum-rpc.publicnode.com"),
  },
});
