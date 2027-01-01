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
      return {
        ...w,
        ...(portraitUrl ? { portraitUrl } : {}),
        crowdReaction,
      };
    });
    const baseFreeAgents = Array.isArray(parsed.freeAgents)
      ? parsed.freeAgents.map((w) => {
          const portraitUrl = w.portraitUrl ?? WRESTLER_PORTRAITS[w.id];
          const crowdReaction = getCrowdReaction(w);
          return {
            ...w,
            ...(portraitUrl ? { portraitUrl } : {}),
            crowdReaction,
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

    return {
      ...(parsed as GameState),
      roster: hydratedRoster,
      freeAgents: hydratedFreeAgents,
      currentCard: hydratedCard,
      rivals: Array.isArray(parsed.rivals) && parsed.rivals.length > 0
        ? parsed.rivals
        : createInitialRivals(parsed.promotionId),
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
