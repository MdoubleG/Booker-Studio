import {
  BookedSegment,
  ChemistryPair,
  CustomMatchType,
  Faction,
  PairHistoryEntry,
  Storyline,
  Wrestler,
  WrestlingStyle,
} from './types';
import { getStalenessCheck } from './history';
import { getSegmentFactionBonus } from './factions';
import { resolveMatchMeta } from './rating';

export type ChemistryGrade = 'Electric' | 'Strong' | 'Balanced' | 'Flat' | 'Clashing';

export interface StyleMatchupResult {
  bonus: number; // roughly -3 to +4.5
  label: string;
  detail: string;
}

export interface WrestlerFatigueReport {
  wrestlerId: string;
  name: string;
  alignment: Wrestler['alignment'];
  style: WrestlingStyle;
  condition: number;
  stamina: number;
  projectedDrain: number;
  projectedAfter: number;
  status: 'fresh' | 'manageable' | 'taxed' | 'critical' | 'injured';
  warnings: string[];
}

export interface SegmentChemistryReport {
  score: number; // 0-100 intuitive meter
  grade: ChemistryGrade;
  ratingDelta: number; // net rating impact summarized
  styleMatchup: StyleMatchupResult | null;
  alignmentDynamic: 'contrast' | 'same' | 'solo';
  alignmentNote: string;
  storedChemLabel: string | null;
  storedChemDelta: number;
  factionNote: string | null;
  factionDelta: number;
  freshnessStatus: 'fresh' | 'stale' | 'grudge' | 'blowoff';
  freshnessNote: string;
  wrestlers: WrestlerFatigueReport[];
  fatigueWarningCount: number;
  summaryTip: string;
}

export interface CardPacingSlot {
  segmentId: string;
  index: number;
  label: string;
  type: BookedSegment['type'];
  minutes: number;
  intensity: number; // 0-100 crowd energy estimate
  stars: number;
  isStale: boolean;
  isFatigued: boolean;
  isMainEvent: boolean;
}

export interface CardPacingReport {
  slots: CardPacingSlot[];
  avgIntensity: number;
  peakIndex: number;
  crowdBurnoutRisk: boolean;
  weakMainEvent: boolean;
  pacingScore: number; // 0-100
  pacingNote: string;
}

const STYLE_PAIR_SYNERGY: Record<string, StyleMatchupResult> = {
  'High Flyer|Technician': {
    bonus: 3.4,
    label: 'Speed vs. Science',
    detail: 'High-tempo aerial sequences grounded by crisp mat counters.',
  },
  'High Flyer|Powerhouse': {
    bonus: 3.8,
    label: 'David vs. Goliath',
    detail: 'Explosive power catches against daring dives keep the crowd loud.',
  },
  'Brawler|High Flyer': {
    bonus: 2.2,
    label: 'Gritty Clash',
    detail: 'Raw brutality cuts off soaring offense for sharp drama swings.',
  },
  'Striker|Technician': {
    bonus: 3.1,
    label: 'Hard-Hitting Chess',
    detail: 'Stiff strikes and joint manipulation deliver classic big-fight tension.',
  },
  'Brawler|Striker': {
    bonus: 2.6,
    label: 'Bar Fight War',
    detail: 'Relentless forearms, boots, and grit ignite live crowds.',
  },
  'Powerhouse|Technician': {
    bonus: 2.4,
    label: 'Strength vs. Leverage',
    detail: 'Smart targeting of limbs offsets sheer size advantage.',
  },
  'Showman|Technician': {
    bonus: 2.1,
    label: 'Crowd Meets Craft',
    detail: 'Big theatrical moments backed by rock-solid pacing.',
  },
  'Brawler|Showman': {
    bonus: 1.9,
    label: 'Attitude Spectacle',
    detail: 'Taunts and stiff shots create memorable TV storytelling.',
  },
  'Powerhouse|Striker': {
    bonus: 2.5,
    label: 'Heavy Impact Duel',
    detail: 'Every collision sounds like a car crash in the front row.',
  },
  'High Flyer|Showman': {
    bonus: 2.3,
    label: 'Flashy Showcase',
    detail: 'Photogenic spots and crowd interplay pop arena energy.',
  },
  'Powerhouse|Showman': {
    bonus: 1.8,
    label: 'Main Event Aura',
    detail: 'Larger-than-life presence sells marquee drama.',
  },
  'High Flyer|Striker': {
    bonus: 2.9,
    label: 'Lightning Exchange',
    detail: 'Fast kicks and springboards build breathtaking reversals.',
  },
  'Brawler|Powerhouse': {
    bonus: 1.2,
    label: 'Meat-and-Potatoes Brawl',
    detail: 'Heavy physicality, though pacing can drag in longer bouts.',
  },
};

const SAME_STYLE_SYNERGY: Record<WrestlingStyle, StyleMatchupResult> = {
  Technician: {
    bonus: 2.6,
    label: 'Technical Clinic',
    detail: 'Chain wrestling mastery rewards patient, invested audiences.',
  },
  'High Flyer': {
    bonus: 2.2,
    label: 'Aerial Showcase',
    detail: 'Mirror-speed counters thrill, though high-spot risk rises.',
  },
  Striker: {
    bonus: 2.0,
    label: 'Strike Fest',
    detail: 'Back-and-forth stiffness creates rapid crowd pops.',
  },
  Showman: {
    bonus: 0.6,
    label: 'Mirror Theatrics',
    detail: 'Charisma is high, yet fewer physical fireworks in the middle.',
  },
  Brawler: {
    bonus: 0.4,
    label: 'Slobberknocker',
    detail: 'Physical edge, benefits from stipulations or rivalry heat.',
  },
  Powerhouse: {
    bonus: -0.6,
    label: 'Hoss Logjam',
    detail: 'Two titans can look clunky without crisp storytelling or short runtime.',
  },
};

function pairKey(a: WrestlingStyle, b: WrestlingStyle): string {
  return [a, b].sort().join('|');
}

export function evaluateStyleMatchup(participants: Wrestler[]): StyleMatchupResult | null {
  if (participants.length < 2) return null;
  let totalBonus = 0;
  let pairCount = 0;
  let bestPair: StyleMatchupResult | null = null;
  let bestAbs = -1;

  for (let i = 0; i < participants.length; i++) {
    for (let j = i + 1; j < participants.length; j++) {
      const sA = participants[i].style;
      const sB = participants[j].style;
      const res =
        sA === sB
          ? SAME_STYLE_SYNERGY[sA]
          : STYLE_PAIR_SYNERGY[pairKey(sA, sB)] ?? {
              bonus: 0.8,
              label: 'Balanced Mix',
              detail: 'Complementary ring rhythms with solid flow.',
            };
      totalBonus += res.bonus;
      pairCount++;
      if (Math.abs(res.bonus) > bestAbs) {
        bestAbs = Math.abs(res.bonus);
        bestPair = res;
      }
    }
  }

  if (!bestPair || pairCount === 0) return null;
  const avgBonus = Math.round((totalBonus / pairCount) * 10) / 10;
  return {
    bonus: Math.max(-2.5, Math.min(4.2, avgBonus)),
    label: bestPair.label,
    detail: bestPair.detail,
  };
}

export function estimateWrestlerFatigue(
  w: Wrestler,
  segment: BookedSegment,
  currentWeek: number,
  customMatchTypes?: CustomMatchType[],
  timesBookedOnCard = 1
): WrestlerFatigueReport {
  const warnings: string[] = [];
  if (w.injury) {
    return {
      wrestlerId: w.id,
      name: w.name,
      alignment: w.alignment,
      style: w.style,
      condition: w.condition,
      stamina: w.attributes.stamina,
      projectedDrain: 0,
      projectedAfter: w.condition,
      status: 'injured',
      warnings: [`Injured (${w.injury.name}, ${w.injury.weeksRemaining}w out)`],
    };
  }

  const isPromo = segment.type === 'promo';
  const matchMeta = resolveMatchMeta(segment, customMatchTypes);
  const staminaFactor = Math.max(0.65, 1.35 - w.attributes.stamina / 120);
  const workrateMult = segment.roadAgentFocus === 'workrate' ? 1.25 : segment.roadAgentFocus === 'protect_loser' ? 0.85 : 1.0;
  const stipMult = isPromo ? 0.25 : Math.max(0.85, Math.min(1.6, 0.72 + matchMeta.injuryMult * 0.28));

  const rawDrain = isPromo
    ? Math.max(1, Math.round(segment.plannedMinutes * 0.2))
    : Math.round(segment.plannedMinutes * 0.58 * staminaFactor * workrateMult * stipMult);

  const projectedDrain = Math.max(1, Math.min(28, rawDrain));
  const projectedAfter = Math.max(15, w.condition - projectedDrain);

  const comfortLimit = Math.round(10 + (w.attributes.stamina / 100) * 18);
  if (!isPromo && segment.plannedMinutes > comfortLimit) {
    warnings.push(`Over stamina window (${segment.plannedMinutes}m > ~${comfortLimit}m ideal)`);
  }
  if (timesBookedOnCard > 1) {
    warnings.push(`Booked ${timesBookedOnCard}x tonight (double-duty fatigue)`);
  }
  if (currentWeek - w.lastAppearanceWeek >= 3 && w.lastAppearanceWeek > 0) {
    warnings.push(`Ring rust (${currentWeek - w.lastAppearanceWeek}w off TV)`);
  }
  if (w.condition < 65) {
    warnings.push('Needs rest week — high injury risk');
  } else if (w.condition < 80) {
    warnings.push('Carrying wear — slow pace or shorten');
  }
  if (!isPromo && matchMeta.injuryMult >= 1.5 && w.condition < 82) {
    warnings.push(`Stipulation hazard (${matchMeta.label})`);
  }

  let status: WrestlerFatigueReport['status'] = 'fresh';
  if (w.condition < 62 || projectedAfter < 52) status = 'critical';
  else if (w.condition < 78 || projectedAfter < 68 || warnings.length >= 2) status = 'taxed';
  else if (projectedDrain >= 10 || warnings.length === 1) status = 'manageable';

  return {
    wrestlerId: w.id,
    name: w.name,
    alignment: w.alignment,
    style: w.style,
    condition: w.condition,
    stamina: w.attributes.stamina,
    projectedDrain,
    projectedAfter,
    status,
    warnings,
  };
}

export function analyzeSegmentChemistryAndFatigue(
  segment: BookedSegment,
  participants: Wrestler[],
  storyline: Storyline | null,
  chemistry: ChemistryPair[],
  currentCard: BookedSegment[],
  options: {
    currentWeek: number;
    pairHistory?: Record<string, PairHistoryEntry>;
    customMatchTypes?: CustomMatchType[];
    factions?: Faction[];
    isPpv?: boolean;
  }
): SegmentChemistryReport {
  const isPromo = segment.type === 'promo';
  const ids = participants.map((p) => p.id);

  // Count how many times each wrestler appears on tonight's card
  const bookingCounts = new Map<string, number>();
  for (const seg of currentCard) {
    for (const pid of seg.participantIds) {
      bookingCounts.set(pid, (bookingCounts.get(pid) ?? 0) + 1);
    }
  }

  const styleMatchup = isPromo ? null : evaluateStyleMatchup(participants);

  // Stored pair chemistry
  let storedVal = 0;
  const storedLabels: string[] = [];
  for (let i = 0; i < ids.length; i++) {
    for (let j = i + 1; j < ids.length; j++) {
      const pair = chemistry.find(
        (c) => (c.a === ids[i] && c.b === ids[j]) || (c.a === ids[j] && c.b === ids[i])
      );
      if (pair) {
        storedVal += pair.value;
        storedLabels.push(pair.label);
      }
    }
  }
  const clampedStored = Math.max(-14, Math.min(14, storedVal));
  const storedChemDelta = Math.round(clampedStored * 0.42 * 10) / 10;

  // Faction / tag synergy
  const fac = getSegmentFactionBonus(options.factions, ids, isPromo);

  // Alignment contrast
  let alignmentDynamic: SegmentChemistryReport['alignmentDynamic'] = 'solo';
  let alignmentNote = 'Solo showcase';
  let alignDelta = 0;
  if (participants.length >= 2) {
    const hasFace = participants.some((w) => w.alignment === 'face');
    const hasHeel = participants.some((w) => w.alignment === 'heel');
    if (hasFace && hasHeel) {
      alignmentDynamic = 'contrast';
      alignmentNote = 'Face vs. Heel heat';
      alignDelta = 2.6;
    } else {
      alignmentDynamic = 'same';
      alignmentNote = 'Same alignment · split risk';
      alignDelta = -3.5;
    }
  }

  // Freshness / rematch staleness
  const isBlowoff = Boolean(
    storyline &&
      storyline.active &&
      (options.isPpv || options.currentWeek >= storyline.targetBlowoffWeek) &&
      storyline.segmentsRun >= 2
  );
  let freshnessStatus: SegmentChemistryReport['freshnessStatus'] = 'fresh';
  let freshnessNote = 'Fresh matchup';
  let freshnessDelta = 0;
  if (options.pairHistory && participants.length >= 2) {
    const stale = getStalenessCheck(options.pairHistory, ids, options.currentWeek, isBlowoff);
    if (isBlowoff) {
      freshnessStatus = 'blowoff';
      freshnessNote = 'Big-show blowoff payoff unlocked';
      freshnessDelta = 6.0;
    } else if (stale.isStale) {
      freshnessStatus = 'stale';
      freshnessNote = stale.note ?? 'Recent rematch — crowd wants a fresh twist';
      freshnessDelta = -stale.ratingPenalty;
    } else if (stale.grudgeBonus > 0) {
      freshnessStatus = 'grudge';
      freshnessNote = stale.note ?? 'Long-awaited grudge return';
      freshnessDelta = stale.grudgeBonus;
    }
  }

  const wrestlers = participants.map((w) =>
    estimateWrestlerFatigue(
      w,
      segment,
      options.currentWeek,
      options.customMatchTypes,
      bookingCounts.get(w.id) ?? 1
    )
  );
  const fatigueWarningCount = wrestlers.filter(
    (w) => w.status === 'taxed' || w.status === 'critical' || w.status === 'injured'
  ).length;

  const netDelta =
    (styleMatchup?.bonus ?? 0) + storedChemDelta + fac.ratingBonus + alignDelta + freshnessDelta;
  const rawScore = 54 + netDelta * 4.1 + (storyline ? Math.min(10, storyline.heat * 0.1) : 0);
  const score = Math.max(12, Math.min(100, Math.round(rawScore)));

  let grade: ChemistryGrade = 'Balanced';
  if (score >= 82) grade = 'Electric';
  else if (score >= 68) grade = 'Strong';
  else if (score >= 50) grade = 'Balanced';
  else if (score >= 35) grade = 'Flat';
  else grade = 'Clashing';

  let summaryTip = 'Solid balance of matchup freshness, style, and stamina.';
  if (wrestlers.some((w) => w.status === 'injured')) {
    summaryTip = 'Replace injured talent before airing live.';
  } else if (wrestlers.some((w) => w.status === 'critical')) {
    summaryTip = 'Severe fatigue risk: trim runtime or switch to Slow Pace / Promo.';
  } else if (freshnessStatus === 'stale') {
    summaryTip = 'Add a stipulation, turn twist, or new opponent to cure rematch fatigue.';
  } else if (alignmentDynamic === 'same' && !isPromo) {
    summaryTip = 'Consider turning one participant post-segment to spark Face vs. Heel heat.';
  } else if (styleMatchup && styleMatchup.bonus >= 3.0) {
    summaryTip = `Premium pairing (${styleMatchup.label}) — give it time to breathe.`;
  } else if (fatigueWarningCount > 0) {
    summaryTip = 'Watch stamina drag — a shorter bout or storytelling focus saves energy.';
  }

  return {
    score,
    grade,
    ratingDelta: Math.round(netDelta * 10) / 10,
    styleMatchup,
    alignmentDynamic,
    alignmentNote,
    storedChemLabel: storedLabels.length > 0 ? storedLabels[0] : null,
    storedChemDelta,
    factionNote: fac.notes[0] ?? null,
    factionDelta: Math.round(fac.ratingBonus * 10) / 10,
    freshnessStatus,
    freshnessNote,
    wrestlers,
    fatigueWarningCount,
    summaryTip,
  };
}

export function analyzeCardPacing(
  card: BookedSegment[],
  segmentPreviews: { stars: number; crowdHeat: number; isStale?: boolean }[],
  roster: Wrestler[]
): CardPacingReport {
  if (card.length === 0) {
    return {
      slots: [],
      avgIntensity: 0,
      peakIndex: 0,
      crowdBurnoutRisk: false,
      weakMainEvent: false,
      pacingScore: 0,
      pacingNote: 'Book at least one segment to analyze show pacing.',
    };
  }

  const slots: CardPacingSlot[] = card.map((seg, index) => {
    const prev = segmentPreviews[index] ?? { stars: 2.5, crowdHeat: 55 };
    const participants = seg.participantIds
      .map((id) => roster.find((w) => w.id === id))
      .filter((w): w is Wrestler => Boolean(w));
    const isFatigued = participants.some((w) => w.condition < 74 || Boolean(w.injury));
    return {
      segmentId: seg.id,
      index,
      label: seg.type === 'promo' ? 'Promo' : index === card.length - 1 ? 'Main' : `S${index + 1}`,
      type: seg.type,
      minutes: seg.plannedMinutes,
      intensity: Math.max(20, Math.min(100, Math.round(prev.crowdHeat))),
      stars: prev.stars,
      isStale: Boolean(prev.isStale),
      isFatigued,
      isMainEvent: index === card.length - 1,
    };
  });

  const avgIntensity = Math.round(slots.reduce((s, x) => s + x.intensity, 0) / slots.length);
  let peakIndex = 0;
  for (let i = 1; i < slots.length; i++) {
    if (slots[i].intensity > slots[peakIndex].intensity) peakIndex = i;
  }

  // Three high-heat matches back-to-back without a promo/cool-down risks crowd burnout
  let consecutiveHighMatches = 0;
  let crowdBurnoutRisk = false;
  for (let i = 0; i < slots.length; i++) {
    if (slots[i].type === 'match' && slots[i].intensity >= 78) {
      consecutiveHighMatches++;
      if (consecutiveHighMatches >= 3) crowdBurnoutRisk = true;
    } else {
      consecutiveHighMatches = 0;
    }
  }

  const mainSlot = slots[slots.length - 1];
  const openerSlot = slots[0];
  const weakMainEvent = slots.length >= 2 && mainSlot.intensity + 8 < slots[peakIndex].intensity;

  let pacingScore = 76;
  if (mainSlot.intensity >= avgIntensity) pacingScore += 10;
  if (openerSlot.intensity >= 65) pacingScore += 6;
  if (!crowdBurnoutRisk) pacingScore += 4;
  else pacingScore -= 14;
  if (weakMainEvent) pacingScore -= 14;
  const staleCount = slots.filter((s) => s.isStale).length;
  pacingScore -= staleCount * 6;
  const fatiguedCount = slots.filter((s) => s.isFatigued).length;
  pacingScore -= fatiguedCount * 4;
  pacingScore = Math.max(15, Math.min(100, Math.round(pacingScore)));

  let pacingNote = 'Well-paced broadcast wave building toward the Main Event.';
  if (weakMainEvent) {
    pacingNote = `Peak heat is in slot ${peakIndex + 1} — consider reordering a stronger Main Event.`;
  } else if (crowdBurnoutRisk) {
    pacingNote = 'Three intense bouts in a row risk crowd burnout — slip in a promo breather.';
  } else if (fatiguedCount >= 2) {
    pacingNote = 'Multiple segments carry fatigued stars — trim minutes or rest talent.';
  } else if (staleCount > 0) {
    pacingNote = `${staleCount} segment${staleCount > 1 ? 's have' : ' has'} rematch staleness — shake up matchups.`;
  } else if (openerSlot.intensity < 58 && slots.length >= 3) {
    pacingNote = 'Consider starting with a hotter opener to lock in TV viewers early.';
  }

  return {
    slots,
    avgIntensity,
    peakIndex,
    crowdBurnoutRisk,
    weakMainEvent,
    pacingScore,
    pacingNote,
  };
}
