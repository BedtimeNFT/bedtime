"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";

import type { StageHandle, StageStatus } from "@/components/character-stage";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { saveBlob } from "@/lib/save-file";
import {
  creationFileName,
  POSE_NAMES,
  samplePlan,
  SAMPLE_UNCONFIGURED,
  type AssetPlan,
  type PoseName,
} from "@/lib/manifest";
import type { VerifiedBedtimeNft } from "@/bedtime/types";

const CharacterStage = dynamic(
  () => import("@/components/character-stage").then((mod) => mod.CharacterStage),
  { ssr: false, loading: () => null },
);

const POSE_LABELS: Record<PoseName, string> = {
  idle: "Idle",
  walk: "Walk",
  attack: "Attack",
  victory: "Victory",
};

const EMPTY_STATUS: StageStatus = {
  ready: false,
  viewerOk: false,
  notes: [],
  poses: { idle: false, walk: false, attack: false, victory: false },
};

export function CharacterBuilder({ nft, token }: { nft: VerifiedBedtimeNft; token: string }) {
  const [remotePlan, setRemotePlan] = useState<AssetPlan | null>(null);
  const [remoteToken, setRemoteToken] = useState("");
  const [pose, setPose] = useState<PoseName>("idle");
  const [status, setStatus] = useState<StageStatus>(EMPTY_STATUS);
  const [busy, setBusy] = useState<"png" | "glb" | null>(null);
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const handleRef = useRef<StageHandle | null>(null);
  const onStatus = useCallback((next: StageStatus) => {
    setStatus(next);
  }, []);
  const onViewerFail = useCallback(() => {
    setStatus({
      ready: true,
      viewerOk: false,
      notes: ["This browser could not open the 3D viewer."],
      poses: { idle: false, walk: false, attack: false, victory: false },
    });
  }, []);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    fetch(`/api/builder/assets?token=${encodeURIComponent(token)}`, { cache: "no-store" })
      .then(async (response) => {
        const body = (await response.json()) as AssetPlan & { error?: string };
        if (!response.ok || !body || !("mode" in body)) {
          throw new Error(body?.error || "The model library could not be opened.");
        }
        return body;
      })
      .then((next) => {
        if (cancelled) return;
        setRemoteToken(token);
        setRemotePlan(next);
        setStatus(EMPTY_STATUS);
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        const message = error instanceof Error ? error.message : "";
        setRemoteToken(token);
        setRemotePlan(
          samplePlan(
            nft.traits,
            message ||
              "The model library could not be opened, so this is a preview built from this Creation's traits.",
          ),
        );
        setStatus(EMPTY_STATUS);
      });
    return () => {
      cancelled = true;
    };
  }, [token, nft.traits]);

  const plan = !token
    ? samplePlan(nft.traits, SAMPLE_UNCONFIGURED)
    : remoteToken === token
      ? remotePlan
      : null;
  const activePose =
    status.ready && !status.poses[pose] ? (POSE_NAMES.find((name) => status.poses[name]) ?? pose) : pose;

  async function downloadPng() {
    const handle = handleRef.current;
    if (!handle) return;
    setBusy("png");
    setDownloadError(null);
    try {
      const blob = await handle.capturePng();
      await saveBlob(blob, creationFileName(nft.tokenId, "png"));
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      setDownloadError("The picture could not be saved. Try again.");
    } finally {
      setBusy(null);
    }
  }

  async function downloadGlb() {
    const handle = handleRef.current;
    if (!handle) return;
    setBusy("glb");
    setDownloadError(null);
    try {
      const buffer = await handle.captureGlb();
      await saveBlob(new Blob([buffer], { type: "model/gltf-binary" }), creationFileName(nft.tokenId, "glb"));
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      setDownloadError("The model file could not be saved. Try again.");
    } finally {
      setBusy(null);
    }
  }

  const notes = [...new Set(status.notes.filter(Boolean))];
  const downloadsReady = status.viewerOk && !busy;

  return (
    <section
      className="overflow-hidden rounded-[10px] border-[3px] border-primary bg-white"
      data-testid="character-builder"
    >
      <div className="flex flex-col gap-2 px-4 pt-4">
        <div data-testid="uk-badge" className="flex flex-col items-start gap-1.5">
          <p className="text-sm font-bold text-primary">
            Bedtime Creations <span className="font-semibold text-[#0c6e93]">× Ultra Kingdoms</span>
          </p>
          <Badge variant="secondary" className="h-auto px-2.5 py-1">
            Your Ultra Kingdoms character
          </Badge>
        </div>
        <p className="text-sm text-[#0c6e93]">Traits stay locked to this Creation.</p>
      </div>

      <div
        className="relative mt-3 h-[420px] w-full touch-pan-y select-none sm:h-[480px]"
        data-testid="builder-stage"
        data-state={plan && status.ready ? "ready" : "loading"}
        style={{ background: plan?.background ?? "#d7eef8" }}
        role="application"
        aria-label="3D view of your Ultra Kingdoms character. Drag to spin. Pinch or scroll to zoom."
      >
        {plan ? (
          <CharacterStage
            plan={plan}
            traits={nft.traits}
            pose={activePose}
            token={token}
            tokenId={nft.tokenId}
            onStatus={onStatus}
            onViewerFail={onViewerFail}
            handleRef={handleRef}
          />
        ) : (
          <p className="flex h-full items-center justify-center px-4 text-center text-sm font-semibold text-[#0c6e93]" aria-live="polite">
            Checking the model library…
          </p>
        )}
        {plan && !status.ready ? (
          <div className="absolute inset-0 flex items-center justify-center bg-white/75">
            <p className="text-sm font-semibold text-[#0c6e93]" aria-live="polite">
              Building your character…
            </p>
          </div>
        ) : null}
      </div>

      <div className="flex flex-col gap-3 p-4">
        <div role="group" aria-label="Pose" className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {POSE_NAMES.map((name) => {
            const available = status.viewerOk && status.poses[name];
            return (
              <Button
                key={name}
                type="button"
                size="lg"
                variant={activePose === name ? "default" : "outline"}
                className="w-full border-2 border-primary"
                aria-pressed={activePose === name}
                data-testid={`pose-${name}`}
                disabled={!status.ready || !available}
                title={status.ready && !available ? "This pose is not in the model yet." : undefined}
                onClick={() => setPose(name)}
              >
                {POSE_LABELS[name]}
              </Button>
            );
          })}
        </div>
        <p className="text-center text-sm text-[#0c6e93]">Drag to spin. Pinch or scroll to zoom.</p>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <Button
            type="button"
            size="lg"
            data-testid="download-png"
            disabled={!downloadsReady}
            onClick={() => void downloadPng()}
          >
            {busy === "png" ? "Preparing PNG…" : "Download PNG"}
          </Button>
          <Button
            type="button"
            size="lg"
            variant="outline"
            className="border-2 border-primary"
            data-testid="download-glb"
            disabled={!downloadsReady}
            onClick={() => void downloadGlb()}
          >
            {busy === "glb" ? "Preparing GLB…" : "Download GLB"}
          </Button>
        </div>
        {downloadError ? (
          <p role="alert" className="text-sm font-semibold text-[#ff6d54]">
            {downloadError}
          </p>
        ) : null}
        {notes.length ? (
          <div
            role="status"
            data-testid="builder-notes"
            className="rounded-[10px] border-2 border-primary bg-[#edf5f8] px-3 py-2 text-sm leading-6 text-[#062247]"
          >
            {notes.map((note) => (
              <p key={note}>{note}</p>
            ))}
          </div>
        ) : null}
      </div>
    </section>
  );
}
