"use client";

import { useEffect, useState } from "react";

import { artworkSources } from "@/lib/creation";

const ATTEMPT_MS = 8_000;

export function CreationImage({
  name,
  image,
  imageIpfs,
  contract,
  tokenId,
  className,
}: {
  name: string;
  image: string;
  imageIpfs: string | null;
  contract?: string;
  tokenId?: string;
  className?: string;
}) {
  const sources = artworkSources(image, imageIpfs, contract, tokenId);
  const sourceKey = sources.join("|");
  const [index, setIndex] = useState(0);
  const [shown, setShown] = useState<string | null>(null);
  const src = sources[index];

  useEffect(() => {
    setIndex(0);
    setShown(null);
  }, [sourceKey]);

  useEffect(() => {
    if (!src) return undefined;
    let settled = false;
    const probe = new Image();
    const finish = (ok: boolean) => {
      if (settled) return;
      settled = true;
      if (ok) setShown(probe.src);
      else setIndex((current) => current + 1);
    };
    const timer = window.setTimeout(() => finish(false), ATTEMPT_MS);
    probe.onload = () => {
      window.clearTimeout(timer);
      finish(probe.naturalWidth > 0);
    };
    probe.onerror = () => {
      window.clearTimeout(timer);
      finish(false);
    };
    probe.src = src;
    return () => {
      settled = true;
      window.clearTimeout(timer);
      probe.onload = null;
      probe.onerror = null;
    };
  }, [src]);

  return (
    <span className={`relative block overflow-hidden bg-[#edf5f8] ${className ?? ""}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/brand/logo.png"
        alt={shown ? "" : name}
        className="absolute inset-0 h-full w-full object-contain p-8"
      />
      {shown ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={shown} alt={name} className="absolute inset-0 h-full w-full object-cover" />
      ) : null}
    </span>
  );
}
