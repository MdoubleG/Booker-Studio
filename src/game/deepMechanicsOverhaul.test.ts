import assert from 'node:assert/strict';
import test from 'node:test';
import {
  applyShowResults,
  applyStorylineTwist,
  autoBookShow,
  bookStorylineSegmentToCard,
  checkBlowoffEligibility,
  createInitialState,
  getCurrentShow,
  hasDirectFeudFaceoff,
  quickSimWeeks,
  setStorylineExtendedRun,
  validateCard,
} from './engine';
import { getStalenessCheck } from './history';
import {
  calculateMatchScore,
  calculatePromoScore,
  roundToQuarterStar,
} from './rating';
import { BookedSegment, GameState, PromotionId, SegmentResult } from './types';

function makeResultFromSeg(state: GameState, seg: BookedSegment): SegmentResult {
  const show = getCurrentShow(state);
  const participants = seg.participantIds
    .map((id) => state.roster.find((w) => w.id === id))
    .filter((w): w is NonNullable<typeof w> => Boolean(w));
  const storyline = state.storylines.find((s) => s.id === seg.storylineId) ?? null;
  const championship = state.championships.find((c) => c.id === seg.championshipId) ?? null;

  if (seg.type === 'promo') {
    const evalRes = calculatePromoScore(seg, participants, storyline, []);
    return {
      segmentId: seg.id,
      type: 'promo',
      title: seg.title,
      participantIds: seg.participantIds,
      winnerIds: [],
      championshipId: null,
      storylineId: seg.storylineId,
      isBlowoff: false,
      matchType: seg.matchType,
      finish: seg.finish,
      isMainEvent: seg.isMainEvent,
      actualMinutes: seg.plannedMinutes,
      plannedMinutes: seg.plannedMinutes,
      rating: roundToQuarterStar(evalRes.score),
      crowdHeatEnd: Math.round(evalRes.crowdHeat),
      heatCurve: [],
      beats: [],
      notes: evalRes.notes,
      titleChanged: false,
      tacticalCallsUsed: [],
      injuries: [],
    };
  }

  const evalRes = calculateMatchScore(
    seg,
    participants,
    storyline,
    championship,
    state.chemistry,
    [],
    show.tier === 'ppv',
    {
      pairHistory: state.pairHistory,
      currentWeek: state.week,
      factions: state.factions,
      customMatchTypes: state.customMatchTypes,
    }
  );
  return {
    segmentId: seg.id,
    type: 'match',
    title: seg.title,
    participantIds: seg.participantIds,
    winnerIds: seg.winnerIds,
    championshipId: seg.championshipId,
    storylineId: seg.storylineId,
    isBlowoff: evalRes.isBlowoff,
    isCashIn: seg.isCashIn,
    matchType: seg.matchType,
    finish: seg.finish,
    isMainEvent: seg.isMainEvent,
    actualMinutes: seg.plannedMinutes,
    plannedMinutes: seg.plannedMinutes,
    rating: roundToQuarterStar(evalRes.score),
    crowdHeatEnd: Math.round(evalRes.crowdHeat),
    heatCurve: [],
    beats: [],
    notes: evalRes.notes,
    titleChanged: false,
    tacticalCallsUsed: [],
    injuries: [],
  };
}

test('Week 1 seeded cards and autoBookShow pass validateCard with zero errors across all promotions', () => {
  const promotions: PromotionId[] = ['wwe_raw', 'wwe_sd', 'aew'];
  for (const promo of promotions) {
    const state = createInitialState(promo);
    const seedErrors = validateCard(state.currentCard, state).filter((i) => i.level === 'error');
    assert.equal(
      seedErrors.length,
      0,
      `${promo} Week 1 card errors: ${seedErrors.map((e) => e.message).join('; ')}`
    );

    const autoCard = autoBookShow(state);
    const autoErrors = validateCard(autoCard, state).filter((i) => i.level === 'error');
    assert.equal(
      autoErrors.length,
      0,
      `${promo} autoBookShow errors: ${autoErrors.map((e) => e.message).join('; ')}`
    );
  }
});

test('Weekly TV blocks World & Women World titles, caps secondary titles at 1, and warns on undercard TV title', () => {
  const state = createInitialState('wwe_raw');
  const worldTitle = state.championships.find((c) => c.division === 'world')!;
  const womenTitle = state.championships.find((c) => c.division === 'women')!;
  const secondaryTitle = state.championships.find((c) => c.division === 'secondary')!;
  const tagTitle = state.championships.find((c) => c.division === 'tag')!;

  const baseCard = state.currentCard.map((s) => ({ ...s, championshipId: null }));
  const mainIdx = baseCard.findIndex((s) => s.isMainEvent);
  const openerIdx = baseCard.findIndex((s) => !s.isMainEvent && s.type === 'match');

  // 1) World title on weekly TV -> error
  const worldCard = baseCard.map((s, idx) =>
    idx === mainIdx
      ? {
          ...s,
          championshipId: worldTitle.id,
          participantIds: [
            worldTitle.holderIds[0],
            state.roster.find((w) => w.id !== worldTitle.holderIds[0] && w.gender === 'male')!.id,
          ],
        }
      : s
  );
  const worldIssues = validateCard(worldCard, state);
  assert.ok(
    worldIssues.some((i) => i.level === 'error' && i.message.toLowerCase().includes('ple')),
    'Expected World Title on weekly TV to produce an error'
  );

  // 2) Women's World title on weekly TV -> error
  const womenCard = baseCard.map((s, idx) =>
    idx === mainIdx
      ? {
          ...s,
          championshipId: womenTitle.id,
          participantIds: [
            womenTitle.holderIds[0],
            state.roster.find((w) => w.id !== womenTitle.holderIds[0] && w.gender === 'female')!.id,
          ],
        }
      : s
  );
  const womenIssues = validateCard(womenCard, state);
  assert.ok(
    womenIssues.some((i) => i.level === 'error' && i.message.toLowerCase().includes('ple')),
    'Expected Women World Title on weekly TV to produce an error'
  );

  // 3) Single Secondary Title in undercard on weekly TV -> warning, not error
  const secChallenger = state.roster.find(
    (w) =>
      w.id !== secondaryTitle.holderIds[0] &&
      w.gender === 'male' &&
      !baseCard.some((seg, i) => i !== openerIdx && seg.participantIds.includes(w.id))
  )!;
  const undercardSecCard = baseCard.map((s, idx) => {
    if (idx === openerIdx) {
      return {
        ...s,
        championshipId: secondaryTitle.id,
        participantIds: [secondaryTitle.holderIds[0], secChallenger.id],
        winnerIds: [secondaryTitle.holderIds[0]],
      };
    }
    return {
      ...s,
      participantIds: s.participantIds.filter(
        (id) => id !== secondaryTitle.holderIds[0] && id !== secChallenger.id
      ),
    };
  });
  // Make sure every other match still has 2 valid participants
  const cleanUndercard = undercardSecCard.filter((s) => s.participantIds.length >= 2 || s.type === 'promo');
  const undercardIssues = validateCard(cleanUndercard, state);
  assert.ok(
    undercardIssues.some((i) => i.level === 'warning' && i.message.toLowerCase().includes('main event')),
    `Expected undercard TV title warning, got ${JSON.stringify(undercardIssues)}`
  );

  // 4) Two non-world titles on weekly TV -> error (max 1 on weekly TV)
  const twoTitleCard = baseCard.map((s, idx) => {
    if (idx === mainIdx) {
      return {
        ...s,
        championshipId: secondaryTitle.id,
        participantIds: [secondaryTitle.holderIds[0], secChallenger.id],
      };
    }
    if (idx === openerIdx) {
      const challengerTag = state.roster
        .filter((w) => !tagTitle.holderIds.includes(w.id) && w.gender === 'male')
        .slice(0, 2);
      return {
        ...s,
        matchType: 'tag' as const,
        championshipId: tagTitle.id,
        participantIds: [...tagTitle.holderIds, ...challengerTag.map((w) => w.id)],
      };
    }
    return s;
  });
  const twoTitleIssues = validateCard(twoTitleCard, state);
  assert.ok(
    twoTitleIssues.some((i) => i.level === 'error' && i.message.includes('1 championship match')),
    `Expected >1 title match on weekly TV to error, got ${JSON.stringify(twoTitleIssues)}`
  );

  // 5) PLE allows multiple title matches including World + Secondary
  const ppvShow = state.calendar.find((s) => s.tier === 'ppv')!;
  const ppvState: GameState = { ...state, week: ppvShow.week };
  const ppvCard = worldCard.map((s, idx) =>
    idx === openerIdx
      ? {
          ...s,
          championshipId: secondaryTitle.id,
          participantIds: [secondaryTitle.holderIds[0], secChallenger.id],
        }
      : s
  );
  const ppvTitleErrors = validateCard(ppvCard, ppvState).filter(
    (i) => i.level === 'error' && (i.message.toLowerCase().includes('ple') || i.message.includes('1 title match'))
  );
  assert.equal(ppvTitleErrors.length, 0, 'PLE should allow multiple title matches including World Titles');
});

test('Direct feud blowoff requires at least 2 primary participants of the storyline and Heat >= 75', () => {
  const state = createInitialState('wwe_raw');
  const story = state.storylines[0]!;
  const [rivalA, rivalB] = story.participantIds;
  const outsider = state.roster.find((w) => !story.participantIds.includes(w.id) && w.gender === 'male')!;

  const readyStory = { ...story, heat: 82, segmentsRun: 3 };
  const testState: GameState = {
    ...state,
    storylines: [readyStory, ...state.storylines.slice(1)],
  };

  // Proxy matchup (rivalA vs outsider) MUST fail direct face-off check
  assert.equal(hasDirectFeudFaceoff([rivalA, outsider.id], readyStory), false);
  const proxySeg: BookedSegment = {
    id: 'seg_proxy_blowoff',
    type: 'match',
    title: 'Proxy Blowoff',
    participantIds: [rivalA, outsider.id],
    matchType: 'singles',
    championshipId: null,
    storylineId: readyStory.id,
    isBlowoff: true,
    winnerIds: [rivalA],
    finish: 'clean_pin',
    roadAgentFocus: 'storytelling',
    plannedMinutes: 16,
    isMainEvent: true,
  };
  const proxyCheck = checkBlowoffEligibility(proxySeg, readyStory);
  assert.equal(proxyCheck.eligible, false);
  assert.ok(proxyCheck.reason?.toLowerCase().includes('direct') || proxyCheck.reason?.toLowerCase().includes('participants'));

  // Direct matchup (rivalA vs rivalB) MUST pass
  assert.equal(hasDirectFeudFaceoff([rivalA, rivalB], readyStory), true);
  const directSeg: BookedSegment = {
    ...proxySeg,
    id: 'seg_direct_blowoff',
    title: 'Direct Blowoff',
    participantIds: [rivalA, rivalB],
  };
  const directCheck = checkBlowoffEligibility(directSeg, readyStory);
  assert.equal(directCheck.eligible, true);

  // bookStorylineSegmentToCard builds a valid direct blowoff segment
  const booked = bookStorylineSegmentToCard(testState, readyStory.id, true);
  assert.equal(booked.ok, true);
  const addedSeg = booked.state.currentCard.find((s) => s.storylineId === readyStory.id && s.isBlowoff);
  assert.ok(addedSeg, 'Expected blowoff segment on card');
  assert.equal(hasDirectFeudFaceoff(addedSeg.participantIds, readyStory), true);
});

test('Feuds at Heat 100 can continue without forced close, accrue staleness backlash, and refresh with a once-per-feud Creative Twist', () => {
  let state = createInitialState('wwe_raw');
  const story = state.storylines[0]!;
  const pA = state.roster.find((w) => w.id === story.participantIds[0])!;
  const pB = state.roster.find((w) => w.id === story.participantIds[1])!;

  const staleStory = {
    ...story,
    heat: 100,
    segmentsRun: 5,
    weeksActive: (story.targetBlowoffWeek ?? 6) + 2,
    weeksAtPeak: 3,
    staleness: 48,
    allowExtendedRun: true,
  };

  state = {
    ...state,
    storylines: [staleStory, ...state.storylines.slice(1)],
  };
  state = setStorylineExtendedRun(state, story.id, true);

  // Confirm staleness penalty appears in calculateMatchScore
  const staleSeg: BookedSegment = {
    id: 'seg_stale_test',
    type: 'match',
    title: 'Dragged Out Chapter',
    participantIds: [pA.id, pB.id],
    matchType: 'singles',
    championshipId: null,
    storylineId: story.id,
    winnerIds: [pA.id],
    finish: 'clean_pin',
    roadAgentFocus: 'storytelling',
    plannedMinutes: 14,
    isMainEvent: true,
  };
  const staleEval = calculateMatchScore(
    staleSeg,
    [pA, pB],
    staleStory,
    null,
    state.chemistry,
    [],
    false,
    { currentWeek: state.week }
  );
  assert.ok(
    staleEval.notes.some((n) => n.toLowerCase().includes('fatigued') || n.toLowerCase().includes('dragged')),
    `Expected staleness backlash note in ${JSON.stringify(staleEval.notes)}`
  );

  // Running a show does NOT force-close the storyline at Heat 100
  const results = state.currentCard.map((seg) => makeResultFromSeg(state, seg));
  const { nextState: next } = applyShowResults(state, results);
  const persistedStory = next.storylines.find((s) => s.id === story.id);
  assert.equal(persistedStory?.active, true, 'Feud at Heat 100 should remain active until player closes it');

  // Apply once-per-feud Creative Twist to reset staleness
  const twisted = applyStorylineTwist(state, story.id, 'personal_stakes');
  assert.equal(twisted.ok, true);
  const updatedStory = twisted.state.storylines.find((s) => s.id === story.id)!;
  assert.equal(updatedStory.twistUsed, true);
  assert.ok(Boolean(updatedStory.twistLabel), 'Expected twistLabel to be recorded');
  assert.ok((updatedStory.staleness ?? 0) < 48, 'Expected staleness to drop after twist');

  // Second twist on same feud is rejected
  const secondTwist = applyStorylineTwist(twisted.state, story.id, 'stipulation_escalation');
  assert.equal(secondTwist.ok, false);
});

test('Extended 6-week rematch staleness and TV overexposure fatigue penalize repetitive booking', () => {
  const state = createInitialState('wwe_raw');
  const [w1, w2] = state.roster.filter((w) => w.gender === 'male');
  const pairKey = [w1.id, w2.id].sort().join('::');

  // 1) Rematch 5 weeks ago still triggers staleness inside 6-week window
  const pairHistory = {
    [pairKey]: {
      key: pairKey,
      a: w1.id,
      b: w2.id,
      matches: 3,
      winsA: 2,
      winsB: 1,
      lastMatchWeek: 5,
      recentMatchWeeks: [2, 3, 5],
      tension: 45,
      lastOutcome: 'Singles bout',
    },
  };
  const check = getStalenessCheck(pairHistory, [w1.id, w2.id], 10, false);
  assert.ok(check.ratingPenalty > 0, `Expected rematch penalty within 6-week window, got ${check.ratingPenalty}`);

  // 2) TV overexposure fatigue when wrestling 4+ consecutive weeks
  const overexposedW1 = { ...w1, consecutiveMatchWeeks: 5 };
  const overexposedW2 = { ...w2, consecutiveMatchWeeks: 5 };
  const seg: BookedSegment = {
    id: 'seg_overexposed',
    type: 'match',
    title: 'Weekly TV Grind',
    participantIds: [w1.id, w2.id],
    matchType: 'singles',
    championshipId: null,
    storylineId: null,
    winnerIds: [w1.id],
    finish: 'clean_pin',
    roadAgentFocus: 'workrate',
    plannedMinutes: 12,
    isMainEvent: false,
  };
  const normalEval = calculateMatchScore(seg, [w1, w2], null, null, state.chemistry, [], false);
  const overexposedEval = calculateMatchScore(
    seg,
    [overexposedW1, overexposedW2],
    null,
    null,
    state.chemistry,
    [],
    false
  );
  assert.ok(overexposedEval.score < normalEval.score, 'Expected overexposed talent to score lower on TV');
  assert.ok(
    overexposedEval.notes.some((n) => n.toLowerCase().includes('overexposed')),
    `Expected overexposed note in ${JSON.stringify(overexposedEval.notes)}`
  );
});

test('Rival promotions track rosters, live titles, mega-feuds, and escalate under 1.5x aggression', () => {
  const baseEasy = createInitialState('wwe_raw');
  const easyState: GameState = {
    ...baseEasy,
    settings: { budgetDifficulty: 0.75, rivalAggression: 0.65, soundEnabled: true },
  };
  const hardState: GameState = {
    ...baseEasy,
    settings: { budgetDifficulty: 1.5, rivalAggression: 1.5, soundEnabled: true },
  };

  // Initial rivals have deep tracking data
  for (const r of hardState.rivals ?? []) {
    assert.ok((r.roster?.length ?? 0) >= 6, `${r.shortName} should track at least 6 stars`);
    assert.ok((r.titles?.length ?? 0) >= 2, `${r.shortName} should track championships`);
    assert.ok((r.megaFeuds?.length ?? 0) >= 2, `${r.shortName} should track active mega-feuds`);
  }

  // Sim to next PPV on both settings with identical deterministic PRNG sequence
  const makeRng = () => {
    let seed = 424242;
    return () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
  };
  const easySim = quickSimWeeks(easyState, 'next_ppv', makeRng());
  const hardSim = quickSimWeeks(hardState, 'next_ppv', makeRng());

  const easyRivals = easySim.nextState.rivals ?? [];
  const hardRivals = hardSim.nextState.rivals ?? [];
  const easyAvgRivalTv =
    easyRivals.reduce((s, r) => s + r.tvRating, 0) / Math.max(1, easyRivals.length);
  const hardAvgRivalTv =
    hardRivals.reduce((s, r) => s + r.tvRating, 0) / Math.max(1, hardRivals.length);

  assert.ok(
    hardAvgRivalTv > easyAvgRivalTv,
    `Expected 1.5x rival aggression avg TV (${hardAvgRivalTv.toFixed(2)}) > 0.65x (${easyAvgRivalTv.toFixed(2)})`
  );

  // H2H counters should have recorded weekly results
  const totalH2hGames = hardRivals.reduce(
    (sum, r) => sum + (r.weeklyWinsVsPlayer ?? 0) + (r.weeklyLossesVsPlayer ?? 0),
    0
  );
  assert.ok(totalH2hGames > 0, 'Expected H2H ratings war games to be tracked');

  // Wrestlers should have Career Match Log populated after simming
  const hasLoggedMatch = hardSim.nextState.roster.some((w) => (w.matchLog?.length ?? 0) > 0);
  assert.ok(hasLoggedMatch, 'Expected matchLog entries to be recorded on wrestlers');
});
