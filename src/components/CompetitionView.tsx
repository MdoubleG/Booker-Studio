import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Award,
  Flame,
  Globe,
  Minus,
  Swords,
  TrendingUp,
  Users,
} from 'lucide-react';
import { getBrandTheme } from '../game/brandThemes';
import { formatFans } from '../game/format';
import { createInitialIndustryNews, createInitialRivals } from '../game/seed';
import { GameState } from '../game/types';

type SortMetric = 'tvRating' | 'fanBase' | 'prestige' | 'avgShowRating';

interface StandingRow {
  id: string;
  name: string;
  shortName: string;
  homeCity: string;
  tvShowName: string;
  styleIdentity: string;
  isPlayer: boolean;
  tvRating: number;
  tvRatingDelta: number;
  fanBase: number;
  prestige: number;
  avgShowRating: number;
  lastShowRating: number;
  lastAttendance: number;
  worldChampion: string;
  topStar: string;
  momentumTrend: 'rising' | 'steady' | 'cooling';
  recentHeadline: string;
  color: string;
  h2hWins: number;
  h2hLosses: number;
  counterActiveThisWeek: boolean;
  history: { week: number; rating: number }[];
}

const RIVAL_LINE_COLORS = ['#22A06B', '#A855F7', '#E06C78', '#38BDF8'];

interface CompetitionViewProps {
  state: GameState;
}

export function CompetitionView({ state }: CompetitionViewProps) {
  const [sortMetric, setSortMetric] = useState<SortMetric>('tvRating');
  const brandTheme = getBrandTheme(state.promotionId);

  const rivals = useMemo(
    () => (state.rivals && state.rivals.length > 0 ? state.rivals : createInitialRivals(state.promotionId)),
    [state.rivals, state.promotionId]
  );

  const [selectedRivalId, setSelectedRivalId] = useState<string>(() => rivals[0]?.id ?? '');

  const activeRival = useMemo(
    () => rivals.find((r) => r.id === selectedRivalId) ?? rivals[0] ?? null,
    [rivals, selectedRivalId]
  );

  const news = useMemo(
    () =>
      state.industryNews && state.industryNews.length > 0
        ? state.industryNews
        : createInitialIndustryNews(state.promotionId),
    [state.industryNews, state.promotionId]
  );

  const activeThreats = useMemo(
    () =>
      rivals
        .filter((r) => r.counterProgram && r.counterProgram.targetWeek >= state.week)
        .map((r) => ({ rival: r, program: r.counterProgram! })),
    [rivals, state.week]
  );

  const playerAvgShow = useMemo(() => {
    if (state.showHistory.length === 0) {
      return state.promotion.startingPrestige >= 85 ? 4.0 : state.promotion.startingPrestige >= 70 ? 3.8 : 3.4;
    }
    const sum = state.showHistory.reduce((acc, s) => acc + s.overallRating, 0);
    return Math.round((sum / state.showHistory.length) * 100) / 100;
  }, [state.showHistory, state.promotion.startingPrestige]);

  const playerWorldChamp = useMemo(() => {
    const world = state.championships.find((c) => c.division === 'world') ?? state.championships[0];
    if (!world || world.holderIds.length === 0) return 'Vacant';
    return world.holderIds
      .map((id) => state.roster.find((w) => w.id === id)?.name ?? 'Vacant')
      .join(' & ');
  }, [state.championships, state.roster]);

  const playerTopStar = useMemo(() => {
    const sorted = [...state.roster].sort((a, b) => b.popularity - a.popularity);
    return sorted[0]?.name ?? '—';
  }, [state.roster]);

  const totalPlayerH2hWins = rivals.reduce((sum, r) => sum + (r.weeklyLossesVsPlayer ?? 0), 0);
  const totalPlayerH2hLosses = rivals.reduce((sum, r) => sum + (r.weeklyWinsVsPlayer ?? 0), 0);

  const rows: StandingRow[] = useMemo(() => {
    const lastDelta = state.lastShowResult?.tvRatingDelta ?? 0;
    const playerRow: StandingRow = {
      id: state.promotionId,
      name: state.promotion.name,
      shortName: state.promotion.shortName,
      homeCity: state.promotion.homeCity,
      tvShowName: state.promotion.tvShowName,
      styleIdentity: state.promotion.styleIdentity,
      isPlayer: true,
      tvRating: state.tvRating,
      tvRatingDelta: lastDelta,
      fanBase: state.fanBase,
      prestige: state.prestige,
      avgShowRating: playerAvgShow,
      lastShowRating: state.lastShowResult?.overallRating ?? playerAvgShow,
      lastAttendance: state.lastShowResult?.attendance ?? Math.round((state.calendar[0]?.capacity ?? 12000) * 0.86),
      worldChampion: playerWorldChamp,
      topStar: playerTopStar,
      momentumTrend: lastDelta >= 0.04 ? 'rising' : lastDelta <= -0.04 ? 'cooling' : 'steady',
      recentHeadline: state.lastShowResult
        ? `${state.lastShowResult.showName} delivered ${state.lastShowResult.overallRating.toFixed(2)}★ before ${state.lastShowResult.attendance.toLocaleString()} fans.`
        : `Preparing for Week ${state.week} broadcast of ${state.promotion.tvShowName}.`,
      color: brandTheme.colors.sparkColor,
      h2hWins: totalPlayerH2hWins,
      h2hLosses: totalPlayerH2hLosses,
      counterActiveThisWeek: false,
      history: state.tvRatingHistory.map((p) => ({ week: p.week, rating: p.rating })),
    };

    const rivalRows: StandingRow[] = rivals.map((r, idx) => ({
      id: r.id,
      name: r.name,
      shortName: r.shortName,
      homeCity: r.homeCity,
      tvShowName: r.tvShowName,
      styleIdentity: r.styleIdentity,
      isPlayer: false,
      tvRating: r.tvRating,
      tvRatingDelta: r.tvRatingDelta,
      fanBase: r.fanBase,
      prestige: r.prestige,
      avgShowRating: r.avgShowRating,
      lastShowRating: r.lastShowRating,
      lastAttendance: r.lastAttendance,
      worldChampion: r.worldChampion,
      topStar: r.topStar,
      momentumTrend: r.momentumTrend,
      recentHeadline: r.recentHeadline,
      color: RIVAL_LINE_COLORS[idx % RIVAL_LINE_COLORS.length],
      h2hWins: r.weeklyWinsVsPlayer ?? 0,
      h2hLosses: r.weeklyLossesVsPlayer ?? 0,
      counterActiveThisWeek: r.counterProgram?.targetWeek === state.week,
      history: r.tvRatingHistory,
    }));

    return [playerRow, ...rivalRows];
  }, [
    state,
    rivals,
    playerAvgShow,
    playerWorldChamp,
    playerTopStar,
    brandTheme.colors.sparkColor,
    totalPlayerH2hWins,
    totalPlayerH2hLosses,
  ]);

  const sortedRows = useMemo(
    () => [...rows].sort((a, b) => b[sortMetric] - a[sortMetric]),
    [rows, sortMetric]
  );

  const getRank = (metric: SortMetric) => {
    const ordered = [...rows].sort((a, b) => b[metric] - a[metric]);
    return ordered.findIndex((r) => r.isPlayer) + 1;
  };

  // Build aligned SVG chart domain
  const chartData = useMemo(() => {
    const weekSet = new Set<number>();
    rows.forEach((r) => r.history.forEach((p) => weekSet.add(p.week)));
    const weeks = Array.from(weekSet).sort((a, b) => a - b).slice(-10);
    const allRatings = rows.flatMap((r) => r.history.filter((p) => weeks.includes(p.week)).map((p) => p.rating));
    const minVal = Math.max(0.2, Math.floor((Math.min(...allRatings) - 0.2) * 2) / 2);
    const maxVal = Math.ceil((Math.max(...allRatings) + 0.2) * 2) / 2;
    return { weeks, minVal, maxVal: Math.max(minVal + 0.5, maxVal) };
  }, [rows]);

  const chartW = 720;
  const chartH = 210;
  const padL = 42;
  const padR = 16;
  const padT = 16;
  const padB = 28;
  const innerW = chartW - padL - padR;
  const innerH = chartH - padT - padB;

  const getX = (idx: number, total: number) =>
    total <= 1 ? padL + innerW / 2 : padL + (idx / (total - 1)) * innerW;
  const getY = (val: number) =>
    padT + innerH - ((val - chartData.minVal) / (chartData.maxVal - chartData.minVal)) * innerH;

  const yTicks = [
    chartData.maxVal,
    chartData.minVal + (chartData.maxVal - chartData.minVal) * 0.5,
    chartData.minVal,
  ];

  const sortTabs: { id: SortMetric; label: string }[] = [
    { id: 'tvRating', label: 'TV Rating' },
    { id: 'fanBase', label: 'Fan Base' },
    { id: 'prestige', label: 'Prestige' },
    { id: 'avgShowRating', label: 'Show Quality' },
  ];

  const activeRivalIdx = rivals.findIndex((r) => r.id === activeRival?.id);
  const activeRivalColor = RIVAL_LINE_COLORS[Math.max(0, activeRivalIdx) % RIVAL_LINE_COLORS.length];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-wide text-brand-ink">
            Industry Competition
          </h1>
          <p className="text-sm text-brand-muted mt-1">
            Track rival rosters, live championship reigns, mega-feuds, and counter-programming wars.
          </p>
        </div>
        <div className="inline-flex items-center gap-3 text-xs text-brand-muted tabular-nums">
          <span className="inline-flex items-center gap-1.5">
            <Globe className="h-4 w-4 text-brand-accent-text" />
            {rows.length} Tracked Promotions
          </span>
          <span className="text-brand-dim">·</span>
          <span>
            Ratings War H2H:{' '}
            <strong className="font-mono-num text-brand-ink">
              {totalPlayerH2hWins}W–{totalPlayerH2hLosses}L
            </strong>
          </span>
        </div>
      </div>

      {/* Counter-Programming Threat Banner */}
      {activeThreats.length > 0 && (
        <section className="rounded-lg border border-[#6E2D36] bg-[#1F1013] p-4 space-y-2.5">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#F08A94]">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              Rival Counter-Programming Alert
            </div>
            <span className="text-[11px] font-mono-num text-brand-muted">
              Aggression {((state.settings?.rivalAggression ?? 1)).toFixed(2)}×
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {activeThreats.map(({ rival, program }) => {
              const isTonight = program.targetWeek === state.week;
              return (
                <div
                  key={`${rival.id}-${program.targetWeek}`}
                  className="rounded-md border border-[#52242B] bg-brand-sidebar/90 p-3 space-y-1"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-brand-ink">
                      {rival.shortName}: {program.eventName}
                    </span>
                    <span
                      className={`font-mono-num text-[11px] font-semibold ${
                        isTonight ? 'text-[#F08A94]' : 'text-brand-accent-text'
                      }`}
                    >
                      {isTonight ? 'AIRING THIS WEEK' : `Week ${program.targetWeek}`}
                    </span>
                  </div>
                  <p className="text-xs text-brand-body">{program.headlineMatch}</p>
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] text-brand-muted font-mono-num">
                    <span>Projected Rating: {program.strength.toFixed(2)}★</span>
                    <span>TV Share Pressure: -{program.tvPressure.toFixed(2)} if outbooked</span>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Rank Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-brand-line border border-brand-line rounded-lg overflow-hidden">
        <div className="bg-brand-surface p-4">
          <div className="text-[11px] uppercase tracking-wider text-brand-dim">TV Rating Rank</div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="font-display text-3xl font-bold text-brand-accent-text tabular-nums">
              #{getRank('tvRating')}
            </span>
            <span className="text-xs text-brand-muted font-mono-num">
              of {rows.length} · {state.tvRating.toFixed(2)}
            </span>
          </div>
        </div>
        <div className="bg-brand-surface p-4">
          <div className="text-[11px] uppercase tracking-wider text-brand-dim">Global Fan Base</div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="font-display text-3xl font-bold text-brand-ink tabular-nums">
              #{getRank('fanBase')}
            </span>
            <span className="text-xs text-brand-muted font-mono-num">
              {formatFans(state.fanBase)}
            </span>
          </div>
        </div>
        <div className="bg-brand-surface p-4">
          <div className="text-[11px] uppercase tracking-wider text-brand-dim">Industry Prestige</div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="font-display text-3xl font-bold text-brand-ink tabular-nums">
              #{getRank('prestige')}
            </span>
            <span className="text-xs text-brand-muted font-mono-num">
              {state.prestige}/100
            </span>
          </div>
        </div>
        <div className="bg-brand-surface p-4">
          <div className="text-[11px] uppercase tracking-wider text-brand-dim">Avg Show Quality</div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="font-display text-3xl font-bold text-brand-ink tabular-nums">
              #{getRank('avgShowRating')}
            </span>
            <span className="text-xs text-brand-muted font-mono-num">
              {playerAvgShow.toFixed(2)}★
            </span>
          </div>
        </div>
      </div>

      {/* Standings Table */}
      <section className="bg-brand-surface border border-brand-line rounded-lg overflow-hidden">
        <div className="px-5 py-3.5 border-b border-brand-line flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-brand-ink">Global Promotion Standings</h2>
            <p className="text-[11px] text-brand-dim mt-0.5">
              Click any rival promotion to inspect their full roster, championships, and active mega-feuds below.
            </p>
          </div>
          <div className="flex items-center gap-1 bg-brand-canvas p-0.5 rounded-md border border-brand-line">
            {sortTabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSortMetric(tab.id)}
                className={`px-2.5 py-1 text-xs rounded transition-colors cursor-pointer whitespace-nowrap ${
                  sortMetric === tab.id
                    ? 'bg-brand-elevated text-brand-ink font-medium'
                    : 'text-brand-dim hover:text-brand-body'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-brand-line-subtle text-[11px] uppercase tracking-wider text-brand-dim">
                <th className="py-2.5 pl-5 pr-2 font-medium w-10">#</th>
                <th className="py-2.5 px-3 font-medium">Promotion</th>
                <th className="py-2.5 px-3 font-medium text-right">TV Rating</th>
                <th className="py-2.5 px-3 font-medium text-right">Δ Wk</th>
                <th className="py-2.5 px-3 font-medium text-right hidden sm:table-cell">Fans</th>
                <th className="py-2.5 px-3 font-medium text-right">Prestige</th>
                <th className="py-2.5 px-3 font-medium text-right">Avg Show</th>
                <th className="py-2.5 px-3 font-medium text-right hidden lg:table-cell">H2H vs You</th>
                <th className="py-2.5 pl-3 pr-5 font-medium hidden md:table-cell">World Champion</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-brand-line-subtle">
              {sortedRows.map((row, idx) => {
                const isSelectedRival = !row.isPlayer && row.id === activeRival?.id;
                return (
                  <tr
                    key={row.id}
                    onClick={() => {
                      if (!row.isPlayer) setSelectedRivalId(row.id);
                    }}
                    className={
                      row.isPlayer
                        ? 'bg-brand-elevated/70'
                        : isSelectedRival
                        ? 'bg-brand-raised/75 cursor-pointer'
                        : 'hover:bg-brand-raised/45 transition-colors cursor-pointer'
                    }
                  >
                    <td className="py-3 pl-5 pr-2 font-mono-num text-xs text-brand-dim">
                      {idx + 1}
                    </td>
                    <td className="py-3 px-3">
                      <div className="flex items-center gap-2.5">
                        <span
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{ backgroundColor: row.color }}
                        />
                        <div className="min-w-0">
                          <div className={`text-sm font-medium truncate ${row.isPlayer ? 'text-brand-accent-text' : 'text-brand-body'}`}>
                            {row.name}
                            {row.isPlayer && (
                              <span className="ml-2 text-[11px] font-normal text-brand-muted">· You</span>
                            )}
                            {row.counterActiveThisWeek && (
                              <span className="ml-2 text-[11px] font-semibold text-[#F08A94]">
                                · Counter-Programming
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-brand-dim truncate">
                            {row.tvShowName} · {row.styleIdentity}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-3 text-right font-mono-num text-sm font-semibold text-brand-ink">
                      {row.tvRating.toFixed(2)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono-num text-xs">
                      <span
                        className={`inline-flex items-center gap-0.5 ${
                          row.tvRatingDelta > 0
                            ? 'text-[#36C58D]'
                            : row.tvRatingDelta < 0
                            ? 'text-[#E06C78]'
                            : 'text-brand-muted'
                        }`}
                      >
                        {row.tvRatingDelta > 0 ? (
                          <ArrowUp className="h-3 w-3" />
                        ) : row.tvRatingDelta < 0 ? (
                          <ArrowDown className="h-3 w-3" />
                        ) : (
                          <Minus className="h-3 w-3" />
                        )}
                        {row.tvRatingDelta > 0 ? '+' : ''}
                        {row.tvRatingDelta.toFixed(2)}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-right font-mono-num text-xs text-brand-body hidden sm:table-cell">
                      {formatFans(row.fanBase)}
                    </td>
                    <td className="py-3 px-3 text-right font-mono-num text-xs text-brand-body">
                      {row.prestige}
                    </td>
                    <td className="py-3 px-3 text-right font-mono-num text-xs text-brand-accent-text">
                      {row.avgShowRating.toFixed(2)}★
                    </td>
                    <td className="py-3 px-3 text-right font-mono-num text-xs hidden lg:table-cell whitespace-nowrap">
                      {row.isPlayer ? (
                        <span className="text-brand-muted">
                          {row.h2hWins}W–{row.h2hLosses}L
                        </span>
                      ) : (
                        <span
                          className={
                            row.h2hWins > row.h2hLosses
                              ? 'text-[#E06C78]'
                              : row.h2hLosses > row.h2hWins
                              ? 'text-[#36C58D]'
                              : 'text-brand-muted'
                          }
                        >
                          {row.h2hWins}–{row.h2hLosses}
                        </span>
                      )}
                    </td>
                    <td className="py-3 pl-3 pr-5 text-xs text-brand-muted hidden md:table-cell truncate max-w-[160px]">
                      {row.worldChampion}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Rival Intelligence Dossier */}
      {activeRival && (
        <section className="bg-brand-surface border border-brand-line rounded-lg overflow-hidden">
          <div className="px-5 py-4 border-b border-brand-line flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0"
                style={{ backgroundColor: activeRivalColor }}
              />
              <div className="min-w-0">
                <h2 className="font-display text-2xl font-bold tracking-wide text-brand-ink leading-none">
                  Rival Intelligence · {activeRival.name}
                </h2>
                <p className="text-xs text-brand-muted mt-1 truncate">
                  {activeRival.tvShowName} · {activeRival.homeCity} · Last Broadcast{' '}
                  <span className="font-mono-num text-brand-accent-text">
                    {activeRival.lastShowRating.toFixed(2)}★
                  </span>{' '}
                  ({activeRival.lastAttendance.toLocaleString()} fans) · H2H vs You:{' '}
                  <span className="font-mono-num text-brand-ink">
                    {activeRival.weeklyWinsVsPlayer ?? 0}W–{activeRival.weeklyLossesVsPlayer ?? 0}L
                  </span>
                </p>
              </div>
            </div>

            {/* Rival Selector Tabs */}
            <div className="inline-flex items-center p-0.5 rounded-md bg-brand-canvas border border-brand-line">
              {rivals.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setSelectedRivalId(r.id)}
                  className={`px-3 py-1.5 text-xs rounded transition-colors cursor-pointer whitespace-nowrap ${
                    r.id === activeRival.id
                      ? 'bg-brand-elevated text-brand-ink font-semibold'
                      : 'text-brand-muted hover:text-brand-body'
                  }`}
                >
                  {r.shortName}
                </button>
              ))}
            </div>
          </div>

          <div className="p-5 grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Left Column: Live Championships + Active Mega-Feuds */}
            <div className="lg:col-span-5 space-y-5">
              {/* Live Championships */}
              <div className="space-y-2.5">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-brand-muted">
                  <Award className="h-3.5 w-3.5 text-brand-accent-text" />
                  Live Championship Picture
                </div>
                <div className="divide-y divide-brand-line-subtle rounded-md border border-brand-line-subtle bg-brand-sidebar">
                  {(activeRival.titles ?? []).length === 0 ? (
                    <div className="p-3 text-xs text-brand-dim">No tracked titles.</div>
                  ) : (
                    (activeRival.titles ?? []).map((title) => (
                      <div key={title.id} className="p-3 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <div className="text-[11px] uppercase tracking-wider text-brand-dim">
                            {title.name}
                          </div>
                          <div className="text-sm font-semibold text-brand-ink truncate mt-0.5">
                            {title.holder}
                          </div>
                        </div>
                        <div className="text-right font-mono-num shrink-0">
                          <div className="text-xs text-brand-accent-text">
                            Prestige {title.prestige}
                          </div>
                          <div className="text-[11px] text-brand-dim">
                            {title.defenses} def · {title.wonWeek <= 0 ? 'Pre-Season' : `Wk ${title.wonWeek}`}
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Active Mega-Feuds */}
              <div className="space-y-2.5">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-brand-muted">
                  <Flame className="h-3.5 w-3.5 text-[#E06C78]" />
                  Active Mega-Feuds
                </div>
                <div className="space-y-2.5">
                  {(activeRival.megaFeuds ?? []).filter((f) => f.active).length === 0 ? (
                    <div className="p-3 rounded-md border border-brand-line-subtle bg-brand-sidebar text-xs text-brand-dim">
                      No major rivalries reported yet.
                    </div>
                  ) : (
                    (activeRival.megaFeuds ?? [])
                      .filter((f) => f.active)
                      .map((feud) => (
                        <div
                          key={feud.id}
                          className="rounded-md border border-brand-line-subtle bg-brand-sidebar p-3 space-y-2"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="text-xs font-semibold text-brand-ink truncate">
                                {feud.title}
                              </div>
                              <div className="text-[11px] text-brand-muted flex items-center gap-1.5 mt-0.5">
                                <Swords className="h-3 w-3 text-brand-dim shrink-0" />
                                <span className="truncate">
                                  {feud.stars[0]} vs. {feud.stars[1]}
                                </span>
                              </div>
                            </div>
                            <span className="font-mono-num text-xs font-semibold text-brand-accent-text shrink-0">
                              Heat {feud.heat}
                            </span>
                          </div>
                          <div className="h-1.5 rounded-full bg-brand-track overflow-hidden">
                            <div
                              className={`h-full rounded-full ${
                                feud.heat >= 85 ? 'bg-[#E06C78]' : 'bg-brand-accent'
                              }`}
                              style={{ width: `${Math.min(100, feud.heat)}%` }}
                            />
                          </div>
                          <div className="flex items-center justify-between text-[10px] font-mono-num text-brand-dim">
                            <span>Blowoff target: Wk {feud.blowoffWeek}</span>
                            <span>{feud.blowoffWeek <= state.week + 1 ? 'Imminent climax' : 'Building'}</span>
                          </div>
                        </div>
                      ))
                  )}
                </div>
              </div>
            </div>

            {/* Right Column: Tracked Top 8 Roster */}
            <div className="lg:col-span-7 space-y-2.5">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-brand-muted">
                  <Users className="h-3.5 w-3.5 text-brand-accent-text" />
                  Tracked Top Roster ({(activeRival.roster ?? []).length})
                </div>
                <span className="text-[11px] text-brand-dim">
                  Latest Wire: {activeRival.recentHeadline}
                </span>
              </div>

              <div className="rounded-md border border-brand-line-subtle bg-brand-sidebar overflow-x-auto">
                <table className="w-full text-left border-collapse min-w-[420px]">
                  <thead>
                    <tr className="border-b border-brand-line-subtle text-[10px] uppercase tracking-wider text-brand-dim">
                      <th className="py-2 px-3">Superstar</th>
                      <th className="py-2 px-3">Role</th>
                      <th className="py-2 px-3">Style</th>
                      <th className="py-2 px-3 text-right">POP</th>
                      <th className="py-2 px-3 text-right">MOM</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-brand-line-subtle text-xs">
                    {(activeRival.roster ?? []).map((star) => {
                      const heldTitle = (activeRival.titles ?? []).find(
                        (t) => t.holder === star.name
                      );
                      return (
                        <tr key={star.name} className="hover:bg-brand-raised/40">
                          <td className="py-2.5 px-3">
                            <div className="font-medium text-brand-ink">
                              {star.name}
                              {heldTitle && (
                                <span className="ml-1.5 text-[10px] font-semibold text-brand-accent-text">
                                  (C)
                                </span>
                              )}
                            </div>
                            <div className="text-[10px] text-brand-dim">
                              <span className={star.alignment === 'face' ? 'text-[#22A06B]' : 'text-[#C84654]'}>
                                {star.alignment === 'face' ? 'Face' : 'Heel'}
                              </span>
                              {heldTitle ? ` · ${heldTitle.name}` : ''}
                            </div>
                          </td>
                          <td className="py-2.5 px-3 text-brand-muted whitespace-nowrap">
                            {star.role}
                          </td>
                          <td className="py-2.5 px-3 text-brand-dim whitespace-nowrap">
                            {star.style}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono-num font-semibold text-brand-ink">
                            {star.popularity}
                          </td>
                          <td
                            className={`py-2.5 px-3 text-right font-mono-num ${
                              star.momentum >= 80
                                ? 'text-[#36C58D]'
                                : star.momentum <= 58
                                ? 'text-[#E06C78]'
                                : 'text-brand-body'
                            }`}
                          >
                            {star.momentum}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Multi-Line TV Rating Race & Industry News Wire */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <section className="xl:col-span-2 bg-brand-surface border border-brand-line rounded-lg p-5">
          <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
            <div className="flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-brand-accent-text" />
              <h2 className="text-sm font-semibold text-brand-ink">TV Ratings Head-to-Head</h2>
            </div>
            <div className="flex flex-wrap items-center gap-4">
              {rows.map((row) => (
                <div key={row.id} className="flex items-center gap-1.5 text-xs text-brand-muted">
                  <span className="w-2.5 h-0.5 rounded-full" style={{ backgroundColor: row.color }} />
                  <span className={row.isPlayer ? 'text-brand-ink font-medium' : ''}>
                    {row.shortName}
                  </span>
                  <span className="font-mono-num text-brand-dim">{row.tvRating.toFixed(2)}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="w-full overflow-x-auto">
            <svg
              viewBox={`0 0 ${chartW} ${chartH}`}
              className="w-full h-56 min-w-[460px]"
              role="img"
              aria-label="Weekly TV rating comparison chart across competing promotions"
            >
              {yTicks.map((tick) => {
                const y = getY(tick);
                return (
                  <g key={tick}>
                    <line
                      x1={padL}
                      x2={chartW - padR}
                      y1={y}
                      y2={y}
                      stroke="var(--brand-line)"
                      strokeDasharray="3 4"
                    />
                    <text
                      x={padL - 8}
                      y={y + 4}
                      textAnchor="end"
                      className="fill-[var(--brand-dim)] text-[10px]"
                      style={{ fontFamily: 'IBM Plex Mono, monospace' }}
                    >
                      {tick.toFixed(1)}
                    </text>
                  </g>
                );
              })}

              {chartData.weeks.map((wk, idx) => {
                const x = getX(idx, chartData.weeks.length);
                const label = wk <= 0 ? (wk === 0 ? 'Pre' : `${wk}w`) : `Wk ${wk}`;
                return (
                  <text
                    key={wk}
                    x={x}
                    y={chartH - 8}
                    textAnchor="middle"
                    className="fill-[var(--brand-dim)] text-[10px]"
                    style={{ fontFamily: 'IBM Plex Mono, monospace' }}
                  >
                    {label}
                  </text>
                );
              })}

              {rows.map((row) => {
                const pts = chartData.weeks
                  .map((wk, idx) => {
                    const found = row.history.find((p) => p.week === wk);
                    if (!found) return null;
                    return { x: getX(idx, chartData.weeks.length), y: getY(found.rating), rating: found.rating };
                  })
                  .filter((p): p is { x: number; y: number; rating: number } => Boolean(p));

                if (pts.length === 0) return null;
                const d = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
                const last = pts[pts.length - 1];
                return (
                  <g key={row.id}>
                    <path
                      d={d}
                      fill="none"
                      stroke={row.color}
                      strokeWidth={row.isPlayer ? 2.6 : 1.75}
                      strokeOpacity={row.isPlayer ? 1 : 0.78}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    <circle
                      cx={last.x}
                      cy={last.y}
                      r={row.isPlayer ? 4 : 3}
                      fill={row.color}
                    />
                  </g>
                );
              })}
            </svg>
          </div>
        </section>

        <aside className="bg-brand-surface border border-brand-line rounded-lg p-4">
          <h2 className="text-sm font-semibold text-brand-ink pb-3 border-b border-brand-line-subtle">
            Industry News Wire
          </h2>
          <div className="divide-y divide-brand-line-subtle max-h-72 overflow-y-auto">
            {news.slice(0, 14).map((item, idx) => (
              <div key={`${item.week}-${item.promotionShort}-${idx}`} className="py-2.5 space-y-1">
                <div className="flex items-center justify-between text-[11px]">
                  <span
                    className={`font-semibold ${
                      item.promotionShort === state.promotion.shortName
                        ? 'text-brand-accent-text'
                        : 'text-brand-muted'
                    }`}
                  >
                    {item.promotionShort}
                  </span>
                  <span className="font-mono-num text-brand-dim">
                    {item.week <= 0 ? 'Pre-Season' : `Wk ${item.week}`}
                  </span>
                </div>
                <p className="text-xs text-brand-body leading-relaxed">{item.text}</p>
              </div>
            ))}
          </div>
        </aside>
      </div>
    </div>
  );
}
