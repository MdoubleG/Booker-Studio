import {
  Alignment,
  ArenaSponsorDeal,
  Championship,
  GameState,
  MoneyInTheBankCase,
  PromotionConfig,
  PromotionId,
  SegmentResult,
  ShowCalendarEntry,
  TvNetworkDeal,
  Wrestler,
} from './types';

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export interface TvNetworkTemplate {
  id: string;
  networkName: string;
  tierLabel: string;
  payoutMult: number;
  ppvMult: number;
  targetOffset: number;
  weeks: number;
  note: string;
}

export const TV_NETWORK_CATALOG: TvNetworkTemplate[] = [
  {
    id: 'net_cable_steady',
    networkName: 'USA Prime Cable',
    tierLabel: 'Reliable Cable Deal',
    payoutMult: 0.92,
    ppvMult: 0.95,
    targetOffset: -0.12,
    weeks: 16,
    note: 'Forgiving ratings target with steady guaranteed weekly rights revenue.',
  },
  {
    id: 'net_broadcast_flagship',
    networkName: 'Global Streaming Hub',
    tierLabel: 'Major Rights Partner',
    payoutMult: 1.05,
    ppvMult: 1.08,
    targetOffset: 0.04,
    weeks: 12,
    note: 'Balanced prime-time partner rewarding consistent main-event momentum.',
  },
  {
    id: 'net_high_stakes',
    networkName: 'Apex Broadcast Network',
    tierLabel: 'High-Stakes Prime',
    payoutMult: 1.24,
    ppvMult: 1.22,
    targetOffset: 0.18,
    weeks: 10,
    note: 'Lucrative rights payout with strict weekly TV rating expectations.',
  },
  {
    id: 'net_ppv_syndicate',
    networkName: 'Titan PPV Syndicate',
    tierLabel: 'PLE Powerhouse',
    payoutMult: 0.98,
    ppvMult: 1.38,
    targetOffset: 0.08,
    weeks: 12,
    note: 'Massive premium live event bonuses built for big-show blowoff cards.',
  },
];

export const ARENA_SPONSOR_CATALOG: Omit<ArenaSponsorDeal, 'weeksRemaining' | 'timesCompleted'>[] = [
  {
    id: 'sp_apex_energy',
    brandName: 'APEX VOLTAGE',
    tagline: 'Official Ring Energy Partner',
    accentColor: '#eab308',
    objectiveType: 'stipulation_match',
    objectiveLabel: 'Book at least 1 stipulation match (Ladder, Cage, TLC, No DQ, etc.)',
    bonusPerHit: 38000,
  },
  {
    id: 'sp_valkyrie_gear',
    brandName: 'VALKYRIE COMBAT',
    tagline: 'Championship Fightwear',
    accentColor: '#ec4899',
    objectiveType: 'womens_match',
    objectiveLabel: 'Feature a Women’s Division match reaching 3.0★ or higher',
    bonusPerHit: 40000,
  },
  {
    id: 'sp_metro_auto',
    brandName: 'METRO MOTORS',
    tagline: 'Arena Title Sponsor',
    accentColor: '#38bdf8',
    objectiveType: 'high_attendance',
    objectiveLabel: 'Draw at least 82% of arena capacity',
    bonusPerHit: 34000,
  },
  {
    id: 'sp_titan_apparel',
    brandName: 'TITAN ATHLETICS',
    tagline: 'Pro Locker Room Outfitter',
    accentColor: '#22c55e',
    objectiveType: 'clean_main_event',
    objectiveLabel: 'Deliver a Clean Pin or Submission finish in the Main Event',
    bonusPerHit: 32000,
  },
  {
    id: 'sp_kronos_watches',
    brandName: 'KRONOS ELITE',
    tagline: 'Official Broadcast Timekeeper',
    accentColor: '#f97316',
    objectiveType: 'tag_showcase',
    objectiveLabel: 'Run a Tag Team or Six-Man Tag match rated 3.0★+',
    bonusPerHit: 36000,
  },
];

export function getTvDealCatalog(promotion: PromotionConfig): TvNetworkDeal[] {
  return TV_NETWORK_CATALOG.map((tpl) => ({
    id: tpl.id,
    networkName: tpl.networkName,
    tierLabel: tpl.tierLabel,
    weeklyPayout: Math.round((promotion.broadcastFeePerTv * tpl.payoutMult) / 1000) * 1000,
    ppvBonus: Math.round((promotion.broadcastFeePerPpv * tpl.ppvMult) / 1000) * 1000,
    targetTvRating: Math.round(Math.max(1.2, promotion.startingTvRating + tpl.targetOffset) * 100) / 100,
    weeksRemaining: tpl.weeks,
    signedWeek: 1,
    consecutiveMisses: 0,
  }));
}

export function createInitialDeals(promotion: PromotionConfig): {
  tvDeal: TvNetworkDeal;
  sponsorDeal: ArenaSponsorDeal;
} {
  const tvOptions = getTvDealCatalog(promotion);
  const tvIdx = promotion.id === 'aew' ? 0 : 1;
  const tvDeal = { ...tvOptions[tvIdx] };

  const spTpl = ARENA_SPONSOR_CATALOG[promotion.id === 'wwe_sd' ? 1 : promotion.id === 'aew' ? 0 : 3];
  const sponsorDeal: ArenaSponsorDeal = {
    ...spTpl,
    weeksRemaining: 8,
    timesCompleted: 0,
  };

  return { tvDeal, sponsorDeal };
}

export function signTvNetworkDeal(
  state: GameState,
  dealId: string
): { ok: boolean; message: string; state: GameState } {
  const catalog = getTvDealCatalog(state.promotion);
  const picked = catalog.find((d) => d.id === dealId);
  if (!picked) return { ok: false, message: 'TV network offer not found.', state };

  const current = state.tvDeal;
  if (current && current.id === dealId && current.weeksRemaining > 2) {
    return { ok: false, message: `Already under contract with ${current.networkName}.`, state };
  }

  const buyout = current && current.weeksRemaining > 2 ? Math.round(current.weeklyPayout * 0.25) : 0;
  if (buyout > 0 && state.balance < buyout) {
    return {
      ok: false,
      message: `Need $${buyout.toLocaleString()} early buyout fee to exit ${current?.networkName}.`,
      state,
    };
  }

  const nextBalance = state.balance - buyout;
  const signed: TvNetworkDeal = {
    ...picked,
    signedWeek: state.week,
    consecutiveMisses: 0,
  };

  return {
    ok: true,
    message:
      buyout > 0
        ? `Signed ${signed.networkName} ($${signed.weeklyPayout.toLocaleString()}/wk, buyout -$${buyout.toLocaleString()}).`
        : `Signed ${signed.networkName} ($${signed.weeklyPayout.toLocaleString()}/wk · Target ${signed.targetTvRating.toFixed(2)} TV).`,
    state: {
      ...state,
      balance: nextBalance,
      tvDeal: signed,
      ledger:
        buyout > 0
          ? [
              {
                week: state.week,
                label: `TV Deal Buyout: ${current?.networkName}`,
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

export function signSponsorDeal(
  state: GameState,
  sponsorId: string
): { ok: boolean; message: string; state: GameState } {
  const tpl = ARENA_SPONSOR_CATALOG.find((s) => s.id === sponsorId);
  if (!tpl) return { ok: false, message: 'Sponsor offer not found.', state };

  const sponsorDeal: ArenaSponsorDeal = {
    ...tpl,
    weeksRemaining: 8,
    timesCompleted: 0,
  };

  return {
    ok: true,
    message: `Partnered with ${sponsorDeal.brandName} (+$${sponsorDeal.bonusPerHit.toLocaleString()} per met objective).`,
    state: {
      ...state,
      sponsorDeal,
      lastSavedAt: new Date().toISOString(),
    },
  };
}

export function checkSponsorObjective(
  sponsor: ArenaSponsorDeal,
  show: ShowCalendarEntry,
  attendance: number,
  segments: SegmentResult[],
  roster: Wrestler[]
): boolean {
  const matches = segments.filter((s) => s.type === 'match');
  if (matches.length === 0) return false;

  switch (sponsor.objectiveType) {
    case 'stipulation_match':
      return matches.some((m) => m.matchType !== 'singles' && m.matchType !== 'tag');
    case 'womens_match':
      return matches.some((m) => {
        if (m.rating < 3.0 || m.participantIds.length === 0) return false;
        return m.participantIds.every((id) => roster.find((w) => w.id === id)?.gender === 'female');
      });
    case 'tag_showcase':
      return matches.some(
        (m) => (m.matchType === 'tag' || m.matchType === 'six_man_tag') && m.rating >= 3.0
      );
    case 'high_attendance':
      return show.capacity > 0 && attendance / show.capacity >= 0.82;
    case 'clean_main_event': {
      const main = matches[matches.length - 1];
      return Boolean(main && (main.finish === 'clean_pin' || main.finish === 'submission'));
    }
    default:
      return false;
  }
}

export function evaluateWeeklyDeals(
  state: GameState,
  show: ShowCalendarEntry,
  tvRating: number,
  attendance: number,
  segments: SegmentResult[]
): {
  tvDeal: TvNetworkDeal;
  sponsorDeal: ArenaSponsorDeal;
  sponsorHit: boolean;
  sponsorBonus: number;
  news: string[];
} {
  const fallback = createInitialDeals(state.promotion);
  const currentTv = state.tvDeal ?? fallback.tvDeal;
  const currentSp = state.sponsorDeal ?? fallback.sponsorDeal;
  const news: string[] = [];

  const hitTv = tvRating >= currentTv.targetTvRating;
  const nextMisses = hitTv ? 0 : currentTv.consecutiveMisses + 1;
  let nextWeeklyPayout = currentTv.weeklyPayout;
  let nextWeeksLeft = Math.max(0, currentTv.weeksRemaining - 1);

  if (hitTv) {
    news.push(`${currentTv.networkName} happy with ${tvRating.toFixed(2)} rating (Target ${currentTv.targetTvRating.toFixed(2)}).`);
  } else if (nextMisses >= 3) {
    nextWeeklyPayout = Math.round(nextWeeklyPayout * 0.92);
    news.push(`${currentTv.networkName} trimmed weekly payout by 8% after 3 straight ratings misses.`);
  }

  let nextTv: TvNetworkDeal = {
    ...currentTv,
    weeklyPayout: nextWeeklyPayout,
    weeksRemaining: nextWeeksLeft,
    consecutiveMisses: nextMisses,
  };
  if (nextTv.weeksRemaining <= 0) {
    nextTv = { ...getTvDealCatalog(state.promotion)[1], signedWeek: state.week + 1 };
    news.push(`TV contract renewed on ${nextTv.networkName}.`);
  }

  const sponsorHit = checkSponsorObjective(currentSp, show, attendance, segments, state.roster);
  const sponsorBonus = sponsorHit ? currentSp.bonusPerHit : 0;
  let nextSp: ArenaSponsorDeal = {
    ...currentSp,
    weeksRemaining: Math.max(0, currentSp.weeksRemaining - 1),
    timesCompleted: currentSp.timesCompleted + (sponsorHit ? 1 : 0),
  };
  if (sponsorHit) {
    news.push(`Sponsor bonus: ${currentSp.brandName} paid +$${sponsorBonus.toLocaleString()} (${currentSp.objectiveLabel}).`);
  }
  if (nextSp.weeksRemaining <= 0) {
    const nextIdx = (ARENA_SPONSOR_CATALOG.findIndex((x) => x.id === nextSp.id) + 1) % ARENA_SPONSOR_CATALOG.length;
    nextSp = { ...ARENA_SPONSOR_CATALOG[nextIdx], weeksRemaining: 8, timesCompleted: 0 };
  }

  return { tvDeal: nextTv, sponsorDeal: nextSp, sponsorHit, sponsorBonus, news };
}

export function createInitialBriefcases(promotionId: PromotionId): MoneyInTheBankCase[] {
  if (promotionId === 'wwe_raw') {
    return [
      {
        id: 'mitb_raw_men',
        label: 'Men’s Money in the Bank Briefcase',
        division: 'men',
        holderId: 'raw_drew',
        wonWeek: -8,
        expiresWeek: 40,
      },
      {
        id: 'mitb_raw_women',
        label: 'Women’s Money in the Bank Briefcase',
        division: 'women',
        holderId: null,
        wonWeek: 0,
        expiresWeek: 40,
      },
    ];
  }
  if (promotionId === 'wwe_sd') {
    return [
      {
        id: 'mitb_sd_women',
        label: 'Women’s Money in the Bank Briefcase',
        division: 'women',
        holderId: 'sd_chelsea',
        wonWeek: -6,
        expiresWeek: 40,
      },
      {
        id: 'mitb_sd_men',
        label: 'Men’s Money in the Bank Briefcase',
        division: 'men',
        holderId: null,
        wonWeek: 0,
        expiresWeek: 40,
      },
    ];
  }
  return [
    {
      id: 'mitb_aew_men',
      label: 'Casino Gauntlet World Contract',
      division: 'men',
      holderId: 'aew_mjf',
      wonWeek: -5,
      expiresWeek: 40,
    },
    {
      id: 'mitb_aew_women',
      label: 'Women’s Casino Gauntlet Contract',
      division: 'women',
      holderId: null,
      wonWeek: 0,
      expiresWeek: 40,
    },
  ];
}

export function canCashInOnSegment(
  seg: SegmentResult,
  briefcases: MoneyInTheBankCase[] | undefined,
  championships: Championship[],
  roster: Wrestler[],
  currentWeek?: number
): { caseItem: MoneyInTheBankCase; championship: Championship; holder: Wrestler; champion: Wrestler | null } | null {
  if (seg.type !== 'match' || seg.isCashIn || !seg.championshipId || !briefcases || briefcases.length === 0) {
    return null;
  }
  const champ = championships.find((c) => c.id === seg.championshipId);
  if (!champ || (champ.division !== 'world' && champ.division !== 'women')) return null;

  const targetDiv: 'men' | 'women' = champ.division === 'women' ? 'women' : 'men';
  const caseItem = briefcases.find(
    (b) =>
      b.division === targetDiv &&
      Boolean(b.holderId) &&
      (currentWeek === undefined || currentWeek <= b.expiresWeek)
  );
  if (!caseItem || !caseItem.holderId) return null;

  const holder = roster.find((w) => w.id === caseItem.holderId);
  if (!holder || holder.injury) return null;

  // Determine who leaves the original match holding the belt
  const cleanTitleFlip =
    seg.finish !== 'dq' &&
    seg.finish !== 'countout' &&
    seg.winnerIds.length > 0 &&
    !seg.winnerIds.every((id) => champ.holderIds.includes(id));
  const reigningChampId = cleanTitleFlip ? seg.winnerIds[0] : champ.holderIds[0];

  if (reigningChampId === holder.id) return null;
  const champion = roster.find((w) => w.id === reigningChampId) ?? null;

  return { caseItem, championship: champ, holder, champion };
}

export function getCrowdReaction(w: Pick<Wrestler, 'crowdReaction' | 'alignment' | 'popularity'>): number {
  if (typeof w.crowdReaction === 'number' && !Number.isNaN(w.crowdReaction)) {
    return clamp(Math.round(w.crowdReaction), -100, 100);
  }
  const mag = clamp(Math.round(w.popularity * 0.72), 18, 92);
  return w.alignment === 'face' ? mag : -mag;
}

export function getCrowdReactionBadge(
  reaction: number,
  alignment: Alignment
): { label: string; tone: 'hot_face' | 'over' | 'mixed' | 'heat' | 'nuclear_heel' | 'disconnect' } {
  if (alignment === 'face' && reaction < -10) {
    return { label: 'Fans Turning', tone: 'disconnect' };
  }
  if (alignment === 'heel' && reaction > 10) {
    return { label: 'Cheered Heel', tone: 'disconnect' };
  }
  if (reaction >= 68) return { label: 'Red-Hot Babyface', tone: 'hot_face' };
  if (reaction >= 25) return { label: 'Over Babyface', tone: 'over' };
  if (reaction <= -68) return { label: 'Nuclear Heat', tone: 'nuclear_heel' };
  if (reaction <= -25) return { label: 'True Heel Heat', tone: 'heat' };
  return { label: 'Mixed Reaction', tone: 'mixed' };
}

export function updateCrowdReactionsAfterShow(
  roster: Wrestler[],
  segments: SegmentResult[]
): Wrestler[] {
  const segByWrestler = new Map<string, SegmentResult[]>();
  for (const seg of segments) {
    for (const pid of seg.participantIds) {
      const list = segByWrestler.get(pid) ?? [];
      list.push(seg);
      segByWrestler.set(pid, list);
    }
  }

  return roster.map((w) => {
    let reaction = getCrowdReaction(w);
    const list = segByWrestler.get(w.id);

    if (!list || list.length === 0) {
      // Gentle regression toward neutral when off TV
      if (reaction > 12) reaction = Math.max(12, reaction - 1);
      if (reaction < -12) reaction = Math.min(-12, reaction + 1);
      return { ...w, crowdReaction: reaction };
    }

    for (const seg of list) {
      const won = seg.winnerIds.includes(w.id);
      if (w.alignment === 'face') {
        if (won && seg.rating >= 3.5) reaction += 4;
        else if (!won && seg.finish === 'clean_pin' && seg.rating < 3.0) reaction -= 6;
        else if (seg.rating >= 4.0) reaction += 3;
        else if (seg.rating < 2.25) reaction -= 5;
      } else {
        // Heel
        if (seg.finish === 'interference' || seg.finish === 'dq' || seg.finish === 'roll_up') {
          reaction -= won ? 7 : 3;
        } else if (seg.type === 'promo' && seg.rating >= 3.25) {
          reaction -= 5;
        } else if (won && seg.rating >= 4.25 && seg.finish === 'clean_pin') {
          // Fans start respecting/cheering dominant clean bangers by heels
          reaction += 6;
        } else if (seg.rating < 2.25) {
          reaction += 4; // go-away apathy softens heel heat
        }
      }
      if (seg.isCashIn && won) {
        reaction = w.alignment === 'heel' ? clamp(reaction - 16, -100, 100) : clamp(reaction + 16, -100, 100);
      }
    }

    return { ...w, crowdReaction: clamp(reaction, -100, 100) };
  });
}

export function stageAlignmentTurn(
  state: GameState,
  wrestlerId: string,
  opts?: { note?: string; free?: boolean }
): { ok: boolean; message: string; state: GameState } {
  const target = state.roster.find((w) => w.id === wrestlerId);
  if (!target) return { ok: false, message: 'Wrestler not found.', state };

  if (!opts?.free && target.lastTurnWeek !== undefined && state.week - target.lastTurnWeek < 3) {
    return {
      ok: false,
      message: `${target.name} turned recently (Week ${target.lastTurnWeek}). Wait at least 3 weeks between major turns.`,
      state,
    };
  }

  const nextAlign: Alignment = target.alignment === 'face' ? 'heel' : 'face';
  const nextReaction = nextAlign === 'face' ? 72 : -76;

  const roster = state.roster.map((w) =>
    w.id === wrestlerId
      ? {
          ...w,
          alignment: nextAlign,
          crowdReaction: nextReaction,
          momentum: clamp(w.momentum + 10, 1, 100),
          popularity: clamp(w.popularity + 2, 1, 100),
          lastTurnWeek: state.week,
        }
      : w
  );

  // Boost heat on any active storyline featuring the turning wrestler
  const storylines = state.storylines.map((s) => {
    if (!s.active || !s.participantIds.includes(wrestlerId)) return s;
    const nextHeat = clamp(s.heat + 10, 10, 100);
    return {
      ...s,
      heat: nextHeat,
      intensity: (nextHeat >= 82 ? 3 : nextHeat >= 60 ? 2 : s.intensity) as 1 | 2 | 3,
    };
  });

  const turnLabel = nextAlign === 'heel' ? 'SHOCKING HEEL TURN' : 'MASSIVE BABYFACE TURN';
  const headlineText = opts?.note
    ? opts.note
    : `${turnLabel}: ${target.name} stunned the arena and flipped ${nextAlign.toUpperCase()}!`;

  return {
    ok: true,
    message: headlineText,
    state: {
      ...state,
      roster,
      storylines,
      industryNews: [
        {
          week: state.week,
          promotionShort: state.promotion.shortName,
          text: headlineText,
        },
        ...(state.industryNews ?? []),
      ].slice(0, 18),
      lastSavedAt: new Date().toISOString(),
    },
  };
}
