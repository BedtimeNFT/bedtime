import React, { createContext, memo, useContext, useEffect, useRef, useState } from "react";
import "@rainbow-me/rainbowkit/styles.css";
import { ConnectButton, RainbowKitProvider, lightTheme, useConnectModal } from "@rainbow-me/rainbowkit";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { WagmiProvider, useAccount, useDisconnect, useSignMessage } from "wagmi";
import { createWalletNonce, linkWallet } from "../../lib/accountApi";
import { hasWalletConnect, wagmiConfig } from "../../lib/walletConfig";
import { assertSignatureOnly, signConnectedWallet, walletOpenLink } from "../../lib/walletSign";

const queryClient = new QueryClient();

function connectionErrorText(err, originBlocked) {
  const message = String(err?.shortMessage || err?.message || "");
  if (/user rejected|user denied|connection request reset/i.test(message) || err?.code === 4001) {
    return "Wallet connection was canceled. Your wallet was not linked. Try again when you are ready.";
  }
  if (originBlocked || /origin not allowed/i.test(message)) {
    return "WalletConnect does not allow this website address (" + window.location.hostname + "). Your wallet was not linked. Use a browser wallet such as MetaMask, Brave, or Coinbase Wallet, or ask the site owner to add this address to the WalletConnect allowlist.";
  }
  if (/connection interrupted|relay.*(?:closed|disconnected)|websocket/i.test(message)) {
    return "Could not connect to WalletConnect. Your wallet was not linked. Try again or use a browser wallet such as MetaMask, Brave, or Coinbase Wallet.";
  }
  return "Could not connect your wallet. Your wallet was not linked. " + (message || "Try again.");
}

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
  const originBlockedRef = useRef(false);
  const walletConnectWatchRef = useRef(() => {});
  const onErrorRef = useRef(onError);
  onErrorRef.current = onError;

  async function finishLink(walletAddress, activeConnector = connector) {
    if (runningRef.current) return;
    runningRef.current = true;
    setBusy(true);
    setError("");
    setOpenLink("");
    try {
      assertSignatureOnly("personal_sign");
      const provider = activeConnector ? await activeConnector.getProvider() : null;
      if (!provider) throw new Error("The connected wallet is unavailable. Cancel and connect your wallet again.");
      setOpenLink(walletOpenLink(provider));
      const nonce = await createWalletNonce(walletAddress);
      const signature = provider?.isWalletConnect
        ? await signConnectedWallet(provider, walletAddress, nonce.message)
        : await signMessageAsync({
            account: walletAddress,
            message: nonce.message,
          });
      if (!signature) throw new Error("Your wallet did not return a signature. Try again.");
      await linkWallet({ message: nonce.message, signature });
      pendingRef.current = false;
      await disconnectAsync().catch(() => {});
    } catch (err) {
      pendingRef.current = false;
      const text = err?.shortMessage || err?.message || "Could not link that wallet.";
      setError(text);
      onError(text);
      return;
    } finally {
      runningRef.current = false;
      setBusy(false);
    }
    try {
      await onLinked();
    } catch {
      onError("Wallet linked, but the account page could not refresh. Reload the page to see your wallet.");
    }
  }

  useEffect(() => {
    const report = (err, isWalletConnect = true) => {
      pendingRef.current = false;
      const text = connectionErrorText(err, isWalletConnect && originBlockedRef.current);
      setError(text);
      onErrorRef.current(text);
    };

    // WalletConnect caches the browser's WebSocket when its library loads.
    // Observe its relay through the existing connectors instead.
    const cleanupRelay = [];
    const watched = new Set();
    const watchRelay = async (activeConnector) => {
      try {
        const provider = await activeConnector.getProvider();
        const relayer = provider?.signer?.client?.core?.relayer;
        if (!relayer?.on) return;
        if (watched.has(relayer)) return;
        watched.add(relayer);

        let timer = null;
        const fail = (blocked) => {
          originBlockedRef.current = blocked;
          if (pendingRef.current && !runningRef.current && wagmiConfig.state.status !== "connected") {
            report(new Error(blocked ? "WalletConnect origin not allowed" : "WalletConnect relay connection failed"), true);
          }
        };
        const sockets = new WeakSet();
        const attachSocket = () => {
          const socket = relayer.provider?.connection?.socket;
          if (!socket || sockets.has(socket)) return;
          sockets.add(socket);
          socket.addEventListener?.("message", (event) => {
            if (typeof event.data !== "string" || !event.data.includes("origin not allowed")) return;
            try {
              const data = JSON.parse(event.data);
              if (/origin not allowed/i.test(data?.error?.message || "")) fail(true);
            } catch {
              // Ignore unrelated relay messages.
            }
          });
          socket.addEventListener?.("close", (event) => {
            if (/origin not allowed/i.test(event.reason || "")) fail(true);
          });
        };
        const onConnect = () => {
          clearTimeout(timer);
          attachSocket();
        };
        const onDisconnect = () => {
          clearTimeout(timer);
          if (!pendingRef.current || runningRef.current) return;
          timer = setTimeout(() => {
            if (!relayer.connected) fail(false);
          }, 4000);
        };
        const onRelayError = (err) => fail(/origin not allowed/i.test(String(err?.message || "")));

        relayer.on("relayer_connect", onConnect);
        relayer.on("relayer_disconnect", onDisconnect);
        relayer.on("relayer_error", onRelayError);
        attachSocket();
        cleanupRelay.push(() => {
          clearTimeout(timer);
          relayer.off?.("relayer_connect", onConnect);
          relayer.off?.("relayer_disconnect", onDisconnect);
          relayer.off?.("relayer_error", onRelayError);
        });
      } catch {
        // The connection itself reports any initialization failure.
      }
    };
    const watchWalletConnect = () => {
      for (const activeConnector of wagmiConfig.connectors) {
        if (activeConnector.type === "walletConnect" || activeConnector.id === "walletConnect") {
          watchRelay(activeConnector);
        }
      }
    };
    walletConnectWatchRef.current = watchWalletConnect;

    const onUnhandled = (event) => {
      const message = String(event.reason?.message || event.reason || "");
      if (!runningRef.current && (pendingRef.current || originBlockedRef.current) &&
          /connection interrupted while trying to subscribe|origin not allowed/i.test(message)) {
        report(event.reason instanceof Error ? event.reason : new Error(message));
      }
    };
    window.addEventListener("unhandledrejection", onUnhandled);

    const unsubscribe = queryClient.getMutationCache().subscribe((event) => {
      if (event.type !== "updated" || event.action.type !== "error") return;
      if (event.mutation.options.mutationKey?.[0] !== "connect") return;
      const type = event.mutation.state.variables?.connector?.type;
      report(event.action.error, type === "walletConnect");
    });

    return () => {
      unsubscribe();
      window.removeEventListener("unhandledrejection", onUnhandled);
      cleanupRelay.forEach((cleanup) => cleanup());
    };
  }, []);

  useEffect(() => {
    if (connectModalOpen) {
      modalWasOpenRef.current = true;
      return;
    }
    if (modalWasOpenRef.current && !isConnected && !runningRef.current) {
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
          {!isConnected && !busy && error ? (
            <p className="account-error" role="alert">{error}</p>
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
                originBlockedRef.current = false;
                openConnectModal();
                walletConnectWatchRef.current();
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
