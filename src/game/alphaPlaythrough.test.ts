import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyShowResults,
  autoBookShow,
  createInitialState,
  getCurrentShow,
  negotiateContract,
  previewSegmentResult,
  quickSimWeeks,
  validateCard,
} from './engine';
import { buildCommentaryBeats, applyExecutionVariance } from './rating';
import { deserializeGameState, serializeGameState } from './storage';
import { GameState, SegmentResult, Wrestler } from './types';

function deterministicRng(seed = 42): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

function buildShowResultsFromCard(state: GameState, rng: () => number): SegmentResult[] {
  return state.currentCard.map((seg) => {
    const base = previewSegmentResult(seg, state, []);
    const participants = seg.participantIds
      .map((id) => state.roster.find((w) => w.id === id))
      .filter((w): w is Wrestler => Boolean(w));
    const est = applyExecutionVariance(base, seg, participants, rng);
    const beats = buildCommentaryBeats(seg, participants, seg.winnerIds, est.crowdHeat, [], state.customMatchTypes);
    return {
      segmentId: seg.id,
      title: seg.title,
      type: seg.type,
      promoType: seg.promoType,
      matchType: seg.matchType,
      customMatchTypeId: seg.customMatchTypeId ?? null,
      participantIds: [...seg.participantIds],
      winnerIds: [...seg.winnerIds],
      championshipId: seg.championshipId,
      storylineId: seg.storylineId,
      finish: seg.finish,
      plannedMinutes: seg.plannedMinutes,
      actualMinutes: seg.plannedMinutes,
      rating: est.stars,
      crowdHeatEnd: est.crowdHeat,
      heatCurve: beats.map((b) => b.crowdHeat),
      beats,
      tacticalCallsUsed: [],
      titleChanged: false,
      injuries: [],
      notes: est.notes,
      ratingBreakdown: est.ratingBreakdown,
      varianceDelta: est.varianceDelta,
      varianceNote: est.varianceNote,
      turnWrestlerIds: seg.turnWrestlerIds,
      isCashIn: seg.isCashIn,
      isMainEvent: seg.isMainEvent,
    };
  });
}

test('alpha E2E: new game -> book -> run show -> save/reload preserves all core domains', () => {
  const rng = deterministicRng(101);
  const initial = createInitialState('wwe_raw');

  // Verify default starter card validates cleanly
  const initialIssues = validateCard(initial.currentCard, initial);
  assert.equal(initialIssues.filter((i) => i.level === 'error').length, 0);

  // Run Week 1 show
  const segResults = buildShowResultsFromCard(initial, rng);
  const { nextState: week2, showResult } = applyShowResults(initial, segResults, rng);

  assert.equal(week2.week, 2);
  assert.equal(week2.year, 2027);
  assert.ok(showResult.overallRating >= 0.5 && showResult.overallRating <= 5.25);
  assert.equal(week2.showHistory.length, 1);
  assert.equal(week2.ledger[0].balanceAfter, week2.balance);

  // Save and reload via storage serializer
  const serialized = serializeGameState(week2);
  const reloaded = deserializeGameState(serialized);
  assert.ok(reloaded, 'Saved state must deserialize cleanly');

  // Verify every critical domain persisted intact
  assert.equal(reloaded.promotionId, week2.promotionId);
  assert.equal(reloaded.week, week2.week);
  assert.equal(reloaded.year, week2.year);
  assert.equal(reloaded.balance, week2.balance);
  assert.equal(reloaded.tvRating, week2.tvRating);
  assert.equal(reloaded.fanBase, week2.fanBase);
  assert.equal(reloaded.roster.length, week2.roster.length);
  assert.equal(reloaded.freeAgents.length, week2.freeAgents.length);
  assert.equal(reloaded.championships.length, week2.championships.length);
  assert.equal(reloaded.storylines.length, week2.storylines.length);
  assert.equal(reloaded.factions?.length, week2.factions?.length);
  assert.equal(reloaded.briefcases?.length, week2.briefcases?.length);
  assert.equal(reloaded.ledger.length, week2.ledger.length);
  assert.deepEqual(reloaded.roster[0].contract, week2.roster[0].contract);
});

test('alpha stability: 55-week multi-year progression maintains state integrity across year rollover and save/load', () => {
  const rng = deterministicRng(2027);
  let state = createInitialState('wwe_sd');
  const startAgeById = new Map(state.roster.map((w) => [w.id, w.age]));

  for (let i = 0; i < 55; i++) {
    // Renew expiring key stars occasionally so roster stays healthy & contracts are exercised
    for (const w of state.roster) {
      if (w.contract.weeksRemaining === 3 && w.push === 'main_event') {
        const res = negotiateContract(state, w.id, w.askingWage, 26);
        if (res.ok) state = res.state;
      }
    }

    // Ensure auto-booked card has no errors
    const cardErrors = validateCard(state.currentCard, state).filter((iss) => iss.level === 'error');
    if (cardErrors.length > 0) {
      state = { ...state, currentCard: autoBookShow(state) };
    }
    const show = getCurrentShow(state);
    assert.ok(show, `Calendar must always have an entry for week ${state.week}`);

    const sim = quickSimWeeks(state, 'one_week', rng);
    assert.equal(sim.summaries.length, 1);
    state = sim.nextState;

    // Sanity checks every week: finite numbers, minimum roster size, no duplicate free agents
    assert.ok(Number.isFinite(state.balance), `Balance became non-finite at week ${state.week}`);
    assert.ok(Number.isFinite(state.tvRating), `TV rating became non-finite at week ${state.week}`);
    assert.ok(state.roster.length >= 6, `Roster dipped below 6 at week ${state.week}`);

    const faIds = state.freeAgents.map((w) => w.id);
    assert.equal(new Set(faIds).size, faIds.length, `Duplicate free agent detected at week ${state.week}`);

    // Mid-career save/reload checkpoint at week 28 and post-rollover at week 54
    if (state.week === 28 || state.week === 54) {
      const roundTripped = deserializeGameState(serializeGameState(state));
      assert.ok(roundTripped, `Save/reload failed at week ${state.week}`);
      assert.equal(roundTripped.week, state.week);
      assert.equal(roundTripped.year, state.year);
      assert.equal(roundTripped.balance, state.balance);
      state = roundTripped;
    }
  }

  assert.equal(state.week, 56);
  assert.equal(state.year, 2028, '55 simulated weeks from Week 1 must roll over from 2027 to 2028');

  // Verify surviving original wrestlers aged +1 year
  const stillOnRoster = state.roster.filter((w) => startAgeById.has(w.id));
  assert.ok(stillOnRoster.length > 0);
  for (const w of stillOnRoster) {
    assert.equal(w.age, startAgeById.get(w.id)! + 1, `${w.name} should have aged +1 after 1 full year`);
  }

  // Verify no dangling roster references in active storylines or active factions
  const rosterIds = new Set(state.roster.map((w) => w.id));
  for (const s of state.storylines.filter((st) => st.active)) {
    for (const pid of s.participantIds) {
      assert.ok(rosterIds.has(pid), `Active storyline ${s.id} references departed wrestler ${pid}`);
    }
  }
  for (const f of (state.factions ?? []).filter((fac) => fac.active)) {
    for (const mid of f.memberIds) {
      assert.ok(rosterIds.has(mid), `Active faction ${f.id} references departed wrestler ${mid}`);
    }
  }
});
