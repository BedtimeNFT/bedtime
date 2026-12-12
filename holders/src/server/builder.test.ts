import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";

import * as THREE from "three";

import { assembleCharacter, selectPoseClips } from "@/lib/assemble";
import { cacheObjectKey, isGlb, parseManifest, resolvePieces } from "@/lib/manifest";
import { buildSamplePieces } from "@/lib/sample-character";
import { buildAssetPlan } from "@/server/builder-assets";
import { readSpacesConfig } from "@/server/spaces";

const tokenOne = {
  Background: "Cold Blue",
  Skin: "Obsidian",
  Eyes: "Snake Eyes",
  Mouth: "Bored Mouth",
  Head: "Fire",
  Clothes: "Talon Armor",
  Shield: "Kyanite",
  Staff: "Silver Scythe",
};

function exampleManifest() {
  const raw = JSON.parse(readFileSync(path.join(process.cwd(), "assets/manifest.example.json"), "utf8"));
  const manifest = parseManifest(raw);
  assert.ok(manifest);
  return manifest;
}

test("the example manifest maps a Creation onto piece keys", () => {
  const manifest = exampleManifest();
  const resolved = resolvePieces(tokenOne, manifest);
  assert.equal(resolved.faction, "kingdom");
  assert.equal(resolved.background, "#8ec8ea");
  assert.deepEqual(
    resolved.pieces.map((piece) => [piece.category, piece.trait, piece.key]),
    [
      ["body", "Obsidian", "pieces/body/kingdom/obsidian.glb"],
      ["clothes", "Talon Armor", "pieces/clothes/talon-armor.glb"],
      ["helmet", "Fire", "pieces/helmet/fire.glb"],
      ["staff", "Silver Scythe", "pieces/staff/silver-scythe.glb"],
      ["shield", "Kyanite", "pieces/shield/kyanite.glb"],
      ["eyes", "Snake Eyes", "pieces/eyes/snake-eyes.glb"],
      ["mouth", "Bored Mouth", "pieces/mouth/bored-mouth.glb"],
    ],
  );
  assert.equal(resolved.missing.length, 0);
  assert.equal(resolved.skeletonKey, "rigs/ultra-kingdoms.glb");
  assert.deepEqual(resolved.animationKeys, [{ pose: "idle", key: "anims/kingdom/idle.glb" }]);
});

test("a faction trait picks the faction body, and a missing trait is reported", () => {
  const manifest = exampleManifest();
  const factioned = resolvePieces({ ...tokenOne, Faction: "Frostlanders" }, manifest);
  assert.equal(factioned.pieces.find((piece) => piece.category === "body")?.key, "pieces/body/frostlanders/obsidian.glb");
  assert.deepEqual(factioned.animationKeys, [{ pose: "idle", key: "anims/frostlanders/idle.glb" }]);

  const missing = resolvePieces({ ...tokenOne, Skin: "Pearl" }, manifest);
  assert.equal(missing.missing.some((piece) => piece.category === "body" && piece.trait === "Pearl"), true);
  assert.equal(missing.pieces.some((piece) => piece.category === "body"), false);
});

test("empty traits are skipped and Helmet wins over Head", () => {
  const manifest = exampleManifest();
  const resolved = resolvePieces(
    { ...tokenOne, Mouth: "None", Helmet: "Crown", Head: "Fire" },
    manifest,
  );
  assert.equal(resolved.pieces.some((piece) => piece.category === "mouth"), false);
  assert.equal(resolved.missing.some((piece) => piece.category === "mouth"), false);
  assert.equal(resolved.missing.some((piece) => piece.category === "helmet" && piece.trait === "Crown"), true);
});

test("unsafe manifest keys are dropped", () => {
  const manifest = parseManifest({
    version: 1,
    pieces: {
      body: {
        Obsidian: "../secret.glb",
        Pearl: "pieces/body/pearl.glb",
      },
    },
  });
  assert.ok(manifest);
  assert.equal(manifest.pieces.body.Obsidian, undefined);
  assert.equal(manifest.pieces.body.Pearl, "pieces/body/pearl.glb");
  assert.equal(parseManifest({ version: 2, pieces: { body: {} } }), null);
});

test("cached characters are keyed by collection and token id", () => {
  assert.equal(
    cacheObjectKey("1"),
    "cache/0x013bb688d14a14185e218208ba07bb501e367edb/1.glb",
  );
  assert.throws(() => cacheObjectKey("../1"), /Invalid token id/);
  assert.equal(isGlb(Uint8Array.of(0x67, 0x6c, 0x54, 0x46, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0)), true);
  assert.equal(isGlb(Uint8Array.of(1, 2, 3, 4)), false);
});

test("asset plans stay on the sample preview until Spaces and a manifest exist", async () => {
  const sample = await buildAssetPlan({
    traits: tokenOne,
    configPresent: false,
    manifest: null,
    cacheKey: null,
    cacheExists: false,
    presign: async () => {
      throw new Error("should not presign");
    },
  });
  assert.equal(sample.mode, "sample");

  const keys: string[] = [];
  const cached = await buildAssetPlan({
    traits: tokenOne,
    configPresent: true,
    manifest: exampleManifest(),
    cacheKey: cacheObjectKey("1"),
    cacheExists: true,
    presign: async (key) => {
      keys.push(key);
      return `https://example.com/${key}`;
    },
  });
  assert.equal(cached.mode, "cache");
  assert.deepEqual(keys, [cacheObjectKey("1")]);

  const pieces = await buildAssetPlan({
    traits: { Skin: "Pearl", Head: "Fire" },
    configPresent: true,
    manifest: exampleManifest(),
    cacheKey: cacheObjectKey("2"),
    cacheExists: false,
    presign: async (key) => `https://example.com/${key}`,
  });
  assert.equal(pieces.mode, "pieces");
  if (pieces.mode !== "pieces") return;
  assert.equal(pieces.pieces.some((piece) => piece.category === "body"), false);
  assert.equal(pieces.missing.some((piece) => piece.trait === "Pearl"), true);
  assert.equal(pieces.pieces.some((piece) => piece.key === "pieces/helmet/fire.glb"), true);
});

test("Spaces config is absent until the bucket env vars are set", () => {
  const previous = {
    key: process.env.SPACES_KEY,
    secret: process.env.SPACES_SECRET,
    bucket: process.env.SPACES_BUCKET,
  };
  delete process.env.SPACES_KEY;
  delete process.env.SPACES_SECRET;
  delete process.env.SPACES_BUCKET;
  assert.equal(readSpacesConfig(), null);
  process.env.SPACES_KEY = "key";
  process.env.SPACES_SECRET = "secret";
  process.env.SPACES_BUCKET = "bedtime-characters";
  delete process.env.SPACES_REGION;
  delete process.env.SPACES_ENDPOINT;
  const config = readSpacesConfig();
  assert.equal(config?.bucket, "bedtime-characters");
  assert.equal(config?.region, "nyc3");
  assert.equal(config?.endpoint, "https://nyc3.digitaloceanspaces.com");
  restore("SPACES_KEY", previous.key);
  restore("SPACES_SECRET", previous.secret);
  restore("SPACES_BUCKET", previous.bucket);
});

test("the sample character shares one skeleton and plays idle", () => {
  const pieces = buildSamplePieces(tokenOne);
  const assembled = assembleCharacter({ pieces });
  const hand = assembled.root.getObjectByName("RightHand");
  const head = assembled.root.getObjectByName("Head");
  const chest = assembled.root.getObjectByName("Chest");
  assert.ok(hand?.getObjectByName("Staff"));
  assert.ok(head?.getObjectByName("Helmet"));
  assert.ok(head?.getObjectByName("Eyes"));
  assert.ok(head?.getObjectByName("Mouth"));
  assert.ok(chest?.getObjectByName("Clothes"));
  assert.deepEqual(
    assembled.clips.map((clip) => clip.name),
    ["idle", "walk", "run"],
  );

  const hips = assembled.root.getObjectByName("Hips");
  assert.ok(hips);
  const before = hips.position.y;
  const mixer = new THREE.AnimationMixer(assembled.root);
  const idle = assembled.clips.find((clip) => clip.name === "idle");
  assert.ok(idle);
  mixer.clipAction(idle).play();
  mixer.update(1.2);
  assert.notEqual(hips.position.y, before);

  const bare = assembleCharacter({ pieces: buildSamplePieces({ Skin: "Pearl" }) });
  assert.equal(bare.root.getObjectByName("Staff"), undefined);
  const dark = skinHex(tokenOne);
  const light = skinHex({ Skin: "Pearl" });
  assert.notEqual(dark, light);
});

test("piece skins retarget onto the body skeleton and mixamo clips rename onto it", () => {
  const body = riggedPiece("body", "Obsidian");
  const clothes = riggedPiece("clothes", "Talon Armor");
  const assembled = assembleCharacter({ pieces: [body, clothes] });
  const skinned: THREE.SkinnedMesh[] = [];
  assembled.root.traverse((obj) => {
    if (obj instanceof THREE.SkinnedMesh) skinned.push(obj);
  });
  assert.equal(skinned.length, 2);
  assert.equal(skinned[1]?.skeleton.bones[0], skinned[0]?.skeleton.bones[0]);

  const root = new THREE.Group();
  const hips = new THREE.Bone();
  hips.name = "Hips";
  root.add(hips);
  const values = [0, 0, 0, 1, 0, 0, 0, 1];
  const selected = selectPoseClips(
    [
      new THREE.AnimationClip("Walk_Cycle", 1, [
        new THREE.QuaternionKeyframeTrack("mixamorig:Hips.quaternion", [0, 1], values),
      ]),
    ],
    root,
  );
  assert.equal(selected[0]?.name, "walk");
  assert.equal(selected[0]?.tracks[0]?.name, "Hips.quaternion");
});

function skinHex(traits: Record<string, string>) {
  const assembled = assembleCharacter({ pieces: buildSamplePieces(traits) });
  const head = assembled.root.getObjectByName("SkinHead");
  assert.ok(head instanceof THREE.Mesh);
  const material = head.material;
  assert.ok(material instanceof THREE.MeshStandardMaterial);
  return material.color.getHexString();
}

function riggedPiece(category: "body" | "clothes", trait: string) {
  const hips = new THREE.Bone();
  hips.name = "Hips";
  const head = new THREE.Bone();
  head.name = "Head";
  head.position.y = 1;
  hips.add(head);
  hips.updateMatrixWorld(true);
  const geometry = new THREE.BoxGeometry(0.2, 0.2, 0.2);
  const index = [];
  const weight = [];
  for (let vertex = 0; vertex < geometry.attributes.position.count; vertex += 1) {
    index.push(0, 0, 0, 0);
    weight.push(1, 0, 0, 0);
  }
  geometry.setAttribute("skinIndex", new THREE.Uint16BufferAttribute(index, 4));
  geometry.setAttribute("skinWeight", new THREE.Float32BufferAttribute(weight, 4));
  const skeleton = new THREE.Skeleton([hips, head]);
  skeleton.calculateInverses();
  const mesh = new THREE.SkinnedMesh(geometry, new THREE.MeshStandardMaterial());
  mesh.bind(skeleton, new THREE.Matrix4());
  const scene = new THREE.Group();
  scene.add(hips);
  scene.add(mesh);
  return {
    category,
    trait,
    scene,
    clips: [] as THREE.AnimationClip[],
  };
}

function restore(name: string, value: string | undefined) {
  if (value === undefined) delete process.env[name];
  else process.env[name] = value;
}
