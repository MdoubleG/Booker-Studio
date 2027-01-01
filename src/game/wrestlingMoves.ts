import type { ActiveCameraAngle, WrestlerPoseId } from './arena3dDirector';

export const BOOKER_WRESTLING_MOVES_PACK_URL =
  '/models/animations/wrestling/booker_wrestling_moves_pack.glb';

export type WrestlingMoveTier = 'grapple' | 'signature' | 'finisher';

export interface WrestlingMoveSpec {
  id: 'gts' | 'attitude_adjustment' | 'german_suplex';
  name: string;
  shortLabel: string;
  tier: WrestlingMoveTier;
  durationSec: number;
  impactSec: number;
  attackerClipId: string;
  defenderClipId: string;
  /** Time intervals [startSec, endSec] where attacker may leave the ring mat. */
  airborneWindowsAttacker: readonly (readonly [number, number])[];
  /** Time intervals [startSec, endSec] where defender is lifted/airborne above the mat. */
  airborneWindowsDefender: readonly (readonly [number, number])[];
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
 * Phase 2 prototype registry — ONLY the 3 validated dual-rig paired moves.
 * Remaining moves stay unimplemented pending Phase 3 user review approval.
 */
export const WRESTLING_MOVES: Record<WrestlingMoveSpec['id'], WrestlingMoveSpec> = {
  gts: {
    id: 'gts',
    name: 'GTS',
    shortLabel: 'GTS',
    tier: 'finisher',
    durationSec: 3.8,
    impactSec: 2.18,
    attackerClipId: 'gts_attacker',
    defenderClipId: 'gts_defender',
    airborneWindowsAttacker: [],
    airborneWindowsDefender: [[0.55, 2.74]],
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
    durationSec: 4.0,
    impactSec: 2.65,
    attackerClipId: 'attitude_adjustment_attacker',
    defenderClipId: 'attitude_adjustment_defender',
    airborneWindowsAttacker: [],
    airborneWindowsDefender: [[0.65, 2.65]],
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
    tier: 'grapple',
    durationSec: 3.6,
    impactSec: 2.0,
    attackerClipId: 'german_suplex_attacker',
    defenderClipId: 'german_suplex_defender',
    airborneWindowsAttacker: [],
    airborneWindowsDefender: [[1.2, 2.02]],
    cameraAngle: 'hard_cam',
    spotLabelSetup: 'LOCKING GERMAN SUPLEX!',
    spotLabelImpact: 'GERMAN SUPLEX!!',
    spotLabelSell: 'GERMAN SUPLEX!!',
    fallbackAttackerSetupPose: 'suplex_lift',
    fallbackAttackerImpactPose: 'suplex_slam',
    fallbackDefenderSetupPose: 'lifted_victim',
    fallbackDefenderImpactPose: 'mat_sell',
  },
};

export function getWrestlingMoveSpec(id: string | null | undefined): WrestlingMoveSpec | null {
  if (!id) return null;
  return (WRESTLING_MOVES as Record<string, WrestlingMoveSpec | undefined>)[id] ?? null;
}

const FINISHER_MOVE_BY_WRESTLER_ID: Readonly<Record<string, WrestlingMoveSpec['id']>> = {
  raw_punk: 'gts',
  raw_cena: 'attitude_adjustment',
  demo_john_cena_fbx: 'attitude_adjustment',
};

/**
 * Resolves a wrestler's paired 3D finisher move spec if one exists in the prototype library.
 */
export function resolveWrestlerFinisherMove(
  wrestlerId: string | null | undefined
): WrestlingMoveSpec | null {
  if (!wrestlerId) return null;
  const moveId = FINISHER_MOVE_BY_WRESTLER_ID[wrestlerId];
  return moveId ? WRESTLING_MOVES[moveId] : null;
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
