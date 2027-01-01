# Booker 3D Gameplay Revolution — Research Report & Central Asset Register

**Last Updated:** 2027-01-01  
**Branch:** `develop`  
**Target Engine:** Three.js (`three` + WebGL2) running in Desktop Browsers & Mobile Safari (iPhone / Vercel)

---

## 1. Executive Summary & Recommended Pipeline

Booker currently has ~90 seeded wrestlers across WWE RAW, WWE SmackDown, AEW, and Free Agency (including 5 brand-new original rigged 3D custom archetypes). Rather than hand-sculpting 90 bespoke high-poly models from scratch, Booker uses a two-tier production architecture:

1. **Production Rigged 3D Character & Animation Runtime (Implemented on `develop`):**
   - **Data-driven Rigged Model Pipeline (`wrestlerModelRegistry.ts` + `riggedModelActor.ts` + `WrestlerAnimationController`):** Automatically loads external rigged `.glb`/`.fbx` characters (currently **11 registered playable wrestlers**: 5 original CC0 custom archetypes + 5 private WWE prototypes + John Cena FBX) and drives them with **35 unique skeletal animations** (28 retargeted CC0 Quaternius clips in a single 1.77 MB shared GLB + 7 Mixamo FBX clips), 7 synchronized paired wrestling sequences, archetype movement tempo scaling (`0.84x` Giant to `1.14x` High-Flyer), exhaustion states, and smooth position/yaw/crossfade blending.
   - **8-Archetype Parametric Skinned Humanoid Fallback (`wrestlerArchetypes.ts` + `skinnedHumanoid.ts` + `wrestlerRig.ts`):** Drives all remaining unregistered roster wrestlers with 8 visually distinct body archetypes (*Heavyweight Powerhouse, Technical Wrestler, High-Flyer, Cruiserweight, Brawler, Giant, Athletic All-Rounder, Tag-Team Specialist*), parsed real height/weight proportions, sculpted muscularity/bulk, and modular 3D accessories.
2. **Offline Character Production Pipeline (Verified & Operational):**
   - **Primary Free/CC0 Pipeline:** Headless **Blender 4.2.6 LTS + MPFB2 v2.0.18** + **MakeHuman CC0 1.0** asset packs (`makehuman_system_assets_cc0`, `skins02_cc0`, `hair01_cc0`, `bodyparts05_cc0`, `shoes01_cc0`, `gloves01_cc0`, `pants01_cc0`, `masks01_cc0`) + original PIL PBR textures, followed by **Blender 4.0.2** T-pose alignment, detail-preserving decimation (26k–35k tris, 4-bone weight cap), and `.glb` export (2.59–3.55 MB each with embedded PBR textures and native 52-bone `mixamorig*` skeleton).
   - **Secondary Stylized CC0 Option:** **Quaternius Universal Base Characters** (CC0, male/female base meshes with muscular shapekeys & 20 hairstyles).
   - **Avoid:** **Ready Player Me** — permanently **discontinued on January 31, 2026** following Netflix's December 2025 acquisition.
3. **Animation Expansion Pipeline (Verified & Operational):**
   - **Primary Free CC0 Pack (Integrated):** **Quaternius Universal Animation Library 1 & 2 Standard** (verified **CC0 1.0 Universal** releases) — **28 clips** retargeted in headless Blender onto Booker's 52-bone Mixamo skeleton and packed into a single 1.77 MB GLB (`public/models/animations/cc0/cc0_wrestling_pack.glb`). *Note: Quaternius shifted newer website downloads to QAL v1.0 in late 2026; Booker specifically uses verified CC0 1.0 Standard releases.*
   - **Retained Free Mixamo Core (Integrated):** **Adobe Mixamo** (7 existing FBX clips; royalty-free inside finished games; no official headless download API — requires interactive Adobe login).
   - **Evaluated Free Alternative:** **CMU Graphics Lab Motion Capture Database** (BVH conversion via `una-dinosauria/cmu-mocap`, free incl. commercial with optional NSF EIA-0196217 acknowledgment; Quaternius CC0 provided cleaner game-ready 30 FPS cycles without foot-skate cleanup).
   - **Optional Paid Upgrade (Requires User Approval):** **ActorCore (Reallusion)** ($29/mo for 20 perpetual motions or $149 *Hand to Hand Combat* pack under **Standard License**) or **Unity Asset Store / MoCap Central** (*Wrestling Finisher Animset*, *Fighting Animset Pro* — requires retargeting to Mixamo skeleton in Blender).

---

## 2. 3D Character Model Source Evaluation

| Source | Best Use for Booker | Format & Rig Compatibility | Polygon Range | Cost | Verified License & Commercial Terms | Integration Readiness |
| --- | --- | --- | --- | --- | --- | --- |
| **MPFB2 (MakeHuman for Blender 2)** | Generating individual rigged wrestlers across all archetypes (used for all 10 new characters) | Exports `.glb` / `.fbx` with **native 52-bone Mixamo skeleton** | 26k–35k tris (detail-preserved face/hair/gear + real 3D boots/pants/gloves) | **Free** | **CC0 1.0** (generated meshes/textures); no attribution required, full commercial rights for original designs | **Operational & Integrated** (10 GLBs live) |
| **Quaternius — Universal Base Characters** | Stylized low-poly male & female roster with muscular shapekeys & 20 hairstyles | `.glTF` / `.FBX` humanoid rig (retargets cleanly to Mixamo or Quaternius 120+ UAL) | 3k–8k tris (excellent iPhone performance) | **Free** (Source pack optional) | **CC0 1.0** (check pack LICENSE file); free for personal & commercial use | Ready after offline GLB/skeleton check |
| **Mixamo Stock Characters** | Rapid prototyping of rigged humanoid fighters | `.fbx` (native 65-bone `mixamorig*` skeleton, convert to `.glb` in Blender) | 10k–30k tris | **Free** (Adobe ID) | Royalty-free for commercial games inside finished product; **no standalone asset redistribution**; **no AI/ML training** | Ready via interactive browser download |
| **Grab3D / Mint CC0 Fighters** (e.g., *Boxer*, *Masked Luchador*, *Wrestler*) | Ready-made CC0 trunks/luchador prototypes | `.glb` / `.fbx` (verify rig & decimate high-poly variants: Grab3D Boxer is 209k–419k tris, needs decimation to ~12k) | 2k–419k tris (varies wildly) | **Free** | **CC0 1.0 Universal** (public domain, commercial use allowed, no attribution) | Needs decimation & Mixamo auto-rig check |
| **Sketchfab (Filtered: CC-BY / CC0)** (e.g., *Wrestler [Lowpoly Mixamo Rigged]* by Idmenthal, *Boxer CRV* by ScurvyWoof) | Individual low-poly Mixamo-rigged wrestlers | `.glb` / `.gltf` direct download | 3k–20k tris | **Free** (CC-BY/CC0) or Paid | **Verify per-model**: CC-BY requires visible credit in-game/docs; **reject** `CC-BY-NC`, `Editorial`, or ripped WWE game models | Per-model license audit required |
| **CGTrader / TurboSquid** (e.g., *Wrestler Male Rigged*, *Wrestler Grappling-Rigged*, *Mexican Luchador*) | Realistic pre-rigged commercial wrestlers | `.fbx` / `.obj` / `.blend` (retarget to Mixamo) | 15k–60k tris | **$21–$40 / model** (Paid) | **Royalty-Free Commercial License** (typically No-AI clause; no raw asset resale) | **Requires explicit user approval** before purchase |
| **Ready Player Me** | ~~Web avatar creator~~ | ~~GLB~~ | ~~10k–15k tris~~ | **N/A** | **DISCONTINUED Jan 31, 2026** (acquired by Netflix Dec 2025; public APIs & creator shut down) | **Do not use** |
| **Fab (Epic Games) / Unity Asset Store** | High-detail character packs & wrestling animsets | `.fbx` / Unity / Unreal packages | 15k–50k tris | Free–$150+ | **Fab Standard** (Personal <$100k gross rev / Pro >$100k) or **Unity Single Entity**; verify non-engine export terms before purchasing | **Requires explicit user approval** & license verification |

---

## 3. Animation Library Source Evaluation

| Source | Wrestling / Combat Coverage | Skeleton Compatibility | Cost | Verified License | Integration Status |
| --- | --- | --- | --- | --- | --- |
| **Quaternius — Universal Animation Library 1 & 2 (Standard CC0)** | 28 curated clips integrated: walk/jog/sprint, jab/cross/lariat hook/shoulder tackle, collar lockup/scoop lift/slam carry/whip throw, guard block/chest & head hits/stagger/knockdown/mat roll/get-up recovery, grapple crouch/rope crawl/pin & submission, turnbuckle climb/aerial leap, mic talk/taunts/victory chant | Retargeted cleanly onto Booker's 52-bone `mixamorig*` skeleton via exact quaternion delta transfer | **Free** | **CC0 1.0 Universal** (verified via archived UAL1 CC0 release & OpenGameArt `universal_animation_library_2standard.zip` `License.txt`; note newer late-2026 QAL v1.0 website downloads) | **Integrated** (`public/models/animations/cc0/cc0_wrestling_pack.glb`, 1.77 MB) |
| **Adobe Mixamo** | 7 core combat clips retained: `FightingIdle`, `ShadowBoxing`, `Boxing`, `BigFrontKick`, `RoundHouseKick`, `KnockOut_Loser`, `KnockOut_Winner` | **Native 100% match** (`mixamorig*` skeleton) | **Free** (Adobe ID) | Royalty-free in commercial games (no standalone resale, no AI training) | **Integrated** (7 FBX clips; no headless API for automated bulk downloads) |
| **CMU Graphics Lab Mocap Database** (`una-dinosauria/cmu-mocap` / cgspeed BVH) | 2,500+ raw mocap clips including sports/boxing/falls | Raw BVH (requires retargeting & foot-skate cleanup) | **Free** | Free for research & commercial use (optional NSF EIA-0196217 acknowledgment) | Verified backup source (Quaternius CC0 was cleaner for game loops) |
| **Rokoko Free Martial Arts Pack** | 6 free studio mocap martial arts clips | **Mixamo skeleton ready** (FBX, 30 FPS) | **Free** | Check Rokoko free-pack terms on download | Optional manual browser download |
| **ActorCore (Reallusion)** | *Hand to Hand Combat*, *Heavy Fighter* (70 motions), warm-ups/feints, grapples, hit reactions | FBX exportable to Blender/Three.js (retarget to Mixamo) | **Free starter** / **$29/mo** / **$149 pack** | **Standard License** required for games (never iContent License) | Optional paid upgrade (requires user approval) |
| **Unity Asset Store / MoCap Central** | *Wrestling Finisher Animset* (paired finishers/slams!), *Fighting Animset Pro* | Humanoid / UE / Unity / raw FBX (retarget in Blender) | **$30–$90 / pack** (Paid) | Single Entity / Studio commercial license | **Requires explicit user approval** |

---

## 4. Mobile & iPhone WebGL Performance Budget (Vercel Deployment)

To guarantee smooth 30–60 FPS on iPhone Safari (WebGL2) while preserving high visual fidelity on desktop GPUs:

| Metric | Mobile / iPhone Budget | Standard Laptop | High-End Desktop |
| --- | --- | --- | --- |
| **Triangles per Wrestler (Rigged GLB)** | 26,000 – 35,000 tris (detail-preserved face/hair/gear; 2 active wrestlers = ~60k tris) | 26,000 – 35,000 tris | 26,000 – 40,000 tris |
| **Active Scene Total Triangles** | < 100,000 tris | < 200,000 tris | < 400,000 tris |
| **Draw Calls** | < 75 | < 110 | < 150 |
| **Device Pixel Ratio Cap** | `1.35` (avoids iOS 3x Retina fill-rate stall) | `1.5` | `2.0` |
| **Post-Processing (`UnrealBloomPass`)** | **Disabled** (direct `renderer.render`) | Enabled (half-res bloom) | Enabled |
| **Shadow Map Resolution** | `512 × 512` (or disabled on low-power) | `1024 × 1024` | `2048 × 2048` |
| **Instanced Crowd Count** | `180` | `320` | `460` |
| **Shared CC0 Animation Pack Size** | `1.77 MB` total for all 28 animations (lazy-loaded & cached once) | `1.77 MB` | `1.77 MB` |

Booker implements automatic device-tier detection and quality scaling in `src/game/mobilePerformance.ts`.

---

## 5. Central 3D Asset Register (Current Repository Inventory)

> **Compliance Notice:** Full per-asset license provenance is also recorded in `public/models/LICENSES.md`.
> - The **5 Original Custom 3D Wrestlers** and **28 CC0 Quaternius Animations** are **100% CC0 / Original and commercially safe**.
> - The **5 WWE Wrestler Prototypes** (`seth_rollins.glb`, `cody_rhodes.glb`, `roman_reigns.glb`, `cm_punk.glb`, `randy_orton.glb`) are built cleanly from **CC0 MakeHuman/MPFB2 meshes and original procedural textures (zero ripped game assets, zero copied tattoo artwork)**, but are strictly **Private Development Prototypes Only** — commercial distribution requires explicit likeness/NIL, WWE/TKO trademark, and tattoo clearances.
> - Legacy pre-existing game rips (`cm_punk_wwe_13_wii.glb`, `john_cena_svr_2010_-_ps2.glb`, `untitled.glb`) remain unused in gameplay and are flagged **DO NOT ship commercially**.

| File Path | Asset Type | Source / Author | Skeleton / Specs | Cost | License & Permitted Use | Integration Status |
| --- | --- | --- | --- | --- | --- | --- |
| `public/models/animations/cc0/cc0_wrestling_pack.glb` | Shared Animation Pack (GLB, 1.77 MB) | Quaternius UAL1 & UAL2 Standard (retargeted to Mixamo) | 52 `mixamorig*` bones, **28 wrestling/combat/showmanship clips**, 0 images | $0 | **CC0 1.0 Universal** (Commercially safe; verified Standard CC0 releases) | **Integrated** (`DEFAULT_MIXAMO_CLIP_SET`, 31 semantic clip bindings) |
| `public/models/characters/titan_korrigan.glb` | Original Rigged Wrestler (GLB, 3.17 MB) | Booker MPFB2 + MakeHuman CC0 + Original PIL PBR | 52 `mixamorig*` bones, 32,571 tris, 1.95 m, Heavyweight Powerhouse | $0 | **CC0 1.0 / Project Owned** (Commercially safe) | **Integrated** (`orig_titan_korrigan`, Free Agency) |
| `public/models/characters/cole_mercer.glb` | Original Rigged Wrestler (GLB, 2.59 MB) | Booker MPFB2 + MakeHuman CC0 + Original PIL PBR | 52 `mixamorig*` bones, 31,635 tris, 1.85 m, Athletic All-Rounder | $0 | **CC0 1.0 / Project Owned** (Commercially safe) | **Integrated** (`orig_cole_mercer`, Free Agency) |
| `public/models/characters/kairo_vex.glb` | Original Rigged Wrestler (GLB, 2.74 MB) | Booker MPFB2 + MakeHuman CC0 + Original PIL PBR | 52 `mixamorig*` bones, 28,969 tris, 1.78 m, High-Flyer | $0 | **CC0 1.0 / Project Owned** (Commercially safe) | **Integrated** (`orig_kairo_vex`, Free Agency) |
| `public/models/characters/viktor_kowalski.glb` | Original Rigged Wrestler (GLB, 2.70 MB) | Booker MPFB2 + MakeHuman CC0 + Original PIL PBR | 52 `mixamorig*` bones, 26,341 tris, 1.83 m, Technical Wrestler | $0 | **CC0 1.0 / Project Owned** (Commercially safe) | **Integrated** (`orig_viktor_kowalski`, Free Agency) |
| `public/models/characters/brokk_stonewall.glb` | Original Rigged Wrestler (GLB, 3.55 MB) | Booker MPFB2 + MakeHuman CC0 + Original PIL PBR | 52 `mixamorig*` bones, 35,127 tris, 2.05 m, Giant / Brawler | $0 | **CC0 1.0 / Project Owned** (Commercially safe) | **Integrated** (`orig_brokk_stonewall`, Free Agency) |
| `public/models/characters/seth_rollins.glb` | WWE Prototype Wrestler (GLB, 2.81 MB) | Original MPFB2 CC0 mesh + original PIL PBR textures | 52 `mixamorig*` bones, 29,139 tris, 1.86 m | $0 | **Private Prototype Only** (Clean CC0 mesh; requires likeness/trademark license for commercial use) | **Integrated** (`raw_seth`, WWE RAW) |
| `public/models/characters/cody_rhodes.glb` | WWE Prototype Wrestler (GLB, 2.84 MB) | Original MPFB2 CC0 mesh + original PIL PBR textures | 52 `mixamorig*` bones, 29,614 tris, 1.88 m | $0 | **Private Prototype Only** (Clean CC0 mesh; requires likeness/crest/trademark license for commercial use) | **Integrated** (`sd_cody`, WWE SmackDown) |
| `public/models/characters/roman_reigns.glb` | WWE Prototype Wrestler (GLB, 3.00 MB) | Original MPFB2 CC0 mesh + original geometric ink & gear | 52 `mixamorig*` bones, 32,393 tris, 1.91 m | $0 | **Private Prototype Only** (Clean CC0 mesh; requires likeness/trademark license for commercial use) | **Integrated** (`sd_roman`, WWE SmackDown) |
| `public/models/characters/cm_punk.glb` | WWE Prototype Wrestler (GLB, 3.35 MB) | Original MPFB2 CC0 mesh + original punk sleeve gear | 52 `mixamorig*` bones, 29,787 tris, 1.87 m | $0 | **Private Prototype Only** (Clean CC0 mesh; requires likeness/trademark license for commercial use) | **Integrated** (`raw_punk`, WWE RAW) |
| `public/models/characters/randy_orton.glb` | WWE Prototype Wrestler (GLB, 2.83 MB) | Original MPFB2 CC0 mesh + original geometric viper sleeves | 52 `mixamorig*` bones, 28,484 tris, 1.96 m | $0 | **Private Prototype Only** (Clean CC0 mesh; requires likeness/trademark license for commercial use) | **Integrated** (`sd_orton`, WWE SmackDown) |
| `public/models/characters/john_cena_mixamo_rigged.fbx` | Rigged Character (FBX, 2.2 MB) | User-provided Mixamo auto-rigged prototype | 17 SkinnedMeshes, 65 `mixamorig*` bones, untextured grey | $0 | **Private Prototype Only** (Mixamo rig free; verify base mesh rights before commercial release) | **Integrated** (`raw_cena` & `demo_john_cena_fbx`) |
| `public/models/characters/john_cena_svr_2010_-_ps2.glb` | Static Character (GLB, 437 KB) | Third-party fan upload (WWE SvR 2010 PS2 rip) | 20 meshes, 4,265 verts, 21 textures, **0 bones** | $0 | **PROTOTYPE ONLY — Protected game IP; DO NOT ship commercially** | Unused / Reference only |
| `public/models/characters/cm_punk_wwe_13_wii.glb` | Static Character (GLB, 525 KB) | Third-party fan upload (WWE '13 Wii rip) | 1 mesh, 7,014 verts, 1 texture atlas, **0 bones** | $0 | **PROTOTYPE ONLY — Protected game IP; DO NOT ship commercially** | Unused (Superseded by `cm_punk.glb`) |
| `public/models/characters/untitled.glb` | Static Mesh (GLB, 12 MB) | Unknown local export (`mesh_129_346.nr`) | 1 mesh, 17 mats, 16 images, **0 bones** | $0 | **Unverified — Do not integrate without provenance** | Unused |
| `public/models/animations/*_mixamo.fbx` (7 files) | Combat Animations (FBX, 16.6 MB total) | Adobe Mixamo (`FightingIdle`, `ShadowBoxing`, `Boxing`, `BigFrontKick`, `RoundHouseKick`, `KnockOut_Loser`, `KnockOut_Winner`) | `mixamorig*` skeleton | $0 | **Mixamo Free Royalty-Free** (commercial games OK; no raw resale; no AI training) | **Integrated** (7 primary combat & finish clips) |
| Procedural Skinned Wrestler Archetype Engine (`skinnedHumanoid.ts`, `wrestlerRig.ts`) | Procedural 19-Bone SkinnedMesh + 512² Canvas PBR Atlas | Original Booker Codebase | 8 Body Archetypes, ~1.4k tris / wrestler, zero external downloads | $0 | **100% Original / Project Owned** | **Integrated** (Fallback for all unregistered roster wrestlers) |

---

## 6. Staged Rollout Plan

- **Stage A (Complete):** Rigged John Cena (`raw_cena`) integrated into normal live matches with 7 Mixamo clips and grounded feet.
- **Stage B (Complete):** 8 visually distinct wrestler archetypes + real height/weight proportions + 3D sculpted accessories across the entire roster, plus context-aware stamina/fatigue & knockdown-lock logic.
- **Stage C (Complete):** **Paired Wrestling Interaction Engine** (`src/game/pairedInteractions.ts`) upgraded to **7 synchronized two-wrestler wrestling sequences** (`collar_tie_reversal`, `ddt_pin_drama`, `strike_block_counter`, `submission_rope_escape`, `bodyslam_grounded_assault`, `irish_whip_shoulder_tackle`, `finisher_nearfall_drama`), plus dynamic broadcast camera & mobile WebGL profiler (`src/game/mobilePerformance.ts`).
- **Stage D (Complete — This Milestone):** **10 fully rigged, PBR-textured MPFB2 3D characters** (5 original custom archetypes + 5 private WWE prototypes) + **28 retargeted CC0 Quaternius wrestling animations** (`cc0_wrestling_pack.glb`) integrated cleanly into `wrestlerModelRegistry.ts`, `matchInteraction.ts`, `arena3dDirector.ts`, `seed.ts`, and save-compatible `storage.ts`.
- **Stage E (Next Optional Expansion):** Scale the verified MPFB2 + MakeHuman CC0 pipeline to additional roster divisions (e.g., Women's Division & Tag Teams) or optionally evaluate paid ActorCore / MoCap Central wrestling finisher packs upon user approval.
