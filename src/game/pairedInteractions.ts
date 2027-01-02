import {
  ActiveCameraAngle,
  ActorTargetState,
  ArenaMotionSignals,
  RING_MAT_Y,
  Vec3Tuple,
} from './arena3dDirector';
import type { WrestlingStyle } from './types';
import {
  getWrestlingMoveSpec,
  isTimeInAirborneWindow,
  selectGeneralPairedMove,
  WRESTLING_MOVES,
  WrestlingMoveSpec,
} from './wrestlingMoves';

export type PairedInteractionKind =
  | 'collar_tie_reversal'
  | 'ddt_pin_drama'
  | 'strike_block_counter'
  | 'submission_rope_escape'
  | 'bodyslam_grounded_assault'
  | 'irish_whip_shoulder_tackle'
  | 'german_suplex_paired'
  | 'general_paired_move'
  | 'finisher_nearfall_drama';

export type PairedPhase = 'approach' | 'execute' | 'impact' | 'reversal' | 'sell' | 'follow_through';

export interface PairedSequenceInput {
  kind: PairedInteractionKind;
  loop01: number;
  beatId: number;
  attackerStyle: WrestlingStyle;
  defenderStyle: WrestlingStyle;
  attackerFinisherName?: string;
  attackerFinisherMoveId?: string | null;
  generalMoveId?: string | null;
  allowHighImpactGeneral?: boolean;
  moveElapsedSec?: number;
}

export interface PairedSequenceResult {
  phase: PairedPhase;
  attackerPos: Vec3Tuple;
  defenderPos: Vec3Tuple;
  attackerYaw: number;
  defenderYaw: number;
  attackerPose: ActorTargetState['pose'];
  defenderPose: ActorTargetState['pose'];
  spotLabel: string;
  autoCamera: ActiveCameraAngle;
  fovPulse: number;
  motionPatch: Partial<ArenaMotionSignals>;
  /** True when the defender reversed the exchange and temporarily took control. */
  isReversal: boolean;
  attackerPairedClipId?: string;
  defenderPairedClipId?: string;
  pairedMoveTimeSec?: number;
  attackerAirborne?: boolean;
  defenderAirborne?: boolean;
  preservePairedTransform?: boolean;
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * clamp01(t);
}

function smoothstep(t: number): number {
  const x = clamp01(t);
  return x * x * (3 - 2 * x);
}

function faceYaw(from: Vec3Tuple, to: Vec3Tuple): number {
  return Math.atan2(to.x - from.x, to.z - from.z);
}

/**
 * Evaluates a frame-locked dual-rig wrestling move authored on a shared ring-center anchor.
 * Both actors share `{ x: 0, y: RING_MAT_Y, z: 0 }`, `yaw: 0`, and `preservePairedTransform: true`
 * while their baked skeletal root motion handles exact carry/contact/airborne choreography.
 */
export function evaluateSyncedPairedMove(
  move: WrestlingMoveSpec,
  elapsedSec: number,
  beatId: number,
  labelOverride?: string
): PairedSequenceResult {
  const clampedTime = Math.max(0, Math.min(move.durationSec, elapsedSec));
  const impactStart = move.impactSec - 0.04;
  const impactEnd = move.impactSec + 0.34;
  const isImpact = clampedTime >= impactStart && clampedTime <= impactEnd;
  const isPostImpact = clampedTime > impactEnd;
  const isFinisher = move.tier === 'finisher';

  const phase: PairedPhase = isPostImpact
    ? 'sell'
    : isImpact
      ? 'impact'
      : clampedTime < move.impactSec * 0.4
        ? 'approach'
        : 'execute';

  const spotLabel =
    labelOverride ??
    (clampedTime >= impactStart ? move.spotLabelImpact : move.spotLabelSetup);

  const motionPatch: Partial<ArenaMotionSignals> = {};
  if (isImpact) {
    motionPatch.matRecoil = isFinisher ? 0.94 : 0.78;
    motionPatch.slowMoFactor = isFinisher ? 0.48 : 0.62;
    motionPatch.impactPoint = { x: 0.45, y: RING_MAT_Y + 0.55, z: 0 };
    motionPatch.impactPulseKey = beatId * 100 + Math.round(move.impactSec * 10);
    if (isFinisher) {
      motionPatch.finisherActive = true;
      motionPatch.finisherMoveName = move.name;
      motionPatch.flashBurst = 0.78;
    }
  } else if (isPostImpact && isFinisher) {
    motionPatch.finisherMoveName = move.name;
  }

  return {
    phase,
    attackerPos: { x: 0, y: RING_MAT_Y, z: 0 },
    defenderPos: { x: 0, y: RING_MAT_Y, z: 0 },
    attackerYaw: 0,
    defenderYaw: 0,
    attackerPose: clampedTime >= move.impactSec - 0.06 ? move.fallbackAttackerImpactPose : move.fallbackAttackerSetupPose,
    defenderPose: clampedTime >= move.impactSec - 0.06 ? move.fallbackDefenderImpactPose : move.fallbackDefenderSetupPose,
    spotLabel,
    autoCamera: move.cameraAngle,
    fovPulse: isImpact ? (isFinisher ? 8 : 5) : 3,
    motionPatch,
    isReversal: false,
    attackerPairedClipId: move.attackerClipId,
    defenderPairedClipId: move.defenderClipId,
    pairedMoveTimeSec: clampedTime,
    attackerAirborne: isTimeInAirborneWindow(clampedTime, move.airborneWindowsAttacker),
    defenderAirborne: isTimeInAirborneWindow(clampedTime, move.airborneWindowsDefender),
    preservePairedTransform: true,
  };
}

/**
 * Evaluates a synchronized two-wrestler wrestling sequence where both attacker and defender
 * participate in coordinated positions, timing windows, impacts, reversals, and mat sells.
 *
 * Pure function — drives both Mixamo rigged models and procedural archetype wrestlers equally.
 */
export function evaluatePairedSequence(input: PairedSequenceInput): PairedSequenceResult {
  const { kind, loop01, beatId } = input;
  const loop = clamp01(loop01);

  if (kind === 'german_suplex_paired') {
    const move = WRESTLING_MOVES.german_suplex;
    const elapsed = input.moveElapsedSec ?? loop * move.durationSec;
    return evaluateSyncedPairedMove(move, elapsed, beatId);
  }

  if (kind === 'general_paired_move') {
    const explicit = input.generalMoveId ? getWrestlingMoveSpec(input.generalMoveId) : null;
    const move =
      explicit && explicit.ownership === 'general'
        ? explicit
        : selectGeneralPairedMove(
            input.attackerStyle,
            beatId,
            Boolean(input.allowHighImpactGeneral)
          );
    const elapsed = input.moveElapsedSec ?? loop * move.durationSec;
    return evaluateSyncedPairedMove(move, elapsed, beatId);
  }

  if (kind === 'finisher_nearfall_drama' && input.attackerFinisherMoveId) {
    const finMove = getWrestlingMoveSpec(input.attackerFinisherMoveId);
    if (finMove) {
      const elapsed = input.moveElapsedSec ?? loop * finMove.durationSec;
      return evaluateSyncedPairedMove(finMove, elapsed, beatId);
    }
  }

  if (kind === 'collar_tie_reversal') {
    // 0.00..0.24: Circling approach into collar-and-elbow tie-up
    if (loop < 0.24) {
      const p = smoothstep(loop / 0.24);
      const aPos: Vec3Tuple = { x: lerp(-1.35, -0.38, p), y: RING_MAT_Y, z: lerp(0.32, 0.02, p) };
      const dPos: Vec3Tuple = { x: lerp(1.35, 0.38, p), y: RING_MAT_Y, z: lerp(-0.32, -0.02, p) };
      return {
        phase: 'approach',
        attackerPos: aPos,
        defenderPos: dPos,
        attackerYaw: faceYaw(aPos, dPos),
        defenderYaw: faceYaw(dPos, aPos),
        attackerPose: p < 0.6 ? 'irish_whip_run' : 'lockup',
        defenderPose: p < 0.6 ? 'ready_stance' : 'lockup',
        spotLabel: 'COLLAR-AND-ELBOW TIE-UP!',
        autoCamera: 'hard_cam',
        fovPulse: 0,
        motionPatch: {},
        isReversal: false,
      };
    }

    // 0.24..0.50: Struggle for leverage -> Defender counters with a crisp wrist-lock reversal!
    if (loop < 0.5) {
      const p = smoothstep((loop - 0.24) / 0.26);
      const sway = Math.sin(p * Math.PI * 2) * 0.14;
      const aPos: Vec3Tuple = { x: -0.34 + sway, y: RING_MAT_Y, z: 0.04 };
      const dPos: Vec3Tuple = { x: 0.34 + sway, y: RING_MAT_Y, z: -0.04 };
      return {
        phase: 'reversal',
        attackerPos: aPos,
        defenderPos: dPos,
        attackerYaw: faceYaw(aPos, dPos),
        defenderYaw: faceYaw(dPos, aPos),
        attackerPose: p > 0.65 ? 'stagger_hit' : 'lockup',
        defenderPose: p > 0.55 ? 'strike_hit' : 'lockup',
        spotLabel: p > 0.55 ? 'REVERSAL! COUNTERED OUT OF THE TIE-UP!' : 'WRIST LOCK LEVERAGE!',
        autoCamera: 'ringside',
        fovPulse: p > 0.55 ? 3 : 1,
        motionPatch:
          p > 0.6
            ? { impactPoint: { x: 0, y: RING_MAT_Y + 1.1, z: 0 } }
            : {},
        isReversal: p > 0.55,
      };
    }

    // 0.50..0.76: Defender executes a counter Snap Suplex / Backbreaker!
    if (loop < 0.76) {
      const p = smoothstep((loop - 0.5) / 0.26);
      const liftArc = Math.sin(p * Math.PI);
      const aPos: Vec3Tuple = {
        x: lerp(-0.34, -0.95, p),
        y: RING_MAT_Y + liftArc * 0.92,
        z: 0.04,
      };
      const dPos: Vec3Tuple = { x: lerp(0.34, 0.05, p), y: RING_MAT_Y, z: -0.04 };
      const slamHit = p > 0.74;
      return {
        phase: slamHit ? 'impact' : 'execute',
        attackerPos: aPos,
        defenderPos: dPos,
        attackerYaw: faceYaw(aPos, dPos),
        defenderYaw: faceYaw(dPos, aPos),
        attackerPose: slamHit ? 'mat_sell' : 'lifted_victim',
        defenderPose: slamHit ? 'suplex_slam' : 'suplex_lift',
        spotLabel: slamHit ? 'COUNTER SNAP SUPLEX!' : 'HOISTED ON THE REVERSAL!',
        autoCamera: 'ringside',
        fovPulse: slamHit ? 6 : 3,
        motionPatch: slamHit
          ? {
              matRecoil: 0.78,
              slowMoFactor: 0.56,
              impactPoint: { x: aPos.x, y: RING_MAT_Y, z: aPos.z },
              impactPulseKey: beatId * 10 + 6,
            }
          : {},
        isReversal: true,
      };
    }

    // 0.76..1.00: Attacker rolls & recovers while defender resets stance
    const p = smoothstep((loop - 0.76) / 0.24);
    const aPos: Vec3Tuple = { x: -0.95, y: RING_MAT_Y, z: 0.06 };
    const dPos: Vec3Tuple = { x: lerp(0.05, 0.78, p), y: RING_MAT_Y, z: -0.12 };
    return {
      phase: 'sell',
      attackerPos: aPos,
      defenderPos: dPos,
      attackerYaw: faceYaw(aPos, dPos),
      defenderYaw: faceYaw(dPos, aPos),
      attackerPose: p > 0.65 ? 'kickout' : 'mat_sell',
      defenderPose: p < 0.55 ? 'taunt' : 'ready_stance',
      spotLabel: 'WHAT A COUNTER SEQUENCE!',
      autoCamera: 'hard_cam',
      fovPulse: 1,
      motionPatch: {},
      isReversal: true,
    };
  }

  if (kind === 'ddt_pin_drama') {
    // 0.00..0.28: Front facelock hook
    if (loop < 0.28) {
      const p = smoothstep(loop / 0.28);
      const aPos: Vec3Tuple = { x: lerp(-1.1, -0.36, p), y: RING_MAT_Y, z: 0 };
      const dPos: Vec3Tuple = { x: lerp(1.0, 0.32, p), y: RING_MAT_Y, z: 0 };
      return {
        phase: 'approach',
        attackerPos: aPos,
        defenderPos: dPos,
        attackerYaw: Math.PI * 0.5,
        defenderYaw: -Math.PI * 0.5,
        attackerPose: 'lockup',
        defenderPose: 'stagger_hit',
        spotLabel: 'HOOKING THE FRONT FACELOCK!',
        autoCamera: 'hard_cam',
        fovPulse: 1,
        motionPatch: {},
        isReversal: false,
      };
    }

    // 0.28..0.52: Explosive Snap DDT plant!
    if (loop < 0.52) {
      const p = smoothstep((loop - 0.28) / 0.24);
      const arc = Math.sin(p * Math.PI);
      const aPos: Vec3Tuple = { x: lerp(-0.36, -0.72, p), y: RING_MAT_Y, z: 0 };
      const dPos: Vec3Tuple = { x: lerp(0.32, 0.18, p), y: RING_MAT_Y + arc * 0.52, z: 0.04 };
      const hit = p > 0.7;
      return {
        phase: hit ? 'impact' : 'execute',
        attackerPos: aPos,
        defenderPos: dPos,
        attackerYaw: Math.PI * 0.5,
        defenderYaw: -Math.PI * 0.5,
        attackerPose: 'suplex_slam',
        defenderPose: hit ? 'mat_sell' : 'lifted_victim',
        spotLabel: 'SPIKED WITH A SNAP DDT!',
        autoCamera: 'corner',
        fovPulse: hit ? 6 : 3,
        motionPatch: hit
          ? {
              matRecoil: 0.85,
              slowMoFactor: 0.5,
              impactPoint: { x: 0.18, y: RING_MAT_Y, z: 0.04 },
              impactPulseKey: beatId * 10 + 7,
            }
          : {},
        isReversal: false,
      };
    }

    // 0.52..0.78: Pin cover attempt with progressive 1... 2... ref count!
    if (loop < 0.78) {
      const pinP = (loop - 0.52) / 0.26;
      const pinCountBeat = pinP < 0.48 ? 1 : 2;
      const aPos: Vec3Tuple = { x: -0.22, y: RING_MAT_Y, z: 0.08 };
      const dPos: Vec3Tuple = { x: 0.28, y: RING_MAT_Y, z: 0.08 };
      return {
        phase: 'sell',
        attackerPos: aPos,
        defenderPos: dPos,
        attackerYaw: Math.PI * 0.5,
        defenderYaw: -Math.PI * 0.5,
        attackerPose: 'pin_cover',
        defenderPose: 'mat_sell',
        spotLabel: pinCountBeat === 1 ? 'COVER! ONE!!' : 'TWO!! SO CLOSE!!',
        autoCamera: 'ringside',
        fovPulse: pinCountBeat === 2 ? 4 : 3,
        motionPatch: { pinCountBeat },
        isReversal: false,
      };
    }

    // 0.78..1.00: Dramatic shoulder-up kickout at 2.9!
    const p = smoothstep((loop - 0.78) / 0.22);
    const aPos: Vec3Tuple = { x: lerp(-0.22, -0.95, p), y: RING_MAT_Y, z: 0.1 };
    const dPos: Vec3Tuple = { x: 0.42, y: RING_MAT_Y, z: 0.08 };
    return {
      phase: 'follow_through',
      attackerPos: aPos,
      defenderPos: dPos,
      attackerYaw: Math.PI * 0.5,
      defenderYaw: -Math.PI * 0.5,
      attackerPose: p < 0.55 ? 'stagger_hit' : 'ready_stance',
      defenderPose: 'kickout',
      spotLabel: 'KICKOUT AT 2.9!!',
      autoCamera: 'hard_cam',
      fovPulse: 4,
      motionPatch: { matRecoil: 0.28, pinCountBeat: 0, isNearFallKickout: true },
      isReversal: false,
    };
  }

  if (kind === 'strike_block_counter') {
    // 0.00..0.30: Close-range strike combo
    if (loop < 0.3) {
      const p = smoothstep(loop / 0.3);
      const aPos: Vec3Tuple = { x: lerp(-1.25, -0.52, p), y: RING_MAT_Y, z: 0.05 };
      const dPos: Vec3Tuple = { x: lerp(1.05, 0.46, p), y: RING_MAT_Y, z: -0.05 };
      return {
        phase: p < 0.45 ? 'approach' : 'execute',
        attackerPos: aPos,
        defenderPos: dPos,
        attackerYaw: faceYaw(aPos, dPos),
        defenderYaw: faceYaw(dPos, aPos),
        attackerPose: p < 0.45 ? 'strike_windup' : 'strike_hit',
        defenderPose: p < 0.55 ? 'ready_stance' : 'stagger_hit',
        spotLabel: 'LIGHTNING STRIKE COMBINATION!',
        autoCamera: 'hard_cam',
        fovPulse: 2,
        motionPatch: p > 0.55 ? { impactPoint: { x: 0, y: RING_MAT_Y + 1.25, z: 0 } } : {},
        isReversal: false,
      };
    }

    // 0.30..0.55: Defender blocks / slips and fires back a spinning kick!
    if (loop < 0.55) {
      const p = smoothstep((loop - 0.3) / 0.25);
      const aPos: Vec3Tuple = { x: lerp(-0.52, -0.78, p), y: RING_MAT_Y, z: 0.06 };
      const dPos: Vec3Tuple = { x: lerp(0.46, 0.22, p), y: RING_MAT_Y, z: -0.04 };
      const counterHit = p > 0.52;
      return {
        phase: counterHit ? 'impact' : 'reversal',
        attackerPos: aPos,
        defenderPos: dPos,
        attackerYaw: faceYaw(aPos, dPos),
        defenderYaw: faceYaw(dPos, aPos),
        attackerPose: counterHit ? 'stagger_hit' : 'strike_windup',
        defenderPose: counterHit ? 'superkick' : 'ready_stance',
        spotLabel: counterHit ? 'BLOCKED AND COUNTERED WITH A SPINNING KICK!' : 'CAUGHT THE STRIKE!',
        autoCamera: 'ringside',
        fovPulse: counterHit ? 5 : 2,
        motionPatch: counterHit
          ? {
              matRecoil: 0.42,
              slowMoFactor: 0.62,
              impactPoint: { x: -0.35, y: RING_MAT_Y + 1.32, z: 0 },
              impactPulseKey: beatId * 10 + 8,
            }
          : {},
        isReversal: true,
      };
    }

    // 0.55..0.80: Attacker answers with a booming lariat / front kick knockdown!
    if (loop < 0.8) {
      const p = smoothstep((loop - 0.55) / 0.25);
      const aPos: Vec3Tuple = { x: lerp(-0.78, -0.25, p), y: RING_MAT_Y, z: 0 };
      const dPos: Vec3Tuple = {
        x: lerp(0.22, 1.18, p),
        y: RING_MAT_Y + (p > 0.45 ? Math.sin(((p - 0.45) / 0.55) * Math.PI) * 0.48 : 0),
        z: 0.08,
      };
      const landed = p > 0.55;
      return {
        phase: landed ? 'impact' : 'execute',
        attackerPos: aPos,
        defenderPos: dPos,
        attackerYaw: Math.PI * 0.5,
        defenderYaw: -Math.PI * 0.5,
        attackerPose: 'clothesline',
        defenderPose: landed ? 'mat_sell' : 'stagger_hit',
        spotLabel: 'ANSWERING BACK WITH A HUGE LARIAT!',
        autoCamera: 'corner',
        fovPulse: landed ? 6 : 3,
        motionPatch: landed
          ? {
              matRecoil: 0.72,
              slowMoFactor: 0.55,
              impactPoint: { x: dPos.x, y: RING_MAT_Y, z: 0.08 },
              impactPulseKey: beatId * 10 + 9,
            }
          : {},
        isReversal: false,
      };
    }

    // 0.80..1.00: Brief breather & reset
    const aPos: Vec3Tuple = { x: -0.65, y: RING_MAT_Y, z: -0.15 };
    const dPos: Vec3Tuple = { x: 1.15, y: RING_MAT_Y, z: 0.1 };
    return {
      phase: 'follow_through',
      attackerPos: aPos,
      defenderPos: dPos,
      attackerYaw: faceYaw(aPos, dPos),
      defenderYaw: faceYaw(dPos, aPos),
      attackerPose: 'ready_stance',
      defenderPose: 'kickout',
      spotLabel: 'BOTH WARRIORS FEELING THE PACE!',
      autoCamera: 'hard_cam',
      fovPulse: 0,
      motionPatch: {},
      isReversal: false,
    };
  }

  if (kind === 'bodyslam_grounded_assault') {
    // 0.00..0.28: Closing in & scooping opponent off the canvas
    if (loop < 0.28) {
      const p = smoothstep(loop / 0.28);
      const aPos: Vec3Tuple = { x: lerp(-1.15, -0.34, p), y: RING_MAT_Y, z: 0.04 };
      const dPos: Vec3Tuple = { x: lerp(0.95, 0.28, p), y: RING_MAT_Y, z: -0.02 };
      return {
        phase: 'approach',
        attackerPos: aPos,
        defenderPos: dPos,
        attackerYaw: faceYaw(aPos, dPos),
        defenderYaw: faceYaw(dPos, aPos),
        attackerPose: p < 0.5 ? 'lockup' : 'suplex_lift',
        defenderPose: p < 0.5 ? 'stagger_hit' : 'lifted_victim',
        spotLabel: 'SCOOPING UP FOR A THUNDEROUS BODY SLAM!',
        autoCamera: 'hard_cam',
        fovPulse: 2,
        motionPatch: {},
        isReversal: false,
      };
    }

    // 0.28..0.54: Overhead hoist & crashing body slam!
    if (loop < 0.54) {
      const p = smoothstep((loop - 0.28) / 0.26);
      const liftArc = Math.sin(p * Math.PI);
      const slamHit = p > 0.72;
      const aPos: Vec3Tuple = { x: -0.32, y: RING_MAT_Y, z: 0.02 };
      const dPos: Vec3Tuple = {
        x: lerp(0.28, 0.52, p),
        y: RING_MAT_Y + liftArc * 1.05,
        z: 0.02,
      };
      return {
        phase: slamHit ? 'impact' : 'execute',
        attackerPos: aPos,
        defenderPos: dPos,
        attackerYaw: Math.PI * 0.5,
        defenderYaw: -Math.PI * 0.5,
        attackerPose: slamHit ? 'suplex_slam' : 'powerbomb_lift',
        defenderPose: slamHit ? 'mat_sell' : 'lifted_victim',
        spotLabel: slamHit ? 'CRASHING BODY SLAM TO THE CANVAS!' : 'HOISTED HIGH OVERHEAD!',
        autoCamera: 'ringside',
        fovPulse: slamHit ? 6 : 3,
        motionPatch: slamHit
          ? {
              matRecoil: 0.88,
              slowMoFactor: 0.52,
              impactPoint: { x: dPos.x, y: RING_MAT_Y, z: dPos.z },
              impactPulseKey: beatId * 10 + 11,
            }
          : {},
        isReversal: false,
      };
    }

    // 0.54..0.80: Grounded assault / kneeling cover pressure!
    if (loop < 0.8) {
      const aPos: Vec3Tuple = { x: -0.08, y: RING_MAT_Y, z: 0.08 };
      const dPos: Vec3Tuple = { x: 0.54, y: RING_MAT_Y, z: 0.04 };
      return {
        phase: 'sell',
        attackerPos: aPos,
        defenderPos: dPos,
        attackerYaw: Math.PI * 0.5,
        defenderYaw: -Math.PI * 0.5,
        attackerPose: 'pin_cover',
        defenderPose: 'mat_sell',
        spotLabel: 'RELENTLESS GROUND PRESSURE!',
        autoCamera: 'ringside',
        fovPulse: 2,
        motionPatch: {},
        isReversal: false,
      };
    }

    // 0.80..1.00: Defender rolls out & fights back to feet
    const p = smoothstep((loop - 0.8) / 0.2);
    const aPos: Vec3Tuple = { x: lerp(-0.08, -0.82, p), y: RING_MAT_Y, z: -0.1 };
    const dPos: Vec3Tuple = { x: lerp(0.54, 0.96, p), y: RING_MAT_Y, z: 0.1 };
    return {
      phase: 'follow_through',
      attackerPos: aPos,
      defenderPos: dPos,
      attackerYaw: faceYaw(aPos, dPos),
      defenderYaw: faceYaw(dPos, aPos),
      attackerPose: 'ready_stance',
      defenderPose: 'kickout',
      spotLabel: 'FIGHTING BACK TO A VERTICAL BASE!',
      autoCamera: 'hard_cam',
      fovPulse: 1,
      motionPatch: {},
      isReversal: false,
    };
  }

  if (kind === 'irish_whip_shoulder_tackle') {
    // 0.00..0.24: Lockup into Irish whip launch
    if (loop < 0.24) {
      const p = smoothstep(loop / 0.24);
      const aPos: Vec3Tuple = { x: lerp(-0.92, -0.46, p), y: RING_MAT_Y, z: 0 };
      const dPos: Vec3Tuple = { x: lerp(0.78, 0.22, p), y: RING_MAT_Y, z: 0 };
      return {
        phase: 'approach',
        attackerPos: aPos,
        defenderPos: dPos,
        attackerYaw: Math.PI * 0.5,
        defenderYaw: -Math.PI * 0.5,
        attackerPose: p < 0.6 ? 'lockup' : 'suplex_slam',
        defenderPose: 'lockup',
        spotLabel: 'WHIPPED HARD INTO THE FAR ROPES!',
        autoCamera: 'hard_cam',
        fovPulse: 1,
        motionPatch: {},
        isReversal: false,
      };
    }

    // 0.24..0.52: Defender rebounds off right ropes with proper forward heading!
    if (loop < 0.52) {
      const p = (loop - 0.24) / 0.28;
      const bounce = p < 0.58 ? smoothstep(p / 0.58) : 1 - smoothstep((p - 0.58) / 0.42);
      const aPos: Vec3Tuple = { x: lerp(-0.46, -1.28, smoothstep(p)), y: RING_MAT_Y, z: 0 };
      const dPos: Vec3Tuple = { x: lerp(0.22, 2.08, bounce), y: RING_MAT_Y, z: 0 };
      return {
        phase: 'execute',
        attackerPos: aPos,
        defenderPos: dPos,
        attackerYaw: Math.PI * 0.5,
        defenderYaw: p < 0.58 ? Math.PI * 0.5 : -Math.PI * 0.5,
        attackerPose: 'ready_stance',
        defenderPose: 'irish_whip_run',
        spotLabel: 'BUILDING MOMENTUM OFF THE ROPES!',
        autoCamera: 'hard_cam',
        fovPulse: 2,
        motionPatch:
          p > 0.48 && p < 0.72
            ? { ropeDeflectSide: 'right', ropeDeflectAmp: Math.sin(((p - 0.48) / 0.24) * Math.PI) * 0.45 }
            : {},
        isReversal: false,
      };
    }

    // 0.52..0.78: High-speed collision — powerhouse shoulder tackle / lariat!
    if (loop < 0.78) {
      const p = smoothstep((loop - 0.52) / 0.26);
      const hit = p > 0.48;
      const aPos: Vec3Tuple = { x: lerp(-1.28, hit ? 0.18 : -0.22, p), y: RING_MAT_Y, z: 0 };
      const dPos: Vec3Tuple = {
        x: lerp(1.55, hit ? 1.38 : 0.26, p),
        y: RING_MAT_Y + (hit ? Math.sin(((p - 0.48) / 0.52) * Math.PI) * 0.58 : 0),
        z: hit ? 0.12 : 0,
      };
      return {
        phase: hit ? 'impact' : 'execute',
        attackerPos: aPos,
        defenderPos: dPos,
        attackerYaw: Math.PI * 0.5,
        defenderYaw: -Math.PI * 0.5,
        attackerPose: input.attackerStyle === 'Powerhouse' || input.attackerStyle === 'Brawler' ? 'spear_lunge' : 'clothesline',
        defenderPose: hit ? 'mat_sell' : 'irish_whip_run',
        spotLabel: hit ? 'EXPLOSIVE SHOULDER TACKLE COLLISION!' : 'MEETING AT FULL SPEED!',
        autoCamera: 'ringside',
        fovPulse: hit ? 6 : 3,
        motionPatch: hit
          ? {
              matRecoil: 0.84,
              slowMoFactor: 0.50,
              impactPoint: { x: dPos.x, y: RING_MAT_Y + 0.4, z: dPos.z },
              impactPulseKey: beatId * 10 + 12,
            }
          : {},
        isReversal: false,
      };
    }

    // 0.78..1.00: Attacker taunts the crowd while defender sells on the mat
    const p = smoothstep((loop - 0.78) / 0.22);
    const aPos: Vec3Tuple = { x: lerp(0.18, -0.58, p), y: RING_MAT_Y, z: -0.18 };
    const dPos: Vec3Tuple = { x: 1.38, y: RING_MAT_Y, z: 0.14 };
    return {
      phase: 'follow_through',
      attackerPos: aPos,
      defenderPos: dPos,
      attackerYaw: faceYaw(aPos, dPos),
      defenderYaw: faceYaw(dPos, aPos),
      attackerPose: p < 0.75 ? 'taunt' : 'ready_stance',
      defenderPose: p > 0.72 ? 'kickout' : 'mat_sell',
      spotLabel: 'FIRED UP FOR THE ARENA CROWD!',
      autoCamera: 'hard_cam',
      fovPulse: 2,
      motionPatch: {},
      isReversal: false,
    };
  }

  if (kind === 'finisher_nearfall_drama') {
    const finLabel = (input.attackerFinisherName || 'SIGNATURE FINISHER').toUpperCase();
    // 0.00..0.26: Predator stalking & calling the signature finisher while opponent rises staggered
    if (loop < 0.26) {
      const p = smoothstep(loop / 0.26);
      const aPos: Vec3Tuple = { x: lerp(-1.35, -0.62, p), y: RING_MAT_Y, z: -0.1 };
      const dPos: Vec3Tuple = { x: lerp(0.95, 0.36, p), y: RING_MAT_Y, z: 0.06 };
      return {
        phase: 'approach',
        attackerPos: aPos,
        defenderPos: dPos,
        attackerYaw: faceYaw(aPos, dPos),
        defenderYaw: faceYaw(dPos, aPos),
        attackerPose: p < 0.45 ? 'taunt' : 'strike_windup',
        defenderPose: p < 0.42 ? 'kickout' : 'stagger_hit',
        spotLabel: `SETTING UP ${finLabel}!`,
        autoCamera: 'ringside',
        fovPulse: 4,
        motionPatch: {},
        isReversal: false,
      };
    }

    // 0.26..0.52: Signature Finisher Impact with hitstop slow-mo & dramatic callout!
    if (loop < 0.52) {
      const p = smoothstep((loop - 0.26) / 0.26);
      const hit = p > 0.52;
      const aPos: Vec3Tuple = { x: lerp(-0.62, -0.12, p), y: RING_MAT_Y, z: 0 };
      const dPos: Vec3Tuple = {
        x: lerp(0.36, 0.96, p),
        y: RING_MAT_Y + (hit ? Math.sin(((p - 0.52) / 0.48) * Math.PI) * 0.72 : 0),
        z: 0.06,
      };
      const movePose =
        input.attackerStyle === 'Powerhouse'
          ? 'spear_lunge'
          : input.attackerStyle === 'High Flyer' || input.attackerStyle === 'Striker'
            ? 'superkick'
            : input.attackerStyle === 'Technician'
              ? 'suplex_slam'
              : 'clothesline';
      return {
        phase: hit ? 'impact' : 'execute',
        attackerPos: aPos,
        defenderPos: dPos,
        attackerYaw: Math.PI * 0.5,
        defenderYaw: -Math.PI * 0.5,
        attackerPose: movePose,
        defenderPose: hit ? 'mat_sell' : 'stagger_hit',
        spotLabel: hit ? `${finLabel} CONNECTS!!` : `GOING FOR ${finLabel}!`,
        autoCamera: 'corner',
        fovPulse: hit ? 8 : 4,
        motionPatch: hit
          ? {
              matRecoil: 0.95,
              slowMoFactor: 0.42,
              impactPoint: { x: dPos.x, y: RING_MAT_Y + 0.55, z: dPos.z },
              impactPulseKey: beatId * 10 + 13,
              finisherActive: true,
              finisherMoveName: input.attackerFinisherName ?? 'Signature Finisher',
              flashBurst: 0.75,
            }
          : {},
        isReversal: false,
      };
    }

    // 0.52..0.82: Urgent pin cover with progressive 1... 2... near-fall tension!
    if (loop < 0.82) {
      const pinP = (loop - 0.52) / 0.3;
      const pinCountBeat = pinP < 0.45 ? 1 : 2;
      const aPos: Vec3Tuple = { x: 0.28, y: RING_MAT_Y, z: 0.1 };
      const dPos: Vec3Tuple = { x: 0.86, y: RING_MAT_Y, z: 0.06 };
      return {
        phase: 'sell',
        attackerPos: aPos,
        defenderPos: dPos,
        attackerYaw: Math.PI * 0.5,
        defenderYaw: -Math.PI * 0.5,
        attackerPose: 'pin_cover',
        defenderPose: 'mat_sell',
        spotLabel: pinCountBeat === 1 ? 'HOOKS THE LEG! ONE!!' : 'TWO!! TWO AND A HALF!!',
        autoCamera: 'ringside',
        fovPulse: pinCountBeat === 2 ? 6 : 4,
        motionPatch: { pinCountBeat },
        isReversal: false,
      };
    }

    // 0.82..1.00: Explosive 2.9 kickout eruption!
    const p = smoothstep((loop - 0.82) / 0.18);
    const aPos: Vec3Tuple = { x: lerp(0.28, -0.82, p), y: RING_MAT_Y, z: -0.14 };
    const dPos: Vec3Tuple = { x: 0.92, y: RING_MAT_Y, z: 0.08 };
    return {
      phase: 'follow_through',
      attackerPos: aPos,
      defenderPos: dPos,
      attackerYaw: faceYaw(aPos, dPos),
      defenderYaw: faceYaw(dPos, aPos),
      attackerPose: p < 0.55 ? 'stagger_hit' : 'ready_stance',
      defenderPose: 'kickout',
      spotLabel: 'KICKOUT AT 2.9!! THIS PLACE IS ELECTRIC!',
      autoCamera: 'hard_cam',
      fovPulse: 5,
      motionPatch: { matRecoil: 0.32, pinCountBeat: 0, isNearFallKickout: true },
      isReversal: true,
    };
  }

  // submission_rope_escape
  if (loop < 0.25) {
    const p = smoothstep(loop / 0.25);
    const aPos: Vec3Tuple = { x: lerp(-0.95, -0.35, p), y: RING_MAT_Y, z: 0 };
    const dPos: Vec3Tuple = { x: lerp(0.85, 0.28, p), y: RING_MAT_Y, z: 0 };
    return {
      phase: 'approach',
      attackerPos: aPos,
      defenderPos: dPos,
      attackerYaw: Math.PI * 0.5,
      defenderYaw: -Math.PI * 0.5,
      attackerPose: 'lockup',
      defenderPose: 'stagger_hit',
      spotLabel: 'DRAGGING THE OPPONENT TO THE CANVAS!',
      autoCamera: 'hard_cam',
      fovPulse: 1,
      motionPatch: {},
      isReversal: false,
    };
  }

  if (loop < 0.72) {
    const p = (loop - 0.25) / 0.47;
    // Slowly crawl toward the right ropes (+1.5) while torquing
    const crawlX = lerp(0.28, 1.48, smoothstep(p));
    const torque = Math.sin(p * Math.PI * 8) * 0.08;
    const aPos: Vec3Tuple = { x: crawlX - 0.62 + torque, y: RING_MAT_Y, z: 0.04 };
    const dPos: Vec3Tuple = { x: crawlX + torque, y: RING_MAT_Y, z: 0.04 };
    return {
      phase: 'execute',
      attackerPos: aPos,
      defenderPos: dPos,
      attackerYaw: Math.PI * 0.5,
      defenderYaw: -Math.PI * 0.5,
      attackerPose: 'submission_hold',
      defenderPose: 'mat_sell',
      spotLabel: p > 0.62 ? 'INCHING TOWARD THE BOTTOM ROPE!' : 'SUBMISSION LOCKED IN CENTER RING!',
      autoCamera: 'ringside',
      fovPulse: 3,
      motionPatch:
        p > 0.85
          ? { ropeDeflectSide: 'right', ropeDeflectAmp: 0.26 }
          : {},
      isReversal: false,
    };
  }

  // Rope break & separation
  const p = smoothstep((loop - 0.72) / 0.28);
  const aPos: Vec3Tuple = { x: lerp(0.86, -0.55, p), y: RING_MAT_Y, z: -0.15 };
  const dPos: Vec3Tuple = { x: lerp(1.48, 1.15, p), y: RING_MAT_Y, z: 0.1 };
  return {
    phase: 'follow_through',
    attackerPos: aPos,
    defenderPos: dPos,
    attackerYaw: faceYaw(aPos, dPos),
    defenderYaw: faceYaw(dPos, aPos),
    attackerPose: 'ready_stance',
    defenderPose: p < 0.6 ? 'kickout' : 'ready_stance',
    spotLabel: 'ROPE BREAK! FORCED TO RELEASE THE HOLD!',
    autoCamera: 'hard_cam',
    fovPulse: 1,
    motionPatch: {},
    isReversal: true,
  };
}
