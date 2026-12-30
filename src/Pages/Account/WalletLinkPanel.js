import React, { createContext, memo, useContext, useEffect, useRef, useState } from "react";
import "@rainbow-me/rainbowkit/styles.css";
import { ConnectButton, RainbowKitProvider, lightTheme, useConnectModal } from "@rainbow-me/rainbowkit";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { WagmiProvider, useAccount, useDisconnect, useSignMessage } from "wagmi";
import { createWalletNonce, linkWallet } from "../../lib/accountApi";
import { hasWalletConnect, wagmiConfig } from "../../lib/walletConfig";
import { assertSignatureOnly, signConnectedWallet, walletOpenLink } from "../../lib/walletSign";

const queryClient = new QueryClient();

function LinkWalletControls({ onLinked, onError, linkedWallets = [], disconnecting = false, onDisconnect }) {
  const { address, isConnected, connector } = useAccount();
  const { disconnectAsync } = useDisconnect();
  const { signMessageAsync } = useSignMessage();
  const { connectModalOpen } = useConnectModal();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [openLink, setOpenLink] = useState("");
  const pendingRef = useRef(false);
  const runningRef = useRef(false);
  const modalWasOpenRef = useRef(false);

  async function finishLink(walletAddress, activeConnector = connector) {
    if (runningRef.current) return;
    runningRef.current = true;
    setBusy(true);
    setError("");
    setOpenLink("");
    try {
      assertSignatureOnly("personal_sign");
      const provider = activeConnector ? await activeConnector.getProvider() : null;
      setOpenLink(walletOpenLink(provider));
      const nonce = await createWalletNonce(walletAddress);
      const signature = provider?.isWalletConnect
        ? await signConnectedWallet(provider, walletAddress, nonce.message)
        : await signMessageAsync({
            account: walletAddress,
            message: nonce.message,
          });
      await linkWallet({ message: nonce.message, signature });
      pendingRef.current = false;
      await disconnectAsync().catch(() => {});
      await onLinked();
    } catch (err) {
      pendingRef.current = false;
      const text = err.shortMessage || err.message || "Could not link that wallet.";
      setError(text);
      onError(text);
    } finally {
      runningRef.current = false;
      setBusy(false);
    }
  }

  useEffect(() => {
    if (connectModalOpen) {
      modalWasOpenRef.current = true;
      return;
    }
    if (modalWasOpenRef.current && !isConnected && !runningRef.current) {
      pendingRef.current = false;
      modalWasOpenRef.current = false;
    }
  }, [connectModalOpen, isConnected]);

  useEffect(() => {
    if (!pendingRef.current || !isConnected || !address || busy || runningRef.current) return;
    finishLink(address, connector);
    // finishLink is recreated each render; pendingRef gates the call.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isConnected, address, busy]);

  return (
    <ConnectButton.Custom>
      {({ openConnectModal, mounted }) => (
        <div className="wallet-link-panel">
          <p className="account-note">
            Choose MetaMask, Brave, Rabby, Coinbase Wallet, or another browser wallet.
            Phone wallets connect with WalletConnect.
          </p>
          {!hasWalletConnect ? (
            <p className="account-note">
              Phone wallets in Safari or Chrome need a WalletConnect project id. Browser
              wallets and Coinbase Wallet still work.
            </p>
          ) : null}
          {!isConnected && !busy && linkedWallets.length === 0 ? (
            <p className="account-note">
              No wallet is linked to this Bedtime account. Connecting a wallet in your browser does not link it until you approve the free signature.
            </p>
          ) : null}
          {isConnected || busy ? (
            <div className="wallet-link-status" role="status" aria-live="polite">
              <p className="account-note">
                {error
                  ? "Your wallet is connected, but it is not linked to your Bedtime account yet."
                  : "Wallet connected. Open your wallet and approve the free signature to finish linking. Your NFTs will appear here after that."}
              </p>
              {error ? <p className="account-error">{error}</p> : null}
              {busy && openLink ? (
                <a className="btn btn-secondary" href={openLink}>
                  Open wallet to sign
                </a>
              ) : null}
              {!busy && isConnected && address ? (
                <button
                  className="btn"
                  type="button"
                  onClick={() => {
                    pendingRef.current = true;
                    finishLink(address, connector);
                  }}
                >
                  Sign to link wallet
                </button>
              ) : null}
              {!busy && isConnected ? (
                <button
                  className="btn btn-secondary"
                  type="button"
                  onClick={() => {
                    pendingRef.current = false;
                    setError("");
                    disconnectAsync().catch(() => {});
                  }}
                >
                  Cancel
                </button>
              ) : null}
            </div>
          ) : null}
          {!isConnected || linkedWallets.length > 0 ? (
            <button
              className="btn"
              type="button"
              disabled={disconnecting || (linkedWallets.length === 0 && (!mounted || busy))}
              onClick={async () => {
                if (disconnecting || busy || runningRef.current) return;
                if (linkedWallets.length > 0) {
                  await onDisconnect(linkedWallets.map((wallet) => wallet.address));
                  return;
                }
                setError("");
                pendingRef.current = true;
                openConnectModal();
              }}
            >
              {linkedWallets.length > 0
                ? (disconnecting ? "Disconnecting…" : "Disconnect Wallet")
                : (busy ? "Waiting for signature…" : "Link a wallet")}
            </button>
          ) : null}
        </div>
      )}
    </ConnectButton.Custom>
  );
}

const WalletPanelContext = createContext(null);

// With reconnectOnMount disabled, wagmi clears its connections whenever
// WagmiProvider renders. Keep the providers stable when the account page
// updates (for example, to show a signing error or loaded NFTs).
function WalletControlsFromContext() {
  const props = useContext(WalletPanelContext);
  return <LinkWalletControls {...props} />;
}

const WalletProviders = memo(function WalletProviders() {
  return (
    <WagmiProvider config={wagmiConfig} reconnectOnMount={false}>
      <QueryClientProvider client={queryClient}>
        <RainbowKitProvider
          modalSize="compact"
          theme={lightTheme({
            accentColor: "#14233d",
            accentColorForeground: "white",
            borderRadius: "large",
            fontStack: "system",
            overlayBlur: "small",
          })}
        >
          <WalletControlsFromContext />
        </RainbowKitProvider>
      </QueryClientProvider>
    </WagmiProvider>
  );
});

const WalletLinkPanel = ({ onLinked, onError, linkedWallets, disconnecting, onDisconnect }) => (
  <WalletPanelContext.Provider value={{ onLinked, onError, linkedWallets, disconnecting, onDisconnect }}>
    <WalletProviders />
  </WalletPanelContext.Provider>
);

export default WalletLinkPanel;
