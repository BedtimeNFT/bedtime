import type { CreationTrait } from "@/lib/creation";

export type VerifiedBedtimeNft = {
  valid: true;
  wallet: `0x${string}`;
  tokenId: string;
  contract?: string;
  name: string;
  image: string;
  imageIpfs: string | null;
  traits: Record<string, string>;
  attributes: CreationTrait[];
  issuedAt: string;
  expiresAt: string;
};

export type BedtimeNftStatus = "idle" | "loading" | "verified" | "error";

export type BedtimeNftContextValue = {
  status: BedtimeNftStatus;
  nft: VerifiedBedtimeNft | null;
  error: string | null;
  token: string | null;
  refresh: () => Promise<void>;
};
