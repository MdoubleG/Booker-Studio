# Booker 3D Assets — Licenses, Provenance & Legal Compliance Register

**Last Updated:** 2027-01-01  
**Branch:** `develop`

This file documents the exact source, author, license, cost, and commercial-use status of every 3D character model and animation asset shipped under `public/models/`.

---

## 1. Animation Libraries (`public/models/animations/`)

### A. Retargeted CC0 Wrestling Animation Pack (`cc0/cc0_wrestling_pack.glb`)
- **Contains:** 28 retargeted humanoid wrestling/combat/showmanship animation clips on Booker's 52-bone Mixamo skeleton (`mixamorig*`):
  - **From Quaternius Universal Animation Library 1 (Standard)** — 16 clips: `cc0_walk`, `cc0_jog`, `cc0_sprint`, `cc0_idle_neutral`, `cc0_mic_talk`, `cc0_punch_jab`, `cc0_punch_cross`, `cc0_collar_lockup`, `cc0_hit_chest`, `cc0_hit_head`, `cc0_knockdown_fall`, `cc0_mat_roll`, `cc0_grapple_crouch`, `cc0_rope_crawl`, `cc0_scoop_lift`, `cc0_pin_submission`.
  - **From Quaternius Universal Animation Library 2 (Standard)** — 12 clips: `cc0_lariat_hook`, `cc0_whip_throw`, `cc0_shoulder_tackle`, `cc0_guard_block`, `cc0_stagger_back`, `cc0_getup_recovery`, `cc0_slam_carry`, `cc0_turnbuckle_climb`, `cc0_aerial_leap`, `cc0_taunt_confident`, `cc0_taunt_crowd`, `cc0_victory_chant`.
- **Author:** Quaternius (`@Quaternius`, with animation contributions by Gonzalo Furnier)
- **Verified Sources:**
  - UAL1 Standard (CC0 release): https://quaternius.com/packs/universalanimationlibrary.html / https://quaternius.itch.io/universal-animation-library (archived CC0 glTF release)
  - UAL2 Standard (CC0 release): https://opengameart.org/content/universal-animation-library-2 (`universal_animation_library_2standard.zip`, bundled `License.txt`)
- **License:** **CC0 1.0 Universal (Public Domain Dedication)** — https://creativecommons.org/publicdomain/zero/1.0/
- **Cost:** $0 (Free)
- **Commercial Use:** Permitted (personal, educational, and commercial games; attribution not legally required, given voluntarily to Quaternius).
- **Important 2026 License Note:** Quaternius introduced the Quaternius Asset License (QAL v1.0) on newer website downloads in late 2026. The clips integrated here were specifically sourced from verified **CC0 1.0 Universal** Standard releases whose bundled `License.txt` explicitly dedicates them under CC0 1.0.

### B. Adobe Mixamo Combat & Wrestling Clips (`*_mixamo.fbx`)
- **Files:** `FightingIdle_mixamo.fbx`, `ShadowBoxing_mixamo.fbx`, `Boxing_mixamo.fbx`, `BigFrontKick_mixamo.fbx`, `RoundHouseKick_mixamo.fbx`, `KnockOut_Loser_mixamo.fbx`, `KnockOut_Winner_mixamo.fbx`
- **Author / Source:** Adobe Mixamo (https://www.mixamo.com)
- **License:** **Adobe Mixamo Free Royalty-Free License**
- **Cost:** $0 (Free with Adobe ID)
- **Commercial Use:** Permitted when embedded inside a finished game/project. Prohibited: standalone raw asset redistribution/resale or AI/ML model training.
- **Automation Note:** Mixamo does not provide an official headless download API (requires interactive Adobe browser sign-in), so existing verified clips are retained alongside the 28 newly retargeted CC0 Quaternius clips.

### C. Researched & Verified Alternative Free Sources (Not Required After Quaternius UAL1+2 Integration)
- **CMU Graphics Lab Motion Capture Database (BVH conversion by Bruce Hahne / cgspeed):** Free for research and commercial projects worldwide (optional NSF EIA-0196217 acknowledgment). Evaluated and verified available via `una-dinosauria/cmu-mocap`; Quaternius UAL1+2 CC0 provided cleaner game-ready 30 FPS cycles without mocap foot-skate cleanup overhead.

### D. Booker Original Paired Wrestling Moves Pack (`wrestling/booker_wrestling_moves_pack.glb`)
- **Contains:** 40 paired dual-rig 30 FPS animation clips (20 complete attacker/defender wrestling moves) authored procedurally on Booker's 52-bone MPFB2 Mixamo skeleton via headless Blender 4.0.2 dual-rig biomechanical IK compiler:
  - **Signature Finishers (wrestler-owned):** `gts` (CM Punk), `attitude_adjustment` (John Cena).
  - **General Reusable Moves (18):** `german_suplex`, `collar_elbow_tieup`, `wrist_lock`, `arm_drag`, `hip_toss`, `snapmare`, `back_body_drop`, `running_clothesline`, `superkick`, `spinning_back_elbow`, `spear`, `ddt`, `spinebuster`, `chokeslam`, `powerbomb`, `rko`, `pedigree`, `tombstone_piledriver`.
- **Author / Source:** Booker-Studio (100% original authored keyframes, zero external mocap or game rips).
- **License:** **Original / Project-Owned**
- **Cost:** $0 (Free)
- **Commercial Use:** Permitted (fully owned by project; no third-party attribution required).

---

## 2. Original Custom 3D Wrestlers (`public/models/characters/`)

All 5 original custom wrestlers were authored from scratch in headless **Blender 4.2.6 LTS + MPFB2 v2.0.18** using exclusively **MakeHuman CC0 1.0** base geometry, hair, beards, eyes, skins, boots, pants, and gloves, plus original procedural PIL PBR textures.

| File | Wrestler ID | Display Name | Archetype | Height | Source / Pipeline | License | Commercial Use |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `titan_korrigan.glb` | `orig_titan_korrigan` | Titan Korrigan | Heavyweight Powerhouse | 1.95 m | MPFB2 + MakeHuman CC0 + Original Textures | **CC0 1.0 / Project Owned** | **Commercially Safe** |
| `cole_mercer.glb` | `orig_cole_mercer` | Cole Mercer | Athletic All-Rounder | 1.85 m | MPFB2 + MakeHuman CC0 + Original Textures | **CC0 1.0 / Project Owned** | **Commercially Safe** |
| `kairo_vex.glb` | `orig_kairo_vex` | Kairo Vex | High-Flyer | 1.78 m | MPFB2 + MakeHuman CC0 + Original Textures | **CC0 1.0 / Project Owned** | **Commercially Safe** |
| `viktor_kowalski.glb` | `orig_viktor_kowalski` | Viktor Kowalski | Technical Wrestler | 1.83 m | MPFB2 + MakeHuman CC0 + Original Textures | **CC0 1.0 / Project Owned** | **Commercially Safe** |
| `brokk_stonewall.glb` | `orig_brokk_stonewall` | Brokk Stonewall | Giant / Brawler | 2.05 m | MPFB2 + MakeHuman CC0 + Original Textures | **CC0 1.0 / Project Owned** | **Commercially Safe** |

**MakeHuman CC0 Packs Used (all verified CC0 1.0 from `files.makehumancommunity.org/asset_packs/`):**
- `makehuman_system_assets_cc0` (base human mesh, eyes, eyebrows, eyelashes, standard skins/hair)
- `skins02_cc0`, `hair01_cc0`, `bodyparts05_cc0`, `shoes01_cc0`, `gloves01_cc0`, `pants01_cc0`, `masks01_cc0`

---

## 3. Private Development WWE Wrestler Prototypes (`public/models/characters/`)

> **IMPORTANT LEGAL & IP COMPLIANCE NOTICE:**
> All 29 prototype models below were constructed cleanly from **CC0 1.0 MakeHuman/MPFB2 meshes (or the existing Mixamo auto-rigged John Cena skeleton) and original procedural PBR textures** — **ZERO ripped WWE game meshes, ZERO extracted textures, and ZERO copyrighted third-party tattoo artwork were used**.
>
> However, because these models represent real-world professional wrestlers (name, likeness, persona, trade dress, and WWE/TKO trademarks), they are strictly **PRIVATE DEVELOPMENT PROTOTYPES ONLY**.
> **Commercial release, public monetization, or third-party distribution requires explicit likeness/NIL agreements, WWE/TKO trademark licenses, and tattoo artist clearances** (noting precedent such as *Alexander v. Take-Two Interactive Software, Inc.* regarding real-world wrestler tattoos — our prototypes use original geometric patterns rather than copying real tattoo art).

| File | Wrestler ID | Prototype Subject | Height | Mesh & Texture Provenance | Commercial Distribution Status |
| --- | --- | --- | --- | --- | --- |
| `john_cena.glb` | `raw_cena` | John Cena (Upgraded PBR) | 1.94 m | Existing 65-bone Mixamo auto-rigged mesh + original procedural PBR skin/normal, denim jorts, cap, wristbands & sneakers | **Private Prototype Only** — requires likeness & trademark license for commercial release |
| `seth_rollins.glb` | `raw_seth` | Seth Rollins | 1.86 m | Original MPFB2 CC0 mesh + original gear/hair textures | **Private Prototype Only** — requires likeness & trademark license for commercial release |
| `cody_rhodes.glb` | `sd_cody` | Cody Rhodes | 1.88 m | Original MPFB2 CC0 mesh + original gear/crest textures | **Private Prototype Only** — requires likeness, crest & trademark license for commercial release |
| `roman_reigns.glb` | `sd_roman` | Roman Reigns | 1.91 m | Original MPFB2 CC0 mesh + original geometric Polynesian-inspired ink | **Private Prototype Only** — requires likeness & trademark license for commercial release |
| `cm_punk.glb` | `raw_punk` | CM Punk | 1.87 m | Original MPFB2 CC0 mesh + CC0 chest skin + original punk patchwork sleeves | **Private Prototype Only** — requires likeness & trademark license for commercial release |
| `randy_orton.glb` | `sd_orton` | Randy Orton | 1.96 m | Original MPFB2 CC0 mesh + original geometric viper-scale sleeves (non-copied ink) | **Private Prototype Only** — requires likeness & trademark license for commercial release |
| `drew_mcintyre.glb` | `raw_drew` | Drew McIntyre | 1.96 m | Original MPFB2 CC0 heavyweight mesh + original dark trunks/tartan accent/laced boots/heavy beard textures | **Private Prototype Only** — requires likeness & trademark license for commercial release |
| `gunther.glb` | `raw_gunther` | Gunther | 1.93 m | Original MPFB2 CC0 structured mesh + original matte black trunks/gold waist accent/classic high boots | **Private Prototype Only** — requires likeness & trademark license for commercial release |
| `sami_zayn.glb` | `raw_sami` | Sami Zayn | 1.85 m | Original MPFB2 CC0 mesh + original black/olive checkerboard/stripe tights & full ginger beard/hair | **Private Prototype Only** — requires likeness & trademark license for commercial release |
| `rhea_ripley.glb` | `raw_rhea` | Rhea Ripley | 1.73 m | Original MPFB2 CC0 sculpted athletic female mesh + original leather/stud gothic gear, dark eye/lip makeup & geometric sleeve ink | **Private Prototype Only** — requires likeness & trademark license for commercial release |
| `liv_morgan.glb` | `raw_liv` | Liv Morgan | 1.63 m | Original MPFB2 CC0 sculpted petite athletic female mesh + original pink/black/silver trim ring gear & blonde hair | **Private Prototype Only** — requires likeness & trademark license for commercial release |
| `sheamus.glb` | `raw_sheamus` | Sheamus | 1.93 m | Original MPFB2 CC0 heavy brawler mesh + original pale Celtic skin, ginger hair/beard & emerald-trimmed dark trunks | **Private Prototype Only** — requires likeness & trademark license for commercial release |
| `bron_breakker.glb` | `raw_bron` | Bron Breakker | 1.84 m | Original MPFB2 CC0 explosive powerhouse mesh + original black/teal/neon-lime athletic singlet & buzz-cut stubble | **Private Prototype Only** — requires likeness & trademark license for commercial release |
| `finn_balor.glb` | `raw_finn` | Finn Bálor | 1.80 m | Original MPFB2 CC0 lean athletic mesh + original dark purple/black gear & Demon-ready modular `finn_balor_Skin_Mat` slot | **Private Prototype Only** — requires likeness & trademark license for commercial release |
| `iyo_sky.glb` | `raw_iyo` | Iyo Sky | 1.58 m | Original MPFB2 CC0 agile athletic female mesh + original crimson/black/gold high-flyer gear & dark hair with subtle streaks | **Private Prototype Only** — requires likeness & trademark license for commercial release |
| `jey_uso.glb` | `raw_jey` | Jey Uso | 1.88 m | Original MPFB2 CC0 athletic mesh + original electric blue/black streetwear cargo ring pants, sneakers & geometric Polynesian-inspired ink | **Private Prototype Only** — requires likeness & trademark license for commercial release |
| `jd_mcdonagh.glb` | `raw_jd` | JD McDonagh | 1.78 m | Original MPFB2 CC0 lean technician mesh + original charcoal/purple/silver Judgment Day trunks & emerald accent | **Private Prototype Only** — requires likeness & trademark license for commercial release |
| `dominik_mysterio.glb` | `raw_dom` | Dominik Mysterio | 1.85 m | Original MPFB2 CC0 athletic high-flyer mesh + original black/violet/silver striped ring tights & geometric sleeve patterns | **Private Prototype Only** — requires likeness & trademark license for commercial release |
| `damian_priest.glb` | `raw_priest` | Damian Priest | 1.96 m | Original MPFB2 CC0 towering powerhouse mesh + original charcoal/crimson/silver leather-accented pants & geometric ink | **Private Prototype Only** — requires likeness & trademark license for commercial release |
| `bronson_reed.glb` | `raw_bronson` | Bronson Reed | 1.83 m | Original MPFB2 CC0 super-heavyweight mesh + original black/crimson/gold tsunami-wave singlet & shoulder ink | **Private Prototype Only** — requires likeness & trademark license for commercial release |
| `ludwig_kaiser.glb` | `raw_kaiser` | Ludwig Kaiser | 1.91 m | Original MPFB2 CC0 lean European technician mesh + original obsidian/crimson/gold Imperium trunks & high boots | **Private Prototype Only** — requires likeness & trademark license for commercial release |
| `chad_gable.glb` | `raw_gable` | Chad Gable | 1.73 m | Original MPFB2 CC0 compact Olympic technician mesh + original navy/crimson/white-gold amateur singlet & wrestling shoes | **Private Prototype Only** — requires likeness & trademark license for commercial release |
| `penta.glb` | `raw_penta` | Penta | 1.80 m | Original MPFB2 CC0 agile luchador mesh + original full black/white/gold Cero Miedo mask, compression top & gold-trimmed ring pants | **Private Prototype Only** — requires likeness, mask design & trademark license for commercial release |
| `ilja_dragunov.glb` | `raw_ilja` | Ilja Dragunov | 1.78 m | Original MPFB2 CC0 compact intense striker mesh + original deep burgundy/black/gold ring trunks & wrist tape | **Private Prototype Only** — requires likeness & trademark license for commercial release |
| `becky_lynch.glb` | `raw_becky` | Becky Lynch | 1.68 m | Original MPFB2 CC0 athletic female mesh + original copper-red hair & black/gold/amber tactical ring gear | **Private Prototype Only** — requires likeness & trademark license for commercial release |
| `lyra_valkyria.glb` | `raw_lyra` | Lyra Valkyria | 1.60 m | Original MPFB2 CC0 agile female mesh + original black/emerald/gold feather-motif bodysuit & dark brunette hair | **Private Prototype Only** — requires likeness & trademark license for commercial release |
| `raquel_rodriguez.glb` | `raw_raquel` | Raquel Rodriguez | 1.83 m | Original MPFB2 CC0 towering athletic female mesh + clean un-tattooed skin & original obsidian/magenta/gold Judgment Day gear | **Private Prototype Only** — requires likeness & trademark license for commercial release |
| `shayna_baszler.glb` | `raw_shayna` | Shayna Baszler | 1.70 m | Original MPFB2 CC0 athletic female MMA mesh + original matte charcoal/crimson fight-gear top, shorts & taped wrists | **Private Prototype Only** — requires likeness & trademark license for commercial release |
| `zoey_stark.glb` | `raw_zoey` | Zoey Stark | 1.70 m | Original MPFB2 CC0 athletic female striker mesh + original golden-blonde hair & black/silver/gold kinetic ring gear | **Private Prototype Only** — requires likeness & trademark license for commercial release |

---

## 4. Legacy / Pre-Existing Assets (Retained Unmodified)

| File | Status | Notes |
| --- | --- | --- |
| `john_cena_mixamo_rigged.fbx` | Retained (Source / Bind Pose) | Pre-existing 65-bone Mixamo auto-rigged untextured FBX preserved unmodified on disk; superseded in live gameplay by PBR-textured `john_cena.glb`. Private prototype only. |
| `john_cena_svr_2010_-_ps2.glb` | Unused / Reference Only | Pre-existing unrigged static PS2 game rip. **DO NOT ship commercially.** |
| `cm_punk_wwe_13_wii.glb` | Unused / Reference Only | Pre-existing unrigged static Wii game rip. **DO NOT ship commercially.** (Superseded in gameplay by clean MPFB2 `cm_punk.glb`.) |
| `untitled.glb` | Unused | Pre-existing unverified static mesh. |
