import type { WrestlerAnimState } from './wrestlerAnimationController';
import type { WrestlerArchetypeId } from './wrestlerArchetypes';
import type { RootMotionMode } from './mixamoClipAdapter';

export type ModelFormat = 'glb' | 'fbx';

export interface WrestlerModelClipSpec {
  id: string;
  state: WrestlerAnimState;
  label: string;
  sourceUrl: string;
  /** Optional named clip inside a multi-clip GLB animation pack (e.g. cc0_wrestling_pack.glb). */
  clipName?: string;
  trimStartSec?: number;
  trimEndSec?: number;
  loop?: boolean;
  returnToState?: WrestlerAnimState;
  /** Defaults to 'in_place'. Use 'paired_local' for dual-rig moves sharing a ring-center pair anchor. */
  rootMotionMode?: RootMotionMode;
}

export interface WrestlerModelSpec {
  wrestlerId: string;
  displayName: string;
  modelUrl: string;
  format: ModelFormat;
  targetHeightMeters: number;
  hipsBoneName?: string;
  yawOffsetRad?: number;
  /** Optional archetype hint for movement tempo scaling in live 3D matches. */
  archetype?: WrestlerArchetypeId;
  /** Optional custom clip list; defaults to DEFAULT_MIXAMO_CLIP_SET when omitted. */
  clips?: WrestlerModelClipSpec[];
}

export const CC0_WRESTLING_PACK_URL = '/models/animations/cc0/cc0_wrestling_pack.glb';

/**
 * Shared Mixamo + CC0 Quaternius animation library (7 Mixamo FBX clips + 28 retargeted
 * CC0 1.0 wrestling clips in a single compact 1.8 MB skeleton-only GLB pack).
 * Used as the default clip set for any Mixamo-rigged character registered below.
 */
export const DEFAULT_MIXAMO_CLIP_SET: readonly WrestlerModelClipSpec[] = [
  {
    id: 'idle',
    state: 'idle',
    label: 'Fighting Idle',
    sourceUrl: '/models/animations/FightingIdle_mixamo.fbx',
    trimStartSec: 0.45,
    trimEndSec: 6.2,
    loop: true,
  },
  {
    id: 'idle_neutral',
    state: 'idle',
    label: 'Standing Neutral Idle',
    sourceUrl: CC0_WRESTLING_PACK_URL,
    clipName: 'cc0_idle_neutral',
    loop: true,
  },
  {
    id: 'mic_talk',
    state: 'idle',
    label: 'In-Ring Promo Mic Talk',
    sourceUrl: CC0_WRESTLING_PACK_URL,
    clipName: 'cc0_mic_talk',
    loop: true,
  },
  {
    id: 'stance',
    state: 'stance',
    label: 'Combat Stance',
    sourceUrl: '/models/animations/FightingIdle_mixamo.fbx',
    trimStartSec: 10.0,
    trimEndSec: 16.0,
    loop: true,
  },
  {
    id: 'exhausted',
    state: 'exhausted',
    label: 'Exhausted Breath',
    sourceUrl: '/models/animations/FightingIdle_mixamo.fbx',
    trimStartSec: 2.4,
    trimEndSec: 7.4,
    loop: true,
  },
  {
    id: 'walk',
    state: 'move',
    label: 'Ring & Ramp Walk',
    sourceUrl: CC0_WRESTLING_PACK_URL,
    clipName: 'cc0_walk',
    loop: true,
  },
  {
    id: 'move',
    state: 'move',
    label: 'Ring Approach Jog',
    sourceUrl: CC0_WRESTLING_PACK_URL,
    clipName: 'cc0_jog',
    loop: true,
  },
  {
    id: 'sprint',
    state: 'move',
    label: 'Irish Whip Rope Sprint',
    sourceUrl: CC0_WRESTLING_PACK_URL,
    clipName: 'cc0_sprint',
    loop: true,
  },
  {
    id: 'circle',
    state: 'move',
    label: 'Ring Circling Footwork',
    sourceUrl: '/models/animations/ShadowBoxing_mixamo.fbx',
    trimStartSec: 0.45,
    trimEndSec: 6.2,
    loop: true,
  },
  {
    id: 'climb',
    state: 'move',
    label: 'Turnbuckle / Cage Climb',
    sourceUrl: CC0_WRESTLING_PACK_URL,
    clipName: 'cc0_turnbuckle_climb',
    loop: true,
  },
  {
    id: 'aerial_leap',
    state: 'move',
    label: 'Top-Rope Aerial Leap',
    sourceUrl: CC0_WRESTLING_PACK_URL,
    clipName: 'cc0_aerial_leap',
    loop: true,
  },
  {
    id: 'block',
    state: 'block',
    label: 'Defensive Guard Block',
    sourceUrl: CC0_WRESTLING_PACK_URL,
    clipName: 'cc0_guard_block',
    loop: false,
    returnToState: 'stance',
  },
  {
    id: 'strike_boxing',
    state: 'strike',
    label: 'Boxing Combo',
    sourceUrl: '/models/animations/Boxing_mixamo.fbx',
    trimStartSec: 0.42,
    trimEndSec: 2.35,
    loop: false,
    returnToState: 'stance',
  },
  {
    id: 'strike_hook',
    state: 'strike',
    label: 'Heavy Lariat / Clothesline Hook',
    sourceUrl: CC0_WRESTLING_PACK_URL,
    clipName: 'cc0_lariat_hook',
    loop: false,
    returnToState: 'stance',
  },
  {
    id: 'strike_front_kick',
    state: 'strike',
    label: 'Big Front Kick',
    sourceUrl: '/models/animations/BigFrontKick_mixamo.fbx',
    trimStartSec: 2.7,
    trimEndSec: 5.5,
    loop: false,
    returnToState: 'stance',
  },
  {
    id: 'strike_roundhouse',
    state: 'strike',
    label: 'Roundhouse / Superkick',
    sourceUrl: '/models/animations/RoundHouseKick_mixamo.fbx',
    trimStartSec: 6.3,
    trimEndSec: 9.6,
    loop: false,
    returnToState: 'stance',
  },
  {
    id: 'strike_jab',
    state: 'strike',
    label: 'Snap Forearm Jab',
    sourceUrl: CC0_WRESTLING_PACK_URL,
    clipName: 'cc0_punch_jab',
    loop: false,
    returnToState: 'stance',
  },
  {
    id: 'strike_cross',
    state: 'strike',
    label: 'Heavy Cross Punch',
    sourceUrl: CC0_WRESTLING_PACK_URL,
    clipName: 'cc0_punch_cross',
    loop: false,
    returnToState: 'stance',
  },
  {
    id: 'strike_tackle',
    state: 'strike',
    label: 'Powerhouse Shoulder Tackle / Spear',
    sourceUrl: CC0_WRESTLING_PACK_URL,
    clipName: 'cc0_shoulder_tackle',
    loop: false,
    returnToState: 'stance',
  },
  {
    id: 'grapple_lockup',
    state: 'grapple',
    label: 'Collar-and-Elbow Lockup',
    sourceUrl: CC0_WRESTLING_PACK_URL,
    clipName: 'cc0_collar_lockup',
    loop: true,
  },
  {
    id: 'grapple_scoop',
    state: 'grapple',
    label: 'Scoop / Suplex Lift',
    sourceUrl: CC0_WRESTLING_PACK_URL,
    clipName: 'cc0_scoop_lift',
    loop: false,
    returnToState: 'stance',
  },
  {
    id: 'grapple_carry',
    state: 'grapple',
    label: 'Powerbomb / Slam Hoist',
    sourceUrl: CC0_WRESTLING_PACK_URL,
    clipName: 'cc0_slam_carry',
    loop: true,
  },
  {
    id: 'grapple_throw',
    state: 'grapple',
    label: 'Irish Whip / Slam Throw',
    sourceUrl: CC0_WRESTLING_PACK_URL,
    clipName: 'cc0_whip_throw',
    loop: false,
    returnToState: 'stance',
  },
  {
    id: 'pin_cover',
    state: 'grapple',
    label: 'Kneeling Pin Cover / Submission Hold',
    sourceUrl: CC0_WRESTLING_PACK_URL,
    clipName: 'cc0_pin_submission',
    loop: true,
  },
  {
    id: 'grapple_crouch',
    state: 'grapple',
    label: 'Stalking Crouch / Low Grapple Base',
    sourceUrl: CC0_WRESTLING_PACK_URL,
    clipName: 'cc0_grapple_crouch',
    loop: true,
  },
  {
    id: 'react',
    state: 'react',
    label: 'Chest / Body Impact Sell',
    sourceUrl: CC0_WRESTLING_PACK_URL,
    clipName: 'cc0_hit_chest',
    loop: false,
    returnToState: 'stance',
  },
  {
    id: 'react_head',
    state: 'react',
    label: 'Head Impact Snap-Back',
    sourceUrl: CC0_WRESTLING_PACK_URL,
    clipName: 'cc0_hit_head',
    loop: false,
    returnToState: 'stance',
  },
  {
    id: 'stagger_back',
    state: 'react',
    label: 'Knockback Stagger Sell',
    sourceUrl: CC0_WRESTLING_PACK_URL,
    clipName: 'cc0_stagger_back',
    loop: false,
    returnToState: 'stance',
  },
  {
    id: 'knockdown',
    state: 'knockdown',
    label: 'Mat Knockdown Fall',
    sourceUrl: CC0_WRESTLING_PACK_URL,
    clipName: 'cc0_knockdown_fall',
    loop: false,
    returnToState: 'grounded',
  },
  {
    id: 'grounded',
    state: 'grounded',
    label: 'Grounded Mat Sell',
    sourceUrl: '/models/animations/KnockOut_Loser_mixamo.fbx',
    trimStartSec: 13.6,
    trimEndSec: 15.2,
    loop: true,
  },
  {
    id: 'rope_crawl',
    state: 'grounded',
    label: 'Rope Escape Crawl',
    sourceUrl: CC0_WRESTLING_PACK_URL,
    clipName: 'cc0_rope_crawl',
    loop: true,
  },
  {
    id: 'mat_roll',
    state: 'recovery',
    label: 'Tactical Ring Roll',
    sourceUrl: CC0_WRESTLING_PACK_URL,
    clipName: 'cc0_mat_roll',
    loop: false,
    returnToState: 'stance',
  },
  {
    id: 'recovery',
    state: 'recovery',
    label: 'Kickout & Mat Get-Up Recovery',
    sourceUrl: CC0_WRESTLING_PACK_URL,
    clipName: 'cc0_getup_recovery',
    loop: false,
    returnToState: 'stance',
  },
  {
    id: 'defeat',
    state: 'defeat',
    label: 'Match Defeat Down',
    sourceUrl: '/models/animations/KnockOut_Loser_mixamo.fbx',
    trimStartSec: 11.4,
    trimEndSec: 15.2,
    loop: false,
  },
  {
    id: 'taunt',
    state: 'taunt',
    label: 'Crowd Callout Taunt',
    sourceUrl: CC0_WRESTLING_PACK_URL,
    clipName: 'cc0_taunt_crowd',
    loop: false,
    returnToState: 'stance',
  },
  {
    id: 'taunt_confident',
    state: 'taunt',
    label: 'Confident Arms-Folded Taunt',
    sourceUrl: CC0_WRESTLING_PACK_URL,
    clipName: 'cc0_taunt_confident',
    loop: true,
  },
  {
    id: 'victory',
    state: 'victory',
    label: 'Victory Celebration',
    sourceUrl: '/models/animations/KnockOut_Winner_mixamo.fbx',
    trimStartSec: 0.45,
    loop: true,
  },
  {
    id: 'victory_chant',
    state: 'victory',
    label: 'Victory Crowd Chant',
    sourceUrl: CC0_WRESTLING_PACK_URL,
    clipName: 'cc0_victory_chant',
    loop: true,
  },
  // --- Phase 2 Paired Prototype Wrestling Moves (Original Dual-Rig Pack, paired_local) ---
  {
    id: 'gts_attacker',
    state: 'grapple',
    label: 'GTS (Attacker)',
    sourceUrl: '/models/animations/wrestling/booker_wrestling_moves_pack.glb',
    clipName: 'gts_attacker',
    loop: false,
    rootMotionMode: 'paired_local',
  },
  {
    id: 'gts_defender',
    state: 'knockdown',
    label: 'GTS (Defender)',
    sourceUrl: '/models/animations/wrestling/booker_wrestling_moves_pack.glb',
    clipName: 'gts_defender',
    loop: false,
    rootMotionMode: 'paired_local',
  },
  {
    id: 'attitude_adjustment_attacker',
    state: 'grapple',
    label: 'Attitude Adjustment (Attacker)',
    sourceUrl: '/models/animations/wrestling/booker_wrestling_moves_pack.glb',
    clipName: 'attitude_adjustment_attacker',
    loop: false,
    rootMotionMode: 'paired_local',
  },
  {
    id: 'attitude_adjustment_defender',
    state: 'knockdown',
    label: 'Attitude Adjustment (Defender)',
    sourceUrl: '/models/animations/wrestling/booker_wrestling_moves_pack.glb',
    clipName: 'attitude_adjustment_defender',
    loop: false,
    rootMotionMode: 'paired_local',
  },
  {
    id: 'german_suplex_attacker',
    state: 'grapple',
    label: 'German Suplex (Attacker)',
    sourceUrl: '/models/animations/wrestling/booker_wrestling_moves_pack.glb',
    clipName: 'german_suplex_attacker',
    loop: false,
    rootMotionMode: 'paired_local',
  },
  {
    id: 'german_suplex_defender',
    state: 'knockdown',
    label: 'German Suplex (Defender)',
    sourceUrl: '/models/animations/wrestling/booker_wrestling_moves_pack.glb',
    clipName: 'german_suplex_defender',
    loop: false,
    rootMotionMode: 'paired_local',
  },
];

/**
 * Character-agnostic registry of rigged 3D wrestler models.
 * Only register models that actually possess a compatible skeleton and exist under public/models/.
 * Unregistered wrestlers automatically fall back to the procedural SkinnedMesh WrestlerRig.
 */
const registry = new Map<string, WrestlerModelSpec>();

export function registerWrestlerModel(spec: WrestlerModelSpec): void {
  registry.set(spec.wrestlerId, { ...spec });
}

export function unregisterWrestlerModel(wrestlerId: string): boolean {
  return registry.delete(wrestlerId);
}

export function getWrestlerModelSpec(wrestlerId: string): WrestlerModelSpec | null {
  return registry.get(wrestlerId) ?? null;
}

export function listRegisteredWrestlerModels(): WrestlerModelSpec[] {
  return Array.from(registry.values());
}

export function resolveWrestlerClips(spec: WrestlerModelSpec): readonly WrestlerModelClipSpec[] {
  return spec.clips && spec.clips.length > 0 ? spec.clips : DEFAULT_MIXAMO_CLIP_SET;
}

export function resetWrestlerModelRegistryForTest(): void {
  registry.clear();
}

// --- Upgraded PBR-textured John Cena GLB (preserved 65-bone Mixamo skeleton) ---
registerWrestlerModel({
  wrestlerId: 'raw_cena',
  displayName: 'John Cena',
  modelUrl: '/models/characters/john_cena.glb',
  format: 'glb',
  targetHeightMeters: 1.94,
  hipsBoneName: 'mixamorigHips',
  archetype: 'heavyweight_powerhouse',
});
registerWrestlerModel({
  wrestlerId: 'demo_john_cena_fbx',
  displayName: 'John Cena (Mixamo Rig)',
  modelUrl: '/models/characters/john_cena.glb',
  format: 'glb',
  targetHeightMeters: 1.94,
  hipsBoneName: 'mixamorigHips',
  archetype: 'heavyweight_powerhouse',
});

// --- 5 Original Custom 3D Wrestlers (CC0 MPFB2 + Original PBR Textures, 52-bone Mixamo Rig) ---
registerWrestlerModel({
  wrestlerId: 'orig_titan_korrigan',
  displayName: 'Titan Korrigan',
  modelUrl: '/models/characters/titan_korrigan.glb',
  format: 'glb',
  targetHeightMeters: 1.95,
  hipsBoneName: 'mixamorigHips',
  archetype: 'heavyweight_powerhouse',
});
registerWrestlerModel({
  wrestlerId: 'orig_cole_mercer',
  displayName: 'Cole Mercer',
  modelUrl: '/models/characters/cole_mercer.glb',
  format: 'glb',
  targetHeightMeters: 1.85,
  hipsBoneName: 'mixamorigHips',
  archetype: 'athletic_all_rounder',
});
registerWrestlerModel({
  wrestlerId: 'orig_kairo_vex',
  displayName: 'Kairo Vex',
  modelUrl: '/models/characters/kairo_vex.glb',
  format: 'glb',
  targetHeightMeters: 1.78,
  hipsBoneName: 'mixamorigHips',
  archetype: 'high_flyer',
});
registerWrestlerModel({
  wrestlerId: 'orig_viktor_kowalski',
  displayName: 'Viktor Kowalski',
  modelUrl: '/models/characters/viktor_kowalski.glb',
  format: 'glb',
  targetHeightMeters: 1.83,
  hipsBoneName: 'mixamorigHips',
  archetype: 'technical_wrestler',
});
registerWrestlerModel({
  wrestlerId: 'orig_brokk_stonewall',
  displayName: 'Brokk Stonewall',
  modelUrl: '/models/characters/brokk_stonewall.glb',
  format: 'glb',
  targetHeightMeters: 2.05,
  hipsBoneName: 'mixamorigHips',
  archetype: 'giant',
});

// --- 28 Private Development WWE Wrestler Prototypes (Clean MPFB2 CC0 Meshes, 52-bone Mixamo Rig) ---
// NOTE: Private development prototypes only; see public/models/LICENSES.md for IP/likeness notices.
registerWrestlerModel({
  wrestlerId: 'raw_seth',
  displayName: 'Seth Rollins',
  modelUrl: '/models/characters/seth_rollins.glb',
  format: 'glb',
  targetHeightMeters: 1.86,
  hipsBoneName: 'mixamorigHips',
  archetype: 'athletic_all_rounder',
});
registerWrestlerModel({
  wrestlerId: 'sd_cody',
  displayName: 'Cody Rhodes',
  modelUrl: '/models/characters/cody_rhodes.glb',
  format: 'glb',
  targetHeightMeters: 1.88,
  hipsBoneName: 'mixamorigHips',
  archetype: 'athletic_all_rounder',
});
registerWrestlerModel({
  wrestlerId: 'sd_roman',
  displayName: 'Roman Reigns',
  modelUrl: '/models/characters/roman_reigns.glb',
  format: 'glb',
  targetHeightMeters: 1.91,
  hipsBoneName: 'mixamorigHips',
  archetype: 'heavyweight_powerhouse',
});
registerWrestlerModel({
  wrestlerId: 'raw_punk',
  displayName: 'CM Punk',
  modelUrl: '/models/characters/cm_punk.glb',
  format: 'glb',
  targetHeightMeters: 1.87,
  hipsBoneName: 'mixamorigHips',
  archetype: 'brawler',
});
registerWrestlerModel({
  wrestlerId: 'sd_orton',
  displayName: 'Randy Orton',
  modelUrl: '/models/characters/randy_orton.glb',
  format: 'glb',
  targetHeightMeters: 1.96,
  hipsBoneName: 'mixamorigHips',
  archetype: 'technical_wrestler',
});
registerWrestlerModel({
  wrestlerId: 'raw_drew',
  displayName: 'Drew McIntyre',
  modelUrl: '/models/characters/drew_mcintyre.glb',
  format: 'glb',
  targetHeightMeters: 1.96,
  hipsBoneName: 'mixamorigHips',
  archetype: 'heavyweight_powerhouse',
});
registerWrestlerModel({
  wrestlerId: 'raw_gunther',
  displayName: 'Gunther',
  modelUrl: '/models/characters/gunther.glb',
  format: 'glb',
  targetHeightMeters: 1.93,
  hipsBoneName: 'mixamorigHips',
  archetype: 'heavyweight_powerhouse',
});
registerWrestlerModel({
  wrestlerId: 'raw_sami',
  displayName: 'Sami Zayn',
  modelUrl: '/models/characters/sami_zayn.glb',
  format: 'glb',
  targetHeightMeters: 1.85,
  hipsBoneName: 'mixamorigHips',
  archetype: 'technical_wrestler',
});
registerWrestlerModel({
  wrestlerId: 'raw_rhea',
  displayName: 'Rhea Ripley',
  modelUrl: '/models/characters/rhea_ripley.glb',
  format: 'glb',
  targetHeightMeters: 1.73,
  hipsBoneName: 'mixamorigHips',
  archetype: 'heavyweight_powerhouse',
});
registerWrestlerModel({
  wrestlerId: 'raw_liv',
  displayName: 'Liv Morgan',
  modelUrl: '/models/characters/liv_morgan.glb',
  format: 'glb',
  targetHeightMeters: 1.63,
  hipsBoneName: 'mixamorigHips',
  archetype: 'athletic_all_rounder',
});
registerWrestlerModel({
  wrestlerId: 'raw_sheamus',
  displayName: 'Sheamus',
  modelUrl: '/models/characters/sheamus.glb',
  format: 'glb',
  targetHeightMeters: 1.93,
  hipsBoneName: 'mixamorigHips',
  archetype: 'brawler',
});
registerWrestlerModel({
  wrestlerId: 'raw_bron',
  displayName: 'Bron Breakker',
  modelUrl: '/models/characters/bron_breakker.glb',
  format: 'glb',
  targetHeightMeters: 1.84,
  hipsBoneName: 'mixamorigHips',
  archetype: 'heavyweight_powerhouse',
});
registerWrestlerModel({
  wrestlerId: 'raw_finn',
  displayName: 'Finn Balor',
  modelUrl: '/models/characters/finn_balor.glb',
  format: 'glb',
  targetHeightMeters: 1.80,
  hipsBoneName: 'mixamorigHips',
  archetype: 'technical_wrestler',
});
registerWrestlerModel({
  wrestlerId: 'raw_iyo',
  displayName: 'Iyo Sky',
  modelUrl: '/models/characters/iyo_sky.glb',
  format: 'glb',
  targetHeightMeters: 1.58,
  hipsBoneName: 'mixamorigHips',
  archetype: 'high_flyer',
});
registerWrestlerModel({
  wrestlerId: 'raw_jey',
  displayName: 'Jey Uso',
  modelUrl: '/models/characters/jey_uso.glb',
  format: 'glb',
  targetHeightMeters: 1.88,
  hipsBoneName: 'mixamorigHips',
  archetype: 'athletic_all_rounder',
});
// --- Remaining 13 RAW Superstars (Completing 26/26 RAW 3D Rigged Roster) ---
registerWrestlerModel({
  wrestlerId: 'raw_jd',
  displayName: 'JD McDonagh',
  modelUrl: '/models/characters/jd_mcdonagh.glb',
  format: 'glb',
  targetHeightMeters: 1.78,
  hipsBoneName: 'mixamorigHips',
  archetype: 'technical_wrestler',
});
registerWrestlerModel({
  wrestlerId: 'raw_dom',
  displayName: 'Dominik Mysterio',
  modelUrl: '/models/characters/dominik_mysterio.glb',
  format: 'glb',
  targetHeightMeters: 1.85,
  hipsBoneName: 'mixamorigHips',
  archetype: 'high_flyer',
});
registerWrestlerModel({
  wrestlerId: 'raw_priest',
  displayName: 'Damian Priest',
  modelUrl: '/models/characters/damian_priest.glb',
  format: 'glb',
  targetHeightMeters: 1.96,
  hipsBoneName: 'mixamorigHips',
  archetype: 'heavyweight_powerhouse',
});
registerWrestlerModel({
  wrestlerId: 'raw_bronson',
  displayName: 'Bronson Reed',
  modelUrl: '/models/characters/bronson_reed.glb',
  format: 'glb',
  targetHeightMeters: 1.83,
  hipsBoneName: 'mixamorigHips',
  archetype: 'heavyweight_powerhouse',
});
registerWrestlerModel({
  wrestlerId: 'raw_kaiser',
  displayName: 'Ludwig Kaiser',
  modelUrl: '/models/characters/ludwig_kaiser.glb',
  format: 'glb',
  targetHeightMeters: 1.91,
  hipsBoneName: 'mixamorigHips',
  archetype: 'technical_wrestler',
});
registerWrestlerModel({
  wrestlerId: 'raw_gable',
  displayName: 'Chad Gable',
  modelUrl: '/models/characters/chad_gable.glb',
  format: 'glb',
  targetHeightMeters: 1.73,
  hipsBoneName: 'mixamorigHips',
  archetype: 'technical_wrestler',
});
registerWrestlerModel({
  wrestlerId: 'raw_penta',
  displayName: 'Penta',
  modelUrl: '/models/characters/penta.glb',
  format: 'glb',
  targetHeightMeters: 1.80,
  hipsBoneName: 'mixamorigHips',
  archetype: 'high_flyer',
});
registerWrestlerModel({
  wrestlerId: 'raw_ilja',
  displayName: 'Ilja Dragunov',
  modelUrl: '/models/characters/ilja_dragunov.glb',
  format: 'glb',
  targetHeightMeters: 1.78,
  hipsBoneName: 'mixamorigHips',
  archetype: 'brawler',
});
registerWrestlerModel({
  wrestlerId: 'raw_becky',
  displayName: 'Becky Lynch',
  modelUrl: '/models/characters/becky_lynch.glb',
  format: 'glb',
  targetHeightMeters: 1.68,
  hipsBoneName: 'mixamorigHips',
  archetype: 'brawler',
});
registerWrestlerModel({
  wrestlerId: 'raw_lyra',
  displayName: 'Lyra Valkyria',
  modelUrl: '/models/characters/lyra_valkyria.glb',
  format: 'glb',
  targetHeightMeters: 1.60,
  hipsBoneName: 'mixamorigHips',
  archetype: 'high_flyer',
});
registerWrestlerModel({
  wrestlerId: 'raw_raquel',
  displayName: 'Raquel Rodriguez',
  modelUrl: '/models/characters/raquel_rodriguez.glb',
  format: 'glb',
  targetHeightMeters: 1.83,
  hipsBoneName: 'mixamorigHips',
  archetype: 'heavyweight_powerhouse',
});
registerWrestlerModel({
  wrestlerId: 'raw_shayna',
  displayName: 'Shayna Baszler',
  modelUrl: '/models/characters/shayna_baszler.glb',
  format: 'glb',
  targetHeightMeters: 1.70,
  hipsBoneName: 'mixamorigHips',
  archetype: 'technical_wrestler',
});
registerWrestlerModel({
  wrestlerId: 'raw_zoey',
  displayName: 'Zoey Stark',
  modelUrl: '/models/characters/zoey_stark.glb',
  format: 'glb',
  targetHeightMeters: 1.70,
  hipsBoneName: 'mixamorigHips',
  archetype: 'athletic_all_rounder',
});

