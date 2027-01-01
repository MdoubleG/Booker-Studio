import {
  Alignment,
  BookedSegment,
  Championship,
  ContenderShot,
  CustomMatchType,
  FinishType,
  GameSettings,
  GameState,
  GmActionId,
  InboxMessage,
  IndustryHeadline,
  MatchType,
  PromoType,
  PromotionId,
  PushTier,
  QuickSimWeekSummary,
  RatingFactor,
  RivalPromotion,
  RoadAgentFocus,
  RoadToPleSummary,
  SegmentResult,
  ShowCalendarEntry,
  ShowResult,
  Storyline,
  StorylineArchetype,
  StorylineTwistType,
  TacticalCallId,
  ValidationIssue,
  Wrestler,
  WrestlerMatchLogEntry,
  WrestlingStyle,
} from './types';
import {
  buildCalendar,
  createInitialFactions,
  createInitialIndustryNews,
  createInitialPairHistory,
  createInitialRivals,
  getInitialFreeAgents,
  getInitialRoster,
  PROMOTIONS,
} from './seed';
import {
  applyExecutionVariance,
  buildCommentaryBeats,
  calculateMatchScore,
  calculatePromoScore,
  calculateShowMetrics,
  clamp,
  MATCH_TYPE_META,
  resolveMatchMeta,
} from './rating';
import { PROMO_TYPE_META, STORYLINE_TEMPLATES } from './catalog';
import {
  checkBlowoffEligibility,
  computeDynamicRivalryStart,
  getPairHistory,
  getStorylineStatus,
  hasDirectFeudFaceoff,
  isWorldChampionship,
  recordSegmentHistory,
} from './history';
import { updateFactionRecords } from './factions';
import { generateBackstageDrama, generatePressReactions } from './reactions';
import {
  createInitialBriefcases,
  createInitialDeals,
  evaluateWeeklyDeals,
  updateCrowdReactionsAfterShow,
} from './deals';

export {
  checkBlowoffEligibility,
  getStorylineStatus,
  hasDirectFeudFaceoff,
  isWorldChampionship,
};

export const SAVE_VERSION = 1;

const INJURY_POOL: { name: string; weeks: number; severity: 'minor' | 'moderate' | 'major' }[] = [
  { name: 'Bruised Ribs', weeks: 2, severity: 'minor' },
  { name: 'Sprained Ankle', weeks: 3, severity: 'minor' },
  { name: 'Concussion Protocol', weeks: 4, severity: 'moderate' },
  { name: 'Separated Shoulder', weeks: 6, severity: 'moderate' },
  { name: 'Torn Meniscus', weeks: 10, severity: 'major' },
];

export function createInitialState(promotionId: PromotionId): GameState {
  const promo = PROMOTIONS[promotionId];
  const seed = getInitialRoster(promotionId);
  const calendar = buildCalendar(promotionId, 1, 16);
  const deals = createInitialDeals(promo);

  return {
    saveVersion: SAVE_VERSION,
    promotionId,
    promotion: promo,
    week: 1,
    year: 2027,
    balance: promo.startingBalance,
    fanBase: promo.startingFanBase,
    tvRating: promo.startingTvRating,
    tvRatingHistory: [
      { week: -2, rating: Math.round((promo.startingTvRating - 0.11) * 100) / 100, showName: promo.tvShowName },
      { week: -1, rating: Math.round((promo.startingTvRating - 0.04) * 100) / 100, showName: promo.tvShowName },
      { week: 0, rating: promo.startingTvRating, showName: promo.tvShowName },
    ],
    prestige: promo.startingPrestige,
    boardConfidence: 78,
    roster: seed.roster,
    freeAgents: getInitialFreeAgents(promotionId),
    championships: seed.championships,
    storylines: seed.storylines,
    calendar,
    currentCard: seed.defaultCard,
    showHistory: [],
    lastShowResult: null,
    inbox: seed.inbox,
    ledger: [
      {
        week: 0,
        label: 'Opening Season Balance',
        revenue: promo.startingBalance,
        expense: 0,
        net: promo.startingBalance,
        balanceAfter: promo.startingBalance,
      },
    ],
    chemistry: seed.chemistry,
    rivals: createInitialRivals(promotionId),
    industryNews: createInitialIndustryNews(promotionId),
    pairHistory: createInitialPairHistory(promotionId),
    customMatchTypes: [],
    factions: createInitialFactions(promotionId),
    settings: { budgetDifficulty: 1.0, rivalAggression: 1.0, soundEnabled: true },
    tvDeal: deals.tvDeal,
    sponsorDeal: deals.sponsorDeal,
    briefcases: createInitialBriefcases(promotionId),
    contenderShots: [],
    pleProductionBoost: false,
    pleHypeBonus: 0,
    lastSavedAt: new Date().toISOString(),
  };
}

export const GM_BACKSTAGE_ACTIONS: {
  id: GmActionId;
  label: string;
  cost: number;
  summary: string;
}[] = [
  {
    id: 'recovery_day',
    label: 'Locker Room Recovery Day',
    cost: 22000,
    summary: '+9% condition & +5 morale for all healthy talent',
  },
  {
    id: 'ple_media_blitz',
    label: 'PLE Media Blitz',
    cost: 35000,
    summary: '+7 heat to top 2 feuds & +8% upcoming PLE gate/buyrate',
  },
  {
    id: 'ple_pyro_upgrade',
    label: 'PLE Stage & Pyro Upgrade',
    cost: 48000,
    summary: '+14% next PLE gate/buyrate & extra prestige on 3.5★+ PLE',
  },
];

export function getRoadToPleSummary(state: GameState): RoadToPleSummary {
  const nextPle = state.calendar.find((c) => !c.completed && c.tier === 'ppv') ?? null;
  const weeksUntil = nextPle ? Math.max(0, nextPle.week - state.week) : 0;
  const hotFeudsReady = state.storylines.filter(
    (s) => s.active && (s.heat >= 68 || s.segmentsRun >= 2)
  ).length;
  const activeContenderShots = (state.contenderShots ?? []).length;
  const productionBoostActive = Boolean(state.pleProductionBoost);
  const hypeBonusPct = clamp(state.pleHypeBonus ?? 0, 0, 24);
  const projectedGateBonusPct = Math.round(
    Math.min(2, hotFeudsReady) * 7 +
      Math.min(3, Math.max(1, activeContenderShots)) * 6 +
      hypeBonusPct +
      (productionBoostActive ? 14 : 0)
  );
  const readinessScore = clamp(
    Math.round(
      34 +
        Math.min(3, hotFeudsReady) * 14 +
        Math.min(2, activeContenderShots) * 8 +
        (productionBoostActive ? 12 : 0) +
        Math.round(hypeBonusPct * 0.6)
    ),
    20,
    100
  );
  return {
    nextPle,
    weeksUntil,
    readinessScore,
    hotFeudsReady,
    activeContenderShots,
    productionBoostActive,
    hypeBonusPct,
    projectedGateBonusPct,
  };
}

export function performGmBackstageAction(
  state: GameState,
  actionId: GmActionId
): { ok: boolean; message: string; state: GameState } {
  if (state.gmActionsUsedWeek === state.week) {
    return {
      ok: false,
      message: 'Front Office action already executed this week. Next action unlocks after the broadcast.',
      state,
    };
  }
  const meta = GM_BACKSTAGE_ACTIONS.find((a) => a.id === actionId);
  if (!meta) return { ok: false, message: 'Unknown Front Office action.', state };
  if (actionId === 'ple_pyro_upgrade' && state.pleProductionBoost) {
    return { ok: false, message: 'PLE Stage & Pyro Upgrade is already locked in for the next PLE.', state };
  }
  if (state.balance < meta.cost) {
    return {
      ok: false,
      message: `Insufficient treasury for ${meta.label} ($${meta.cost.toLocaleString()} required).`,
      state,
    };
  }

  const nextBalance = state.balance - meta.cost;
  let roster = state.roster.map((w) => ({ ...w }));
  let storylines = state.storylines.map((s) => ({ ...s }));
  let pleProductionBoost = Boolean(state.pleProductionBoost);
  let pleHypeBonus = state.pleHypeBonus ?? 0;
  let message = `${meta.label} executed.`;

  if (actionId === 'recovery_day') {
    roster = roster.map((w) =>
      w.injury
        ? w
        : {
            ...w,
            condition: clamp(w.condition + 9, 20, 100),
            morale: clamp(w.morale + 5, 1, 100),
          }
    );
    message = `Locker Room Recovery Day complete (+9% condition, +5 morale roster-wide).`;
  } else if (actionId === 'ple_media_blitz') {
    const activeIds = storylines
      .filter((s) => s.active)
      .sort((a, b) => b.heat - a.heat)
      .slice(0, 2)
      .map((s) => s.id);
    storylines = storylines.map((s) =>
      activeIds.includes(s.id) ? { ...s, heat: clamp(s.heat + 7, 10, 100) } : s
    );
    pleHypeBonus = clamp(pleHypeBonus + 8, 0, 24);
    message = `PLE Media Blitz live! Top feuds heated +7 and next PLE hype bonus is now +${pleHypeBonus}%.`;
  } else if (actionId === 'ple_pyro_upgrade') {
    pleProductionBoost = true;
    message = `PLE Stage & Pyro Upgrade booked! Next PLE earns +14% gate/buyrate and extra prestige.`;
  }

  return {
    ok: true,
    message,
    state: {
      ...state,
      balance: nextBalance,
      roster,
      storylines,
      gmActionsUsedWeek: state.week,
      pleProductionBoost,
      pleHypeBonus,
      ledger: [
        {
          week: state.week,
          label: `GM Action: ${meta.label}`,
          revenue: 0,
          expense: meta.cost,
          net: -meta.cost,
          balanceAfter: nextBalance,
        },
        ...state.ledger,
      ].slice(0, 30),
      lastSavedAt: new Date().toISOString(),
    },
  };
}

export function getCurrentShow(state: GameState) {
  return state.calendar.find((c) => c.week === state.week) ?? state.calendar[0];
}

export function validateCard(card: BookedSegment[], state: GameState): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const show = getCurrentShow(state);

  if (card.length === 0) {
    issues.push({ level: 'error', message: 'Book at least one segment before starting the broadcast.' });
    return issues;
  }

  const totalMinutes = card.reduce((sum, s) => sum + s.plannedMinutes, 0);
  if (totalMinutes > show.targetMinutes + 10) {
    issues.push({
      level: 'error',
      message: `Card runtime (${totalMinutes} min) exceeds broadcast slot (${show.targetMinutes} min + 10 min overrun).`,
    });
  } else if (totalMinutes < show.targetMinutes - 20) {
    issues.push({
      level: 'warning',
      message: `Card runs light (${totalMinutes}/${show.targetMinutes} min). Consider adding a segment.`,
    });
  }

  const matchUsage = new Map<string, number>();

  for (const seg of card) {
    const meta = resolveMatchMeta(seg, state.customMatchTypes);
    if (seg.type === 'match') {
      if (seg.participantIds.length < meta.minParticipants || seg.participantIds.length > meta.maxParticipants) {
        issues.push({
          level: 'error',
          segmentId: seg.id,
          message: `"${seg.title}" requires ${meta.minParticipants === meta.maxParticipants ? meta.minParticipants : `${meta.minParticipants}-${meta.maxParticipants}`} participants.`,
        });
      }
      if (seg.winnerIds.length === 0) {
        issues.push({
          level: 'error',
          segmentId: seg.id,
          message: `"${seg.title}" needs a booked winner.`,
        });
      }
      const seenInMatch = new Set<string>();
      for (const pid of seg.participantIds) {
        if (seenInMatch.has(pid)) {
          const w = state.roster.find((r) => r.id === pid);
          issues.push({
            level: 'error',
            segmentId: seg.id,
            message: `Duplicate participant: ${w?.name ?? 'A wrestler'} cannot be booked multiple times in "${seg.title}".`,
          });
          continue;
        }
        seenInMatch.add(pid);
        const count = (matchUsage.get(pid) ?? 0) + 1;
        matchUsage.set(pid, count);
        if (count === 2) {
          const w = state.roster.find((r) => r.id === pid);
          issues.push({
            level: 'warning',
            segmentId: seg.id,
            message: `${w?.name ?? 'A wrestler'} is booked in multiple matches tonight (fatigue risk).`,
          });
        }
      }
    } else {
      const promoMeta = PROMO_TYPE_META[seg.promoType ?? 'in_ring_confrontation'];
      if (seg.participantIds.length < promoMeta.minSpeakers) {
        issues.push({
          level: 'error',
          segmentId: seg.id,
          message: `"${seg.title}" (${promoMeta.label}) needs at least ${promoMeta.minSpeakers} speaker${promoMeta.minSpeakers > 1 ? 's' : ''}.`,
        });
      }
    }

    for (const pid of seg.participantIds) {
      const w = state.roster.find((r) => r.id === pid);
      if (!w) {
        issues.push({ level: 'error', segmentId: seg.id, message: `"${seg.title}" includes a wrestler no longer on the roster.` });
      } else if (seg.type === 'match' && w.injury) {
        issues.push({
          level: 'error',
          segmentId: seg.id,
          message: `${w.name} is injured (${w.injury.name}) and cannot wrestle.`,
        });
      }
    }

    if (seg.type === 'match') {
      const matchParticipants = seg.participantIds
        .map((id) => state.roster.find((r) => r.id === id))
        .filter((w): w is Wrestler => Boolean(w));
      const genders = new Set(matchParticipants.map((w) => w.gender ?? 'male'));
      if (genders.size > 1) {
        issues.push({
          level: 'error',
          segmentId: seg.id,
          message: `Cross-gender matches are excluded ("${seg.title}" mixes Men's & Women's divisions).`,
        });
      }
    }

    if (seg.type === 'match' && seg.championshipId) {
      const champ = state.championships.find((c) => c.id === seg.championshipId);
      if (champ && champ.division === 'women') {
        const nonWomen = seg.participantIds
          .map((id) => state.roster.find((r) => r.id === id))
          .filter((w): w is Wrestler => Boolean(w))
          .filter((w) => w.gender !== 'female');
        if (nonWomen.length > 0) {
          issues.push({
            level: 'warning',
            segmentId: seg.id,
            message: `${champ.name} is a Women's Division title (${nonWomen.map((w) => w.name).join(', ')} booked).`,
          });
        }
      }
      if (champ && show.tier === 'tv') {
        if (isWorldChampionship(champ)) {
          issues.push({
            level: 'error',
            segmentId: seg.id,
            message: `${champ.name} is a World Championship and can only be defended on PLE / PPV events.`,
          });
        } else if (!seg.isMainEvent) {
          issues.push({
            level: 'warning',
            segmentId: seg.id,
            message: `${champ.name} defense is outside the Main Event — place weekly TV title matches in the Main Event slot.`,
          });
        }
      }
    }

    if (seg.isBlowoff) {
      const story = state.storylines.find((s) => s.id === seg.storylineId) ?? null;
      const check = checkBlowoffEligibility(seg, story, state.roster);
      if (!check.eligible) {
        issues.push({
          level: 'error',
          segmentId: seg.id,
          message: check.reason ?? `"${seg.title}" is not a valid direct feud blowoff.`,
        });
      }
    }
  }

  // Enforce weekly TV limit: at most 1 title defense per regular TV broadcast
  if (show.tier === 'tv') {
    const tvTitleMatches = card.filter((s) => s.type === 'match' && Boolean(s.championshipId));
    if (tvTitleMatches.length > 1) {
      issues.push({
        level: 'error',
        segmentId: tvTitleMatches[1].id,
        message: `Weekly TV is limited to 1 championship match per show (${tvTitleMatches.length} booked). Save multi-title cards for PLEs.`,
      });
    }
  }

  return issues;
}

function isStalePair(state: GameState, idA: string, idB: string): boolean {
  const entry = getPairHistory(state.pairHistory, idA, idB);
  if (!entry || entry.matches === 0) return false;
  return state.week - entry.lastMatchWeek <= 6;
}

export function autoBookShow(state: GameState): BookedSegment[] {
  const show = getCurrentShow(state);
  const healthy = state.roster
    .filter((w) => !w.injury)
    .sort((a, b) => b.popularity - a.popularity);

  if (healthy.length < 4) return state.currentCard;

  const usedInMatch = new Set<string>();
  const card: BookedSegment[] = [];
  const activeStories = state.storylines.filter((s) => s.active);

  // Storylines ready for a big blowoff match (PPV at/past target week, or built >= 3 segments on PPV)
  const blowoffStory =
    show.tier === 'ppv'
      ? activeStories.find((s) => show.week >= s.targetBlowoffWeek || s.segmentsRun >= 3) ?? activeStories[0]
      : undefined;
  const mainStory = blowoffStory ?? activeStories[0];

  // Track active rival pairs that should NOT fight 1v1 directly while still building
  const protectedRivalPairs = new Set<string>();
  for (const s of activeStories) {
    if (s.id === blowoffStory?.id) continue;
    for (let i = 0; i < s.participantIds.length; i++) {
      for (let j = i + 1; j < s.participantIds.length; j++) {
        const a = s.participantIds[i];
        const b = s.participantIds[j];
        protectedRivalPairs.add(a < b ? `${a}::${b}` : `${b}::${a}`);
      }
    }
  }
  const areBuildingRivals = (idA: string, idB: string) =>
    protectedRivalPairs.has(idA < idB ? `${idA}::${idB}` : `${idB}::${idA}`);

  // Strictly exclude cross-gender matches: opponent must share division gender
  const pickFreshOpponent = (lead: Wrestler, pool: Wrestler[], allowSameAlign = false): Wrestler | null => {
    const leadGender = lead.gender ?? 'male';
    const candidates = pool.filter(
      (w) => w.id !== lead.id && !usedInMatch.has(w.id) && (w.gender ?? 'male') === leadGender
    );
    if (candidates.length === 0) return null;

    const scoreCandidate = (cand: Wrestler) => {
      let s = 0;
      if (!areBuildingRivals(lead.id, cand.id)) s += 100;
      if (!isStalePair(state, lead.id, cand.id)) s += 40;
      if (cand.alignment !== lead.alignment) s += 18;
      else if (!allowSameAlign) s -= 10;
      s += Math.max(0, 15 - Math.abs(cand.popularity - lead.popularity) * 0.4);
      return s;
    };
    return [...candidates].sort((a, b) => scoreCandidate(b) - scoreCandidate(a))[0] ?? null;
  };

  // 1. Opening promo advancing the lead story using varied slow-build formats
  const promoRotation: PromoType[] = [
    'in_ring_confrontation',
    'contract_signing',
    'backstage_ambush',
    'sit_down_interview',
    'pipebomb',
  ];
  if (mainStory) {
    const speakers = mainStory.participantIds
      .map((id) => healthy.find((w) => w.id === id))
      .filter((w): w is Wrestler => Boolean(w))
      .slice(0, 2);
    if (speakers.length >= 1) {
      const pType: PromoType =
        show.tier === 'ppv'
          ? 'video_package'
          : speakers.length >= 2
          ? promoRotation[(state.week + mainStory.segmentsRun) % 3]
          : promoRotation[3 + (state.week % 2)];
      const pMeta = PROMO_TYPE_META[pType];
      card.push({
        id: `auto_promo_${state.week}`,
        type: 'promo',
        promoType: pType,
        title: `${pMeta.label}: ${mainStory.title}`,
        participantIds: speakers.map((w) => w.id),
        matchType: 'singles',
        championshipId: null,
        storylineId: mainStory.id,
        winnerIds: [speakers[0].id],
        finish: 'clean_pin',
        roadAgentFocus: 'storytelling',
        plannedMinutes: Math.max(6, Math.min(12, pMeta.sweetSpotMin)),
        isMainEvent: false,
      });
    }
  }

  // 2. Secondary storyline promo on TV (slow build without burning the direct match!)
  const secondaryStory = activeStories.find((s) => s.id !== mainStory?.id);
  if (secondaryStory && show.tier === 'tv') {
    const secSpeakers = secondaryStory.participantIds
      .map((id) => healthy.find((w) => w.id === id))
      .filter((w): w is Wrestler => Boolean(w))
      .slice(0, 2);
    if (secSpeakers.length >= 1) {
      const pType: PromoType =
        secSpeakers.length >= 2 ? 'backstage_ambush' : 'sit_down_interview';
      card.push({
        id: `auto_promo_sec_${state.week}`,
        type: 'promo',
        promoType: pType,
        title: `${PROMO_TYPE_META[pType].label}: ${secondaryStory.title}`,
        participantIds: secSpeakers.map((w) => w.id),
        matchType: 'singles',
        championshipId: null,
        storylineId: secondaryStory.id,
        winnerIds: [secSpeakers[0].id],
        finish: 'clean_pin',
        roadAgentFocus: 'storytelling',
        plannedMinutes: 8,
        isMainEvent: false,
      });
    }
  }

  // 3. Reserve Main Event participants FIRST so midcard never steals them
  let mainEvent: BookedSegment | null = null;
  const worldTitle = state.championships.find((c) => c.division === 'world');
  const secondaryTitle = state.championships.find((c) => c.division === 'secondary');

  if (blowoffStory && blowoffStory.participantIds.length >= 2) {
    // PPV blowoff — direct payoff clash (same division enforced)
    const pair = blowoffStory.participantIds
      .map((id) => healthy.find((w) => w.id === id))
      .filter((w): w is Wrestler => Boolean(w))
      .slice(0, 2);
    if (pair.length === 2 && (pair[0].gender ?? 'male') === (pair[1].gender ?? 'male')) {
      pair.forEach((w) => usedInMatch.add(w.id));
      const titleMatch =
        show.tier === 'ppv' && worldTitle && pair.some((w) => worldTitle.holderIds.includes(w.id));
      const stipPool: MatchType[] = ['steel_cage', 'last_man_standing', 'ladder', 'two_out_of_three'];
      const blowoffQualified = blowoffStory.heat >= 75 && blowoffStory.segmentsRun >= 2;
      mainEvent = {
        id: `auto_main_${state.week}`,
        type: 'match',
        title: `${blowoffQualified ? 'Blowoff Main Event' : 'Main Event'}: ${pair[0].name} vs. ${pair[1].name}`,
        participantIds: [pair[0].id, pair[1].id],
        matchType: stipPool[state.week % stipPool.length],
        championshipId: titleMatch && worldTitle ? worldTitle.id : null,
        storylineId: blowoffStory.id,
        winnerIds: [pair[0].id],
        finish: 'clean_pin',
        roadAgentFocus: 'workrate',
        plannedMinutes: 26,
        isMainEvent: true,
        isBlowoff: blowoffQualified,
      };
    }
  } else if (mainStory && mainStory.participantIds.length >= 2) {
    // Slow-build Main Event: tag preview or tune-up advancing mainStory without 1v1 burn
    const rivalA = healthy.find((w) => w.id === mainStory.participantIds[0]);
    const rivalB = healthy.find((w) => w.id === mainStory.participantIds[1]);
    if (
      rivalA &&
      rivalB &&
      (rivalA.gender ?? 'male') === (rivalB.gender ?? 'male') &&
      mainStory.segmentsRun >= 1 &&
      healthy.length >= 8 &&
      state.week % 2 === 0
    ) {
      const divGender = rivalA.gender ?? 'male';
      const allyA = healthy.find(
        (w) =>
          w.id !== rivalA.id &&
          w.id !== rivalB.id &&
          (w.gender ?? 'male') === divGender &&
          w.alignment === rivalA.alignment
      );
      const allyB = healthy.find(
        (w) =>
          w.id !== rivalA.id &&
          w.id !== rivalB.id &&
          w.id !== allyA?.id &&
          (w.gender ?? 'male') === divGender &&
          w.alignment === rivalB.alignment
      );
      if (allyA && allyB) {
        [rivalA, allyA, rivalB, allyB].forEach((w) => usedInMatch.add(w.id));
        mainEvent = {
          id: `auto_main_${state.week}`,
          type: 'match',
          title: `Main Event Preview Tag: ${rivalA.name} & ${allyA.name} vs. ${rivalB.name} & ${allyB.name}`,
          participantIds: [rivalA.id, allyA.id, rivalB.id, allyB.id],
          matchType: 'tag',
          championshipId: null,
          storylineId: mainStory.id,
          winnerIds: [rivalA.id, allyA.id],
          finish: 'roll_up',
          roadAgentFocus: 'storytelling',
          plannedMinutes: 20,
          isMainEvent: true,
        };
      }
    }
    if (!mainEvent && rivalA) {
      usedInMatch.add(rivalA.id);
      const tuneUpOpp = pickFreshOpponent(rivalA, healthy);
      if (tuneUpOpp) {
        usedInMatch.add(tuneUpOpp.id);
        mainEvent = {
          id: `auto_main_${state.week}`,
          type: 'match',
          title: `Main Event: ${rivalA.name} vs. ${tuneUpOpp.name}`,
          participantIds: [rivalA.id, tuneUpOpp.id],
          matchType: 'singles',
          championshipId: null,
          storylineId: mainStory.id,
          winnerIds: [rivalA.id],
          finish: 'clean_pin',
          roadAgentFocus: 'workrate',
          plannedMinutes: show.tier === 'ppv' ? 24 : 20,
          isMainEvent: true,
        };
      }
    }
  }

  // Fallback main event if no storyline or needed extra safeguard
  if (!mainEvent) {
    const lead = healthy.find((w) => !usedInMatch.has(w.id)) ?? healthy[0];
    usedInMatch.add(lead.id);
    const opp = pickFreshOpponent(lead, healthy);
    if (opp) {
      usedInMatch.add(opp.id);
      const tvMidTitle =
        show.tier === 'tv' &&
        secondaryTitle &&
        (secondaryTitle.holderIds.includes(lead.id) || secondaryTitle.holderIds.includes(opp.id))
          ? secondaryTitle.id
          : null;
      const ppvWorldTitle =
        show.tier === 'ppv' &&
        worldTitle &&
        (worldTitle.holderIds.includes(lead.id) || worldTitle.holderIds.includes(opp.id))
          ? worldTitle.id
          : null;
      mainEvent = {
        id: `auto_main_${state.week}`,
        type: 'match',
        title: `Main Event: ${lead.name} vs. ${opp.name}`,
        participantIds: [lead.id, opp.id],
        matchType: show.tier === 'ppv' ? 'steel_cage' : 'singles',
        championshipId: ppvWorldTitle ?? tvMidTitle,
        storylineId: null,
        winnerIds: [lead.id],
        finish: 'clean_pin',
        roadAgentFocus: 'workrate',
        plannedMinutes: show.tier === 'ppv' ? 24 : 20,
        isMainEvent: true,
      };
    }
  }

  // On weekly TV, if Main Event involves the secondary champion (1v1), feature that 1 title defense cleanly
  if (
    show.tier === 'tv' &&
    mainEvent &&
    !mainEvent.championshipId &&
    mainEvent.participantIds.length === 2 &&
    secondaryTitle &&
    mainEvent.participantIds.some((id) => secondaryTitle.holderIds.includes(id))
  ) {
    mainEvent.championshipId = secondaryTitle.id;
  }

  // 4. Storyline-focused undercard matches (advances active feuds via tune-ups + guarantees a Women's bout)
  const targetMatches = show.tier === 'ppv' ? 4 : 3;
  const remainingStories = activeStories.filter((s) => s.id !== mainStory?.id);
  const womensStory = remainingStories.find((s) =>
    s.participantIds.some((id) => healthy.find((w) => w.id === id)?.gender === 'female')
  );

  // Slot A: Advance a Women's Division match (tied to active women's storyline when available)
  let bookedMatches = 0;
  const womenTitle = state.championships.find((c) => c.division === 'women');
  const womenLead =
    (womensStory
      ? healthy.find((w) => womensStory.participantIds.includes(w.id) && w.gender === 'female' && !usedInMatch.has(w.id))
      : undefined) ?? healthy.find((w) => w.gender === 'female' && !usedInMatch.has(w.id));
  if (womenLead) {
    const womenOpp = pickFreshOpponent(womenLead, healthy);
    if (womenOpp) {
      usedInMatch.add(womenLead.id);
      usedInMatch.add(womenOpp.id);
      const womenBelt =
        womenTitle &&
        (womenTitle.holderIds.includes(womenLead.id) || womenTitle.holderIds.includes(womenOpp.id)) &&
        show.tier === 'ppv'
          ? womenTitle.id
          : null;
      card.push({
        id: `auto_m_${state.week}_w`,
        type: 'match',
        title: `${womenLead.name} vs. ${womenOpp.name}`,
        participantIds: [womenLead.id, womenOpp.id],
        matchType: 'singles',
        championshipId: womenBelt,
        storylineId: womensStory && womensStory.participantIds.includes(womenLead.id) ? womensStory.id : null,
        winnerIds: [womenLead.id],
        finish: 'clean_pin',
        roadAgentFocus: 'workrate',
        plannedMinutes: show.tier === 'ppv' ? 15 : 13,
        isMainEvent: false,
      });
      bookedMatches += 1;
    }
  }

  // Slot B+: Advance other active storylines through tune-up bouts (avoiding direct 1v1 rival burn)
  for (const st of remainingStories) {
    if (bookedMatches >= targetMatches) break;
    if (st.id === womensStory?.id) continue;
    const stLead = healthy.find((w) => st.participantIds.includes(w.id) && !usedInMatch.has(w.id));
    if (!stLead) continue;
    const stOpp = pickFreshOpponent(stLead, healthy);
    if (!stOpp) continue;
    usedInMatch.add(stLead.id);
    usedInMatch.add(stOpp.id);
    card.push({
      id: `auto_m_${state.week}_st_${bookedMatches}`,
      type: 'match',
      title: `${stLead.name} vs. ${stOpp.name}`,
      participantIds: [stLead.id, stOpp.id],
      matchType: show.tier === 'ppv' && bookedMatches === 1 ? 'no_dq' : 'singles',
      championshipId: null,
      storylineId: st.id,
      winnerIds: [stLead.id],
      finish: bookedMatches === 1 ? 'interference' : 'clean_pin',
      roadAgentFocus: 'storytelling',
      plannedMinutes: show.tier === 'ppv' ? 16 : 14,
      isMainEvent: false,
    });
    bookedMatches += 1;
  }

  for (let i = bookedMatches; i < targetMatches; i++) {
    const lead = healthy.find((w) => !usedInMatch.has(w.id));
    if (!lead) break;
    usedInMatch.add(lead.id);
    const opp = pickFreshOpponent(lead, healthy);
    if (!opp) break;
    usedInMatch.add(opp.id);

    card.push({
      id: `auto_m_${state.week}_${i}`,
      type: 'match',
      title: `${lead.name} vs. ${opp.name}`,
      participantIds: [lead.id, opp.id],
      matchType:
        i === 1 && show.tier === 'ppv'
          ? 'tlc'
          : i === 2 && show.tier === 'ppv'
          ? 'submission_match'
          : 'singles',
      championshipId: null,
      storylineId: null,
      winnerIds: [lead.id],
      finish: i === 0 ? 'clean_pin' : i === 1 ? 'submission' : 'roll_up',
      roadAgentFocus: i === 0 ? 'crowd_pleaser' : 'workrate',
      plannedMinutes: show.tier === 'ppv' ? 16 : 14,
      isMainEvent: false,
    });
  }

  if (mainEvent) card.push(mainEvent);
  return card;
}

export function randomizeSegment(
  state: GameState,
  segmentId: string,
  rng: () => number = Math.random,
  mode: 'full' | 'keep_core' = 'full'
): BookedSegment[] {
  const targetIdx = state.currentCard.findIndex((s) => s.id === segmentId);
  if (targetIdx === -1) return state.currentCard;
  const target = state.currentCard[targetIdx];
  const healthy = state.roster.filter((w) => !w.injury);
  if (healthy.length < 1) return state.currentCard;

  // Prefer wrestlers not booked in other matches tonight
  const busyOther = new Set(
    state.currentCard
      .filter((s) => s.id !== segmentId && s.type === 'match')
      .flatMap((s) => s.participantIds)
  );
  const preferredPool = healthy.filter((w) => !busyOther.has(w.id));
  const pool = preferredPool.length >= 2 ? preferredPool : healthy;

  const shuffle = <T,>(arr: T[]): T[] => {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  };

  let replacement: BookedSegment;

  if (mode === 'keep_core') {
    const currentParticipants = target.participantIds
      .map((id) => state.roster.find((w) => w.id === id))
      .filter((w): w is Wrestler => Boolean(w));
    const count = currentParticipants.length;

    if (target.type === 'promo') {
      const promoKeys = Object.keys(PROMO_TYPE_META) as PromoType[];
      const eligiblePromos = promoKeys.filter(
        (k) => k !== target.promoType && PROMO_TYPE_META[k].minSpeakers <= Math.max(1, count)
      );
      const nextPromo =
        eligiblePromos[Math.floor(rng() * eligiblePromos.length)] ?? 'in_ring_confrontation';
      const meta = PROMO_TYPE_META[nextPromo];
      const winner =
        currentParticipants.length > 0
          ? currentParticipants[Math.floor(rng() * currentParticipants.length)].id
          : target.winnerIds[0] ?? '';
      const shortNames = currentParticipants.map((w) => w.name.split(' ')[1] ?? w.name).join(' & ');
      replacement = {
        ...target,
        promoType: nextPromo,
        title: `${meta.label}: ${shortNames || target.title}`,
        winnerIds: winner ? [winner] : [],
        plannedMinutes: Math.max(5, Math.min(16, meta.sweetSpotMin + Math.round((rng() - 0.5) * 4))),
      };
    } else {
      // Keep exact same wrestlers & storyline, re-roll stipulation/custom match, finish, winner, focus & runtime
      const customList = state.customMatchTypes ?? [];
      const builtIns: { matchType: MatchType; customId: string | null; label: string; sweet: number; min: number; max: number }[] = (
        Object.keys(MATCH_TYPE_META) as MatchType[]
      )
        .map((mt) => ({
          matchType: mt,
          customId: null,
          label: MATCH_TYPE_META[mt].label,
          sweet: MATCH_TYPE_META[mt].sweetSpotMin,
          min: MATCH_TYPE_META[mt].minParticipants,
          max: MATCH_TYPE_META[mt].maxParticipants,
        }))
        .filter((o) => count >= o.min && count <= o.max);
      const customs = customList
        .filter((c) => count >= c.minParticipants && count <= c.maxParticipants)
        .map((c) => ({
          matchType: 'singles' as MatchType,
          customId: c.id,
          label: c.label,
          sweet: c.sweetSpotMin,
          min: c.minParticipants,
          max: c.maxParticipants,
        }));
      const allOpts = [...builtIns, ...customs];
      const nonSame = allOpts.filter(
        (o) => o.matchType !== target.matchType || o.customId !== (target.customMatchTypeId ?? null)
      );
      const poolOpts = nonSame.length > 0 ? nonSame : allOpts;
      const pickedOpt = poolOpts[Math.floor(rng() * poolOpts.length)] ?? {
        matchType: target.matchType,
        customId: null,
        label: 'Singles Match',
        sweet: 14,
      };
      const finishes: FinishType[] = ['clean_pin', 'submission', 'roll_up', 'interference', 'dq', 'countout'];
      const focuses: RoadAgentFocus[] = ['balanced', 'workrate', 'storytelling', 'crowd_pleaser', 'protect_loser'];
      const finish = finishes[Math.floor(rng() * finishes.length)];
      const focus = focuses[Math.floor(rng() * focuses.length)];
      const winnerIds =
        pickedOpt.matchType === 'tag' && count === 4
          ? rng() < 0.5
            ? [target.participantIds[0], target.participantIds[1]]
            : [target.participantIds[2], target.participantIds[3]]
          : count > 0
          ? [target.participantIds[Math.floor(rng() * count)]]
          : [];
      replacement = {
        ...target,
        matchType: pickedOpt.matchType,
        customMatchTypeId: pickedOpt.customId,
        finish,
        roadAgentFocus: focus,
        winnerIds,
        plannedMinutes: Math.max(8, Math.min(30, pickedOpt.sweet + Math.round((rng() - 0.5) * 4))),
      };
    }

    return state.currentCard.map((s) => (s.id === segmentId ? replacement : s));
  }

  if (healthy.length < 2) return state.currentCard;

  if (target.type === 'promo') {
    const promoKeys = Object.keys(PROMO_TYPE_META) as PromoType[];
    const otherPromos = promoKeys.filter((k) => k !== target.promoType);
    const nextPromo = otherPromos[Math.floor(rng() * otherPromos.length)] ?? 'in_ring_confrontation';
    const meta = PROMO_TYPE_META[nextPromo];
    const speakersCount = Math.min(healthy.length, Math.max(meta.minSpeakers, rng() < 0.55 ? 2 : 1));
    const picked = shuffle(healthy).slice(0, speakersCount);
    const linkedStory = state.storylines.find(
      (s) => s.active && picked.some((w) => s.participantIds.includes(w.id))
    );
    replacement = {
      ...target,
      promoType: nextPromo,
      title: `${meta.label}: ${picked.map((w) => w.name.split(' ')[1] ?? w.name).join(' & ')}`,
      participantIds: picked.map((w) => w.id),
      winnerIds: [picked[0].id],
      storylineId: linkedStory?.id ?? null,
      plannedMinutes: Math.max(5, Math.min(14, meta.sweetSpotMin + Math.round((rng() - 0.5) * 4))),
    };
  } else {
    // Build a pool of built-in + custom match templates that fit roster size
    const customList = state.customMatchTypes ?? [];
    const options: { matchType: MatchType; customId: string | null; count: number; label: string; sweet: number }[] = [
      { matchType: 'singles', customId: null, count: 2, label: 'Singles Match', sweet: 14 },
      { matchType: 'singles', customId: null, count: 2, label: 'Singles Match', sweet: 15 },
      { matchType: 'no_dq', customId: null, count: 2, label: 'No DQ', sweet: 16 },
      { matchType: 'submission_match', customId: null, count: 2, label: 'Submission', sweet: 16 },
      { matchType: 'last_man_standing', customId: null, count: 2, label: 'Last Man Standing', sweet: 18 },
      { matchType: 'steel_cage', customId: null, count: 2, label: 'Steel Cage', sweet: 18 },
      { matchType: 'ladder', customId: null, count: 2, label: 'Ladder Match', sweet: 18 },
      ...customList
        .filter((c) => c.minParticipants <= pool.length)
        .map((c) => ({
          matchType: 'singles' as MatchType,
          customId: c.id,
          count: Math.min(pool.length, Math.max(2, c.minParticipants)),
          label: c.label,
          sweet: c.sweetSpotMin,
        })),
    ];
    if (pool.length >= 3) {
      options.push({ matchType: 'triple_threat', customId: null, count: 3, label: 'Triple Threat', sweet: 15 });
    }
    if (pool.length >= 4) {
      options.push({ matchType: 'tag', customId: null, count: 4, label: 'Tag Team', sweet: 14 });
      options.push({ matchType: 'fatal_four_way', customId: null, count: 4, label: 'Fatal Four-Way', sweet: 16 });
    }

    const pickedOpt = options[Math.floor(rng() * options.length)];
    const shuffled = shuffle(pool);
    const lead = shuffled[0];
    const leadGender = lead.gender ?? 'male';
    const sameGenderPool = pool.filter((w) => w.id !== lead.id && (w.gender ?? 'male') === leadGender);
    const fallbackGenderPool =
      sameGenderPool.length >= pickedOpt.count - 1
        ? sameGenderPool
        : healthy.filter((w) => w.id !== lead.id && (w.gender ?? 'male') === leadGender);
    const participants: Wrestler[] = [lead];

    // Enforce strict same-division pairing, avoid stale rematches & prefer opposite alignment
    const remaining = [...fallbackGenderPool].sort((a, b) => {
      const staleA = isStalePair(state, lead.id, a.id) ? 1 : 0;
      const staleB = isStalePair(state, lead.id, b.id) ? 1 : 0;
      if (staleA !== staleB) return staleA - staleB;
      const oppA = a.alignment !== lead.alignment ? 0 : 1;
      const oppB = b.alignment !== lead.alignment ? 0 : 1;
      return oppA - oppB;
    });
    for (const r of remaining) {
      if (participants.length >= pickedOpt.count) break;
      participants.push(r);
    }

    const finishes: FinishType[] = ['clean_pin', 'submission', 'roll_up', 'interference'];
    const focuses: RoadAgentFocus[] = ['balanced', 'workrate', 'crowd_pleaser', 'storytelling'];
    const finish = finishes[Math.floor(rng() * finishes.length)];
    const focus = focuses[Math.floor(rng() * focuses.length)];
    const winnerIds =
      pickedOpt.matchType === 'tag' && participants.length === 4
        ? [participants[0].id, participants[1].id]
        : [participants[Math.floor(rng() * participants.length)].id];

    const titlePrefix = target.isMainEvent ? 'Main Event: ' : '';
    const matchTitle =
      pickedOpt.matchType === 'tag' && participants.length === 4
        ? `${titlePrefix}${participants[0].name} & ${participants[1].name} vs. ${participants[2].name} & ${participants[3].name}`
        : `${titlePrefix}${participants.map((p) => p.name).join(' vs. ')}`;

    const show = getCurrentShow(state);
    const otherTvTitleExists =
      show.tier === 'tv' &&
      state.currentCard.some((s) => s.id !== segmentId && s.type === 'match' && Boolean(s.championshipId));

    const matchedTitle = state.championships.find(
      (c) =>
        c.division !== 'tag' &&
        participants.length === 2 &&
        participants.some((p) => c.holderIds.includes(p.id)) &&
        (show.tier === 'ppv' || (!isWorldChampionship(c) && !otherTvTitleExists && target.isMainEvent)) &&
        rng() < 0.28
    );

    replacement = {
      ...target,
      title: matchTitle,
      participantIds: participants.map((p) => p.id),
      matchType: pickedOpt.matchType,
      customMatchTypeId: pickedOpt.customId,
      championshipId: matchedTitle?.id ?? null,
      storylineId: null,
      isBlowoff: false,
      winnerIds,
      finish,
      roadAgentFocus: focus,
      plannedMinutes: Math.max(8, Math.min(28, pickedOpt.sweet + Math.round((rng() - 0.5) * 4))),
    };
  }

  return state.currentCard.map((s) => (s.id === segmentId ? replacement : s));
}

export function previewSegmentResult(
  segment: BookedSegment,
  state: GameState,
  tacticalCalls: TacticalCallId[] = []
): {
  score: number;
  stars: number;
  crowdHeat: number;
  notes: string[];
  ratingBreakdown: RatingFactor[];
  isStale?: boolean;
  isBlowoff?: boolean;
} {
  const show = getCurrentShow(state);
  const participants = segment.participantIds
    .map((id) => state.roster.find((w) => w.id === id))
    .filter((w): w is Wrestler => Boolean(w));
  const storyline = state.storylines.find((s) => s.id === segment.storylineId) ?? null;
  const championship = state.championships.find((c) => c.id === segment.championshipId) ?? null;

  if (segment.type === 'promo') {
    return calculatePromoScore(
      segment,
      participants,
      storyline,
      tacticalCalls,
      show.tier === 'ppv',
      state.factions
    );
  }
  return calculateMatchScore(
    segment,
    participants,
    storyline,
    championship,
    state.chemistry,
    tacticalCalls,
    show.tier === 'ppv',
    {
      pairHistory: state.pairHistory,
      currentWeek: state.week,
      customMatchTypes: state.customMatchTypes,
      factions: state.factions,
      contenderShots: state.contenderShots,
      pleHypeBonus: state.pleHypeBonus,
    }
  );
}

export function applyShowResults(
  state: GameState,
  segmentResults: SegmentResult[],
  rng: () => number = Math.random
): { nextState: GameState; showResult: ShowResult } {
  const show = getCurrentShow(state);
  const metrics = calculateShowMetrics(show, segmentResults, state);

  // Clone mutable structures cleanly
  let roster: Wrestler[] = state.roster.map((w) => ({
    ...w,
    contract: { ...w.contract },
    attributes: { ...w.attributes },
    injury: w.injury ? { ...w.injury } : null,
    recentRatings: [...w.recentRatings],
    matchLog: [...(w.matchLog ?? [])],
    bestMatchRating: w.bestMatchRating ?? (w.recentRatings.length > 0 ? Math.max(...w.recentRatings) : 0),
    consecutiveMatchWeeks: w.consecutiveMatchWeeks ?? 0,
  }));

  let championships: Championship[] = state.championships.map((c) => ({
    ...c,
    holderIds: [...c.holderIds],
    history: c.history.map((h) => ({ ...h, holderIds: [...h.holderIds] })),
  }));

  let storylines: Storyline[] = state.storylines.map((s) => ({
    ...s,
    participantIds: [...s.participantIds],
    dominance: { ...(s.dominance ?? {}) },
  }));

  let pairHistory = { ...(state.pairHistory ?? createInitialPairHistory(state.promotionId)) };
  let factions = (state.factions ?? createInitialFactions(state.promotionId)).map((f) => ({
    ...f,
    memberIds: [...f.memberIds],
  }));
  let briefcases = (state.briefcases ?? createInitialBriefcases(state.promotionId)).map((b) => ({ ...b }));
  let contenderShots: ContenderShot[] = (state.contenderShots ?? []).map((s) => ({ ...s }));
  const appearedIds = new Set<string>();
  const wrestledMatchIds = new Set<string>();
  const touchedStoryIds = new Set<string>();
  const blownOffStoryIds = new Set<string>();
  const newsBullets: string[] = [];
  const finalSegments: SegmentResult[] = [];
  const newInbox: InboxMessage[] = [];

  for (const res of segmentResults) {
    const segCopy: SegmentResult = {
      ...res,
      injuries: [...res.injuries],
      notes: [...res.notes],
    };

    const participants = res.participantIds
      .map((id) => roster.find((w) => w.id === id))
      .filter((w): w is Wrestler => Boolean(w));

    for (const w of participants) {
      appearedIds.add(w.id);
      w.lastAppearanceWeek = state.week;
      w.recentRatings = [...w.recentRatings.slice(-4), res.rating];

      // Popularity / momentum growth from strong ratings
      if (res.rating >= 3.75) {
        w.popularity = clamp(w.popularity + (res.rating >= 4.25 ? 2 : 1), 1, 100);
        w.morale = clamp(w.morale + 2, 1, 100);
      } else if (res.rating < 2.25) {
        w.popularity = clamp(w.popularity - 1, 1, 100);
        w.morale = clamp(w.morale - 2, 1, 100);
      }

      if (res.type === 'match') {
        wrestledMatchIds.add(w.id);
        const isWinner = res.winnerIds.includes(w.id);
        const matchMeta = resolveMatchMeta(res, state.customMatchTypes);
        const callFatigue = res.tacticalCallsUsed.includes('call_high_spot') ? 4 : 0;
        const fatigueLoss = Math.round(
          (res.actualMinutes * 0.42 + (res.tacticalCallsUsed.includes('go_home_early') ? -4 : 0) + callFatigue) *
            (1.18 - w.attributes.stamina / 250)
        );
        w.condition = clamp(w.condition - Math.max(3, fatigueLoss), 22, 100);

        // Record detailed career match log & career peak star rating
        const oppNames = participants
          .filter((p) => p.id !== w.id)
          .map((p) => p.name)
          .join(', ');
        const titleName = res.championshipId
          ? championships.find((c) => c.id === res.championshipId)?.name
          : undefined;
        const logEntry: WrestlerMatchLogEntry = {
          week: state.week,
          showName: show.name,
          tier: show.tier,
          opponentNames: oppNames || 'Opponent',
          matchType: res.matchType,
          rating: res.rating,
          outcome: isWinner ? 'win' : 'loss',
          ...(titleName ? { titleName } : {}),
          ...(res.isMainEvent ? { isMainEvent: true } : {}),
          ...(res.isBlowoff ? { isBlowoff: true } : {}),
        };
        w.matchLog = [logEntry, ...(w.matchLog ?? [])].slice(0, 20);
        w.bestMatchRating = Math.max(w.bestMatchRating ?? 0, res.rating);

        if (isWinner) {
          w.wins += 1;
          w.winStreak += 1;
          w.momentum = clamp(w.momentum + (show.tier === 'ppv' ? 8 : 5) + (res.isBlowoff ? 4 : 0), 1, 100);
          w.morale = clamp(w.morale + 3, 1, 100);
        } else {
          w.losses += 1;
          w.winStreak = 0;
          const protectedLoss = res.finish === 'dq' || res.finish === 'interference' || res.finish === 'countout';
          w.momentum = clamp(w.momentum - (protectedLoss ? 2 : 5), 1, 100);
          w.morale = clamp(w.morale - (protectedLoss ? 1 : 3), 1, 100);
        }

        // Injury roll modulated by safety, condition, stipulation
        const baseRisk = 0.012 * matchMeta.injuryMult;
        const safetyMod = (100 - w.attributes.safety) / 600;
        const fatigueMod = w.condition < 65 ? 0.055 : w.condition < 80 ? 0.02 : 0;
        const callMod = res.tacticalCallsUsed.includes('call_high_spot') ? 0.028 : 0;
        const risk = clamp(baseRisk + safetyMod + fatigueMod + callMod, 0.005, 0.22);

        if (!w.injury && rng() < risk) {
          const picked = INJURY_POOL[Math.floor(rng() * INJURY_POOL.length)];
          w.injury = {
            name: picked.name,
            weeksRemaining: picked.weeks,
            severity: picked.severity,
          };
          segCopy.injuries.push({
            wrestlerId: w.id,
            wrestlerName: w.name,
            injuryName: picked.name,
            weeks: picked.weeks,
          });
          newsBullets.push(`${w.name} suffered a ${picked.name} (${picked.weeks}w out).`);
          newInbox.push({
            id: `inj_${state.week}_${w.id}`,
            week: state.week + 1,
            sender: 'Medical Staff',
            role: 'Head of Sports Medicine',
            subject: `Injury Report: ${w.name}`,
            body: `${w.name} sustained a ${picked.name} during "${res.title}" and is expected to miss ${picked.weeks} weeks of in-ring action.`,
            category: 'medical',
            read: false,
            resolved: true,
            relatedWrestlerId: w.id,
          });
        }
      } else {
        // Promo slightly lifts momentum; video packages avoid any fatigue risk
        const promoMeta = PROMO_TYPE_META[res.promoType ?? 'in_ring_confrontation'];
        const isLead = res.winnerIds.includes(w.id);
        w.momentum = clamp(w.momentum + (isLead ? 4 : 2), 1, 100);
        if (promoMeta.brawlRisk > 0 && rng() < promoMeta.brawlRisk * 0.45) {
          w.condition = clamp(w.condition - 3, 25, 100);
        }
      }
    }

    // Championship defense / title change
    if (res.type === 'match' && res.championshipId) {
      const champ = championships.find((c) => c.id === res.championshipId);
      if (champ) {
        const cleanChange = res.finish !== 'dq' && res.finish !== 'countout';
        const holdersRetained = res.winnerIds.every((id) => champ.holderIds.includes(id));

        if (!holdersRetained && cleanChange && res.winnerIds.length > 0) {
          segCopy.titleChanged = true;
          champ.holderIds = [...res.winnerIds];
          champ.wonWeek = state.week;
          champ.defenses = 0;
          const winnerNames = res.winnerIds
            .map((id) => roster.find((w) => w.id === id)?.name ?? 'Unknown')
            .join(' & ');
          champ.history.push({
            holderIds: [...res.winnerIds],
            holderNames: winnerNames,
            wonWeek: state.week,
            defenses: 0,
          });
          champ.prestige = clamp(champ.prestige + (res.rating >= 4 ? 3 : 1), 1, 100);
          newsBullets.push(
            res.isCashIn
              ? `CASH-IN TITLE CHANGE! ${winnerNames} captured the ${champ.name}!`
              : `New ${champ.name}: ${winnerNames}!`
          );
        } else {
          champ.defenses += 1;
          const latest = champ.history[champ.history.length - 1];
          if (latest) latest.defenses = champ.defenses;
          if (res.rating >= 4.0) champ.prestige = clamp(champ.prestige + 1, 1, 100);
        }
      }
    }

    // Money in the Bank Cash-In consumption or Vacant Briefcase Ladder capture
    if (res.type === 'match' && res.isCashIn) {
      const cashedCase = briefcases.find(
        (b) => b.holderId && res.participantIds.includes(b.holderId)
      );
      if (cashedCase) {
        cashedCase.holderId = null;
      }
    } else if (
      res.type === 'match' &&
      res.matchType === 'ladder' &&
      !res.championshipId &&
      res.winnerIds.length > 0
    ) {
      const winner = roster.find((w) => w.id === res.winnerIds[0]);
      if (winner) {
        const div = winner.gender === 'female' ? 'women' : 'men';
        const vacantCase = briefcases.find((b) => b.division === div && !b.holderId);
        if (vacantCase) {
          vacantCase.holderId = winner.id;
          vacantCase.wonWeek = state.week;
          vacantCase.expiresWeek = state.week + 40;
          newsBullets.push(`${winner.name} climbed the ladder and claimed the ${vacantCase.label}!`);
        }
      }
    }

    // Consume #1 Contender Shot when cashed in during a title match
    if (res.type === 'match' && res.championshipId) {
      const consumed = contenderShots.filter(
        (shot) =>
          shot.championshipId === res.championshipId &&
          res.participantIds.includes(shot.wrestlerId)
      );
      if (consumed.length > 0) {
        const consumedIds = new Set(consumed.map((c) => c.id));
        contenderShots = contenderShots.filter((s) => !consumedIds.has(s.id));
        const challengerName =
          roster.find((w) => w.id === consumed[0].wrestlerId)?.name ?? 'Contender';
        const beltName =
          championships.find((c) => c.id === res.championshipId)?.name ?? 'Championship';
        newsBullets.push(`${challengerName} cashed in their #1 Contender Shot for the ${beltName}.`);
      }
    }

    // Grant #1 Contender Shot for designated #1 Contender bouts or non-title Battle Royals
    if (
      res.type === 'match' &&
      !res.championshipId &&
      res.winnerIds.length > 0 &&
      (res.isContenderMatch || res.matchType === 'battle_royal')
    ) {
      const winner = roster.find((w) => w.id === res.winnerIds[0]);
      if (winner) {
        const targetBelt =
          championships.find((c) => c.id === res.contenderChampionshipId) ??
          championships.find((c) =>
            winner.gender === 'female' ? c.division === 'women' : c.division === 'world'
          ) ??
          championships[0];
        if (targetBelt && !targetBelt.holderIds.includes(winner.id)) {
          // Replace any older shot for the same wrestler + title
          contenderShots = contenderShots.filter(
            (s) => !(s.wrestlerId === winner.id && s.championshipId === targetBelt.id)
          );
          const sourceLabel =
            res.matchType === 'battle_royal'
              ? `${show.name} Battle Royal Winner`
              : `${show.name} #1 Contender`;
          contenderShots.push({
            id: `shot_${state.week}_${winner.id}_${targetBelt.id}`,
            wrestlerId: winner.id,
            championshipId: targetBelt.id,
            earnedWeek: state.week,
            sourceLabel,
            expiresWeek: state.week + 16,
          });
          newsBullets.push(
            `${winner.name} earned a #1 Contender Title Shot for the ${targetBelt.name}!`
          );
        }
      }
    }

    // Storyline heat, dominance tally & direct-faceoff blowoff progression
    if (res.storylineId) {
      const story = storylines.find((s) => s.id === res.storylineId && s.active);
      if (story) {
        touchedStoryIds.add(story.id);
        story.segmentsRun += 1;
        const promoBonus =
          res.type === 'promo'
            ? PROMO_TYPE_META[res.promoType ?? 'in_ring_confrontation'].storylineHeatBonus
            : 2.5;
        const archBonus = story.archetype
          ? STORYLINE_TEMPLATES.find((t) => t.id === story.archetype)?.heatBonusPerSegment ?? 2
          : 2;
        const rawDelta = Math.round((res.rating - 2.95) * 3.8 + promoBonus * 0.48 + archBonus * 0.35);
        story.heat = clamp(story.heat + clamp(rawDelta, -5, 10), 10, 100);
        if (story.heat >= 82) story.intensity = 3;
        else if (story.heat >= 60) story.intensity = 2;

        // Track rivalry dominance score across linked matches & promos
        const dom = { ...(story.dominance ?? {}) };
        for (const wid of res.winnerIds) {
          if (story.participantIds.includes(wid)) {
            dom[wid] = (dom[wid] ?? 0) + (res.type === 'match' ? 2 : 1);
          }
        }
        story.dominance = dom;

        // Direct blowoff payoff (does NOT force auto-archive — player can archive or keep running!)
        const isValidatedBlowoff =
          res.type === 'match' &&
          hasDirectFeudFaceoff(res.participantIds, story) &&
          (Boolean(res.isBlowoff) || (show.tier === 'ppv' && story.heat >= 75 && story.segmentsRun >= 3));
        if (isValidatedBlowoff) {
          blownOffStoryIds.add(story.id);
          story.blowoffCompletedWeek = state.week;
          story.staleness = 0;
          story.weeksAtPeak = 0;
          const winnerName =
            roster.find((w) => w.id === res.winnerIds[0])?.name ?? 'The victor';
          newsBullets.push(
            `FEUD BLOWOFF: ${winnerName} triumphed in "${story.title}" (${res.rating.toFixed(2)}★). Archive or extend the saga from Storylines.`
          );
        }
      }
    }

    // Planned face/heel turns triggered by this segment
    if (res.turnWrestlerIds && res.turnWrestlerIds.length > 0) {
      for (const tid of res.turnWrestlerIds) {
        const w = roster.find((r) => r.id === tid);
        if (w) {
          const nextAlign: Alignment = w.alignment === 'face' ? 'heel' : 'face';
          w.alignment = nextAlign;
          w.crowdReaction = nextAlign === 'face' ? 72 : -76;
          w.momentum = clamp(w.momentum + 10, 1, 100);
          w.lastTurnWeek = state.week;
          newsBullets.push(`SHOCK TURN: ${w.name} turned ${nextAlign.toUpperCase()} during "${res.title}"!`);
        }
      }
    }

    pairHistory = recordSegmentHistory(pairHistory, segCopy, roster, state.week);
    factions = updateFactionRecords(factions, segCopy);
    finalSegments.push(segCopy);
  }

  // Storyline neglect decay, 100-heat peak longevity tracking & staleness backlash
  for (const s of storylines) {
    if (!s.active) continue;
    if (!touchedStoryIds.has(s.id)) {
      s.heat = clamp(s.heat - 3, 12, 100);
    }
    if (blownOffStoryIds.has(s.id)) continue;

    if (s.heat >= 95) {
      s.weeksAtPeak = (s.weeksAtPeak ?? 0) + 1;
    } else if (s.heat < 80) {
      s.weeksAtPeak = 0;
    }

    let staleGain = 0;
    if ((s.weeksAtPeak ?? 0) >= 3) staleGain += 22;
    if (state.week > s.targetBlowoffWeek + 1) staleGain += 18;
    if (s.segmentsRun >= 9) staleGain += 15;
    if (s.blowoffCompletedWeek !== undefined && state.week > s.blowoffCompletedWeek + 1) {
      staleGain += 20;
    }

    if (staleGain > 0) {
      s.staleness = clamp((s.staleness ?? 0) + staleGain, 0, 100);
      if (s.staleness >= 40) {
        const bleed = s.staleness >= 75 ? 7 : 4;
        s.heat = clamp(s.heat - bleed, 20, 100);
        newsBullets.push(
          `FEUD FATIGUE: Fans are growing tired of "${s.title}" dragging on — book a blowoff or trigger a Creative Twist.`
        );
      }
    }
  }

  // Organic crowd reaction drift based on match outcomes & presentation
  roster = updateCrowdReactionsAfterShow(roster, finalSegments);

  // Recovery, TV overexposure streak, aging fatigue, contract countdown for entire roster
  for (const w of roster) {
    w.contract.weeksRemaining = Math.max(0, w.contract.weeksRemaining - 1);
    if (wrestledMatchIds.has(w.id)) {
      w.consecutiveMatchWeeks = (w.consecutiveMatchWeeks ?? 0) + 1;
    } else {
      w.consecutiveMatchWeeks = 0;
    }
    if (w.injury) {
      w.injury.weeksRemaining -= 1;
      if (w.injury.weeksRemaining <= 0) {
        newsBullets.push(`${w.name} has been medically cleared to return.`);
        w.injury = null;
      }
    }
    if (!appearedIds.has(w.id)) {
      w.condition = clamp(w.condition + (w.resting ? 18 : 11), 20, 100);
      if (!w.injury && !w.resting && w.push === 'main_event' && state.week - w.lastAppearanceWeek >= 2) {
        w.morale = clamp(w.morale - 4, 1, 100);
      }
    }
    if (w.contract.weeksRemaining === 4) {
      newInbox.push({
        id: `exp_${state.week}_${w.id}`,
        week: state.week + 1,
        sender: w.name,
        role: 'Contract Notice',
        subject: `Contract Expiring Soon (${w.name})`,
        body: `My deal runs out in 4 weeks. Open my roster profile to negotiate an extension if you want to keep me in the promotion.`,
        category: 'talent',
        read: false,
        resolved: false,
        relatedWrestlerId: w.id,
      });
    }
  }

  // Move expired contracts to free agency (preserving minimum 6-wrestler playable roster & avoiding duplicates)
  let nextFreeAgents = [...state.freeAgents];
  const departingWrestlers: Wrestler[] = [];
  const survivingRoster: Wrestler[] = [];
  for (const w of roster) {
    if (w.contract.weeksRemaining <= 0 && survivingRoster.length + (roster.length - survivingRoster.length - departingWrestlers.length - 1) >= 6) {
      departingWrestlers.push(w);
    } else {
      survivingRoster.push(w);
    }
  }
  if (departingWrestlers.length > 0) {
    const departedIds = new Set(departingWrestlers.map((w) => w.id));
    roster = survivingRoster;
    for (const departed of departingWrestlers) {
      if (!nextFreeAgents.some((fa) => fa.id === departed.id)) {
        nextFreeAgents.unshift({
          ...departed,
          contract: { weeklyWage: 0, weeksRemaining: 0, exclusive: false },
          resting: false,
        });
      }
      newsBullets.push(`${departed.name}'s contract expired and they entered free agency.`);
      newInbox.push({
        id: `expired_${state.week}_${departed.id}`,
        week: state.week + 1,
        sender: 'Talent Relations',
        role: 'Contract Department',
        subject: `Contract Expired: ${departed.name}`,
        body: `${departed.name}'s deal has expired and they have entered the free-agent pool. You can re-sign them from Scouting.`,
        category: 'talent',
        read: false,
        resolved: true,
        relatedWrestlerId: departed.id,
      });
    }
    championships = championships.map((c) => {
      if (!c.holderIds.some((id) => departedIds.has(id))) return c;
      newsBullets.push(`${c.name} was vacated after a champion departed via contract expiry.`);
      return { ...c, holderIds: [], defenses: 0 };
    });
    storylines = storylines.map((s) => {
      if (!s.participantIds.some((id) => departedIds.has(id))) return s;
      const participantIds = s.participantIds.filter((id) => !departedIds.has(id));
      return {
        ...s,
        participantIds,
        active: participantIds.length >= 2 ? s.active : false,
      };
    });
    factions = factions.map((f) => {
      if (!f.memberIds.some((id) => departedIds.has(id))) return f;
      const memberIds = f.memberIds.filter((id) => !departedIds.has(id));
      return {
        ...f,
        memberIds,
        leaderId: f.leaderId && departedIds.has(f.leaderId) ? memberIds[0] ?? null : f.leaderId,
        active: memberIds.length >= 2 ? f.active : false,
      };
    });
    briefcases = briefcases.map((b) =>
      b.holderId && departedIds.has(b.holderId) ? { ...b, holderId: null } : b
    );
    contenderShots = contenderShots.filter((s) => !departedIds.has(s.wrestlerId));
  }


  // Evaluate TV Network Deal & Arena Sponsor Objectives
  const dealEval = evaluateWeeklyDeals(state, show, metrics.tvRating, metrics.attendance, finalSegments);
  metrics.financials.sponsorRevenue = dealEval.sponsorBonus;
  metrics.financials.totalRevenue += dealEval.sponsorBonus;
  metrics.financials.netProfit += dealEval.sponsorBonus;
  newsBullets.push(...dealEval.news);

  // Find match of the night & Show MVP performer
  const matchSegs = finalSegments.filter((s) => s.type === 'match');
  const bestSeg = [...(matchSegs.length ? matchSegs : finalSegments)].sort((a, b) => b.rating - a.rating)[0];
  const matchOfTheNight = bestSeg ? `${bestSeg.title} (${bestSeg.rating.toFixed(2)}★)` : 'N/A';

  let mvpWrestler: ShowResult['mvpWrestler'];
  if (bestSeg && bestSeg.participantIds.length > 0) {
    const mvpCandidates = bestSeg.participantIds
      .map((id) => roster.find((w) => w.id === id))
      .filter((w): w is Wrestler => Boolean(w))
      .sort((a, b) => {
        const winA = bestSeg.winnerIds.includes(a.id) ? 1 : 0;
        const winB = bestSeg.winnerIds.includes(b.id) ? 1 : 0;
        if (winA !== winB) return winB - winA;
        return b.popularity - a.popularity;
      });
    if (mvpCandidates[0]) {
      mvpWrestler = {
        wrestlerId: mvpCandidates[0].id,
        name: mvpCandidates[0].name,
        rating: bestSeg.rating,
      };
    }
  }

  if (metrics.pleStakesBonus && (metrics.pleStakesBonus.gateBonus + metrics.pleStakesBonus.buyrateBonus) > 0) {
    const pleTotal = metrics.pleStakesBonus.gateBonus + metrics.pleStakesBonus.buyrateBonus;
    newsBullets.push(`PLE Stakes & Hype delivered +$${pleTotal.toLocaleString()} in bonus gate & buyrate revenue.`);
  }

  if (metrics.tvRatingDelta > 0) {
    newsBullets.unshift(`TV rating climbed +${metrics.tvRatingDelta.toFixed(2)} to ${metrics.tvRating.toFixed(2)}.`);
  } else if (metrics.tvRatingDelta < 0) {
    newsBullets.unshift(`TV rating dipped ${metrics.tvRatingDelta.toFixed(2)} to ${metrics.tvRating.toFixed(2)}.`);
  }

  const nextBalance = state.balance + metrics.financials.netProfit;
  const fanGain = Math.round((metrics.overallRating - 2.75) * state.fanBase * 0.018);
  const nextFanBase = Math.max(50000, state.fanBase + fanGain);
  const pleProdPrestige =
    show.tier === 'ppv' && state.pleProductionBoost && metrics.overallRating >= 3.5 ? 1 : 0;
  const prestigeDelta =
    (metrics.overallRating >= 4.25 ? 2 : metrics.overallRating >= 3.5 ? 1 : metrics.overallRating < 2.25 ? -2 : 0) +
    pleProdPrestige;
  const confidenceDelta = metrics.overallRating >= 3.5 ? 3 : metrics.overallRating < 2.5 ? -5 : 0;

  const dramaInbox = generateBackstageDrama(state.week, roster, factions, appearedIds, [...newInbox, ...state.inbox], rng);
  newInbox.push(...dramaInbox);
  const pressReactions = generatePressReactions(show, metrics.overallRating, finalSegments, roster, factions, rng);

  const showResult: ShowResult = {
    week: state.week,
    showName: show.name,
    tier: show.tier,
    venue: show.venue,
    city: show.city,
    overallRating: metrics.overallRating,
    tvRating: metrics.tvRating,
    tvRatingDelta: metrics.tvRatingDelta,
    attendance: metrics.attendance,
    capacity: show.capacity,
    peakCrowdHeat: metrics.peakCrowdHeat,
    segments: finalSegments,
    financials: metrics.financials,
    matchOfTheNight,
    newsBullets,
    pressReactions,
    mvpWrestler,
    pleStakesBonus: metrics.pleStakesBonus,
  };

  // Mark calendar entry done & extend rolling calendar if needed
  let nextCalendar = state.calendar.map((c) =>
    c.week === state.week
      ? {
          ...c,
          completed: true,
          overallRating: metrics.overallRating,
          tvRating: metrics.tvRating,
          attendance: metrics.attendance,
        }
      : c
  );

  const nextWeek = state.week + 1;
  const rolledNewYear = nextWeek > 1 && (nextWeek - 1) % 52 === 0;
  const nextYear = rolledNewYear ? state.year + 1 : state.year;

  // Enforce Money in the Bank briefcase expiration once nextWeek passes expiresWeek
  briefcases = briefcases.map((b) => {
    if (!b.holderId || nextWeek <= b.expiresWeek) return b;
    const formerHolder = roster.find((w) => w.id === b.holderId)?.name ?? 'Former holder';
    newsBullets.push(`${formerHolder}'s ${b.label} expired uncashed and is now vacant.`);
    newInbox.push({
      id: `mitb_exp_${nextWeek}_${b.id}`,
      week: nextWeek,
      sender: 'Championship Committee',
      role: 'Title Operations',
      subject: `Briefcase Expired: ${b.label}`,
      body: `${formerHolder} failed to cash in the ${b.label} before Week ${b.expiresWeek}. The contract is now expired and vacant.`,
      category: 'talent',
      read: false,
      resolved: true,
      relatedWrestlerId: b.holderId,
    });
    return { ...b, holderId: null };
  });

  // Expire uncashed #1 Contender shots past expiresWeek
  contenderShots = contenderShots.filter(
    (shot) => !shot.expiresWeek || nextWeek <= shot.expiresWeek
  );

  const ageAndProgressWrestler = (w: Wrestler): Wrestler => {
    const nextAge = w.age + 1;
    const attrs = { ...w.attributes };
    const cap = w.potential ?? 98;
    const grow = (val: number, delta: number) => clamp(val + delta, 35, Math.min(99, cap));
    const decline = (val: number, delta: number) => clamp(val - delta, 35, 99);

    if (nextAge <= 28) {
      attrs.psychology = grow(attrs.psychology, 2);
      attrs.technical = grow(attrs.technical, 2);
      attrs.micSkills = grow(attrs.micSkills, 1);
      attrs.charisma = grow(attrs.charisma, 1);
      attrs.stamina = grow(attrs.stamina, 1);
      attrs.safety = grow(attrs.safety, 1);
    } else if (nextAge <= 34) {
      attrs.psychology = grow(attrs.psychology, 1);
      attrs.micSkills = grow(attrs.micSkills, 1);
    } else if (nextAge <= 39) {
      attrs.psychology = grow(attrs.psychology, 1);
      attrs.stamina = decline(attrs.stamina, 1);
    } else {
      attrs.stamina = decline(attrs.stamina, 2);
      attrs.highFlying = decline(attrs.highFlying, 2);
      attrs.brawling = decline(attrs.brawling, 1);
    }

    return { ...w, age: nextAge, attributes: attrs };
  };

  if (rolledNewYear) {
    roster = roster.map(ageAndProgressWrestler);
    nextFreeAgents = nextFreeAgents.map(ageAndProgressWrestler);
    newsBullets.push(`New season underway: Welcome to ${nextYear}! Roster ages and attributes updated.`);
    newInbox.push({
      id: `new_year_${nextYear}`,
      week: nextWeek,
      sender: 'Claire Bennett',
      role: 'Executive Office',
      subject: `Season ${nextYear} Begins`,
      body: `Another 52-week television year is in the books. All roster and free-agent wrestlers have aged one year, with prospects progressing and veterans shifting into peak or decline curves.`,
      category: 'finance',
      read: false,
      resolved: true,
    });
  }

  if (!nextCalendar.some((c) => c.week >= nextWeek + 4)) {
    const lastWeek = nextCalendar[nextCalendar.length - 1]?.week ?? state.week;
    nextCalendar = [...nextCalendar, ...buildCalendar(state.promotionId, lastWeek + 1, 8)];
  }

  // Board summary inbox note
  if (show.tier === 'ppv') {
    newInbox.push({
      id: `ppv_rev_${state.week}`,
      week: nextWeek,
      sender: 'Claire Bennett',
      role: 'Executive Office',
      subject: `${show.name} Post-Show Review`,
      body: `Overall rating hit ${metrics.overallRating.toFixed(2)}★ in front of ${metrics.attendance.toLocaleString()} fans. Net result: ${metrics.financials.netProfit >= 0 ? '+' : '-'}$${Math.abs(metrics.financials.netProfit).toLocaleString()}.`,
      category: 'finance',
      read: false,
      resolved: true,
    });
  }

  // Advance competing rival promotions, titles, mega-feuds, H2H ratings war & PLE counter-programming
  const currentRivals = state.rivals ?? createInitialRivals(state.promotionId);
  const rivalAggression = state.settings?.rivalAggression ?? 1.0;
  const upcomingShow = nextCalendar.find((c) => c.week === nextWeek);
  const {
    nextRivals,
    headlines: rivalHeadlines,
    counterAlerts,
  } = advanceRivals(currentRivals, state.week, rng, rivalAggression, {
    playerShowRating: metrics.overallRating,
    playerTvRating: metrics.tvRating,
    playerShowName: show.name,
    nextShow: upcomingShow,
  });
  newInbox.push(...counterAlerts);
  const seasonHeadlines: IndustryHeadline[] = rolledNewYear
    ? [
        {
          week: nextWeek,
          promotionShort: 'WIRE',
          text: `The ${nextYear} wrestling season kicks off across all major promotions.`,
        },
      ]
    : [];
  const nextIndustryNews: IndustryHeadline[] = [
    ...seasonHeadlines,
    {
      week: state.week,
      promotionShort: state.promotion.shortName,
      text: `${show.name} posted ${metrics.overallRating.toFixed(2)}★ (${metrics.tvRating.toFixed(2)} TV rating) before ${metrics.attendance.toLocaleString()} fans.`,
    },
    ...rivalHeadlines,
    ...(state.industryNews ?? createInitialIndustryNews(state.promotionId)),
  ].slice(0, 24);

  const nextStateBase: GameState = {
    ...state,
    week: nextWeek,
    year: nextYear,
    balance: nextBalance,
    fanBase: nextFanBase,
    tvRating: metrics.tvRating,
    tvRatingHistory: [
      ...state.tvRatingHistory.slice(-11),
      { week: state.week, rating: metrics.tvRating, showName: show.name },
    ],
    prestige: clamp(state.prestige + prestigeDelta, 15, 100),
    boardConfidence: clamp(state.boardConfidence + confidenceDelta, 5, 100),
    roster,
    freeAgents: nextFreeAgents,
    championships,
    storylines,
    calendar: nextCalendar,
    showHistory: [showResult, ...state.showHistory].slice(0, 20),
    lastShowResult: showResult,
    inbox: [...newInbox, ...state.inbox].slice(0, 30),
    ledger: [
      {
        week: state.week,
        label: show.name,
        revenue: metrics.financials.totalRevenue,
        expense: metrics.financials.totalCost,
        net: metrics.financials.netProfit,
        balanceAfter: nextBalance,
      },
      ...state.ledger,
    ].slice(0, 30),
    rivals: nextRivals,
    industryNews: nextIndustryNews,
    pairHistory,
    factions,
    tvDeal: dealEval.tvDeal,
    sponsorDeal: dealEval.sponsorDeal,
    briefcases,
    contenderShots,
    pleProductionBoost: show.tier === 'ppv' ? false : Boolean(state.pleProductionBoost),
    pleHypeBonus: show.tier === 'ppv' ? 0 : state.pleHypeBonus ?? 0,
    lastSavedAt: new Date().toISOString(),
  };

  // Fresh next card automatically populated from updated roster/storylines for convenience
  return {
    nextState: {
      ...nextStateBase,
      currentCard: autoBookShow(nextStateBase),
    },
    showResult,
  };
}

export function negotiateContract(
  state: GameState,
  wrestlerId: string,
  offeredWage: number,
  offeredWeeks: number
): { ok: boolean; message: string; state: GameState } {
  const wrestler = state.roster.find((w) => w.id === wrestlerId);
  if (!wrestler) return { ok: false, message: 'Wrestler not found.', state };
  if (offeredWage <= 0 || offeredWeeks < 4) {
    return { ok: false, message: 'Offer at least 4 weeks and a positive weekly wage.', state };
  }

  const minAcceptable = Math.round(wrestler.askingWage * (offeredWeeks >= 32 ? 0.92 : 0.97));
  if (offeredWage < minAcceptable) {
    return {
      ok: false,
      message: `${wrestler.name} declined. Expectations are at least $${minAcceptable.toLocaleString()}/wk for ${offeredWeeks} weeks.`,
      state,
    };
  }

  const roster = state.roster.map((w) =>
    w.id === wrestlerId
      ? {
          ...w,
          contract: { weeklyWage: offeredWage, weeksRemaining: offeredWeeks, exclusive: true },
          morale: clamp(w.morale + 10, 1, 100),
          askingWage: Math.round(offeredWage * 1.08),
        }
      : w
  );

  return {
    ok: true,
    message: `${wrestler.name} signed a ${offeredWeeks}-week extension at $${offeredWage.toLocaleString()}/wk.`,
    state: { ...state, roster, lastSavedAt: new Date().toISOString() },
  };
}

export function signFreeAgent(
  state: GameState,
  wrestlerId: string,
  offeredWage: number,
  offeredWeeks: number
): { ok: boolean; message: string; state: GameState } {
  const agent = state.freeAgents.find((w) => w.id === wrestlerId);
  if (!agent) return { ok: false, message: 'Free agent not found.', state };
  if (offeredWage <= 0 || offeredWeeks < 8) {
    return { ok: false, message: 'Free agents require at least an 8-week contract.', state };
  }

  const signingBonus = offeredWage * 2;
  if (state.balance < signingBonus) {
    return {
      ok: false,
      message: `Insufficient funds for the $${signingBonus.toLocaleString()} signing bonus.`,
      state,
    };
  }

  if (offeredWage < Math.round(agent.askingWage * 0.9)) {
    return {
      ok: false,
      message: `${agent.name} passed on the offer. Minimum expectation is $${Math.round(agent.askingWage * 0.9).toLocaleString()}/wk.`,
      state,
    };
  }

  const signed: Wrestler = {
    ...agent,
    contract: { weeklyWage: offeredWage, weeksRemaining: offeredWeeks, exclusive: true },
    morale: 92,
    lastAppearanceWeek: state.week,
  };

  const nextBalance = state.balance - signingBonus;
  return {
    ok: true,
    message: `Signed ${agent.name} (${offeredWeeks}w @ $${offeredWage.toLocaleString()}/wk · $${signingBonus.toLocaleString()} signing bonus).`,
    state: {
      ...state,
      balance: nextBalance,
      roster: [...state.roster, signed],
      freeAgents: state.freeAgents.filter((w) => w.id !== wrestlerId),
      ledger: [
        {
          week: state.week,
          label: `Signing Bonus: ${agent.name}`,
          revenue: 0,
          expense: signingBonus,
          net: -signingBonus,
          balanceAfter: nextBalance,
        },
        ...state.ledger,
      ],
      lastSavedAt: new Date().toISOString(),
    },
  };
}

export function releaseWrestler(
  state: GameState,
  wrestlerId: string
): { ok: boolean; message: string; state: GameState } {
  const w = state.roster.find((r) => r.id === wrestlerId);
  if (!w) return { ok: false, message: 'Wrestler not found.', state };
  if (state.roster.length <= 6) {
    return { ok: false, message: 'You must keep at least 6 wrestlers under contract.', state };
  }
  const holdsTitle = state.championships.some((c) => c.holderIds.includes(wrestlerId));
  if (holdsTitle) {
    return { ok: false, message: `${w.name} currently holds a championship. Book a title change first.`, state };
  }

  const buyout = Math.round(w.contract.weeklyWage * Math.min(4, w.contract.weeksRemaining));
  const nextBalance = state.balance - buyout;
  const card = state.currentCard.map((s) => ({
    ...s,
    participantIds: s.participantIds.filter((id) => id !== wrestlerId),
    winnerIds: s.winnerIds.filter((id) => id !== wrestlerId),
  }));
  const storylines = state.storylines.map((s) => {
    if (!s.participantIds.includes(wrestlerId)) return s;
    const participantIds = s.participantIds.filter((id) => id !== wrestlerId);
    return {
      ...s,
      participantIds,
      active: participantIds.length >= 2 ? s.active : false,
    };
  });
  const factions = (state.factions ?? []).map((f) => {
    if (!f.memberIds.includes(wrestlerId)) return f;
    const memberIds = f.memberIds.filter((id) => id !== wrestlerId);
    return {
      ...f,
      memberIds,
      leaderId: f.leaderId === wrestlerId ? memberIds[0] ?? null : f.leaderId,
      active: memberIds.length >= 2 ? f.active : false,
    };
  });
  const briefcases = (state.briefcases ?? []).map((b) =>
    b.holderId === wrestlerId ? { ...b, holderId: null } : b
  );
  const contenderShots = (state.contenderShots ?? []).filter((s) => s.wrestlerId !== wrestlerId);

  return {
    ok: true,
    message: `Released ${w.name} (buyout: $${buyout.toLocaleString()}).`,
    state: {
      ...state,
      balance: nextBalance,
      roster: state.roster.filter((r) => r.id !== wrestlerId),
      freeAgents: [{ ...w, contract: { weeklyWage: 0, weeksRemaining: 0, exclusive: false } }, ...state.freeAgents],
      currentCard: card,
      storylines,
      factions: state.factions ? factions : state.factions,
      briefcases: state.briefcases ? briefcases : state.briefcases,
      contenderShots: state.contenderShots ? contenderShots : state.contenderShots,
      ledger:
        buyout > 0
          ? [
              {
                week: state.week,
                label: `Contract Buyout: ${w.name}`,
                revenue: 0,
                expense: buyout,
                net: -buyout,
                balanceAfter: nextBalance,
              },
              ...state.ledger,
            ]
          : state.ledger,
      lastSavedAt: new Date().toISOString(),
    },
  };
}

export function updateWrestler(
  state: GameState,
  wrestlerId: string,
  changes: Partial<Pick<Wrestler, 'push' | 'alignment' | 'resting'>>
): GameState {
  const pushOrder: PushTier[] = ['opener', 'midcard', 'upper_mid', 'main_event'];
  const roster = state.roster.map((w) => {
    if (w.id !== wrestlerId) return w;
    let moraleDelta = 0;
    if (changes.push && changes.push !== w.push) {
      moraleDelta += pushOrder.indexOf(changes.push) > pushOrder.indexOf(w.push) ? 6 : -5;
    }
    return {
      ...w,
      ...changes,
      morale: clamp(w.morale + moraleDelta, 1, 100),
    };
  });
  return { ...state, roster, lastSavedAt: new Date().toISOString() };
}

function advanceRivals(
  rivals: RivalPromotion[],
  week: number,
  rng: () => number,
  rivalAggression = 1.0,
  context?: {
    playerShowRating: number;
    playerTvRating: number;
    playerShowName: string;
    nextShow?: ShowCalendarEntry;
  }
): {
  nextRivals: RivalPromotion[];
  headlines: IndustryHeadline[];
  counterAlerts: InboxMessage[];
} {
  const headlineVerbs = [
    'draws loud crowd response with heated contract signing main event.',
    'tops weekly streaming charts following a steel cage defense.',
    'delivers standout technical showcase led by',
    'announces international supershow tour headlined by',
    'sparks industry buzz after a shocking title confrontation involving',
  ];
  const agg = clamp(rivalAggression, 0.6, 1.5);
  const aggBoost = (agg - 1.0) * 0.22; // sharp upward drive at 1.25x–1.5x
  const headlines: IndustryHeadline[] = [];
  const counterAlerts: InboxMessage[] = [];
  const nextWeek = week + 1;
  const playerLeadsTv =
    context !== undefined && rivals.every((r) => context.playerTvRating >= r.tvRating - 0.1);

  // Pick at most 1 rival to launch a Counter-Programming supershow next week if player has a PLE or leads strongly
  let counterLauncherId: string | null = null;
  if (context?.nextShow) {
    const isNextPle = context.nextShow.tier === 'ppv';
    const counterChance = isNextPle
      ? clamp(0.45 + (agg - 0.6) * 0.55, 0.45, 0.96)
      : playerLeadsTv && agg >= 1.1
      ? clamp((agg - 1.0) * 0.65, 0.12, 0.4)
      : 0;
    if (counterChance > 0 && rng() < counterChance) {
      const sorted = [...rivals].sort((a, b) => b.tvRating - a.tvRating);
      counterLauncherId = sorted[0]?.id ?? null;
    }
  }

  const nextRivals = rivals.map((r) => {
    // Adaptive surge when trailing the player at higher aggression
    const trailingGap =
      context && context.playerTvRating > r.tvRating
        ? clamp((context.playerTvRating - r.tvRating) * 0.14 * agg, 0, 0.12)
        : 0;
    const executedCounterThisWeek = r.counterProgram?.targetWeek === week;
    const counterBonusStars = executedCounterThisWeek ? 0.35 : 0;

    const swing =
      (rng() - 0.42 + aggBoost + trailingGap) * (0.17 * (0.8 + agg * 0.25)) +
      (executedCounterThisWeek ? 0.05 : 0);
    const tvRatingDelta = Math.round(clamp(swing, -0.14, 0.26) * 100) / 100;
    // Removed artificial 5.2 cap — rivals can climb up to 6.5 alongside the player
    const tvRating = Math.round(clamp(r.tvRating + tvRatingDelta, 0.35, 6.5) * 100) / 100;

    const baseShow =
      r.avgShowRating +
      (rng() - 0.44 + (agg - 1.0) * 0.42) * 0.85 +
      counterBonusStars;
    const lastShowRating = Math.round(clamp(baseShow, 2.75, 5.0) * 4) / 4;
    const avgShowRating =
      Math.round((r.avgShowRating * 0.76 + lastShowRating * 0.24) * 100) / 100;
    const fanDelta = Math.round(
      r.fanBase * (tvRatingDelta * 0.085 + (lastShowRating - 3.35) * 0.005)
    );
    const fanBase = Math.max(120_000, r.fanBase + fanDelta);
    const prestigeDelta = lastShowRating >= 4.25 ? 1 : lastShowRating < 3.0 ? -1 : 0;
    const prestige = clamp(r.prestige + prestigeDelta, 40, 99);
    const lastAttendance = Math.max(
      1200,
      Math.round((r.lastAttendance * (0.94 + rng() * 0.14)) / 50) * 50
    );
    const momentumTrend: RivalPromotion['momentumTrend'] =
      tvRatingDelta >= 0.04 ? 'rising' : tvRatingDelta <= -0.04 ? 'cooling' : 'steady';

    // Track Head-to-Head Ratings War vs. Player
    let weeklyWinsVsPlayer = r.weeklyWinsVsPlayer ?? 0;
    let weeklyLossesVsPlayer = r.weeklyLossesVsPlayer ?? 0;
    if (context) {
      if (lastShowRating > context.playerShowRating) {
        weeklyWinsVsPlayer += 1;
      } else if (lastShowRating < context.playerShowRating) {
        weeklyLossesVsPlayer += 1;
      }
    }

    // Simulate Rival Roster momentum shifts
    const nextRoster = (r.roster ?? []).map((star) => ({
      ...star,
      momentum: clamp(star.momentum + Math.round((rng() - 0.46) * 8), 55, 99),
      popularity: clamp(
        star.popularity + (lastShowRating >= 4.25 && rng() < 0.25 ? 1 : 0),
        60,
        99
      ),
    }));

    // Simulate Rival Championships (defenses + shocking title changes!)
    let worldChampion = r.worldChampion;
    const nextTitles = (r.titles ?? []).map((t) => {
      const defended = rng() < (t.division === 'world' ? 0.28 : 0.42);
      if (!defended) return t;

      const changeChance = t.division === 'world' ? 0.16 * agg : 0.24 * agg;
      const pool = nextRoster.filter((s) =>
        t.division === 'women'
          ? s.role === 'Women’s Ace' && s.name !== t.holder
          : s.role !== 'Women’s Ace' && s.name !== t.holder
      );
      if (pool.length > 0 && rng() < changeChance) {
        const challenger = pool[Math.floor(rng() * pool.length)];
        headlines.push({
          week,
          promotionShort: r.shortName,
          text: `TITLE CHANGE! ${challenger.name} dethroned ${t.holder} to win the ${t.name} on ${r.tvShowName}!`,
        });
        if (t.division === 'world') worldChampion = challenger.name;
        return {
          ...t,
          holder: challenger.name,
          defenses: 0,
          wonWeek: week,
          prestige: clamp(t.prestige + 1, 70, 99),
        };
      }
      return { ...t, defenses: t.defenses + 1 };
    });

    // Simulate Rival Mega-Feuds (build heat, blow off on target week, spawn fresh rivalries)
    const nextMegaFeuds = (r.megaFeuds ?? []).map((mf) => {
      if (!mf.active) return mf;
      const nextHeat = clamp(mf.heat + Math.round(3 + rng() * 6), 55, 100);
      if (week >= mf.blowoffWeek && nextHeat >= 85) {
        headlines.push({
          week,
          promotionShort: r.shortName,
          text: `MEGA-FEUD BLOWOFF: ${mf.stars[0]} vs. ${mf.stars[1]} tore the house down to conclude "${mf.title}" (${Math.min(5, lastShowRating + 0.25).toFixed(2)}★).`,
        });
        // Rotate into a fresh hot feud among top roster stars
        const eligible = nextRoster.filter((s) => s.role !== 'Women’s Ace');
        if (eligible.length >= 2) {
          const sA = eligible[Math.floor(rng() * eligible.length)];
          const sB = eligible.find((s) => s.name !== sA.name && s.alignment !== sA.alignment) ?? eligible.find((s) => s.name !== sA.name)!;
          return {
            id: `rmf_${r.id}_${week}`,
            title: `${sA.name.split(' ')[1] ?? sA.name} vs. ${sB.name.split(' ')[1] ?? sB.name}: Collision Course`,
            stars: [sA.name, sB.name] as [string, string],
            heat: 68,
            blowoffWeek: week + 4,
            active: true,
          };
        }
        return { ...mf, heat: 65, blowoffWeek: week + 4 };
      }
      return { ...mf, heat: nextHeat };
    });

    // Schedule next week's Counter-Programming Supershow if selected
    let nextCounter: RivalPromotion['counterProgram'] = null;
    if (counterLauncherId === r.id && context?.nextShow) {
      const leadFeud = nextMegaFeuds[0];
      const headlineMatch = leadFeud
        ? `${leadFeud.stars[0]} vs. ${leadFeud.stars[1]} (World Title / Grudge Main Event)`
        : `${r.worldChampion} Championship Open Challenge`;
      const eventName =
        context.nextShow.tier === 'ppv'
          ? `${r.shortName} Counter-Program Supershow`
          : `${r.tvShowName}: Loaded Special Edition`;
      const strength =
        Math.round(clamp(3.85 + (agg - 0.6) * 0.65 + rng() * 0.2, 3.85, 4.65) * 20) / 20;
      const tvPressure = Math.round(clamp(0.08 + agg * 0.08, 0.1, 0.22) * 100) / 100;
      nextCounter = {
        targetWeek: nextWeek,
        eventName,
        headlineMatch,
        strength,
        tvPressure,
      };
      headlines.push({
        week,
        promotionShort: r.shortName,
        text: `COUNTER-PROGRAMMING ALERT: ${r.name} scheduled "${eventName}" (${headlineMatch}) head-to-head against Week ${nextWeek}!`,
      });
      counterAlerts.push({
        id: `cp_${nextWeek}_${r.id}`,
        week: nextWeek,
        sender: 'Broadcast Intelligence',
        role: 'Ratings War Desk',
        subject: `Counter-Programming Threat: ${eventName}`,
        body: `${r.name} is going head-to-head against ${context.nextShow.name} with "${eventName}" headlined by ${headlineMatch}. Deliver ${strength.toFixed(2)}★+ or risk a -${tvPressure.toFixed(2)} TV rating hit and softer gate draw.`,
        category: 'network',
        read: false,
        resolved: true,
      });
    }

    const topStar =
      [...nextRoster].sort((a, b) => b.popularity + b.momentum - (a.popularity + a.momentum))[0]
        ?.name ?? r.topStar;

    const verbIdx = Math.floor(rng() * headlineVerbs.length);
    const headline = executedCounterThisWeek
      ? `${r.shortName} counter-programmed ${context?.playerShowName ?? 'the market'} with a ${lastShowRating.toFixed(2)}★ supershow!`
      : verbIdx >= 2
      ? `${r.tvShowName} ${headlineVerbs[verbIdx]} ${topStar} (${lastShowRating.toFixed(2)}★).`
      : `${r.tvShowName} ${headlineVerbs[verbIdx]} (${lastShowRating.toFixed(2)}★)`;

    if (rng() < 0.5 || lastShowRating >= 4.25 || executedCounterThisWeek) {
      headlines.push({ week, promotionShort: r.shortName, text: headline });
    }

    return {
      ...r,
      topStar,
      worldChampion,
      tvRating,
      tvRatingDelta,
      fanBase,
      prestige,
      avgShowRating,
      lastShowRating,
      lastAttendance,
      tvRatingHistory: [...r.tvRatingHistory.slice(-11), { week, rating: tvRating }],
      recentShowRatings: [...(r.recentShowRatings ?? []).slice(-7), lastShowRating],
      recentHeadline: headline,
      momentumTrend,
      roster: nextRoster,
      titles: nextTitles,
      megaFeuds: nextMegaFeuds,
      counterProgram: nextCounter,
      weeklyWinsVsPlayer,
      weeklyLossesVsPlayer,
    };
  });
  return { nextRivals, headlines, counterAlerts };
}

export function createStoryline(
  state: GameState,
  title: string,
  summary: string,
  participantIds: string[],
  weeksUntilBlowoff: number,
  archetype?: StorylineArchetype
): { ok: boolean; message: string; state: GameState } {
  if (!title.trim()) return { ok: false, message: 'Enter a storyline title.', state };
  if (participantIds.length < 2) return { ok: false, message: 'Select at least 2 wrestlers.', state };

  const template = archetype ? STORYLINE_TEMPLATES.find((t) => t.id === archetype) : undefined;
  const uniqueIds = [...new Set(participantIds)];
  const dyn = computeDynamicRivalryStart(state.pairHistory, state.chemistry, uniqueIds, archetype);
  const newStory: Storyline = {
    id: `s_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
    title: title.trim(),
    summary: summary.trim() || template?.defaultSummary || 'High-stakes rivalry building toward the next marquee card.',
    participantIds: uniqueIds,
    heat: dyn.startingHeat,
    intensity: dyn.intensity,
    startWeek: state.week,
    targetBlowoffWeek: state.week + Math.max(2, weeksUntilBlowoff),
    active: true,
    segmentsRun: 0,
    archetype,
  };

  return {
    ok: true,
    message: `Started "${newStory.title}" at Heat ${dyn.startingHeat} (${dyn.reason}).`,
    state: { ...state, storylines: [newStory, ...state.storylines], lastSavedAt: new Date().toISOString() },
  };
}

export interface CreateWrestlerInput {
  name: string;
  gender?: 'male' | 'female';
  origin: string;
  age: number;
  style: WrestlingStyle;
  alignment: Alignment;
  push: PushTier;
  finisher: string;
  signatureMove?: string;
  popularity: number;
  ringSkill: number;
  micSkill: number;
  weeklyWage: number;
  bio?: string;
}

export function createCustomWrestler(
  state: GameState,
  input: CreateWrestlerInput
): { ok: boolean; message: string; state: GameState } {
  const name = input.name.trim();
  if (!name) return { ok: false, message: 'Enter a wrestler name.', state };
  const parts = name.split(/\s+/).filter(Boolean);
  const monogram =
    parts.length >= 2
      ? `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
      : name.slice(0, 2).toUpperCase();

  const ring = clamp(Math.round(input.ringSkill), 40, 99);
  const mic = clamp(Math.round(input.micSkill), 40, 99);
  const pop = clamp(Math.round(input.popularity), 25, 95);
  const wage = Math.max(2500, Math.round(input.weeklyWage));

  const newWrestler: Wrestler = {
    id: `custom_w_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
    name,
    monogram,
    gender: input.gender ?? 'male',
    origin: input.origin.trim() || 'Independent Circuit',
    age: clamp(Math.round(input.age), 18, 52),
    height: input.gender === 'female' ? `5'6"` : `6'1"`,
    weight: input.gender === 'female' ? '132 lbs' : '225 lbs',
    style: input.style,
    finisher: input.finisher.trim() || 'Final Impact',
    signatureMove: input.signatureMove?.trim() || 'Running Knee Strike',
    alignment: input.alignment,
    push: input.push,
    popularity: pop,
    momentum: 68,
    morale: 88,
    condition: 100,
    attributes: {
      psychology: clamp(ring - 2, 40, 99),
      technical: input.style === 'Technician' ? clamp(ring + 6, 40, 99) : ring,
      brawling: input.style === 'Brawler' || input.style === 'Powerhouse' ? clamp(ring + 6, 40, 99) : clamp(ring - 4, 40, 99),
      highFlying: input.style === 'High Flyer' ? clamp(ring + 8, 40, 99) : clamp(ring - 8, 35, 95),
      micSkills: mic,
      charisma: clamp(mic + 2, 40, 99),
      stamina: clamp(ring, 50, 99),
      safety: 82,
    },
    contract: { weeklyWage: wage, weeksRemaining: 52, exclusive: true },
    wins: 0,
    losses: 0,
    draws: 0,
    winStreak: 0,
    injury: null,
    resting: false,
    lastAppearanceWeek: state.week - 1,
    askingWage: wage,
    scouted: true,
    bio: input.bio?.trim() || `Custom signing added to ${state.promotion.shortName}.`,
    recentRatings: [],
    trait: 'Custom Star',
    potential: clamp(Math.max(ring, mic) + 8, 60, 99),
    debutYear: state.year,
    merchFactor: clamp(Math.round(pop * 0.85), 35, 99),
    crowdReaction: input.alignment === 'face' ? 58 : -58,
  };

  return {
    ok: true,
    message: `Added ${newWrestler.name} to the active roster.`,
    state: {
      ...state,
      roster: [newWrestler, ...state.roster],
      lastSavedAt: new Date().toISOString(),
    },
  };
}

export interface CreateChampionshipInput {
  name: string;
  division: 'world' | 'secondary' | 'tag' | 'women';
  prestige: number;
  holderIds: string[];
}

export function createCustomChampionship(
  state: GameState,
  input: CreateChampionshipInput
): { ok: boolean; message: string; state: GameState } {
  const name = input.name.trim();
  if (!name) return { ok: false, message: 'Enter a championship name.', state };

  const holderNames =
    input.holderIds.length > 0
      ? input.holderIds
          .map((id) => state.roster.find((w) => w.id === id)?.name ?? 'Unknown')
          .join(' & ')
      : 'Vacant';

  const newTitle: Championship = {
    id: `custom_t_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
    name,
    division: input.division,
    prestige: clamp(Math.round(input.prestige), 30, 95),
    holderIds: [...input.holderIds],
    wonWeek: state.week,
    defenses: 0,
    history:
      input.holderIds.length > 0
        ? [{ holderIds: [...input.holderIds], holderNames, wonWeek: state.week, defenses: 0 }]
        : [],
  };

  return {
    ok: true,
    message: `Created ${newTitle.name} championship.`,
    state: {
      ...state,
      championships: [...state.championships, newTitle],
      lastSavedAt: new Date().toISOString(),
    },
  };
}

export function createCustomMatchType(
  state: GameState,
  input: Omit<CustomMatchType, 'id'>
): { ok: boolean; message: string; created?: CustomMatchType; state: GameState } {
  const label = input.label.trim();
  if (!label) return { ok: false, message: 'Enter a match template name.', state };
  const minP = clamp(Math.round(input.minParticipants), 2, 6);
  const maxP = clamp(Math.max(minP, Math.round(input.maxParticipants)), 2, 6);
  const created: CustomMatchType = {
    id: `custom_m_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
    label,
    minParticipants: minP,
    maxParticipants: maxP,
    heatBonus: clamp(Math.round(input.heatBonus), 0, 12),
    injuryMult: clamp(Number(input.injuryMult) || 1.0, 0.7, 2.2),
    sweetSpotMin: clamp(Math.round(input.sweetSpotMin), 8, 35),
  };

  return {
    ok: true,
    message: `Saved match template "${created.label}".`,
    created,
    state: {
      ...state,
      customMatchTypes: [...(state.customMatchTypes ?? []), created],
      lastSavedAt: new Date().toISOString(),
    },
  };
}

export function deleteCustomMatchType(state: GameState, id: string): GameState {
  return {
    ...state,
    customMatchTypes: (state.customMatchTypes ?? []).filter((c) => c.id !== id),
    currentCard: state.currentCard.map((s) =>
      s.customMatchTypeId === id ? { ...s, customMatchTypeId: null, matchType: 'singles' } : s
    ),
    lastSavedAt: new Date().toISOString(),
  };
}

export function updateGameSettings(state: GameState, partial: Partial<GameSettings>): GameState {
  const current = state.settings ?? { budgetDifficulty: 1.0, rivalAggression: 1.0, soundEnabled: true };
  return {
    ...state,
    settings: {
      budgetDifficulty: clamp(Number((partial.budgetDifficulty ?? current.budgetDifficulty).toFixed(2)), 0.6, 1.5),
      rivalAggression: clamp(Number((partial.rivalAggression ?? current.rivalAggression).toFixed(2)), 0.6, 1.5),
      soundEnabled: partial.soundEnabled !== undefined ? partial.soundEnabled : current.soundEnabled ?? true,
    },
    lastSavedAt: new Date().toISOString(),
  };
}

export function quickSimWeeks(
  state: GameState,
  targetMode: 'one_week' | 'next_ppv',
  rng: () => number = Math.random
): { nextState: GameState; summaries: QuickSimWeekSummary[] } {
  let current = state;
  const summaries: QuickSimWeekSummary[] = [];
  const maxWeeks = targetMode === 'one_week' ? 1 : 8;

  for (let step = 0; step < maxWeeks; step++) {
    const show = getCurrentShow(current);
    // Stop before running the PPV itself when fast-forwarding to it (unless already on PPV and step === 0)
    if (targetMode === 'next_ppv' && show.tier === 'ppv' && step > 0) {
      break;
    }

    const cardToRun = current.currentCard.length > 0 ? current.currentCard : autoBookShow(current);
    const segmentResults: SegmentResult[] = cardToRun.map((seg) => {
      const base = previewSegmentResult(seg, current, []);
      const participants = seg.participantIds
        .map((id) => current.roster.find((w) => w.id === id))
        .filter((w): w is Wrestler => Boolean(w));
      const est = applyExecutionVariance(base, seg, participants, rng);
      const beats = buildCommentaryBeats(seg, participants, seg.winnerIds, est.crowdHeat, [], current.customMatchTypes);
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
        isContenderMatch: seg.isContenderMatch,
        contenderChampionshipId: seg.contenderChampionshipId ?? null,
        isBlowoff: seg.isBlowoff,
      };
    });

    const prevInboxIds = new Set(current.inbox.map((m) => m.id));
    const { nextState, showResult } = applyShowResults(current, segmentResults, rng);
    const dramaCount = nextState.inbox.filter((m) => !prevInboxIds.has(m.id) && m.category === 'talent' && !m.resolved).length;
    summaries.push({
      week: showResult.week,
      showName: showResult.showName,
      tier: showResult.tier,
      overallRating: showResult.overallRating,
      tvRating: showResult.tvRating,
      tvRatingDelta: showResult.tvRatingDelta,
      netProfit: showResult.financials.netProfit,
      titleChanges: showResult.segments.filter((s) => s.titleChanged).map((s) => s.title),
      injuries: showResult.segments.flatMap((s) => s.injuries.map((i) => `${i.wrestlerName} (${i.injuryName}, ${i.weeks}w)`)),
      dramaCount,
    });
    current = nextState;

    if (targetMode === 'next_ppv' && show.tier === 'ppv') {
      break;
    }
  }

  return { nextState: current, summaries };
}

export function endStoryline(state: GameState, storylineId: string): GameState {
  return {
    ...state,
    storylines: state.storylines.map((s) => (s.id === storylineId ? { ...s, active: false } : s)),
    lastSavedAt: new Date().toISOString(),
  };
}

export function applyStorylineTwist(
  state: GameState,
  storylineId: string,
  twist: StorylineTwistType,
  extraWrestlerId?: string
): { ok: boolean; message: string; state: GameState } {
  const story = state.storylines.find((s) => s.id === storylineId && s.active);
  if (!story) return { ok: false, message: 'Active storyline not found.', state };
  if (story.twistUsed) {
    return { ok: false, message: 'Creative Twist already used for this storyline.', state };
  }
  const status = getStorylineStatus(story, state.week);
  if (!status.canTwist) {
    return {
      ok: false,
      message: 'Reach Heat 75+ or Feud Fatigue before triggering a Creative Twist.',
      state,
    };
  }

  let nextParticipants = [...story.participantIds];
  let twistLabel = 'Personal Stakes Raised';
  if (twist === 'stipulation_escalation') {
    twistLabel = 'Stipulation Escalation';
  } else if (twist === 'personal_stakes') {
    twistLabel = 'Personal Stakes Raised';
  } else if (twist === 'third_rival') {
    if (!extraWrestlerId) {
      return { ok: false, message: 'Select a third rival to inject into the feud.', state };
    }
    const extra = state.roster.find((w) => w.id === extraWrestlerId && !w.injury);
    if (!extra) return { ok: false, message: 'Selected wrestler is unavailable.', state };
    if (nextParticipants.includes(extra.id)) {
      return { ok: false, message: `${extra.name} is already part of this rivalry.`, state };
    }
    nextParticipants.push(extra.id);
    twistLabel = `Third Rival Added (${extra.name})`;
  }

  const nextStorylines = state.storylines.map((s) =>
    s.id === storylineId
      ? {
          ...s,
          participantIds: nextParticipants,
          heat: clamp(s.heat + 8, 10, 100),
          intensity: 3 as const,
          staleness: 0,
          weeksAtPeak: 0,
          twistUsed: true,
          twistLabel,
          targetBlowoffWeek: Math.max(s.targetBlowoffWeek, state.week + 3),
        }
      : s
  );

  return {
    ok: true,
    message: `Creative Twist applied to "${story.title}": ${twistLabel} (+8 Heat, freshness reset for 3 weeks).`,
    state: {
      ...state,
      storylines: nextStorylines,
      lastSavedAt: new Date().toISOString(),
    },
  };
}

export function setStorylineExtendedRun(
  state: GameState,
  storylineId: string,
  extended: boolean
): GameState {
  return {
    ...state,
    storylines: state.storylines.map((s) =>
      s.id === storylineId ? { ...s, allowExtendedRun: extended } : s
    ),
    lastSavedAt: new Date().toISOString(),
  };
}

export function bookStorylineSegmentToCard(
  state: GameState,
  storylineId: string,
  asBlowoff: boolean
): { ok: boolean; message: string; segmentId?: string; state: GameState } {
  const story = state.storylines.find((s) => s.id === storylineId && s.active);
  if (!story) return { ok: false, message: 'Active storyline not found.', state };

  const healthyParticipants = story.participantIds
    .map((id) => state.roster.find((w) => w.id === id && !w.injury))
    .filter((w): w is Wrestler => Boolean(w));

  if (healthyParticipants.length < 2) {
    return {
      ok: false,
      message: 'At least 2 healthy feuding participants are required to book this segment.',
      state,
    };
  }

  const show = getCurrentShow(state);
  const segId = `story_seg_${Date.now()}_${Math.floor(Math.random() * 1000)}`;

  if (asBlowoff) {
    if (story.heat < 75 || story.segmentsRun < 2) {
      return {
        ok: false,
        message: 'Blowoff requires Heat 75+ and at least 2 segments built.',
        state,
      };
    }
    const leadGender = healthyParticipants[0].gender ?? 'male';
    const feudPair = healthyParticipants.filter((w) => (w.gender ?? 'male') === leadGender);
    if (feudPair.length < 2) {
      return {
        ok: false,
        message: 'Feud blowoff requires at least 2 same-division rivals.',
        state,
      };
    }
    const matchType: MatchType =
      feudPair.length === 3
        ? 'triple_threat'
        : feudPair.length >= 4
        ? 'fatal_four_way'
        : story.heat >= 92
        ? 'steel_cage'
        : story.heat >= 84
        ? 'last_man_standing'
        : 'no_dq';
    const selected = feudPair.slice(0, matchType === 'triple_threat' ? 3 : matchType === 'fatal_four_way' ? 4 : 2);
    const otherTvTitleExists =
      show.tier === 'tv' && state.currentCard.some((s) => s.type === 'match' && Boolean(s.championshipId));
    const eligibleBelt = state.championships.find((c) => {
      if (c.division === 'tag') return false;
      const involvesHolder = selected.some((p) => c.holderIds.includes(p.id));
      if (!involvesHolder) return false;
      if (show.tier === 'tv' && (isWorldChampionship(c) || otherTvTitleExists)) return false;
      return true;
    });

    const newSeg: BookedSegment = {
      id: segId,
      type: 'match',
      title: `Feud Blowoff: ${selected.map((w) => w.name).join(' vs. ')}`,
      participantIds: selected.map((w) => w.id),
      matchType,
      championshipId: eligibleBelt?.id ?? null,
      storylineId: story.id,
      winnerIds: [selected[0].id],
      finish: 'clean_pin',
      roadAgentFocus: 'workrate',
      plannedMinutes: show.tier === 'ppv' ? 24 : 18,
      isMainEvent: true,
      isBlowoff: true,
    };

    const nextCard = [
      ...state.currentCard.map((s) => ({ ...s, isMainEvent: false })),
      newSeg,
    ];
    return {
      ok: true,
      segmentId: segId,
      message: `Booked direct blowoff "${newSeg.title}" into the Main Event slot.`,
      state: { ...state, currentCard: nextCard, lastSavedAt: new Date().toISOString() },
    };
  }

  // Regular storyline build segment (promo face-off so we don't burn the 1v1 match prematurely)
  const speakers = healthyParticipants.slice(0, 2);
  const newSeg: BookedSegment = {
    id: segId,
    type: 'promo',
    promoType: story.heat >= 65 ? 'contract_signing' : 'in_ring_confrontation',
    title: `${story.heat >= 65 ? 'Contract Signing' : 'Face-Off'}: ${speakers.map((w) => w.name).join(' & ')}`,
    participantIds: speakers.map((w) => w.id),
    matchType: 'singles',
    championshipId: null,
    storylineId: story.id,
    winnerIds: [speakers[0].id],
    finish: 'clean_pin',
    roadAgentFocus: 'storytelling',
    plannedMinutes: 10,
    isMainEvent: false,
  };
  return {
    ok: true,
    segmentId: segId,
    message: `Added storyline segment "${newSeg.title}" to this week's card.`,
    state: {
      ...state,
      currentCard: [...state.currentCard, newSeg],
      lastSavedAt: new Date().toISOString(),
    },
  };
}

export function resolveInboxDecision(
  state: GameState,
  messageId: string,
  optionId: string
): GameState {
  const pushOrder: PushTier[] = ['opener', 'midcard', 'upper_mid', 'main_event'];
  let next: GameState = {
    ...state,
    roster: state.roster.map((w) => ({ ...w })),
    storylines: state.storylines.map((s) => ({ ...s })),
    factions: (state.factions ?? []).map((f) => ({ ...f })),
  };

  const msg = state.inbox.find((m) => m.id === messageId);
  if (!msg || msg.resolved) return state;

  let note = 'Decision recorded.';
  const target = msg.relatedWrestlerId ? next.roster.find((r) => r.id === msg.relatedWrestlerId) : undefined;

  let ledger = state.ledger;
  const chargeExpense = (amount: number, label: string): boolean => {
    if (next.balance < amount) return false;
    next.balance -= amount;
    ledger = [
      {
        week: state.week,
        label,
        revenue: 0,
        expense: amount,
        net: -amount,
        balanceAfter: next.balance,
      },
      ...ledger,
    ];
    return true;
  };

  if (optionId === 'hype_main') {
    const first = next.storylines.find((s) => s.active);
    if (first) first.heat = clamp(first.heat + 8, 0, 100);
    note = 'Spotlighted the World Title rivalry (+8 heat).';
  } else if (optionId === 'promo_blitz') {
    if (chargeExpense(60000, 'Inbox: Ad Blitz')) {
      next.fanBase += 45000;
      note = 'Launched ad blitz (-$60,000, +45,000 fans).';
    } else {
      note = 'Insufficient budget for ad blitz.';
    }
  } else if (optionId === 'free_shirt') {
    if (chargeExpense(5000, 'Inbox: Fan Merch Pack')) {
      next.fanBase += 5000;
      note = 'Sent free merch packs to front-row fans (-$5,000, +5,000 fans).';
    } else {
      note = 'Insufficient budget for fan merch packs.';
    }
  } else if (optionId === 'ignore_fans') {
    note = 'Brushed off front-row complaints (zero cost · classic heel attitude).';
  } else if (optionId === 'upgrade_catering') {
    if (chargeExpense(12000, 'Inbox: Catering Upgrade')) {
      next.roster = next.roster.map((w) => ({
        ...w,
        morale: clamp(w.morale + 8, 1, 100),
      }));
      note = 'Upgraded backstage catering (-$12,000, +8 morale roster-wide).';
    } else {
      note = 'Insufficient budget to upgrade catering.';
    }
  } else if (optionId === 'tough_love') {
    next.roster = next.roster.map((w) => ({
      ...w,
      morale: clamp(w.morale - 4, 1, 100),
    }));
    note = 'Kept the damp muffins (-4 morale roster-wide · builds grit).';
  } else if (optionId === 'reassure' && target) {
    target.morale = clamp(target.morale + 12, 1, 100);
    note = 'Reassured talent (+12 morale).';
  } else if (optionId === 'firm' && target) {
    target.morale = clamp(target.morale - 6, 1, 100);
    note = 'Held firm on locker-room hierarchy (-6 morale).';
  } else if (optionId === 'grant_push' && target) {
    const idx = pushOrder.indexOf(target.push);
    if (idx < pushOrder.length - 1) target.push = pushOrder[idx + 1];
    target.morale = clamp(target.morale + 14, 1, 100);
    target.popularity = clamp(target.popularity + 3, 1, 100);
    note = `Elevated ${target.name} to ${target.push.replace('_', ' ')} (+14 morale, +3 pop).`;
  } else if (optionId === 'bonus_pay' && target) {
    if (chargeExpense(25000, `Inbox: Talent Bonus (${target.name})`)) {
      target.morale = clamp(target.morale + 12, 1, 100);
      note = `Issued $25,000 bonus to ${target.name} (+12 morale).`;
    } else {
      note = 'Insufficient cash for bonus.';
    }
  } else if (optionId === 'hold_steady' && target) {
    target.morale = clamp(target.morale - 6, 1, 100);
    note = `Asked ${target.name} to stay patient (-6 morale).`;
  } else if (optionId === 'promise_spotlight' && target) {
    target.morale = clamp(target.morale + 12, 1, 100);
    target.momentum = clamp(target.momentum + 4, 1, 100);
    note = `Promised ${target.name} a featured spot (+12 morale, +4 momentum).`;
  } else if (optionId === 'grant_rest' && target) {
    target.resting = true;
    target.morale = clamp(target.morale + 10, 1, 100);
    note = `Gave ${target.name} a paid week off (+10 morale).`;
  } else if (optionId === 'faction_summit' && target) {
    if (chargeExpense(10000, `Inbox: Team Summit (${target.name})`)) {
      target.morale = clamp(target.morale + 8, 1, 100);
      next.factions = (next.factions ?? []).map((f) =>
        f.memberIds.includes(target.id) ? { ...f, chemistry: clamp(f.chemistry + 6, 20, 100) } : f
      );
      note = 'Hosted team summit (-$10,000, +6 faction chemistry, +8 morale).';
    } else {
      note = 'Insufficient budget to host team summit.';
    }
  } else if (optionId === 'tease_split' && target) {
    target.momentum = clamp(target.momentum + 10, 1, 100);
    note = 'Turned backstage friction into TV tension (+10 momentum).';
  } else if (optionId === 'ignore_friction' && target) {
    target.morale = clamp(target.morale - 5, 1, 100);
    note = 'Stayed hands-off on locker-room friction (-5 morale).';
  } else if (optionId === 'grassroots') {
    if (chargeExpense(25000, 'Inbox: Grassroots Fan Event')) {
      next.fanBase += 20000;
      next.prestige = clamp(next.prestige + 3, 1, 100);
      note = 'Hosted fan event (-$25,000, +20,000 fans, +3 prestige).';
    } else {
      note = 'Insufficient budget for grassroots fan event.';
    }
  } else if (optionId === 'stay_lean') {
    note = 'Kept cash reserves untouched.';
  }

  next.ledger = ledger;
  next.inbox = next.inbox.map((m) =>
    m.id === messageId ? { ...m, read: true, resolved: true, resolutionNote: note } : m
  );
  next.lastSavedAt = new Date().toISOString();
  return next;
}
