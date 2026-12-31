# Booker 3D Gameplay Revolution — Research Report & Central Asset Register

**Last Updated:** 2026-12-31  
**Branch:** `develop`  
**Target Engine:** Three.js (`three` + WebGL2) running in Desktop Browsers & Mobile Safari (iPhone / Vercel)

---

## 1. Executive Summary & Recommended Pipeline

Booker currently has ~85 seeded wrestlers across WWE RAW, WWE SmackDown, and AEW, plus free agents. Attempting to hand-sculpt 85 bespoke high-poly models is slow, expensive, and exceeds mobile WebGL memory budgets. Instead, the optimal production pipeline combines:

1. **Immediate Runtime Architecture (Implemented on `develop`):**
   - **Data-driven Rigged Model Pipeline (`wrestlerModelRegistry.ts` + `riggedModelActor.ts` + `WrestlerAnimationController`):** Automatically loads external rigged GLB/FBX characters (such as `raw_cena`) and drives them with Mixamo skeletal animations, paired interactions, exhaustion states, and smooth crossfades.
   - **8-Archetype Parametric Skinned Humanoid System (`wrestlerArchetypes.ts` + `skinnedHumanoid.ts` + `wrestlerRig.ts`):** Upgrades all non-external roster wrestlers with 8 visually distinct body archetypes (*Heavyweight Powerhouse, Technical Wrestler, High-Flyer, Cruiserweight, Brawler, Giant, Athletic All-Rounder, Tag-Team Specialist*), parsed real height/weight proportions, sculpted muscularity/bulk, and modular 3D accessories (elbow pads, knee pads, wrist tape, headbands/caps, lucha crests, facial hair, entrance vests).
2. **Offline Character Production Pipeline for Future External GLBs (Recommended):**
   - **Primary Free/CC0 Source:** **Blender + MPFB2 (MakeHuman Plugin for Blender 2)** to generate original, legally clean **CC0** base meshes per body archetype with a native **65-bone Mixamo-compatible skeleton**, textured with swap-able attire/skin atlases, decimated to **8k–15k triangles** (mobile-safe), and exported as Draco/Meshopt `.glb`.
   - **Secondary Stylized CC0 Option:** **Quaternius Universal Base Characters** (CC0, male/female base meshes with muscular shapekeys & 20 hairstyles).
   - **Avoid:** **Ready Player Me** — permanently **discontinued on January 31, 2026** following Netflix's December 2025 acquisition.
3. **Animation Expansion Pipeline:**
   - **Primary Free Commercial Library:** **Adobe Mixamo** (free with Adobe ID, royalty-free for commercial games embedded inside a finished product; export **FBX Binary · Without Skin** to keep downloads under ~200 KB per clip).
   - **Optional Paid Upgrade (Requires User Approval):** **ActorCore (Reallusion)** ($29/mo for 20 perpetual motions or $149 *Hand to Hand Combat* pack under **Standard License**) or **Unity Asset Store / MoCap Central** (*Wrestling Finisher Animset*, *Fighting Animset Pro* — requires retargeting to Mixamo skeleton in Blender).

---

## 2. 3D Character Model Source Evaluation

| Source | Best Use for Booker | Format & Rig Compatibility | Polygon Range | Cost | Verified License & Commercial Terms | Integration Readiness |
| --- | --- | --- | --- | --- | --- | --- |
| **MPFB2 (MakeHuman for Blender 2)** | Generating original base meshes for all 8 wrestling archetypes | Exports `.glb` / `.fbx` with **native 65-bone Mixamo skeleton** | 8k–25k tris (decimate to 10k–15k for iPhone) | **Free** | **CC0 1.0** (generated meshes/textures); no attribution required, full commercial rights | Requires offline Blender + MPFB2 addon |
| **Quaternius — Universal Base Characters** | Stylized low-poly male & female roster with muscular shapekeys & 20 hairstyles | `.glTF` / `.FBX` humanoid rig (retargets cleanly to Mixamo or Quaternius 120+ UAL) | 3k–8k tris (excellent iPhone performance) | **Free** (Source pack optional) | **CC0 1.0** (check pack LICENSE file); free for personal & commercial use | Ready after offline GLB/skeleton check |
| **Mixamo Stock Characters** | Rapid prototyping of rigged humanoid fighters | `.fbx` (native 65-bone `mixamorig*` skeleton, convert to `.glb` in Blender) | 10k–30k tris | **Free** (Adobe ID) | Royalty-free for commercial games inside finished product; **no standalone asset redistribution**; **no AI/ML training** | Ready immediately via Mixamo download |
| **Grab3D / Mint CC0 Fighters** (e.g., *Boxer*, *Masked Luchador*, *Wrestler*) | Ready-made CC0 trunks/luchador prototypes | `.glb` / `.fbx` (verify rig & decimate high-poly variants: Grab3D Boxer is 209k–419k tris, needs decimation to ~12k) | 2k–419k tris (varies wildly) | **Free** | **CC0 1.0 Universal** (public domain, commercial use allowed, no attribution) | Needs decimation & Mixamo auto-rig check |
| **Sketchfab (Filtered: CC-BY / CC0)** (e.g., *Wrestler [Lowpoly Mixamo Rigged]* by Idmenthal, *Boxer CRV* by ScurvyWoof) | Individual low-poly Mixamo-rigged wrestlers | `.glb` / `.gltf` direct download | 3k–20k tris | **Free** (CC-BY/CC0) or Paid | **Verify per-model**: CC-BY requires visible credit in-game/docs; **reject** `CC-BY-NC`, `Editorial`, or ripped WWE game models | Per-model license audit required |
| **CGTrader / TurboSquid** (e.g., *Wrestler Male Rigged*, *Wrestler Grappling-Rigged*, *Mexican Luchador*) | Realistic pre-rigged commercial wrestlers | `.fbx` / `.obj` / `.blend` (retarget to Mixamo) | 15k–60k tris | **$21–$40 / model** (Paid) | **Royalty-Free Commercial License** (typically No-AI clause; no raw asset resale) | **Requires explicit user approval** before purchase |
| **Ready Player Me** | ~~Web avatar creator~~ | ~~GLB~~ | ~~10k–15k tris~~ | **N/A** | **DISCONTINUED Jan 31, 2026** (acquired by Netflix Dec 2025; public APIs & creator shut down) | **Do not use** |
| **Fab (Epic Games) / Unity Asset Store** | High-detail character packs & wrestling animsets | `.fbx` / Unity / Unreal packages | 15k–50k tris | Free–$150+ | **Fab Standard** (Personal <$100k gross rev / Pro >$100k) or **Unity Single Entity**; verify non-engine export terms before purchasing | **Requires explicit user approval** & license verification |

---

## 3. Animation Library Source Evaluation

| Source | Wrestling / Combat Coverage | Skeleton Compatibility | Cost | Verified License | Notes |
| --- | --- | --- | --- | --- | --- |
| **Adobe Mixamo** | 2,400+ mocap clips: fighting idles, circling, boxing combos, front/roundhouse/spinning kicks, elbow/knee strikes, grapples/throws, staggers, knockdowns, roll-ups, victory taunts | **Native 100% match** (`mixamorig*` 65-bone skeleton) | **Free** (Adobe ID) | Royalty-free in commercial games (no standalone resale, no AI training) | **Top Recommendation.** Always export **Without Skin** to cut file size ~10x |
| **Quaternius — Universal Animation Library** | 120+ locomotion (8-way walk/jog/sprint, turn, crawl), combat, reactions, death/knockdown | Quaternius Humanoid Rig (retarget to Mixamo in Blender) | **Free** (CC0) | **CC0 1.0** | Great filler for locomotion, crawling, and ground transitions |
| **Rokoko Free Martial Arts Pack** | 6 free studio mocap martial arts clips | **Mixamo skeleton ready** (FBX, 30 FPS) | **Free** | Check Rokoko free-pack terms on download | Immediate drop-in for Mixamo rig |
| **ActorCore (Reallusion)** | *Hand to Hand Combat*, *Heavy Fighter* (70 motions), warm-ups/feints, grapples, hit reactions | FBX exportable to Blender/Three.js (retarget to Mixamo) | **Free starter** (3 actors + 32 motions) / **$29/mo** (20 perpetual motions) / **$149 pack** | **Standard License** required for games (perpetual, unlimited projects). **Never use iContent License** (render-only, no game export) | Best paid upgrade if higher-fidelity grappling is approved |
| **Unity Asset Store / MoCap Central** | *Wrestling Finisher Animset* (paired finishers/slams!), *Fighting Animset Pro*, *MoCap Central* raw FBX | Humanoid / UE / Unity / raw FBX (retarget in Blender) | **$30–$90 / pack** (Paid) | Single Entity / Studio commercial license | **Requires explicit user approval**; confirm raw FBX export permission |

### Recommended Next Mixamo Clip Batch (Download *Without Skin*, FBX Binary)

| Category | Recommended Mixamo Clip Names | Target Controller State / Clip ID |
| --- | --- | --- |
| **Basic Movement** | `Idle`, `Standing Idle`, `Walking`, `Running`, `Left Strafe`, `Right Strafe`, `Walk Backward`, `Turn Right 90`, `Crouched Sneaking` | `idle`, `move_walk`, `move_run`, `move_strafe`, `move_back` |
| **Striking** | `Jab Cross`, `Hook Punch`, `Uppercut`, `Body Jab`, `Elbow Punch`, `Knee Jabs`, `Spinning Kick`, `Drop Kick` | `strike_jab`, `strike_hook`, `strike_uppercut`, `strike_elbow`, `strike_knee`, `strike_spin_kick` |
| **Grappling & Throws** | `Shoulder Throw`, `Body Block`, `Grab And Throw`, `Choke Lift`, `Grapple Loop` | `grapple_lockup`, `grapple_lift`, `grapple_slam`, `grapple_throw` |
| **Defense & Selling** | `Center Block`, `Dodging Right`, `Hit To Body`, `Rib Hit`, `Stumbling Back`, `Falling Back Death`, `Getting Up` | `block`, `dodge`, `react_body`, `react_head`, `knockdown`, `recovery` |
| **Grounded & Finish** | `Prone Idle`, `Crawling`, `Victory`, `Cheering`, `Taunt`, `Defeated`, `Exhausted Idle` | `grounded`, `crawl`, `victory`, `taunt`, `defeat`, `exhausted` |

---

## 4. Mobile & iPhone WebGL Performance Budget (Vercel Deployment)

To guarantee smooth 30–60 FPS on iPhone Safari (WebGL2) while preserving high visual fidelity on desktop GPUs:

| Metric | Mobile / iPhone Budget | Standard Laptop | High-End Desktop |
| --- | --- | --- | --- |
| **Triangles per Wrestler (Rigged GLB)** | 6,000 – 12,000 tris | 12,000 – 20,000 tris | 15,000 – 30,000 tris |
| **Active Scene Total Triangles** | < 90,000 tris | < 200,000 tris | < 400,000 tris |
| **Draw Calls** | < 65 | < 100 | < 150 |
| **Device Pixel Ratio Cap** | `1.35` (avoids iOS 3x Retina fill-rate stall) | `1.5` | `2.0` |
| **Post-Processing (`UnrealBloomPass`)** | **Disabled** (direct `renderer.render`) | Enabled (half-res bloom) | Enabled |
| **Shadow Map Resolution** | `512 × 512` (or disabled on low-power) | `1024 × 1024` | `2048 × 2048` |
| **Instanced Crowd Count** | `180` | `320` | `460` |
| **Texture Size per Wrestler** | `512 × 512` (or `1024 × 1024` KTX2/WebP) | `1024 × 1024` | `1024 × 1024` |

Booker implements automatic device-tier detection and quality scaling in `src/game/mobilePerformance.ts`.

---

## 5. Central 3D Asset Register (Current Repository Inventory)

> **Compliance Notice:** Every asset currently stored in `public/models/` is cataloged below. Prototype game-extracted meshes (`cm_punk_wwe_13_wii.glb`, `john_cena_svr_2010_-_ps2.glb`, `untitled.glb`) are explicitly flagged as **Prototype Only — Do Not Ship Commercially** and must be replaced by CC0 / original licensed models before any public commercial release.

| File Path | Asset Type | Source / Author | Skeleton / Specs | Cost | License & Permitted Use | Integration Status |
| --- | --- | --- | --- | --- | --- | --- |
| `public/models/characters/john_cena_mixamo_rigged.fbx` | Rigged Character (FBX, 2.2 MB) | User-provided Mixamo auto-rigged prototype | 17 SkinnedMeshes, 65 `mixamorig*` bones, untextured grey | $0 | **Prototype / Unverified Source Mesh** (Mixamo rig free; verify base mesh rights before commercial release) | **Integrated** (`raw_cena` & `demo_john_cena_fbx`) |
| `public/models/characters/john_cena_svr_2010_-_ps2.glb` | Static Character (GLB, 437 KB) | Third-party fan upload (WWE SvR 2010 PS2 rip) | 20 meshes, 4,265 verts, 21 textures, **0 bones** | $0 | **PROTOTYPE ONLY — Protected game IP; DO NOT ship commercially** | Not rigged; reference only |
| `public/models/characters/cm_punk_wwe_13_wii.glb` | Static Character (GLB, 525 KB) | Third-party fan upload (WWE '13 Wii rip) | 1 mesh, 7,014 verts, 1 texture atlas, **0 bones** | $0 | **PROTOTYPE ONLY — Protected game IP; DO NOT ship commercially** | Not rigged; reference only |
| `public/models/characters/untitled.glb` | Static Mesh (GLB, 12 MB) | Unknown local export (`mesh_129_346.nr`) | 1 mesh, 17 mats, 16 images, **0 bones** | $0 | **Unverified — Do not integrate without provenance** | Unused |
| `public/models/animations/FightingIdle_mixamo.fbx` | Animation (FBX, 5.7 MB) | Adobe Mixamo | `mixamorig*` skeleton (embedded mesh) | $0 | **Mixamo Free Royalty-Free** (commercial games OK; no raw resale; no AI training) | **Integrated** (`idle`, `stance`, `exhausted`) |
| `public/models/animations/ShadowBoxing_mixamo.fbx` | Animation (FBX, 2.6 MB) | Adobe Mixamo | `mixamorig*` skeleton (embedded mesh) | $0 | **Mixamo Free Royalty-Free** | **Integrated** (`move`, `circle`, `block`) |
| `public/models/animations/Boxing_mixamo.fbx` | Animation (FBX, 1.8 MB) | Adobe Mixamo | `mixamorig*` skeleton (embedded mesh) | $0 | **Mixamo Free Royalty-Free** | **Integrated** (`strike_boxing`, `strike_jab`, `strike_hook`) |
| `public/models/animations/BigFrontKick_mixamo.fbx` | Animation (FBX, 1.3 MB) | Adobe Mixamo | `mixamorig*` skeleton (embedded mesh) | $0 | **Mixamo Free Royalty-Free** | **Integrated** (`strike_front_kick`, `grapple_slam`) |
| `public/models/animations/RoundHouseKick_mixamo.fbx` | Animation (FBX, 1.4 MB) | Adobe Mixamo | `mixamorig*` skeleton (embedded mesh) | $0 | **Mixamo Free Royalty-Free** | **Integrated** (`strike_roundhouse`, `dodge_counter`) |
| `public/models/animations/KnockOut_Loser_mixamo.fbx` | Animation (FBX, 1.9 MB) | Adobe Mixamo | `mixamorig*` skeleton (embedded mesh) | $0 | **Mixamo Free Royalty-Free** | **Integrated** (`react`, `knockdown`, `grounded`, `recovery`, `defeat`) |
| `public/models/animations/KnockOut_Winner_mixamo.fbx` | Animation (FBX, 1.9 MB) | Adobe Mixamo | `mixamorig*` skeleton (embedded mesh) | $0 | **Mixamo Free Royalty-Free** | **Integrated** (`victory`, `taunt`) |
| Procedural Skinned Wrestler Archetype Engine (`src/components/arena3d/skinnedHumanoid.ts`, `wrestlerRig.ts`) | Procedural 19-Bone SkinnedMesh + 512² Canvas PBR Atlas | Original Booker Codebase | 8 Body Archetypes, ~1.4k tris / wrestler, zero external downloads | $0 | **100% Original / Project Owned** | **Integrated** (Primary system for all unregistered roster wrestlers) |

---

## 6. Staged Rollout Plan

- **Stage A (Complete):** Rigged John Cena (`raw_cena`) integrated into normal live matches with 7 Mixamo clips and grounded feet.
- **Stage B (This Milestone):** 8 visually distinct wrestler archetypes + real height/weight proportions + 3D sculpted accessories (elbow pads, knee pads, wrist tape, headbands/caps, lucha crests, facial hair, attire variants) across the entire 85-wrestler roster, plus expanded animation library (16+ distinct Mixamo clip/sub-clip states + context-aware stamina/fatigue & knockdown-lock logic).
- **Stage C (This Milestone):** Dedicated **Paired Wrestling Interaction Engine** (`src/game/pairedInteractions.ts`) driving synchronized two-wrestler exchanges (approach → execute → impact → sell/knockdown → follow-through, plus counters/reversals, grapples, slams, ground pins, and submissions) across 7 distinct choreography sequences.
- **Stage D (This Milestone):** Dynamic **Broadcast Camera & Arena Lighting Upgrade** (two-wrestler bounding-box framing, dramatic finisher/pin zoom-ins, warmer TV lighting, adaptive crowd wave energy) + **Adaptive Mobile/iPhone Performance Profiler** (`src/game/mobilePerformance.ts`).
- **Stage E (Offline Follow-Up):** Author 8 original CC0 archetype base `.glb` meshes in Blender + MPFB2, export 25+ Mixamo clips *Without Skin* (<2 MB total), and register them directly in `wrestlerModelRegistry.ts` with zero renderer changes required.
