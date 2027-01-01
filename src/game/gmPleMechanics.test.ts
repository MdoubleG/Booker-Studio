import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyShowResults,
  createInitialState,
  getRoadToPleSummary,
  performGmBackstageAction,
  previewSegmentResult,
  SAVE_VERSION,
} from './engine';
import { deserializeGameState, serializeGameState } from './storage';
import { BookedSegment, SegmentResult } from './types';

test('getRoadToPleSummary reports upcoming PLE countdown, readiness, and projected stakes bonus', () => {
  const state = createInitialState('wwe_raw');
  const summary = getRoadToPleSummary(state);

  assert.ok(summary.nextPle, 'Expected an upcoming PLE on the calendar');
  assert.equal(summary.nextPle.tier, 'ppv');
  assert.ok(summary.weeksUntil >= 0);
  assert.ok(summary.readinessScore >= 20 && summary.readinessScore <= 100);
  assert.ok(summary.projectedGateBonusPct >= 0);
});

test('performGmBackstageAction enforces once-per-week rule, deducts cost, and applies real gameplay boosts', () => {
  const base = createInitialState('wwe_raw');
  // Tire out roster slightly so recovery boost is measurable
  const tired = {
    ...base,
    roster: base.roster.map((w) => ({ ...w, condition: 80, morale: 75 })),
  };

  const rec = performGmBackstageAction(tired, 'recovery_day');
  assert.equal(rec.ok, true);
  assert.equal(rec.state.gmActionsUsedWeek, tired.week);
  assert.equal(rec.state.balance, tired.balance - 22000);
  assert.ok(rec.state.roster.every((w) => w.injury || w.condition === 89));
  assert.ok(rec.state.roster.every((w) => w.injury || w.morale === 80));

  // Second action same week is blocked
  const blocked = performGmBackstageAction(rec.state, 'ple_media_blitz');
  assert.equal(blocked.ok, false);

  // Next week allows PLE Media Blitz & PLE Stage Upgrade
  const nextWeekState = { ...rec.state, week: rec.state.week + 1 };
  const blitz = performGmBackstageAction(nextWeekState, 'ple_media_blitz');
  assert.equal(blitz.ok, true);
  assert.equal(blitz.state.pleHypeBonus, 8);

  const week3State = { ...blitz.state, week: blitz.state.week + 1 };
  const pyro = performGmBackstageAction(week3State, 'ple_pyro_upgrade');
  assert.equal(pyro.ok, true);
  assert.equal(pyro.state.pleProductionBoost, true);
});

test('#1 Contender match awards a title shot, boosts the subsequent title match, and consumes the shot', () => {
  const state = createInitialState('wwe_raw');
  const worldBelt = state.championships.find((c) => c.division === 'world')!;
  const champId = worldBelt.holderIds[0];
  const challengers = state.roster.filter((w) => (w.gender ?? 'male') === 'male' && w.id !== champId);
  const c1 = challengers[0];
  const c2 = challengers[1];

  const contenderRes: SegmentResult = {
    segmentId: 'seg_contender',
    title: `#1 Contender: ${c1.name} vs. ${c2.name}`,
    type: 'match',
    matchType: 'singles',
    participantIds: [c1.id, c2.id],
    winnerIds: [c1.id],
    championshipId: null,
    storylineId: null,
    finish: 'clean_pin',
    plannedMinutes: 14,
    actualMinutes: 14,
    rating: 4.0,
    crowdHeatEnd: 82,
    heatCurve: [72, 82],
    beats: [],
    tacticalCallsUsed: [],
    titleChanged: false,
    injuries: [],
    notes: [],
    isMainEvent: true,
    isContenderMatch: true,
    contenderChampionshipId: worldBelt.id,
  };

  const { nextState, showResult } = applyShowResults(state, [contenderRes], () => 0.5);
  assert.ok(showResult.mvpWrestler, 'Expected MVP performer on showResult');
  assert.equal(showResult.mvpWrestler.wrestlerId, c1.id);
  assert.equal(nextState.contenderShots?.length, 1);
  assert.equal(nextState.contenderShots?.[0].wrestlerId, c1.id);
  assert.equal(nextState.contenderShots?.[0].championshipId, worldBelt.id);

  // Preview title match WITH contender shot vs WITHOUT contender shot
  const titleSeg: BookedSegment = {
    id: 'seg_title_cash',
    type: 'match',
    title: `World Title: ${c1.name} vs. Champion`,
    participantIds: [c1.id, champId],
    matchType: 'singles',
    championshipId: worldBelt.id,
    storylineId: null,
    winnerIds: [c1.id],
    finish: 'clean_pin',
    roadAgentFocus: 'workrate',
    plannedMinutes: 20,
    isMainEvent: true,
  };
  const withShot = previewSegmentResult(titleSeg, nextState);
  const withoutShot = previewSegmentResult(titleSeg, { ...nextState, contenderShots: [] });
  assert.ok(withShot.score > withoutShot.score, 'Active #1 Contender Shot should boost title match score');
  assert.ok(
    withShot.ratingBreakdown.some((f) => f.label === '#1 Contender Cash-In'),
    'Breakdown should report #1 Contender Cash-In factor'
  );

  // Running the title match consumes the contender shot
  const titleRes: SegmentResult = {
    ...contenderRes,
    segmentId: 'seg_title_cash',
    title: titleSeg.title,
    participantIds: [c1.id, champId],
    winnerIds: [c1.id],
    championshipId: worldBelt.id,
    isContenderMatch: false,
    contenderChampionshipId: null,
  };
  const afterTitle = applyShowResults(nextState, [titleRes], () => 0.5);
  assert.equal(afterTitle.nextState.contenderShots?.length, 0);
});

test('PLE shows deliver PLE stakes gate/buyrate bonuses and reset one-shot PLE boosts', () => {
  const base = createInitialState('wwe_raw');
  const pleEntry = base.calendar.find((c) => c.tier === 'ppv')!;
  const worldBelt = base.championships.find((c) => c.division === 'world')!;
  const activeStory = base.storylines.find((s) => s.active)!;

  const pleState = {
    ...base,
    week: pleEntry.week,
    pleProductionBoost: true,
    pleHypeBonus: 16,
    storylines: base.storylines.map((s) =>
      s.id === activeStory.id ? { ...s, heat: 86, segmentsRun: 3 } : s
    ),
  };

  const p1 = activeStory.participantIds[0];
  const p2 = activeStory.participantIds[1];
  const mainSeg: SegmentResult = {
    segmentId: 'ple_main',
    title: 'PLE Main Event Blowoff',
    type: 'match',
    matchType: 'steel_cage',
    participantIds: [p1, p2],
    winnerIds: [p1],
    championshipId: worldBelt.id,
    storylineId: activeStory.id,
    finish: 'clean_pin',
    plannedMinutes: 24,
    actualMinutes: 24,
    rating: 4.5,
    crowdHeatEnd: 95,
    heatCurve: [80, 95],
    beats: [],
    tacticalCallsUsed: [],
    titleChanged: false,
    injuries: [],
    notes: [],
    isMainEvent: true,
  };

  const { nextState, showResult } = applyShowResults(pleState, [mainSeg], () => 0.5);
  assert.ok(showResult.pleStakesBonus, 'PLE show result should include pleStakesBonus breakdown');
  assert.ok(showResult.pleStakesBonus.gateBonus > 0);
  assert.ok(showResult.pleStakesBonus.buyrateBonus > 0);
  assert.equal(showResult.pleStakesBonus.productionBoostUsed, true);
  assert.equal(showResult.pleStakesBonus.titleMatchCount, 1);
  assert.equal(showResult.pleStakesBonus.blowoffCount, 1);
  assert.equal(nextState.pleProductionBoost, false, 'PLE production boost should reset after PLE');
  assert.equal(nextState.pleHypeBonus, 0, 'PLE hype bonus should reset after PLE');
});

test('deserializeGameState preserves save compatibility when new optional GM/PLE fields are absent', () => {
  const fresh = createInitialState('wwe_raw');
  const legacyObj = JSON.parse(serializeGameState(fresh)) as Record<string, unknown>;
  delete legacyObj.contenderShots;
  delete legacyObj.gmActionsUsedWeek;
  delete legacyObj.pleProductionBoost;
  delete legacyObj.pleHypeBonus;

  assert.equal(legacyObj.saveVersion, SAVE_VERSION);
  const hydrated = deserializeGameState(JSON.stringify(legacyObj));
  assert.ok(hydrated, 'Legacy save missing new optional fields must still deserialize');
  assert.deepEqual(hydrated.contenderShots, []);
  assert.equal(hydrated.pleProductionBoost, false);
  assert.equal(hydrated.pleHypeBonus, 0);
});
