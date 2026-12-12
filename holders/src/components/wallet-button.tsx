"use client";

import { ConnectButton } from "@rainbow-me/rainbowkit";

import { Button } from "@/components/ui/button";
import { shortAddress } from "@/lib/creation";

export function WalletButton({ className }: { className?: string }) {
  return (
    <ConnectButton.Custom>
      {({ account, chain, openAccountModal, openChainModal, openConnectModal, mounted }) => {
        if (!mounted) {
          return <div className="h-12 w-36" aria-hidden />;
        }
        if (!account || !chain) {
          return (
            <Button size="lg" className={className} onClick={openConnectModal}>
              Connect wallet
            </Button>
          );
        }
        if (chain.unsupported || chain.id !== 1) {
          return (
            <Button size="lg" className={className} onClick={openChainModal}>
              Switch to Ethereum
            </Button>
          );
        }
        return (
          <Button
            size="lg"
            variant="outline"
            className={`border-2 border-primary bg-white ${className ?? ""}`}
            onClick={openAccountModal}
          >
            {shortAddress(account.address)}
          </Button>
        );
      }}
    </ConnectButton.Custom>
  );
}
