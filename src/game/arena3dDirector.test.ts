import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ChoreographyInput,
  computeCameraRigTarget,
  computeChoreographyPlan,
  evaluateChoreographyMotion,
  getBrandArenaPalette,
  resolveWrestlerBuild,
} from './arena3dDirector';
import { createInitialState } from './engine';
import { BookedSegment } from './types';

test('getBrandArenaPalette returns distinct brand colors for RAW, SmackDown, and AEW', () => {
  const raw = getBrandArenaPalette('wwe_raw');
  const sd = getBrandArenaPalette('wwe_sd');
  const aew = getBrandArenaPalette('aew');

  assert.notEqual(raw.primaryHex, sd.primaryHex);
  assert.notEqual(sd.primaryHex, aew.primaryHex);
  assert.equal(aew.matHex, '#1D222D');
});

test('resolveWrestlerBuild scales dimensions deterministically by style and gender', () => {
  const state = createInitialState('wwe_raw');
  const powerhouse = state.roster.find((w) => w.style === 'Powerhouse' && w.gender !== 'female')!;
  const womanFlyer = state.roster.find((w) => w.gender === 'female')!;

  const bigBuild = resolveWrestlerBuild(powerhouse);
  const womanBuild = resolveWrestlerBuild(womanFlyer);

  assert.ok(bigBuild.heightScale > womanBuild.heightScale, 'Male powerhouse should scale taller');
  assert.ok(bigBuild.shoulderScale > womanBuild.shoulderScale, 'Powerhouse should have broader shoulders');
  assert.equal(womanBuild.isFemale, true);
  assert.equal(womanBuild.trunksStyle, 'tights');
});

test('computeChoreographyPlan stages entrances, stipulation props, promo table flips, and cash-in sprints', () => {
  const state = createInitialState('wwe_raw');
  const p1 = state.roster[0];
  const p2 = state.roster[1];

  const baseSeg: BookedSegment = {
    id: 'seg_1',
    type: 'match',
    title: 'Steel Cage World Title',
    participantIds: [p1.id, p2.id],
    matchType: 'steel_cage',
    championshipId: state.championships[0].id,
    storylineId: null,
    winnerIds: [p1.id],
    finish: 'clean_pin',
    roadAgentFocus: 'workrate',
    plannedMinutes: 16,
    isMainEvent: true,
  };

  // Entrance on minute 1
  const entrance = computeChoreographyPlan({
    segment: baseSeg,
    participants: [p1, p2],
    activeBeat: { minute: 1, crowdHeat: 72, text: 'Entrances begin', tag: 'open' },
    currentMinute: 1,
    plannedTotal: 16,
    liveHeat: 72,
    isPlaying: true,
    audiblePaused: false,
    segFinished: false,
    isTitleMatch: true,
  });
  assert.equal(entrance.autoCamera, 'ramp');
  assert.equal(entrance.props.showCage, true);
  assert.equal(entrance.actors[0].pose, 'walk_ramp');
  assert.equal(entrance.props.pyroActive, true);
  assert.equal(entrance.referee.visible, true);

  // Ladder match spawns dual ladders and suspended title belt
  const ladderFrame = computeChoreographyPlan({
    segment: { ...baseSeg, matchType: 'ladder' },
    participants: [p1, p2],
    activeBeat: { minute: 12, crowdHeat: 88, text: 'Climbing the ladder!', tag: 'nearfall' },
    currentMinute: 12,
    plannedTotal: 16,
    liveHeat: 88,
    isPlaying: true,
    audiblePaused: false,
    segFinished: false,
    isTitleMatch: true,
  });
  assert.equal(ladderFrame.props.showLadders, true);
  assert.equal(ladderFrame.props.showSuspendedBelt, true);
  assert.equal(ladderFrame.actors[0].pose, 'ladder_climb');

  // Contract signing promo flips table late in segment and hides referee
  const promoFrame = computeChoreographyPlan({
    segment: {
      ...baseSeg,
      type: 'promo',
      promoType: 'contract_signing',
      matchType: 'singles',
      championshipId: null,
    },
    participants: [p1, p2],
    activeBeat: { minute: 8, crowdHeat: 85, text: 'Table flipped!', tag: 'promo' },
    currentMinute: 8,
    plannedTotal: 10,
    liveHeat: 85,
    isPlaying: true,
    audiblePaused: false,
    segFinished: false,
    isTitleMatch: false,
  });
  assert.equal(promoFrame.props.showPromoTable, true);
  assert.equal(promoFrame.props.promoTableFlipped, true);
  assert.equal(promoFrame.referee.visible, false);

  // MITB cash-in triggers briefcase sprint + confetti on victory
  const cashInStart = computeChoreographyPlan({
    segment: { ...baseSeg, matchType: 'singles', isCashIn: true, plannedMinutes: 4 },
    participants: [p1, p2],
    activeBeat: { minute: 1, crowdHeat: 94, text: 'Sprinting down the ramp!', tag: 'open' },
    currentMinute: 1,
    plannedTotal: 4,
    liveHeat: 94,
    isPlaying: true,
    audiblePaused: false,
    segFinished: false,
    isTitleMatch: true,
  });
  assert.equal(cashInStart.actors[0].pose, 'cash_in_sprint');
  assert.equal(cashInStart.actors[0].hasBriefcase, true);
  assert.equal(cashInStart.lowerThirdMode, 'cashin');

  const cashInWin = computeChoreographyPlan({
    segment: { ...baseSeg, matchType: 'singles', isCashIn: true, plannedMinutes: 4 },
    participants: [p1, p2],
    activeBeat: { minute: 4, crowdHeat: 98, text: 'New champion!', tag: 'finish' },
    currentMinute: 4,
    plannedTotal: 4,
    liveHeat: 98,
    isPlaying: false,
    audiblePaused: false,
    segFinished: true,
    isTitleMatch: true,
  });
  assert.equal(cashInWin.props.confettiActive, true);
  assert.equal(cashInWin.actors[0].pose, 'victory_belt');
  assert.equal(cashInWin.referee.pose, 'ref_signal_win');
});

test('evaluateChoreographyMotion animates continuous sequences, rope rebounds, and referee pin counts', () => {
  const state = createInitialState('wwe_raw');
  const power = state.roster.find((w) => w.style === 'Powerhouse') ?? state.roster[0];
  const flyer = state.roster.find((w) => w.style === 'High Flyer') ?? state.roster[1];

  const seg: BookedSegment = {
    id: 'seg_motion',
    type: 'match',
    title: 'Singles Bout',
    participantIds: [power.id, flyer.id],
    matchType: 'singles',
    championshipId: null,
    storylineId: null,
    winnerIds: [power.id],
    finish: 'clean_pin',
    roadAgentFocus: 'workrate',
    plannedMinutes: 12,
    isMainEvent: false,
  };

  // Nearfall triggers referee pin count -> kickout transition over a 4s cycle
  const nearfallInput: ChoreographyInput = {
    segment: seg,
    participants: [power, flyer],
    activeBeat: { minute: 7, crowdHeat: 86, text: 'Close two count!', tag: 'nearfall' },
    currentMinute: 7,
    plannedTotal: 12,
    liveHeat: 86,
    isPlaying: true,
    audiblePaused: false,
    segFinished: false,
    isTitleMatch: false,
  };
  const baseNearfall = computeChoreographyPlan(nearfallInput);
  const countPhase = evaluateChoreographyMotion(baseNearfall, nearfallInput, 1.8);
  const kickoutPhase = evaluateChoreographyMotion(baseNearfall, nearfallInput, 3.1);

  assert.equal(countPhase.referee.pose, 'ref_count');
  assert.equal(countPhase.referee.countBeat, 2);
  assert.equal(kickoutPhase.actors[1].pose, 'kickout');
  assert.ok(kickoutPhase.motion.matRecoil > 0);

  // Irish whip sequence on minute 3 triggers rope deflection during rebound phase
  const whipInput: ChoreographyInput = {
    ...nearfallInput,
    activeBeat: { minute: 3, crowdHeat: 74, text: 'Whipped to the ropes!', tag: 'exchange' },
    currentMinute: 3,
  };
  const baseWhip = computeChoreographyPlan(whipInput);
  const reboundPhase = evaluateChoreographyMotion(baseWhip, whipInput, 1.68);
  const slamPhase = evaluateChoreographyMotion(baseWhip, whipInput, 2.85);

  assert.equal(reboundPhase.motion.ropeDeflectSide, 'right');
  assert.ok(reboundPhase.motion.ropeDeflectAmp > 0);
  assert.notEqual(reboundPhase.actors[1].position.x, slamPhase.actors[1].position.x);
});

test('computeCameraRigTarget resolves finite coordinates for every camera angle preset', () => {
  const state = createInitialState('aew');
  const frame = computeChoreographyPlan({
    segment: state.currentCard[0],
    participants: state.roster.slice(0, 2),
    activeBeat: null,
    currentMinute: 4,
    plannedTotal: 12,
    liveHeat: 75,
    isPlaying: true,
    audiblePaused: false,
    segFinished: false,
    isTitleMatch: false,
  });

  for (const preset of ['hard_cam', 'ringside', 'ramp', 'corner', 'overhead'] as const) {
    const cam = computeCameraRigTarget(preset, frame, 12.5);
    assert.ok(Number.isFinite(cam.position.x) && Number.isFinite(cam.position.y) && Number.isFinite(cam.position.z));
    assert.ok(Number.isFinite(cam.lookAt.x) && Number.isFinite(cam.lookAt.y) && Number.isFinite(cam.lookAt.z));
    assert.ok(cam.fov >= 35 && cam.fov <= 60);
  }
});

test('evaluateChoreographyMotion triggers finisher impact banner metadata and corner pyro late in matches', () => {
  const state = createInitialState('wwe_raw');
  const flyer = state.roster.find((w) => w.style === 'High Flyer') ?? state.roster[0];
  const opp = state.roster.find((w) => w.id !== flyer.id) ?? state.roster[1];

  const seg: BookedSegment = {
    id: 'seg_fin',
    type: 'match',
    title: 'Main Event Title Bout',
    participantIds: [flyer.id, opp.id],
    matchType: 'singles',
    championshipId: state.championships[0].id,
    storylineId: null,
    winnerIds: [flyer.id],
    finish: 'clean_pin',
    roadAgentFocus: 'workrate',
    plannedMinutes: 10,
    isMainEvent: true,
  };

  // Minute 9 / 10 (late match), minute 9 % 2 == 1 -> attacker is opp; pick beat where slam triggers slowMo/recoil
  const lateInput: ChoreographyInput = {
    segment: seg,
    participants: [flyer, opp],
    activeBeat: { minute: 9, crowdHeat: 90, text: 'Going for the finisher!', tag: 'nearfall' },
    currentMinute: 9,
    plannedTotal: 10,
    liveHeat: 90,
    isPlaying: true,
    audiblePaused: false,
    segFinished: false,
    isTitleMatch: true,
  };
  const baseLate = computeChoreographyPlan(lateInput);
  // Check finish state explicitly produces corner pyro & finisher metadata
  const finishFrame = computeChoreographyPlan({
    ...lateInput,
    activeBeat: { minute: 10, crowdHeat: 96, text: 'Finisher connected!', tag: 'finish' },
    currentMinute: 10,
  });
  assert.equal(finishFrame.props.pyroActive, true);
  assert.equal(finishFrame.props.cornerPyroActive, true);
  assert.equal(finishFrame.motion.finisherActive, true);
  assert.equal(finishFrame.motion.finisherMoveName, flyer.finisher);
  assert.ok((finishFrame.motion.flashBurst ?? 0) >= 0.5);

  // Confirm late-match kickout still evaluates cleanly
  const evalKick = evaluateChoreographyMotion(baseLate, lateInput, 3.1);
  assert.ok(evalKick.motion.matRecoil > 0);
});

test('action-aware camera clears top rope and referee stays outside grapple sightline', () => {
  const state = createInitialState('wwe_raw');
  const p1 = state.roster[0];
  const p2 = state.roster[1];

  const seg: BookedSegment = {
    id: 'seg_grapple_cam',
    type: 'match',
    title: 'Grapple Sightline Test',
    participantIds: [p1.id, p2.id],
    matchType: 'singles',
    championshipId: null,
    storylineId: null,
    winnerIds: [p1.id],
    finish: 'clean_pin',
    roadAgentFocus: 'workrate',
    plannedMinutes: 12,
    isMainEvent: false,
  };

  const grappleInput: ChoreographyInput = {
    segment: seg,
    participants: [p1, p2],
    activeBeat: { minute: 5, crowdHeat: 82, text: 'Center ring lockup!', tag: 'exchange' },
    currentMinute: 5,
    plannedTotal: 12,
    liveHeat: 82,
    isPlaying: true,
    audiblePaused: false,
    segFinished: false,
    isTitleMatch: false,
  };
  const baseFrame = computeChoreographyPlan(grappleInput);
  const activeFrame = evaluateChoreographyMotion(baseFrame, grappleInput, 1.4);

  // Referee must stay clear of active grapple midpoint and never block the +Z front sightline
  const midX = (activeFrame.actors[0].position.x + activeFrame.actors[1].position.x) * 0.5;
  const midZ = (activeFrame.actors[0].position.z + activeFrame.actors[1].position.z) * 0.5;
  const refDist = Math.hypot(
    activeFrame.referee.position.x - midX,
    activeFrame.referee.position.z - midZ
  );
  assert.ok(refDist >= 1.65, `Expected referee >= 1.65m from grapple midpoint, got ${refDist.toFixed(2)}`);
  assert.ok(
    activeFrame.referee.position.z <= midZ + 0.5,
    `Expected referee behind/flanking action, got refZ=${activeFrame.referee.position.z.toFixed(2)} vs midZ=${midZ.toFixed(2)}`
  );

  // Elevated ringside & corner cameras clear the top rope (y = 2.43 at z = 2.82)
  const ringsideCam = computeCameraRigTarget('ringside', activeFrame, 4.0);
  const cornerCam = computeCameraRigTarget('corner', activeFrame, 4.0);
  assert.ok(ringsideCam.position.y >= 3.45, `Expected elevated ringside cam, got y=${ringsideCam.position.y}`);
  assert.ok(cornerCam.position.y >= 3.85, `Expected elevated corner cam, got y=${cornerCam.position.y}`);

  // Camera tracks off-center wrestlers dynamically
  const shiftedFrame = {
    ...activeFrame,
    actors: activeFrame.actors.map((a) => ({
      ...a,
      position: { ...a.position, x: a.position.x + 1.4 },
    })),
  };
  const shiftedCam = computeCameraRigTarget('hard_cam', shiftedFrame, 4.0);
  const centerCam = computeCameraRigTarget('hard_cam', activeFrame, 4.0);
  assert.ok(
    shiftedCam.lookAt.x > centerCam.lookAt.x + 0.4,
    'Camera lookAt.x should track off-center action centroid'
  );
});

test('nearfall drama emits progressive pinCountBeat and 2.9 kickout signal', () => {
  const state = createInitialState('wwe_raw');
  const p1 = state.roster[0];
  const p2 = state.roster[1];

  const seg: BookedSegment = {
    id: 'seg_pin_drama',
    type: 'match',
    title: 'Main Event Pinfall Drama',
    participantIds: [p1.id, p2.id],
    matchType: 'singles',
    championshipId: state.championships[0].id,
    storylineId: null,
    winnerIds: [p1.id],
    finish: 'clean_pin',
    roadAgentFocus: 'workrate',
    plannedMinutes: 14,
    isMainEvent: true,
  };

  const nearfallInput: ChoreographyInput = {
    segment: seg,
    participants: [p1, p2],
    activeBeat: { minute: 12, crowdHeat: 93, text: 'Signature finisher into cover!', tag: 'nearfall' },
    currentMinute: 12,
    plannedTotal: 14,
    liveHeat: 93,
    isPlaying: true,
    audiblePaused: false,
    segFinished: false,
    isTitleMatch: true,
  };

  const base = computeChoreographyPlan(nearfallInput);
  // Sample throughout the 4.2s near-fall cycle to verify count 1, count 2, and 2.9 kickout
  let sawCount1 = false;
  let sawCount2 = false;
  let sawKickout = false;
  for (let t = 0.2; t <= 4.1; t += 0.2) {
    const f = evaluateChoreographyMotion(base, nearfallInput, t);
    if (f.motion.pinCountBeat === 1) sawCount1 = true;
    if (f.motion.pinCountBeat === 2) sawCount2 = true;
    if (f.motion.isNearFallKickout) sawKickout = true;
  }
  assert.ok(sawCount1, 'Should emit pinCountBeat === 1 during nearfall sequence');
  assert.ok(sawCount2, 'Should emit pinCountBeat === 2 during nearfall sequence');
  assert.ok(sawKickout, 'Should emit isNearFallKickout === true on 2.9 kickout');
});

