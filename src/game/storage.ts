import { SAVE_VERSION } from './engine';
import {
  createInitialFactions,
  createInitialIndustryNews,
  createInitialPairHistory,
  createInitialRivals,
  createOriginal3DFreeAgents,
  PROMOTIONS,
} from './seed';
import { WRESTLER_PORTRAITS } from './catalog';
import { createInitialBriefcases, createInitialDeals, getCrowdReaction } from './deals';
import { GameState } from './types';

const STORAGE_KEY = 'booker_sim_save_v1';

export function serializeGameState(state: GameState): string {
  return JSON.stringify(state);
}

export function deserializeGameState(raw: string): GameState | null {
  try {
    const parsed = JSON.parse(raw) as Partial<GameState>;
    if (!parsed || parsed.saveVersion !== SAVE_VERSION) return null;
    if (!parsed.promotionId || !['wwe_raw', 'wwe_sd', 'aew'].includes(parsed.promotionId)) {
      return null;
    }
    if (!Array.isArray(parsed.roster) || !Array.isArray(parsed.calendar)) {
      return null;
    }

    const promo = parsed.promotion ?? PROMOTIONS[parsed.promotionId];
    const defaultDeals = createInitialDeals(promo);

    const hydratedRoster = parsed.roster.map((w) => {
      const portraitUrl = w.portraitUrl ?? WRESTLER_PORTRAITS[w.id];
      const crowdReaction = getCrowdReaction(w);
      const bestFromRecent =
        Array.isArray(w.recentRatings) && w.recentRatings.length > 0
          ? Math.max(...w.recentRatings)
          : 0;
      return {
        ...w,
        ...(portraitUrl ? { portraitUrl } : {}),
        crowdReaction,
        matchLog: Array.isArray(w.matchLog) ? w.matchLog : [],
        bestMatchRating:
          typeof w.bestMatchRating === 'number' ? w.bestMatchRating : bestFromRecent,
        consecutiveMatchWeeks:
          typeof w.consecutiveMatchWeeks === 'number' ? w.consecutiveMatchWeeks : 0,
      };
    });
    const baseFreeAgents = Array.isArray(parsed.freeAgents)
      ? parsed.freeAgents.map((w) => {
          const portraitUrl = w.portraitUrl ?? WRESTLER_PORTRAITS[w.id];
          const crowdReaction = getCrowdReaction(w);
          const bestFromRecent =
            Array.isArray(w.recentRatings) && w.recentRatings.length > 0
              ? Math.max(...w.recentRatings)
              : 0;
          return {
            ...w,
            ...(portraitUrl ? { portraitUrl } : {}),
            crowdReaction,
            matchLog: Array.isArray(w.matchLog) ? w.matchLog : [],
            bestMatchRating:
              typeof w.bestMatchRating === 'number' ? w.bestMatchRating : bestFromRecent,
            consecutiveMatchWeeks:
              typeof w.consecutiveMatchWeeks === 'number' ? w.consecutiveMatchWeeks : 0,
          };
        })
      : [];
    const existingIds = new Set<string>([
      ...hydratedRoster.map((w) => w.id),
      ...baseFreeAgents.map((w) => w.id),
    ]);
    const missingOriginals = createOriginal3DFreeAgents(parsed.promotionId).filter(
      (w) => !existingIds.has(w.id)
    );
    const hydratedFreeAgents = [...baseFreeAgents, ...missingOriginals];
    const hydratedCard = Array.isArray(parsed.currentCard)
      ? parsed.currentCard.map((s) =>
          s.type === 'promo' && !s.promoType ? { ...s, promoType: 'in_ring_confrontation' as const } : s
        )
      : [];

    const hydratedStorylines = Array.isArray(parsed.storylines)
      ? parsed.storylines.map((st) => ({
          ...st,
          weeksAtPeak: typeof st.weeksAtPeak === 'number' ? st.weeksAtPeak : 0,
          staleness: typeof st.staleness === 'number' ? st.staleness : 0,
          twistUsed: Boolean(st.twistUsed),
          dominance: st.dominance && typeof st.dominance === 'object' ? st.dominance : {},
        }))
      : [];

    const defaultRivals = createInitialRivals(parsed.promotionId);
    const hydratedRivals =
      Array.isArray(parsed.rivals) && parsed.rivals.length > 0
        ? parsed.rivals.map((r) => {
            const seedMatch = defaultRivals.find((d) => d.id === r.id);
            return {
              ...r,
              roster:
                Array.isArray(r.roster) && r.roster.length > 0
                  ? r.roster
                  : seedMatch?.roster ?? [],
              titles:
                Array.isArray(r.titles) && r.titles.length > 0
                  ? r.titles
                  : seedMatch?.titles ?? [],
              megaFeuds:
                Array.isArray(r.megaFeuds) && r.megaFeuds.length > 0
                  ? r.megaFeuds
                  : seedMatch?.megaFeuds ?? [],
              counterProgram: r.counterProgram ?? null,
              weeklyWinsVsPlayer:
                typeof r.weeklyWinsVsPlayer === 'number' ? r.weeklyWinsVsPlayer : 0,
              weeklyLossesVsPlayer:
                typeof r.weeklyLossesVsPlayer === 'number' ? r.weeklyLossesVsPlayer : 0,
              recentShowRatings:
                Array.isArray(r.recentShowRatings) && r.recentShowRatings.length > 0
                  ? r.recentShowRatings
                  : [r.lastShowRating],
            };
          })
        : defaultRivals;

    return {
      ...(parsed as GameState),
      roster: hydratedRoster,
      freeAgents: hydratedFreeAgents,
      storylines: hydratedStorylines,
      currentCard: hydratedCard,
      rivals: hydratedRivals,
      industryNews: Array.isArray(parsed.industryNews) && parsed.industryNews.length > 0
        ? parsed.industryNews
        : createInitialIndustryNews(parsed.promotionId),
      pairHistory: parsed.pairHistory && typeof parsed.pairHistory === 'object'
        ? parsed.pairHistory
        : createInitialPairHistory(parsed.promotionId),
      customMatchTypes: Array.isArray(parsed.customMatchTypes) ? parsed.customMatchTypes : [],
      factions: Array.isArray(parsed.factions)
        ? parsed.factions
        : createInitialFactions(parsed.promotionId),
      settings: parsed.settings && typeof parsed.settings === 'object'
        ? {
            budgetDifficulty: typeof parsed.settings.budgetDifficulty === 'number' ? parsed.settings.budgetDifficulty : 1.0,
            rivalAggression: typeof parsed.settings.rivalAggression === 'number' ? parsed.settings.rivalAggression : 1.0,
            soundEnabled: typeof parsed.settings.soundEnabled === 'boolean' ? parsed.settings.soundEnabled : true,
          }
        : { budgetDifficulty: 1.0, rivalAggression: 1.0, soundEnabled: true },
      tvDeal: parsed.tvDeal && typeof parsed.tvDeal === 'object' ? parsed.tvDeal : defaultDeals.tvDeal,
      sponsorDeal: parsed.sponsorDeal && typeof parsed.sponsorDeal === 'object' ? parsed.sponsorDeal : defaultDeals.sponsorDeal,
      briefcases: Array.isArray(parsed.briefcases)
        ? parsed.briefcases
        : createInitialBriefcases(parsed.promotionId),
      contenderShots: Array.isArray(parsed.contenderShots) ? parsed.contenderShots : [],
      gmActionsUsedWeek:
        typeof parsed.gmActionsUsedWeek === 'number' ? parsed.gmActionsUsedWeek : undefined,
      pleProductionBoost: Boolean(parsed.pleProductionBoost),
      pleHypeBonus: typeof parsed.pleHypeBonus === 'number' ? parsed.pleHypeBonus : 0,
    };
  } catch {
    return null;
  }
}

export function saveGameToStorage(state: GameState): boolean {
  try {
    if (typeof localStorage === 'undefined') return false;
    localStorage.setItem(STORAGE_KEY, serializeGameState(state));
    return true;
  } catch {
    return false;
  }
}

export function loadGameFromStorage(): GameState | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return deserializeGameState(raw);
  } catch {
    return null;
  }
}

export function clearSavedGame(): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
}
