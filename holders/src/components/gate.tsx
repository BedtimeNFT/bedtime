"use client";

import { useEffect, useState } from "react";
import { useAccount, useChainId, useSignMessage } from "wagmi";

import { CreationImage } from "@/components/creation-image";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { WalletButton } from "@/components/wallet-button";
import {
  OPENSEA_COLLECTION,
  openSeaItem,
  type Creation,
} from "@/lib/creation";
import { hasWalletConnect } from "@/lib/wagmi";

type ListResponse = {
  balance: number;
  tokens: Creation[];
  error?: string;
};

const steps = ["Connect", "Choose", "Sign"];

function isRejected(error: unknown) {
  if (!error || typeof error !== "object") return false;
  const value = error as { code?: number; name?: string; message?: string; shortMessage?: string };
  const text = `${value.shortMessage ?? ""} ${value.message ?? ""}`;
  return value.code === 4001 || value.name === "UserRejectedRequestError" || /reject|denied/i.test(text);
}

export function Gate({ embed = false }: { embed?: boolean }) {
  const { address, isConnected } = useAccount();
  const chainId = useChainId();
  const { signMessageAsync } = useSignMessage();
  const [result, setResult] = useState<{ address: string; balance: number; tokens: Creation[] } | null>(null);
  const [errorFor, setErrorFor] = useState<{ address: string; message: string } | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [signing, setSigning] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  const onEthereum = chainId === 1;
  const activeStep = !isConnected || !onEthereum ? 0 : signing ? 2 : 1;
  const showing = address && result?.address === address ? result : null;
  const error = address && errorFor?.address === address ? errorFor.message : null;
  const loading = Boolean(address && onEthereum && !showing && !error);

  useEffect(() => {
    if (!address || !onEthereum) return;
    const controller = new AbortController();
    const wallet = address;
    let active = true;
    async function run() {
      await Promise.resolve();
      if (!active) return;
      setErrorFor(null);
      try {
        const fresh = refreshKey > 0 ? "&fresh=1" : "";
        const response = await fetch(`/api/nfts?address=${wallet}${fresh}`, {
          signal: controller.signal,
        });
        const data = (await response.json()) as ListResponse;
        if (!response.ok) throw new Error(data.error || "Creations could not be loaded.");
        if (!active) return;
        setResult({ address: wallet, balance: data.balance, tokens: data.tokens });
      } catch (caught) {
        if (caught instanceof DOMException && caught.name === "AbortError") return;
        if (!active) return;
        setErrorFor({
          address: wallet,
          message: caught instanceof Error ? caught.message : "Creations could not be loaded.",
        });
      }
    }
    void run();
    return () => {
      active = false;
      controller.abort();
    };
  }, [address, onEthereum, refreshKey]);

  const tokens = showing?.tokens ?? null;
  const balance = showing?.balance ?? null;
  const chosen = tokens?.find((token) => `${token.contract}:${token.tokenId}` === selected) ?? null;

  async function createAvatar() {
    if (!address || !chosen) return;
    setSigning(true);
    setErrorFor(null);
    try {
      const challengeResponse = await fetch("/api/challenge", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ address, tokenId: chosen.tokenId, contract: chosen.contract }),
      });
      const challenge = (await challengeResponse.json()) as {
        challengeToken?: string;
        message?: string;
        error?: string;
      };
      if (!challengeResponse.ok || !challenge.challengeToken || !challenge.message) {
        throw new Error(challenge.error || "The sign-in request could not be started.");
      }
      const signature = await signMessageAsync({ message: challenge.message });
      const verifyResponse = await fetch("/api/verify", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ challengeToken: challenge.challengeToken, signature }),
      });
      const verified = (await verifyResponse.json()) as {
        redirectTo?: string;
        sessionToken?: string;
        error?: string;
      };
      if (!verifyResponse.ok || !verified.redirectTo || !verified.sessionToken) {
        throw new Error(verified.error || "Ownership could not be confirmed.");
      }
      if (window.parent !== window) {
        window.parent.postMessage(
          {
            source: "bedtime-creations",
            type: "bedtime:avatar-verified",
            sessionToken: verified.sessionToken,
            tokenId: chosen.tokenId,
            wallet: address,
          },
          "*",
        );
      }
      window.location.assign(verified.redirectTo);
    } catch (caught) {
      if (isRejected(caught)) {
        setErrorFor({
          address,
          message: "The signature was dismissed. Your Creation stays put — sign when you are ready.",
        });
      } else {
        setErrorFor({
          address,
          message: caught instanceof Error ? caught.message : "Something went wrong. Please try again.",
        });
      }
      setSigning(false);
    }
  }

  return (
    <div className="flex flex-col gap-6" data-testid="gate">
      <section className="text-center">
        <p className="text-sm font-semibold tracking-widest text-[#0c6e93] uppercase">
          Lucid Realm
        </p>
        <h1 className="story-title mt-2 text-3xl font-bold sm:text-5xl">Create your avatar</h1>
        <p className="mx-auto mt-3 max-w-xl text-base leading-7 text-[#0c6e93] sm:text-lg">
          Pick a Bedtime Creation you hold, prove it is yours, and step into the builder.
        </p>
        <ol className="mt-5 flex justify-center gap-2 sm:gap-3">
          {steps.map((label, index) => (
            <li
              key={label}
              className={`rounded-full border-2 px-3 py-1 text-sm font-semibold ${
                index === activeStep
                  ? "border-primary bg-primary text-white"
                  : index < activeStep
                    ? "border-primary bg-white text-primary"
                    : "border-[#83bcd4] bg-white/70 text-[#0c6e93]"
              }`}
            >
              {index + 1}. {label}
            </li>
          ))}
        </ol>
      </section>

      {!hasWalletConnect && !embed ? (
        <p className="rounded-2xl border-2 border-dashed border-primary/40 bg-white/70 px-4 py-3 text-center text-sm leading-6 text-[#0c6e93]">
          Phone wallets in Safari or Chrome need a WalletConnect project id before they can
          jump into MetaMask or Rainbow. Opening this page inside the wallet app still works.
          The setup steps are in the README.
        </p>
      ) : null}

      {!isConnected ? (
        <Card className="mx-auto w-full max-w-lg border-[3px] border-primary bg-white py-0 shadow-[0_10px_25px_#0000001a] ring-0">
          <CardHeader className="items-center pt-6 text-center">
            <CardTitle className="story-title text-2xl">Connect your wallet</CardTitle>
            <CardDescription className="text-base leading-7 text-[#0c6e93]">
              MetaMask, Coinbase Wallet, and WalletConnect all work. On a phone, WalletConnect
              opens your wallet app.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col items-center gap-4 pb-6">
            <WalletButton className="w-full max-w-xs" />
            <p className="max-w-sm text-center text-sm leading-6 text-[#0c6e93]">
              The next step is a free signature. It cannot sell, transfer, or spend your Creation.
            </p>
          </CardContent>
        </Card>
      ) : null}

      {isConnected && !onEthereum ? (
        <Card className="border-[3px] border-primary bg-white ring-0">
          <CardHeader>
            <CardTitle>Switch to Ethereum</CardTitle>
            <CardDescription>
              Bedtime Creations live on Ethereum mainnet. Switch networks in your wallet, then come back.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <WalletButton />
          </CardContent>
        </Card>
      ) : null}

      {isConnected && onEthereum && loading ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3" aria-busy="true" aria-live="polite">
          {Array.from({ length: 4 }).map((_, index) => (
            <div key={index} className="aspect-[3/4] animate-pulse rounded-[10px] border-[3px] border-primary/30 bg-white" />
          ))}
          <p className="col-span-full text-center text-sm text-[#0c6e93]">
            Looking through Ethereum for your Creations…
          </p>
        </div>
      ) : null}

      {error ? (
        <div role="alert" className="rounded-2xl border-2 border-[#ff6d54] bg-white px-4 py-3 text-center text-[#062247]">
          {error}
        </div>
      ) : null}

      {isConnected && onEthereum && !loading && balance === 0 ? (
        <Card className="mx-auto max-w-lg border-[3px] border-primary bg-white text-center ring-0" data-testid="non-holder">
          <CardHeader className="items-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/brand/logo.png" alt="" className="h-24 w-24" />
            <CardTitle className="story-title text-2xl">No Creation in this wallet yet</CardTitle>
            <CardDescription className="text-base leading-7 text-[#0c6e93]">
              Avatars are made from Bedtime Creations you own. This wallet does not hold one right
              now. You can browse the collection, or connect a different wallet.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col items-center gap-3 pb-2">
            <Button
              size="lg"
              render={<a href={OPENSEA_COLLECTION} target="_blank" rel="noreferrer" />}
            >
              See Creations on OpenSea
            </Button>
            <WalletButton />
          </CardContent>
        </Card>
      ) : null}

      {tokens && tokens.length > 0 ? (
        <section className="flex flex-col gap-4" data-testid="token-grid">
          <div className="flex items-end justify-between gap-3">
            <div>
              <h2 className="story-title text-2xl font-bold">Your Creations</h2>
              <p className="text-sm text-[#0c6e93]">
                {tokens.length} in this wallet. Tap one to make it your avatar.
              </p>
            </div>
            <Button variant="outline" className="border-2 border-primary bg-white" onClick={() => setRefreshKey((value) => value + 1)}>
              Refresh
            </Button>
          </div>
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {tokens.map((token) => {
              const isSelected = `${token.contract}:${token.tokenId}` === selected;
              const preview = token.attributes.slice(0, 3);
              return (
                <li key={`${token.contract}:${token.tokenId}`}>
                  <button
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => setSelected(`${token.contract}:${token.tokenId}`)}
                    className={`w-full overflow-hidden rounded-[10px] border-[3px] bg-white text-left shadow-[0_10px_25px_#0000001a] transition ${
                      isSelected ? "border-[#04c8c0] ring-4 ring-[#04feef]/50" : "border-primary"
                    }`}
                  >
                    <CreationImage
                      name={token.name}
                      image={token.image}
                      imageIpfs={token.imageIpfs}
                      contract={token.contract}
                      tokenId={token.tokenId}
                      className="aspect-square w-full bg-[#edf5f8] object-cover"
                    />
                    <div className="flex flex-col gap-2 p-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold">#{token.tokenId}</span>
                        {isSelected ? <Badge>Chosen</Badge> : null}
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {preview.map((trait) => (
                          <Badge key={trait.trait_type} variant="secondary" className="h-auto max-w-full py-1 whitespace-normal">
                            {trait.value}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}

      {chosen ? (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t-2 border-primary bg-white/95 p-3 backdrop-blur md:static md:rounded-[10px] md:border-[3px] md:p-4">
          <div className="mx-auto flex max-w-5xl flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <p className="font-bold">Creation #{chosen.tokenId}</p>
              <p className="text-sm text-[#0c6e93]">
                You will sign a message. It does not cost gas and it does not move your NFT.{" "}
                <a className="underline" href={openSeaItem(chosen.tokenId, chosen.contract)} target="_blank" rel="noreferrer">
                  View on OpenSea
                </a>
              </p>
            </div>
            <Button size="lg" className="w-full sm:w-auto" disabled={signing} onClick={() => void createAvatar()}>
              {signing ? "Waiting for your signature…" : "Create your avatar"}
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
