import type { ActorTargetState, WrestlerPoseId } from './arena3dDirector';
import { clampInsideRing, RING_SAFE_HALF_EXTENT } from './mixamoClipAdapter';
import type { WrestlerAnimState } from './wrestlerAnimationController';

export const MIN_STANDING_SEPARATION = 0.88;
export const MIN_GRAPPLE_SEPARATION = 0.46;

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

const ATTACK_POSES = new Set<WrestlerPoseId>([
  'strike_windup',
  'strike_hit',
  'clothesline',
  'spear_lunge',
  'superkick',
  'suplex_lift',
  'suplex_slam',
  'powerbomb_lift',
  'powerbomb_slam',
  'springboard',
  'chair_swing',
]);

const REACTION_POSES = new Set<WrestlerPoseId>([
  'stagger_hit',
  'lifted_victim',
]);

/**
 * Maps director poses (from arena3dDirector ChoreographyFrame) to reusable
 * WrestlerAnimationController semantic states so any rigged wrestler can perform
 * coordinated attacks, reactions, knockdowns, and recoveries.
 */
export function mapPoseToAnimState(pose: WrestlerPoseId): WrestlerAnimState {
  if (pose === 'idle' || pose === 'mic_talk' || pose === 'taunt') return 'idle';
  if (pose === 'ready_stance' || pose === 'lockup') return 'stance';
  if (pose === 'walk_ramp' || pose === 'irish_whip_run' || pose === 'cash_in_sprint' || pose === 'cage_climb' || pose === 'ladder_climb') {
    return 'move';
  }
  if (ATTACK_POSES.has(pose)) return 'strike';
  if (REACTION_POSES.has(pose)) return 'react';
  if (pose === 'mat_sell' || pose === 'submission_hold' || pose === 'pin_cover') return 'knockdown';
  if (pose === 'kickout') return 'recovery';
  if (pose === 'victory_belt') return 'victory';
  return 'stance';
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
 * - Face each other naturally during close exchanges.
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
      // Only enforce ring separation when both wrestlers are roughly at mat elevation (skip ramp entrances)
      if (Math.abs(a.position.y - b.position.y) > 0.65) continue;
      if (a.position.z > ringHalfExtent + 0.6 || b.position.z > ringHalfExtent + 0.6) continue;

      const isClose = CLOSE_CONTACT_POSES.has(a.pose) || CLOSE_CONTACT_POSES.has(b.pose);
      const minSep = isClose ? MIN_GRAPPLE_SEPARATION : MIN_STANDING_SEPARATION;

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

  // Clamp wrestlers inside the ring ropes (leave entrance ramp actors outside z > ringHalfExtent + 0.6 untouched)
  for (const actor of next) {
    if (actor.position.z <= ringHalfExtent + 0.6 && actor.pose !== 'walk_ramp' && actor.pose !== 'cash_in_sprint') {
      const c = clampInsideRing(actor.position.x, actor.position.z, ringHalfExtent);
      if (c.clamped) {
        actor.position.x = c.x;
        actor.position.z = c.z;
        clampedCount += 1;
      }
    }
  }

  // For active 1v1 exchanges inside the ring, orient each wrestler cleanly toward their opponent
  if (next.length >= 2) {
    const a = next[0];
    const b = next[1];
    const bothInRing =
      a.position.z <= ringHalfExtent + 0.3 &&
      b.position.z <= ringHalfExtent + 0.3 &&
      a.pose !== 'victory_belt' &&
      b.pose !== 'victory_belt' &&
      a.pose !== 'taunt' &&
      b.pose !== 'taunt';

    if (bothInRing) {
      const dx = b.position.x - a.position.x;
      const dz = b.position.z - a.position.z;
      if (Math.hypot(dx, dz) > 0.05) {
        a.yaw = Math.atan2(dx, dz);
        b.yaw = Math.atan2(-dx, -dz);
      }
    }
  }

  return { actors: next, adjustedPairs, clampedCount };
}
