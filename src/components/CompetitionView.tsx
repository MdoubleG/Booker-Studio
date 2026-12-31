import { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, Globe, Minus, TrendingUp } from 'lucide-react';
import { getBrandTheme } from '../game/brandThemes';
import { createInitialIndustryNews, createInitialRivals } from '../game/seed';
import { formatFans } from '../game/format';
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

  const news = useMemo(
    () =>
      state.industryNews && state.industryNews.length > 0
        ? state.industryNews
        : createInitialIndustryNews(state.promotionId),
    [state.industryNews, state.promotionId]
  );

  const playerAvgShow = useMemo(() => {
    if (state.showHistory.length === 0) return state.promotion.startingPrestige >= 85 ? 4.0 : state.promotion.startingPrestige >= 70 ? 3.8 : 3.4;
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
      history: r.tvRatingHistory,
    }));

    return [playerRow, ...rivalRows];
  }, [state, rivals, playerAvgShow, playerWorldChamp, playerTopStar, brandTheme.colors.sparkColor]);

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

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-wide text-brand-ink">
            Industry Competition
          </h1>
          <p className="text-sm text-brand-muted mt-1">
            Compare {state.promotion.name} against major global promotions every week.
          </p>
        </div>
        <div className="inline-flex items-center gap-2 text-xs text-brand-muted">
          <Globe className="h-4 w-4 text-brand-accent-text" />
          <span className="tabular-nums">{rows.length} Tracked Promotions</span>
        </div>
      </div>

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
          <h2 className="text-sm font-semibold text-brand-ink">Global Promotion Standings</h2>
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
                <th className="py-2.5 pl-3 pr-5 font-medium hidden md:table-cell">World Champion</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-brand-line-subtle">
              {sortedRows.map((row, idx) => (
                <tr
                  key={row.id}
                  className={row.isPlayer ? 'bg-brand-elevated/70' : 'hover:bg-brand-raised/45 transition-colors'}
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
                  <td className="py-3 pl-3 pr-5 text-xs text-brand-muted hidden md:table-cell truncate max-w-[160px]">
                    {row.worldChampion}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Multi-Line TV Rating Race */}
      <section className="bg-brand-surface border border-brand-line rounded-lg p-5">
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
            className="w-full h-52 min-w-[460px]"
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

      {/* Rival Snapshots & Industry News Wire */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="xl:col-span-2 grid grid-cols-1 md:grid-cols-3 gap-4">
          {rivals.map((r, idx) => (
            <article
              key={r.id}
              className="bg-brand-surface border border-brand-line rounded-lg p-4 flex flex-col justify-between gap-4"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: RIVAL_LINE_COLORS[idx % RIVAL_LINE_COLORS.length] }}
                      />
                      <span className="font-display text-lg font-bold tracking-wide text-brand-ink">
                        {r.shortName}
                      </span>
                    </div>
                    <div className="text-xs text-brand-muted mt-0.5">{r.name}</div>
                    <div className="text-[11px] text-brand-dim">{r.homeCity}</div>
                  </div>
                  <span
                    className={`text-[11px] font-medium capitalize ${
                      r.momentumTrend === 'rising'
                        ? 'text-[#36C58D]'
                        : r.momentumTrend === 'cooling'
                        ? 'text-[#E06C78]'
                        : 'text-brand-muted'
                    }`}
                  >
                    {r.momentumTrend}
                  </span>
                </div>

                <dl className="space-y-1.5 text-xs pt-2 border-t border-brand-line-subtle">
                  <div className="flex justify-between gap-2">
                    <dt className="text-brand-dim">Flagship</dt>
                    <dd className="text-brand-body truncate">{r.tvShowName}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-brand-dim">World Champ</dt>
                    <dd className="text-brand-body truncate">{r.worldChampion}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-brand-dim">Top Draw</dt>
                    <dd className="text-brand-body truncate">{r.topStar}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-brand-dim">Last Broadcast</dt>
                    <dd className="font-mono-num text-brand-accent-text">{r.lastShowRating.toFixed(2)}★</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-brand-dim">Last Gate</dt>
                    <dd className="font-mono-num text-brand-body">{r.lastAttendance.toLocaleString()}</dd>
                  </div>
                </dl>
              </div>

              <p className="text-[11px] leading-relaxed text-brand-muted pt-2 border-t border-brand-line-subtle">
                {r.recentHeadline}
              </p>
            </article>
          ))}
        </div>

        <aside className="bg-brand-surface border border-brand-line rounded-lg p-4">
          <h2 className="text-sm font-semibold text-brand-ink pb-3 border-b border-brand-line-subtle">
            Industry News Wire
          </h2>
          <div className="divide-y divide-brand-line-subtle max-h-80 overflow-y-auto">
            {news.slice(0, 10).map((item, idx) => (
              <div key={`${item.week}-${item.promotionShort}-${idx}`} className="py-3 space-y-1">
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
