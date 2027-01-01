import { STORYLINE_TEMPLATES } from './catalog';
import {
  BookedSegment,
  Championship,
  ChemistryPair,
  GameState,
  PairHistoryEntry,
  SegmentResult,
  Storyline,
  StorylineArchetype,
  StorylineSuggestion,
  Wrestler,
} from './types';

export function isWorldChampionship(champ: Championship | null | undefined): boolean {
  return Boolean(champ && (champ.division === 'world' || champ.division === 'women'));
}

export function hasDirectFeudFaceoff(
  segmentParticipantIds: string[],
  storyline: Storyline | null | undefined
): boolean {
  if (!storyline || storyline.participantIds.length < 2) return false;
  const booked = new Set(segmentParticipantIds);
  let matched = 0;
  for (const pid of storyline.participantIds) {
    if (booked.has(pid)) matched += 1;
  }
  return matched >= 2;
}

export function checkBlowoffEligibility(
  segment: Pick<BookedSegment, 'type' | 'participantIds' | 'storylineId'>,
  storyline: Storyline | null | undefined,
  roster?: Wrestler[]
): { eligible: boolean; reason?: string } {
  if (!storyline || !storyline.active) {
    return { eligible: false, reason: 'Link an active storyline before marking a blowoff.' };
  }
  if (segment.type !== 'match') {
    return { eligible: false, reason: 'Feud blowoffs must be booked as a match, not a promo.' };
  }
  if (!hasDirectFeudFaceoff(segment.participantIds, storyline)) {
    const names = roster
      ? storyline.participantIds
          .map((id) => roster.find((w) => w.id === id)?.name)
          .filter((n): n is string => Boolean(n))
      : [];
    const vsLabel = names.length >= 2 ? `${names[0]} vs. ${names[1]}` : 'the feuding rivals';
    return {
      eligible: false,
      reason: `Blowoff must be a direct clash pitting ${vsLabel} against each other (no proxy opponents).`,
    };
  }
  if (storyline.heat < 75) {
    return {
      eligible: false,
      reason: `Feud needs Heat 75+ before booking a blowoff (currently ${storyline.heat}/100).`,
    };
  }
  if (storyline.segmentsRun < 2) {
    return {
      eligible: false,
      reason: `Build at least 2 storyline segments before booking the blowoff (${storyline.segmentsRun}/2 run).`,
    };
  }
  return { eligible: true };
}

export interface StorylineStatusInfo {
  stage: 'spark' | 'escalation' | 'boiling' | 'blowoff_ready' | 'extended_hot' | 'stale';
  stageIndex: 1 | 2 | 3 | 4;
  stageLabel: string;
  blowoffReady: boolean;
  staleness: number;
  isStale: boolean;
  stalenessPenalty: number;
  unlockedStipulations: string[];
  canTwist: boolean;
}

export function getStorylineStatus(
  storyline: Storyline,
  currentWeek: number
): StorylineStatusInfo {
  const staleness = storyline.staleness ?? 0;
  const isStale = staleness >= 40;
  const stalenessPenalty =
    staleness >= 75 ? 8.0 : staleness >= 55 ? 5.5 : staleness >= 40 ? 3.5 : 0;
  const blowoffReady = storyline.active && storyline.heat >= 75 && storyline.segmentsRun >= 2;
  const canTwist =
    storyline.active && !storyline.twistUsed && (storyline.heat >= 75 || staleness >= 25);

  const unlockedStipulations =
    storyline.heat >= 95
      ? ['Steel Cage', 'I Quit', 'Last Man Standing', 'TLC']
      : storyline.heat >= 85
      ? ['Steel Cage', 'Last Man Standing', 'Ladder']
      : storyline.heat >= 75
      ? ['No DQ', 'Submission Match']
      : [];

  let stage: StorylineStatusInfo['stage'] = 'spark';
  let stageIndex: 1 | 2 | 3 | 4 = 1;
  let stageLabel = 'Spark';

  if (isStale) {
    stage = 'stale';
    stageIndex = 4;
    stageLabel = 'Stale Backlash';
  } else if (
    storyline.heat >= 98 &&
    ((storyline.weeksAtPeak ?? 0) >= 1 || storyline.blowoffCompletedWeek !== undefined)
  ) {
    stage = 'extended_hot';
    stageIndex = 4;
    stageLabel = 'Extended Peak';
  } else if (blowoffReady) {
    stage = 'blowoff_ready';
    stageIndex = 4;
    stageLabel = 'Blowoff Ready';
  } else if (storyline.heat >= 62 || currentWeek >= storyline.targetBlowoffWeek - 1) {
    stage = 'boiling';
    stageIndex = 3;
    stageLabel = 'Boiling Point';
  } else if (storyline.heat >= 44 || storyline.segmentsRun >= 1) {
    stage = 'escalation';
    stageIndex = 2;
    stageLabel = 'Escalation';
  }

  return {
    stage,
    stageIndex,
    stageLabel,
    blowoffReady,
    staleness,
    isStale,
    stalenessPenalty,
    unlockedStipulations,
    canTwist,
  };
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function pairKey(id1: string, id2: string): string {
  return id1 < id2 ? `${id1}::${id2}` : `${id2}::${id1}`;
}

export function getPairHistory(
  history: Record<string, PairHistoryEntry> | undefined,
  id1: string,
  id2: string
): PairHistoryEntry | null {
  if (!history || id1 === id2) return null;
  return history[pairKey(id1, id2)] ?? null;
}

export function getPairTensionSummary(tension: number): { label: string; tone: 'bad' | 'warm' | 'neutral' | 'good' } {
  if (tension >= 55) return { label: 'Bitter Bad Blood', tone: 'bad' };
  if (tension >= 25) return { label: 'Heated History', tone: 'warm' };
  if (tension <= -25) return { label: 'Mutual Respect', tone: 'good' };
  return { label: 'Fresh / Neutral', tone: 'neutral' };
}

export function getAveragePairStats(
  history: Record<string, PairHistoryEntry> | undefined,
  participantIds: string[]
): { avgTension: number; maxTension: number; totalMatches: number; minWeeksSince: number | null; summary: string } {
  if (participantIds.length < 2) {
    return { avgTension: 0, maxTension: 0, totalMatches: 0, minWeeksSince: null, summary: 'No history' };
  }
  let tensionSum = 0;
  let maxTension = -100;
  let totalMatches = 0;
  let pairCount = 0;
  let minWeeks: number | null = null;

  for (let i = 0; i < participantIds.length; i++) {
    for (let j = i + 1; j < participantIds.length; j++) {
      pairCount += 1;
      const entry = getPairHistory(history, participantIds[i], participantIds[j]);
      if (entry) {
        tensionSum += entry.tension;
        if (entry.tension > maxTension) maxTension = entry.tension;
        totalMatches += entry.matches;
        if (entry.matches > 0 && (minWeeks === null || entry.lastMatchWeek > minWeeks)) {
          minWeeks = entry.lastMatchWeek;
        }
      } else {
        if (0 > maxTension) maxTension = 0;
      }
    }
  }

  const avgTension = pairCount > 0 ? Math.round(tensionSum / pairCount) : 0;
  const label = getPairTensionSummary(maxTension === -100 ? 0 : maxTension).label;
  return {
    avgTension,
    maxTension: maxTension === -100 ? 0 : maxTension,
    totalMatches,
    minWeeksSince: minWeeks,
    summary: totalMatches > 0 ? `${label} · ${totalMatches} prior bouts` : 'No prior match history',
  };
}

export function getStalenessCheck(
  history: Record<string, PairHistoryEntry> | undefined,
  participantIds: string[],
  currentWeek: number,
  isBlowoff: boolean
): { ratingPenalty: number; heatPenalty: number; grudgeBonus: number; note: string | null; isStale: boolean } {
  if (!history || participantIds.length < 2) {
    return { ratingPenalty: 0, heatPenalty: 0, grudgeBonus: 0, note: null, isStale: false };
  }

  let worstPenalty = 0;
  let bestGrudge = 0;
  let staleWeeks: number | null = null;
  let staleCount = 0;

  for (let i = 0; i < participantIds.length; i++) {
    for (let j = i + 1; j < participantIds.length; j++) {
      const entry = getPairHistory(history, participantIds[i], participantIds[j]);
      if (!entry || entry.matches === 0) continue;

      const weeksAgo = currentWeek - entry.lastMatchWeek;
      const recentMatches = entry.recentMatchWeeks.filter((w) => currentWeek - w <= 8).length;

      if (weeksAgo <= 6 && !isBlowoff) {
        const basePen =
          weeksAgo <= 1 ? 9 : weeksAgo === 2 ? 7.5 : weeksAgo <= 4 ? 5.5 : 3.5;
        const pen = basePen + Math.max(0, recentMatches - 1) * 2.5;
        if (pen > worstPenalty) {
          worstPenalty = pen;
          staleWeeks = weeksAgo;
          staleCount = recentMatches;
        }
      } else if (weeksAgo >= 9 && entry.tension >= 30) {
        const bonus = entry.tension >= 60 ? 5 : 3;
        if (bonus > bestGrudge) bestGrudge = bonus;
      }
    }
  }

  if (worstPenalty > 0 && staleWeeks !== null) {
    return {
      ratingPenalty: Math.min(15, worstPenalty),
      heatPenalty: Math.min(24, Math.round(worstPenalty * 2)),
      grudgeBonus: 0,
      note: `Stale rematch (fought ${staleWeeks}w ago${staleCount > 1 ? `, ${staleCount}x in 8w` : ''})`,
      isStale: true,
    };
  }

  if (bestGrudge > 0) {
    return {
      ratingPenalty: 0,
      heatPenalty: 0,
      grudgeBonus: bestGrudge,
      note: 'Long-awaited grudge rematch',
      isStale: false,
    };
  }

  return { ratingPenalty: 0, heatPenalty: 0, grudgeBonus: 0, note: null, isStale: false };
}

export function computeDynamicRivalryStart(
  history: Record<string, PairHistoryEntry> | undefined,
  chemistry: ChemistryPair[],
  participantIds: string[],
  archetype?: StorylineArchetype
): { startingHeat: number; intensity: 1 | 2 | 3; reason: string; tension: number } {
  const tpl = archetype ? STORYLINE_TEMPLATES.find((t) => t.id === archetype) : undefined;
  const stats = getAveragePairStats(history, participantIds);

  // Chemistry factor
  let chemVal = 0;
  for (let i = 0; i < participantIds.length; i++) {
    for (let j = i + 1; j < participantIds.length; j++) {
      const c = chemistry.find(
        (pair) =>
          (pair.a === participantIds[i] && pair.b === participantIds[j]) ||
          (pair.a === participantIds[j] && pair.b === participantIds[i])
      );
      if (c) chemVal += c.value;
    }
  }

  let base = tpl ? tpl.startingHeat - 20 : 28;
  let reason = 'Fresh matchup starting cold';

  if (stats.maxTension >= 55) {
    base += 20;
    reason = `Explosive bad blood (+${stats.maxTension} tension, ${stats.totalMatches} prior bouts)`;
  } else if (stats.maxTension >= 30) {
    base += 12;
    reason = `Unsettled tension (+${stats.maxTension} tension)`;
  } else if (stats.totalMatches >= 2) {
    base += 7;
    reason = `Familiar opponents (${stats.totalMatches} prior bouts)`;
  } else if (stats.totalMatches === 0) {
    base -= 6;
    reason = 'Never collided — slow build required';
  }

  if (chemVal >= 10) base += 4;

  const startingHeat = clamp(Math.round(base), 22, 74);
  const intensity: 1 | 2 | 3 =
    startingHeat >= 60 || stats.maxTension >= 68 ? 3 : startingHeat >= 42 ? 2 : 1;

  return { startingHeat, intensity, reason, tension: stats.maxTension };
}

export function recordSegmentHistory(
  history: Record<string, PairHistoryEntry>,
  res: SegmentResult,
  roster: Wrestler[],
  week: number
): Record<string, PairHistoryEntry> {
  if (res.participantIds.length < 2) return history;
  const next: Record<string, PairHistoryEntry> = { ...history };
  const nameOf = (id: string) => roster.find((w) => w.id === id)?.name ?? 'Competitor';

  let tensionDelta = 0;
  if (res.type === 'promo') {
    const promoTensionMap: Record<string, number> = {
      contract_signing: 12,
      backstage_ambush: 18,
      pipebomb: 10,
      championship_ceremony: 8,
      in_ring_confrontation: 6,
      faction_formation: 10,
      open_challenge: 3,
      sit_down_interview: 4,
      video_package: 3,
      announcement: 2,
    };
    tensionDelta = promoTensionMap[res.promoType ?? 'in_ring_confrontation'] ?? 5;
  } else {
    tensionDelta = 4;
    if (res.finish === 'interference') tensionDelta += 14;
    if (res.finish === 'dq') tensionDelta += 12;
    if (res.finish === 'countout') tensionDelta += 8;
    if (res.finish === 'roll_up') tensionDelta += 5;
    if (res.championshipId) tensionDelta += 7;
    if (res.titleChanged) tensionDelta += 12;
    if (
      ['steel_cage', 'tlc', 'ladder', 'last_man_standing', 'i_quit', 'no_dq', 'elimination_chamber'].includes(
        res.matchType
      )
    ) {
      tensionDelta += 10;
    }
  }

  for (let i = 0; i < res.participantIds.length; i++) {
    for (let j = i + 1; j < res.participantIds.length; j++) {
      const id1 = res.participantIds[i];
      const id2 = res.participantIds[j];
      const key = pairKey(id1, id2);
      const [a, b] = id1 < id2 ? [id1, id2] : [id2, id1];

      const existing = next[key] ?? {
        key,
        a,
        b,
        matches: 0,
        winsA: 0,
        winsB: 0,
        lastMatchWeek: -10,
        recentMatchWeeks: [],
        tension: 0,
        lastOutcome: '',
      };

      const aWon = res.winnerIds.includes(a);
      const bWon = res.winnerIds.includes(b);
      const bothSameSide = aWon === bWon && res.type === 'match' && res.participantIds.length >= 4;

      if (bothSameSide) {
        // Teammates share camaraderie, skip tension spike unless betrayal promo
        continue;
      }

      const nextMatches = res.type === 'match' ? existing.matches + 1 : existing.matches;
      const nextWinsA = res.type === 'match' && aWon ? existing.winsA + 1 : existing.winsA;
      const nextWinsB = res.type === 'match' && bWon ? existing.winsB + 1 : existing.winsB;
      const nextRecent =
        res.type === 'match'
          ? [...existing.recentMatchWeeks.slice(-5), week]
          : existing.recentMatchWeeks;

      const outcomeText =
        res.type === 'promo'
          ? `${nameOf(res.winnerIds[0] ?? a)} gained the edge in ${res.title}`
          : res.titleChanged
          ? `${nameOf(res.winnerIds[0] ?? a)} won gold over ${nameOf(aWon ? b : a)}`
          : res.finish === 'interference'
          ? `${nameOf(res.winnerIds[0] ?? a)} stole it via interference`
          : res.finish === 'dq'
          ? `Ended in DQ chaos (Wk ${week})`
          : `${nameOf(res.winnerIds[0] ?? a)} def. ${nameOf(aWon ? b : a)} (Wk ${week})`;

      next[key] = {
        ...existing,
        matches: nextMatches,
        winsA: nextWinsA,
        winsB: nextWinsB,
        lastMatchWeek: res.type === 'match' ? week : existing.lastMatchWeek,
        recentMatchWeeks: nextRecent,
        tension: clamp(existing.tension + tensionDelta, -100, 100),
        lastOutcome: outcomeText,
      };
    }
  }

  return next;
}

export function getStorylineSuggestions(state: GameState): StorylineSuggestion[] {
  const activeParticipantIds = new Set(
    state.storylines.filter((s) => s.active).flatMap((s) => s.participantIds)
  );
  const available = state.roster.filter((w) => !w.injury);
  const suggestions: StorylineSuggestion[] = [];
  const usedPairs = new Set<string>();

  const pushIfNew = (
    a: Wrestler,
    b: Wrestler,
    archetype: StorylineArchetype,
    title: string,
    summary: string,
    reason: string
  ) => {
    const key = pairKey(a.id, b.id);
    if (usedPairs.has(key)) return;
    usedPairs.add(key);
    const dyn = computeDynamicRivalryStart(state.pairHistory, state.chemistry, [a.id, b.id], archetype);
    suggestions.push({
      id: `sug_${key}`,
      title,
      summary,
      participantIds: [a.id, b.id],
      archetype,
      estimatedHeat: dyn.startingHeat,
      estimatedIntensity: dyn.intensity,
      reason,
    });
  };

  const sameDivision = (a: Wrestler, b: Wrestler) => (a.gender ?? 'male') === (b.gender ?? 'male');

  // 1. Highest unresolved bad-blood history not currently in an active story
  const entries = Object.values(state.pairHistory ?? {}).sort((x, y) => y.tension - x.tension);
  for (const e of entries) {
    if (suggestions.length >= 2) break;
    if (e.tension < 20) break;
    const wA = available.find((w) => w.id === e.a);
    const wB = available.find((w) => w.id === e.b);
    if (!wA || !wB || !sameDivision(wA, wB)) continue;
    if (activeParticipantIds.has(wA.id) && activeParticipantIds.has(wB.id)) continue;
    pushIfNew(
      wA,
      wB,
      e.tension >= 50 ? 'blood_feud' : 'betrayal',
      `Unfinished Business: ${wA.name.split(' ')[1] ?? wA.name} & ${wB.name.split(' ')[1] ?? wB.name}`,
      e.lastOutcome
        ? `Their bitter history resurfaces after ${e.lastOutcome.toLowerCase()}.`
        : `${wA.name} and ${wB.name} collide again with sky-high animosity.`,
      `High bad blood (+${e.tension} tension)`
    );
  }

  // Skip reigning tag-team partners for random singles feud suggestions
  const tagPartnerPairs = new Set<string>();
  for (const c of state.championships) {
    if (c.division === 'tag' && c.holderIds.length >= 2) {
      tagPartnerPairs.add(pairKey(c.holderIds[0], c.holderIds[1]));
    }
  }
  const usedChallengers = new Set<string>();

  // 2. Champion vs distinct highest-ranked unbooked opposite-alignment same-division contender
  for (const champ of state.championships) {
    if (champ.division === 'tag' || suggestions.length >= 3) continue;
    const holder = available.find((w) => champ.holderIds.includes(w.id));
    if (!holder) continue;
    const challenger = available
      .filter(
        (w) =>
          w.id !== holder.id &&
          sameDivision(w, holder) &&
          w.alignment !== holder.alignment &&
          !activeParticipantIds.has(w.id) &&
          !usedChallengers.has(w.id)
      )
      .sort((x, y) => y.popularity + y.momentum - (x.popularity + x.momentum))[0];
    if (challenger) {
      usedChallengers.add(challenger.id);
      pushIfNew(
        holder,
        challenger,
        'championship_chase',
        `Hunting the Gold: ${challenger.name.split(' ')[1] ?? challenger.name} vs. ${holder.name.split(' ')[1] ?? holder.name}`,
        `${challenger.name} steps up to challenge ${holder.name} for the ${champ.name}.`,
        `Fresh title contender chase`
      );
    }
  }

  // 3. Veteran vs rising prospect (<= 26 yrs), same gender, excluding reigning tag partners
  const vets = available
    .filter((w) => w.age >= 31 && !activeParticipantIds.has(w.id))
    .sort((x, y) => y.popularity - x.popularity);
  const prospects = available
    .filter((w) => w.age <= 26 && !activeParticipantIds.has(w.id))
    .sort((x, y) => y.popularity + y.momentum - (x.popularity + x.momentum));
  for (const vet of vets) {
    if (suggestions.length >= 4) break;
    const prospect = prospects.find(
      (p) => p.id !== vet.id && sameDivision(vet, p) && !tagPartnerPairs.has(pairKey(vet.id, p.id))
    );
    if (prospect) {
      pushIfNew(
        vet,
        prospect,
        'legend_vs_phenom',
        `Proving Ground: ${vet.name.split(' ')[1] ?? vet.name} & ${prospect.name.split(' ')[1] ?? prospect.name}`,
        `${prospect.name} wants to prove the future belongs to them at ${vet.name}'s expense.`,
        `Generation clash (${vet.age} vs ${prospect.age})`
      );
    }
  }

  // 4. Fallback fresh opposite-alignment same-division midcard pair
  const faces = available.filter((w) => w.alignment === 'face' && !activeParticipantIds.has(w.id));
  const heels = available.filter((w) => w.alignment === 'heel' && !activeParticipantIds.has(w.id));
  for (const f of faces) {
    for (const h of heels) {
      if (suggestions.length >= 4) break;
      if (!sameDivision(f, h) || tagPartnerPairs.has(pairKey(f.id, h.id))) continue;
      pushIfNew(
        f,
        h,
        'stolen_spotlight',
        `Stealing the Spotlight: ${f.name.split(' ')[1] ?? f.name} vs. ${h.name.split(' ')[1] ?? h.name}`,
        `${h.name} accuses management of favoring ${f.name} on the weekly card.`,
        `Unbooked face vs. heel matchup`
      );
    }
  }

  return suggestions.slice(0, 4);
}
