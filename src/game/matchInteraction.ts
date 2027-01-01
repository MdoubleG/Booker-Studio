import type { ActorTargetState, WrestlerPoseId } from './arena3dDirector';
import { clampInsideRing, RING_SAFE_HALF_EXTENT } from './mixamoClipAdapter';
import type { WrestlerAnimState } from './wrestlerAnimationController';

export const MIN_STANDING_SEPARATION = 0.88;
export const MIN_GRAPPLE_SEPARATION = 0.56;

const CLOSE_CONTACT_POSES = new Set<WrestlerPoseId>([
  'lockup',
  'suplex_lift',
  'suplex_slam',
  'powerbomb_lift',
  'powerbomb_slam',
  'lifted_victim',
  'pin_cover',
  'submission_hold',
  'mat_sell',
]);

const PIN_GROUND_POSES = new Set<WrestlerPoseId>([
  'pin_cover',
  'submission_hold',
  'mat_sell',
]);

const RAMP_POSES = new Set<WrestlerPoseId>([
  'walk_ramp',
  'cash_in_sprint',
]);

function isOutsideRingBounds(z: number, ringHalfExtent: number): boolean {
  return Math.abs(z) > ringHalfExtent + 0.6;
}

export interface WrestlerAnimSelection {
  state: WrestlerAnimState;
  preferredClipId: string;
  variantIndex: number;
}

export interface MatchAnimContext {
  segFinished?: boolean;
  /** Normalized 0..1 match fatigue / exhaustion level */
  fatigue01?: number;
  /** Optional wrestler archetype movement tempo multiplier (heavy slower, high-flyer faster) */
  tempoScale?: number;
}

const HOOK_POSES = new Set<WrestlerPoseId>(['clothesline', 'chair_swing']);

/**
 * Maps director poses (from arena3dDirector ChoreographyFrame) to both a reusable
 * semantic animation state and a preferred clip variant so live matches use all
 * 7 Mixamo FBX files + 28 retargeted CC0 Quaternius wrestling clips driven by
 * actual match events, grapples, rope runs, pins, fatigue, and finish states.
 */
export function mapPoseToAnimSelection(
  pose: WrestlerPoseId,
  ctx?: MatchAnimContext
): WrestlerAnimSelection {
  if (pose === 'mic_talk') {
    return { state: 'idle', preferredClipId: 'mic_talk', variantIndex: 1 };
  }
  if (pose === 'idle') {
    if ((ctx?.fatigue01 ?? 0) >= 0.72) {
      return { state: 'exhausted', preferredClipId: 'exhausted', variantIndex: 0 };
    }
    return { state: 'idle', preferredClipId: 'idle', variantIndex: 0 };
  }
  if (pose === 'ready_stance') {
    if ((ctx?.fatigue01 ?? 0) >= 0.8) {
      return { state: 'exhausted', preferredClipId: 'exhausted', variantIndex: 0 };
    }
    return { state: 'stance', preferredClipId: 'stance', variantIndex: 0 };
  }
  if (pose === 'lockup') {
    return { state: 'grapple', preferredClipId: 'grapple_lockup', variantIndex: 0 };
  }
  if (pose === 'suplex_lift') {
    return { state: 'grapple', preferredClipId: 'grapple_scoop', variantIndex: 1 };
  }
  if (pose === 'powerbomb_lift') {
    return { state: 'grapple', preferredClipId: 'grapple_carry', variantIndex: 2 };
  }
  if (pose === 'suplex_slam' || pose === 'powerbomb_slam' || pose === 'table_flip') {
    return { state: 'grapple', preferredClipId: 'grapple_throw', variantIndex: 3 };
  }
  if (pose === 'walk_ramp') {
    return { state: 'move', preferredClipId: 'walk', variantIndex: 0 };
  }
  if (pose === 'irish_whip_run' || pose === 'cash_in_sprint') {
    return { state: 'move', preferredClipId: 'sprint', variantIndex: 2 };
  }
  if (pose === 'cage_climb' || pose === 'ladder_climb') {
    return { state: 'move', preferredClipId: 'climb', variantIndex: 3 };
  }
  if (pose === 'springboard') {
    return { state: 'move', preferredClipId: 'aerial_leap', variantIndex: 4 };
  }
  if (pose === 'strike_windup') {
    return { state: 'strike', preferredClipId: 'strike_jab', variantIndex: 4 };
  }
  if (pose === 'strike_hit') {
    return { state: 'strike', preferredClipId: 'strike_boxing', variantIndex: 0 };
  }
  if (HOOK_POSES.has(pose)) {
    return { state: 'strike', preferredClipId: 'strike_hook', variantIndex: 1 };
  }
  if (pose === 'spear_lunge') {
    return { state: 'strike', preferredClipId: 'strike_tackle', variantIndex: 5 };
  }
  if (pose === 'superkick') {
    return { state: 'strike', preferredClipId: 'strike_roundhouse', variantIndex: 3 };
  }
  if (pose === 'lifted_victim') {
    return { state: 'react', preferredClipId: 'stagger_back', variantIndex: 2 };
  }
  if (pose === 'stagger_hit') {
    return { state: 'react', preferredClipId: 'react', variantIndex: 0 };
  }
  if (pose === 'turn_betrayal') {
    return { state: 'react', preferredClipId: 'react_head', variantIndex: 1 };
  }
  if (pose === 'pin_cover' || pose === 'submission_hold') {
    return { state: 'grapple', preferredClipId: 'pin_cover', variantIndex: 4 };
  }
  if (pose === 'mat_sell') {
    if (ctx?.segFinished) {
      return { state: 'defeat', preferredClipId: 'defeat', variantIndex: 0 };
    }
    return { state: 'knockdown', preferredClipId: 'knockdown', variantIndex: 0 };
  }
  if (pose === 'kickout') {
    return { state: 'recovery', preferredClipId: 'recovery', variantIndex: 0 };
  }
  if (pose === 'taunt') {
    return { state: 'taunt', preferredClipId: 'taunt', variantIndex: 0 };
  }
  if (pose === 'victory_belt') {
    return { state: 'victory', preferredClipId: 'victory', variantIndex: 0 };
  }
  return { state: 'stance', preferredClipId: 'stance', variantIndex: 0 };
}

/**
 * Maps director poses (from arena3dDirector ChoreographyFrame) to reusable
 * WrestlerAnimationController semantic states so any rigged wrestler can perform
 * coordinated attacks, reactions, knockdowns, and recoveries.
 */
export function mapPoseToAnimState(pose: WrestlerPoseId, ctx?: MatchAnimContext): WrestlerAnimState {
  return mapPoseToAnimSelection(pose, ctx).state;
}

export interface CoordinatedActorsResult {
  actors: ActorTargetState[];
  adjustedPairs: number;
  clampedCount: number;
}

/**
 * Coordinates actors during live matches so wrestlers:
 * - Never overlap or collapse into the same coordinate.
 * - Stay strictly inside the squared-circle ring ropes when inside the ring.
 * - Leave entrance ramp / stage actors (`|z| > ringHalfExtent + 0.6`) untouched.
 * - Face each other naturally during close exchanges while preserving rope-run & climb headings.
 *
 * Pure function: returns shallow-cloned actor states without mutating input frame.
 */
export function coordinateMatchActors(
  actors: readonly ActorTargetState[],
  ringHalfExtent: number = RING_SAFE_HALF_EXTENT
): CoordinatedActorsResult {
  if (actors.length === 0) {
    return { actors: [], adjustedPairs: 0, clampedCount: 0 };
  }

  const next: ActorTargetState[] = actors.map((a) => ({
    ...a,
    position: { ...a.position },
  }));

  let adjustedPairs = 0;
  let clampedCount = 0;

  // Separate overlapping pairs gently while preserving relative angle
  for (let i = 0; i < next.length; i++) {
    for (let j = i + 1; j < next.length; j++) {
      const a = next[i];
      const b = next[j];
      // Preserve authored contact offsets for locked dual-rig wrestling moves
      if (a.preservePairedTransform && b.preservePairedTransform) continue;
      // Only enforce ring separation when both wrestlers are roughly at mat elevation (skip ramp entrances & aerials)
      if (Math.abs(a.position.y - b.position.y) > 0.65) continue;
      if (isOutsideRingBounds(a.position.z, ringHalfExtent) || isOutsideRingBounds(b.position.z, ringHalfExtent)) continue;

      const isClose = CLOSE_CONTACT_POSES.has(a.pose) || CLOSE_CONTACT_POSES.has(b.pose);
      const isGroundCover = PIN_GROUND_POSES.has(a.pose) && PIN_GROUND_POSES.has(b.pose);
      const minSep = isGroundCover
        ? 0.52
        : isClose
          ? MIN_GRAPPLE_SEPARATION
          : MIN_STANDING_SEPARATION;

      let dx = b.position.x - a.position.x;
      let dz = b.position.z - a.position.z;
      let dist = Math.hypot(dx, dz);

      if (dist < minSep) {
        if (dist < 1e-4) {
          dx = 1;
          dz = 0;
          dist = 1;
        }
        const push = (minSep - dist) * 0.5;
        const nx = dx / dist;
        const nz = dz / dist;
        a.position.x -= nx * push;
        a.position.z -= nz * push;
        b.position.x += nx * push;
        b.position.z += nz * push;
        adjustedPairs += 1;
      }
    }
  }

  // Clamp wrestlers inside the ring ropes (leave entrance ramp & stage actors outside |z| > ringHalfExtent + 0.6 untouched)
  for (const actor of next) {
    if (!isOutsideRingBounds(actor.position.z, ringHalfExtent) && !RAMP_POSES.has(actor.pose)) {
      const c = clampInsideRing(actor.position.x, actor.position.z, ringHalfExtent);
      if (c.clamped) {
        actor.position.x = c.x;
        actor.position.z = c.z;
        clampedCount += 1;
      }
    }
  }

  // For active 1v1 exchanges inside the ring, orient each wrestler cleanly toward their opponent
  // without overriding rope-run direction, turnbuckle climbs, crowd taunts, or locked dual-rig moves
  if (next.length >= 2) {
    const a = next[0];
    const b = next[1];
    const preservePair = Boolean(a.preservePairedTransform && b.preservePairedTransform);
    const preserveHeading = (p: WrestlerPoseId) =>
      p === 'victory_belt' ||
      p === 'taunt' ||
      p === 'irish_whip_run' ||
      p === 'cage_climb' ||
      p === 'ladder_climb';

    const bothInRing =
      Math.abs(a.position.z) <= ringHalfExtent + 0.3 &&
      Math.abs(b.position.z) <= ringHalfExtent + 0.3;

    if (bothInRing && !preservePair) {
      const dx = b.position.x - a.position.x;
      const dz = b.position.z - a.position.z;
      if (Math.hypot(dx, dz) > 0.05) {
        if (!preserveHeading(a.pose)) {
          a.yaw = Math.atan2(dx, dz);
        }
        if (!preserveHeading(b.pose)) {
          b.yaw = Math.atan2(-dx, -dz);
        }
      }
    }
  }

  return { actors: next, adjustedPairs, clampedCount };
}
