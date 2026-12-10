"use client";

import { useState } from "react";

import { ipfsToHttp } from "@/lib/creation";

export function CreationImage({
  name,
  image,
  imageIpfs,
  className,
}: {
  name: string;
  image: string;
  imageIpfs: string | null;
  className?: string;
}) {
  const sources = imageIpfs ? ipfsToHttp(imageIpfs) : image ? [image] : [];
  const [index, setIndex] = useState(0);
  const src = sources[index];

  return (
    <span className={`relative block overflow-hidden bg-[#edf5f8] ${className ?? ""}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/brand/logo.png" alt="" className="absolute inset-0 h-full w-full object-contain p-8" />
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src}
          alt={name}
          className="absolute inset-0 h-full w-full object-cover"
          onError={() => setIndex((current) => current + 1)}
        />
      ) : null}
    </span>
  );
}
