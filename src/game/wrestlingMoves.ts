import type { ActiveCameraAngle, WrestlerPoseId } from './arena3dDirector';
import type { WrestlingStyle } from './types';

export const BOOKER_WRESTLING_MOVES_PACK_URL =
  '/models/animations/wrestling/booker_wrestling_moves_pack.glb';

export type WrestlingMoveTier = 'grapple' | 'strike' | 'slam' | 'signature' | 'finisher';

/**
 * Separates reusable animation-library moves (`general`) from wrestler-specific
 * signature finishers (`signature`) so adding an animation clip never makes a
 * wrestler's signature finisher universally available across the roster.
 */
export type WrestlingMoveOwnership = 'general' | 'signature';

export type WrestlingMoveId =
  // Phase 3 validated baseline (3 moves)
  | 'gts'
  | 'attitude_adjustment'
  | 'german_suplex'
  // Phase 4 — Basic wrestling movements (6 moves)
  | 'collar_elbow_tieup'
  | 'wrist_lock'
  | 'arm_drag'
  | 'hip_toss'
  | 'snapmare'
  | 'back_body_drop'
  // Phase 4 — Strikes & attacks (4 moves)
  | 'running_clothesline'
  | 'superkick'
  | 'spinning_back_elbow'
  | 'spear'
  // Phase 4 — Advanced grappling & slams (4 moves)
  | 'ddt'
  | 'spinebuster'
  | 'chokeslam'
  | 'powerbomb'
  // Phase 4 — High-impact signature moves (3 moves, classified general/reusable)
  | 'rko'
  | 'pedigree'
  | 'tombstone_piledriver';

export interface WrestlingMoveSpec {
  id: WrestlingMoveId;
  name: string;
  shortLabel: string;
  tier: WrestlingMoveTier;
  ownership: WrestlingMoveOwnership;
  /** When ownership === 'signature', only these wrestler IDs may perform the move. */
  ownerWrestlerIds?: readonly string[];
  /** Preferred styles for automatic match-choreography selection (general moves). */
  preferredStyles?: readonly WrestlingStyle[];
  durationSec: number;
  impactSec: number;
  attackerClipId: string;
  defenderClipId: string;
  /** Time intervals [startSec, endSec] where attacker may leave the ring mat. */
  airborneWindowsAttacker: readonly (readonly [number, number])[];
  /** Time intervals [startSec, endSec] where defender is lifted/airborne above the mat. */
  airborneWindowsDefender: readonly (readonly [number, number])[];
  /** True for high-elevation lifts/throws so camera framing gives extra vertical headroom. */
  highAirborneFraming?: boolean;
  cameraAngle: ActiveCameraAngle;
  spotLabelSetup: string;
  spotLabelImpact: string;
  spotLabelSell: string;
  fallbackAttackerSetupPose: WrestlerPoseId;
  fallbackAttackerImpactPose: WrestlerPoseId;
  fallbackDefenderSetupPose: WrestlerPoseId;
  fallbackDefenderImpactPose: WrestlerPoseId;
}

/**
 * Complete 20-move dual-rig paired wrestling animation library
 * (3 Phase 3 baseline moves + 17 Phase 4 moves = 40 skeletal clips).
 */
export const WRESTLING_MOVES: Record<WrestlingMoveId, WrestlingMoveSpec> = {
  // --- Phase 3 Baseline ---
  gts: {
    id: 'gts',
    name: 'GTS',
    shortLabel: 'GTS',
    tier: 'finisher',
    ownership: 'signature',
    ownerWrestlerIds: ['raw_punk'],
    durationSec: 3.8,
    impactSec: 2.18,
    attackerClipId: 'gts_attacker',
    defenderClipId: 'gts_defender',
    airborneWindowsAttacker: [],
    airborneWindowsDefender: [[0.55, 2.74]],
    highAirborneFraming: true,
    cameraAngle: 'hard_cam',
    spotLabelSetup: 'SETTING UP GO TO SLEEP!',
    spotLabelImpact: 'GO TO SLEEP!!',
    spotLabelSell: 'GO TO SLEEP!!',
    fallbackAttackerSetupPose: 'powerbomb_lift',
    fallbackAttackerImpactPose: 'superkick',
    fallbackDefenderSetupPose: 'lifted_victim',
    fallbackDefenderImpactPose: 'mat_sell',
  },
  attitude_adjustment: {
    id: 'attitude_adjustment',
    name: 'Attitude Adjustment',
    shortLabel: 'AA',
    tier: 'finisher',
    ownership: 'signature',
    ownerWrestlerIds: ['raw_cena', 'demo_john_cena_fbx'],
    durationSec: 4.0,
    impactSec: 2.65,
    attackerClipId: 'attitude_adjustment_attacker',
    defenderClipId: 'attitude_adjustment_defender',
    airborneWindowsAttacker: [],
    airborneWindowsDefender: [[0.65, 2.65]],
    highAirborneFraming: true,
    cameraAngle: 'hard_cam',
    spotLabelSetup: 'SETTING UP ATTITUDE ADJUSTMENT!',
    spotLabelImpact: 'ATTITUDE ADJUSTMENT!!',
    spotLabelSell: 'ATTITUDE ADJUSTMENT!!',
    fallbackAttackerSetupPose: 'powerbomb_lift',
    fallbackAttackerImpactPose: 'powerbomb_slam',
    fallbackDefenderSetupPose: 'lifted_victim',
    fallbackDefenderImpactPose: 'mat_sell',
  },
  german_suplex: {
    id: 'german_suplex',
    name: 'German Suplex',
    shortLabel: 'German Suplex',
    tier: 'slam',
    ownership: 'general',
    preferredStyles: ['Technician', 'Powerhouse', 'Brawler'],
    durationSec: 3.6,
    impactSec: 2.0,
    attackerClipId: 'german_suplex_attacker',
    defenderClipId: 'german_suplex_defender',
    airborneWindowsAttacker: [],
    airborneWindowsDefender: [[1.2, 2.02]],
    highAirborneFraming: true,
    cameraAngle: 'hard_cam',
    spotLabelSetup: 'LOCKING GERMAN SUPLEX!',
    spotLabelImpact: 'GERMAN SUPLEX!!',
    spotLabelSell: 'GERMAN SUPLEX!!',
    fallbackAttackerSetupPose: 'suplex_lift',
    fallbackAttackerImpactPose: 'suplex_slam',
    fallbackDefenderSetupPose: 'lifted_victim',
    fallbackDefenderImpactPose: 'mat_sell',
  },

  // --- Phase 4: Basic Wrestling Movements ---
  collar_elbow_tieup: {
    id: 'collar_elbow_tieup',
    name: 'Collar-and-Elbow Tie-Up',
    shortLabel: 'Tie-Up',
    tier: 'grapple',
    ownership: 'general',
    preferredStyles: ['Technician', 'Brawler', 'Powerhouse', 'Showman'],
    durationSec: 2.8,
    impactSec: 1.35,
    attackerClipId: 'collar_elbow_tieup_attacker',
    defenderClipId: 'collar_elbow_tieup_defender',
    airborneWindowsAttacker: [],
    airborneWindowsDefender: [],
    cameraAngle: 'hard_cam',
    spotLabelSetup: 'COLLAR-AND-ELBOW TIE-UP!',
    spotLabelImpact: 'BATTLING FOR LEVERAGE!',
    spotLabelSell: 'SEPARATION IN THE CENTER!',
    fallbackAttackerSetupPose: 'lockup',
    fallbackAttackerImpactPose: 'lockup',
    fallbackDefenderSetupPose: 'lockup',
    fallbackDefenderImpactPose: 'stagger_hit',
  },
  wrist_lock: {
    id: 'wrist_lock',
    name: 'Wrist Lock',
    shortLabel: 'Wrist Lock',
    tier: 'grapple',
    ownership: 'general',
    preferredStyles: ['Technician', 'High Flyer', 'Showman'],
    durationSec: 2.9,
    impactSec: 1.45,
    attackerClipId: 'wrist_lock_attacker',
    defenderClipId: 'wrist_lock_defender',
    airborneWindowsAttacker: [],
    airborneWindowsDefender: [],
    cameraAngle: 'hard_cam',
    spotLabelSetup: 'CINCHING THE WRIST LOCK!',
    spotLabelImpact: 'WRENCHING THE WRIST LOCK!',
    spotLabelSell: 'TECHNICAL ARM CONTROL!',
    fallbackAttackerSetupPose: 'lockup',
    fallbackAttackerImpactPose: 'submission_hold',
    fallbackDefenderSetupPose: 'lockup',
    fallbackDefenderImpactPose: 'stagger_hit',
  },
  arm_drag: {
    id: 'arm_drag',
    name: 'Arm Drag',
    shortLabel: 'Arm Drag',
    tier: 'grapple',
    ownership: 'general',
    preferredStyles: ['High Flyer', 'Technician', 'Showman'],
    durationSec: 2.7,
    impactSec: 1.48,
    attackerClipId: 'arm_drag_attacker',
    defenderClipId: 'arm_drag_defender',
    airborneWindowsAttacker: [],
    airborneWindowsDefender: [[0.92, 1.48]],
    cameraAngle: 'hard_cam',
    spotLabelSetup: 'HOOKING THE ARM!',
    spotLabelImpact: 'CRISP ARM DRAG!!',
    spotLabelSell: 'ARM DRAG TAKEDOWN!',
    fallbackAttackerSetupPose: 'lockup',
    fallbackAttackerImpactPose: 'suplex_slam',
    fallbackDefenderSetupPose: 'stagger_hit',
    fallbackDefenderImpactPose: 'mat_sell',
  },
  hip_toss: {
    id: 'hip_toss',
    name: 'Hip Toss',
    shortLabel: 'Hip Toss',
    tier: 'grapple',
    ownership: 'general',
    preferredStyles: ['Technician', 'Brawler', 'Showman', 'Powerhouse'],
    durationSec: 2.9,
    impactSec: 1.62,
    attackerClipId: 'hip_toss_attacker',
    defenderClipId: 'hip_toss_defender',
    airborneWindowsAttacker: [],
    airborneWindowsDefender: [[1.05, 1.62]],
    highAirborneFraming: true,
    cameraAngle: 'hard_cam',
    spotLabelSetup: 'STEPPING INTO THE HIP TOSS!',
    spotLabelImpact: 'HIGH-ANGLE HIP TOSS!!',
    spotLabelSell: 'HIP TOSS TO THE CANVAS!',
    fallbackAttackerSetupPose: 'lockup',
    fallbackAttackerImpactPose: 'suplex_slam',
    fallbackDefenderSetupPose: 'lifted_victim',
    fallbackDefenderImpactPose: 'mat_sell',
  },
  snapmare: {
    id: 'snapmare',
    name: 'Snapmare',
    shortLabel: 'Snapmare',
    tier: 'grapple',
    ownership: 'general',
    preferredStyles: ['Technician', 'High Flyer', 'Striker'],
    durationSec: 2.5,
    impactSec: 1.28,
    attackerClipId: 'snapmare_attacker',
    defenderClipId: 'snapmare_defender',
    airborneWindowsAttacker: [],
    airborneWindowsDefender: [[0.82, 1.28]],
    cameraAngle: 'hard_cam',
    spotLabelSetup: 'HEADLOCK TAKEOVER!',
    spotLabelImpact: 'QUICK SNAPMARE!!',
    spotLabelSell: 'SNAPMARE TAKEDOWN!',
    fallbackAttackerSetupPose: 'lockup',
    fallbackAttackerImpactPose: 'suplex_slam',
    fallbackDefenderSetupPose: 'stagger_hit',
    fallbackDefenderImpactPose: 'mat_sell',
  },
  back_body_drop: {
    id: 'back_body_drop',
    name: 'Back Body Drop',
    shortLabel: 'Back Body Drop',
    tier: 'grapple',
    ownership: 'general',
    preferredStyles: ['Powerhouse', 'Brawler', 'Showman'],
    durationSec: 3.1,
    impactSec: 1.8,
    attackerClipId: 'back_body_drop_attacker',
    defenderClipId: 'back_body_drop_defender',
    airborneWindowsAttacker: [],
    airborneWindowsDefender: [[0.95, 1.8]],
    highAirborneFraming: true,
    cameraAngle: 'hard_cam',
    spotLabelSetup: 'SETTING FOR A BACK BODY DROP!',
    spotLabelImpact: 'HUGE BACK BODY DROP!!',
    spotLabelSell: 'BACK BODY DROP!',
    fallbackAttackerSetupPose: 'lockup',
    fallbackAttackerImpactPose: 'powerbomb_slam',
    fallbackDefenderSetupPose: 'lifted_victim',
    fallbackDefenderImpactPose: 'mat_sell',
  },

  // --- Phase 4: Strikes & Attacks ---
  running_clothesline: {
    id: 'running_clothesline',
    name: 'Running Clothesline',
    shortLabel: 'Clothesline',
    tier: 'strike',
    ownership: 'general',
    preferredStyles: ['Brawler', 'Powerhouse', 'Showman'],
    durationSec: 2.6,
    impactSec: 1.12,
    attackerClipId: 'running_clothesline_attacker',
    defenderClipId: 'running_clothesline_defender',
    airborneWindowsAttacker: [],
    airborneWindowsDefender: [[1.14, 1.62]],
    cameraAngle: 'hard_cam',
    spotLabelSetup: 'CHARGING IN FOR A LARIAT!',
    spotLabelImpact: 'RUNNING CLOTHESLINE!!',
    spotLabelSell: 'TURNS THEM INSIDE OUT!',
    fallbackAttackerSetupPose: 'irish_whip_run',
    fallbackAttackerImpactPose: 'clothesline',
    fallbackDefenderSetupPose: 'ready_stance',
    fallbackDefenderImpactPose: 'mat_sell',
  },
  superkick: {
    id: 'superkick',
    name: 'Superkick',
    shortLabel: 'Superkick',
    tier: 'strike',
    ownership: 'general',
    preferredStyles: ['Striker', 'High Flyer', 'Showman'],
    durationSec: 2.5,
    impactSec: 1.02,
    attackerClipId: 'superkick_attacker',
    defenderClipId: 'superkick_defender',
    airborneWindowsAttacker: [],
    airborneWindowsDefender: [],
    cameraAngle: 'hard_cam',
    spotLabelSetup: 'TUNING UP THE SUPERKICK!',
    spotLabelImpact: 'SUPERKICK RIGHT ON THE JAW!!',
    spotLabelSell: 'SUPERKICK CONNECTS!',
    fallbackAttackerSetupPose: 'strike_windup',
    fallbackAttackerImpactPose: 'superkick',
    fallbackDefenderSetupPose: 'ready_stance',
    fallbackDefenderImpactPose: 'mat_sell',
  },
  spinning_back_elbow: {
    id: 'spinning_back_elbow',
    name: 'Spinning Back Elbow',
    shortLabel: 'Back Elbow',
    tier: 'strike',
    ownership: 'general',
    preferredStyles: ['Striker', 'High Flyer', 'Brawler'],
    durationSec: 2.6,
    impactSec: 1.15,
    attackerClipId: 'spinning_back_elbow_attacker',
    defenderClipId: 'spinning_back_elbow_defender',
    airborneWindowsAttacker: [],
    airborneWindowsDefender: [],
    cameraAngle: 'hard_cam',
    spotLabelSetup: 'SPINNING INTO POSITION!',
    spotLabelImpact: 'SPINNING BACK ELBOW!!',
    spotLabelSell: 'ELBOW ROCKS THE JAW!',
    fallbackAttackerSetupPose: 'strike_windup',
    fallbackAttackerImpactPose: 'strike_hit',
    fallbackDefenderSetupPose: 'ready_stance',
    fallbackDefenderImpactPose: 'mat_sell',
  },
  spear: {
    id: 'spear',
    name: 'Spear',
    shortLabel: 'Spear',
    tier: 'strike',
    ownership: 'general',
    preferredStyles: ['Powerhouse', 'Brawler'],
    durationSec: 3.0,
    impactSec: 1.22,
    attackerClipId: 'spear_attacker',
    defenderClipId: 'spear_defender',
    airborneWindowsAttacker: [[1.06, 1.56]],
    airborneWindowsDefender: [[1.2, 1.58]],
    cameraAngle: 'hard_cam',
    spotLabelSetup: 'STALKING FOR THE SPEAR!',
    spotLabelImpact: 'EXPLOSIVE SPEAR!!',
    spotLabelSell: 'CUT IN HALF BY THE SPEAR!',
    fallbackAttackerSetupPose: 'irish_whip_run',
    fallbackAttackerImpactPose: 'spear_lunge',
    fallbackDefenderSetupPose: 'stagger_hit',
    fallbackDefenderImpactPose: 'mat_sell',
  },

  // --- Phase 4: Advanced Grappling & Slams ---
  ddt: {
    id: 'ddt',
    name: 'DDT',
    shortLabel: 'DDT',
    tier: 'slam',
    ownership: 'general',
    preferredStyles: ['Technician', 'Brawler', 'Striker', 'Showman'],
    durationSec: 3.2,
    impactSec: 1.68,
    attackerClipId: 'ddt_attacker',
    defenderClipId: 'ddt_defender',
    airborneWindowsAttacker: [[1.28, 1.66]],
    airborneWindowsDefender: [[1.36, 1.72]],
    cameraAngle: 'hard_cam',
    spotLabelSetup: 'LOCKING THE FRONT FACELOCK!',
    spotLabelImpact: 'SPIKE DDT!!',
    spotLabelSell: 'PLANTED WITH A DDT!',
    fallbackAttackerSetupPose: 'lockup',
    fallbackAttackerImpactPose: 'suplex_slam',
    fallbackDefenderSetupPose: 'stagger_hit',
    fallbackDefenderImpactPose: 'mat_sell',
  },
  spinebuster: {
    id: 'spinebuster',
    name: 'Spinebuster',
    shortLabel: 'Spinebuster',
    tier: 'slam',
    ownership: 'general',
    preferredStyles: ['Powerhouse', 'Brawler'],
    durationSec: 3.2,
    impactSec: 1.88,
    attackerClipId: 'spinebuster_attacker',
    defenderClipId: 'spinebuster_defender',
    airborneWindowsAttacker: [],
    airborneWindowsDefender: [[0.92, 1.88]],
    highAirborneFraming: true,
    cameraAngle: 'hard_cam',
    spotLabelSetup: 'HOISTING FOR A SPINEBUSTER!',
    spotLabelImpact: 'THUNDEROUS SPINEBUSTER!!',
    spotLabelSell: 'SPINEBUSTER SHAKES THE RING!',
    fallbackAttackerSetupPose: 'powerbomb_lift',
    fallbackAttackerImpactPose: 'powerbomb_slam',
    fallbackDefenderSetupPose: 'lifted_victim',
    fallbackDefenderImpactPose: 'mat_sell',
  },
  chokeslam: {
    id: 'chokeslam',
    name: 'Chokeslam',
    shortLabel: 'Chokeslam',
    tier: 'slam',
    ownership: 'general',
    preferredStyles: ['Powerhouse', 'Brawler'],
    durationSec: 3.5,
    impactSec: 2.18,
    attackerClipId: 'chokeslam_attacker',
    defenderClipId: 'chokeslam_defender',
    airborneWindowsAttacker: [],
    airborneWindowsDefender: [[1.18, 2.18]],
    highAirborneFraming: true,
    cameraAngle: 'hard_cam',
    spotLabelSetup: 'HAND AROUND THE THROAT!',
    spotLabelImpact: 'TOWERING CHOKESLAM!!',
    spotLabelSell: 'CHOKESLAM THROUGH THE CANVAS!',
    fallbackAttackerSetupPose: 'powerbomb_lift',
    fallbackAttackerImpactPose: 'powerbomb_slam',
    fallbackDefenderSetupPose: 'lifted_victim',
    fallbackDefenderImpactPose: 'mat_sell',
  },
  powerbomb: {
    id: 'powerbomb',
    name: 'Powerbomb',
    shortLabel: 'Powerbomb',
    tier: 'slam',
    ownership: 'general',
    preferredStyles: ['Powerhouse', 'Brawler', 'Technician'],
    durationSec: 3.8,
    impactSec: 2.52,
    attackerClipId: 'powerbomb_attacker',
    defenderClipId: 'powerbomb_defender',
    airborneWindowsAttacker: [],
    airborneWindowsDefender: [[0.98, 2.52]],
    highAirborneFraming: true,
    cameraAngle: 'hard_cam',
    spotLabelSetup: 'LIFTING FOR THE POWERBOMB!',
    spotLabelImpact: 'DEVASTATING POWERBOMB!!',
    spotLabelSell: 'POWERBOMB CONNECTS!',
    fallbackAttackerSetupPose: 'powerbomb_lift',
    fallbackAttackerImpactPose: 'powerbomb_slam',
    fallbackDefenderSetupPose: 'lifted_victim',
    fallbackDefenderImpactPose: 'mat_sell',
  },

  // --- Phase 4: High-Impact Signature Moves (classified general/reusable per Phase 4 spec) ---
  rko: {
    id: 'rko',
    name: 'RKO',
    shortLabel: 'RKO',
    tier: 'signature',
    ownership: 'general',
    preferredStyles: ['Showman', 'Striker', 'High Flyer', 'Technician'],
    durationSec: 3.0,
    impactSec: 1.36,
    attackerClipId: 'rko_attacker',
    defenderClipId: 'rko_defender',
    airborneWindowsAttacker: [[0.62, 1.36]],
    airborneWindowsDefender: [[1.06, 1.38]],
    highAirborneFraming: true,
    cameraAngle: 'hard_cam',
    spotLabelSetup: 'LEAPING FOR THE CUTTER!',
    spotLabelImpact: 'RKO OUTTA NOWHERE!!',
    spotLabelSell: 'RKO PLANTS THEM FLAT!',
    fallbackAttackerSetupPose: 'strike_windup',
    fallbackAttackerImpactPose: 'suplex_slam',
    fallbackDefenderSetupPose: 'ready_stance',
    fallbackDefenderImpactPose: 'mat_sell',
  },
  pedigree: {
    id: 'pedigree',
    name: 'Pedigree',
    shortLabel: 'Pedigree',
    tier: 'signature',
    ownership: 'general',
    preferredStyles: ['Brawler', 'Technician', 'Showman'],
    durationSec: 3.5,
    impactSec: 2.05,
    attackerClipId: 'pedigree_attacker',
    defenderClipId: 'pedigree_defender',
    airborneWindowsAttacker: [[1.42, 2.02]],
    airborneWindowsDefender: [[1.48, 2.05]],
    cameraAngle: 'hard_cam',
    spotLabelSetup: 'DOUBLE-UNDERHOOK LOCKED IN!',
    spotLabelImpact: 'PEDIGREE FACEBUSTER!!',
    spotLabelSell: 'DRIVEN FACE-FIRST WITH THE PEDIGREE!',
    fallbackAttackerSetupPose: 'lockup',
    fallbackAttackerImpactPose: 'suplex_slam',
    fallbackDefenderSetupPose: 'stagger_hit',
    fallbackDefenderImpactPose: 'mat_sell',
  },
  tombstone_piledriver: {
    id: 'tombstone_piledriver',
    name: 'Tombstone Piledriver',
    shortLabel: 'Tombstone',
    tier: 'signature',
    ownership: 'general',
    preferredStyles: ['Powerhouse', 'Brawler'],
    durationSec: 3.9,
    impactSec: 2.45,
    attackerClipId: 'tombstone_piledriver_attacker',
    defenderClipId: 'tombstone_piledriver_defender',
    airborneWindowsAttacker: [],
    airborneWindowsDefender: [[0.78, 2.65]],
    highAirborneFraming: true,
    cameraAngle: 'hard_cam',
    spotLabelSetup: 'HOISTED FOR THE TOMBSTONE!',
    spotLabelImpact: 'TOMBSTONE PILEDRIVER!!',
    spotLabelSell: 'REST IN PEACE!',
    fallbackAttackerSetupPose: 'powerbomb_lift',
    fallbackAttackerImpactPose: 'powerbomb_slam',
    fallbackDefenderSetupPose: 'lifted_victim',
    fallbackDefenderImpactPose: 'mat_sell',
  },
};

export const ALL_WRESTLING_MOVE_IDS = Object.keys(WRESTLING_MOVES) as WrestlingMoveId[];

const MOVE_BY_ATTACKER_CLIP_ID: Readonly<Record<string, WrestlingMoveSpec>> = Object.values(
  WRESTLING_MOVES
).reduce<Record<string, WrestlingMoveSpec>>((acc, spec) => {
  acc[spec.attackerClipId] = spec;
  return acc;
}, {});

export function getWrestlingMoveSpec(id: string | null | undefined): WrestlingMoveSpec | null {
  if (!id) return null;
  return (WRESTLING_MOVES as Record<string, WrestlingMoveSpec | undefined>)[id] ?? null;
}

export function getWrestlingMoveSpecByAttackerClipId(
  clipId: string | null | undefined
): WrestlingMoveSpec | null {
  if (!clipId) return null;
  return MOVE_BY_ATTACKER_CLIP_ID[clipId] ?? null;
}

/**
 * Returns all general (reusable) paired moves from the animation library.
 * Signature finishers owned by specific wrestlers (e.g. GTS, Attitude Adjustment)
 * are strictly excluded.
 */
export function getGeneralPairedMoves(): WrestlingMoveSpec[] {
  return Object.values(WRESTLING_MOVES).filter((m) => m.ownership === 'general');
}

/**
 * Returns signature finishers explicitly owned by the given wrestler ID.
 */
export function getWrestlerSignatureMoves(
  wrestlerId: string | null | undefined
): WrestlingMoveSpec[] {
  if (!wrestlerId) return [];
  return Object.values(WRESTLING_MOVES).filter(
    (m) => m.ownership === 'signature' && Boolean(m.ownerWrestlerIds?.includes(wrestlerId))
  );
}

/**
 * Authoritative move-set ownership check:
 * - General moves are reusable across wrestlers.
 * - Signature finishers may ONLY be performed by their designated owner wrestler(s).
 */
export function canWrestlerPerformMove(
  wrestlerId: string | null | undefined,
  moveId: WrestlingMoveId
): boolean {
  const spec = WRESTLING_MOVES[moveId];
  if (!spec) return false;
  if (spec.ownership === 'general') return true;
  if (!wrestlerId) return false;
  return Boolean(spec.ownerWrestlerIds?.includes(wrestlerId));
}

export interface WrestlerMoveSet {
  general: WrestlingMoveSpec[];
  finishers: WrestlingMoveSpec[];
}

/**
 * Resolves a wrestler's available paired move set, keeping general reusable moves
 * distinct from wrestler-specific signature finishers.
 */
export function resolveWrestlerMoveSet(
  wrestlerId: string | null | undefined
): WrestlerMoveSet {
  return {
    general: getGeneralPairedMoves(),
    finishers: getWrestlerSignatureMoves(wrestlerId),
  };
}

/**
 * Resolves a wrestler's paired 3D signature finisher spec if one is owned by this wrestler.
 */
export function resolveWrestlerFinisherMove(
  wrestlerId: string | null | undefined
): WrestlingMoveSpec | null {
  const owned = getWrestlerSignatureMoves(wrestlerId);
  return owned[0] ?? null;
}

/**
 * Deterministically picks an appropriate general (non-exclusive) paired move for
 * live choreography based on attacker style, match progress, and beat seed.
 * Never returns wrestler-owned signature finishers (GTS, Attitude Adjustment).
 */
export function selectGeneralPairedMove(
  attackerStyle: WrestlingStyle,
  seed: number,
  allowHighImpact: boolean
): WrestlingMoveSpec {
  const general = getGeneralPairedMoves();
  const eligible = allowHighImpact
    ? general
    : general.filter((m) => m.tier !== 'signature');
  const styleMatches = eligible.filter(
    (m) => !m.preferredStyles || m.preferredStyles.includes(attackerStyle)
  );
  const pool = styleMatches.length > 0 ? styleMatches : eligible;
  const idx = ((seed % pool.length) + pool.length) % pool.length;
  return pool[idx];
}

export function isTimeInAirborneWindow(
  timeSec: number,
  windows: readonly (readonly [number, number])[]
): boolean {
  for (let i = 0; i < windows.length; i++) {
    const [start, end] = windows[i];
    if (timeSec >= start && timeSec <= end) return true;
  }
  return false;
}
