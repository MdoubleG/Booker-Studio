import test from 'node:test';
import assert from 'node:assert/strict';
import type { ActorTargetState } from './arena3dDirector';
import {
  coordinateMatchActors,
  mapPoseToAnimSelection,
  mapPoseToAnimState,
  MIN_GRAPPLE_SEPARATION,
  MIN_STANDING_SEPARATION,
} from './matchInteraction';
import { RING_SAFE_HALF_EXTENT } from './mixamoClipAdapter';

function makeActor(id: string, x: number, z: number, pose: ActorTargetState['pose']): ActorTargetState {
  return {
    wrestlerId: id,
    position: { x, y: 0, z },
    yaw: 0,
    pose,
    hasMic: false,
    hasBriefcase: false,
    hasChair: false,
    hasTitleBelt: false,
    wearsEntranceGear: false,
  };
}

test('mapPoseToAnimState maps wrestling poses to reusable controller semantic states', () => {
  assert.equal(mapPoseToAnimState('idle'), 'idle');
  assert.equal(mapPoseToAnimState('ready_stance'), 'stance');
  assert.equal(mapPoseToAnimState('walk_ramp'), 'move');
  assert.equal(mapPoseToAnimState('superkick'), 'strike');
  assert.equal(mapPoseToAnimState('stagger_hit'), 'react');
  assert.equal(mapPoseToAnimState('mat_sell'), 'knockdown');
  assert.equal(mapPoseToAnimState('kickout'), 'recovery');
  assert.equal(mapPoseToAnimState('victory_belt'), 'victory');
});

test('mapPoseToAnimSelection assigns distinct Mixamo & CC0 clips across strikes, grapples, locomotion, reactions, pins, recovery, taunt, and victory', () => {
  assert.equal(mapPoseToAnimSelection('idle').preferredClipId, 'idle');
  assert.equal(mapPoseToAnimSelection('mic_talk').preferredClipId, 'mic_talk');
  assert.equal(mapPoseToAnimSelection('ready_stance').preferredClipId, 'stance');
  assert.equal(mapPoseToAnimSelection('walk_ramp').preferredClipId, 'walk');
  assert.equal(mapPoseToAnimSelection('irish_whip_run').preferredClipId, 'sprint');
  assert.equal(mapPoseToAnimSelection('cage_climb').preferredClipId, 'climb');
  assert.equal(mapPoseToAnimSelection('springboard').preferredClipId, 'aerial_leap');
  assert.equal(mapPoseToAnimSelection('lockup').preferredClipId, 'grapple_lockup');
  assert.equal(mapPoseToAnimSelection('suplex_lift').preferredClipId, 'grapple_scoop');
  assert.equal(mapPoseToAnimSelection('powerbomb_lift').preferredClipId, 'grapple_carry');
  assert.equal(mapPoseToAnimSelection('suplex_slam').preferredClipId, 'grapple_throw');
  assert.equal(mapPoseToAnimSelection('pin_cover').preferredClipId, 'pin_cover');
  assert.equal(mapPoseToAnimSelection('strike_windup').preferredClipId, 'strike_jab');
  assert.equal(mapPoseToAnimSelection('strike_hit').preferredClipId, 'strike_boxing');
  assert.equal(mapPoseToAnimSelection('clothesline').preferredClipId, 'strike_hook');
  assert.equal(mapPoseToAnimSelection('spear_lunge').preferredClipId, 'strike_tackle');
  assert.equal(mapPoseToAnimSelection('superkick').preferredClipId, 'strike_roundhouse');
  assert.equal(mapPoseToAnimSelection('stagger_hit').preferredClipId, 'react');
  assert.equal(mapPoseToAnimSelection('lifted_victim').preferredClipId, 'stagger_back');
  assert.equal(mapPoseToAnimSelection('mat_sell').preferredClipId, 'knockdown');
  assert.equal(mapPoseToAnimSelection('kickout').preferredClipId, 'recovery');
  assert.equal(mapPoseToAnimSelection('taunt').preferredClipId, 'taunt');
  assert.equal(mapPoseToAnimSelection('victory_belt').preferredClipId, 'victory');
});

test('coordinateMatchActors prevents wrestler overlap and preserves tighter grapple spacing', () => {
  const standing = coordinateMatchActors([
    makeActor('a', 0, 0, 'ready_stance'),
    makeActor('b', 0.2, 0, 'strike_hit'),
  ]);
  const standingDist = Math.hypot(
    standing.actors[1].position.x - standing.actors[0].position.x,
    standing.actors[1].position.z - standing.actors[0].position.z
  );
  assert.ok(standingDist >= MIN_STANDING_SEPARATION - 1e-4, `Expected standing separation >= ${MIN_STANDING_SEPARATION}, got ${standingDist}`);
  assert.equal(standing.adjustedPairs, 1);

  const grapple = coordinateMatchActors([
    makeActor('a', 0, 0, 'lockup'),
    makeActor('b', 0.1, 0, 'lockup'),
  ]);
  const grappleDist = Math.hypot(
    grapple.actors[1].position.x - grapple.actors[0].position.x,
    grapple.actors[1].position.z - grapple.actors[0].position.z
  );
  assert.ok(grappleDist >= MIN_GRAPPLE_SEPARATION - 1e-4);
  assert.ok(grappleDist < MIN_STANDING_SEPARATION, 'Grapples should allow closer spacing than standing strikes');
});

test('coordinateMatchActors keeps ring actors inside ropes, faces opponents toward each other, and preserves Irish whip run heading', () => {
  const res = coordinateMatchActors([
    makeActor('a', -5, 0, 'ready_stance'),
    makeActor('b', 5, 0, 'stagger_hit'),
  ]);
  assert.equal(res.clampedCount, 2);
  assert.ok(Math.abs(res.actors[0].position.x) <= RING_SAFE_HALF_EXTENT + 1e-4);
  assert.ok(Math.abs(res.actors[1].position.x) <= RING_SAFE_HALF_EXTENT + 1e-4);
  // Actor A on left should face +X (yaw = +pi/2), Actor B on right should face -X (yaw = -pi/2)
  assert.ok(Math.abs(res.actors[0].yaw - Math.PI / 2) < 1e-3);
  assert.ok(Math.abs(res.actors[1].yaw + Math.PI / 2) < 1e-3);

  // When defender is sprinting away toward the right ropes (+pi/2), do NOT flip them backward!
  const runner = makeActor('b', 1.2, 0, 'irish_whip_run');
  runner.yaw = Math.PI / 2;
  const whip = coordinateMatchActors([makeActor('a', -0.8, 0, 'ready_stance'), runner]);
  assert.ok(Math.abs(whip.actors[1].yaw - Math.PI / 2) < 1e-3, 'Irish whip runner must keep forward heading toward ropes');
});
