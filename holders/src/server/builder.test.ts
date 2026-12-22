import assert from "node:assert/strict";
import test from "node:test";

import * as THREE from "three";

import { assembleCharacter, selectPoseClips } from "@/lib/assemble";
import { cacheObjectKey, isGlb } from "@/lib/manifest";
import { parseDetailsManifest, parseRootManifest, resolveBuild } from "@/lib/piece-manifest";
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

const token65 = {
  Background: "Cyan",
  Staff: "Pop Rocks Stick",
  Skin: "Yellow",
  Clothes: "Gum Armor",
  Eyes: "Swirl",
  Mouth: "Surprised Mouth",
  Helmet: "Jawbreaker Helmet",
  Shield: "White Chocolate",
};

function library() {
  const root = parseRootManifest({
    version: 1,
    defaultFaction: "Candymen",
    detailsKey: "nft-pieces-glb/manifest.json",
    factionByToken: { "1": "Demons", "65": "Candymen", "10": "Mystics" },
    animationKeysByFaction: {
      Candymen: { idle: "nft-pieces-glb/anims/Candymen.glb" },
      Demons: { idle: "nft-pieces-glb/anims/Demons.glb" },
      Mystics: { idle: "nft-pieces-glb/anims/Mystics.glb" },
    },
    backgrounds: { Cyan: "#79d9f6", "Cold Blue": "#8ec8ea" },
    pieces: {
      body: {
        "Demons/Obsidian": "nft-pieces-glb/Demons/Body/obsidian.glb",
        "Candymen/Yellow": "nft-pieces-glb/Candymen/Body/yellow.glb",
        "Mystics/Blue Glow": "nft-pieces-glb/Mystics/Body/blue-glow.glb",
      },
      clothes: {
        "Demons/Talon Armor": "nft-pieces-glb/Demons/Clothes/talon-armor.glb",
        "Candymen/Gum Armor": "nft-pieces-glb/Candymen/Clothes/gum-armor.glb",
        "Mystics/Potions": "nft-pieces-glb/Mystics/Clothes/potions.glb",
      },
      helmet: {
        "Demons/Fire": "nft-pieces-glb/Demons/Head/fire.glb",
        "Candymen/Jawbreaker Helmet": "nft-pieces-glb/Candymen/Helmet/jawbreaker-helmet.glb",
        "Mystics/Dragon": "nft-pieces-glb/Mystics/Head/dragon.glb",
      },
      hair: {
        "Demons/Obsidian": "nft-pieces-glb/Demons/Hair/demon-shards-obsidian.glb",
        "Candymen/Yellow": "nft-pieces-glb/Candymen/Hair/candy-afro-yellow.glb",
      },
      eyes: {
        "Demons/Snake Eyes": "nft-pieces-glb/Demons/Eyes/snake-eyes.glb",
        "Candymen/Swirl": "nft-pieces-glb/Candymen/Eyes/swirl.glb",
      },
      mouth: {
        "Demons/Bored Mouth": "nft-pieces-glb/Demons/Mouth/bored-mouth.glb",
        "Candymen/Surprised Mouth": "nft-pieces-glb/Candymen/Mouth/surprised-mouth.glb",
      },
      shield: {
        "Demons/Kyanite": "nft-pieces-glb/Demons/Shield/kyanite.glb",
        "Candymen/White Chocolate": "nft-pieces-glb/Candymen/Shield/white-chocolate.glb",
      },
      staff: {
        "Demons/Silver Scythe": "nft-pieces-glb/Demons/Staff/silver-scythe.glb",
        "Candymen/Pop Rocks Stick": "nft-pieces-glb/Candymen/Staff/pop-rocks-stick.glb",
      },
    },
  });
  const details = parseDetailsManifest({
    factions: {
      Candymen: {
        categories: {
          Clothes: {
            "Gum Armor": {
              key: "nft-pieces-glb/Candymen/Clothes/gum-armor.glb",
              hide_body_parts: ["Feet"],
              mask_mode: "shrink",
              vertex_offsets: { Legs: { "2": [1, 0, 0] } },
            },
          },
          Hair: {
            "Candy Afro / Yellow": {
              key: "nft-pieces-glb/Candymen/Hair/candy-afro-yellow.glb",
              morphs: { SK_Candymen_Hair_Candy_Afro: ["Helmet_Jawbreaker"] },
            },
          },
        },
      },
    },
    tokenOverrides: {
      "65": {
        clothes: {
          key: "nft-pieces-glb/Candymen/Clothes/gum-armor--tok65.glb",
          hide_body_parts: ["Feet"],
          mask_mode: "shrink",
          vertex_offsets: { Legs: { "2": [-0.02, 0, 0] } },
        },
        helmet: { key: "nft-pieces-glb/Candymen/Helmet/jawbreaker-helmet--tok65.glb" },
        hair: {
          key: "nft-pieces-glb/Candymen/Hair/candy-afro--tok65.glb",
          morphs: { SK_Candymen_Hair_Candy_Afro: ["Helmet_Jawbreaker"] },
        },
      },
      "10": {
        clothes: {
          key: "nft-pieces-glb/Mystics/Clothes/potions--tok10.glb",
          hide_body_parts: ["Arms", "Feet", "Legs"],
          mask_mode: "shrink",
        },
      },
    },
  });
  assert.ok(root);
  assert.ok(details);
  return { root, details };
}

test("the root manifest maps a Creation onto piece keys", () => {
  const { root, details } = library();
  const resolved = resolveBuild("1", tokenOne, root, details);
  assert.equal(resolved.faction, "Demons");
  assert.equal(resolved.background, "#8ec8ea");
  assert.deepEqual(
    resolved.pieces.map((piece) => [piece.category, piece.key]),
    [
      ["body", "nft-pieces-glb/Demons/Body/obsidian.glb"],
      ["clothes", "nft-pieces-glb/Demons/Clothes/talon-armor.glb"],
      ["helmet", "nft-pieces-glb/Demons/Head/fire.glb"],
      ["hair", "nft-pieces-glb/Demons/Hair/demon-shards-obsidian.glb"],
      ["eyes", "nft-pieces-glb/Demons/Eyes/snake-eyes.glb"],
      ["mouth", "nft-pieces-glb/Demons/Mouth/bored-mouth.glb"],
      ["staff", "nft-pieces-glb/Demons/Staff/silver-scythe.glb"],
      ["shield", "nft-pieces-glb/Demons/Shield/kyanite.glb"],
    ],
  );
  assert.equal(resolved.idleKey, "nft-pieces-glb/anims/Demons.glb");
});

test("token overrides replace the shared clothes, helmet, and hair", () => {
  const { root, details } = library();
  const resolved = resolveBuild("65", token65, root, details);
  assert.equal(resolved.faction, "Candymen");
  assert.equal(
    resolved.pieces.find((piece) => piece.category === "clothes")?.key,
    "nft-pieces-glb/Candymen/Clothes/gum-armor--tok65.glb",
  );
  assert.equal(
    resolved.pieces.find((piece) => piece.category === "helmet")?.key,
    "nft-pieces-glb/Candymen/Helmet/jawbreaker-helmet--tok65.glb",
  );
  const hair = resolved.pieces.find((piece) => piece.category === "hair");
  assert.equal(hair?.key, "nft-pieces-glb/Candymen/Hair/candy-afro--tok65.glb");
  assert.equal(hair?.fit.morph, "Helmet_Jawbreaker");
  assert.deepEqual(hair && resolved.pieces.find((piece) => piece.category === "clothes")?.fit.hideBodyParts, ["Feet"]);

  const mystic = resolveBuild(
    "10",
    {
      Background: "Purple",
      Staff: "Lightning Rune Staff",
      Skin: "Blue Glow",
      Clothes: "Potions",
      Eyes: "Surprised",
      Mouth: "Base Mouth",
      Head: "Dragon",
      Shield: "No Shield",
    },
    root,
    details,
  );
  assert.equal(mystic.pieces.find((piece) => piece.category === "clothes")?.key, "nft-pieces-glb/Mystics/Clothes/potions--tok10.glb");
  assert.equal(mystic.pieces.some((piece) => piece.category === "hair"), false);
  assert.equal(mystic.pieces.some((piece) => piece.category === "shield"), false);
});

test("a missing trait is reported and empty traits are skipped", () => {
  const { root, details } = library();
  const missing = resolveBuild("1", { ...tokenOne, Skin: "Pearl" }, root, details);
  assert.equal(missing.missing.some((piece) => piece.category === "body" && piece.trait === "Pearl"), true);
  assert.equal(missing.pieces.some((piece) => piece.category === "body"), false);

  const resolved = resolveBuild("1", { ...tokenOne, Mouth: "None", Helmet: "Crown", Head: "Fire" }, root, details);
  assert.equal(resolved.pieces.some((piece) => piece.category === "mouth"), false);
  assert.equal(resolved.missing.some((piece) => piece.category === "helmet" && piece.trait === "Crown"), true);
});

test("unsafe manifest keys are dropped", () => {
  const manifest = parseRootManifest({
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
  assert.equal(parseRootManifest({ version: 2, pieces: { body: { Pearl: "pieces/body/pearl.glb" } } }), null);
});

test("cached characters are keyed by collection and token id", () => {
  assert.equal(
    cacheObjectKey("1"),
    "cache/v2/0x013bb688d14a14185e218208ba07bb501e367edb/1.glb",
  );
  assert.throws(() => cacheObjectKey("../1"), /Invalid token id/);
  assert.equal(isGlb(Uint8Array.of(0x67, 0x6c, 0x54, 0x46, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0)), true);
  assert.equal(isGlb(Uint8Array.of(1, 2, 3, 4)), false);
});

test("asset plans stay on the sample preview until Spaces and a manifest exist", async () => {
  const sample = await buildAssetPlan({
    tokenId: "1",
    traits: tokenOne,
    configPresent: false,
    library: null,
    cacheKey: null,
    cacheExists: false,
    presign: async () => {
      throw new Error("should not presign");
    },
  });
  assert.equal(sample.mode, "sample");

  const keys: string[] = [];
  const cached = await buildAssetPlan({
    tokenId: "1",
    traits: tokenOne,
    configPresent: true,
    library: library(),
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
    tokenId: "1",
    traits: { Skin: "Pearl", Head: "Fire" },
    configPresent: true,
    library: library(),
    cacheKey: cacheObjectKey("2"),
    cacheExists: false,
    presign: async (key) => `https://example.com/${key}`,
  });
  assert.equal(pieces.mode, "pieces");
  if (pieces.mode !== "pieces") return;
  assert.equal(pieces.pieces.some((piece) => piece.category === "body"), false);
  assert.equal(pieces.missing.some((piece) => piece.trait === "Pearl"), true);
  assert.equal(pieces.pieces.some((piece) => piece.key === "nft-pieces-glb/Demons/Head/fire.glb"), true);
});

test("Spaces config is absent until the bucket env vars are set", () => {
  const previous = {
    key: process.env.DO_SPACES_ACCESS_KEY,
    secret: process.env.DO_SPACES_SECRET_KEY,
    bucket: process.env.DO_SPACES_BUCKET,
  };
  delete process.env.DO_SPACES_ACCESS_KEY;
  delete process.env.DO_SPACES_SECRET_KEY;
  delete process.env.DO_SPACES_BUCKET;
  assert.equal(readSpacesConfig(), null);
  process.env.DO_SPACES_ACCESS_KEY = "key";
  process.env.DO_SPACES_SECRET_KEY = "secret";
  process.env.DO_SPACES_BUCKET = "bedtime-characters";
  delete process.env.DO_SPACES_REGION;
  delete process.env.DO_SPACES_ENDPOINT;
  const config = readSpacesConfig();
  assert.equal(config?.bucket, "bedtime-characters");
  assert.equal(config?.region, "nyc3");
  assert.equal(config?.endpoint, "https://nyc3.digitaloceanspaces.com");
  restore("DO_SPACES_ACCESS_KEY", previous.key);
  restore("DO_SPACES_SECRET_KEY", previous.secret);
  restore("DO_SPACES_BUCKET", previous.bucket);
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
