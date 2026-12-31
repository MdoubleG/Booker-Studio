# Mixamo Rigging & Textured GLB Workflow

> **Environment Note:** Neither Blender nor Mixamo web upload is available inside this headless Linux VM, so original assets in `public/models/characters/` were **preserved untouched** and no fabricated rigs were committed.

## 1. Verified Source Asset Specs

| Asset | Vertices | Tris | Meshes | Materials / Textures | Skeleton | Root Transform |
| --- | --- | --- | --- | --- | --- | --- |
| `cm_punk_wwe_13_wii.glb` | 7,014 | 5,211 | 1 (`Object_0`) | 1 material, 1 embedded atlas | None (`0` skins) | `Sketchfab_model` has `-90° X` Z-up→Y-up matrix |
| `john_cena_svr_2010_-_ps2.glb` | 4,265 | 6,069 | 20 (`Object_0..19`) | 20 materials, 21 embedded images | None (`0` skins) | `Sketchfab_model` has `-90° X` Z-up→Y-up matrix |
| `john_cena_mixamo_rigged.fbx` | 127,266 | — | 17 SkinnedMeshes | 0 embedded texture refs | 52 `mixamorig*` bones | Untextured gray high-poly export |

## 2. CM Punk (`cm_punk_wwe_13_wii.glb`) — Recommended Steps

CM Punk is **very well-suited** for Mixamo auto-rigging (single mesh, clean UV atlas, single material).

1. **Preserve original:** Duplicate `cm_punk_wwe_13_wii.glb` to a working folder outside `public/models/characters/`.
2. **Import into Blender** (`File → Import → glTF 2.0`). Blender automatically applies the `Sketchfab_model` node matrix so CM Punk imports upright (Y-up→Z-up in Blender).
3. **Verify upright pose & scale:**
   - Facing **`-Y`** (Blender front view, Numpad `1`).
   - Select the mesh → `Object → Apply → All Transforms`.
   - Scale uniformly to **`1.88 m`** tall (6'2") and center so feet sit flush on **`Z = 0`**.
   - Confirm texture atlas displays correctly in Material Preview (`Viewport Shading: Material Preview`).
4. **Export for Mixamo:**
   - `File → Export → FBX (.fbx)`
   - Set **Path Mode: Copy** and enable **Embed Textures** (icon next to Path Mode).
   - Enable **Selected Objects → Mesh**, keep default **Forward: -Z, Up: Y**.
5. **Auto-rig on Mixamo (`mixamo.com`):**
   - Upload the exported `.fbx`, verify T-pose/A-pose faces forward, place markers (Chin, Wrists, Elbows, Knees, Groin).
   - Choose **No Fingers** or **Standard Skeleton (65 bones)** to match existing `mixamorig*` animation clips.
   - Download **T-Pose FBX (With Skin)**.
6. **Convert to runtime `.glb` in Blender:**
   - Import the rigged FBX, confirm textures remain attached, export as **`cm_punk_rigged.glb`** (`public/models/characters/cm_punk_rigged.glb`).
7. **Register in Booker:**
   - Add an entry for `raw_punk` in [`src/game/wrestlerModelRegistry.ts`](../../src/game/wrestlerModelRegistry.ts):
     ```ts
     raw_punk: {
       wrestlerId: 'raw_punk',
       modelUrl: '/models/characters/cm_punk_rigged.glb',
       format: 'glb',
       targetHeightMeters: 1.88,
       displayName: 'CM Punk',
     }
     ```
   - `Arena3DStage.tsx` will automatically load CM Punk in live matches and use the reusable `WrestlerAnimationController`.

## 3. Textured John Cena (`john_cena_svr_2010_-_ps2.glb`) — Recommended Steps

**Prefer direct Mixamo auto-rigging of the PS2 GLB over weight transfer.**
The existing `john_cena_mixamo_rigged.fbx` (127k verts, 17 meshes) does **not** share topology or mesh indices with `john_cena_svr_2010_-_ps2.glb` (4,265 verts, 20 meshes), so textures cannot be mapped 1:1 at runtime.

1. Open `john_cena_svr_2010_-_ps2.glb` in Blender (`File → Import → glTF 2.0`).
2. Select all 20 meshes → `Ctrl+J` (Join) so Mixamo rigs a single unified character cleanly while preserving all 20 material slots & UVs.
3. Verify upright pose facing front, `Object → Apply → All Transforms`, scale to **`1.85 m`** (6'1"), feet at `Z = 0`.
4. Export FBX with **Path Mode: Copy + Embed Textures**.
5. Upload to Mixamo, place joint markers, download rigged **T-Pose FBX (With Skin)**.
6. Re-import into Blender, verify textures, and export **`public/models/characters/john_cena_textured_rigged.glb`**.
7. Register in `src/game/wrestlerModelRegistry.ts` (keeping `john_cena_mixamo_rigged.fbx` intact as backup).

## 4. Animation-Only Clip Optimization (Recommended Future Step)

The 7 restored FBX files in `public/models/animations/` currently include embedded character meshes (~17 MB total). Once exported from Mixamo using **Format: FBX Binary · Skin: Without Skin**, runtime downloads drop from ~17 MB to under ~1.5 MB total while keeping all 52 `mixamorig*` animation tracks intact.
