import {
  BookedSegment,
  Championship,
  ChemistryPair,
  CommentaryBeat,
  CustomMatchType,
  Faction,
  FinishType,
  GameState,
  MatchType,
  PairHistoryEntry,
  RatingFactor,
  RoadAgentFocus,
  SegmentResult,
  ShowCalendarEntry,
  ShowFinancials,
  Storyline,
  TacticalCallId,
  TacticalCallOption,
  Wrestler,
} from './types';
import { PROMO_TYPE_META } from './catalog';
import { getStalenessCheck } from './history';
import { getSegmentFactionBonus } from './factions';
import { getCrowdReaction } from './deals';
import { evaluateStyleMatchup } from './chemistry';

export const MATCH_TYPE_META: Record<
  MatchType,
  { label: string; minParticipants: number; maxParticipants: number; heatBonus: number; injuryMult: number; sweetSpotMin: number }
> = {
  singles: { label: 'Singles Match', minParticipants: 2, maxParticipants: 2, heatBonus: 0, injuryMult: 1.0, sweetSpotMin: 12 },
  tag: { label: 'Tag Team Match', minParticipants: 4, maxParticipants: 4, heatBonus: 2, injuryMult: 0.9, sweetSpotMin: 14 },
  six_man_tag: { label: 'Six-Man Tag', minParticipants: 6, maxParticipants: 6, heatBonus: 4, injuryMult: 0.95, sweetSpotMin: 16 },
  triple_threat: { label: 'Triple Threat', minParticipants: 3, maxParticipants: 3, heatBonus: 4, injuryMult: 1.15, sweetSpotMin: 15 },
  fatal_four_way: { label: 'Fatal Four-Way', minParticipants: 4, maxParticipants: 4, heatBonus: 5, injuryMult: 1.25, sweetSpotMin: 16 },
  no_dq: { label: 'No Disqualification', minParticipants: 2, maxParticipants: 4, heatBonus: 6, injuryMult: 1.55, sweetSpotMin: 16 },
  submission_match: { label: 'Submission Match', minParticipants: 2, maxParticipants: 2, heatBonus: 5, injuryMult: 1.15, sweetSpotMin: 17 },
  two_out_of_three: { label: '2-out-of-3 Falls', minParticipants: 2, maxParticipants: 2, heatBonus: 7, injuryMult: 1.3, sweetSpotMin: 22 },
  last_man_standing: { label: 'Last Man Standing', minParticipants: 2, maxParticipants: 2, heatBonus: 8, injuryMult: 1.65, sweetSpotMin: 18 },
  i_quit: { label: 'I Quit Match', minParticipants: 2, maxParticipants: 2, heatBonus: 8, injuryMult: 1.6, sweetSpotMin: 19 },
  ladder: { label: 'Ladder Match', minParticipants: 2, maxParticipants: 4, heatBonus: 8, injuryMult: 1.75, sweetSpotMin: 18 },
  tlc: { label: 'Tables, Ladders & Chairs', minParticipants: 2, maxParticipants: 4, heatBonus: 10, injuryMult: 1.95, sweetSpotMin: 20 },
  steel_cage: { label: 'Steel Cage', minParticipants: 2, maxParticipants: 2, heatBonus: 7, injuryMult: 1.5, sweetSpotMin: 17 },
  elimination_chamber: { label: 'Elimination Chamber', minParticipants: 6, maxParticipants: 6, heatBonus: 11, injuryMult: 1.8, sweetSpotMin: 28 },
  battle_royal: { label: 'Battle Royal', minParticipants: 6, maxParticipants: 6, heatBonus: 5, injuryMult: 1.0, sweetSpotMin: 18 },
  iron_man: { label: 'Iron Man', minParticipants: 2, maxParticipants: 2, heatBonus: 6, injuryMult: 1.35, sweetSpotMin: 26 },
};

export interface ResolvedMatchMeta {
  label: string;
  minParticipants: number;
  maxParticipants: number;
  heatBonus: number;
  injuryMult: number;
  sweetSpotMin: number;
  isCustom?: boolean;
}

export function resolveMatchMeta(
  segment: Pick<BookedSegment | SegmentResult, 'matchType' | 'customMatchTypeId'>,
  customMatchTypes?: CustomMatchType[]
): ResolvedMatchMeta {
  if (segment.customMatchTypeId && customMatchTypes && customMatchTypes.length > 0) {
    const custom = customMatchTypes.find((c) => c.id === segment.customMatchTypeId);
    if (custom) {
      return {
        label: custom.label,
        minParticipants: custom.minParticipants,
        maxParticipants: custom.maxParticipants,
        heatBonus: custom.heatBonus,
        injuryMult: custom.injuryMult,
        sweetSpotMin: custom.sweetSpotMin,
        isCustom: true,
      };
    }
  }
  return MATCH_TYPE_META[segment.matchType] ?? MATCH_TYPE_META.singles;
}

export const FINISH_META: Record<FinishType, { label: string; ratingDelta: number; loserProtection: number }> = {
  clean_pin: { label: 'Clean Pinfall', ratingDelta: 4, loserProtection: 0 },
  submission: { label: 'Submission', ratingDelta: 5, loserProtection: 0.1 },
  roll_up: { label: 'Flash Roll-Up', ratingDelta: -2, loserProtection: 0.45 },
  interference: { label: 'Interference', ratingDelta: -5, loserProtection: 0.65 },
  dq: { label: 'Disqualification', ratingDelta: -10, loserProtection: 0.75 },
  countout: { label: 'Countout', ratingDelta: -8, loserProtection: 0.7 },
};

export const ROAD_AGENT_META: Record<RoadAgentFocus, { label: string; note: string }> = {
  balanced: { label: 'Balanced', note: 'Steady pacing with even crowd flow' },
  workrate: { label: 'All-Out Workrate', note: 'Boosts ring rating; adds extra fatigue' },
  storytelling: { label: 'Storytelling Focus', note: 'Relies on psychology and rivalry heat' },
  crowd_pleaser: { label: 'Crowd Pleaser', note: 'Favors charisma, high spots, and pops' },
  protect_loser: { label: 'Protect Loser', note: 'Softens momentum drop on the losing side' },
};

export const TACTICAL_CALLS: TacticalCallOption[] = [
  {
    id: 'call_high_spot',
    label: 'Call High Spot',
    effectSummary: '+0.25★ potential · +10 heat · higher fatigue/risk',
    ratingDelta: 5,
    heatDelta: 10,
    fatigueDelta: 5,
    injuryRiskDelta: 0.04,
    timeDelta: 1,
  },
  {
    id: 'slow_pace',
    label: 'Slow the Pace',
    effectSummary: 'Protects tired talent · calmer crowd',
    ratingDelta: 1,
    heatDelta: -4,
    fatigueDelta: -4,
    injuryRiskDelta: -0.02,
    timeDelta: 2,
  },
  {
    id: 'crowd_work',
    label: 'Work the Crowd',
    effectSummary: '+8 crowd heat · plays to charisma',
    ratingDelta: 3,
    heatDelta: 8,
    fatigueDelta: 1,
    injuryRiskDelta: 0,
    timeDelta: 1,
  },
  {
    id: 'steal_finish',
    label: 'Steal a False Finish',
    effectSummary: '+6 drama & rating surge near the bell',
    ratingDelta: 6,
    heatDelta: 12,
    fatigueDelta: 3,
    injuryRiskDelta: 0.01,
    timeDelta: 2,
  },
  {
    id: 'go_home_early',
    label: 'Go Home Early',
    effectSummary: 'Cuts 3 min · lowers injury risk · slight rating dip',
    ratingDelta: -4,
    heatDelta: -6,
    fatigueDelta: -5,
    injuryRiskDelta: -0.03,
    timeDelta: -3,
  },
];

export function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function roundToQuarterStar(rawScore0to100: number): number {
  // Maps 0-100 quality score cleanly into 0.5 to 5.25 star range (challenging curve)
  const stars = clamp(rawScore0to100 / 20.0, 0.5, 5.25);
  return Math.round(stars * 4) / 4;
}

export function getInRingRating(w: Wrestler): number {
  const a = w.attributes;
  const topTwo = [a.technical, a.brawling, a.highFlying].sort((x, y) => y - x);
  return Math.round(a.psychology * 0.34 + topTwo[0] * 0.3 + topTwo[1] * 0.2 + a.stamina * 0.16);
}

export function getEntertainmentRating(w: Wrestler): number {
  const a = w.attributes;
  return Math.round(a.micSkills * 0.45 + a.charisma * 0.4 + w.popularity * 0.15);
}

export function getOverallRating(w: Wrestler): number {
  const ring = getInRingRating(w);
  const ent = getEntertainmentRating(w);
  return Math.round(ring * 0.55 + ent * 0.3 + w.popularity * 0.15);
}

export function getStarQuality(w: Wrestler): number {
  return Math.round((getOverallRating(w) / 20) * 2) / 2;
}

export function lookupChemistry(chemistry: ChemistryPair[], ids: string[]): { value: number; notes: string[] } {
  let total = 0;
  const notes: string[] = [];
  for (let i = 0; i < ids.length; i++) {
    for (let j = i + 1; j < ids.length; j++) {
      const pair = chemistry.find(
        (c) => (c.a === ids[i] && c.b === ids[j]) || (c.a === ids[j] && c.b === ids[i])
      );
      if (pair) {
        total += pair.value;
        const effective = Math.round(pair.value * 0.42 * 10) / 10;
        notes.push(`${pair.label} (${effective > 0 ? '+' : ''}${effective.toFixed(1)})`);
      }
    }
  }
  return { value: clamp(total, -14, 14), notes };
}

export function calculateMatchScore(
  segment: BookedSegment,
  participants: Wrestler[],
  storyline: Storyline | null,
  championship: Championship | null,
  chemistry: ChemistryPair[],
  tacticalCalls: TacticalCallId[] = [],
  isPpv = false,
  options?: {
    pairHistory?: Record<string, PairHistoryEntry>;
    currentWeek?: number;
    customMatchTypes?: CustomMatchType[];
    factions?: Faction[];
  }
): {
  score: number;
  stars: number;
  crowdHeat: number;
  notes: string[];
  ratingBreakdown: RatingFactor[];
  isStale?: boolean;
  isBlowoff?: boolean;
} {
  if (participants.length === 0) {
    return {
      score: 20,
      stars: 1.0,
      crowdHeat: 25,
      notes: ['No participants booked'],
      ratingBreakdown: [],
    };
  }

  const notes: string[] = [];
  const breakdown: RatingFactor[] = [];
  const addFactor = (label: string, delta: number) => {
    const rounded = Math.round(delta * 10) / 10;
    if (Math.abs(rounded) < 0.2) return;
    breakdown.push({ label, delta: rounded, tone: rounded > 0 ? 'pos' : 'neg' });
  };

  const ringScores = participants.map((w) => getInRingRating(w));
  const avgRing = ringScores.reduce((a, b) => a + b, 0) / ringScores.length;
  const minRing = Math.min(...ringScores);
  const avgPop = participants.reduce((a, w) => a + w.popularity, 0) / participants.length;
  const avgCharisma = participants.reduce((a, w) => a + w.attributes.charisma, 0) / participants.length;
  const avgPsych = participants.reduce((a, w) => a + w.attributes.psychology, 0) / participants.length;
  const avgCondition = participants.reduce((a, w) => a + w.condition, 0) / participants.length;
  const avgMomentum = participants.reduce((a, w) => a + w.momentum, 0) / participants.length;

  // Base quality: workrate weighted with weakest-link drag (tougher baseline so cold TV matches need heat & build)
  let score = (avgRing * 0.56 + minRing * 0.14 + avgPop * 0.18 + avgMomentum * 0.12) * 0.72;
  breakdown.push({ label: 'Talent & Momentum Base', delta: Math.round(score * 10) / 10, tone: 'neutral' });

  // Road agent focus
  if (segment.roadAgentFocus === 'workrate') {
    const d = (avgRing - 72) * 0.18;
    score += d;
    addFactor('Workrate Focus', d);
    notes.push('All-out workrate tempo');
  } else if (segment.roadAgentFocus === 'storytelling') {
    const d = (avgPsych - 70) * 0.2 + (storyline ? storyline.heat * 0.06 : 0);
    score += d;
    addFactor('Storytelling Focus', d);
    notes.push('Story-first psychology');
  } else if (segment.roadAgentFocus === 'crowd_pleaser') {
    const d = (avgCharisma - 70) * 0.18 + 2.0;
    score += d;
    addFactor('Crowd-Pleasing Pacing', d);
    notes.push('Crowd-pleasing pacing');
  } else if (segment.roadAgentFocus === 'protect_loser') {
    score -= 2;
    addFactor('Protect Loser', -2);
    notes.push('Conservative booking to protect loser');
  }

  // Match type stipulation bonus (supports custom match templates)
  const matchMeta = resolveMatchMeta(segment, options?.customMatchTypes);
  const stipDelta = matchMeta.heatBonus * 0.55;
  score += stipDelta;
  addFactor(matchMeta.label, stipDelta);
  if (matchMeta.heatBonus >= 6 || matchMeta.isCustom) {
    notes.push(`${matchMeta.label} spectacle boost`);
  }

  // Finish modifier
  const finishMeta = FINISH_META[segment.finish];
  const finishDelta = finishMeta.ratingDelta * 0.7;
  score += finishDelta;
  addFactor(finishMeta.label, finishDelta);
  if (finishMeta.ratingDelta <= -5) {
    notes.push(`Cheap finish dampened crowd (${finishMeta.label})`);
  }

  // Determine big-show blowoff eligibility
  const currentWeek = options?.currentWeek;
  const isBlowoff = Boolean(
    storyline &&
      storyline.active &&
      (isPpv || (currentWeek !== undefined && currentWeek >= storyline.targetBlowoffWeek)) &&
      storyline.segmentsRun >= 2
  );

  // Storyline heat bonus & big-show blowoff payoff
  let blowoffHeatBoost = 0;
  if (storyline && storyline.active) {
    const heatBoost = storyline.heat * 0.08 + storyline.intensity * 1.2;
    score += heatBoost;
    addFactor('Storyline Heat', heatBoost);
    notes.push(`Rivalry heat bonus (${storyline.heat}/100)`);
    if (isBlowoff) {
      const payoff = clamp(7 + Math.min(3, storyline.segmentsRun - 2) + storyline.heat * 0.025, 7, 12);
      score += payoff;
      blowoffHeatBoost = 12;
      addFactor('Big-Show Blowoff', payoff);
      notes.push(`Big-show blowoff payoff (+${payoff.toFixed(1)})`);
    }
  }

  // Stale rematch penalty / long-awaited grudge boost
  let stalenessHeatDelta = 0;
  let isStale = false;
  if (options?.pairHistory && currentWeek !== undefined) {
    const stale = getStalenessCheck(
      options.pairHistory,
      participants.map((w) => w.id),
      currentWeek,
      isBlowoff
    );
    isStale = stale.isStale;
    if (stale.ratingPenalty > 0) {
      score -= stale.ratingPenalty;
      stalenessHeatDelta -= stale.heatPenalty;
      addFactor('Stale Rematch', -stale.ratingPenalty);
      if (stale.note) notes.push(stale.note);
    } else if (stale.grudgeBonus > 0) {
      score += stale.grudgeBonus;
      stalenessHeatDelta += stale.grudgeBonus * 2;
      addFactor('Long-Awaited Grudge', stale.grudgeBonus);
      if (stale.note) notes.push(stale.note);
    }
  }

  // Championship stake
  if (championship) {
    const champBoost = championship.prestige * 0.055;
    score += champBoost;
    addFactor('Championship Stakes', champBoost);
    notes.push(`Title match stakes (+${champBoost.toFixed(1)})`);
  }

  // Chemistry
  const chem = lookupChemistry(chemistry, participants.map((w) => w.id));
  const chemDelta = chem.value * 0.42;
  score += chemDelta;
  addFactor('In-Ring Chemistry', chemDelta);
  notes.push(...chem.notes);

  // Style matchup synergy
  const styleMatchup = evaluateStyleMatchup(participants);
  if (styleMatchup && Math.abs(styleMatchup.bonus) >= 0.4) {
    score += styleMatchup.bonus;
    addFactor(`Style: ${styleMatchup.label}`, styleMatchup.bonus);
    if (styleMatchup.bonus >= 2.8) {
      notes.push(`${styleMatchup.label} style synergy (+${styleMatchup.bonus.toFixed(1)})`);
    } else if (styleMatchup.bonus < 0) {
      notes.push(`${styleMatchup.label} pacing friction (${styleMatchup.bonus.toFixed(1)})`);
    }
  }

  // Persistent tag-team / faction synergy & manager ringside bonus
  const facBonus = getSegmentFactionBonus(options?.factions, participants.map((w) => w.id), false);
  if (facBonus.ratingBonus > 0) {
    score += facBonus.ratingBonus;
    addFactor(facBonus.managerLabel ? 'Team & Manager' : 'Unit Synergy', facBonus.ratingBonus);
    notes.push(...facBonus.notes);
  }

  // Face vs Heel dynamic & crowd reaction alignment check
  const hasFace = participants.some((w) => w.alignment === 'face');
  const hasHeel = participants.some((w) => w.alignment === 'heel');
  if (hasFace && hasHeel) {
    score += 2.6;
    addFactor('Face vs. Heel', 2.6);
  } else {
    score -= 3.5;
    addFactor('Same Alignment', -3.5);
    notes.push('Same-alignment crowd disconnect');
  }

  const disconnected = participants.filter((w) => {
    const r = getCrowdReaction(w);
    return (w.alignment === 'face' && r < -15) || (w.alignment === 'heel' && r > 15);
  });
  if (disconnected.length > 0) {
    score -= 2.5;
    addFactor('Reaction Disconnect', -2.5);
    notes.push(`Crowd rejecting ${disconnected[0].name}'s current role`);
  }

  if (segment.isCashIn) {
    score += 5;
    addFactor('Briefcase Cash-In Shock', 5);
    notes.push('Impromptu Money in the Bank Cash-In eruption');
  }

  if (segment.turnWrestlerIds && segment.turnWrestlerIds.length > 0) {
    score += 4.5;
    addFactor('Shocking Turn Swirl', 4.5);
    notes.push('Post-match alignment turn shook the arena');
  }

  // Fatigue drag
  if (avgCondition < 80) {
    const penalty = (80 - avgCondition) * 0.34;
    score -= penalty;
    addFactor('Fatigue Drag', -penalty);
    notes.push(`Fatigue slowed execution (-${penalty.toFixed(1)})`);
  }

  // Runtime sweet spot check
  const diff = segment.plannedMinutes - matchMeta.sweetSpotMin;
  if (diff < -6) {
    score -= 6;
    addFactor('Rushed Runtime', -6);
    notes.push('Rushed match runtime');
  } else if (diff > 10 && avgPsych < 80) {
    score -= 5;
    addFactor('Overlong Pacing', -5);
    notes.push('Dragged without ring psychology');
  } else if (segment.plannedMinutes >= 18 && avgPsych >= 84) {
    score += 2.5;
    addFactor('Epic Pacing', 2.5);
    notes.push('Epic pacing unlocked by psychology');
  }

  // Main event / PPV atmosphere
  if (segment.isMainEvent) {
    score += 2.2;
    addFactor('Main Event Slot', 2.2);
  }
  if (isPpv) {
    score += 3.5;
    addFactor('PPV Atmosphere', 3.5);
  }

  // Live tactical producer calls
  let heatBonus =
    facBonus.heatBonus +
    (segment.isCashIn ? 14 : 0) +
    (segment.turnWrestlerIds && segment.turnWrestlerIds.length > 0 ? 12 : 0);
  let callDelta = 0;
  for (const callId of tacticalCalls) {
    const opt = TACTICAL_CALLS.find((c) => c.id === callId);
    if (opt) {
      callDelta += opt.ratingDelta * 0.7;
      heatBonus += opt.heatDelta;
    }
  }
  if (callDelta !== 0) {
    score += callDelta;
    addFactor('Producer Audibles', callDelta);
  }

  const finalScore = clamp(Math.round(score), 18, 102);
  const crowdHeat = clamp(
    Math.round(
      avgPop * 0.44 +
        (storyline ? storyline.heat * 0.28 : 8) +
        matchMeta.heatBonus * 1.4 +
        heatBonus +
        blowoffHeatBoost +
        stalenessHeatDelta +
        (isPpv ? 8 : 0)
    ),
    22,
    100
  );

  return {
    score: finalScore,
    stars: roundToQuarterStar(finalScore),
    crowdHeat,
    notes,
    ratingBreakdown: breakdown,
    isStale,
    isBlowoff,
  };
}

export function calculatePromoScore(
  segment: BookedSegment,
  participants: Wrestler[],
  storyline: Storyline | null,
  tacticalCalls: TacticalCallId[] = [],
  isPpv = false,
  factions?: Faction[]
): { score: number; stars: number; crowdHeat: number; notes: string[]; ratingBreakdown: RatingFactor[] } {
  if (participants.length === 0) {
    return { score: 25, stars: 1.25, crowdHeat: 30, notes: ['No speakers assigned'], ratingBreakdown: [] };
  }

  const promoKey = segment.promoType ?? 'in_ring_confrontation';
  const promoMeta = PROMO_TYPE_META[promoKey];
  const notes: string[] = [promoMeta.label];
  const breakdown: RatingFactor[] = [];
  const addFactor = (label: string, delta: number) => {
    const rounded = Math.round(delta * 10) / 10;
    if (Math.abs(rounded) < 0.2) return;
    breakdown.push({ label, delta: rounded, tone: rounded > 0 ? 'pos' : 'neg' });
  };

  const entScores = participants.map((w) =>
    Math.round(
      w.attributes.micSkills * promoMeta.micWeight +
        w.attributes.charisma * promoMeta.charismaWeight +
        w.popularity * (1 - promoMeta.micWeight - promoMeta.charismaWeight)
    )
  );
  const avgEnt = entScores.reduce((a, b) => a + b, 0) / entScores.length;
  const maxCharisma = Math.max(...participants.map((w) => w.attributes.charisma));

  const baseScore = (avgEnt * 0.72 + maxCharisma * 0.22) * 0.68;
  breakdown.push({ label: 'Mic & Charisma Base', delta: Math.round(baseScore * 10) / 10, tone: 'neutral' });
  let score = baseScore + promoMeta.ratingDelta * 0.65;
  addFactor(promoMeta.label, promoMeta.ratingDelta * 0.65);

  if (promoKey === 'pipebomb') {
    const topMic = Math.max(...participants.map((w) => w.attributes.micSkills));
    if (topMic >= 86) {
      score += 4;
      addFactor('Elite Mic Clinic', 4);
      notes.push('Elite mic clinic blew the roof off');
    } else if (topMic < 72) {
      score -= 6;
      addFactor('Flat Delivery', -6);
      notes.push('Unscripted delivery fell flat');
    }
  }

  if (promoKey === 'video_package') {
    score += 2;
    addFactor('Production Polish', 2);
    notes.push('Zero fatigue broadcast production');
  }

  if (storyline && storyline.active) {
    const d = storyline.heat * 0.1 + promoMeta.storylineHeatBonus * 0.35;
    score += d;
    addFactor('Storyline Tie-In', d);
    notes.push(`Advances ${storyline.title}`);
  }

  // Manager / faction promo synergy
  const facBonus = getSegmentFactionBonus(factions, participants.map((w) => w.id), true);
  if (facBonus.ratingBonus > 0) {
    score += facBonus.ratingBonus;
    addFactor(facBonus.managerLabel ? 'Manager & Faction' : 'Faction Presence', facBonus.ratingBonus);
    notes.push(...facBonus.notes);
  }

  if (participants.length >= 2) {
    const hasFace = participants.some((w) => w.alignment === 'face');
    const hasHeel = participants.some((w) => w.alignment === 'heel');
    if (hasFace && hasHeel) {
      score += 4.5;
      addFactor('Face vs. Heel Banter', 4.5);
      notes.push('Heated face-off banter');
    }
  }

  if (segment.turnWrestlerIds && segment.turnWrestlerIds.length > 0) {
    score += 5.5;
    addFactor('Shocking Turn Swirl', 5.5);
    notes.push('Live alignment turn floored the arena');
  }

  const diff = segment.plannedMinutes - promoMeta.sweetSpotMin;
  if (diff > 7) {
    score -= 6;
    addFactor('Overlong Segment', -6);
    notes.push('Segment ran slightly long');
  } else if (diff < -5) {
    score -= 4;
    addFactor('Too Brief', -4);
    notes.push('Too brief to land the hook');
  }

  if (isPpv) {
    score += 2;
    addFactor('PPV Spotlight', 2);
  }

  let heatBonus =
    promoMeta.heatBonus +
    facBonus.heatBonus +
    (segment.turnWrestlerIds && segment.turnWrestlerIds.length > 0 ? 14 : 0);
  let callDelta = 0;
  for (const callId of tacticalCalls) {
    const opt = TACTICAL_CALLS.find((c) => c.id === callId);
    if (opt) {
      callDelta += opt.ratingDelta * 0.7;
      heatBonus += opt.heatDelta;
    }
  }
  if (callDelta !== 0) {
    score += callDelta;
    addFactor('Producer Audibles', callDelta);
  }

  const finalScore = clamp(Math.round(score), 20, 98);
  const crowdHeat = clamp(Math.round(finalScore * 0.76 + heatBonus), 24, 100);

  return {
    score: finalScore,
    stars: roundToQuarterStar(finalScore),
    crowdHeat,
    notes,
    ratingBreakdown: breakdown,
  };
}

export function applyExecutionVariance(
  base: {
    score: number;
    stars: number;
    crowdHeat: number;
    notes: string[];
    ratingBreakdown: RatingFactor[];
  },
  segment: BookedSegment,
  participants: Wrestler[],
  rng: () => number = Math.random
): {
  score: number;
  stars: number;
  crowdHeat: number;
  notes: string[];
  ratingBreakdown: RatingFactor[];
  varianceDelta: number;
  varianceNote?: string;
} {
  if (participants.length === 0) {
    return { ...base, varianceDelta: 0 };
  }
  const avgSafety = participants.reduce((a, w) => a + w.attributes.safety, 0) / participants.length;
  const avgPsych = participants.reduce((a, w) => a + w.attributes.psychology, 0) / participants.length;
  const roll = rng();

  let delta = 0;
  let heatDelta = 0;
  let varianceNote: string | undefined;

  if (roll < 0.13) {
    delta = 6 + Math.round(rng() * 3);
    heatDelta = 8;
    varianceNote =
      segment.type === 'promo'
        ? 'Magic on the Mic: Crowd ate up every single word!'
        : 'Showstealer Chemistry Surge: Unexpected classic unfolding live!';
  } else if (roll < 0.28) {
    delta = 3;
    heatDelta = 4;
    varianceNote = 'Sharp Execution: Crisp timing lifted the arena.';
  } else if (roll < 0.72) {
    delta = Math.round((rng() - 0.5) * 3); // -1..+1 minor fluctuation
    heatDelta = delta * 2;
  } else if (roll < 0.87) {
    delta = -4;
    heatDelta = -4;
    varianceNote =
      segment.type === 'promo'
        ? 'Restless Crowd: Audience briefly distracted during exchange.'
        : 'Timing Lull: Pacing dipped slightly mid-contest.';
  } else {
    const botchMitigation = avgSafety >= 90 && avgPsych >= 88 ? 2 : 0;
    delta = -7 + botchMitigation;
    heatDelta = -7;
    varianceNote =
      segment.type === 'promo'
        ? 'Dropped Cue: Awkward beat slowed the mic confrontation.'
        : 'Botched Spot / Flat Crowd: Clunky sequence cost momentum.';
  }

  const nextScore = clamp(base.score + delta, 14, 102);
  const nextHeat = clamp(base.crowdHeat + heatDelta, 18, 100);
  const nextBreakdown = [...base.ratingBreakdown];
  if (Math.abs(delta) >= 2) {
    nextBreakdown.push({
      label: varianceNote ? varianceNote.split(':')[0] : 'Live Execution Swing',
      delta,
      tone: delta > 0 ? 'pos' : 'neg',
    });
  }

  return {
    score: nextScore,
    stars: roundToQuarterStar(nextScore),
    crowdHeat: nextHeat,
    notes: varianceNote ? [...base.notes, varianceNote] : [...base.notes],
    ratingBreakdown: nextBreakdown,
    varianceDelta: delta,
    varianceNote,
  };
}

export function buildCommentaryBeats(
  segment: BookedSegment,
  participants: Wrestler[],
  winnerIds: string[],
  targetHeat: number,
  tacticalCalls: TacticalCallId[] = [],
  customMatchTypes?: CustomMatchType[]
): CommentaryBeat[] {
  const mins = Math.max(4, segment.plannedMinutes);
  const names = participants.map((w) => w.name);
  const lead = participants[0];
  const opp = participants[1] ?? participants[0];
  const winner = participants.find((w) => winnerIds.includes(w.id)) ?? lead;
  const loser = participants.find((w) => !winnerIds.includes(w.id)) ?? opp;

  if (segment.type === 'promo') {
    const promoKey = segment.promoType ?? 'in_ring_confrontation';
    const startHeat = clamp(targetHeat - 18, 25, 85);
    const openMap: Record<string, string> = {
      contract_signing: `Black-draped table is set center ring with officials flanking ${lead?.name ?? 'the talent'} and ${opp.name} for the official signing.`,
      backstage_ambush: `Cameras sprint into the loading dock as ${lead?.name ?? 'the attacker'} blindsides ${opp.name} near the production crates!`,
      open_challenge: `${lead?.name ?? 'Talent'} marches out with an open microphone, daring anyone in the locker room to step up tonight.`,
      championship_ceremony: `Championship podium and red velvet carpet line the canvas for ${lead?.name ?? 'the champion'}'s ceremony.`,
      pipebomb: `${lead?.name ?? 'Talent'} sits cross-legged on the ramp with a live mic — no script, no safety net.`,
      sit_down_interview: `The broadcast cuts to a quiet studio sit-down with ${lead?.name ?? 'the competitor'} reflecting on the road ahead.`,
      video_package: `Dramatic slow-motion highlights and thunderous drums roll across the arena video wall.`,
      faction_formation: `House lights dim as ${lead?.name ?? 'the leader'} gestures toward the ramp flanked by new allies.`,
      announcement: `A hushed arena rises as ${lead?.name ?? 'the star'} steps to center ring to deliver a major career announcement.`,
      in_ring_confrontation: `${lead?.name ?? 'Talent'} steps into the spotlight with a sharp microphone check as the arena settles.`,
    };
    const midMap: Record<string, string> = {
      contract_signing: `${opp.name} slams the leather folder onto the table and signs furiously — glaring dead into ${lead?.name}'s eyes.`,
      backstage_ambush: `Security finally scrambles in to separate the brawl after ${lead?.name} drives ${opp.name} into a steel road case.`,
      open_challenge: `${opp.name} answers the call as the crowd pops off its feet in surprise.`,
      championship_ceremony: `${opp.name} crashes the ceremony, hoisting a replica gaze toward the championship banner.`,
      pipebomb: `${lead?.name} tears into management and every doubter backstage — the live crowd hangs on every syllable.`,
      sit_down_interview: `${lead?.name} drops the bravado for a candid confession that pulls the entire audience in.`,
      video_package: `Archival rivalry footage builds toward the decisive clash as fans buzz across the arena.`,
      faction_formation: `The newly minted alliance raises hands together under blinding spotlights, putting the locker room on notice.`,
      announcement: `${lead?.name} reveals the bombshell news, drawing a massive emotional reaction from ringside.`,
      in_ring_confrontation:
        participants.length >= 2
          ? `${opp.name} interrupts down the ramp, trading fierce barbs face-to-face.`
          : `${lead?.name ?? 'Talent'} cuts straight into the heart of the rivalry, drawing vocal crowd chants.`,
    };
    const closeMap: Record<string, string> = {
      contract_signing: `${winner?.name ?? 'Talent'} flips the signing table aside as security floods the ring — the brawl builds massive heat!`,
      backstage_ambush: `Medical staff rushes to check the wreckage as ${winner?.name ?? 'the attacker'} stalks off laughing.`,
      video_package: `The vignette fades to black on the event logo while the crowd erupts in anticipation.`,
    };

    const beats: CommentaryBeat[] = [
      { minute: 1, crowdHeat: startHeat, text: openMap[promoKey] ?? openMap.in_ring_confrontation, tag: 'open' },
      { minute: Math.max(2, Math.round(mins * 0.45)), crowdHeat: clamp(startHeat + 10, 30, 96), text: midMap[promoKey] ?? midMap.in_ring_confrontation, tag: 'promo' },
    ];
    if (tacticalCalls.includes('crowd_work')) {
      beats.push({
        minute: Math.round(mins * 0.7),
        crowdHeat: clamp(targetHeat + 2, 40, 100),
        text: 'Producer cue landed: both competitors pause to soak in the thunderous arena roar.',
        tag: 'call',
      });
    }
    beats.push({
      minute: mins,
      crowdHeat: targetHeat,
      text: closeMap[promoKey] ?? `${winner?.name ?? 'Talent'} drops the mic line of the night to close the segment on fire.`,
      tag: 'finish',
    });
    return beats;
  }

  const startHeat = clamp(targetHeat - 24, 24, 78);
  const stipFlavor: Record<string, string> = {
    tlc: `Steel chairs, wooden tables, and towering ladders ring the apron as chaos erupts immediately.`,
    elimination_chamber: `Heavy chain-link locks shut — six competitors stare through the steel pods.`,
    battle_royal: `All six competitors jockey for position near the ropes as eliminations loom.`,
    last_man_standing: `The referee warns both athletes there are no pinfalls — only the ten-count matters.`,
    i_quit: `Ring announcer hands the live microphone to the official — one competitor must utter the two words.`,
    two_out_of_three: `Two falls are required tonight, turning this into a true test of conditioning and strategy.`,
    submission_match: `No pinfalls allowed; joints and tendons will be pushed to the snapping point.`,
    six_man_tag: `Six competitors split the corners cleanly, promising breakneck hot tags and multi-man anarchy.`,
  };

  const matchLabel = resolveMatchMeta(segment, customMatchTypes).label;
  const beats: CommentaryBeat[] = [
    {
      minute: 1,
      crowdHeat: startHeat,
      text: `Bell rings for ${matchLabel}: ${names.join(' vs. ')}.`,
      tag: 'open',
    },
    {
      minute: Math.max(2, Math.round(mins * 0.3)),
      crowdHeat: clamp(startHeat + 8, 28, 92),
      text:
        stipFlavor[segment.matchType] ??
        `${lead?.name ?? 'Competitor'} and ${opp.name} trade crisp opening sequences and establish control.`,
      tag: 'exchange',
    },
  ];

  if (tacticalCalls.includes('slow_pace')) {
    beats.push({
      minute: Math.round(mins * 0.45),
      crowdHeat: clamp(startHeat + 5, 25, 88),
      text: 'Referee signals a deliberate breather hold as both wrestlers reset their stamina.',
      tag: 'call',
    });
  }

  if (tacticalCalls.includes('call_high_spot')) {
    beats.push({
      minute: Math.round(mins * 0.62),
      crowdHeat: clamp(targetHeat - 4, 45, 99),
      text: `Explosive turning point! A daring high spot sends the front row leaping to their feet.`,
      tag: 'call',
    });
  }

  beats.push({
    minute: Math.round(mins * 0.78),
    crowdHeat: clamp(targetHeat - 2, 40, 99),
    text: `Huge near-fall at 2.9! ${loser?.name ?? 'Opponent'} narrowly escapes defeat as the crowd erupts.`,
    tag: 'nearfall',
  });

  if (tacticalCalls.includes('steal_finish')) {
    beats.push({
      minute: Math.max(mins - 2, Math.round(mins * 0.88)),
      crowdHeat: clamp(targetHeat + 2, 50, 100),
      text: 'Back-to-back reversal sequence! The arena is completely unglued heading into the climax.',
      tag: 'call',
    });
  }

  const finishLine =
    segment.matchType === 'i_quit'
      ? `${loser?.name} screams "I QUIT!" into the mic as ${winner?.name} stands tall!`
      : segment.matchType === 'last_man_standing'
      ? `Referee hits ten on the floor — ${loser?.name} cannot answer the count, giving ${winner?.name} victory!`
      : segment.matchType === 'ladder' || segment.matchType === 'tlc'
      ? `${winner?.name} climbs the final rung through the wreckage and claims the prize above the ring!`
      : segment.finish === 'submission'
      ? `${winner?.name} cinches in the hold and forces a desperate tap-out!`
      : segment.finish === 'dq'
      ? `Chaos breaks loose at ringside — referee calls for the bell on a disqualification.`
      : segment.finish === 'interference'
      ? `Outside distraction turns the tide! ${winner?.name} steals the pin while the ref recovers.`
      : segment.finish === 'roll_up'
      ? `${winner?.name} counters into a flash roll-up for a stunned three-count.`
      : segment.finish === 'countout'
      ? `Action spills onto the floor and the official reaches ten — ${winner?.name} wins by countout.`
      : `${winner?.name} nails the ${winner?.finisher ?? 'finisher'} dead center in the ring for the 1-2-3!`;

  beats.push({
    minute: mins,
    crowdHeat: targetHeat,
    text: finishLine,
    tag: 'finish',
  });

  return beats;
}

export function getMerchMultiplier(w: Pick<Wrestler, 'merchFactor'>): number {
  if (typeof w.merchFactor !== 'number' || !Number.isFinite(w.merchFactor) || w.merchFactor <= 0) {
    return 1.0;
  }
  // Support both direct multipliers (~0.5–2.0) and legacy 0–100 custom-wrestler scores
  return w.merchFactor > 5
    ? clamp(w.merchFactor / 65, 0.5, 1.6)
    : clamp(w.merchFactor, 0.5, 2.0);
}

export function calculateShowMetrics(
  show: ShowCalendarEntry,
  segmentResults: SegmentResult[],
  state: GameState
): {
  overallRating: number;
  tvRating: number;
  tvRatingDelta: number;
  attendance: number;
  peakCrowdHeat: number;
  financials: ShowFinancials;
} {
  if (segmentResults.length === 0) {
    const emptyFin: ShowFinancials = {
      gateRevenue: 0,
      merchRevenue: 0,
      broadcastRevenue: 0,
      payrollCost: state.roster.reduce((sum, w) => sum + w.contract.weeklyWage, 0),
      productionCost: show.tier === 'ppv' ? state.promotion.productionCostPpv : state.promotion.productionCostTv,
      otherCost: 0,
      totalRevenue: 0,
      totalCost: 0,
      netProfit: 0,
    };
    emptyFin.totalCost = emptyFin.payrollCost + emptyFin.productionCost;
    emptyFin.netProfit = -emptyFin.totalCost;
    return {
      overallRating: 0.5,
      tvRating: Math.max(0.1, state.tvRating - 0.35),
      tvRatingDelta: -0.35,
      attendance: Math.round(show.capacity * 0.25),
      peakCrowdHeat: 20,
      financials: emptyFin,
    };
  }

  // Weight main event strongly (classic wrestling rule: fans remember the main event)
  const hasExplicitMainEvent = segmentResults.some((s) => s.isMainEvent);
  let weightedSum = 0;
  let weightTotal = 0;
  segmentResults.forEach((seg, idx) => {
    const isMain = hasExplicitMainEvent ? Boolean(seg.isMainEvent) : idx === segmentResults.length - 1;
    const isOpener = idx === 0;
    const weight = isMain ? 2.2 : isOpener ? 1.2 : 1.0;
    weightedSum += seg.rating * weight;
    weightTotal += weight;
  });

  const overallRating = Math.round((weightedSum / weightTotal) * 4) / 4;
  const peakCrowdHeat = Math.max(...segmentResults.map((s) => s.crowdHeatEnd));

  // TV Rating movement calibrated to tougher star scale
  const expectedRating = show.tier === 'ppv' ? 3.55 : 3.05 + (state.prestige - 65) * 0.011;
  const rawDelta = (overallRating - expectedRating) * 0.14 + (peakCrowdHeat - 70) * 0.002;
  const tvRatingDelta = Math.round(clamp(rawDelta, -0.35, 0.35) * 100) / 100;
  const tvRating = Math.round(clamp(state.tvRating + tvRatingDelta, 0.2, 6.5) * 100) / 100;

  // Attendance
  const drawFactor = clamp(0.6 + (state.prestige / 100) * 0.34 + (peakCrowdHeat - 60) * 0.003, 0.45, 1.0);
  const attendance = Math.round((show.capacity * drawFactor) / 25) * 25;

  const difficulty = clamp(state.settings?.budgetDifficulty ?? 1.0, 0.6, 1.5);
  const revScale = 1.2 - 0.2 * difficulty;
  const costScale = 0.8 + 0.2 * difficulty;

  const featuredIds = new Set(segmentResults.flatMap((s) => s.participantIds));
  const merchRoster = state.roster.filter((w) => featuredIds.has(w.id));
  const merchPool = merchRoster.length > 0 ? merchRoster : state.roster;
  const popWeightTotal = merchPool.reduce((sum, w) => sum + Math.max(10, w.popularity), 0);
  const rosterMerchMult =
    popWeightTotal > 0
      ? clamp(
          merchPool.reduce(
            (sum, w) => sum + Math.max(10, w.popularity) * getMerchMultiplier(w),
            0
          ) / popWeightTotal,
          0.5,
          1.8
        )
      : 1.0;

  const ticketMult = show.tier === 'ppv' ? 1.45 : 1.0;
  const gateRevenue = Math.round(attendance * state.promotion.avgTicketPrice * ticketMult * revScale);
  const merchRevenue = Math.round(
    attendance * (show.tier === 'ppv' ? 18 : 11) * (0.85 + overallRating / 10) * rosterMerchMult * revScale
  );
  const activeTvPayout = state.tvDeal ? state.tvDeal.weeklyPayout : state.promotion.broadcastFeePerTv;
  const activePpvPayout = state.tvDeal ? state.tvDeal.ppvBonus : state.promotion.broadcastFeePerPpv;
  const broadcastRevenue = Math.round(
    (show.tier === 'ppv' ? activePpvPayout : activeTvPayout) *
      (0.88 + (tvRating / Math.max(0.5, state.promotion.startingTvRating)) * 0.18) *
      revScale
  );
  const payrollCost = state.roster.reduce((sum, w) => sum + w.contract.weeklyWage, 0);
  const productionCost = Math.round(
    (show.tier === 'ppv' ? state.promotion.productionCostPpv : state.promotion.productionCostTv) * costScale
  );
  const otherCost = Math.round(attendance * 4.5 * costScale); // venue staffing & travel

  const totalRevenue = gateRevenue + merchRevenue + broadcastRevenue;
  const totalCost = payrollCost + productionCost + otherCost;

  return {
    overallRating,
    tvRating,
    tvRatingDelta,
    attendance,
    peakCrowdHeat,
    financials: {
      gateRevenue,
      merchRevenue,
      broadcastRevenue,
      sponsorRevenue: 0,
      payrollCost,
      productionCost,
      otherCost,
      totalRevenue,
      totalCost,
      netProfit: totalRevenue - totalCost,
    },
  };
}
