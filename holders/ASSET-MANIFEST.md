# Ultra Kingdoms character pieces

The builder on `/builder` assembles one character in the browser from the verified NFT. Traits cannot be swapped. Each piece is a GLB that shares one rig. Files live in a **private** DigitalOcean Space (S3-compatible, region `nyc3`). The browser never sees the Space keys. A verified holder session gets short-lived download links, and the first complete build is saved back to the bucket so the next visit loads one file.

Until `DO_SPACES_ACCESS_KEY`, `DO_SPACES_SECRET_KEY`, and `DO_SPACES_BUCKET` are set, the page shows a built-in preview made of simple meshes on that same skeleton. The preview still plays idle, walk, and run, and the PNG and GLB buttons still work.

## Environment variables

Set these on Vercel for the `bedtime-holders` project, and in `holders/.env.local` for a local run. Redeploy after saving them.

| Name | Example | Required |
| --- | --- | --- |
| `DO_SPACES_ACCESS_KEY` | Spaces access key | Yes, for real models |
| `DO_SPACES_SECRET_KEY` | Spaces secret | Yes, for real models |
| `DO_SPACES_BUCKET` | `bedtime-nft-characters` | Yes, for real models |
| `DO_SPACES_REGION` | `nyc3` | Defaults to `nyc3` |
| `DO_SPACES_ENDPOINT` | `https://nyc3.digitaloceanspaces.com` | Defaults to the region host |
| `SPACES_MANIFEST_KEY` | `manifest.json` | Optional. Object key of the root manifest. |

If signature errors mention the region, some Spaces keys expect `DO_SPACES_REGION=us-east-1` while `DO_SPACES_ENDPOINT` stays on `nyc3`.

The bucket stays private. Add a CORS rule so the browser can read the GLBs. Allowed methods: `GET` and `HEAD`. Allowed origins:

- `https://app.bedtimecreations.com`
- `http://127.0.0.1:3847`
- `http://localhost:3847`
- any Vercel preview origin you want to try, such as `https://*.vercel.app` if the panel allows a pattern, otherwise each preview host

Allowed header: `*`.

## Manifest

Upload one JSON file at `manifest.json` (or whatever `SPACES_MANIFEST_KEY` names). A copy-paste template is `assets/manifest.example.json`.

```json
{
  "version": 1,
  "defaultFaction": "kingdom",
  "skeletonKey": "rigs/ultra-kingdoms.glb",
  "idleKeys": {
    "kingdom": "anims/kingdom/idle.glb",
    "Frostlanders": "anims/frostlanders/idle.glb"
  },
  "pieces": {
    "body": {
      "kingdom/Obsidian": "pieces/body/kingdom/obsidian.glb"
    },
    "clothes": { "Talon Armor": "pieces/clothes/talon-armor.glb" },
    "helmet": { "Fire": "pieces/helmet/fire.glb" },
    "staff": { "Silver Scythe": "pieces/staff/silver-scythe.glb" },
    "shield": { "Kyanite": "pieces/shield/kyanite.glb" },
    "eyes": { "Snake Eyes": "pieces/eyes/snake-eyes.glb" },
    "mouth": { "Bored Mouth": "pieces/mouth/bored-mouth.glb" }
  },
  "backgrounds": { "Cold Blue": "#8ec8ea" }
}
```

`version` must be `1`. `pieces` is the trait map. Each category is an object whose keys are trait names and whose values are object keys inside the bucket (not URLs).

| Category | NFT trait it reads | What the GLB is |
| --- | --- | --- |
| `body` | Skin | Skinned body for that faction and skin |
| `clothes` | Clothes | Skinned clothes, or a mesh with `extras.attachBone` of `Chest` |
| `helmet` | Helmet, otherwise Head | Helmet. Bedtime metadata calls this trait Head |
| `staff` | Staff | Prop. Default bone `RightHand` |
| `shield` | Shield | Prop. Default bone `LeftHand` |
| `eyes` | Eyes | Decal or mesh. Default bone `Head` |
| `mouth` | Mouth | Decal or mesh. Default bone `Head` |

Body lookup order:

1. `"<faction>/<skin>"`, for example `"Frostlanders/Obsidian"`
2. the skin name alone, `"Obsidian"`, if every faction shares that body

Faction comes from a trait named `Faction`, `Kingdom`, or `Ultra Kingdom`. If the NFT has none, `defaultFaction` is used (`kingdom` when omitted). Do not put `/` in a faction name.

Values `None`, `Empty`, and `N/A` mean that slot is intentionally empty. It is not listed as missing.

`skeletonKey` and `idleKeys` are optional. Leave a faction out of `idleKeys` until that idle file is uploaded. A missing file is skipped, the rest of the character still shows, and the holder sees a short note. A partial character is not saved to the cache.

`idleKeys` maps a faction name to that faction's idle GLB. Walk and Run are not separate files: every body GLB includes clips named Walk and Run. The picker is Idle, Walk, and Run.

`backgrounds` maps the Background trait to a `#RGB` or `#RRGGBB` color behind the viewer. The downloaded PNG is transparent either way.

Keys must be relative (`pieces/helmet/fire.glb`). `..`, leading slashes, and full URLs are ignored.

## What each GLB must contain

Every skinned piece uses the **same rest pose** and these bone names:

`Hips`, `Spine`, `Chest`, `Head`, `LeftUpperArm`, `LeftLowerArm`, `LeftHand`, `RightUpperArm`, `RightLowerArm`, `RightHand`, `LeftUpperLeg`, `LeftLowerLeg`, `LeftFoot`, `RightUpperLeg`, `RightLowerLeg`, `RightFoot`.

- Standard binary glTF (`.glb`). No Draco, Meshopt, or KTX2.
- The body GLB should include the skeleton. `skeletonKey`, when set, is a rig-only file: its meshes are hidden and the body is bound onto it.
- Clothes, eyes, mouth, helmet, staff, and shield are either skinned to those bone names, or plain meshes. Plain meshes can set glTF node `extras.attachBone` to a bone name. If they do not, the category defaults above are used.
- The body GLB includes clips named `Walk` and `Run`. Idle is a separate file per faction, listed in `idleKeys`, with a clip named `Idle`. Names are case-insensitive, and extra words are fine (`Walk_Cycle`). Tracks may use the bone names above or a Mixamo prefix (`mixamorig:Hips`); the loader strips that prefix when the leaf name matches.

## Routes

Both routes call the same pass check as `/api/session`, including a fresh `ownerOf` read. A sold Creation gets no links.

`GET /api/builder/assets?token=THE_PASS`

Returns one of:

- `mode: "sample"` when Spaces or the manifest is not ready. `reason` is the sentence shown on the page.
- `mode: "cache"` with one `url` when `cache/v2/<contract>/<tokenId>.glb` already exists.
- `mode: "pieces"` with a `url` per piece, plus `missing` for traits that are not in the manifest.

Links expire after 10 minutes (`expiresIn` is seconds).

`POST /api/builder/cache`

Header `x-bedtime-pass: THE_PASS`. Body is the assembled GLB (`model/gltf-binary`). The server writes it to:

```text
cache/v2/0x013bb688d14a14185e218208ba07bb501e367edb/<tokenId>.glb
```

The path is chosen on the server from the pass. The browser cannot pick a different key. The upload runs only after every piece for that Creation loaded. Vercel rejects function bodies over 4.5 MB, so the saved file must be 4 MB or smaller. Larger characters still display; they are assembled from the pieces on each visit, and the page says they were not saved.

Delete that cached object when you replace piece files for a token you want rebuilt.
