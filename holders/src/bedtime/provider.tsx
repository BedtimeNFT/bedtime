"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useSearchParams } from "next/navigation";

import type { BedtimeNftContextValue, BedtimeNftStatus, VerifiedBedtimeNft } from "@/bedtime/types";
import { verifyBedtimePass } from "@/bedtime/verify";

const BedtimeNftContext = createContext<BedtimeNftContextValue | null>(null);

export function BedtimeNFTProvider({
  children,
  verifyEndpoint = "/api/session",
}: {
  children: ReactNode;
  verifyEndpoint?: string;
}) {
  const token = useSearchParams().get("token");
  const [attempt, setAttempt] = useState(0);
  const [nft, setNft] = useState<VerifiedBedtimeNft | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    verifyBedtimePass(token, verifyEndpoint).then(
      (verified) => {
        if (cancelled) return;
        setNft(verified);
        setError(null);
      },
      (caught: unknown) => {
        if (cancelled) return;
        setNft(null);
        setError(caught instanceof Error ? caught.message : "This pass could not be checked.");
      },
    );
    return () => {
      cancelled = true;
    };
  }, [token, verifyEndpoint, attempt]);

  const refresh = useCallback(async () => {
    setNft(null);
    setError(null);
    setAttempt((current) => current + 1);
  }, []);

  const status: BedtimeNftStatus = error
    ? "error"
    : nft
      ? "verified"
      : token
        ? "loading"
        : "idle";

  const value = useMemo<BedtimeNftContextValue>(
    () => ({ status, nft, error, token, refresh }),
    [status, nft, error, token, refresh],
  );

  return <BedtimeNftContext.Provider value={value}>{children}</BedtimeNftContext.Provider>;
}

export function useVerifiedBedtimeNFT() {
  const value = useContext(BedtimeNftContext);
  if (!value) {
    throw new Error("useVerifiedBedtimeNFT must be used inside BedtimeNFTProvider.");
  }
  return value;
}
