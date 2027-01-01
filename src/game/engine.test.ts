import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyShowResults,
  autoBookShow,
  createCustomChampionship,
  createCustomMatchType,
  createCustomWrestler,
  createInitialState,
  createStoryline,
  endStoryline,
  getCurrentShow,
  negotiateContract,
  quickSimWeeks,
  randomizeSegment,
  releaseWrestler,
  resolveInboxDecision,
  signFreeAgent,
  updateGameSettings,
  updateWrestler,
  validateCard,
} from './engine';
import { createFaction, deleteFaction, getSegmentFactionBonus } from './factions';
import { finalizeNegotiation, startNegotiation, submitNegotiationOffer } from './negotiation';
import { PROMO_TYPE_META, STORYLINE_TEMPLATES } from './catalog';
import {
  computeDynamicRivalryStart,
  getPairHistory,
  getStorylineSuggestions,
} from './history';
import {
  canCashInOnSegment,
  signSponsorDeal,
  signTvNetworkDeal,
  stageAlignmentTurn,
} from './deals';
import {
  applyExecutionVariance,
  calculateMatchScore,
  calculatePromoScore,
  calculateShowMetrics,
  getOverallRating,
  MATCH_TYPE_META,
} from './rating';
import { deserializeGameState, serializeGameState } from './storage';
import { BookedSegment, SegmentResult } from './types';

test('initial state builds real-life wrestlers and 4 titles (incl. women) for RAW, SmackDown, and AEW', () => {
  for (const id of ['wwe_raw', 'wwe_sd', 'aew'] as const) {
    const state = createInitialState(id);
    const expectedRoster = id === 'wwe_raw' ? 26 : 25;
    const expectedMen = id === 'wwe_raw' ? 18 : 17;
    assert.equal(state.promotionId, id);
    assert.equal(state.roster.length, expectedRoster, `${id} should have exactly ${expectedRoster} wrestlers`);
    const women = state.roster.filter((w) => w.gender === 'female');
    const men = state.roster.filter((w) => w.gender === 'male');
    assert.equal(women.length, 8, `${id} should have 8 women`);
    assert.equal(men.length, expectedMen, `${id} should have ${expectedMen} men`);
    assert.equal(state.championships.length, 4, `${id} should have 4 championships`);
    assert.ok(
      state.championships.some((c) => c.division === 'women'),
      `${id} must include a Women's Division championship`
    );
    assert.equal(state.freeAgents.length, 14);
    assert.ok(state.currentCard.length >= 5);
    assert.ok((state.factions?.length ?? 0) >= 3, `${id} should seed real-life factions`);
    assert.equal(state.rivals?.length, 2, `${id} should compete against the other 2 shows`);

    const issues = validateCard(state.currentCard, state);
    assert.equal(
      issues.filter((i) => i.level === 'error').length,
      0,
      `${id} default card should have zero errors: ${JSON.stringify(issues)}`
    );
    assert.equal(
      issues.filter((i) => i.level === 'warning').length,
      0,
      `${id} default card should have zero warnings: ${JSON.stringify(issues)}`
    );

    // Every faction member exists on the roster
    for (const fac of state.factions ?? []) {
      for (const mid of fac.memberIds) {
        assert.ok(
          state.roster.some((w) => w.id === mid),
          `${id} faction ${fac.name} references unknown member ${mid}`
        );
      }
    }

    // Real-life portraits hydrated for nearly the entire roster
    const withPortraits = state.roster.filter((w) => Boolean(w.portraitUrl));
    assert.ok(withPortraits.length >= 24, `${id} expected >=24 portrait URLs, got ${withPortraits.length}`);
  }
});

test('match rating responds to storyline heat, finish type, chemistry, and tactical calls', () => {
  const state = createInitialState('wwe_sd');
  const cody = state.roster.find((w) => w.id === 'sd_cody')!;
  const ko = state.roster.find((w) => w.id === 'sd_ko')!;
  const story = state.storylines.find((s) => s.id === 's_cody_ko')!;
  const world = state.championships.find((c) => c.id === 'c_sd_world')!;

  const baseSeg: BookedSegment = {
    id: 'test_m',
    type: 'match',
    title: 'Cody Rhodes vs Kevin Owens',
    participantIds: [cody.id, ko.id],
    matchType: 'singles',
    championshipId: null,
    storylineId: null,
    winnerIds: [ko.id],
    finish: 'clean_pin',
    roadAgentFocus: 'workrate',
    plannedMinutes: 20,
    isMainEvent: true,
  };

  const cold = calculateMatchScore(baseSeg, [cody, ko], null, null, state.chemistry, []);
  const hot = calculateMatchScore(
    { ...baseSeg, championshipId: world.id, storylineId: story.id, matchType: 'steel_cage' },
    [cody, ko],
    story,
    world,
    state.chemistry,
    ['call_high_spot', 'steal_finish'],
    true
  );
  const dq = calculateMatchScore(
    { ...baseSeg, finish: 'dq' },
    [cody, ko],
    null,
    null,
    state.chemistry,
    []
  );

  assert.ok(hot.score > cold.score, 'Hot PPV cage title match must beat cold singles');
  assert.ok(cold.score > dq.score, 'Clean finish must rate higher than DQ');
  assert.ok(getOverallRating(cody) >= 85);
});

test('promo rating scores charismatic face-off higher than cold filler', () => {
  const state = createInitialState('wwe_sd');
  const cody = state.roster.find((w) => w.id === 'sd_cody')!;
  const ko = state.roster.find((w) => w.id === 'sd_ko')!;
  const story = state.storylines.find((s) => s.id === 's_cody_ko')!;

  const seg: BookedSegment = {
    id: 'p1',
    type: 'promo',
    title: 'Face off',
    participantIds: [cody.id, ko.id],
    matchType: 'singles',
    championshipId: null,
    storylineId: story.id,
    winnerIds: [ko.id],
    finish: 'clean_pin',
    roadAgentFocus: 'storytelling',
    plannedMinutes: 10,
    isMainEvent: false,
  };

  const res = calculatePromoScore(seg, [cody, ko], story);
  const coldFiller = state.roster.find((w) => w.push === 'opener')!;
  const coldRes = calculatePromoScore({ ...seg, storylineId: null }, [coldFiller], null);
  assert.ok(res.stars >= 3.5, `Expected strong promo stars, got ${res.stars}`);
  assert.ok(res.stars > coldRes.stars + 0.75, 'Heated rivalry promo must beat cold filler promo');
});

test('card validation catches injured wrestler, missing winner, runtime overrun, and women division mismatch', () => {
  const state = createInitialState('wwe_raw');
  const injured = state.roster.find((w) => w.injury !== null)!;
  const healthyMale = state.roster.find((w) => !w.injury && w.gender === 'male')!;
  const womenTitle = state.championships.find((c) => c.division === 'women')!;

  const badCard: BookedSegment[] = [
    {
      id: 'bad1',
      type: 'match',
      title: 'Bad Match',
      participantIds: [injured.id, healthyMale.id],
      matchType: 'singles',
      championshipId: womenTitle.id,
      storylineId: null,
      winnerIds: [],
      finish: 'clean_pin',
      roadAgentFocus: 'balanced',
      plannedMinutes: 130,
      isMainEvent: true,
    },
  ];

  const issues = validateCard(badCard, state);
  assert.ok(issues.some((i) => i.message.includes('injured')));
  assert.ok(issues.some((i) => i.message.includes('winner')));
  assert.ok(issues.some((i) => i.message.includes('exceeds')));
  assert.ok(issues.some((i) => i.message.includes("Women's Division")));
});

test('applyShowResults changes title holder on clean win, advances week, updates finances & records', () => {
  const state = createInitialState('wwe_sd');
  const show = getCurrentShow(state);
  const segRes: SegmentResult = {
    segmentId: 'title_bout',
    title: 'Main Event: Owens vs Rhodes',
    type: 'match',
    matchType: 'singles',
    participantIds: ['sd_cody', 'sd_ko'],
    winnerIds: ['sd_ko'],
    championshipId: 'c_sd_world',
    storylineId: 's_cody_ko',
    finish: 'clean_pin',
    plannedMinutes: 24,
    actualMinutes: 24,
    rating: 4.5,
    crowdHeatEnd: 94,
    heatCurve: [68, 76, 85, 94],
    beats: [],
    tacticalCallsUsed: ['steal_finish'],
    titleChanged: false,
    injuries: [],
    notes: [],
  };

  const { nextState, showResult } = applyShowResults(state, [segRes], () => 0.99);

  assert.equal(nextState.week, state.week + 1);
  assert.equal(nextState.showHistory.length, 1);
  assert.equal(showResult.showName, show.name);
  assert.equal(showResult.segments[0].titleChanged, true);

  const world = nextState.championships.find((c) => c.id === 'c_sd_world')!;
  assert.deepEqual(world.holderIds, ['sd_ko']);
  assert.equal(world.history.length, 2);

  const ko = nextState.roster.find((w) => w.id === 'sd_ko')!;
  const cody = nextState.roster.find((w) => w.id === 'sd_cody')!;
  assert.equal(ko.wins, 11);
  assert.equal(cody.losses, 3);
  assert.ok(ko.condition < 92, 'Winner should accumulate fatigue');
  assert.ok(nextState.tvRating > state.tvRating, '4.5 star show should raise TV rating');
});

test('contracts, free agency signing, release, storylines, and inbox decisions mutate state accurately', () => {
  const state = createInitialState('wwe_sd');

  const lowball = negotiateContract(state, 'sd_cody', 5000, 20);
  assert.equal(lowball.ok, false);

  const ext = negotiateContract(state, 'sd_ko', 32000, 36);
  assert.equal(ext.ok, true);
  assert.equal(ext.state.roster.find((w) => w.id === 'sd_ko')?.contract.weeksRemaining, 36);

  const fa = state.freeAgents[0];
  const signed = signFreeAgent(ext.state, fa.id, fa.askingWage, 24);
  assert.equal(signed.ok, true);
  assert.ok(signed.state.roster.some((w) => w.id === fa.id));
  assert.equal(signed.state.balance, ext.state.balance - fa.askingWage * 2);

  const blockedRelease = releaseWrestler(signed.state, 'sd_cody');
  assert.equal(blockedRelease.ok, false);

  const created = createStoryline(signed.state, 'Gold Rush', 'Bitter race for the belt', ['sd_laknight', 'sd_melo'], 6);
  assert.equal(created.ok, true);
  const newStoryId = created.state.storylines[0].id;
  const ended = endStoryline(created.state, newStoryId);
  assert.equal(ended.storylines.find((s) => s.id === newStoryId)?.active, false);

  const turned = updateWrestler(ended, 'sd_jimmy', { alignment: 'heel', push: 'main_event' });
  assert.equal(turned.roster.find((w) => w.id === 'sd_jimmy')?.alignment, 'heel');

  const resolved = resolveInboxDecision(turned, 'm_sd_net', 'promo_blitz');
  assert.equal(resolved.inbox.find((m) => m.id === 'm_sd_net')?.resolved, true);
  assert.equal(resolved.fanBase, turned.fanBase + 45000);
});

test('storage serialization round-trips state and rejects removed/legacy promotion ids', () => {
  const state = createInitialState('aew');
  const raw = serializeGameState(state);
  const restored = deserializeGameState(raw);
  assert.ok(restored);
  assert.equal(restored.promotionId, 'aew');
  assert.equal(restored.roster.length, 25);

  assert.equal(deserializeGameState('{"saveVersion":999}'), null);
  assert.equal(deserializeGameState(JSON.stringify({ ...state, promotionId: 'njpw' })), null);
  assert.equal(deserializeGameState(JSON.stringify({ ...state, promotionId: 'tna' })), null);
  assert.equal(deserializeGameState(JSON.stringify({ ...state, promotionId: 'wwe' })), null);
  assert.equal(deserializeGameState('not-json'), null);
});

test('expanded match types, promo formats, and storyline archetypes work end-to-end', () => {
  assert.equal(Object.keys(MATCH_TYPE_META).length, 16, 'Expected 16 match stipulations');
  assert.equal(Object.keys(PROMO_TYPE_META).length, 10, 'Expected 10 promo formats');
  assert.equal(STORYLINE_TEMPLATES.length, 12, 'Expected 12 storyline templates');

  const state = createInitialState('wwe_raw');
  const punk = state.roster.find((w) => w.id === 'raw_punk')!;
  const drew = state.roster.find((w) => w.id === 'raw_drew')!;
  const story = state.storylines.find((s) => s.id === 's_punk_drew')!;

  const signingPromo: BookedSegment = {
    id: 'p_sign',
    type: 'promo',
    promoType: 'contract_signing',
    title: 'Blood Feud Contract Signing',
    participantIds: [punk.id, drew.id],
    matchType: 'singles',
    championshipId: null,
    storylineId: story.id,
    winnerIds: [drew.id],
    finish: 'clean_pin',
    roadAgentFocus: 'storytelling',
    plannedMinutes: 12,
    isMainEvent: false,
  };
  const interviewPromo: BookedSegment = {
    ...signingPromo,
    id: 'p_int',
    promoType: 'sit_down_interview',
    plannedMinutes: 8,
  };

  const signingScore = calculatePromoScore(signingPromo, [punk, drew], story);
  const interviewScore = calculatePromoScore(interviewPromo, [punk, drew], story);
  assert.ok(signingScore.crowdHeat > interviewScore.crowdHeat, 'Contract signing should generate hotter crowd heat than sit-down interview');

  const freshCreated = createStoryline(
    state,
    'Fresh Clash',
    '',
    ['raw_seth', 'raw_bron'],
    4,
    'blood_feud'
  );
  assert.equal(freshCreated.ok, true);
  assert.ok(freshCreated.state.storylines[0].heat < 66, 'Fresh pair with zero history should start below bitter rival heat');

  const bitterCreated = createStoryline(
    state,
    'Finish the War',
    '',
    ['raw_punk', 'raw_drew'],
    4,
    'blood_feud'
  );
  assert.equal(bitterCreated.ok, true);
  assert.equal(bitterCreated.state.storylines[0].intensity, 3);
  assert.ok(
    bitterCreated.state.storylines[0].heat > freshCreated.state.storylines[0].heat + 15,
    'Bitter bad-blood rivals must start significantly hotter than fresh pairings'
  );
});

test('applyShowResults advances rival promotions and records industry headlines', () => {
  const state = createInitialState('wwe_raw');
  assert.equal(state.rivals?.length, 2, 'Should seed 2 competing shows (SmackDown & AEW)');

  const segRes: SegmentResult = {
    segmentId: 'm1',
    title: 'Main Event',
    type: 'match',
    matchType: 'tlc',
    participantIds: ['raw_punk', 'raw_drew'],
    winnerIds: ['raw_drew'],
    championshipId: null,
    storylineId: 's_punk_drew',
    finish: 'clean_pin',
    plannedMinutes: 20,
    actualMinutes: 20,
    rating: 4.25,
    crowdHeatEnd: 92,
    heatCurve: [64, 78, 92],
    beats: [],
    tacticalCallsUsed: [],
    titleChanged: false,
    injuries: [],
    notes: [],
  };

  const { nextState } = applyShowResults(state, [segRes], () => 0.7);
  assert.equal(nextState.rivals?.length, 2);
  assert.ok(
    nextState.rivals!.every((r) => r.tvRatingHistory.length === 4),
    'Each rival should append a weekly TV rating history entry'
  );
  assert.ok(
    (nextState.industryNews?.length ?? 0) > (state.industryNews?.length ?? 0),
    'Industry news wire should record the new week'
  );
});

test('deserializeGameState migrates older saves missing rivals, factions, promoType, and settings', () => {
  const state = createInitialState('wwe_raw');
  const legacyObj = {
    ...state,
    rivals: undefined,
    industryNews: undefined,
    factions: undefined,
    settings: undefined,
    currentCard: state.currentCard.map((s) => (s.type === 'promo' ? { ...s, promoType: undefined } : s)),
  };
  const restored = deserializeGameState(JSON.stringify(legacyObj));
  assert.ok(restored);
  assert.equal(restored.rivals?.length, 2);
  assert.ok((restored.industryNews?.length ?? 0) >= 2);
  assert.equal(restored.currentCard.find((s) => s.type === 'promo')?.promoType, 'in_ring_confrontation');
  assert.ok(restored.pairHistory && Object.keys(restored.pairHistory).length > 0);
  assert.deepEqual(restored.customMatchTypes, []);
  assert.ok(restored.factions && restored.factions.length > 0);
  assert.deepEqual(restored.settings, { budgetDifficulty: 1, rivalAggression: 1, soundEnabled: true });
});

test('stale rematch penalty penalizes recent TV rematches while PPV blowoffs earn payoff bonuses', () => {
  const state = createInitialState('wwe_sd');
  const cody = state.roster.find((w) => w.id === 'sd_cody')!;
  const ko = state.roster.find((w) => w.id === 'sd_ko')!;
  const story = { ...state.storylines.find((s) => s.id === 's_cody_ko')!, segmentsRun: 3, targetBlowoffWeek: 1 };

  const matchSeg: BookedSegment = {
    id: 'm_test',
    type: 'match',
    title: 'Cody vs Owens',
    participantIds: [cody.id, ko.id],
    matchType: 'singles',
    championshipId: null,
    storylineId: null,
    winnerIds: [ko.id],
    finish: 'clean_pin',
    roadAgentFocus: 'workrate',
    plannedMinutes: 18,
    isMainEvent: true,
  };

  const recentHistory = {
    ...state.pairHistory,
    'sd_cody::sd_ko': {
      key: 'sd_cody::sd_ko',
      a: 'sd_cody',
      b: 'sd_ko',
      matches: 2,
      winsA: 1,
      winsB: 1,
      lastMatchWeek: 1,
      recentMatchWeeks: [0, 1],
      tension: 65,
      lastOutcome: 'Cody def. Owens',
    },
  };

  const baseline = calculateMatchScore(matchSeg, [cody, ko], null, null, state.chemistry, [], false);
  const stale = calculateMatchScore(matchSeg, [cody, ko], null, null, state.chemistry, [], false, {
    pairHistory: recentHistory,
    currentWeek: 2,
  });
  const blowoff = calculateMatchScore(
    { ...matchSeg, storylineId: story.id },
    [cody, ko],
    story,
    null,
    state.chemistry,
    [],
    true,
    { pairHistory: recentHistory, currentWeek: 2 }
  );

  assert.equal(stale.isStale, true);
  assert.ok(stale.score < baseline.score, 'Recent non-PPV rematch should incur a staleness penalty');
  assert.equal(blowoff.isBlowoff, true);
  assert.ok(blowoff.score > stale.score + 10, 'PPV blowoff should override staleness and earn a big payoff boost');
});

test('slow-build autoBookShow avoids direct 1v1 story rival clashes on Week 1 TV', () => {
  const state = createInitialState('wwe_raw');
  const card = autoBookShow(state);
  const issues = validateCard(card, state);
  assert.equal(issues.filter((i) => i.level === 'error').length, 0);

  const activeStories = state.storylines.filter((s) => s.active);
  for (const seg of card) {
    if (seg.type !== 'match' || seg.participantIds.length !== 2) continue;
    for (const s of activeStories) {
      const bothInStory = seg.participantIds.every((id) => s.participantIds.includes(id));
      assert.equal(
        bothInStory,
        false,
        `Week 1 TV auto-book should NOT pit story rivals directly 1v1 (${seg.title})`
      );
    }
  }
});

test('randomizeSegment re-rolls only the targeted segment', () => {
  const state = createInitialState('aew');
  const targetId = state.currentCard[1].id;
  const beforeOther = JSON.stringify(state.currentCard.filter((s) => s.id !== targetId));
  const nextCard = randomizeSegment(state, targetId, () => 0.37);
  const afterOther = JSON.stringify(nextCard.filter((s) => s.id !== targetId));
  assert.equal(afterOther, beforeOther, 'Other segments on the card must stay untouched');
  assert.equal(nextCard.length, state.currentCard.length);
});

test('pairHistory evolves after matches/promos and powers roster feud suggestions', () => {
  const state = createInitialState('wwe_sd');
  const before = getPairHistory(state.pairHistory, 'sd_cody', 'sd_ko');
  const segRes: SegmentResult = {
    segmentId: 's1',
    title: 'Contract Signing Chaos',
    type: 'promo',
    promoType: 'contract_signing',
    matchType: 'singles',
    participantIds: ['sd_cody', 'sd_ko'],
    winnerIds: ['sd_ko'],
    championshipId: null,
    storylineId: 's_cody_ko',
    finish: 'clean_pin',
    plannedMinutes: 10,
    actualMinutes: 10,
    rating: 4.25,
    crowdHeatEnd: 88,
    heatCurve: [68, 78, 88],
    beats: [],
    tacticalCallsUsed: [],
    titleChanged: false,
    injuries: [],
    notes: [],
  };
  const { nextState } = applyShowResults(state, [segRes], () => 0.99);
  const after = getPairHistory(nextState.pairHistory, 'sd_cody', 'sd_ko');
  assert.ok(after && before && after.tension > before.tension, 'Contract signing should raise pair tension');

  const dyn = computeDynamicRivalryStart(nextState.pairHistory, nextState.chemistry, ['sd_cody', 'sd_ko'], 'blood_feud');
  assert.equal(dyn.intensity, 3);

  const suggestions = getStorylineSuggestions(state);
  assert.ok(suggestions.length >= 2, 'Should auto-generate at least 2 storyline suggestions from roster');
});

test('custom wrestler (incl. female), women title, match template creation, and difficulty settings work cleanly', () => {
  let state = createInitialState('wwe_raw');

  const wRes = createCustomWrestler(state, {
    name: 'Jordynne Grace',
    gender: 'female',
    origin: 'Austin, TX',
    age: 28,
    style: 'Powerhouse',
    alignment: 'face',
    push: 'upper_mid',
    finisher: 'Juggernaut Driver',
    popularity: 80,
    ringSkill: 88,
    micSkill: 78,
    weeklyWage: 16000,
  });
  assert.equal(wRes.ok, true);
  assert.ok(wRes.state.roster.some((w) => w.name === 'Jordynne Grace' && w.gender === 'female'));
  state = wRes.state;

  const tRes = createCustomChampionship(state, {
    name: 'Women’s Intercontinental Championship',
    division: 'women',
    prestige: 76,
    holderIds: [state.roster[0].id],
  });
  assert.equal(tRes.ok, true);
  assert.ok(tRes.state.championships.some((c) => c.division === 'women' && c.name.includes('Intercontinental')));
  state = tRes.state;

  const mRes = createCustomMatchType(state, {
    label: 'Hell in a Cell',
    minParticipants: 2,
    maxParticipants: 2,
    heatBonus: 12,
    injuryMult: 1.6,
    sweetSpotMin: 24,
  });
  assert.equal(mRes.ok, true);
  assert.ok(mRes.created);
  state = mRes.state;

  const easy = updateGameSettings(state, { budgetDifficulty: 0.6, rivalAggression: 0.6 });
  const hard = updateGameSettings(state, { budgetDifficulty: 1.5, rivalAggression: 1.5 });
  const show = getCurrentShow(state);
  const segRes: SegmentResult = {
    segmentId: 'fin_test',
    title: 'Test Main',
    type: 'match',
    matchType: 'singles',
    customMatchTypeId: mRes.created.id,
    participantIds: ['raw_gunther', 'raw_seth'],
    winnerIds: ['raw_gunther'],
    championshipId: null,
    storylineId: null,
    finish: 'clean_pin',
    plannedMinutes: 20,
    actualMinutes: 20,
    rating: 4.0,
    crowdHeatEnd: 85,
    heatCurve: [60, 75, 85],
    beats: [],
    tacticalCallsUsed: [],
    titleChanged: false,
    injuries: [],
    notes: [],
  };
  const easyMetrics = calculateShowMetrics(show, [segRes], easy);
  const hardMetrics = calculateShowMetrics(show, [segRes], hard);
  assert.ok(easyMetrics.financials.netProfit > hardMetrics.financials.netProfit);
});

test('factions and managers boost match/promo scores and support full CRUD', () => {
  const state = createInitialState('wwe_raw');
  assert.ok(state.factions && state.factions.length >= 3);

  const bonus = getSegmentFactionBonus(state.factions, ['raw_finn', 'raw_jd'], false);
  assert.ok(bonus.ratingBonus >= 2, 'The Judgment Day synergy should boost tag matches');
  assert.ok(bonus.activeLabels.includes('The Judgment Day'));

  const created = createFaction(state, {
    name: 'Dream Alliance',
    kind: 'faction',
    alignment: 'face',
    memberIds: ['raw_punk', 'raw_seth'],
    managerName: 'William Regal',
    managerStyle: 'strategist',
  });
  assert.equal(created.ok, true);
  assert.equal(created.state.factions?.length, (state.factions?.length ?? 0) + 1);

  const removed = deleteFaction(created.state, created.state.factions![0].id);
  assert.equal(removed.factions?.length, state.factions?.length);
});

test('randomizeSegment keep_core mode preserves exact wrestlers and storyline', () => {
  const state = createInitialState('aew');
  const promoSeg = state.currentCard.find((s) => s.type === 'promo' && s.storylineId)!;
  const nextCard = randomizeSegment(state, promoSeg.id, () => 0.42, 'keep_core');
  const updated = nextCard.find((s) => s.id === promoSeg.id)!;
  assert.deepEqual(updated.participantIds, promoSeg.participantIds, 'Wrestlers must stay identical');
  assert.equal(updated.storylineId, promoSeg.storylineId, 'Storyline must stay identical');
});

test('multi-round contract negotiation counters, accepts perks, and finalizes signing', () => {
  const state = createInitialState('aew');
  const target = state.freeAgents[0];
  assert.ok(target);
  const start = startNegotiation(state, target.id, 'free_agent', () => 0.2);
  assert.ok(start);
  assert.equal(start.round, 1);

  const lowOffer = submitNegotiationOffer(state, start, {
    weeklyWage: Math.round(start.counterWage * 0.78),
    weeks: 26,
    exclusive: true,
    signingBonus: 0,
    perk: 'none',
  });
  assert.equal(lowOffer.status, 'open');
  assert.equal(lowOffer.round, 2);
  assert.ok(lowOffer.patience < 100);

  const accepted = submitNegotiationOffer(state, lowOffer, {
    weeklyWage: lowOffer.counterWage + 1500,
    weeks: 52,
    exclusive: true,
    signingBonus: 15000,
    perk: 'title_shot',
  });
  assert.equal(accepted.status, 'accepted');

  const fin = finalizeNegotiation(state, accepted);
  assert.equal(fin.ok, true);
  assert.ok(fin.state.roster.some((w) => w.id === target.id));
  assert.equal(fin.state.balance, state.balance - 15000);
});

test('quickSimWeeks fast-forwards to next PPV and populates breakdown & press reactions', () => {
  const state = createInitialState('wwe_raw');
  const { nextState, summaries } = quickSimWeeks(state, 'next_ppv', () => 0.8);
  assert.ok(summaries.length >= 1, 'Should simulate at least 1 TV week');
  assert.equal(getCurrentShow(nextState).tier, 'ppv');
  assert.ok(nextState.lastShowResult?.pressReactions && nextState.lastShowResult.pressReactions.length >= 2);
  assert.ok(nextState.lastShowResult!.segments.every((s) => (s.ratingBreakdown?.length ?? 0) >= 2));
});

test('cross-gender matches are rejected in validation and excluded across autoBookShow, randomizeSegment, and suggestions', () => {
  const state = createInitialState('wwe_raw');
  const male = state.roster.find((w) => !w.injury && (w.gender ?? 'male') === 'male')!;
  const female = state.roster.find((w) => !w.injury && w.gender === 'female')!;

  const mixedIssues = validateCard(
    [
      {
        id: 'mixed_1',
        type: 'match',
        title: `${male.name} vs. ${female.name}`,
        participantIds: [male.id, female.id],
        matchType: 'singles',
        championshipId: null,
        storylineId: null,
        winnerIds: [male.id],
        finish: 'clean_pin',
        roadAgentFocus: 'balanced',
        plannedMinutes: 12,
        isMainEvent: true,
      },
    ],
    state
  );
  assert.ok(
    mixedIssues.some((i) => i.level === 'error' && i.message.toLowerCase().includes('cross-gender')),
    'validateCard must flag cross-gender matches as an error'
  );

  const booked = autoBookShow(state);
  for (const seg of booked) {
    if (seg.type !== 'match') continue;
    const genders = new Set(
      seg.participantIds.map((id) => state.roster.find((w) => w.id === id)?.gender ?? 'male')
    );
    assert.equal(genders.size, 1, `autoBookShow match "${seg.title}" must be same-gender only`);
  }

  const randomized = randomizeSegment(state, state.currentCard[1].id, () => 0.52);
  for (const seg of randomized) {
    if (seg.type !== 'match') continue;
    const genders = new Set(
      seg.participantIds.map((id) => state.roster.find((w) => w.id === id)?.gender ?? 'male')
    );
    assert.equal(genders.size, 1, `randomizeSegment match "${seg.title}" must be same-gender only`);
  }

  const suggestions = getStorylineSuggestions(state);
  for (const sug of suggestions) {
    const genders = new Set(
      sug.participantIds.map((id) => state.roster.find((w) => w.id === id)?.gender ?? 'male')
    );
    assert.equal(genders.size, 1, `Feud suggestion "${sug.title}" should pair wrestlers of the same division`);
  }
});

test('execution variance produces swings and neglected storylines decay in heat', () => {
  const state = createInitialState('wwe_raw');
  const gunther = state.roster.find((w) => w.id === 'raw_gunther')!;
  const jey = state.roster.find((w) => w.id === 'raw_jey')!;
  const seg: BookedSegment = {
    id: 'var_test',
    type: 'match',
    title: 'Gunther vs. Jey Uso',
    participantIds: [gunther.id, jey.id],
    matchType: 'singles',
    championshipId: null,
    storylineId: null,
    winnerIds: [gunther.id],
    finish: 'clean_pin',
    roadAgentFocus: 'workrate',
    plannedMinutes: 15,
    isMainEvent: false,
  };
  const base = calculateMatchScore(seg, [gunther, jey], null, null, state.chemistry, []);
  const surge = applyExecutionVariance(base, seg, [gunther, jey], () => 0.05);
  const botch = applyExecutionVariance(base, seg, [gunther, jey], () => 0.95);
  assert.ok(surge.score > base.score && Boolean(surge.varianceNote));
  assert.ok(botch.score < base.score && Boolean(botch.varianceNote));

  // Unbooked active storyline decays by 3 points
  const unbookedStory = state.storylines.find((s) => s.active)!;
  const dummySeg: SegmentResult = {
    segmentId: 'other',
    title: 'Filler Singles',
    type: 'match',
    matchType: 'singles',
    participantIds: ['raw_ludwig', 'raw_otis'],
    winnerIds: ['raw_ludwig'],
    championshipId: null,
    storylineId: null,
    finish: 'clean_pin',
    plannedMinutes: 10,
    actualMinutes: 10,
    rating: 3.0,
    crowdHeatEnd: 60,
    heatCurve: [50, 55, 60],
    beats: [],
    tacticalCallsUsed: [],
    titleChanged: false,
    injuries: [],
    notes: [],
  };
  const { nextState } = applyShowResults(state, [dummySeg], () => 0.99);
  const afterStory = nextState.storylines.find((s) => s.id === unbookedStory.id)!;
  assert.equal(afterStory.heat, unbookedStory.heat - 3);
});

test('TV network deals, arena sponsor objectives, alignment turns, and MITB cash-ins work end-to-end', () => {
  let state = createInitialState('wwe_raw');

  // Switch TV network and arena sponsor
  const tvRes = signTvNetworkDeal(state, 'net_high_stakes');
  assert.equal(tvRes.ok, true);
  assert.equal(tvRes.state.tvDeal?.id, 'net_high_stakes');
  state = tvRes.state;

  const spRes = signSponsorDeal(state, 'sp_apex_energy');
  assert.equal(spRes.ok, true);
  assert.equal(spRes.state.sponsorDeal?.id, 'sp_apex_energy');
  state = spRes.state;

  // Stage a heel/face turn and confirm 3-week cooldown blocks immediate second turn
  const turn1 = stageAlignmentTurn(state, 'raw_seth');
  assert.equal(turn1.ok, true);
  assert.equal(turn1.state.roster.find((w) => w.id === 'raw_seth')?.alignment, 'heel');
  const turnBlocked = stageAlignmentTurn(turn1.state, 'raw_seth');
  assert.equal(turnBlocked.ok, false);
  state = turn1.state;

  // Money in the Bank Cash-In eligibility + execution after a World Title match
  const rawDrew = state.roster.find((w) => w.id === 'raw_drew')!;
  const worldChamp = state.championships.find((c) => c.id === 'c_raw_world')!;
  const titleMatchRes: SegmentResult = {
    segmentId: 'm_world',
    title: 'World Title Cage Match',
    type: 'match',
    matchType: 'steel_cage', // satisfies sp_apex_energy stipulation objective!
    participantIds: ['raw_gunther', 'raw_jey'],
    winnerIds: ['raw_gunther'],
    championshipId: worldChamp.id,
    storylineId: null,
    finish: 'clean_pin',
    plannedMinutes: 20,
    actualMinutes: 20,
    rating: 4.0,
    crowdHeatEnd: 88,
    heatCurve: [68, 78, 88],
    beats: [],
    tacticalCallsUsed: [],
    titleChanged: false,
    injuries: [],
    notes: [],
  };

  const eligible = canCashInOnSegment(titleMatchRes, state.briefcases, state.championships, state.roster);
  assert.ok(eligible && eligible.holder.id === rawDrew.id);

  const cashInRes: SegmentResult = {
    segmentId: 'm_cashin',
    title: 'CASH-IN: Drew McIntyre vs. Gunther',
    type: 'match',
    matchType: 'singles',
    participantIds: [rawDrew.id, 'raw_gunther'],
    winnerIds: [rawDrew.id],
    championshipId: worldChamp.id,
    storylineId: null,
    finish: 'clean_pin',
    plannedMinutes: 4,
    actualMinutes: 4,
    rating: 4.25,
    crowdHeatEnd: 96,
    heatCurve: [88, 96],
    beats: [],
    tacticalCallsUsed: [],
    titleChanged: false,
    injuries: [],
    notes: [],
    isCashIn: true,
  };

  // Also test capturing the vacant Women's briefcase via a non-title ladder match
  const vacantWomenLadder: SegmentResult = {
    segmentId: 'm_women_mitb',
    title: 'Women’s Briefcase Ladder Qualifier',
    type: 'match',
    matchType: 'ladder',
    participantIds: ['raw_iyo', 'raw_becky'],
    winnerIds: ['raw_iyo'],
    championshipId: null,
    storylineId: null,
    finish: 'clean_pin',
    plannedMinutes: 14,
    actualMinutes: 14,
    rating: 3.75,
    crowdHeatEnd: 82,
    heatCurve: [64, 74, 82],
    beats: [],
    tacticalCallsUsed: [],
    titleChanged: false,
    injuries: [],
    notes: [],
  };

  const { nextState, showResult } = applyShowResults(
    state,
    [vacantWomenLadder, titleMatchRes, cashInRes],
    () => 0.99
  );
  assert.equal(showResult.financials.sponsorRevenue, state.sponsorDeal!.bonusPerHit);
  assert.deepEqual(
    nextState.championships.find((c) => c.id === 'c_raw_world')?.holderIds,
    [rawDrew.id],
    'MITB cash-in win must crown Drew McIntyre as champion'
  );
  assert.equal(
    nextState.briefcases?.find((b) => b.division === 'men')?.holderId,
    null,
    'Men’s MITB briefcase must be spent after cashing in'
  );
  assert.equal(
    nextState.briefcases?.find((b) => b.division === 'women')?.holderId,
    'raw_iyo',
    'Non-title Women’s Ladder win must award the vacant Women’s briefcase'
  );
});

test('starter RAW inbox options execute effects and all inbox cash mutations log to ledger with balance guards', () => {
  const base = createInitialState('wwe_raw');

  // 1. free_shirt (-$5k, +5,000 fans, ledger recorded)
  const afterShirt = resolveInboxDecision(base, 'm_funny_pyro', 'free_shirt');
  assert.equal(afterShirt.balance, base.balance - 5000);
  assert.equal(afterShirt.fanBase, base.fanBase + 5000);
  assert.equal(afterShirt.ledger.length, base.ledger.length + 1);
  assert.equal(afterShirt.ledger[0].expense, 5000);
  assert.equal(afterShirt.ledger[0].balanceAfter, afterShirt.balance);

  // 2. ignore_fans (zero cost, specific resolution note)
  const afterIgnore = resolveInboxDecision(base, 'm_funny_pyro', 'ignore_fans');
  assert.equal(afterIgnore.balance, base.balance);
  assert.equal(afterIgnore.ledger.length, base.ledger.length);
  assert.notEqual(afterIgnore.inbox.find((m) => m.id === 'm_funny_pyro')?.resolutionNote, 'Decision recorded.');

  // 3. upgrade_catering (-$12k, +8 morale across entire roster, ledger recorded)
  const lowMoraleBase = {
    ...base,
    roster: base.roster.map((w) => ({ ...w, morale: 70 })),
  };
  const afterCatering = resolveInboxDecision(lowMoraleBase, 'm_funny_catering', 'upgrade_catering');
  assert.equal(afterCatering.balance, lowMoraleBase.balance - 12000);
  assert.ok(afterCatering.roster.every((w) => w.morale === 78));
  assert.equal(afterCatering.ledger.length, lowMoraleBase.ledger.length + 1);
  assert.equal(afterCatering.ledger[0].expense, 12000);

  // 4. tough_love (zero cost, -4 morale across entire roster)
  const afterTough = resolveInboxDecision(lowMoraleBase, 'm_funny_catering', 'tough_love');
  assert.equal(afterTough.balance, lowMoraleBase.balance);
  assert.ok(afterTough.roster.every((w) => w.morale === 66));

  // 5. promo_blitz records ledger entry
  const afterBlitz = resolveInboxDecision(base, 'm_raw_net', 'promo_blitz');
  assert.equal(afterBlitz.balance, base.balance - 60000);
  assert.equal(afterBlitz.ledger.length, base.ledger.length + 1);
  assert.equal(afterBlitz.ledger[0].expense, 60000);

  // 6. bonus_pay, faction_summit, grassroots record ledger & guard insufficient funds
  const syntheticInbox = [
    {
      id: 'm_bonus', week: 1, sender: 'Star', role: 'Talent', subject: 'Bonus',
      body: '', category: 'talent' as const, read: false, resolved: false, relatedWrestlerId: 'raw_gunther',
    },
    {
      id: 'm_summit', week: 1, sender: 'Agent', role: 'Faction', subject: 'Summit',
      body: '', category: 'talent' as const, read: false, resolved: false, relatedWrestlerId: 'raw_finn',
    },
    {
      id: 'm_grass', week: 1, sender: 'PR', role: 'Finance', subject: 'Event',
      body: '', category: 'finance' as const, read: false, resolved: false,
    },
  ];
  const rich = { ...base, inbox: [...syntheticInbox, ...base.inbox] };
  const s1 = resolveInboxDecision(rich, 'm_bonus', 'bonus_pay');
  assert.equal(s1.balance, rich.balance - 25000);
  assert.equal(s1.ledger.length, rich.ledger.length + 1);

  const s2 = resolveInboxDecision(s1, 'm_summit', 'faction_summit');
  assert.equal(s2.balance, s1.balance - 10000);
  assert.equal(s2.ledger.length, s1.ledger.length + 1);

  const s3 = resolveInboxDecision(s2, 'm_grass', 'grassroots');
  assert.equal(s3.balance, s2.balance - 25000);
  assert.equal(s3.ledger.length, s2.ledger.length + 1);

  // Insufficient funds guard skips balance deduction & morale/chem gain
  const broke = { ...rich, balance: 1000 };
  const brokeSummit = resolveInboxDecision(broke, 'm_summit', 'faction_summit');
  assert.equal(brokeSummit.balance, 1000);
  assert.equal(brokeSummit.ledger.length, broke.ledger.length);
  assert.match(brokeSummit.inbox.find((m) => m.id === 'm_summit')?.resolutionNote ?? '', /insufficient/i);

  const brokeGrass = resolveInboxDecision(broke, 'm_grass', 'grassroots');
  assert.equal(brokeGrass.balance, 1000);
  assert.match(brokeGrass.inbox.find((m) => m.id === 'm_grass')?.resolutionNote ?? '', /insufficient/i);

  const brokeShirt = resolveInboxDecision(broke, 'm_funny_pyro', 'free_shirt');
  assert.equal(brokeShirt.balance, 1000);
  assert.equal(brokeShirt.fanBase, broke.fanBase);
});

test('releaseWrestler cleans up storylines, factions, and briefcases without dangling references', () => {
  const raw = createInitialState('wwe_raw');
  // raw_drew holds Men's MITB briefcase AND is in s_punk_drew (2-person storyline)
  assert.equal(raw.briefcases?.find((b) => b.holderId === 'raw_drew')?.id, 'mitb_raw_men');
  const resDrew = releaseWrestler(raw, 'raw_drew');
  assert.equal(resDrew.ok, true);
  assert.equal(
    resDrew.state.briefcases?.some((b) => b.holderId === 'raw_drew'),
    false,
    'Released wrestler must vacate held briefcase'
  );
  const punkStory = resDrew.state.storylines.find((s) => s.id === 's_punk_drew')!;
  assert.equal(punkStory.participantIds.includes('raw_drew'), false);
  assert.equal(punkStory.active, false, '2-person storyline should deactivate when one wrestler is released');

  // Releasing a faction leader (raw_dom or non-champ leader): use raw_dom in Judgment Day and test a 2-person team
  const sd = createInitialState('wwe_sd');
  // raw_finn holds a tag title so cannot be released; test 2-person faction in RAW (Imperium: gunther/kaiser — gunther is champ, kaiser is not)
  const resKaiser = releaseWrestler(resDrew.state, 'raw_kaiser');
  assert.equal(resKaiser.ok, true);
  const imperium = resKaiser.state.factions?.find((f) => f.id === 'fac_imperium')!;
  assert.equal(imperium.memberIds.includes('raw_kaiser'), false);
  assert.equal(imperium.active, false, '2-person faction should deactivate when a member is released');

  // Releasing a non-champion leader reassigns leaderId
  const customLeaderState = {
    ...sd,
    factions: (sd.factions ?? []).map((f) =>
      f.id === 'fac_new_bloodline' ? { ...f, leaderId: 'sd_solo' } : f
    ),
  };
  const resSolo = releaseWrestler(customLeaderState, 'sd_solo');
  assert.equal(resSolo.ok, true);
  const bloodline = resSolo.state.factions?.find((f) => f.id === 'fac_new_bloodline')!;
  assert.equal(bloodline.memberIds.includes('sd_solo'), false);
  assert.notEqual(bloodline.leaderId, 'sd_solo');
  assert.ok(bloodline.leaderId && bloodline.memberIds.includes(bloodline.leaderId));
  assert.equal(bloodline.active, true, '3-person faction should stay active with 2 remaining members');
});

test('card validation rejects duplicate wrestlers booked in the same match segment', () => {
  const state = createInitialState('wwe_raw');
  const punk = state.roster.find((w) => w.id === 'raw_punk')!;
  const dupCard: BookedSegment[] = [
    {
      id: 'dup_1',
      type: 'match',
      title: 'Clone Match',
      participantIds: [punk.id, punk.id],
      matchType: 'singles',
      championshipId: null,
      storylineId: null,
      winnerIds: [punk.id],
      finish: 'clean_pin',
      roadAgentFocus: 'balanced',
      plannedMinutes: 14,
      isMainEvent: true,
    },
  ];
  const issues = validateCard(dupCard, state);
  assert.ok(
    issues.some((i) => i.level === 'error' && i.segmentId === 'dup_1' && /duplicate/i.test(i.message)),
    `Expected duplicate participant error, got: ${JSON.stringify(issues)}`
  );
});

test('calculateShowMetrics weights explicit isMainEvent segment regardless of array order', () => {
  const state = createInitialState('wwe_raw');
  const show = getCurrentShow(state);
  const makeSeg = (id: string, rating: number, isMainEvent?: boolean): SegmentResult => ({
    segmentId: id,
    title: id,
    type: 'match',
    matchType: 'singles',
    participantIds: ['raw_punk', 'raw_drew'],
    winnerIds: ['raw_punk'],
    championshipId: null,
    storylineId: null,
    finish: 'clean_pin',
    plannedMinutes: 15,
    actualMinutes: 15,
    rating,
    crowdHeatEnd: 80,
    heatCurve: [60, 70, 80],
    beats: [],
    tacticalCallsUsed: [],
    titleChanged: false,
    injuries: [],
    notes: [],
    isMainEvent,
  });

  // Main event (5.0★) is NOT last (e.g., followed by a short 1.0★ angle/post-show cash-in or cooldown)
  const withExplicitMainFirst = [
    makeSeg('opener', 3.0, false),
    makeSeg('explicit_main', 5.0, true),
    makeSeg('post_seg', 1.0, false),
  ];
  const metricsExplicit = calculateShowMetrics(show, withExplicitMainFirst, state);

  // Without explicit isMainEvent, last segment (1.0★) gets 2.2 weight and drags overall way down
  const withoutExplicitFlag = [
    makeSeg('opener', 3.0),
    makeSeg('middle', 5.0),
    makeSeg('post_seg', 1.0),
  ];
  const metricsFallback = calculateShowMetrics(show, withoutExplicitFlag, state);

  // Expected explicit: (3.0*1.2 + 5.0*2.2 + 1.0*1.0) / 4.4 = 15.6 / 4.4 ≈ 3.55 -> 3.5★
  // Expected fallback: (3.0*1.2 + 5.0*1.0 + 1.0*2.2) / 4.4 = 10.8 / 4.4 ≈ 2.45 -> 2.5★
  assert.equal(metricsExplicit.overallRating, 3.5);
  assert.equal(metricsFallback.overallRating, 2.5);
});

test('merchFactor scales show merchRevenue and flows accurately into the financial ledger', () => {
  const baseState = createInitialState('wwe_raw');
  const show = getCurrentShow(baseState);
  const segRes: SegmentResult = {
    segmentId: 'seg_merch',
    title: 'Main Event Merch Test',
    type: 'match',
    matchType: 'singles',
    participantIds: ['raw_punk', 'raw_seth'],
    winnerIds: ['raw_punk'],
    championshipId: null,
    storylineId: null,
    finish: 'clean_pin',
    plannedMinutes: 15,
    actualMinutes: 15,
    rating: 4.0,
    crowdHeatEnd: 85,
    heatCurve: [65, 75, 85],
    beats: [],
    tacticalCallsUsed: [],
    titleChanged: false,
    injuries: [],
    notes: [],
    isMainEvent: true,
  };

  const highMerchState = {
    ...baseState,
    roster: baseState.roster.map((w) =>
      w.id === 'raw_punk' || w.id === 'raw_seth' ? { ...w, merchFactor: 1.5 } : w
    ),
  };
  const lowMerchState = {
    ...baseState,
    roster: baseState.roster.map((w) =>
      w.id === 'raw_punk' || w.id === 'raw_seth' ? { ...w, merchFactor: 0.6 } : w
    ),
  };

  const highMetrics = calculateShowMetrics(show, [segRes], highMerchState);
  const lowMetrics = calculateShowMetrics(show, [segRes], lowMerchState);
  assert.ok(
    highMetrics.financials.merchRevenue > lowMetrics.financials.merchRevenue,
    `Expected higher merchFactor to increase merchRevenue (${highMetrics.financials.merchRevenue} vs ${lowMetrics.financials.merchRevenue})`
  );

  // Also ensure 0-100 scale merchFactor (from custom wrestlers) works sensibly without 100x explosion
  const customScaleState = {
    ...baseState,
    roster: baseState.roster.map((w) =>
      w.id === 'raw_punk' || w.id === 'raw_seth' ? { ...w, merchFactor: 95 } : w
    ),
  };
  const customMetrics = calculateShowMetrics(show, [segRes], customScaleState);
  assert.ok(
    customMetrics.financials.merchRevenue > lowMetrics.financials.merchRevenue &&
      customMetrics.financials.merchRevenue < lowMetrics.financials.merchRevenue * 4,
    `0-100 merchFactor should scale reasonably, got ${customMetrics.financials.merchRevenue}`
  );

  // Verify ledger records totalRevenue including merchRevenue and matches balance delta
  const { nextState, showResult } = applyShowResults(highMerchState, [segRes], () => 0.99);
  const latestLedger = nextState.ledger[0];
  assert.equal(latestLedger.revenue, showResult.financials.totalRevenue);
  assert.equal(
    latestLedger.revenue,
    showResult.financials.gateRevenue +
      showResult.financials.merchRevenue +
      showResult.financials.broadcastRevenue +
      (showResult.financials.sponsorRevenue ?? 0)
  );
  assert.equal(latestLedger.balanceAfter, nextState.balance);
  assert.equal(nextState.balance - highMerchState.balance, latestLedger.net);
});

test('calendar rolls over year after week 52 and applies wrestler aging and progression', () => {
  const base = createInitialState('wwe_raw');
  const young = base.roster.find((w) => w.age <= 28)!;
  const vet = base.roster.find((w) => w.age >= 42)!;

  // Position state at week 52 so completing this show advances into week 53 (new year)
  const week52State = {
    ...base,
    week: 52,
    year: 2027,
    calendar: [
      ...base.calendar,
      {
        week: 52,
        name: 'Season Finale RAW',
        tier: 'tv' as const,
        venue: 'MSG',
        city: 'New York, NY',
        capacity: 18500,
        targetMinutes: 90,
        completed: false,
      },
    ],
  };

  const seg: SegmentResult = {
    segmentId: 'seg_finale',
    title: 'Season Finale',
    type: 'match',
    matchType: 'singles',
    participantIds: [young.id, vet.id],
    winnerIds: [young.id],
    championshipId: null,
    storylineId: null,
    finish: 'clean_pin',
    plannedMinutes: 15,
    actualMinutes: 15,
    rating: 4.0,
    crowdHeatEnd: 84,
    heatCurve: [65, 75, 84],
    beats: [],
    tacticalCallsUsed: [],
    titleChanged: false,
    injuries: [],
    notes: [],
    isMainEvent: true,
  };

  const { nextState } = applyShowResults(week52State, [seg], () => 0.99);
  assert.equal(nextState.week, 53);
  assert.equal(nextState.year, 2028, 'Completing week 52 must roll year over to 2028');

  const youngAfter = nextState.roster.find((w) => w.id === young.id)!;
  const vetAfter = nextState.roster.find((w) => w.id === vet.id)!;
  assert.equal(youngAfter.age, young.age + 1, 'Young wrestler should age +1 on year rollover');
  assert.equal(vetAfter.age, vet.age + 1, 'Veteran wrestler should age +1 on year rollover');
  assert.ok(
    youngAfter.attributes.technical >= young.attributes.technical &&
      youngAfter.attributes.psychology >= young.attributes.psychology,
    'Young prospect should not regress on year rollover'
  );
  assert.ok(
    vetAfter.attributes.stamina < vet.attributes.stamina,
    `Veteran (${vet.age}) stamina should decline on year rollover (${vet.attributes.stamina} -> ${vetAfter.attributes.stamina})`
  );
  assert.ok(
    (nextState.industryNews ?? []).some((n) => n.text.includes('2028')),
    'Year rollover should publish a season headline'
  );

  // Free agents age too for save consistency
  assert.equal(nextState.freeAgents[0].age, base.freeAgents[0].age + 1);
});

test('expired contracts move wrestlers to free agency without duplicates and honor renewals', () => {
  const base = createInitialState('wwe_raw');
  const expiring = base.roster.find((w) => w.id === 'raw_drew')!; // holds briefcase + in s_punk_drew
  const renewed = base.roster.find((w) => w.id === 'raw_sheamus')!;

  // Set both to 1 week remaining, then renew Sheamus before the show
  const preState = {
    ...base,
    roster: base.roster.map((w) =>
      w.id === expiring.id || w.id === renewed.id
        ? { ...w, contract: { ...w.contract, weeksRemaining: 1 } }
        : w
    ),
  };
  const renewRes = negotiateContract(preState, renewed.id, renewed.askingWage, 20);
  assert.equal(renewRes.ok, true);

  const { nextState } = applyShowResults(renewRes.state, [], () => 0.99);

  // Drew expired -> moved to freeAgents exactly once, removed from roster, refs cleaned
  assert.equal(nextState.roster.some((w) => w.id === expiring.id), false);
  const faMatches = nextState.freeAgents.filter((w) => w.id === expiring.id);
  assert.equal(faMatches.length, 1, 'Expired wrestler must appear in freeAgents exactly once');
  assert.equal(faMatches[0].contract.weeksRemaining, 0);
  assert.equal(faMatches[0].contract.exclusive, false);
  assert.equal(nextState.briefcases?.some((b) => b.holderId === expiring.id), false);
  assert.equal(
    nextState.storylines.find((s) => s.id === 's_punk_drew')?.participantIds.includes(expiring.id),
    false
  );
  assert.ok(
    nextState.inbox.some((m) => m.id === `expired_${preState.week}_${expiring.id}`),
    'Contract expiry should log an inbox notification'
  );

  // Renewed Sheamus stayed on roster with 19 weeks remaining
  const sheamusAfter = nextState.roster.find((w) => w.id === renewed.id);
  assert.ok(sheamusAfter, 'Renewed wrestler must remain on roster');
  assert.equal(sheamusAfter.contract.weeksRemaining, 19);

  // Running another show must NOT duplicate Drew in freeAgents
  const { nextState: week2State } = applyShowResults(nextState, [], () => 0.99);
  assert.equal(week2State.freeAgents.filter((w) => w.id === expiring.id).length, 1);
});

test('MITB briefcases expire after expiresWeek and cannot be cashed in once expired', () => {
  const base = createInitialState('wwe_raw');
  const titleSeg: SegmentResult = {
    segmentId: 'seg_world_title',
    title: 'World Heavyweight Title',
    type: 'match',
    matchType: 'singles',
    participantIds: ['raw_gunther', 'raw_seth'],
    winnerIds: ['raw_gunther'],
    championshipId: 'c_raw_world',
    storylineId: null,
    finish: 'clean_pin',
    plannedMinutes: 16,
    actualMinutes: 16,
    rating: 4.0,
    crowdHeatEnd: 85,
    heatCurve: [65, 75, 85],
    beats: [],
    tacticalCallsUsed: [],
    titleChanged: false,
    injuries: [],
    notes: [],
    isMainEvent: true,
  };

  // Before expiry (week 1 <= expiresWeek 40): cash-in is allowed
  const activeBriefcases = base.briefcases!;
  assert.ok(canCashInOnSegment(titleSeg, activeBriefcases, base.championships, base.roster, 40));

  // After expiry (week 41 > expiresWeek 40): cash-in must be blocked
  assert.equal(
    canCashInOnSegment(titleSeg, activeBriefcases, base.championships, base.roster, 41),
    null,
    'Expired briefcase must not be eligible for cash-in'
  );

  // Applying a show on week 40 advances into week 41 and automatically vacates the expired briefcase
  const week40State = {
    ...base,
    week: 40,
    calendar: [
      ...base.calendar,
      {
        week: 40,
        name: 'Deadline RAW',
        tier: 'tv' as const,
        venue: 'MSG',
        city: 'New York, NY',
        capacity: 18500,
        targetMinutes: 90,
        completed: false,
      },
    ],
  };
  const { nextState, showResult } = applyShowResults(week40State, [titleSeg], () => 0.99);
  assert.equal(
    nextState.briefcases?.find((b) => b.id === 'mitb_raw_men')?.holderId,
    null,
    'Briefcase must be vacated once nextWeek exceeds expiresWeek'
  );
  assert.ok(
    showResult.newsBullets.some((n) => /expired/i.test(n) && /briefcase/i.test(n)),
    'Briefcase expiry should emit a news bullet'
  );
});
