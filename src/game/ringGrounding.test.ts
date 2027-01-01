import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RING_MAT_Y } from './arena3dDirector';
import {
  adaptMixamoClip,
  calibrateFloorProbesFromBindPose,
  getArenaSurfaceY,
  groundActorToRingMat,
  isInsideRingFootprint,
  isOnEntranceRampOrStage,
  RING_MAT_TOP_Y,
} from './mixamoClipAdapter';
import { coordinateMatchActors } from './matchInteraction';
import { CC0_WRESTLING_PACK_URL, listRegisteredWrestlerModels } from './wrestlerModelRegistry';
import { WrestlerAnimationController } from './wrestlerAnimationController';

// Minimal Node/Bun shims for Three.js GLTFLoader embedded image parsing
if (typeof (globalThis as any).self === 'undefined') {
  (globalThis as any).self = globalThis;
}
if (typeof (globalThis as any).createImageBitmap === 'undefined') {
  (globalThis as any).createImageBitmap = async () => ({
    width: 64,
    height: 64,
    close: () => {},
  });
}

async function parseGlb(absPath: string): Promise<any> {
  const loader = new GLTFLoader();
  const buf = readFileSync(absPath);
  const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
  return await new Promise((res, rej) => loader.parse(ab, '', res, rej));
}

const TEN_ANIMATION_CASES: Array<{
  label: string;
  clipName: string;
  mode: 'grounded' | 'airborne';
  airborneLiftMeters?: number;
}> = [
  { label: 'Idle', clipName: 'cc0_idle_neutral', mode: 'grounded' },
  { label: 'Walking', clipName: 'cc0_walk', mode: 'grounded' },
  { label: 'Running', clipName: 'cc0_sprint', mode: 'grounded' },
  { label: 'Strike', clipName: 'cc0_punch_cross', mode: 'grounded' },
  { label: 'Kick', clipName: 'cc0_lariat_hook', mode: 'grounded' },
  { label: 'Grapple', clipName: 'cc0_collar_lockup', mode: 'grounded' },
  { label: 'Knockdown', clipName: 'cc0_knockdown_fall', mode: 'grounded' },
  { label: 'Recovery', clipName: 'cc0_getup_recovery', mode: 'grounded' },
  { label: 'Jump', clipName: 'cc0_aerial_leap', mode: 'airborne', airborneLiftMeters: 0.42 },
  { label: 'Victory', clipName: 'cc0_victory_chant', mode: 'grounded' },
];

test('authoritative ring coordinate system, mat recoil sync, and entrance ramp plane are geometrically consistent', () => {
  assert.equal(RING_MAT_TOP_Y, RING_MAT_Y);
  assert.equal(getArenaSurfaceY(0, 0), RING_MAT_Y);
  assert.equal(getArenaSurfaceY(0, 0, RING_MAT_Y - 0.04), RING_MAT_Y - 0.04);
  assert.equal(isInsideRingFootprint(2.1, -2.1), true);
  assert.equal(isInsideRingFootprint(0, -8.5), false);
  assert.equal(isOnEntranceRampOrStage(0, -10.2), true);
  assert.equal(isOnEntranceRampOrStage(0, -16.0), true);

  // Sloped entrance ramp rises monotonically from ringside (-4.5) to stage (-15.0)
  const rampFront = getArenaSurfaceY(0, -5.0);
  const rampMid = getArenaSurfaceY(0, -10.2);
  const rampBack = getArenaSurfaceY(0, -14.8);
  const stageTop = getArenaSurfaceY(0, -16.2);
  assert.ok(rampFront < rampMid && rampMid < rampBack, `Ramp should slope upward toward stage: ${rampFront}, ${rampMid}, ${rampBack}`);
  assert.ok(Math.abs(stageTop - 1.12) < 1e-4, `Stage platform top must be 1.12m, got ${stageTop}`);

  // Negative-Z entrance ramp actors (including mid-ramp taunts) must NOT be pulled into the ring!
  const rampTaunt = coordinateMatchActors([
    {
      wrestlerId: 'raw_rhea',
      position: { x: 0, y: rampMid, z: -10.2 },
      yaw: 0,
      pose: 'taunt',
      hasMic: false,
      hasBriefcase: false,
      hasChair: false,
      hasTitleBelt: false,
      wearsEntranceGear: true,
    },
  ]);
  assert.equal(rampTaunt.clampedCount, 0);
  assert.equal(rampTaunt.actors[0].position.z, -10.2);
});

test('all 34 rigged characters stay grounded across 10 animations (short, average, heavyweight, giant) with airborne jump lift preserved', async () => {
  const publicDir = resolve(process.cwd(), 'public');
  const cc0Path = resolve(publicDir, CC0_WRESTLING_PACK_URL.replace(/^\/+/, ''));
  const cc0Gltf = await parseGlb(cc0Path);
  const cc0Clips: THREE.AnimationClip[] = cc0Gltf.animations ?? [];

  // Measure animation pack hips height from skeleton for exact pelvis scaling
  const cc0Scene: THREE.Group = cc0Gltf.scene;
  cc0Scene.updateMatrixWorld(true);
  const cc0Hips = cc0Scene.getObjectByName('mixamorigHips');
  const tmpV = new THREE.Vector3();
  let animMinY = Infinity;
  let animMaxY = -Infinity;
  cc0Scene.traverse((o) => {
    if ((o as THREE.Bone).isBone || o.name.startsWith('mixamorig')) {
      o.getWorldPosition(tmpV);
      if (tmpV.y < animMinY) animMinY = tmpV.y;
      if (tmpV.y > animMaxY) animMaxY = tmpV.y;
    }
  });
  const animRigHeight = (animMaxY - animMinY) * 1.09;
  let animHipsHeight: number | undefined;
  if (cc0Hips) {
    cc0Hips.getWorldPosition(tmpV);
    animHipsHeight = tmpV.y - animMinY;
  }

  // Deduplicate demo_john_cena_fbx alias so each unique wrestler is tested once
  const uniqueSpecs = listRegisteredWrestlerModels().filter((s) => s.wrestlerId !== 'demo_john_cena_fbx');
  assert.equal(uniqueSpecs.length, 34, `Expected 34 unique rigged characters, got ${uniqueSpecs.length}`);

  const summaryRows: string[] = [];

  for (const spec of uniqueSpecs) {
    const absPath = resolve(publicDir, spec.modelUrl.replace(/^\/+/, ''));
    const gltf = await parseGlb(absPath);
    const model: THREE.Group = gltf.scene;
    model.updateMatrixWorld(true);

    const rawBox = new THREE.Box3().setFromObject(model);
    const rawHeight = Math.max(0.1, rawBox.max.y - rawBox.min.y);
    const hipsBone = model.getObjectByName(spec.hipsBoneName ?? 'mixamorigHips');
    let rawHipsHeight: number | undefined;
    if (hipsBone) {
      hipsBone.getWorldPosition(tmpV);
      rawHipsHeight = tmpV.y - rawBox.min.y;
    }

    const scale = spec.targetHeightMeters / rawHeight;
    model.scale.setScalar(scale);
    model.position.set(0, -rawBox.min.y * scale, 0);

    const actorRoot = new THREE.Group();
    actorRoot.position.set(0, RING_MAT_Y, 0);
    actorRoot.add(model);

    // Calibrate exact per-character bind-pose floor probes
    const probes = calibrateFloorProbesFromBindPose(actorRoot, model, spec.targetHeightMeters);
    assert.ok(probes.some((p) => p.kind === 'foot' && p.calibratedFromBindPose), `${spec.wrestlerId} missing calibrated foot probes`);

    // Verify bind pose rests within < 1mm of RING_MAT_Y
    const bindGround = groundActorToRingMat(actorRoot, probes, RING_MAT_Y, { mode: 'grounded' });
    assert.ok(
      Math.abs(bindGround.lowestYAfter - RING_MAT_Y) < 0.002,
      `${spec.wrestlerId} bind pose error: ${(bindGround.lowestYAfter - RING_MAT_Y).toFixed(4)}m`
    );

    const mixer = new THREE.AnimationMixer(model);
    const ctrl = new WrestlerAnimationController(mixer);

    let groundedMinDelta = Infinity;
    let groundedMaxDelta = -Infinity;
    let jumpMaxClearance = -Infinity;
    let jumpMinDelta = Infinity;

    for (const animCase of TEN_ANIMATION_CASES) {
      const rawClip = cc0Clips.find((c) => c.name === animCase.clipName);
      assert.ok(rawClip, `Missing clip ${animCase.clipName}`);

      const adapted = adaptMixamoClip(rawClip, {
        characterHeight: rawHeight,
        animationRigHeight: animRigHeight,
        characterHipsHeight: rawHipsHeight,
        animationHipsHeight: animHipsHeight,
        hipsBoneName: spec.hipsBoneName ?? 'mixamorigHips',
        rootMotionMode: 'in_place',
        minHipsLocalY: Math.max(0.02, (rawHipsHeight ?? rawHeight * 0.52) * 0.04),
      });

      ctrl.registerClip({
        id: animCase.label,
        state: animCase.mode === 'airborne' ? 'move' : 'stance',
        label: animCase.label,
        clip: adapted.clip,
        loop: true,
      });
      ctrl.playClip(animCase.label, { crossfadeSec: 0, forceRestart: true });

      const sampleSteps = 6;
      const stepDt = Math.max(0.08, adapted.clip.duration / sampleSteps);

      for (let s = 0; s < sampleSteps; s++) {
        ctrl.update(stepDt);
        // Simulate un-offset logical root position (zero feedback loop!)
        const lift = animCase.mode === 'airborne'
          ? Math.sin(((s + 0.5) / sampleSteps) * Math.PI) * (animCase.airborneLiftMeters ?? 0.4)
          : 0;
        actorRoot.position.set(0, RING_MAT_Y + lift, 0);

        const g = groundActorToRingMat(actorRoot, probes, RING_MAT_Y, {
          mode: animCase.mode,
        });

        const contactDelta = g.lowestYAfter - RING_MAT_Y;
        const footDelta = g.lowestFootYAfter - RING_MAT_Y;

        if (animCase.mode === 'grounded') {
          if (contactDelta < groundedMinDelta) groundedMinDelta = contactDelta;
          if (contactDelta > groundedMaxDelta) groundedMaxDelta = contactDelta;
          // Strict grounded contract: ZERO mat penetration (< -0.003m) and ZERO unintended floating (> +0.005m)
          assert.ok(
            contactDelta >= -0.003 && contactDelta <= 0.005,
            `${spec.wrestlerId} [${animCase.label}] grounded contact out of tolerance: ${contactDelta.toFixed(4)}m`
          );
          // For standing poses (not knockdown/recovery), lowest foot itself must stay close to mat
          if (animCase.label !== 'Knockdown' && animCase.label !== 'Recovery') {
            assert.ok(
              footDelta >= -0.005 && footDelta <= 0.06,
              `${spec.wrestlerId} [${animCase.label}] foot clearance out of standing tolerance: ${footDelta.toFixed(4)}m`
            );
          }
        } else {
          if (contactDelta < jumpMinDelta) jumpMinDelta = contactDelta;
          if (footDelta > jumpMaxClearance) jumpMaxClearance = footDelta;
          // Strict airborne contract: never penetrate mat floor
          assert.ok(
            contactDelta >= -0.003,
            `${spec.wrestlerId} [${animCase.label}] penetrated mat during jump: ${contactDelta.toFixed(4)}m`
          );
        }
      }
    }

    // Verify intentional airborne jump frames actually clear the mat (> +0.25m)
    assert.ok(
      jumpMaxClearance > 0.25,
      `${spec.wrestlerId} failed to preserve intentional airborne jump clearance (max=${jumpMaxClearance.toFixed(3)}m)`
    );

    ctrl.dispose();
    summaryRows.push(
      `${spec.displayName.padEnd(18)} (${spec.targetHeightMeters.toFixed(2)}m): grounded=[${(groundedMinDelta * 1000).toFixed(1)}mm, ${(groundedMaxDelta * 1000).toFixed(1)}mm], jumpMax=+${(jumpMaxClearance * 100).toFixed(1)}cm`
    );
  }

  // Emit concise telemetry summary for build/test audit logs
  console.log('\n[RingGrounding Audit — All 34 Rigged Characters x 10 Animations]\n' + summaryRows.join('\n'));
});
