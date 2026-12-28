import * as THREE from "three";

import type { LoadedPiece } from "@/lib/assemble";
import { hashColor, traitForCategory, type PieceCategory } from "@/lib/manifest";

const HIPS_Y = 0.9;

const NAMED_COLORS: Record<string, string> = {
  Obsidian: "#2c2833",
  Pearl: "#f4e4d4",
  Fire: "#e15a2a",
  "Snake Eyes": "#3f8f4a",
  "Talon Armor": "#8e3b45",
  Kyanite: "#3a7bd4",
  "Silver Scythe": "#c5ced6",
  "Bored Mouth": "#c47b8a",
};

export function buildSamplePieces(traits: Record<string, string>): LoadedPiece[] {
  const skin = traitForCategory("body", traits) ?? "Preview";
  const skinMaterial = paint(skin, false);
  const rig = buildRig();
  const body = new THREE.Group();
  body.name = "Body";
  body.add(rig.hips);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.16, 18, 14), skinMaterial);
  head.name = "SkinHead";
  head.position.y = 0.02;
  rig.head.add(head);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.07, 0.12, 8), skinMaterial);
  neck.position.y = -0.12;
  rig.head.add(neck);

  const pelvis = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 10), skinMaterial);
  pelvis.scale.set(1.25, 0.75, 1);
  pelvis.position.y = 0.02;
  rig.hips.add(pelvis);

  addLimb(rig.lua, -0.26, 0.055, skinMaterial, "LeftUpperArmMesh");
  addLimb(rig.lla, -0.24, 0.045, skinMaterial, "LeftLowerArmMesh");
  addLimb(rig.rua, -0.26, 0.055, skinMaterial, "RightUpperArmMesh");
  addLimb(rig.rla, -0.24, 0.045, skinMaterial, "RightLowerArmMesh");
  addLimb(rig.lul, -0.4, 0.07, skinMaterial, "LeftUpperLegMesh");
  addLimb(rig.lll, -0.38, 0.055, skinMaterial, "LeftLowerLegMesh");
  addLimb(rig.rul, -0.4, 0.07, skinMaterial, "RightUpperLegMesh");
  addLimb(rig.rll, -0.38, 0.055, skinMaterial, "RightLowerLegMesh");

  const leftHand = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), skinMaterial);
  leftHand.position.y = -0.02;
  rig.lh.add(leftHand);
  const rightHand = leftHand.clone();
  rightHand.position.y = -0.02;
  rig.rh.add(rightHand);

  for (const footBone of [rig.lf, rig.rf]) {
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.06, 0.18), skinMaterial);
    foot.position.set(0, -0.02, 0.04);
    footBone.add(foot);
  }

  const pieces: LoadedPiece[] = [
    { category: "body", trait: skin, scene: body, clips: buildClips() },
  ];

  const extras: Array<[PieceCategory, THREE.Object3D | null]> = [
    ["clothes", clothesPiece(traits)],
    ["helmet", helmetPiece(traits)],
    ["eyes", decalPiece("eyes", "Eyes", traits, eyesMeshes)],
    ["mouth", decalPiece("mouth", "Mouth", traits, mouthMesh)],
    ["shield", propPiece("shield", "Shield", "LeftHand", traits, shieldMeshes)],
    ["staff", propPiece("staff", "Staff", "RightHand", traits, staffMeshes)],
  ];

  for (const [category, scene] of extras) {
    if (!scene) continue;
    const trait = traitForCategory(category, traits);
    if (!trait) continue;
    pieces.push({ category, trait, scene, clips: [] });
  }

  return pieces;
}

function buildRig() {
  const hips = bone("Hips", null, 0, HIPS_Y, 0);
  const spine = bone("Spine", hips, 0, 0.14, 0);
  const chest = bone("Chest", spine, 0, 0.18, 0);
  const head = bone("Head", chest, 0, 0.28, 0);
  const lua = bone("LeftUpperArm", chest, -0.22, 0.1, 0);
  const lla = bone("LeftLowerArm", lua, 0, -0.26, 0);
  const lh = bone("LeftHand", lla, 0, -0.24, 0);
  const rua = bone("RightUpperArm", chest, 0.22, 0.1, 0);
  const rla = bone("RightLowerArm", rua, 0, -0.26, 0);
  const rh = bone("RightHand", rla, 0, -0.24, 0);
  const lul = bone("LeftUpperLeg", hips, -0.1, -0.08, 0);
  const lll = bone("LeftLowerLeg", lul, 0, -0.4, 0);
  const lf = bone("LeftFoot", lll, 0, -0.38, 0);
  const rul = bone("RightUpperLeg", hips, 0.1, -0.08, 0);
  const rll = bone("RightLowerLeg", rul, 0, -0.4, 0);
  const rf = bone("RightFoot", rll, 0, -0.38, 0);
  return { hips, spine, chest, head, lua, lla, lh, rua, rla, rh, lul, lll, lf, rul, rll, rf };
}

function bone(name: string, parent: THREE.Bone | null, x: number, y: number, z: number) {
  const next = new THREE.Bone();
  next.name = name;
  next.position.set(x, y, z);
  parent?.add(next);
  return next;
}

function addLimb(
  parent: THREE.Bone,
  childDistance: number,
  radius: number,
  material: THREE.Material,
  name: string,
) {
  const length = Math.abs(childDistance);
  const shaft = Math.max(0.02, length - radius * 2);
  const mesh = new THREE.Mesh(new THREE.CapsuleGeometry(radius, shaft, 3, 8), material);
  mesh.name = name;
  mesh.position.y = childDistance < 0 ? -length / 2 : length / 2;
  parent.add(mesh);
}

function clothesPiece(traits: Record<string, string>) {
  const trait = traitForCategory("clothes", traits);
  if (!trait) return null;
  const group = new THREE.Group();
  group.name = "Clothes";
  group.userData.attachBone = "Chest";
  const tunic = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 0.28, 4, 10), paint(trait, false, 0.48, 0.42));
  tunic.name = "ClothesTorso";
  tunic.position.y = -0.08;
  group.add(tunic);
  return group;
}

function helmetPiece(traits: Record<string, string>) {
  const trait = traitForCategory("helmet", traits);
  if (!trait) return null;
  const group = new THREE.Group();
  group.name = "Helmet";
  group.userData.attachBone = "Head";
  const material = paint(trait, true, 0.55, 0.48);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.19, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), material);
  dome.position.y = 0.1;
  const brim = new THREE.Mesh(new THREE.TorusGeometry(0.155, 0.022, 8, 18), material);
  brim.rotation.x = Math.PI / 2;
  brim.position.y = 0.09;
  group.add(dome, brim);
  return group;
}

function decalPiece(
  category: PieceCategory,
  name: string,
  traits: Record<string, string>,
  build: (trait: string) => THREE.Object3D[],
) {
  const trait = traitForCategory(category, traits);
  if (!trait) return null;
  const group = new THREE.Group();
  group.name = name;
  group.userData.attachBone = "Head";
  for (const mesh of build(trait)) group.add(mesh);
  return group;
}

function eyesMeshes(trait: string) {
  const iris = paint(trait, false, 0.55, 0.38);
  const white = new THREE.MeshStandardMaterial({ color: "#f7f4ef", roughness: 0.32, metalness: 0.02 });
  const meshes: THREE.Object3D[] = [];
  for (const x of [-0.055, 0.055]) {
    const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.032, 12, 10), white);
    sclera.position.set(x, 0.0, 0.2);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.014, 10, 8), iris);
    pupil.position.set(x, 0.0, 0.226);
    meshes.push(sclera, pupil);
  }
  return meshes;
}

function mouthMesh(trait: string) {
  const mouth = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 8), paint(trait, false, 0.45, 0.32));
  mouth.scale.set(1.15, 0.42, 0.55);
  mouth.position.set(0, -0.075, 0.2);
  return [mouth];
}

function propPiece(
  category: PieceCategory,
  name: string,
  attachBone: string,
  traits: Record<string, string>,
  build: (trait: string) => THREE.Object3D[],
) {
  const trait = traitForCategory(category, traits);
  if (!trait) return null;
  const group = new THREE.Group();
  group.name = name;
  group.userData.attachBone = attachBone;
  for (const mesh of build(trait)) group.add(mesh);
  return group;
}

function shieldMeshes(trait: string) {
  const material = paint(trait, true, 0.48, 0.5);
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.028, 20), material);
  disc.rotation.x = Math.PI / 2;
  disc.position.set(0, 0.02, 0.08);
  const boss = new THREE.Mesh(new THREE.SphereGeometry(0.04, 12, 10), material);
  boss.position.set(0, 0.02, 0.11);
  return [disc, boss];
}

function staffMeshes(trait: string) {
  const shaft = new THREE.Mesh(
    new THREE.CylinderGeometry(0.018, 0.026, 1.15, 8),
    new THREE.MeshStandardMaterial({ color: "#8a5a32", roughness: 0.72, metalness: 0.02 }),
  );
  shaft.position.y = 0.42;
  const orb = new THREE.Mesh(new THREE.SphereGeometry(0.07, 14, 12), paint(trait, true, 0.2, 0.7));
  orb.position.y = 1.02;
  return [shaft, orb];
}

function paint(name: string, allowMetal: boolean, saturation = 0.5, lightness = 0.46) {
  const metallic = allowMetal && /gold|silver|iron|steel|crystal|kyanite/i.test(name);
  const named = NAMED_COLORS[name];
  return new THREE.MeshStandardMaterial({
    color: named ?? hashColor(name, metallic ? 0.22 : saturation, metallic ? 0.66 : lightness),
    metalness: metallic ? 0.55 : 0.06,
    roughness: metallic ? 0.34 : 0.6,
  });
}

function buildClips() {
  return [
    clip("idle", 2.4, [
      positionTrack("Hips", [0, 1.2, 2.4], [
        [0, HIPS_Y, 0],
        [0, HIPS_Y + 0.045, 0],
        [0, HIPS_Y, 0],
      ]),
      eulerTrack("Chest", [0, 1.2, 2.4], [
        [0.04, 0, 0],
        [-0.03, 0, 0.05],
        [0.04, 0, 0],
      ]),
      eulerTrack("Head", [0, 1.2, 2.4], [
        [0.02, 0, 0],
        [-0.04, 0.08, 0],
        [0.02, 0, 0],
      ]),
      eulerTrack("LeftUpperArm", [0, 1.2, 2.4], [
        [0.08, 0, 0.05],
        [-0.06, 0, -0.04],
        [0.08, 0, 0.05],
      ]),
      eulerTrack("RightUpperArm", [0, 1.2, 2.4], [
        [-0.06, 0, -0.04],
        [0.08, 0, 0.05],
        [-0.06, 0, -0.04],
      ]),
    ]),
    clip("walk", 0.8, [
      positionTrack("Hips", [0, 0.2, 0.4, 0.6, 0.8], [
        [0, HIPS_Y, 0],
        [0, HIPS_Y + 0.04, 0],
        [0, HIPS_Y, 0],
        [0, HIPS_Y + 0.04, 0],
        [0, HIPS_Y, 0],
      ]),
      eulerTrack("Hips", [0, 0.2, 0.4, 0.6, 0.8], [
        [0, 0, 0.05],
        [0, 0, 0],
        [0, 0, -0.05],
        [0, 0, 0],
        [0, 0, 0.05],
      ]),
      eulerTrack("LeftUpperLeg", [0, 0.2, 0.4, 0.6, 0.8], [
        [0.6, 0, 0],
        [0.1, 0, 0],
        [-0.5, 0, 0],
        [0.1, 0, 0],
        [0.6, 0, 0],
      ]),
      eulerTrack("RightUpperLeg", [0, 0.2, 0.4, 0.6, 0.8], [
        [-0.5, 0, 0],
        [0.1, 0, 0],
        [0.6, 0, 0],
        [0.1, 0, 0],
        [-0.5, 0, 0],
      ]),
      eulerTrack("LeftLowerLeg", [0, 0.2, 0.4, 0.6, 0.8], [
        [0.15, 0, 0],
        [0.75, 0, 0],
        [0.15, 0, 0],
        [0.2, 0, 0],
        [0.15, 0, 0],
      ]),
      eulerTrack("RightLowerLeg", [0, 0.2, 0.4, 0.6, 0.8], [
        [0.15, 0, 0],
        [0.2, 0, 0],
        [0.15, 0, 0],
        [0.75, 0, 0],
        [0.15, 0, 0],
      ]),
      eulerTrack("LeftUpperArm", [0, 0.2, 0.4, 0.6, 0.8], [
        [-0.55, 0, 0],
        [0, 0, 0],
        [0.5, 0, 0],
        [0, 0, 0],
        [-0.55, 0, 0],
      ]),
      eulerTrack("RightUpperArm", [0, 0.2, 0.4, 0.6, 0.8], [
        [0.5, 0, 0],
        [0, 0, 0],
        [-0.55, 0, 0],
        [0, 0, 0],
        [0.5, 0, 0],
      ]),
    ]),
    clip("run", 0.45, [
      positionTrack("Hips", [0, 0.11, 0.22, 0.34, 0.45], [
        [0, HIPS_Y, 0],
        [0, HIPS_Y + 0.07, 0],
        [0, HIPS_Y, 0],
        [0, HIPS_Y + 0.07, 0],
        [0, HIPS_Y, 0],
      ]),
      eulerTrack("Hips", [0, 0.11, 0.22, 0.34, 0.45], [
        [0.08, 0, 0.08],
        [0.08, 0, 0],
        [0.08, 0, -0.08],
        [0.08, 0, 0],
        [0.08, 0, 0.08],
      ]),
      eulerTrack("LeftUpperLeg", [0, 0.11, 0.22, 0.34, 0.45], [
        [0.9, 0, 0],
        [0.15, 0, 0],
        [-0.75, 0, 0],
        [0.15, 0, 0],
        [0.9, 0, 0],
      ]),
      eulerTrack("RightUpperLeg", [0, 0.11, 0.22, 0.34, 0.45], [
        [-0.75, 0, 0],
        [0.15, 0, 0],
        [0.9, 0, 0],
        [0.15, 0, 0],
        [-0.75, 0, 0],
      ]),
      eulerTrack("LeftLowerLeg", [0, 0.11, 0.22, 0.34, 0.45], [
        [0.2, 0, 0],
        [1.05, 0, 0],
        [0.2, 0, 0],
        [0.25, 0, 0],
        [0.2, 0, 0],
      ]),
      eulerTrack("RightLowerLeg", [0, 0.11, 0.22, 0.34, 0.45], [
        [0.2, 0, 0],
        [0.25, 0, 0],
        [0.2, 0, 0],
        [1.05, 0, 0],
        [0.2, 0, 0],
      ]),
      eulerTrack("LeftUpperArm", [0, 0.11, 0.22, 0.34, 0.45], [
        [-0.9, 0, 0],
        [0, 0, 0],
        [0.8, 0, 0],
        [0, 0, 0],
        [-0.9, 0, 0],
      ]),
      eulerTrack("RightUpperArm", [0, 0.11, 0.22, 0.34, 0.45], [
        [0.8, 0, 0],
        [0, 0, 0],
        [-0.9, 0, 0],
        [0, 0, 0],
        [0.8, 0, 0],
      ]),
    ]),
  ];
}

function clip(name: string, duration: number, overrides: THREE.KeyframeTrack[]) {
  const tracks = new Map<string, THREE.KeyframeTrack>();
  for (const track of restTracks(duration)) tracks.set(track.name, track);
  for (const track of overrides) tracks.set(track.name, track);
  return new THREE.AnimationClip(name, duration, [...tracks.values()]);
}

function restTracks(duration: number) {
  const times = [0, duration];
  const bones = [
    "Hips",
    "Chest",
    "Head",
    "LeftUpperArm",
    "LeftLowerArm",
    "RightUpperArm",
    "RightLowerArm",
    "LeftUpperLeg",
    "LeftLowerLeg",
    "RightUpperLeg",
    "RightLowerLeg",
  ];
  const tracks: THREE.KeyframeTrack[] = [
    positionTrack("Hips", times, [
      [0, HIPS_Y, 0],
      [0, HIPS_Y, 0],
    ]),
  ];
  for (const name of bones) {
    tracks.push(
      eulerTrack(name, times, [
        [0, 0, 0],
        [0, 0, 0],
      ]),
    );
  }
  return tracks;
}

function eulerTrack(name: string, times: number[], rotations: Array<[number, number, number]>) {
  const values: number[] = [];
  for (const [x, y, z] of rotations) {
    const quaternion = new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z));
    values.push(quaternion.x, quaternion.y, quaternion.z, quaternion.w);
  }
  return new THREE.QuaternionKeyframeTrack(`${name}.quaternion`, times, values);
}

function positionTrack(name: string, times: number[], positions: Array<[number, number, number]>) {
  return new THREE.VectorKeyframeTrack(`${name}.position`, times, positions.flat());
}
