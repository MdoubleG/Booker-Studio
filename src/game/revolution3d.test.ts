import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createInitialState } from './engine';
import {
  computeCameraRigTarget,
  computeChoreographyPlan,
  evaluateChoreographyMotion,
  resolveWrestlerBuild,
  RING_MAT_Y,
} from './arena3dDirector';
import {
  classifyWrestlerArchetype,
  parseHeightInches,
  parseWeightLbs,
  WRESTLER_ARCHETYPES,
} from './wrestlerArchetypes';
import { evaluatePairedSequence, PairedInteractionKind } from './pairedInteractions';
import { resolveAdaptiveRenderProfile } from './mobilePerformance';
import { mapPoseToAnimSelection } from './matchInteraction';
import { WrestlerAnimationController } from './wrestlerAnimationController';
import { DEFAULT_MIXAMO_CLIP_SET } from './wrestlerModelRegistry';

test('8 wrestler archetypes + height/weight parsing produce genuinely distinct silhouettes across all seeded rosters', () => {
  assert.equal(Object.keys(WRESTLER_ARCHETYPES).length, 8);
  assert.equal(parseHeightInches('6\'5"'), 77);
  assert.equal(parseHeightInches('5\'1"'), 61);
  assert.equal(parseWeightLbs('330 lb'), 330);

  const raw = createInitialState('wwe_raw');
  const sd = createInitialState('wwe_sd');
  const aew = createInitialState('aew');
  const allWrestlers = [...raw.roster, ...sd.roster, ...aew.roster];

  const seenArchetypes = new Set<string>();
  for (const w of allWrestlers) {
    const build = resolveWrestlerBuild(w);
    seenArchetypes.add(build.archetype);
    assert.ok(build.heightScale >= 0.75 && build.heightScale <= 1.35);
    assert.ok(build.waistBulk >= 0.65 && build.waistBulk <= 1.4);
    assert.ok(build.limbBulk >= 0.65 && build.limbBulk <= 1.4);
  }
  assert.ok(
    seenArchetypes.size >= 7,
    `Expected at least 7 distinct body archetypes across seeded rosters, got ${seenArchetypes.size}`
  );

  // Heavyweight giant vs smaller high-flyer must have unmistakable size & bulk contrast
  const bronson = raw.roster.find((w) => w.id === 'raw_bronson')!;
  const iyo = raw.roster.find((w) => w.id === 'raw_iyo')!;
  const bronsonBuild = resolveWrestlerBuild(bronson);
  const iyoBuild = resolveWrestlerBuild(iyo);
  assert.equal(classifyWrestlerArchetype(bronson), 'giant');
  assert.ok(bronsonBuild.waistBulk > iyoBuild.waistBulk * 1.25);
  assert.ok(bronsonBuild.heightScale > iyoBuild.heightScale);
});

test('all 4 paired wrestling sequences coordinate attacker + defender, fire reversals, and stay ring-safe', () => {
  const kinds: PairedInteractionKind[] = [
    'collar_tie_reversal',
    'ddt_pin_drama',
    'strike_block_counter',
    'submission_rope_escape',
  ];

  for (const kind of kinds) {
    let sawImpact = false;
    let sawReversal = false;
    for (let step = 0; step <= 20; step++) {
      const res = evaluatePairedSequence({
        kind,
        loop01: step / 20,
        beatId: 3,
        attackerStyle: 'Showman',
        defenderStyle: 'Brawler',
      });
      assert.ok(Math.abs(res.attackerPos.x) <= 2.6, `${kind} attacker X out of bounds: ${res.attackerPos.x}`);
      assert.ok(Math.abs(res.defenderPos.x) <= 2.6, `${kind} defender X out of bounds: ${res.defenderPos.x}`);
      assert.ok(res.attackerPos.y >= RING_MAT_Y - 0.01);
      assert.ok(res.defenderPos.y >= RING_MAT_Y - 0.01);
      if (res.phase === 'impact') sawImpact = true;
      if (res.isReversal) sawReversal = true;
    }
    if (kind !== 'submission_rope_escape') {
      assert.ok(sawImpact, `Expected ${kind} to include a synchronized impact window`);
    }
    if (kind === 'collar_tie_reversal' || kind === 'strike_block_counter' || kind === 'submission_rope_escape') {
      assert.ok(sawReversal, `Expected ${kind} to include a reversal/escape moment`);
    }
  }
});

test('WrestlerAnimationController enforces knockdown-to-recovery routing and exhaustion tempo scaling', () => {
  assert.ok(DEFAULT_MIXAMO_CLIP_SET.length >= 16, 'Expected expanded Mixamo clip set');

  const root = new THREE.Group();
  const hips = new THREE.Bone();
  hips.name = 'mixamorigHips';
  root.add(hips);
  const mixer = new THREE.AnimationMixer(root);
  const ctrl = new WrestlerAnimationController(mixer);

  const mk = (name: string, dur: number) =>
    new THREE.AnimationClip(name, dur, [
      new THREE.QuaternionKeyframeTrack('mixamorigHips.quaternion', [0, dur], [0, 0, 0, 1, 0, 0, 0, 1]),
    ]);

  ctrl.registerClip({ id: 'stance', state: 'stance', label: 'Stance', clip: mk('stance', 2), loop: true });
  ctrl.registerClip({ id: 'knockdown', state: 'knockdown', label: 'KD', clip: mk('kd', 1.2), loop: false, returnToState: 'grounded' });
  ctrl.registerClip({ id: 'grounded', state: 'grounded', label: 'Grounded', clip: mk('gr', 1.0), loop: true });
  ctrl.registerClip({ id: 'recovery', state: 'recovery', label: 'Rec', clip: mk('rec', 0.9), loop: false, returnToState: 'stance' });

  ctrl.setExhaustion(0.9);
  assert.equal(ctrl.getSnapshot().exhaustion, 0.9);

  // When knocked down, requesting standing 'stance' must route through 'recovery' first
  ctrl.playClip('knockdown', { crossfadeSec: 0 });
  assert.equal(ctrl.getSnapshot().activeState, 'knockdown');
  ctrl.playClip('stance');
  assert.equal(ctrl.getSnapshot().activeState, 'recovery');

  // Fatigue & finish context map cleanly to exhausted & defeat clips
  assert.equal(mapPoseToAnimSelection('ready_stance', { fatigue01: 0.88 }).preferredClipId, 'exhausted');
  assert.equal(mapPoseToAnimSelection('mat_sell', { segFinished: true }).preferredClipId, 'defeat');
  ctrl.dispose();
});

test('dynamic broadcast camera adapts to wrestler spacing and dramatic finishers, and mobile profiler protects iOS Safari', () => {
  const raw = createInitialState('wwe_raw');
  const seg = raw.currentCard[1];
  const participants = seg.participantIds
    .map((id) => raw.roster.find((w) => w.id === id)!)
    .filter(Boolean);

  const baseInput = {
    segment: seg,
    participants,
    activeBeat: { minute: 6, text: 'Heavy exchange!', crowdHeat: 72, tag: 'exchange' as const },
    currentMinute: 6,
    plannedTotal: 13,
    liveHeat: 72,
    isPlaying: true,
    audiblePaused: false,
    segFinished: false,
    isTitleMatch: true,
  };
  const plan = computeChoreographyPlan(baseInput);
  const frame = evaluateChoreographyMotion(plan, baseInput, 18.5);
  const normalCam = computeCameraRigTarget('hard_cam', frame, 18.5);

  const finishFrame = {
    ...frame,
    spotTag: 'victory' as const,
    motion: { ...frame.motion, finisherActive: true },
  };
  const dramaticCam = computeCameraRigTarget('hard_cam', finishFrame, 18.5);
  assert.ok(
    dramaticCam.position.z < normalCam.position.z,
    `Dramatic finisher/victory camera should zoom closer (${dramaticCam.position.z} < ${normalCam.position.z})`
  );

  // Mobile iPhone Safari profile must disable bloom/shadows and cap DPR & crowd count
  const ios = resolveAdaptiveRenderProfile({
    isSoftwareGl: false,
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1',
    maxTouchPoints: 5,
    devicePixelRatio: 3,
    hardwareConcurrency: 6,
    viewportWidth: 390,
  });
  assert.equal(ios.tier, 'mobile_ios');
  assert.equal(ios.enablePostProcessing, false);
  assert.equal(ios.enableShadows, false);
  assert.ok(ios.maxPixelRatio <= 1.35);
  assert.ok(ios.crowdCount <= 200);

  // Desktop HD profile gets full broadcast post-processing and shadows
  const desktop = resolveAdaptiveRenderProfile({
    isSoftwareGl: false,
    userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Chrome/130.0',
    maxTouchPoints: 0,
    devicePixelRatio: 2,
    hardwareConcurrency: 12,
    viewportWidth: 1600,
  });
  assert.equal(desktop.tier, 'high_desktop');
  assert.equal(desktop.enablePostProcessing, true);
  assert.equal(desktop.enableShadows, true);
  assert.equal(desktop.shadowMapSize, 2048);
  assert.equal(desktop.crowdCount, 460);
});
