import {
  ContractOffer,
  ContractPerk,
  GameState,
  NegotiationSession,
  Wrestler,
} from './types';
import { clamp } from './rating';

export const CONTRACT_PERK_META: Record<
  ContractPerk,
  { label: string; hint: string; wageDiscountPct: number }
> = {
  none: { label: 'Standard Deal', hint: 'No extra creative clauses', wageDiscountPct: 0 },
  push_promise: { label: 'Push Guarantee', hint: '+1 tier floor · ~5% lower wage', wageDiscountPct: 5 },
  title_shot: { label: 'Title Shot Clause', hint: 'Guaranteed contender · ~8% lower wage', wageDiscountPct: 8 },
  creative_control: { label: 'Creative Control', hint: 'Star appeal · ~11% lower wage', wageDiscountPct: 11 },
};

function computeMinimumThreshold(
  wrestler: Wrestler,
  offer: ContractOffer,
  targetType: 'free_agent' | 'renewal',
  rivalInterest: 'low' | 'medium' | 'high'
): number {
  const baseAsk = Math.max(2500, wrestler.askingWage || wrestler.contract.weeklyWage || 8000);
  const rivalMult = rivalInterest === 'high' ? 1.1 : rivalInterest === 'medium' ? 1.03 : 0.96;
  const termDiscount = offer.weeks >= 52 ? 0.92 : offer.weeks >= 26 ? 0.96 : 1.01;
  const exclMult = offer.exclusive ? 1.0 : 0.87;
  const perkDiscount = 1 - CONTRACT_PERK_META[offer.perk].wageDiscountPct / 100;
  const bonusCredit = Math.round(offer.signingBonus / Math.max(12, offer.weeks) * 0.72);
  const typeMult = targetType === 'free_agent' ? 0.98 : 0.96;
  return Math.max(2000, Math.round(baseAsk * rivalMult * termDiscount * exclMult * perkDiscount * typeMult) - bonusCredit);
}

export function startNegotiation(
  state: GameState,
  wrestlerId: string,
  targetType: 'free_agent' | 'renewal',
  rng: () => number = Math.random
): NegotiationSession | null {
  const pool = targetType === 'free_agent' ? state.freeAgents : state.roster;
  const w = pool.find((r) => r.id === wrestlerId);
  if (!w) return null;

  const rivals = state.rivals ?? [];
  const agg = state.settings?.rivalAggression ?? 1.0;
  const interestScore = w.popularity * 0.7 + agg * 22 + rng() * 14;
  const rivalInterest: 'low' | 'medium' | 'high' =
    interestScore >= 86 ? 'high' : interestScore >= 68 ? 'medium' : 'low';
  const rivalBidder =
    rivalInterest !== 'low' && rivals.length > 0
      ? rivals[Math.floor(rng() * rivals.length)].name
      : undefined;

  const baseWage = Math.max(3000, w.askingWage || w.contract.weeklyWage || 8000);
  const counterWage = Math.round((baseWage * (rivalInterest === 'high' ? 1.08 : rivalInterest === 'medium' ? 1.02 : 0.98)) / 250) * 250;
  const counterWeeks = targetType === 'free_agent' ? 26 : 26;
  const counterBonus = targetType === 'free_agent' ? Math.round((counterWage * 2) / 500) * 500 : 0;

  const intro =
    rivalInterest === 'high' && rivalBidder
      ? `${rivalBidder} already checked in on my availability. Put your best package on the table and we can skip the bidding war.`
      : rivalInterest === 'medium' && rivalBidder
      ? `There's quiet buzz from ${rivalBidder}, so I'm listening carefully. Hit close to $${counterWage.toLocaleString()}/wk and we've got a deal.`
      : `I like what ${state.promotion.shortName} is building. Make a fair offer around $${counterWage.toLocaleString()}/wk and let's get ink on paper.`;

  return {
    targetType,
    wrestlerId: w.id,
    wrestlerName: w.name,
    round: 1,
    maxRounds: 3,
    patience: 100,
    status: 'open',
    rivalInterest,
    rivalBidder,
    counterWage,
    counterWeeks,
    counterBonus,
    agentReply: intro,
    history: [],
  };
}

export function submitNegotiationOffer(
  state: GameState,
  session: NegotiationSession,
  offer: ContractOffer
): NegotiationSession {
  if (session.status !== 'open') return session;
  const pool = session.targetType === 'free_agent' ? state.freeAgents : state.roster;
  const w = pool.find((r) => r.id === session.wrestlerId);
  if (!w) {
    return { ...session, status: 'walked_away', agentReply: 'Talent is no longer available.' };
  }

  const cleanOffer: ContractOffer = {
    weeklyWage: Math.max(1500, Math.round(offer.weeklyWage)),
    weeks: clamp(Math.round(offer.weeks), session.targetType === 'free_agent' ? 8 : 4, 104),
    exclusive: offer.exclusive,
    signingBonus: Math.max(0, Math.round(offer.signingBonus)),
    perk: offer.perk,
  };

  if (cleanOffer.signingBonus > state.balance) {
    return {
      ...session,
      agentReply: `You only have $${state.balance.toLocaleString()} available — lower the signing bonus to stay within budget.`,
    };
  }

  const minWage = computeMinimumThreshold(w, cleanOffer, session.targetType, session.rivalInterest);
  const ratio = cleanOffer.weeklyWage / Math.max(1, minWage);

  if (ratio >= 0.99) {
    const reply =
      cleanOffer.perk !== 'none'
        ? `Sold! Adding the ${CONTRACT_PERK_META[cleanOffer.perk].label} sealed it. Pleasure doing business with ${state.promotion.shortName}.`
        : cleanOffer.signingBonus > 0
        ? `The $${cleanOffer.signingBonus.toLocaleString()} signing bonus pushed it over the line — we're locked in!`
        : `Fair number, solid term. Let's shake hands and get to work.`;
    return {
      ...session,
      status: 'accepted',
      acceptedOffer: cleanOffer,
      agentReply: reply,
      history: [
        ...session.history,
        { round: session.round, offer: cleanOffer, reply, outcome: 'accepted' },
      ],
    };
  }

  // Insulting lowball or final round missed
  const patienceDrop = ratio < 0.72 ? 52 : ratio < 0.85 ? 36 : 24;
  const nextPatience = Math.max(0, session.patience - patienceDrop);
  const nextRound = session.round + 1;

  if (nextPatience <= 0 || session.round >= session.maxRounds) {
    const reply =
      ratio < 0.72
        ? `That offer is way below market value. We're stepping away from the table for now.`
        : `We couldn't bridge the gap in ${session.maxRounds} rounds. ${session.rivalBidder ? `I'll hear out ${session.rivalBidder}.` : `Come back when the budget grows.`}`;
    return {
      ...session,
      patience: nextPatience,
      status: 'walked_away',
      agentReply: reply,
      history: [
        ...session.history,
        { round: session.round, offer: cleanOffer, reply, outcome: 'walk_away' },
      ],
    };
  }

  // Compromise counter-offer between their minimum and current demand
  const nextCounterWage = Math.round(((minWage + session.counterWage * 0.35) / 1.35) / 250) * 250;
  const nextCounterBonus =
    cleanOffer.signingBonus < session.counterBonus
      ? Math.max(0, Math.round(session.counterBonus * 0.75 / 500) * 500)
      : session.counterBonus;

  const perkHint =
    cleanOffer.perk === 'none' && session.round === 1
      ? ' Adding a perk like Push Guarantee or Title Shot Clause can bring the weekly ask down.'
      : '';
  const reply = `Still a little shy of expectations. Meet me closer to $${nextCounterWage.toLocaleString()}/wk${nextCounterBonus > 0 ? ` (+$${nextCounterBonus.toLocaleString()} bonus)` : ''} and I'll sign.${perkHint}`;

  return {
    ...session,
    round: nextRound,
    patience: nextPatience,
    counterWage: nextCounterWage,
    counterBonus: nextCounterBonus,
    agentReply: reply,
    history: [
      ...session.history,
      { round: session.round, offer: cleanOffer, reply, outcome: 'counter' },
    ],
  };
}

export function finalizeNegotiation(
  state: GameState,
  session: NegotiationSession
): { ok: boolean; message: string; state: GameState } {
  if (session.status !== 'accepted' || !session.acceptedOffer) {
    return { ok: false, message: 'Negotiation has not been accepted yet.', state };
  }
  const offer = session.acceptedOffer;
  if (offer.signingBonus > state.balance) {
    return { ok: false, message: 'Insufficient funds for signing bonus.', state };
  }

  const nextBalance = state.balance - offer.signingBonus;
  const ledger =
    offer.signingBonus > 0
      ? [
          {
            week: state.week,
            label: `Signing Bonus: ${session.wrestlerName}`,
            revenue: 0,
            expense: offer.signingBonus,
            net: -offer.signingBonus,
            balanceAfter: nextBalance,
          },
          ...state.ledger,
        ]
      : state.ledger;

  if (session.targetType === 'free_agent') {
    const agent = state.freeAgents.find((w) => w.id === session.wrestlerId);
    if (!agent) return { ok: false, message: 'Free agent not found.', state };
    const signed: Wrestler = {
      ...agent,
      contract: {
        weeklyWage: offer.weeklyWage,
        weeksRemaining: offer.weeks,
        exclusive: offer.exclusive,
      },
      morale: clamp(92 + (offer.perk !== 'none' ? 5 : 0), 1, 100),
      lastAppearanceWeek: state.week,
      askingWage: Math.round(offer.weeklyWage * 1.06),
    };
    return {
      ok: true,
      message: `Signed ${agent.name} (${offer.weeks}w @ $${offer.weeklyWage.toLocaleString()}/wk${offer.exclusive ? ' Exclusive' : ' Open'}).`,
      state: {
        ...state,
        balance: nextBalance,
        roster: [...state.roster, signed],
        freeAgents: state.freeAgents.filter((w) => w.id !== agent.id),
        ledger,
        lastSavedAt: new Date().toISOString(),
      },
    };
  }

  const w = state.roster.find((r) => r.id === session.wrestlerId);
  if (!w) return { ok: false, message: 'Wrestler not found.', state };
  const roster = state.roster.map((r) =>
    r.id === w.id
      ? {
          ...r,
          contract: {
            weeklyWage: offer.weeklyWage,
            weeksRemaining: offer.weeks,
            exclusive: offer.exclusive,
          },
          morale: clamp(r.morale + 12 + (offer.perk !== 'none' ? 4 : 0), 1, 100),
          askingWage: Math.round(offer.weeklyWage * 1.08),
        }
      : r
  );
  return {
    ok: true,
    message: `Extended ${w.name} (${offer.weeks}w @ $${offer.weeklyWage.toLocaleString()}/wk).`,
    state: {
      ...state,
      balance: nextBalance,
      roster,
      ledger,
      lastSavedAt: new Date().toISOString(),
    },
  };
}
