"use client";

import Link from "next/link";

import { useVerifiedBedtimeNFT } from "@/bedtime";
import { CreationImage } from "@/components/creation-image";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { openSeaItem, shortAddress } from "@/lib/creation";

export function BuilderScreen() {
  const { status, nft, error, token, refresh } = useVerifiedBedtimeNFT();

  if (status === "loading" || (status === "idle" && token)) {
    return (
      <p className="text-center text-[#0c6e93]" aria-live="polite">
        Checking this Creation on Ethereum…
      </p>
    );
  }

  if (status === "idle" && !nft) {
      return (
        <Card className="mx-auto max-w-lg border-[3px] border-primary bg-white text-center ring-0" data-testid="builder-empty">
          <CardHeader>
            <CardTitle className="story-title text-2xl">Choose a Creation first</CardTitle>
            <CardDescription className="text-base leading-7">
              The builder opens after a wallet proves it holds a Bedtime Creation.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button size="lg" render={<Link href="/" />}>
              Back to your Creations
            </Button>
          </CardContent>
        </Card>
      );
  }

  if (status === "error" || !nft) {
    return (
      <Card className="mx-auto max-w-lg border-[3px] border-[#ff6d54] bg-white text-center ring-0" data-testid="builder-error">
        <CardHeader>
          <CardTitle className="story-title text-2xl">This pass cannot be used</CardTitle>
          <CardDescription className="text-base leading-7 text-[#062247]" role="alert">
            {error || "The pass is missing or no longer valid."}
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col items-center gap-3">
          <Button size="lg" render={<Link href="/" />}>
            Start again
          </Button>
          <Button variant="outline" className="border-2 border-primary" onClick={() => void refresh()}>
            Check again
          </Button>
        </CardContent>
      </Card>
    );
  }

  const expires = new Date(nft.expiresAt);

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,280px)_1fr]" data-testid="builder">
      <Card className="overflow-hidden border-[3px] border-primary bg-white py-0 ring-0">
        <CreationImage
          name={nft.name}
          image={nft.image}
          imageIpfs={nft.imageIpfs}
          contract={nft.contract}
          tokenId={nft.tokenId}
          className="aspect-square w-full bg-[#edf5f8] object-cover"
        />
        <CardHeader>
          <CardTitle>{nft.name}</CardTitle>
          <CardDescription>
            #{nft.tokenId} · {shortAddress(nft.wallet)}
          </CardDescription>
        </CardHeader>
        <CardContent className="pb-4">
          <a className="text-sm font-semibold text-primary underline" href={openSeaItem(nft.tokenId, nft.contract)} target="_blank" rel="noreferrer">
            View on OpenSea
          </a>
        </CardContent>
      </Card>

      <div className="flex flex-col gap-4">
        <div>
          <h1 className="story-title text-3xl font-bold">Your Creation</h1>
          <p className="mt-2 text-[#0c6e93]">
            Checked on Ethereum just now. This pass works until {expires.toLocaleString()}.
          </p>
        </div>
        <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {nft.attributes.map((trait) => (
            <li key={trait.trait_type} className="rounded-[10px] border-2 border-primary bg-white px-3 py-2">
              <p className="text-xs font-semibold tracking-wide text-[#0c6e93] uppercase">{trait.trait_type}</p>
              <p className="font-semibold">{trait.value}</p>
            </li>
          ))}
        </ul>
        <section className="flex min-h-56 flex-col items-center justify-center rounded-[10px] border-[3px] border-dashed border-primary bg-white/80 px-6 py-10 text-center">
          <Badge variant="secondary">Placeholder</Badge>
          <h2 className="story-title mt-3 text-2xl font-bold">Builder goes here</h2>
          <p className="mt-2 max-w-md text-[#0c6e93]">
            The character builder will use this verified Creation — the artwork, the traits, and
            the wallet that holds it.
          </p>
        </section>
      </div>
    </div>
  );
}
