"use client";

import { OrbitControls } from "@react-three/drei/core/OrbitControls";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Component, useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import * as THREE from "three";

import {
  assembleCharacter,
  disposeTree,
  type AssembledCharacter,
  type LoadedPiece,
} from "@/lib/assemble";
import { captureTransparentPng, exportCharacterGlb, loadGlb } from "@/lib/character-files";
import {
  MAX_CACHED_GLB_BYTES,
  pieceTitle,
  type AssetPlan,
  type MissingPiece,
  type PoseName,
} from "@/lib/manifest";
import { buildSamplePieces } from "@/lib/sample-character";

export type StageHandle = {
  capturePng: () => Promise<Blob>;
  captureGlb: () => Promise<ArrayBuffer>;
};

export type StageStatus = {
  ready: boolean;
  viewerOk: boolean;
  notes: string[];
  poses: Record<PoseName, boolean>;
};

const EMPTY_POSES: Record<PoseName, boolean> = {
  idle: false,
  walk: false,
  attack: false,
  victory: false,
};

const uploadedTokens = new Set<string>();

export function CharacterStage({
  plan,
  traits,
  pose,
  token,
  tokenId,
  onStatus,
  onViewerFail,
  handleRef,
}: {
  plan: AssetPlan;
  traits: Record<string, string>;
  pose: PoseName;
  token: string;
  tokenId: string;
  onStatus: (status: StageStatus) => void;
  onViewerFail: () => void;
  handleRef: RefObject<StageHandle | null>;
}) {
  useEffect(() => {
    const element = document.querySelector("[data-testid='builder-stage'] canvas");
    if (!(element instanceof HTMLCanvasElement)) return;
    const keepScroll = () => {
      if (element.style.touchAction !== "pan-y") element.style.touchAction = "pan-y";
    };
    keepScroll();
    const observer = new MutationObserver(keepScroll);
    observer.observe(element, { attributes: true, attributeFilter: ["style"] });
    return () => observer.disconnect();
  }, []);

  return (
    <ViewerBoundary onFail={onViewerFail}>
      <Canvas
        style={{ width: "100%", height: "100%", display: "block", touchAction: "pan-y" }}
        dpr={[1, 2]}
        gl={{
          alpha: true,
          antialias: true,
          premultipliedAlpha: false,
          powerPreference: "default",
        }}
        camera={{ position: [0.55, 1.2, 3.2], fov: 32, near: 0.1, far: 50 }}
        onCreated={({ gl }) => {
          gl.outputColorSpace = THREE.SRGBColorSpace;
        }}
      >
        <Viewer
          plan={plan}
          traits={traits}
          pose={pose}
          token={token}
          tokenId={tokenId}
          onStatus={onStatus}
          handleRef={handleRef}
        />
      </Canvas>
    </ViewerBoundary>
  );
}

function Viewer({
  plan,
  traits,
  pose,
  token,
  tokenId,
  onStatus,
  handleRef,
}: {
  plan: AssetPlan;
  traits: Record<string, string>;
  pose: PoseName;
  token: string;
  tokenId: string;
  onStatus: (status: StageStatus) => void;
  handleRef: RefObject<StageHandle | null>;
}) {
  const camera = useThree((state) => state.camera);
  const gl = useThree((state) => state.gl);
  const scene = useThree((state) => state.scene);
  const controls = useRef<OrbitControlsImpl | null>(null);
  const rootRef = useRef<THREE.Group | null>(null);
  const clipsRef = useRef<THREE.AnimationClip[]>([]);
  const mixerRef = useRef<THREE.AnimationMixer | null>(null);
  const actionRef = useRef<THREE.AnimationAction | null>(null);
  const shadowRef = useRef<THREE.Mesh>(null);
  const reduceMotion = usePrefersReducedMotion();
  const [generation, setGeneration] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    let disposed = false;
    let currentRoot: THREE.Object3D | null = null;
    onStatus({ ready: false, viewerOk: false, notes: [], poses: EMPTY_POSES });

    loadCharacter(plan, traits, controller.signal)
      .then((result) => {
        if (disposed || controller.signal.aborted) {
          disposeTree(result.assembled.root);
          return;
        }
        currentRoot = result.assembled.root;
        rootRef.current = result.assembled.root;
        clipsRef.current = result.assembled.clips;
        scene.add(result.assembled.root);
        mixerRef.current = new THREE.AnimationMixer(result.assembled.root);
        frameCharacter(result.assembled.root, camera, controls.current, shadowRef.current);
        const notes = [...result.notes];
        if (!result.assembled.clips.length && plan.mode !== "sample") {
          notes.push("This model has no idle, walk, attack, or victory animation yet.");
        }
        onStatus({
          ready: true,
          viewerOk: true,
          notes,
          poses: poseSupport(result.assembled.clips),
        });
        setGeneration((value) => value + 1);
        if (result.canCache) {
          void storeCache(result.assembled.root, result.assembled.clips, token, tokenId).then((outcome) => {
            if (disposed || outcome !== "too-large") return;
            onStatus({
              ready: true,
              viewerOk: true,
              notes: [
                ...notes,
                "This character is ready. It is too large to save for next time (4 MB limit).",
              ],
              poses: poseSupport(result.assembled.clips),
            });
          });
        }
      })
      .catch((error: unknown) => {
        if (disposed || controller.signal.aborted) return;
        onStatus({
          ready: true,
          viewerOk: false,
          notes: [error instanceof Error ? error.message : "The character could not be built."],
          poses: EMPTY_POSES,
        });
      });

    return () => {
      disposed = true;
      controller.abort();
      actionRef.current = null;
      mixerRef.current?.stopAllAction();
      mixerRef.current = null;
      if (currentRoot) {
        scene.remove(currentRoot);
        disposeTree(currentRoot);
      }
      rootRef.current = null;
      clipsRef.current = [];
    };
  }, [plan, traits, token, tokenId, scene, camera, onStatus]);

  useEffect(() => {
    const mixer = mixerRef.current;
    const root = rootRef.current;
    if (!mixer || !root || generation === 0) return;
    const clip = clipsRef.current.find((item) => item.name === pose);
    if (!clip) return;
    const next = mixer.clipAction(clip, root);
    next.enabled = true;
    next.clampWhenFinished = reduceMotion;
    next.setLoop(reduceMotion ? THREE.LoopOnce : THREE.LoopRepeat, reduceMotion ? 1 : Infinity);
    const previous = actionRef.current;
    if (previous && previous !== next) previous.fadeOut(0.25);
    next.reset().fadeIn(0.25).play();
    actionRef.current = next;
  }, [pose, generation, reduceMotion]);

  useFrame((_, delta) => {
    mixerRef.current?.update(Math.min(delta, 0.05));
  });

  useEffect(() => {
    handleRef.current = {
      capturePng: () => captureTransparentPng(gl, scene, camera),
      captureGlb: async () => {
        const root = rootRef.current;
        if (!root) throw new Error("The character is not ready.");
        return exportCharacterGlb(root, clipsRef.current);
      },
    };
    return () => {
      handleRef.current = null;
    };
  }, [handleRef, gl, scene, camera, generation]);

  return (
    <>
      <color attach="background" args={[plan.background]} />
      <hemisphereLight args={["#f4fbff", "#6d5a48", 0.9]} />
      <ambientLight intensity={0.35} />
      <directionalLight position={[2.4, 4.2, 3.2]} intensity={1.2} />
      <mesh ref={shadowRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]}>
        <circleGeometry args={[0.46, 32]} />
        <meshBasicMaterial color="#062247" transparent opacity={0.18} depthWrite={false} />
      </mesh>
      <OrbitControls
        ref={controls}
        makeDefault
        enablePan={false}
        enableDamping
        dampingFactor={0.08}
        rotateSpeed={0.9}
        zoomSpeed={0.85}
      />
    </>
  );
}

function frameCharacter(
  root: THREE.Object3D,
  camera: THREE.Camera,
  controls: OrbitControlsImpl | null,
  shadow: THREE.Mesh | null,
) {
  root.updateWorldMatrix(true, true);
  const box = new THREE.Box3().setFromObject(root);
  if (box.isEmpty()) return;
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  const radius = Math.max(size.x, size.y, size.z) * 0.5 || 0.5;
  if (camera instanceof THREE.PerspectiveCamera) {
    const fov = (camera.fov * Math.PI) / 180;
    const distance = (radius / Math.tan(fov / 2)) * 1.35;
    camera.position.set(center.x + distance * 0.22, center.y + size.y * 0.04, center.z + distance);
    camera.near = Math.max(0.01, distance / 100);
    camera.far = distance * 30;
    camera.updateProjectionMatrix();
    camera.lookAt(center);
  }
  if (controls) {
    controls.target.copy(center);
    controls.minDistance = Math.max(0.2, radius * 1.05);
    controls.maxDistance = radius * 8;
    controls.minPolarAngle = Math.PI * 0.22;
    controls.maxPolarAngle = Math.PI * 0.62;
    controls.update();
  }
  if (shadow) {
    shadow.position.set(center.x, box.min.y + 0.012, center.z);
    shadow.scale.setScalar(Math.max(0.35, Math.max(size.x, size.z) * 0.62));
  }
}

async function loadCharacter(
  plan: AssetPlan,
  traits: Record<string, string>,
  signal: AbortSignal,
): Promise<{ assembled: AssembledCharacter; notes: string[]; canCache: boolean }> {
  if (plan.mode === "sample") {
    return {
      assembled: assembleCharacter({ pieces: buildSamplePieces(traits) }),
      notes: plan.reason ? [plan.reason] : [],
      canCache: false,
    };
  }

  if (plan.mode === "cache") {
    try {
      const gltf = await loadGlb(plan.url, signal);
      if (signal.aborted) throw abortError();
      return {
        assembled: assembleCharacter({
          pieces: [{ category: "body", trait: "saved", scene: gltf.scene, clips: gltf.animations }],
        }),
        notes: [],
        canCache: false,
      };
    } catch (error) {
      if (signal.aborted) throw error;
      return {
        assembled: assembleCharacter({ pieces: buildSamplePieces(traits) }),
        notes: [
          "The saved character could not be opened, so this is a preview built from this Creation's traits.",
        ],
        canCache: false,
      };
    }
  }

  const loaded: LoadedPiece[] = [];
  const failures: string[] = [];
  const jobs: Promise<void>[] = [];

  if (plan.skeleton) {
    const skeleton = plan.skeleton;
    jobs.push(
      attempt(signal, () => loadGlb(skeleton.url, signal), (gltf) => {
        loaded.push({ category: "skeleton", trait: "rig", scene: gltf.scene, clips: gltf.animations });
      }, () => failures.push("The shared skeleton could not be loaded.")),
    );
  }

  for (const piece of plan.pieces) {
    jobs.push(
      attempt(signal, () => loadGlb(piece.url, signal), (gltf) => {
        loaded.push({
          category: piece.category,
          trait: piece.trait,
          scene: gltf.scene,
          clips: gltf.animations,
        });
      }, () => failures.push(`${pieceTitle(piece.category)} (${piece.trait}) could not be loaded.`)),
    );
  }

  const animationClips: THREE.AnimationClip[] = [];
  for (const animation of plan.animations) {
    jobs.push(
      attempt(signal, () => loadGlb(animation.url, signal), (gltf) => {
        for (const clip of gltf.animations) {
          clip.name = animation.pose;
          animationClips.push(clip);
        }
      }, () => failures.push(`The ${animation.pose} animation could not be loaded.`)),
    );
  }

  await Promise.all(jobs);
  if (signal.aborted) throw abortError();

  const missingNotes = plan.missing.map(missingSentence);
  if (!loaded.length) {
    return {
      assembled: assembleCharacter({ pieces: buildSamplePieces(traits) }),
      notes: [
        ...missingNotes,
        ...failures,
        "Nothing from the model library could be shown, so this is a preview built from this Creation's traits.",
      ],
      canCache: false,
    };
  }

  const assembled = assembleCharacter({ pieces: loaded, animationClips });
  const notes = [...missingNotes, ...failures, ...assembled.warnings];
  if (missingNotes.length || failures.length) notes.push("Showing everything that loaded.");
  const canCache =
    plan.missing.length === 0 &&
    failures.length === 0 &&
    loaded.some((piece) => piece.category === "body" || piece.category === "skeleton");

  return { assembled, notes, canCache };
}

async function attempt(
  signal: AbortSignal,
  run: () => Promise<{ scene: THREE.Group; animations: THREE.AnimationClip[] }>,
  onLoad: (gltf: { scene: THREE.Group; animations: THREE.AnimationClip[] }) => void,
  onFail: () => void,
) {
  try {
    const gltf = await run();
    if (signal.aborted) return;
    onLoad(gltf);
  } catch (error) {
    if (signal.aborted) return;
    console.error("piece load failed", error instanceof Error ? error.message : "unknown");
    onFail();
  }
}

function missingSentence(piece: MissingPiece) {
  return `${pieceTitle(piece.category)} (${piece.trait}) is not in the model library yet.`;
}

function poseSupport(clips: THREE.AnimationClip[]): Record<PoseName, boolean> {
  return {
    idle: clips.some((clip) => clip.name === "idle"),
    walk: clips.some((clip) => clip.name === "walk"),
    attack: clips.some((clip) => clip.name === "attack"),
    victory: clips.some((clip) => clip.name === "victory"),
  };
}

function abortError() {
  return new DOMException("The character load was cancelled.", "AbortError");
}

async function storeCache(
  root: THREE.Object3D,
  clips: THREE.AnimationClip[],
  token: string,
  tokenId: string,
) {
  if (!token || uploadedTokens.has(tokenId)) return "skipped" as const;
  uploadedTokens.add(tokenId);
  try {
    const glb = await exportCharacterGlb(root, clips);
    if (glb.byteLength > MAX_CACHED_GLB_BYTES) {
      uploadedTokens.delete(tokenId);
      return "too-large" as const;
    }
    const response = await fetch("/api/builder/cache", {
      method: "POST",
      headers: {
        "content-type": "model/gltf-binary",
        "x-bedtime-pass": token,
      },
      body: glb,
    });
    if (!response.ok) uploadedTokens.delete(tokenId);
    return response.ok ? ("saved" as const) : ("failed" as const);
  } catch (error) {
    uploadedTokens.delete(tokenId);
    console.error("cache upload failed", error instanceof Error ? error.message : "unknown");
    return "failed" as const;
  }
}

function usePrefersReducedMotion() {
  const [reduce, setReduce] = useState(false);
  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const apply = () => setReduce(media.matches);
    apply();
    media.addEventListener("change", apply);
    return () => media.removeEventListener("change", apply);
  }, []);
  return reduce;
}

class ViewerBoundary extends Component<{ children: ReactNode; onFail: () => void }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch() {
    this.props.onFail();
  }

  render() {
    if (this.state.failed) {
      return (
        <p role="alert" className="flex h-full items-center justify-center px-6 text-center text-sm text-[#062247]">
          This browser could not open the 3D viewer.
        </p>
      );
    }
    return this.props.children;
  }
}
