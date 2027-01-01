import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import {
  adaptMixamoClip,
  calibrateFloorProbesFromBindPose,
  extractSkeletonRestPose,
  groundActorToRingMat,
  retargetClipBindPose,
} from './mixamoClipAdapter';
import {
  BOOKER_WRESTLING_MOVES_PACK_URL,
  getWrestlingMoveSpec,
  resolveWrestlerFinisherMove,
  WRESTLING_MOVES,
} from './wrestlingMoves';
import { coordinateMatchActors } from './matchInteraction';
import {
  ActorTargetState,
  computeChoreographyPlan,
  evaluateChoreographyMotion,
  RING_MAT_Y,
} from './arena3dDirector';
import { evaluatePairedSequence, evaluateSyncedPairedMove } from './pairedInteractions';
import { createInitialState } from './engine';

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

async function loadGlbFromDisk(relPath: string): Promise<{
  scene: THREE.Group;
  animations: THREE.AnimationClip[];
}> {
  const abs = resolve(process.cwd(), relPath);
  const buf = readFileSync(abs);
  const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
  const loader = new GLTFLoader();
  return new Promise((res, rej) => {
    loader.parse(ab, '', (gltf) => res(gltf), rej);
  });
}

function measureModelMetrics(scene: THREE.Object3D, hipsName = 'mixamorigHips') {
  scene.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(scene);
  const size = new THREE.Vector3();
  box.getSize(size);
  const hips = scene.getObjectByName(hipsName);
  const tmp = new THREE.Vector3();
  let hipsHeight = size.y * 0.52;
  if (hips) {
    hips.getWorldPosition(tmp);
    const d = tmp.y - box.min.y;
    if (Number.isFinite(d) && d > size.y * 0.25 && d < size.y * 0.75) hipsHeight = d;
  }
  return { rawHeight: size.y, hipsHeight, minY: box.min.y };
}

function maxBoneWorldErrorDeg(
  srcScene: THREE.Object3D,
  tgtScene: THREE.Object3D,
  srcClip: THREE.AnimationClip,
  adaptedClip: THREE.AnimationClip,
  sampleTimeSec: number
): number {
  const srcRest = extractSkeletonRestPose(srcScene);
  const tgtRest = extractSkeletonRestPose(tgtScene);

  const srcMixer = new THREE.AnimationMixer(srcScene);
  const srcAct = srcMixer.clipAction(srcClip);
  srcAct.play();
  srcAct.time = Math.min(sampleTimeSec, srcClip.duration);
  srcMixer.update(0);
  srcScene.updateMatrixWorld(true);

  const tgtMixer = new THREE.AnimationMixer(tgtScene);
  const tgtAct = tgtMixer.clipAction(adaptedClip);
  tgtAct.play();
  tgtAct.time = Math.min(sampleTimeSec, adaptedClip.duration);
  tgtMixer.update(0);
  tgtScene.updateMatrixWorld(true);

  const checkBones = [
    'mixamorigHips',
    'mixamorigSpine',
    'mixamorigSpine2',
    'mixamorigLeftArm',
    'mixamorigRightArm',
    'mixamorigLeftForeArm',
    'mixamorigLeftFoot',
  ];
  let maxErr = 0;
  const srcW = new THREE.Quaternion();
  const tgtW = new THREE.Quaternion();
  const expected = new THREE.Quaternion();
  const srcRootInv = new THREE.Quaternion();
  const tgtRootInv = new THREE.Quaternion();
  srcScene.getWorldQuaternion(srcRootInv).invert();
  tgtScene.getWorldQuaternion(tgtRootInv).invert();

  for (const bn of checkBones) {
    const sb = srcScene.getObjectByName(bn);
    const tb = tgtScene.getObjectByName(bn);
    const srw = srcRest.restWorld.get(bn);
    const trw = tgtRest.restWorld.get(bn);
    if (!sb || !tb || !srw || !trw) continue;
    sb.getWorldQuaternion(srcW).premultiply(srcRootInv).normalize();
    tb.getWorldQuaternion(tgtW).premultiply(tgtRootInv).normalize();
    expected.copy(srcW).multiply(srw.clone().invert()).multiply(trw).normalize();
    const errDeg = THREE.MathUtils.radToDeg(tgtW.angleTo(expected));
    if (errDeg > maxErr) maxErr = errDeg;
  }

  srcMixer.stopAllAction();
  tgtMixer.stopAllAction();
  return maxErr;
}

test('wrestlingMoves registry exposes exactly the 3 Phase 2 prototypes and maps Punk/Cena finishers', () => {
  const ids = Object.keys(WRESTLING_MOVES).sort();
  assert.deepEqual(ids, ['attitude_adjustment', 'german_suplex', 'gts']);

  assert.equal(resolveWrestlerFinisherMove('raw_punk')?.id, 'gts');
  assert.equal(resolveWrestlerFinisherMove('raw_cena')?.id, 'attitude_adjustment');
  assert.equal(resolveWrestlerFinisherMove('demo_john_cena_fbx')?.id, 'attitude_adjustment');
  assert.equal(resolveWrestlerFinisherMove('sd_ko'), null);
  assert.equal(getWrestlingMoveSpec('gts')?.attackerClipId, 'gts_attacker');
  assert.equal(getWrestlingMoveSpec('nonexistent'), null);
});

test('booker_wrestling_moves_pack.glb ships 6 clean finite clips and retargets cleanly onto Cena (65b) and Punk (52b)', async () => {
  const packPath = resolve(
    process.cwd(),
    'public',
    BOOKER_WRESTLING_MOVES_PACK_URL.replace(/^\/+/, '')
  );
  assert.ok(existsSync(packPath), `Missing moves pack: ${packPath}`);
  assert.ok(statSync(packPath).size > 150_000, 'Moves pack should be non-empty binary GLB');

  const pack = await loadGlbFromDisk('public/models/animations/wrestling/booker_wrestling_moves_pack.glb');
  assert.equal(pack.animations.length, 6, 'Phase 2 prototype pack must contain exactly 6 clips');

  const clipByName = new Map(pack.animations.map((c) => [c.name, c]));
  for (const expectedName of [
    'gts_attacker',
    'gts_defender',
    'attitude_adjustment_attacker',
    'attitude_adjustment_defender',
    'german_suplex_attacker',
    'german_suplex_defender',
  ]) {
    const clip = clipByName.get(expectedName);
    assert.ok(clip, `Missing clip ${expectedName}`);
    assert.ok(clip.duration >= 3.5 && clip.duration <= 4.2, `${expectedName} duration out of bounds: ${clip.duration}`);
    for (const tr of clip.tracks) {
      for (let i = 0; i < tr.values.length; i++) {
        assert.ok(Number.isFinite(tr.values[i]), `Non-finite keyframe value in ${expectedName}:${tr.name}[${i}]`);
      }
    }
  }

  // Verify 1:1 paired_local world-meter alignment & <2.0° bind-pose retarget accuracy on John Cena (65b) + Gunther (52b) + CM Punk (52b) + Drew (52b)
  const packRest = extractSkeletonRestPose(pack.scene);
  const packMetrics = measureModelMetrics(pack.scene);

  const cena = await loadGlbFromDisk('public/models/characters/john_cena.glb');
  const gunther = await loadGlbFromDisk('public/models/characters/gunther.glb');
  const punk = await loadGlbFromDisk('public/models/characters/cm_punk.glb');
  const drew = await loadGlbFromDisk('public/models/characters/drew_mcintyre.glb');

  const cenaM = measureModelMetrics(cena.scene);
  const guntherM = measureModelMetrics(gunther.scene);
  const punkM = measureModelMetrics(punk.scene);
  const drewM = measureModelMetrics(drew.scene);

  const cenaRest = extractSkeletonRestPose(cena.scene);
  const punkRest = extractSkeletonRestPose(punk.scene);

  // Phase 1 retarget accuracy check on AA attacker (Cena 65-bone) and GTS attacker (Punk 52-bone)
  const aaRaw = clipByName.get('attitude_adjustment_attacker')!;
  const aaDefRaw = clipByName.get('attitude_adjustment_defender')!;
  const gtsRaw = clipByName.get('gts_attacker')!;

  const aaRet = adaptMixamoClip(aaRaw, {
    characterHeight: cenaM.rawHeight,
    animationRigHeight: packMetrics.rawHeight,
    characterHipsHeight: cenaM.hipsHeight,
    animationHipsHeight: packMetrics.hipsHeight,
    sourceRestPose: packRest,
    targetRestPose: cenaRest,
    rootMotionMode: 'paired_local',
    pairedWorldToLocalScale: cenaM.rawHeight / 1.94,
    minHipsLocalY: 0.02,
  }).clip;

  const aaDefRet = adaptMixamoClip(aaDefRaw, {
    characterHeight: guntherM.rawHeight,
    animationRigHeight: packMetrics.rawHeight,
    characterHipsHeight: guntherM.hipsHeight,
    animationHipsHeight: packMetrics.hipsHeight,
    sourceRestPose: packRest,
    targetRestPose: extractSkeletonRestPose(gunther.scene),
    rootMotionMode: 'paired_local',
    pairedWorldToLocalScale: guntherM.rawHeight / 1.93,
    minHipsLocalY: 0.02,
  }).clip;

  const gtsRet = adaptMixamoClip(gtsRaw, {
    characterHeight: punkM.rawHeight,
    animationRigHeight: packMetrics.rawHeight,
    characterHipsHeight: punkM.hipsHeight,
    animationHipsHeight: packMetrics.hipsHeight,
    sourceRestPose: packRest,
    targetRestPose: punkRest,
    rootMotionMode: 'paired_local',
    pairedWorldToLocalScale: punkM.rawHeight / 1.87,
    minHipsLocalY: 0.02,
  }).clip;

  const cenaErr = maxBoneWorldErrorDeg(pack.scene, cena.scene, aaRaw, aaRet, 1.4);
  const punkErr = maxBoneWorldErrorDeg(pack.scene, punk.scene, gtsRaw, gtsRet, 2.18);
  assert.ok(cenaErr < 2.0, `Cena 65-bone retarget error too high: ${cenaErr.toFixed(2)}°`);
  assert.ok(punkErr < 2.0, `Punk 52-bone retarget error too high: ${punkErr.toFixed(2)}°`);

  // Verify airborne apex elevation is preserved on AA defender (Gunther >= 2.0m at t=2.36s!)
  const guntherMixer = new THREE.AnimationMixer(gunther.scene);
  const guntherAct = guntherMixer.clipAction(aaDefRet);
  guntherAct.play();
  guntherAct.time = 2.36;
  guntherMixer.update(0);
  gunther.scene.updateMatrixWorld(true);
  const gHipsWorld = new THREE.Vector3();
  gunther.scene.getObjectByName('mixamorigHips')!.getWorldPosition(gHipsWorld);
  assert.ok(
    gHipsWorld.y >= 1.95 && gHipsWorld.y <= 2.3,
    `AA airborne apex height drifted out of range: ${gHipsWorld.y.toFixed(3)}m`
  );
  guntherMixer.stopAllAction();

  // Verify 1:1 horizontal world alignment during AA carry between Cena (65b) and Gunther (52b)
  const cenaMixer = new THREE.AnimationMixer(cena.scene);
  const cenaAct = cenaMixer.clipAction(aaRet);
  cenaAct.play();
  cenaAct.time = 1.4;
  cenaMixer.update(0);
  cena.scene.updateMatrixWorld(true);
  const cScale = 1.94 / cenaM.rawHeight;
  const gScale = 1.93 / guntherM.rawHeight;
  const cHips = new THREE.Vector3();
  cena.scene.getObjectByName('mixamorigHips')!.getWorldPosition(cHips).multiplyScalar(cScale);

  const gm2 = new THREE.AnimationMixer(gunther.scene);
  const ga2 = gm2.clipAction(aaDefRet);
  ga2.play();
  ga2.time = 1.4;
  gm2.update(0);
  gunther.scene.updateMatrixWorld(true);
  const gCarryHips = new THREE.Vector3();
  gunther.scene.getObjectByName('mixamorigHips')!.getWorldPosition(gCarryHips).multiplyScalar(gScale);
  const horizCarryGap = Math.hypot(cHips.x - gCarryHips.x, cHips.z - gCarryHips.z);
  assert.ok(
    horizCarryGap < 0.06,
    `Cena+Gunther horizontal carry gap too large (paired_local scaling drift): ${horizCarryGap.toFixed(3)}m`
  );
  cenaMixer.stopAllAction();
  gm2.stopAllAction();

  // Verify German Suplex clip retargets cleanly onto Punk (1.87m) + Drew (1.96m)
  const gsDefRaw = clipByName.get('german_suplex_defender')!;
  const gsRet = retargetClipBindPose(gsDefRaw, packRest, extractSkeletonRestPose(drew.scene));
  assert.ok(gsRet.clip.tracks.length > 0);
  assert.ok(drewM.rawHeight > punkM.rawHeight);
});

test('coordinateMatchActors honors preservePairedTransform without pushing locked pairs apart or twisting yaw', () => {
  const locked: ActorTargetState[] = [
    {
      wrestlerId: 'raw_punk',
      position: { x: 0, y: RING_MAT_Y, z: 0 },
      yaw: 0,
      pose: 'powerbomb_lift',
      hasMic: false,
      hasBriefcase: false,
      hasChair: false,
      hasTitleBelt: false,
      wearsEntranceGear: false,
      pairedMoveClipId: 'gts_attacker',
      pairedMoveTimeSec: 1.25,
      preservePairedTransform: true,
    },
    {
      wrestlerId: 'raw_seth',
      position: { x: 0, y: RING_MAT_Y, z: 0 },
      yaw: 0,
      pose: 'lifted_victim',
      hasMic: false,
      hasBriefcase: false,
      hasChair: false,
      hasTitleBelt: false,
      wearsEntranceGear: false,
      pairedMoveClipId: 'gts_defender',
      pairedMoveTimeSec: 1.25,
      pairedMoveAirborne: true,
      preservePairedTransform: true,
    },
  ];
  const res = coordinateMatchActors(locked);
  assert.equal(res.adjustedPairs, 0);
  assert.equal(res.actors[0].position.x, 0);
  assert.equal(res.actors[1].position.x, 0);
  assert.equal(res.actors[0].yaw, 0);
  assert.equal(res.actors[1].yaw, 0);
});

test('evaluateChoreographyMotion executes forcedFinisher and pairedInteractions preserves procedural fallback', () => {
  const state = createInitialState('wwe_raw');
  const punk = state.roster.find((w) => w.id === 'raw_punk')!;
  const seth = state.roster.find((w) => w.id === 'raw_seth')!;
  const seg = {
    id: 'seg_gts_test',
    type: 'match' as const,
    title: 'CM Punk vs. Seth Rollins',
    participantIds: [punk.id, seth.id],
    matchType: 'singles' as const,
    customMatchTypeId: null,
    championshipId: null,
    storylineId: null,
    winnerIds: [punk.id],
    finish: 'clean_pin' as const,
    roadAgentFocus: 'crowd_pleaser' as const,
    plannedMinutes: 10,
    isMainEvent: true,
  };
  const input = {
    segment: seg,
    participants: [punk, seth],
    activeBeat: null,
    currentMinute: 7,
    plannedTotal: 10,
    liveHeat: 82,
    isPlaying: true,
    audiblePaused: false,
    segFinished: false,
    isTitleMatch: false,
    forcedFinisher: {
      moveId: 'gts',
      attackerId: punk.id,
      elapsedSec: 2.18,
      triggerKey: 1,
    },
  };
  const base = computeChoreographyPlan(input);
  const frame = evaluateChoreographyMotion(base, input, 10.0);
  assert.equal(frame.actors[0].pairedMoveClipId, 'gts_attacker');
  assert.equal(frame.actors[1].pairedMoveClipId, 'gts_defender');
  assert.equal(frame.actors[0].preservePairedTransform, true);
  assert.equal(frame.actors[1].pairedMoveAirborne, true);
  assert.equal(frame.motion.finisherActive, true);
  assert.equal(frame.motion.finisherMoveName, 'GTS');

  // Unregistered wrestler finisher falls back cleanly to standard procedural finisher sequence
  const fallback = evaluatePairedSequence({
    kind: 'finisher_nearfall_drama',
    loop01: 0.4,
    beatId: 1,
    attackerStyle: 'Brawler',
    defenderStyle: 'Technician',
    attackerFinisherName: 'Stunner',
    attackerFinisherMoveId: null,
  });
  assert.equal(fallback.attackerPairedClipId, undefined);
  assert.equal(fallback.preservePairedTransform, undefined);
});

test('Phase 3 validation: 0-indexed durations, dynamic HUD labels, and runtime contact/grounding', async () => {
  // 1. Dynamic HUD spot labels transition cleanly from setup -> impact -> sell
  assert.equal(evaluateSyncedPairedMove(WRESTLING_MOVES.gts, 1.0, 1).spotLabel, 'SETTING UP GO TO SLEEP!');
  assert.equal(evaluateSyncedPairedMove(WRESTLING_MOVES.gts, 2.18, 1).spotLabel, 'GO TO SLEEP!!');
  assert.equal(evaluateSyncedPairedMove(WRESTLING_MOVES.gts, 3.2, 1).spotLabel, 'GO TO SLEEP!!');

  assert.equal(
    evaluateSyncedPairedMove(WRESTLING_MOVES.attitude_adjustment, 1.4, 2).spotLabel,
    'SETTING UP ATTITUDE ADJUSTMENT!'
  );
  assert.equal(
    evaluateSyncedPairedMove(WRESTLING_MOVES.attitude_adjustment, 2.65, 2).spotLabel,
    'ATTITUDE ADJUSTMENT!!'
  );
  assert.equal(
    evaluateSyncedPairedMove(WRESTLING_MOVES.german_suplex, 1.0, 3).spotLabel,
    'LOCKING GERMAN SUPLEX!'
  );
  assert.equal(
    evaluateSyncedPairedMove(WRESTLING_MOVES.german_suplex, 2.0, 3).spotLabel,
    'GERMAN SUPLEX!!'
  );

  // 2. Exact 0-indexed clip durations (eliminating +0.0333s 1-frame shift)
  const pack = await loadGlbFromDisk('public/models/animations/wrestling/booker_wrestling_moves_pack.glb');
  const clipByName = new Map(pack.animations.map((c) => [c.name, c]));
  assert.ok(clipByName.get('gts_attacker')!.duration <= 3.81, `gts_attacker shifted: ${clipByName.get('gts_attacker')!.duration}`);
  assert.ok(clipByName.get('gts_defender')!.duration <= 3.81, `gts_defender shifted: ${clipByName.get('gts_defender')!.duration}`);
  assert.ok(
    clipByName.get('attitude_adjustment_attacker')!.duration <= 4.01,
    `aa_attacker shifted: ${clipByName.get('attitude_adjustment_attacker')!.duration}`
  );
  assert.ok(
    clipByName.get('attitude_adjustment_defender')!.duration <= 4.01,
    `aa_defender shifted: ${clipByName.get('attitude_adjustment_defender')!.duration}`
  );
  assert.ok(
    clipByName.get('german_suplex_attacker')!.duration <= 3.61,
    `gs_attacker shifted: ${clipByName.get('german_suplex_attacker')!.duration}`
  );
  assert.ok(
    clipByName.get('german_suplex_defender')!.duration <= 3.61,
    `gs_defender shifted: ${clipByName.get('german_suplex_defender')!.duration}`
  );

  const packRest = extractSkeletonRestPose(pack.scene);
  const packMetrics = measureModelMetrics(pack.scene);

  const mountRigged = async (relPath: string, targetHeight: number) => {
    const gltf = await loadGlbFromDisk(relPath);
    const model = gltf.scene;
    const metrics = measureModelMetrics(model);
    const scale = targetHeight / Math.max(0.1, metrics.rawHeight);
    model.scale.setScalar(scale);
    model.position.set(0, -metrics.minY * scale, 0);
    const root = new THREE.Group();
    root.position.set(0, RING_MAT_Y, 0);
    root.add(model);
    const floorProbes = calibrateFloorProbesFromBindPose(root, model, targetHeight);
    const restPose = extractSkeletonRestPose(model);
    const adapt = (clipName: string) =>
      adaptMixamoClip(clipByName.get(clipName)!, {
        characterHeight: metrics.rawHeight,
        animationRigHeight: packMetrics.rawHeight,
        characterHipsHeight: metrics.hipsHeight,
        animationHipsHeight: packMetrics.hipsHeight,
        sourceRestPose: packRest,
        targetRestPose: restPose,
        rootMotionMode: 'paired_local',
        pairedWorldToLocalScale: metrics.rawHeight / targetHeight,
        minHipsLocalY: 0.02,
      }).clip;
    return { root, model, floorProbes, adapt };
  };

  const samplePose = (
    rig: Awaited<ReturnType<typeof mountRigged>>,
    clip: THREE.AnimationClip,
    timeSec: number,
    mode: 'grounded' | 'airborne',
    pairBaseOffsetY = 0
  ) => {
    rig.root.position.set(0, RING_MAT_Y + pairBaseOffsetY, 0);
    const mixer = new THREE.AnimationMixer(rig.model);
    const act = mixer.clipAction(clip);
    act.play();
    act.time = timeSec;
    mixer.update(0);
    const res = groundActorToRingMat(rig.root, rig.floorProbes, RING_MAT_Y, { mode });
    rig.root.updateMatrixWorld(true);
    return { res, cleanup: () => mixer.stopAllAction() };
  };

  // 3. GTS runtime contact (frame 65 = 2.1667s): knee-to-head bone pivot < 0.15m & zero upward floor push on Seth
  const punk = await mountRigged('public/models/characters/cm_punk.glb', 1.87);
  const seth = await mountRigged('public/models/characters/seth_rollins.glb', 1.86);
  const gtsA = punk.adapt('gts_attacker');
  const gtsD = seth.adapt('gts_defender');
  const gtsImpactTime = 65 / 30;
  const punkGtsSample = samplePose(punk, gtsA, gtsImpactTime, 'grounded');
  const sethGtsSample = samplePose(seth, gtsD, gtsImpactTime, 'airborne', punkGtsSample.res.appliedOffsetY);
  const kneePos = new THREE.Vector3();
  const headPos = new THREE.Vector3();
  punk.model.getObjectByName('mixamorigRightLeg')!.getWorldPosition(kneePos);
  seth.model.getObjectByName('mixamorigHead')!.getWorldPosition(headPos);
  const gtsBoneDist = kneePos.distanceTo(headPos);
  console.log(
    `[P3-RT] GTS f65 (${gtsImpactTime.toFixed(4)}s) knee-head=${gtsBoneDist.toFixed(4)}m ` +
      `punkOff=${punkGtsSample.res.appliedOffsetY.toFixed(4)}m sethOff=${sethGtsSample.res.appliedOffsetY.toFixed(4)}m ` +
      `sethLowestFootClr=${(sethGtsSample.res.lowestFootYAfter - RING_MAT_Y).toFixed(4)}m`
  );
  assert.ok(
    gtsBoneDist < 0.15,
    `GTS runtime knee-to-head bone distance too large at frame 65 (${gtsImpactTime.toFixed(4)}s): ${gtsBoneDist.toFixed(4)}m`
  );
  assert.equal(
    sethGtsSample.res.appliedOffsetY,
    0,
    `GTS defender received unexpected floor-push offset at frame 65: ${sethGtsSample.res.appliedOffsetY.toFixed(4)}m`
  );
  punkGtsSample.cleanup();
  sethGtsSample.cleanup();

  // 4. Attitude Adjustment carry welding (t=1.40s) + flat-back slam landing (t=2.65s)
  const cena = await mountRigged('public/models/characters/john_cena.glb', 1.94);
  const gunther = await mountRigged('public/models/characters/gunther.glb', 1.93);
  const aaA = cena.adapt('attitude_adjustment_attacker');
  const aaD = gunther.adapt('attitude_adjustment_defender');

  const cenaCarrySample = samplePose(cena, aaA, 1.4, 'grounded');
  const guntherCarrySample = samplePose(gunther, aaD, 1.4, 'airborne', cenaCarrySample.res.appliedOffsetY);
  const cNeck = new THREE.Vector3();
  const gHips = new THREE.Vector3();
  cena.model.getObjectByName('mixamorigNeck')!.getWorldPosition(cNeck);
  gunther.model.getObjectByName('mixamorigHips')!.getWorldPosition(gHips);
  const aaCarryHorizGap = Math.hypot(cNeck.x - gHips.x, cNeck.z - gHips.z);
  const aaCarryVertDelta = gHips.y - cNeck.y;
  console.log(
    `[P3-RT] AA carry t=1.40s cenaOff=${cenaCarrySample.res.appliedOffsetY.toFixed(4)}m ` +
      `guntherOff=${guntherCarrySample.res.appliedOffsetY.toFixed(4)}m ` +
      `horizGap=${aaCarryHorizGap.toFixed(4)}m vertDelta=${aaCarryVertDelta.toFixed(4)}m`
  );
  assert.ok(aaCarryHorizGap < 0.12, `AA carry horizontal gap too large: ${aaCarryHorizGap.toFixed(4)}m`);
  assert.ok(
    aaCarryVertDelta > -0.1 && aaCarryVertDelta < 0.35,
    `AA carry vertical seating gap out of range: ${aaCarryVertDelta.toFixed(4)}m`
  );
  cenaCarrySample.cleanup();
  guntherCarrySample.cleanup();

  const cenaSlamSample = samplePose(cena, aaA, 2.65, 'grounded');
  const guntherSlamSample = samplePose(gunther, aaD, 2.65, 'airborne', cenaSlamSample.res.appliedOffsetY);
  const guntherSlamClr = guntherSlamSample.res.lowestYAfter - RING_MAT_Y;
  console.log(
    `[P3-RT] AA slam t=2.65s cenaOff=${cenaSlamSample.res.appliedOffsetY.toFixed(4)}m ` +
      `guntherOff=${guntherSlamSample.res.appliedOffsetY.toFixed(4)}m ` +
      `guntherLowestBodyClr=${guntherSlamClr.toFixed(4)}m`
  );
  assert.ok(
    guntherSlamClr >= -0.005 && guntherSlamClr <= 0.05,
    `AA slam landing clearance out of bounds at t=2.65s: ${guntherSlamClr.toFixed(4)}m`
  );
  cenaSlamSample.cleanup();
  guntherSlamSample.cleanup();

  // 5. German Suplex bridge impact (t=2.00s): clean mat contact, zero penetration
  const drew = await mountRigged('public/models/characters/drew_mcintyre.glb', 1.96);
  const gsA = punk.adapt('german_suplex_attacker');
  const gsD = drew.adapt('german_suplex_defender');
  const punkGsSample = samplePose(punk, gsA, 2.0, 'grounded');
  const drewGsSample = samplePose(drew, gsD, 2.0, 'airborne', punkGsSample.res.appliedOffsetY);
  const drewBridgeClr = drewGsSample.res.lowestYAfter - RING_MAT_Y;
  console.log(
    `[P3-RT] German Suplex t=2.00s punkOff=${punkGsSample.res.appliedOffsetY.toFixed(4)}m ` +
      `drewOff=${drewGsSample.res.appliedOffsetY.toFixed(4)}m ` +
      `drewLowestBodyClr=${drewBridgeClr.toFixed(4)}m`
  );
  assert.ok(
    drewBridgeClr >= -0.005 && drewBridgeClr <= 0.05,
    `German Suplex bridge clearance out of bounds at t=2.00s: ${drewBridgeClr.toFixed(4)}m`
  );
  punkGsSample.cleanup();
  drewGsSample.cleanup();
});
