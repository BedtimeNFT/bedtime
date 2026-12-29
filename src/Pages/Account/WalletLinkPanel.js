import React, { useEffect, useRef, useState } from "react";
import "@rainbow-me/rainbowkit/styles.css";
import { ConnectButton, RainbowKitProvider, lightTheme, useConnectModal } from "@rainbow-me/rainbowkit";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { WagmiProvider, useAccount, useDisconnect, useSignMessage } from "wagmi";
import { createWalletNonce, linkWallet } from "../../lib/accountApi";
import { hasWalletConnect, wagmiConfig } from "../../lib/walletConfig";
import { assertSignatureOnly } from "../../lib/walletSign";

const queryClient = new QueryClient();

function LinkWalletControls({ onLinked, onError }) {
  const { address, isConnected } = useAccount();
  const { disconnectAsync } = useDisconnect();
  const { signMessageAsync } = useSignMessage();
  const { connectModalOpen } = useConnectModal();
  const [busy, setBusy] = useState(false);
  const pendingRef = useRef(false);
  const modalWasOpenRef = useRef(false);

  async function finishLink(walletAddress) {
    setBusy(true);
    try {
      const nonce = await createWalletNonce(walletAddress);
      assertSignatureOnly("personal_sign");
      const signature = await signMessageAsync({
        account: walletAddress,
        message: nonce.message,
      });
      await linkWallet({ message: nonce.message, signature });
      await disconnectAsync().catch(() => {});
      pendingRef.current = false;
      await onLinked();
    } catch (err) {
      pendingRef.current = false;
      onError(err.shortMessage || err.message || "Could not link that wallet.");
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    if (connectModalOpen) {
      modalWasOpenRef.current = true;
      return;
    }
    if (modalWasOpenRef.current && !isConnected) {
      pendingRef.current = false;
      modalWasOpenRef.current = false;
    }
  }, [connectModalOpen, isConnected]);

  useEffect(() => {
    if (!pendingRef.current || !isConnected || !address || busy) return;
    finishLink(address);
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
          <button
            className="btn"
            type="button"
            disabled={!mounted || busy}
            onClick={async () => {
              if (busy) return;
              pendingRef.current = true;
              if (isConnected) await disconnectAsync().catch(() => {});
              openConnectModal();
            }}
          >
            {busy ? "Waiting for signature…" : "Link a wallet"}
          </button>
        </div>
      )}
    </ConnectButton.Custom>
  );
}

const WalletLinkPanel = ({ onLinked, onError }) => (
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
        <LinkWalletControls onLinked={onLinked} onError={onError} />
      </RainbowKitProvider>
    </QueryClientProvider>
  </WagmiProvider>
);

export default WalletLinkPanel;
