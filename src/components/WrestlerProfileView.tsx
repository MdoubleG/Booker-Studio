import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Crown,
  Handshake,
  ShieldAlert,
  Sparkles,
  Trophy,
} from 'lucide-react';
import { getWrestlerExtras } from '../game/catalog';
import { getCrowdReaction, getCrowdReactionBadge } from '../game/deals';
import { formatMoney, formatPushLabel } from '../game/format';
import { getPairTensionSummary } from '../game/history';
import {
  getEntertainmentRating,
  getInRingRating,
  getOverallRating,
  MATCH_TYPE_META,
} from '../game/rating';
import { GameState, PushTier, Wrestler } from '../game/types';
import { Wrestler3DViewer } from './Wrestler3DViewer';

interface WrestlerProfileViewProps {
  state: GameState;
  wrestlerId: string;
  backLabel?: string;
  onBack: () => void;
  onSelectWrestler: (id: string) => void;
  onUpdateWrestler: (
    id: string,
    changes: Partial<Pick<Wrestler, 'push' | 'alignment' | 'resting'>>
  ) => void;
  onStageTurn: (id: string) => { ok: boolean; message: string };
  onNegotiate: (id: string, wage: number, weeks: number) => { ok: boolean; message: string };
  onOpenNegotiation: (id: string, targetType: 'free_agent' | 'renewal') => void;
  onRelease: (id: string) => { ok: boolean; message: string };
}

export function WrestlerProfileView({
  state,
  wrestlerId,
  backLabel = 'Back to Roster',
  onBack,
  onSelectWrestler,
  onUpdateWrestler,
  onStageTurn,
  onNegotiate,
  onOpenNegotiation,
  onRelease,
}: WrestlerProfileViewProps) {
  const sortedRoster = useMemo(
    () => [...state.roster].sort((a, b) => getOverallRating(b) - getOverallRating(a)),
    [state.roster]
  );
  const currentIdx = sortedRoster.findIndex((w) => w.id === wrestlerId);
  const wrestler = currentIdx >= 0 ? sortedRoster[currentIdx] : sortedRoster[0] ?? null;

  const [offerWage, setOfferWage] = useState('');
  const [offerWeeks, setOfferWeeks] = useState('32');
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [confirmRelease, setConfirmRelease] = useState(false);

  useEffect(() => {
    if (wrestler) {
      setOfferWage(String(wrestler.askingWage));
      setOfferWeeks('32');
      setFeedback(null);
      setConfirmRelease(false);
    }
  }, [wrestler?.id, wrestler?.askingWage]);

  if (!wrestler) {
    return (
      <div className="rounded-lg border border-brand-line bg-brand-surface p-8 text-center space-y-3">
        <div className="text-sm text-brand-body">Superstar profile not found.</div>
        <button
          type="button"
          onClick={onBack}
          className="px-4 py-2 rounded-md bg-brand-accent text-brand-accent-ink text-xs font-semibold cursor-pointer"
        >
          {backLabel}
        </button>
      </div>
    );
  }

  const prevWrestler =
    sortedRoster.length > 1
      ? sortedRoster[(currentIdx - 1 + sortedRoster.length) % sortedRoster.length]
      : null;
  const nextWrestler =
    sortedRoster.length > 1
      ? sortedRoster[(currentIdx + 1) % sortedRoster.length]
      : null;

  const extras = getWrestlerExtras(wrestler);
  const ovr = getOverallRating(wrestler);
  const inRing = getInRingRating(wrestler);
  const ent = getEntertainmentRating(wrestler);
  const reaction = getCrowdReaction(wrestler);
  const reactionBadge = getCrowdReactionBadge(reaction, wrestler.alignment);
  const totalMatches = wrestler.wins + wrestler.losses + wrestler.draws;
  const winPct = totalMatches > 0 ? Math.round((wrestler.wins / totalMatches) * 100) : 0;
  const bestRating = Math.max(
    wrestler.bestMatchRating ?? 0,
    ...(wrestler.recentRatings.length > 0 ? wrestler.recentRatings : [0])
  );
  const avgRecent =
    wrestler.recentRatings.length > 0
      ? wrestler.recentRatings.reduce((a, b) => a + b, 0) / wrestler.recentRatings.length
      : 0;

  const currentTitles = state.championships.filter((c) => c.holderIds.includes(wrestler.id));
  const titleReigns = state.championships.flatMap((c) =>
    c.history
      .filter((h) => h.holderIds.includes(wrestler.id))
      .map((h) => ({
        titleName: c.name,
        wonWeek: h.wonWeek,
        defenses: h.defenses,
        isCurrent: c.holderIds.includes(wrestler.id) && h.wonWeek === c.wonWeek,
      }))
  );
  const activeShots = (state.contenderShots ?? []).filter((s) => s.wrestlerId === wrestler.id);
  const activeStories = state.storylines.filter(
    (s) => s.active && s.participantIds.includes(wrestler.id)
  );
  const activeFactions = (state.factions ?? []).filter(
    (f) => f.active && f.memberIds.includes(wrestler.id)
  );

  const chemPairs = state.chemistry
    .filter((c) => c.a === wrestler.id || c.b === wrestler.id)
    .map((c) => {
      const otherId = c.a === wrestler.id ? c.b : c.a;
      const other = state.roster.find((r) => r.id === otherId);
      return other ? { other, value: c.value, label: c.label } : null;
    })
    .filter((x): x is { other: Wrestler; value: number; label: string } => Boolean(x));

  const pairEntries = Object.values(state.pairHistory ?? {})
    .filter((e) => e.a === wrestler.id || e.b === wrestler.id)
    .sort((x, y) => Math.abs(y.tension) - Math.abs(x.tension))
    .slice(0, 6);

  const attrList: { label: string; value: number }[] = [
    { label: 'Psychology', value: wrestler.attributes.psychology },
    { label: 'Technical', value: wrestler.attributes.technical },
    { label: 'Brawling', value: wrestler.attributes.brawling },
    { label: 'High-Flying', value: wrestler.attributes.highFlying },
    { label: 'Mic Skills', value: wrestler.attributes.micSkills },
    { label: 'Charisma', value: wrestler.attributes.charisma },
    { label: 'Stamina', value: wrestler.attributes.stamina },
    { label: 'Ring Safety', value: wrestler.attributes.safety },
  ];

  const matchLog = wrestler.matchLog ?? [];

  return (
    <div className="space-y-6">
      {/* Top Navigation & Superstar Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 px-3 py-1.5 rounded-md border border-brand-line bg-brand-surface text-xs font-medium text-brand-body hover:border-brand-accent hover:text-brand-ink cursor-pointer"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          {backLabel}
        </button>

        <div className="inline-flex items-center gap-2 text-xs">
          <span className="font-mono-num text-brand-dim">
            {currentIdx + 1} / {sortedRoster.length}
          </span>
          {prevWrestler && (
            <button
              type="button"
              onClick={() => onSelectWrestler(prevWrestler.id)}
              title={`Previous: ${prevWrestler.name}`}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-brand-line bg-brand-surface text-brand-body hover:border-brand-accent cursor-pointer"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{prevWrestler.name}</span>
            </button>
          )}
          {nextWrestler && (
            <button
              type="button"
              onClick={() => onSelectWrestler(nextWrestler.id)}
              title={`Next: ${nextWrestler.name}`}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-brand-line bg-brand-surface text-brand-body hover:border-brand-accent cursor-pointer"
            >
              <span className="hidden sm:inline">{nextWrestler.name}</span>
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Hero Split: Left 3D Turntable + Right Identity & Key Stats */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5">
          <Wrestler3DViewer wrestler={wrestler} />
        </div>

        <section className="lg:col-span-7 rounded-lg border border-brand-line bg-brand-surface p-5 sm:p-6 space-y-5">
          {/* Nameplate & Status Line */}
          <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-brand-line-subtle">
            <div>
              <div className="text-xs font-medium text-brand-muted">
                {wrestler.gender === 'female' ? 'Women’s Division' : 'Men’s Division'} ·{' '}
                <span className={wrestler.alignment === 'face' ? 'text-[#22A06B]' : 'text-[#E06C78]'}>
                  {wrestler.alignment === 'face' ? 'Babyface' : 'Heel'}
                </span>{' '}
                · {formatPushLabel(wrestler.push)} · {wrestler.style}
              </div>
              <h1 className="mt-1 font-display text-4xl font-bold tracking-wide text-brand-ink">
                {wrestler.name}
              </h1>
              <div className="mt-1 text-xs text-brand-dim">
                {wrestler.origin} · Age {wrestler.age} · {wrestler.height} · {wrestler.weight} · Debut {extras.debutYear}
              </div>
            </div>

            <div className="text-right font-mono-num">
              <div className="text-[11px] uppercase tracking-wider text-brand-dim">Overall</div>
              <div className="text-4xl font-bold text-brand-accent-text leading-none mt-0.5">{ovr}</div>
              <div className="text-[11px] text-brand-muted mt-1">POT {extras.potential}</div>
            </div>
          </div>

          {/* Active Honors / Status Alerts */}
          {(currentTitles.length > 0 ||
            activeShots.length > 0 ||
            wrestler.injury ||
            (wrestler.consecutiveMatchWeeks ?? 0) >= 4) && (
            <div className="space-y-1.5 text-xs">
              {currentTitles.map((c) => (
                <div
                  key={c.id}
                  className="flex items-center gap-2 text-brand-accent-text font-medium"
                >
                  <Crown className="h-3.5 w-3.5 shrink-0" />
                  <span>
                    Reigning {c.name} ({c.defenses} defense{c.defenses === 1 ? '' : 's'})
                  </span>
                </div>
              ))}
              {activeShots.map((s) => {
                const belt = state.championships.find((c) => c.id === s.championshipId);
                return (
                  <div key={s.id} className="flex items-center gap-2 text-[#22A06B] font-medium">
                    <Sparkles className="h-3.5 w-3.5 shrink-0" />
                    <span>
                      #1 Contender Shot: {belt?.name ?? 'Championship'} ({s.sourceLabel})
                    </span>
                  </div>
                );
              })}
              {wrestler.injury && (
                <div className="flex items-center gap-2 text-[#E06C78] font-medium">
                  <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
                  <span>
                    Injured: {wrestler.injury.name} ({wrestler.injury.weeksRemaining}w remaining)
                  </span>
                </div>
              )}
              {(wrestler.consecutiveMatchWeeks ?? 0) >= 4 && (
                <div className="flex items-center gap-2 text-brand-accent-text">
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                  <span>
                    TV Overexposure: Worked {wrestler.consecutiveMatchWeeks} consecutive match weeks — give a promo-only night or rest week to reset crowd fatigue.
                  </span>
                </div>
              )}
            </div>
          )}

          <p className="text-xs text-brand-body leading-relaxed">{wrestler.bio}</p>

          {/* 6-Stat KPI Row */}
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5">
            {[
              { label: 'In-Ring', value: inRing, tone: 'text-brand-ink' },
              { label: 'Promo', value: ent, tone: 'text-brand-ink' },
              { label: 'Draw', value: wrestler.popularity, tone: 'text-brand-accent-text' },
              { label: 'Momentum', value: wrestler.momentum, tone: 'text-brand-ink' },
              {
                label: 'Condition',
                value: `${wrestler.condition}%`,
                tone: wrestler.condition < 70 ? 'text-[#E06C78]' : 'text-[#22A06B]',
              },
              { label: 'Win %', value: `${winPct}%`, tone: 'text-brand-ink' },
            ].map((item) => (
              <div
                key={item.label}
                className="rounded-md border border-brand-line-subtle bg-brand-sidebar px-3 py-2.5 text-center"
              >
                <div className="text-[10px] uppercase tracking-wider text-brand-dim">
                  {item.label}
                </div>
                <div className={`mt-1 font-mono-num text-lg font-bold ${item.tone}`}>
                  {item.value}
                </div>
              </div>
            ))}
          </div>

          {/* Crowd Reaction Bipolar Meter */}
          <div className="rounded-md border border-brand-line-subtle bg-brand-sidebar p-3.5 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-brand-muted">Audience Crowd Reaction</span>
              <span
                className={`font-medium font-mono-num ${
                  reactionBadge.tone === 'hot_face' || reactionBadge.tone === 'over'
                    ? 'text-[#22A06B]'
                    : reactionBadge.tone === 'heat' || reactionBadge.tone === 'nuclear_heel'
                    ? 'text-[#E06C78]'
                    : reactionBadge.tone === 'disconnect'
                    ? 'text-brand-accent-text'
                    : 'text-brand-muted'
                }`}
              >
                {reactionBadge.label} ({reaction > 0 ? `+${reaction}` : reaction})
              </span>
            </div>
            <div className="relative h-2 rounded-full bg-brand-track overflow-hidden">
              <div className="absolute left-1/2 top-0 bottom-0 w-px bg-brand-line" />
              <div
                className={`absolute top-0 bottom-0 rounded-full ${
                  reaction >= 0 ? 'bg-[#22A06B]' : 'bg-[#C84654]'
                }`}
                style={{
                  left: reaction >= 0 ? '50%' : `${50 + reaction / 2}%`,
                  width: `${Math.abs(reaction) / 2}%`,
                }}
              />
            </div>
            <div className="flex justify-between text-[10px] text-brand-dim">
              <span>Nuclear Heel Heat (-100)</span>
              <span>Mixed (0)</span>
              <span>Red-Hot Cheers (+100)</span>
            </div>
          </div>

          {/* Signature Arsenal & Contract Summary */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs pt-1">
            <div>
              <div className="text-[11px] text-brand-dim">Finisher</div>
              <div className="mt-0.5 font-medium text-brand-body">{wrestler.finisher}</div>
            </div>
            <div>
              <div className="text-[11px] text-brand-dim">Signature</div>
              <div className="mt-0.5 font-medium text-brand-body">{extras.signatureMove}</div>
            </div>
            <div>
              <div className="text-[11px] text-brand-dim">Record · Streak</div>
              <div className="mt-0.5 font-mono-num font-medium text-brand-body">
                {wrestler.wins}-{wrestler.losses}
                {wrestler.draws > 0 ? `-${wrestler.draws}` : ''} ·{' '}
                {wrestler.winStreak > 0 ? `W${wrestler.winStreak}` : '—'}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-brand-dim">Contract · Merch</div>
              <div className="mt-0.5 font-mono-num font-medium text-brand-body">
                {formatMoney(wrestler.contract.weeklyWage, true)}/wk ({wrestler.contract.weeksRemaining}w) ·{' '}
                ~{formatMoney(extras.weeklyMerchEst, true)}
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* Below-the-Fold Dossier Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left 7 cols: Attributes + Match Rating Trend + Career Match Log */}
        <div className="xl:col-span-7 space-y-6">
          {/* 8-Attribute Scouting Matrix & Form */}
          <section className="rounded-lg border border-brand-line bg-brand-surface p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-brand-line-subtle">
              <div>
                <h2 className="font-display text-xl font-bold text-brand-ink">
                  In-Ring &amp; Performance Profile
                </h2>
                <div className="text-xs text-brand-muted">
                  Trait: <span className="text-brand-body">{extras.trait}</span> · Morale{' '}
                  <span className="font-mono-num text-brand-body">{wrestler.morale}/100</span>
                </div>
              </div>
              <div className="flex items-center gap-4 text-right font-mono-num text-xs">
                <div>
                  <div className="text-[10px] uppercase text-brand-dim">Career Peak</div>
                  <div className="text-sm font-bold text-brand-accent-text">
                    {bestRating > 0 ? `${bestRating.toFixed(2)}★` : '—'}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] uppercase text-brand-dim">Recent Avg</div>
                  <div className="text-sm font-bold text-brand-ink">
                    {avgRecent > 0 ? `${avgRecent.toFixed(2)}★` : '—'}
                  </div>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3">
              {attrList.map((a) => (
                <div key={a.label} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-brand-muted">{a.label}</span>
                    <span className="font-mono-num font-semibold text-brand-body">{a.value}</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-brand-track overflow-hidden">
                    <div
                      className="h-full rounded-full bg-brand-accent"
                      style={{ width: `${a.value}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>

            {/* Recent Match Ratings Sparkline */}
            {wrestler.recentRatings.length > 0 && (
              <div className="pt-3 border-t border-brand-line-subtle flex flex-wrap items-center justify-between gap-3">
                <span className="text-xs text-brand-muted">Recent Broadcast Ratings</span>
                <div className="flex items-end gap-1.5 h-10">
                  {wrestler.recentRatings.map((r, i) => (
                    <div key={i} className="flex flex-col items-center gap-0.5">
                      <span className="font-mono-num text-[10px] text-brand-accent-text">
                        {r.toFixed(2)}
                      </span>
                      <div
                        className="w-6 rounded-t bg-brand-accent/85"
                        style={{ height: `${Math.max(6, Math.round((r / 5) * 24))}px` }}
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>

          {/* Career Match Log */}
          <section className="rounded-lg border border-brand-line bg-brand-surface overflow-hidden">
            <div className="px-5 py-3.5 border-b border-brand-line-subtle flex items-center justify-between gap-2">
              <h2 className="font-display text-xl font-bold text-brand-ink">Recent Match Log</h2>
              <span className="text-xs font-mono-num text-brand-dim">
                {matchLog.length} logged bout{matchLog.length === 1 ? '' : 's'}
              </span>
            </div>
            {matchLog.length === 0 ? (
              <div className="px-5 py-6 text-xs text-brand-muted">
                No televised bouts logged in this season yet. Book {wrestler.name} on the next show to build their match ledger.
              </div>
            ) : (
              <div className="divide-y divide-brand-line-subtle text-xs">
                {matchLog.slice(0, 10).map((entry, idx) => (
                  <div
                    key={`${entry.week}-${idx}`}
                    className="px-5 py-3 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span
                          className={`font-mono-num font-bold ${
                            entry.outcome === 'win' ? 'text-[#22A06B]' : 'text-[#E06C78]'
                          }`}
                        >
                          {entry.outcome === 'win' ? 'W' : entry.outcome === 'loss' ? 'L' : 'D'}
                        </span>
                        <span className="font-medium text-brand-body truncate">
                          vs. {entry.opponentNames}
                        </span>
                        {entry.isBlowoff && (
                          <span className="text-[10px] font-semibold uppercase text-brand-accent-text">
                            Blowoff
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 text-[11px] text-brand-dim">
                        Wk {entry.week} · {entry.showName} · {MATCH_TYPE_META[entry.matchType]?.label ?? entry.matchType}
                        {entry.titleName ? ` · ${entry.titleName}` : ''}
                      </div>
                    </div>
                    <div className="font-mono-num font-semibold text-brand-accent-text shrink-0">
                      {entry.rating.toFixed(2)}★
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Championship Reigns & Active Storylines */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <section className="rounded-lg border border-brand-line bg-brand-surface p-4 space-y-3">
              <div className="flex items-center gap-2 text-brand-ink">
                <Trophy className="h-4 w-4 text-brand-accent-text" />
                <h3 className="font-display text-lg font-bold">Title History</h3>
              </div>
              {titleReigns.length === 0 ? (
                <p className="text-xs text-brand-muted">No recorded championship reigns yet.</p>
              ) : (
                <div className="divide-y divide-brand-line-subtle text-xs">
                  {titleReigns.map((tr, i) => (
                    <div key={`${tr.titleName}-${i}`} className="py-2">
                      <div className="font-medium text-brand-body">
                        {tr.titleName} {tr.isCurrent && <span className="text-brand-accent-text">(Current)</span>}
                      </div>
                      <div className="text-[11px] font-mono-num text-brand-dim">
                        Won Wk {tr.wonWeek} · {tr.defenses} defense{tr.defenses === 1 ? '' : 's'}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="rounded-lg border border-brand-line bg-brand-surface p-4 space-y-3">
              <h3 className="font-display text-lg font-bold text-brand-ink">
                Active Programs &amp; Units
              </h3>
              {activeStories.length === 0 && activeFactions.length === 0 ? (
                <p className="text-xs text-brand-muted">Not currently in an active rivalry or faction.</p>
              ) : (
                <div className="space-y-2 text-xs">
                  {activeStories.map((st) => (
                    <div key={st.id} className="rounded bg-brand-sidebar px-3 py-2 border border-brand-line-subtle">
                      <div className="font-medium text-brand-body">{st.title}</div>
                      <div className="text-[11px] font-mono-num text-brand-accent-text">
                        Heat {st.heat}/100 · {st.segmentsRun} segs
                      </div>
                    </div>
                  ))}
                  {activeFactions.map((fac) => (
                    <div key={fac.id} className="rounded bg-brand-sidebar px-3 py-2 border border-brand-line-subtle">
                      <div className="font-medium text-brand-body">{fac.name}</div>
                      <div className="text-[11px] text-brand-dim">
                        {fac.kind === 'faction' ? 'Faction' : 'Tag Team'} · Chem {fac.chemistry}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>

        {/* Right 5 cols: Chemistry, Rivalries, Creative Controls & Contract */}
        <div className="xl:col-span-5 space-y-6">
          {/* Chemistry & Head-to-Head Bad Blood */}
          <section className="rounded-lg border border-brand-line bg-brand-surface p-5 space-y-4">
            <h2 className="font-display text-xl font-bold text-brand-ink pb-2.5 border-b border-brand-line-subtle">
              Chemistry &amp; Head-to-Head History
            </h2>

            {chemPairs.length > 0 && (
              <div className="space-y-1.5">
                <div className="text-[11px] uppercase tracking-wider text-brand-dim">
                  In-Ring Chemistry
                </div>
                <div className="divide-y divide-brand-line-subtle text-xs">
                  {chemPairs.map((c) => (
                    <div key={c.other.id} className="py-2 flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => onSelectWrestler(c.other.id)}
                        className="text-brand-body hover:text-brand-accent-text font-medium cursor-pointer text-left"
                      >
                        {c.other.name}
                      </button>
                      <span
                        className={`font-mono-num ${
                          c.value >= 0 ? 'text-[#22A06B]' : 'text-[#E06C78]'
                        }`}
                      >
                        {c.label} ({c.value > 0 ? `+${c.value}` : c.value})
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="space-y-1.5">
              <div className="text-[11px] uppercase tracking-wider text-brand-dim">
                Head-to-Head Rivals
              </div>
              {pairEntries.length === 0 ? (
                <p className="text-xs text-brand-muted">No recorded head-to-head match history yet.</p>
              ) : (
                <div className="divide-y divide-brand-line-subtle text-xs">
                  {pairEntries.map((e) => {
                    const oppId = e.a === wrestler.id ? e.b : e.a;
                    const opp = state.roster.find((r) => r.id === oppId);
                    if (!opp) return null;
                    const myWins = e.a === wrestler.id ? e.winsA : e.winsB;
                    const oppWins = e.a === wrestler.id ? e.winsB : e.winsA;
                    const summary = getPairTensionSummary(e.tension);
                    return (
                      <div key={e.key} className="py-2 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <button
                            type="button"
                            onClick={() => onSelectWrestler(opp.id)}
                            className="text-brand-body hover:text-brand-accent-text font-medium cursor-pointer text-left"
                          >
                            {opp.name}
                          </button>
                          <div className="text-[11px] text-brand-dim">
                            {summary.label} · {e.matches} bout{e.matches === 1 ? '' : 's'}
                          </div>
                        </div>
                        <span className="font-mono-num text-brand-body shrink-0">
                          {myWins}–{oppWins}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </section>

          {/* Creative Direction Controls */}
          <section className="rounded-lg border border-brand-line bg-brand-surface p-5 space-y-4">
            <h2 className="font-display text-xl font-bold text-brand-ink pb-2.5 border-b border-brand-line-subtle">
              Creative Direction
            </h2>

            {feedback && (
              <div
                className={`rounded-md border px-3 py-2 text-xs ${
                  feedback.ok
                    ? 'border-[#22A06B]/40 bg-[#22A06B]/10 text-[#22A06B]'
                    : 'border-[#C84654]/40 bg-[#C84654]/10 text-[#E06C78]'
                }`}
              >
                {feedback.text}
              </div>
            )}

            <div>
              <div className="text-xs text-brand-muted mb-2">Card Push Tier</div>
              <div className="grid grid-cols-2 gap-2">
                {(['main_event', 'upper_mid', 'midcard', 'opener'] as PushTier[]).map((tier) => (
                  <button
                    key={tier}
                    type="button"
                    onClick={() => onUpdateWrestler(wrestler.id, { push: tier })}
                    className={`px-3 py-2 rounded-md border text-xs font-medium cursor-pointer transition-colors ${
                      wrestler.push === tier
                        ? 'bg-brand-elevated border-brand-accent text-brand-ink'
                        : 'bg-brand-raised border-brand-line text-brand-muted hover:border-brand-accent-muted'
                    }`}
                  >
                    {formatPushLabel(tier)}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  const res = onStageTurn(wrestler.id);
                  setFeedback({ ok: res.ok, text: res.message });
                }}
                className="px-3.5 py-2 rounded-md bg-brand-raised border border-brand-line text-xs font-medium text-brand-body hover:border-brand-accent cursor-pointer"
              >
                Turn {wrestler.alignment === 'face' ? 'Heel' : 'Face'}
              </button>
              <button
                type="button"
                onClick={() => onUpdateWrestler(wrestler.id, { resting: !wrestler.resting })}
                className={`px-3.5 py-2 rounded-md border text-xs font-medium cursor-pointer ${
                  wrestler.resting
                    ? 'bg-[#172821] border-[#22A06B] text-[#22A06B]'
                    : 'bg-brand-raised border-brand-line text-brand-body hover:border-brand-accent'
                }`}
              >
                {wrestler.resting ? 'Resting (Active)' : 'Give Rest Week'}
              </button>
            </div>
          </section>

          {/* Contract & Negotiation */}
          <section className="rounded-lg border border-brand-line bg-brand-surface p-5 space-y-4">
            <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-brand-line-subtle">
              <h2 className="font-display text-xl font-bold text-brand-ink">Contract &amp; Deal</h2>
              <button
                type="button"
                onClick={() => onOpenNegotiation(wrestler.id, 'renewal')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-brand-accent text-brand-accent-ink text-xs font-semibold hover:bg-brand-accent-hover cursor-pointer"
              >
                <Handshake className="h-3.5 w-3.5" />
                Live Negotiation
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                const res = onNegotiate(wrestler.id, Number(offerWage), Number(offerWeeks));
                setFeedback({ ok: res.ok, text: res.message });
              }}
              className="grid grid-cols-2 gap-3 text-xs"
            >
              <label className="text-brand-muted">
                Weekly Wage ($)
                <input
                  type="number"
                  min={1000}
                  step={500}
                  value={offerWage}
                  onChange={(e) => setOfferWage(e.target.value)}
                  className="mt-1 w-full px-2.5 py-2 rounded-md bg-brand-raised border border-brand-line font-mono-num text-brand-body"
                />
              </label>
              <label className="text-brand-muted">
                Weeks
                <input
                  type="number"
                  min={4}
                  max={104}
                  value={offerWeeks}
                  onChange={(e) => setOfferWeeks(e.target.value)}
                  className="mt-1 w-full px-2.5 py-2 rounded-md bg-brand-raised border border-brand-line font-mono-num text-brand-body"
                />
              </label>
              <button
                type="submit"
                className="col-span-2 py-2 rounded-md bg-brand-raised border border-brand-line text-xs font-semibold text-brand-body hover:border-brand-accent cursor-pointer"
              >
                Send Quick Extension (Asking {formatMoney(wrestler.askingWage)}/wk)
              </button>
            </form>

            <div className="pt-2 border-t border-brand-line-subtle flex items-center justify-between gap-2 text-xs">
              {!confirmRelease ? (
                <button
                  type="button"
                  onClick={() => setConfirmRelease(true)}
                  className="text-[#E06C78] hover:underline cursor-pointer"
                >
                  Release Talent from Roster
                </button>
              ) : (
                <div className="flex flex-wrap items-center gap-2 w-full justify-between">
                  <span className="text-[#E06C78]">Confirm release &amp; buyout?</span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setConfirmRelease(false)}
                      className="px-2.5 py-1 rounded border border-brand-line text-brand-muted cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const res = onRelease(wrestler.id);
                        setFeedback({ ok: res.ok, text: res.message });
                        if (res.ok) onBack();
                      }}
                      className="px-2.5 py-1 rounded bg-[#C84654] text-white font-semibold cursor-pointer"
                    >
                      Confirm Release
                    </button>
                  </div>
                </div>
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
