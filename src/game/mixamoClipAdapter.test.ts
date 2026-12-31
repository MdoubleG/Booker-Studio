import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  adaptMixamoClip,
  clampInsideRing,
  collectFloorProbes,
  groundActorToRingMat,
  RING_SAFE_HALF_EXTENT,
} from './mixamoClipAdapter';

function buildFakeMixamoClip(): THREE.AnimationClip {
  const times = [0, 0.5, 1.0];
  const hipsPos = new THREE.VectorKeyframeTrack(
    'mixamorigHips.position',
    times,
    [
      10, 89, 20,
      -300, 85, -300,
      -50, -20, 40,
    ]
  );
  const spinePos = new THREE.VectorKeyframeTrack(
    'mixamorigSpine.position',
    times,
    [0, 12.5, 0, 0, 12.5, 0, 0, 12.5, 0]
  );
  const spineQuat = new THREE.QuaternionKeyframeTrack(
    'mixamorigSpine.quaternion',
    times,
    [0, 0, 0, 1, 0, 0.2, 0, 0.98, 0, 0, 0, 1]
  );
  const spineScale = new THREE.VectorKeyframeTrack(
    'mixamorigSpine.scale',
    times,
    [1, 1, 1, 1, 1, 1, 1, 1, 1]
  );
  const refQuat = new THREE.QuaternionKeyframeTrack(
    'mixamorigReference.quaternion',
    times,
    [0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1]
  );
  return new THREE.AnimationClip('TestMixamo', 1.0, [
    hipsPos,
    spinePos,
    spineQuat,
    spineScale,
    refQuat,
  ]);
}

test('adaptMixamoClip strips non-Hips positions, scales, and reference tracks while scaling Hips.position', () => {
  const raw = buildFakeMixamoClip();
  const res = adaptMixamoClip(raw, {
    characterHeight: 5.435,
    animationRigHeight: 178.741,
    rootMotionMode: 'in_place',
  });

  assert.equal(res.stats.removedPositionTracks, 1);
  assert.equal(res.stats.removedScaleTracks, 1);
  assert.equal(res.stats.removedReferenceTracks, 1);
  assert.equal(res.stats.keptTrackCount, 2);
  assert.ok(res.clip.tracks.some((t) => t.name === 'mixamorigHips.position'));
  assert.ok(res.clip.tracks.some((t) => t.name === 'mixamorigSpine.quaternion'));

  const hipsTrack = res.clip.tracks.find((t) => t.name === 'mixamorigHips.position')!;
  const expectedScale = 5.435 / 178.741;
  // In-place zeroes X and Z
  assert.equal(hipsTrack.values[0], 0);
  assert.equal(hipsTrack.values[2], 0);
  assert.equal(hipsTrack.values[3], 0);
  assert.equal(hipsTrack.values[5], 0);
  assert.ok(Math.abs(hipsTrack.values[1] - 89 * expectedScale) < 1e-4);
});

test('adaptMixamoClip clamped mode prevents horizontal drift beyond maxHorizontalDrift', () => {
  const raw = buildFakeMixamoClip();
  const res = adaptMixamoClip(raw, {
    characterHeight: 5.435,
    animationRigHeight: 178.741,
    rootMotionMode: 'clamped',
    maxHorizontalDrift: 1.5,
  });
  const hipsTrack = res.clip.tracks.find((t) => t.name === 'mixamorigHips.position')!;
  for (let i = 0; i < hipsTrack.values.length; i += 3) {
    assert.ok(Math.abs(hipsTrack.values[i]) <= 1.5 + 1e-6);
    assert.ok(Math.abs(hipsTrack.values[i + 2]) <= 1.5 + 1e-6);
  }
});

test('groundActorToRingMat lifts sinking bones flush to RING_MAT_Y and clampInsideRing enforces ropes', () => {
  const root = new THREE.Group();
  root.position.set(0, 1.08, 0);
  const foot = new THREE.Bone();
  foot.name = 'mixamorigLeftFoot';
  foot.position.set(0, -0.25, 0);
  root.add(foot);

  const probes = collectFloorProbes(root);
  assert.equal(probes.length, 1);

  const grounded = groundActorToRingMat(root, probes, 1.08);
  assert.ok(grounded.appliedOffsetY > 0.3);

  const footWorld = new THREE.Vector3();
  foot.getWorldPosition(footWorld);
  assert.ok(Math.abs(footWorld.y - probes[0].radiusMeters - 1.08) < 1e-4);

  const clamped = clampInsideRing(4.0, -3.5);
  assert.equal(clamped.clamped, true);
  assert.equal(clamped.x, RING_SAFE_HALF_EXTENT);
  assert.equal(clamped.z, -RING_SAFE_HALF_EXTENT);
});
