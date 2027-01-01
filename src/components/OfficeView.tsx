import { AlertTriangle, ArrowRight, Calendar, ChevronRight, FastForward, Flame, Globe, ShieldCheck, Sparkles, Trophy, Tv } from 'lucide-react';
import { getBrandTheme } from '../game/brandThemes';
import { createInitialDeals } from '../game/deals';
import { getCurrentShow, getRoadToPleSummary, GM_BACKSTAGE_ACTIONS } from '../game/engine';
import { formatFans, formatMoney, formatWeekDate } from '../game/format';
import { createInitialRivals } from '../game/seed';
import { GameState, GmActionId, NavView } from '../game/types';
import { PromotionEmblem } from './BrandMark';
import { MediaImage } from './MediaImage';
import { Sparkline } from './Sparkline';

interface OfficeViewProps {
  state: GameState;
  onNavigate: (view: NavView) => void;
  onLaunchShow: () => void;
  onQuickSim: (mode: 'one_week' | 'next_ppv') => void;
  onGmAction?: (actionId: GmActionId) => void;
  onSelectWrestler: (id: string) => void;
}

export function OfficeView({
  state,
  onNavigate,
  onLaunchShow,
  onQuickSim,
  onGmAction,
  onSelectWrestler,
}: OfficeViewProps) {
  const show = getCurrentShow(state);
  const brandTheme = getBrandTheme(state.promotionId);
  const roadToPle = getRoadToPleSummary(state);
  const nextPpv = roadToPle.nextPle;
  const gmActionUsedThisWeek = state.gmActionsUsedWeek === state.week;
  const activeShots = state.contenderShots ?? [];
  const activeStories = state.storylines.filter((s) => s.active).slice(0, 4);
  const unreadInbox = state.inbox.filter((m) => !m.read || !m.resolved).slice(0, 4);
  const injured = state.roster.filter((w) => w.injury !== null);
  const expiring = state.roster.filter((w) => w.contract.weeksRemaining <= 10);
  const plannedMinutes = state.currentCard.reduce((sum, s) => sum + s.plannedMinutes, 0);
  const weeklyPayroll = state.roster.reduce((sum, w) => sum + w.contract.weeklyWage, 0);
  const rivals = state.rivals && state.rivals.length > 0 ? state.rivals : createInitialRivals(state.promotionId);
  const allRatings = [
    { shortName: state.promotion.shortName, rating: state.tvRating, isPlayer: true },
    ...rivals.map((r) => ({ shortName: r.shortName, rating: r.tvRating, isPlayer: false })),
  ].sort((a, b) => b.rating - a.rating);
  const tvRank = allRatings.findIndex((r) => r.isPlayer) + 1;
  const closestRival = allRatings.find((r) => !r.isPlayer);
  const counterThreat = rivals.find(
    (r) => r.counterProgram && (r.counterProgram.targetWeek === state.week || r.counterProgram.targetWeek === state.week + 1)
  );

  return (
    <div className="space-y-6">
      {/* Hero Upcoming Show Card */}
      <section className="relative overflow-hidden rounded-lg border border-brand-line bg-brand-surface">
        <div className="h-1 w-full brand-top-stripe" aria-hidden="true" />
        <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-7 p-6 sm:p-7 flex flex-col justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-2.5 text-xs text-brand-muted">
                <PromotionEmblem promotionId={state.promotionId} className="h-4 w-auto shrink-0" />
                <span className="text-brand-accent-text font-medium">
                  {show.tier === 'ppv' ? 'Premium Live Event' : 'Weekly Television'}
                </span>
                <span aria-hidden="true">·</span>
                <span>Week {state.week}</span>
                <span aria-hidden="true">·</span>
                <span>{formatWeekDate(state.week, state.year)}</span>
              </div>
              <h1 className="mt-2.5 font-display text-4xl sm:text-5xl font-bold tracking-wide text-brand-ink leading-[1.02]">
                {show.name}
              </h1>
              <p className="mt-2 text-sm text-brand-body">
                {show.venue} · {show.city} · Capacity {show.capacity.toLocaleString()}
              </p>

              <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-brand-muted tabular-nums">
                <div>
                  Segments booked:{' '}
                  <span className="text-brand-ink font-mono-num">{state.currentCard.length}</span>
                </div>
                <div>
                  Runtime:{' '}
                  <span className="text-brand-ink font-mono-num">
                    {plannedMinutes} / {show.targetMinutes} min
                  </span>
                </div>
                {nextPpv && (
                  <div>
                    Next PPV:{' '}
                    <span className="text-brand-ink">
                      {nextPpv.name} (Wk {nextPpv.week})
                    </span>
                  </div>
                )}
              </div>
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onNavigate('book')}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-md bg-brand-accent text-brand-accent-ink text-sm font-semibold hover:bg-brand-accent-hover transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                Book Card
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={onLaunchShow}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-md bg-brand-raised border border-brand-line text-brand-ink text-sm font-medium hover:border-brand-accent transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                Run Show Live
              </button>
              <button
                type="button"
                onClick={() => onQuickSim('one_week')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-md bg-brand-surface border border-brand-line text-xs font-medium text-brand-body hover:text-brand-ink hover:border-brand-accent transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <FastForward className="h-3.5 w-3.5" />
                Sim Week
              </button>
              {nextPpv && nextPpv.week > state.week && (
                <button
                  type="button"
                  onClick={() => onQuickSim('next_ppv')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-md bg-brand-surface border border-brand-line text-xs font-medium text-brand-accent-text hover:border-brand-accent transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <FastForward className="h-3.5 w-3.5" />
                  Sim to PPV
                </button>
              )}
            </div>
          </div>

          <div className="lg:col-span-5 relative min-h-[190px] lg:min-h-full">
            <MediaImage
              src="/src/assets/images/arena_tv_banner_1798587999435.jpg"
              alt="Packed wrestling arena during television main event"
              className="absolute inset-0 h-full w-full object-cover object-center"
            />
            <div
              className="absolute inset-0"
              style={{
                background: `linear-gradient(90deg, var(--brand-surface) 0%, ${brandTheme.colors.heroGlow} 55%, transparent 100%)`,
              }}
            />
            <div
              className="absolute inset-0"
              style={{
                background: 'linear-gradient(0deg, var(--brand-surface) 0%, transparent 65%)',
                opacity: 0.78,
              }}
            />
          </div>
        </div>
      </section>

      {/* Rival Counter-Programming Alert */}
      {counterThreat && counterThreat.counterProgram && (
        <section className="rounded-lg border border-[#6E2D36] bg-[#1F1013] px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <AlertTriangle className="h-4 w-4 text-[#F08A94] shrink-0 mt-0.5" />
            <div className="min-w-0 text-xs">
              <div className="font-semibold text-brand-ink">
                {counterThreat.counterProgram.targetWeek === state.week
                  ? `Counter-Programming Tonight · ${counterThreat.shortName} ${counterThreat.counterProgram.eventName}`
                  : `Upcoming Threat (Wk ${counterThreat.counterProgram.targetWeek}) · ${counterThreat.shortName} ${counterThreat.counterProgram.eventName}`}
              </div>
              <p className="text-brand-muted mt-0.5">
                {counterThreat.counterProgram.headlineMatch} · Target{' '}
                <span className="font-mono-num text-[#F08A94]">
                  {counterThreat.counterProgram.strength.toFixed(2)}★
                </span>{' '}
                to defend TV share.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('book')}
              className="px-3 py-1.5 rounded-md bg-brand-accent text-brand-accent-ink text-xs font-semibold hover:bg-brand-accent-hover transition-colors cursor-pointer whitespace-nowrap"
            >
              Stack Card
            </button>
            <button
              type="button"
              onClick={() => onNavigate('competition')}
              className="px-3 py-1.5 rounded-md bg-brand-raised border border-brand-line text-xs text-brand-body hover:text-brand-ink transition-colors cursor-pointer whitespace-nowrap"
            >
              Rival Intel
            </button>
          </div>
        </section>
      )}

      {/* 4-Column Executive KPI Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 border border-brand-line rounded-lg bg-brand-surface divide-y lg:divide-y-0 lg:divide-x divide-brand-line">
        <div className="p-5">
          <div className="text-xs text-brand-muted">Treasury Balance</div>
          <div className="mt-1.5 font-mono-num text-2xl font-semibold text-brand-ink">
            {formatMoney(state.balance, true)}
          </div>
          <div className="mt-1 text-xs text-brand-dim font-mono-num">
            Payroll {formatMoney(weeklyPayroll, true)} / wk
          </div>
        </div>
        <div className="p-5">
          <div className="text-xs text-brand-muted">TV Rating</div>
          <div className="mt-1.5 font-mono-num text-2xl font-semibold text-brand-ink">
            {state.tvRating.toFixed(2)}
          </div>
          <div className="mt-1 text-xs text-brand-dim">
            {state.lastShowResult ? (
              <span className={state.lastShowResult.tvRatingDelta >= 0 ? 'text-[#22A06B]' : 'text-[#E06C78]'}>
                {state.lastShowResult.tvRatingDelta >= 0 ? '+' : ''}
                {state.lastShowResult.tvRatingDelta.toFixed(2)} last week
              </span>
            ) : (
              'Season premiere ready'
            )}
          </div>
        </div>
        <div className="p-5">
          <div className="text-xs text-brand-muted">Global Fan Base</div>
          <div className="mt-1.5 font-mono-num text-2xl font-semibold text-brand-ink">
            {formatFans(state.fanBase)}
          </div>
          <div className="mt-1 text-xs text-brand-dim font-mono-num">
            Prestige {state.prestige}/100
          </div>
        </div>
        <div className="p-5">
          <div className="text-xs text-brand-muted">Board Confidence</div>
          <div className="mt-1.5 font-mono-num text-2xl font-semibold text-brand-ink">
            {state.boardConfidence}%
          </div>
          <div className="mt-1 text-xs text-brand-dim">
            {state.boardConfidence >= 70 ? 'Secure mandate' : state.boardConfidence >= 45 ? 'Under review' : 'Hot seat'}
          </div>
        </div>
      </section>

      {/* Main 2-Column Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left 7 cols: Road to PLE + GM Actions, Active Storylines & TV Rating Trend */}
        <div className="lg:col-span-7 space-y-6">
          {/* Road to PLE & Weekly GM Front Office Actions */}
          <section className="rounded-lg border border-brand-line bg-brand-surface p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-brand-line-subtle">
              <div>
                <h2 className="font-display text-xl font-bold tracking-wide text-brand-ink inline-flex items-center gap-2">
                  <Flame className="h-4 w-4 text-brand-accent-text" />
                  Road to {nextPpv ? nextPpv.name : 'Next PLE'}
                </h2>
                <p className="text-xs text-brand-muted">
                  {nextPpv
                    ? roadToPle.weeksUntil === 0
                      ? 'PLE broadcast night is live — title & blowoff multipliers active.'
                      : `${roadToPle.weeksUntil} week${roadToPle.weeksUntil === 1 ? '' : 's'} until ${nextPpv.name} · Est. +${roadToPle.projectedGateBonusPct}% gate & buyrate stakes`
                    : 'Monthly Premium Live Event build-up tracker.'}
                </p>
              </div>
              <div className="text-right font-mono-num">
                <div className="text-sm font-semibold text-brand-accent-text">
                  {roadToPle.readinessScore}% Ready
                </div>
                <div className="text-[11px] text-brand-dim">
                  {roadToPle.hotFeudsReady} hot feud{roadToPle.hotFeudsReady === 1 ? '' : 's'} · {roadToPle.activeContenderShots} title shot{roadToPle.activeContenderShots === 1 ? '' : 's'}
                </div>
              </div>
            </div>

            <div className="h-1.5 w-full rounded-full bg-brand-track overflow-hidden">
              <div
                className="h-full rounded-full bg-brand-accent transition-all"
                style={{ width: `${roadToPle.readinessScore}%` }}
              />
            </div>

            {activeShots.length > 0 && (
              <div className="rounded-md bg-brand-sidebar border border-brand-line-subtle px-3.5 py-2.5 space-y-1.5">
                <div className="text-[11px] uppercase tracking-wider text-brand-accent-text font-medium flex items-center gap-1.5">
                  <Trophy className="h-3.5 w-3.5" />
                  Active #1 Contender Title Shots
                </div>
                <div className="space-y-1">
                  {activeShots.slice(0, 3).map((shot) => {
                    const holder = state.roster.find((w) => w.id === shot.wrestlerId);
                    const belt = state.championships.find((c) => c.id === shot.championshipId);
                    if (!holder || !belt) return null;
                    return (
                      <div key={shot.id} className="flex items-center justify-between gap-2 text-xs">
                        <button
                          type="button"
                          onClick={() => onSelectWrestler(holder.id)}
                          className="text-brand-ink font-medium hover:text-brand-accent-text cursor-pointer truncate"
                        >
                          {holder.name}
                        </button>
                        <span className="text-brand-muted truncate">
                          {belt.name} · <span className="text-brand-dim font-mono-num">Book title match for +3.8</span>
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-brand-ink inline-flex items-center gap-1.5">
                  <Sparkles className="h-3.5 w-3.5 text-brand-accent-text" />
                  Weekly GM Executive Action
                </span>
                <span className="text-[11px] text-brand-dim font-mono-num">
                  {gmActionUsedThisWeek ? 'Used this week' : '1 available (Wk ' + state.week + ')'}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {GM_BACKSTAGE_ACTIONS.map((act) => {
                  const pyroBooked = act.id === 'ple_pyro_upgrade' && Boolean(state.pleProductionBoost);
                  const disabled = gmActionUsedThisWeek || pyroBooked || state.balance < act.cost;
                  return (
                    <button
                      key={act.id}
                      type="button"
                      disabled={disabled || !onGmAction}
                      onClick={() => onGmAction?.(act.id)}
                      className={`text-left p-3 rounded-md border transition-colors ${
                        pyroBooked
                          ? 'bg-brand-elevated/60 border-brand-accent/60 text-brand-body cursor-default'
                          : disabled
                          ? 'bg-brand-canvas border-brand-line-subtle text-brand-dim opacity-65 cursor-not-allowed'
                          : 'bg-brand-raised border-brand-line text-brand-ink hover:border-brand-accent cursor-pointer'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs font-semibold truncate">{act.label}</span>
                        {pyroBooked && <ShieldCheck className="h-3.5 w-3.5 text-[#22A06B] shrink-0" />}
                      </div>
                      <div className="mt-1 text-[11px] text-brand-muted leading-snug">{act.summary}</div>
                      <div className="mt-2 font-mono-num text-[11px] text-brand-accent-text">
                        {pyroBooked ? 'Active for next PLE' : formatMoney(act.cost, true)}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          <section className="rounded-lg border border-brand-line bg-brand-surface p-5">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-brand-line-subtle">
              <h2 className="font-display text-xl font-bold tracking-wide text-brand-ink">
                Active Storylines
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('storylines')}
                className="text-xs text-brand-accent-text hover:underline cursor-pointer whitespace-nowrap"
              >
                Manage Feuds
              </button>
            </div>
            {activeStories.length === 0 ? (
              <p className="py-6 text-sm text-brand-muted">No active rivalries. Launch a feud to boost show ratings.</p>
            ) : (
              <div className="divide-y divide-brand-line-subtle">
                {activeStories.map((story) => {
                  const names = story.participantIds
                    .map((id) => state.roster.find((w) => w.id === id)?.name)
                    .filter(Boolean)
                    .join(' vs. ');
                  return (
                    <div key={story.id} className="py-3.5 flex items-center justify-between gap-4">
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-brand-ink truncate">{story.title}</div>
                        <div className="mt-0.5 text-xs text-brand-muted truncate">
                          {names} · Blowoff Wk {story.targetBlowoffWeek}
                        </div>
                      </div>
                      <div className="shrink-0 w-28 text-right">
                        <div className="font-mono-num text-xs text-brand-ink">Heat {story.heat}</div>
                        <div className="mt-1 h-1.5 w-full rounded-full bg-brand-track overflow-hidden">
                          <div
                            className="h-full rounded-full bg-brand-accent"
                            style={{ width: `${story.heat}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          <section className="rounded-lg border border-brand-line bg-brand-surface p-5">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-brand-line-subtle">
              <h2 className="font-display text-xl font-bold tracking-wide text-brand-ink">
                Television Rating Trend
              </h2>
              <span className="text-xs text-brand-muted font-mono-num">
                {state.promotion.tvShowName}
              </span>
            </div>
            <div className="pt-4">
              <Sparkline
                values={state.tvRatingHistory.map((h) => h.rating)}
                labels={state.tvRatingHistory.map((h) =>
                  h.week === 0 ? 'Premiere' : h.week < 0 ? `${h.week}w` : `Wk ${h.week}`
                )}
                color={brandTheme.colors.sparkColor}
                height={108}
                decimals={2}
              />
            </div>
          </section>

          {/* Last Show Summary */}
          {state.lastShowResult && (
            <section className="rounded-lg border border-brand-line bg-brand-surface p-5">
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-brand-line-subtle">
                <h2 className="font-display text-xl font-bold tracking-wide text-brand-ink">
                  Last Broadcast: {state.lastShowResult.showName}
                </h2>
                <span className="font-mono-num text-sm font-semibold text-brand-accent-text">
                  {state.lastShowResult.overallRating.toFixed(2)}★
                </span>
              </div>
              <div className="mt-3 grid grid-cols-3 gap-4 text-xs">
                <div>
                  <div className="text-brand-muted">Attendance</div>
                  <div className="mt-0.5 font-mono-num text-sm text-brand-ink">
                    {state.lastShowResult.attendance.toLocaleString()}
                  </div>
                </div>
                <div>
                  <div className="text-brand-muted">Net Profit</div>
                  <div
                    className={`mt-0.5 font-mono-num text-sm ${
                      state.lastShowResult.financials.netProfit >= 0 ? 'text-[#22A06B]' : 'text-[#E06C78]'
                    }`}
                  >
                    {formatMoney(state.lastShowResult.financials.netProfit, true)}
                  </div>
                </div>
                <div>
                  <div className="text-brand-muted">Peak Heat</div>
                  <div className="mt-0.5 font-mono-num text-sm text-brand-ink">
                    {state.lastShowResult.peakCrowdHeat}/100
                  </div>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-brand-body">
                <span>
                  Match of the Night: <span className="text-brand-ink">{state.lastShowResult.matchOfTheNight}</span>
                </span>
                {state.lastShowResult.mvpWrestler && (
                  <span>
                    Show MVP:{' '}
                    <span className="text-brand-accent-text font-medium">
                      {state.lastShowResult.mvpWrestler.name}
                    </span>
                  </span>
                )}
              </div>
              {state.lastShowResult.pressReactions && state.lastShowResult.pressReactions.length > 0 && (
                <div className="mt-3 pt-3 border-t border-brand-line-subtle space-y-1.5">
                  <div className="text-[11px] uppercase tracking-wider text-brand-dim">Press Buzz</div>
                  {state.lastShowResult.pressReactions.slice(0, 2).map((pr) => (
                    <p key={pr.id} className="text-xs text-brand-body leading-snug">
                      <span className="text-brand-ink font-medium">{pr.source}:</span> {pr.text}
                    </p>
                  ))}
                </div>
              )}
            </section>
          )}
        </div>

        {/* Right 5 cols: Champions, Inbox, Locker Room Watch */}
        <div className="lg:col-span-5 space-y-6">
          <section className="rounded-lg border border-brand-line bg-brand-surface p-5">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-brand-line-subtle">
              <h2 className="font-display text-xl font-bold tracking-wide text-brand-ink">
                Reigning Champions
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('championships')}
                className="text-xs text-brand-accent-text hover:underline cursor-pointer whitespace-nowrap"
              >
                Title History
              </button>
            </div>
            <div className="divide-y divide-brand-line-subtle">
              {state.championships.map((champ) => {
                const holderNames = champ.holderIds
                  .map((id) => state.roster.find((w) => w.id === id)?.name)
                  .filter(Boolean)
                  .join(' & ');
                return (
                  <div key={champ.id} className="py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-xs text-brand-muted truncate">{champ.name}</div>
                      <button
                        type="button"
                        onClick={() => champ.holderIds[0] && onSelectWrestler(champ.holderIds[0])}
                        className="mt-0.5 text-sm font-medium text-brand-ink hover:text-brand-accent-text transition-colors cursor-pointer truncate block text-left"
                      >
                        {holderNames || 'Vacant'}
                      </button>
                    </div>
                    <div className="text-right shrink-0 font-mono-num text-xs text-brand-muted">
                      <div>{champ.defenses} def.</div>
                      <div className="text-brand-accent-text">Prestige {champ.prestige}</div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="rounded-lg border border-brand-line bg-brand-surface p-5">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-brand-line-subtle">
              <h2 className="font-display text-xl font-bold tracking-wide text-brand-ink">
                Front Office Inbox
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('inbox')}
                className="text-xs text-brand-accent-text hover:underline cursor-pointer whitespace-nowrap"
              >
                Open All
              </button>
            </div>
            <div className="divide-y divide-brand-line-subtle">
              {unreadInbox.length === 0 ? (
                <p className="py-4 text-xs text-brand-muted">All backstage memos addressed.</p>
              ) : (
                unreadInbox.map((msg) => (
                  <button
                    key={msg.id}
                    type="button"
                    onClick={() => onNavigate('inbox')}
                    className="w-full py-3 flex items-center justify-between gap-3 text-left hover:bg-brand-raised/70 px-1.5 -mx-1.5 rounded transition-colors cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-brand-ink truncate">{msg.subject}</div>
                      <div className="mt-0.5 text-xs text-brand-muted truncate">
                        {msg.sender} · {!msg.resolved ? 'Action needed' : 'Update'}
                      </div>
                    </div>
                    <ChevronRight className="h-4 w-4 text-brand-dim shrink-0" />
                  </button>
                ))
              )}
            </div>
          </section>

          <section className="rounded-lg border border-brand-line bg-brand-surface p-5">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-brand-line-subtle">
              <h2 className="font-display text-xl font-bold tracking-wide text-brand-ink">
                Medical &amp; Contracts
              </h2>
              <Calendar className="h-4 w-4 text-brand-dim" />
            </div>
            <div className="mt-3 space-y-2.5 text-xs">
              {injured.map((w) => (
                <div key={w.id} className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onSelectWrestler(w.id)}
                    className="text-brand-ink hover:text-brand-accent-text cursor-pointer text-left truncate"
                  >
                    {w.name}
                  </button>
                  <span className="text-[#E06C78] shrink-0 font-mono-num">
                    {w.injury?.name} · {w.injury?.weeksRemaining}w
                  </span>
                </div>
              ))}
              {expiring.map((w) => (
                <div key={`exp-${w.id}`} className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onSelectWrestler(w.id)}
                    className="text-brand-ink hover:text-brand-accent-text cursor-pointer text-left truncate"
                  >
                    {w.name}
                  </button>
                  <span className="text-brand-accent-text shrink-0 font-mono-num">
                    Contract · {w.contract.weeksRemaining}w left
                  </span>
                </div>
              ))}
              {injured.length === 0 && expiring.length === 0 && (
                <p className="text-brand-muted">Full roster cleared and locked into long-term deals.</p>
              )}
            </div>
          </section>

          <section className="rounded-lg border border-brand-line bg-brand-surface p-5">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-brand-line-subtle">
              <h2 className="font-display text-xl font-bold tracking-wide text-brand-ink inline-flex items-center gap-2">
                <Globe className="h-4 w-4 text-brand-accent-text" />
                Industry Standing
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('competition')}
                className="text-xs text-brand-accent-text hover:underline cursor-pointer whitespace-nowrap"
              >
                Compare Rivals
              </button>
            </div>
            <div className="mt-3 flex items-baseline justify-between gap-3">
              <div>
                <span className="font-display text-2xl font-bold text-brand-ink tabular-nums">
                  #{tvRank}
                </span>
                <span className="ml-2 text-xs text-brand-muted">
                  of {allRatings.length} in TV Ratings
                </span>
              </div>
              <span className="font-mono-num text-sm font-semibold text-brand-accent-text">
                {state.tvRating.toFixed(2)}
              </span>
            </div>
            {closestRival && (
              <p className="mt-1.5 text-xs text-brand-muted">
                Top rival: <span className="text-brand-ink">{closestRival.shortName}</span> ({closestRival.rating.toFixed(2)} TV rating)
              </p>
            )}
          </section>

          {(() => {
            const fallback = createInitialDeals(state.promotion);
            const tvDeal = state.tvDeal ?? fallback.tvDeal;
            const sponsorDeal = state.sponsorDeal ?? fallback.sponsorDeal;
            const onTarget = state.tvRating >= tvDeal.targetTvRating;
            return (
              <section className="rounded-lg border border-brand-line bg-brand-surface p-5 space-y-3">
                <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-brand-line-subtle">
                  <h2 className="font-display text-xl font-bold tracking-wide text-brand-ink inline-flex items-center gap-2">
                    <Tv className="h-4 w-4 text-brand-accent-text" />
                    TV &amp; Sponsor Brief
                  </h2>
                  <button
                    type="button"
                    onClick={() => onNavigate('finances')}
                    className="text-xs text-brand-accent-text hover:underline cursor-pointer whitespace-nowrap"
                  >
                    Manage Deals
                  </button>
                </div>
                <div className="text-xs space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-brand-ink font-medium">{tvDeal.networkName}</span>
                    <span className={`font-mono-num ${onTarget ? 'text-[#22A06B]' : 'text-brand-accent-text'}`}>
                      Target {tvDeal.targetTvRating.toFixed(2)} TV
                    </span>
                  </div>
                  <div className="text-brand-muted font-mono-num">
                    {formatMoney(tvDeal.weeklyPayout, true)}/wk · {tvDeal.weeksRemaining}w remaining
                  </div>
                </div>
                <div className="pt-2 border-t border-brand-line-subtle text-xs space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-medium text-brand-accent-text">{sponsorDeal.brandName}</span>
                    <span className="font-mono-num text-[#22A06B]">
                      +{formatMoney(sponsorDeal.bonusPerHit, true)} bonus
                    </span>
                  </div>
                  <p className="text-brand-body leading-snug">{sponsorDeal.objectiveLabel}</p>
                </div>
              </section>
            );
          })()}
        </div>
      </div>
    </div>
  );
}
