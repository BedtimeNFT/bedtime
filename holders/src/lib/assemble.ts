import * as THREE from "three";

import {
  canonicalPose,
  pieceTitle,
  POSE_NAMES,
  type PieceCategory,
  type PoseName,
} from "@/lib/manifest";
import type { PieceFit } from "@/lib/piece-manifest";

export type LoadedPiece = {
  category: PieceCategory | "skeleton";
  trait: string;
  scene: THREE.Object3D;
  clips: THREE.AnimationClip[];
  fit?: PieceFit;
};

export type AssembledCharacter = {
  root: THREE.Group;
  clips: THREE.AnimationClip[];
  warnings: string[];
};

const DEFAULT_BONE: Partial<Record<LoadedPiece["category"], string>> = {
  helmet: "Head",
  eyes: "Head",
  mouth: "Head",
  clothes: "Chest",
  staff: "RightHand",
  shield: "LeftHand",
};

export function assembleCharacter(input: {
  pieces: LoadedPiece[];
  animationClips?: THREE.AnimationClip[];
  /** Real pieces are authored in centimetres. */
  scale?: number;
}): AssembledCharacter {
  const warnings: string[] = [];
  const pieces = input.pieces;
  const skeleton = pieces.find((piece) => piece.category === "skeleton");
  const body = pieces.find((piece) => piece.category === "body");
  const rigSource = skeleton ?? body;
  const root = new THREE.Group();
  root.name = "UltraKingdomsCharacter";

  if (!rigSource) {
    warnings.push("No body was loaded, so the pieces that arrived are shown on their own.");
    for (const piece of pieces) root.add(piece.scene.clone(true));
    return { root, clips: [], warnings };
  }

  const rigClone = rigSource.scene.clone(true);
  root.add(rigClone);
  rebindSkinnedTree(rigClone);
  applyBodyFit(rigClone, pieces);

  if (skeleton && body && rigSource === skeleton) {
    rigClone.traverse((obj) => {
      if (obj instanceof THREE.Mesh) obj.visible = false;
    });
  }

  const selected = new Map<PoseName, THREE.AnimationClip>();
  takeClips(selected, rigSource.clips, root);

  for (const piece of pieces) {
    if (piece === rigSource || piece.category === "skeleton") continue;
    attachPiece(piece, root, warnings);
    takeClips(selected, piece.clips, root);
  }
  takeClips(selected, input.animationClips ?? [], root);
  if (input.scale && input.scale !== 1) root.scale.setScalar(input.scale);

  return {
    root,
    clips: POSE_NAMES.flatMap((pose) => {
      const clip = selected.get(pose);
      return clip ? [clip] : [];
    }),
    warnings,
  };
}

export function selectPoseClips(clips: THREE.AnimationClip[], root: THREE.Object3D) {
  const selected = new Map<PoseName, THREE.AnimationClip>();
  takeClips(selected, clips, root);
  return POSE_NAMES.flatMap((pose) => {
    const clip = selected.get(pose);
    return clip ? [clip] : [];
  });
}

function takeClips(
  bucket: Map<PoseName, THREE.AnimationClip>,
  clips: THREE.AnimationClip[],
  root: THREE.Object3D,
) {
  const names = new Set<string>();
  root.traverse((obj) => {
    if (obj.name) names.add(obj.name);
  });
  for (const clip of clips) {
    const pose = canonicalPose(clip.name);
    if (!pose || bucket.has(pose)) continue;
    const retargeted = retargetClip(clip, names);
    if (!retargeted) continue;
    retargeted.name = pose;
    bucket.set(pose, retargeted);
  }
}

function retargetClip(clip: THREE.AnimationClip, names: Set<string>) {
  const tracks: THREE.KeyframeTrack[] = [];
  for (const track of clip.tracks) {
    const dot = track.name.lastIndexOf(".");
    if (dot <= 0) continue;
    const nodePath = track.name.slice(0, dot);
    const property = track.name.slice(dot);
    const leaf = nodePath.split(/[/.]/).pop() ?? nodePath;
    const bare = leaf.replace(/^mixamorig:/i, "").replace(/^mixamorig/i, "");
    const target = names.has(nodePath) ? nodePath : names.has(leaf) ? leaf : names.has(bare) ? bare : null;
    if (!target) continue;
    const next = track.clone();
    next.name = `${target}${property}`;
    tracks.push(next);
  }
  if (!tracks.length) return null;
  return new THREE.AnimationClip(clip.name, clip.duration, tracks);
}

function attachPiece(piece: LoadedPiece, root: THREE.Object3D, warnings: string[]) {
  const clone = piece.scene.clone(true);
  const skinned = collectSkinned(clone);
  if (!skinned.length) {
    parentToBone(clone, root, piece, warnings);
    return;
  }

  if (!skinned.every((mesh) => canMapBones(mesh, root))) {
    warnings.push(`${label(piece)} uses a different skeleton, so it stays in its rest pose.`);
    root.add(clone);
    return;
  }

  for (const mesh of skinned) {
    mesh.removeFromParent();
    rebindSkinnedMesh(mesh, root);
    applyMorph(mesh, piece.fit?.morph ?? null);
    root.add(mesh);
  }

  const plain = collectPlainMeshes(clone);
  if (!plain.length) return;
  const holder = new THREE.Group();
  holder.name = clone.name;
  const attachBone = readAttachBone(clone);
  if (attachBone) holder.userData.attachBone = attachBone;
  for (const mesh of plain) {
    mesh.removeFromParent();
    holder.add(mesh);
  }
  parentToBone(holder, root, piece, warnings);
}

function parentToBone(
  object: THREE.Object3D,
  root: THREE.Object3D,
  piece: LoadedPiece,
  warnings: string[],
) {
  const wanted = readAttachBone(object) ?? DEFAULT_BONE[piece.category] ?? null;
  if (!wanted) {
    root.add(object);
    return;
  }
  const bone = findAttachPoint(root, wanted);
  if (!bone) {
    warnings.push(`${label(piece)} could not find the ${wanted} bone, so it is shown beside the character.`);
    root.add(object);
    return;
  }
  if (wanted.startsWith("SOCKET_")) {
    object.position.set(0, 0, 0);
    object.rotation.set(0, 0, 0);
    object.scale.set(1, 1, 1);
  }
  bone.add(object);
}

function findAttachPoint(root: THREE.Object3D, name: string): THREE.Object3D | null {
  const found: { bone: THREE.Bone | null; fallback: THREE.Object3D | null } = {
    bone: null,
    fallback: null,
  };
  root.traverse((obj) => {
    if (obj.name !== name) return;
    if (obj instanceof THREE.Bone) found.bone = obj;
    else if (!found.fallback) found.fallback = obj;
  });
  return found.bone ?? found.fallback;
}

function readAttachBone(object: THREE.Object3D) {
  const own = object.userData?.attachBone;
  if (typeof own === "string" && own.trim()) return own.trim();
  let found: string | null = null;
  object.traverse((child) => {
    if (found) return;
    const value = child.userData?.attachBone;
    if (typeof value === "string" && value.trim()) found = value.trim();
  });
  return found;
}

function label(piece: LoadedPiece) {
  if (piece.category === "skeleton") return `Skeleton (${piece.trait})`;
  return `${pieceTitle(piece.category)} (${piece.trait})`;
}

function collectSkinned(root: THREE.Object3D) {
  const meshes: THREE.SkinnedMesh[] = [];
  root.traverse((obj) => {
    if (obj instanceof THREE.SkinnedMesh) meshes.push(obj);
  });
  return meshes;
}

function collectPlainMeshes(root: THREE.Object3D) {
  const meshes: THREE.Mesh[] = [];
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh && !(obj instanceof THREE.SkinnedMesh)) meshes.push(obj);
  });
  return meshes;
}

function canMapBones(mesh: THREE.SkinnedMesh, root: THREE.Object3D) {
  const bones = mesh.skeleton?.bones ?? [];
  if (!bones.length) return false;
  return bones.every((bone) => findAttachPoint(root, bone.name) instanceof THREE.Bone);
}

export function rebindSkinnedTree(root: THREE.Object3D) {
  for (const mesh of collectSkinned(root)) rebindSkinnedMesh(mesh, root);
}

function rebindSkinnedMesh(mesh: THREE.SkinnedMesh, root: THREE.Object3D) {
  const mapped: THREE.Bone[] = [];
  for (const bone of mesh.skeleton.bones) {
    const match = findAttachPoint(root, bone.name);
    if (!(match instanceof THREE.Bone)) return false;
    mapped.push(match);
  }
  const inverses = mesh.skeleton.boneInverses.map((inverse) => inverse.clone());
  mesh.bind(new THREE.Skeleton(mapped, inverses), mesh.bindMatrix.clone());
  return true;
}

function applyBodyFit(rig: THREE.Object3D, pieces: LoadedPiece[]) {
  const hidden = new Set<string>();
  for (const piece of pieces) {
    for (const name of piece.fit?.hideBodyParts ?? []) hidden.add(name);
    if (piece.fit?.vertexOffsets) applyVertexOffsets(rig, piece.fit.vertexOffsets);
    if (piece.fit?.maskMode && piece.fit.maskMode !== "shrink" && piece.fit.hideFaces) {
      applyHideFaces(rig, piece.fit.hideFaces);
    }
  }
  if (!hidden.size) return;
  rig.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    for (const part of hidden) {
      if (meshMatches(obj.name, part)) obj.visible = false;
    }
  });
}

function meshMatches(meshName: string, part: string) {
  if (meshName === part) return true;
  const bare = meshName.replace(/^SK_[^_]+_/, "");
  return bare === part || bare.startsWith(`${part}.`) || meshName.endsWith(`_${part}`);
}

function offsetsFor(meshName: string, offsets: Record<string, Record<string, [number, number, number]>>) {
  if (offsets[meshName]) return offsets[meshName];
  for (const [part, table] of Object.entries(offsets)) {
    if (meshMatches(meshName, part)) return table;
  }
  return null;
}

function vertexId(geometry: THREE.BufferGeometry) {
  return geometry.getAttribute("_vid") ?? geometry.getAttribute("_VID") ?? null;
}

function applyVertexOffsets(
  rig: THREE.Object3D,
  offsets: Record<string, Record<string, [number, number, number]>>,
) {
  rig.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    const table = offsetsFor(obj.name, offsets);
    if (!table) return;
    const geometry = obj.geometry.clone();
    const ids = vertexId(geometry);
    const position = geometry.getAttribute("position");
    if (!ids || !position) return;
    for (let index = 0; index < position.count; index += 1) {
      const delta = table[String(Math.round(ids.getX(index)))];
      if (!delta) continue;
      position.setXYZ(
        index,
        position.getX(index) + delta[0],
        position.getY(index) + delta[1],
        position.getZ(index) + delta[2],
      );
    }
    position.needsUpdate = true;
    obj.geometry = geometry;
  });
}

function applyHideFaces(rig: THREE.Object3D, facesByMesh: Record<string, number[][]>) {
  rig.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh) || !obj.geometry.index) return;
    const faces = Object.entries(facesByMesh).find(([part]) => meshMatches(obj.name, part))?.[1];
    if (!faces?.length) return;
    const ids = vertexId(obj.geometry);
    if (!ids) return;
    const hidden = faces.map((face) => new Set(face.map((id) => Math.round(id))));
    const index = obj.geometry.index;
    const kept: number[] = [];
    for (let cursor = 0; cursor + 2 < index.count; cursor += 3) {
      const tri = [index.getX(cursor), index.getX(cursor + 1), index.getX(cursor + 2)].map((vertex) =>
        Math.round(ids.getX(vertex)),
      );
      const drop = hidden.some((face) => tri.every((id) => face.has(id)));
      if (!drop) kept.push(index.getX(cursor), index.getX(cursor + 1), index.getX(cursor + 2));
    }
    const geometry = obj.geometry.clone();
    geometry.setIndex(kept);
    obj.geometry = geometry;
  });
}

function applyMorph(mesh: THREE.SkinnedMesh, morph: string | null) {
  if (!morph || !mesh.morphTargetDictionary || !mesh.morphTargetInfluences) return;
  for (const name of Object.keys(mesh.morphTargetDictionary)) {
    const index = mesh.morphTargetDictionary[name];
    if (index == null) continue;
    mesh.morphTargetInfluences[index] = name === morph ? 1 : 0;
  }
}

export function disposeTree(root: THREE.Object3D) {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    geometries.add(obj.geometry);
    const list = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const material of list) materials.add(material);
  });
  for (const geometry of geometries) geometry.dispose();
  for (const material of materials) {
    for (const value of Object.values(material)) {
      if (value instanceof THREE.Texture) value.dispose();
    }
    material.dispose();
  }
}
