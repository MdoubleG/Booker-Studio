import { useEffect, useMemo, useState } from 'react';
import { ArrowUpDown, Handshake, Plus, Search, X } from 'lucide-react';
import { getWrestlerExtras } from '../game/catalog';
import { CreateWrestlerInput } from '../game/engine';
import { formatMoney, formatPushLabel } from '../game/format';
import { getPairTensionSummary } from '../game/history';
import { getCrowdReaction, getCrowdReactionBadge } from '../game/deals';
import { getEntertainmentRating, getInRingRating, getOverallRating } from '../game/rating';
import { Alignment, GameState, ManagerStyle, PushTier, TeamKind, Wrestler } from '../game/types';
import { CreateWrestlerModal } from './CreationModals';
import { FactionsPanel } from './FactionsPanel';
import { WrestlerAvatar } from './WrestlerAvatar';
import { WrestlerComparePanel } from './WrestlerComparePanel';

interface RosterViewProps {
  state: GameState;
  selectedWrestlerId: string | null;
  onSelectWrestler: (id: string | null) => void;
  onUpdateWrestler: (id: string, changes: Partial<Pick<Wrestler, 'push' | 'alignment' | 'resting'>>) => void;
  onStageTurn: (id: string) => { ok: boolean; message: string };
  onNegotiate: (id: string, wage: number, weeks: number) => { ok: boolean; message: string };
  onOpenNegotiation: (id: string, targetType: 'free_agent' | 'renewal') => void;
  onRelease: (id: string) => { ok: boolean; message: string };
  onCreateWrestler: (input: CreateWrestlerInput) => { ok: boolean; message: string };
  onCreateFaction: (input: {
    name: string;
    kind: TeamKind;
    alignment: Alignment;
    memberIds: string[];
    leaderId?: string | null;
    managerName?: string;
    managerStyle?: ManagerStyle;
    description?: string;
  }) => { ok: boolean; message: string };
  onToggleFactionActive: (factionId: string, active: boolean) => void;
  onDeleteFaction: (factionId: string) => void;
}

type SortKey = 'overall' | 'popularity' | 'momentum' | 'condition' | 'morale' | 'wage' | 'contract';

export function RosterView({
  state,
  selectedWrestlerId,
  onSelectWrestler,
  onUpdateWrestler,
  onStageTurn,
  onNegotiate,
  onOpenNegotiation,
  onRelease,
  onCreateWrestler,
  onCreateFaction,
  onToggleFactionActive,
  onDeleteFaction,
}: RosterViewProps) {
  const [subTab, setSubTab] = useState<'wrestlers' | 'factions' | 'compare'>('wrestlers');
  const [query, setQuery] = useState('');
  const [alignFilter, setAlignFilter] = useState<'all' | Alignment>('all');
  const [divisionFilter, setDivisionFilter] = useState<'all' | 'male' | 'female'>('all');
  const [pushFilter, setPushFilter] = useState<'all' | PushTier>('all');
  const [sortKey, setSortKey] = useState<SortKey>('overall');
  const [sortDesc, setSortDesc] = useState(true);
  const [createOpen, setCreateOpen] = useState(false);

  const selected = state.roster.find((w) => w.id === selectedWrestlerId) ?? null;
  const [offerWage, setOfferWage] = useState('');
  const [offerWeeks, setOfferWeeks] = useState('32');
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    if (selected) {
      setOfferWage(String(selected.askingWage));
      setOfferWeeks('32');
      setFeedback(null);
    }
  }, [selected?.id, selected?.askingWage]);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = state.roster.filter((w) => {
      if (alignFilter !== 'all' && w.alignment !== alignFilter) return false;
      if (divisionFilter !== 'all' && (w.gender ?? 'male') !== divisionFilter) return false;
      if (pushFilter !== 'all' && w.push !== pushFilter) return false;
      if (q && !w.name.toLowerCase().includes(q) && !w.style.toLowerCase().includes(q)) return false;
      return true;
    });

    return filtered.sort((a, b) => {
      const val = (w: Wrestler) => {
        switch (sortKey) {
          case 'overall': return getOverallRating(w);
          case 'popularity': return w.popularity;
          case 'momentum': return w.momentum;
          case 'condition': return w.condition;
          case 'morale': return w.morale;
          case 'wage': return w.contract.weeklyWage;
          case 'contract': return w.contract.weeksRemaining;
        }
      };
      return sortDesc ? val(b) - val(a) : val(a) - val(b);
    });
  }, [state.roster, query, alignFilter, divisionFilter, pushFilter, sortKey, sortDesc]);

  const handleSort = (key: SortKey) => {
    if (sortKey === key) setSortDesc((d) => !d);
    else {
      setSortKey(key);
      setSortDesc(true);
    }
  };

  const titleByWrestler = (id: string) =>
    state.championships.find((c) => c.holderIds.includes(id))?.name ?? null;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-wide text-brand-ink">
            Active Roster
          </h1>
          <p className="mt-0.5 text-xs text-brand-muted tabular-nums">
            {state.roster.length} signed talent ·{' '}
            {formatMoney(state.roster.reduce((s, w) => s + w.contract.weeklyWage, 0))} weekly payroll
          </p>
        </div>

        {/* Filters (only shown on Wrestlers tab) */}
        {subTab === 'wrestlers' && (
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="h-3.5 w-3.5 text-brand-dim absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search talent or style"
                aria-label="Search roster"
                className="pl-8 pr-3 py-1.5 rounded-md bg-brand-surface border border-brand-line text-xs text-brand-body placeholder:text-brand-dim w-48"
              />
            </div>

            <div className="inline-flex items-center p-0.5 rounded-md bg-brand-surface border border-brand-line">
              {(['all', 'face', 'heel'] as const).map((a) => (
                <button
                  key={a}
                  type="button"
                  onClick={() => setAlignFilter(a)}
                  className={`px-2.5 py-1 text-xs rounded transition-colors cursor-pointer whitespace-nowrap ${
                    alignFilter === a
                      ? 'bg-brand-elevated text-brand-ink font-medium'
                      : 'text-brand-muted hover:text-brand-body'
                  }`}
                >
                  {a === 'all' ? 'All' : a === 'face' ? 'Faces' : 'Heels'}
                </button>
              ))}
            </div>

            <div className="inline-flex items-center p-0.5 rounded-md bg-brand-surface border border-brand-line">
              {(['all', 'male', 'female'] as const).map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setDivisionFilter(d)}
                  className={`px-2.5 py-1 text-xs rounded transition-colors cursor-pointer whitespace-nowrap ${
                    divisionFilter === d
                      ? 'bg-brand-elevated text-brand-accent-text font-medium'
                      : 'text-brand-muted hover:text-brand-body'
                  }`}
                >
                  {d === 'all' ? 'All Div.' : d === 'male' ? 'Men' : 'Women'}
                </button>
              ))}
            </div>

            <select
              value={pushFilter}
              onChange={(e) => setPushFilter(e.target.value as 'all' | PushTier)}
              aria-label="Filter by push tier"
              className="px-2.5 py-1.5 rounded-md bg-brand-surface border border-brand-line text-xs text-brand-body"
            >
              <option value="all">All Push Tiers</option>
              <option value="main_event">Main Event</option>
              <option value="upper_mid">Upper Midcard</option>
              <option value="midcard">Midcard</option>
              <option value="opener">Opener</option>
            </select>

            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-brand-accent text-brand-accent-ink text-xs font-semibold hover:bg-brand-accent-hover transition-colors cursor-pointer whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" />
              Create Wrestler
            </button>
          </div>
        )}
      </div>

      {/* Sub-navigation Tabs */}
      <div className="inline-flex items-center p-1 rounded-md bg-brand-surface border border-brand-line">
        {(
          [
            ['wrestlers', 'Wrestlers'],
            ['factions', 'Teams & Factions'],
            ['compare', 'Compare Stats'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setSubTab(id)}
            className={`px-3.5 py-1.5 rounded text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
              subTab === id
                ? 'bg-brand-elevated text-brand-ink'
                : 'text-brand-muted hover:text-brand-body'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {subTab === 'factions' && (
        <FactionsPanel
          state={state}
          onCreateFaction={onCreateFaction}
          onToggleFactionActive={onToggleFactionActive}
          onDeleteFaction={onDeleteFaction}
        />
      )}

      {subTab === 'compare' && <WrestlerComparePanel state={state} />}

      {/* Main Split: Table + Inspector */}
      {subTab === 'wrestlers' && (
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        <div
          className={`${
            selected ? 'xl:col-span-7' : 'xl:col-span-12'
          } rounded-lg border border-brand-line bg-brand-surface overflow-x-auto`}
        >
          <table className={`w-full text-left border-collapse ${selected ? 'min-w-[480px]' : 'min-w-[680px]'}`}>
            <thead>
              <tr className="border-b border-brand-line text-[11px] font-medium text-brand-muted uppercase tracking-wider">
                <th className="py-2.5 px-4">Wrestler</th>
                {!selected && <th className="py-2.5 px-3">Role</th>}
                <th className="py-2.5 px-2.5 text-right">
                  <button type="button" onClick={() => handleSort('overall')} className="inline-flex items-center gap-1 hover:text-brand-ink cursor-pointer">
                    OVR <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="py-2.5 px-2.5 text-right">
                  <button type="button" onClick={() => handleSort('popularity')} className="inline-flex items-center gap-1 hover:text-brand-ink cursor-pointer">
                    POP <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                {!selected && (
                  <th className="py-2.5 px-2.5 text-right">
                    <button type="button" onClick={() => handleSort('momentum')} className="inline-flex items-center gap-1 hover:text-brand-ink cursor-pointer">
                      MOM <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                )}
                <th className="py-2.5 px-2.5 text-right">
                  <button type="button" onClick={() => handleSort('condition')} className="inline-flex items-center gap-1 hover:text-brand-ink cursor-pointer">
                    FIT <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                {!selected && (
                  <th className="py-2.5 px-2.5 text-right">
                    <button type="button" onClick={() => handleSort('morale')} className="inline-flex items-center gap-1 hover:text-brand-ink cursor-pointer">
                      MOR <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                )}
                {!selected && <th className="py-2.5 px-3 text-right">Record</th>}
                <th className="py-2.5 px-4 text-right">
                  <button type="button" onClick={() => handleSort('contract')} className="inline-flex items-center gap-1 hover:text-brand-ink cursor-pointer">
                    Deal <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-brand-line-subtle text-[13px]">
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={selected ? 5 : 9} className="py-10 text-center text-sm text-brand-muted">
                    No talent match your current filter.
                  </td>
                </tr>
              ) : (
                rows.map((w) => {
                  const isActive = w.id === selected?.id;
                  const ovr = getOverallRating(w);
                  const heldTitle = titleByWrestler(w.id);
                  return (
                    <tr
                      key={w.id}
                      onClick={() => onSelectWrestler(w.id)}
                      className={`cursor-pointer transition-colors ${
                        isActive ? 'bg-brand-elevated' : 'hover:bg-brand-raised/55'
                      }`}
                    >
                      <td className="py-2.5 px-4">
                        <div className="flex items-center gap-3">
                          <WrestlerAvatar wrestler={w} size="sm" />
                          <div className="min-w-0">
                            <div className="font-medium text-brand-body truncate">
                              {w.name}
                              {heldTitle && (
                                <span className="ml-1.5 text-[11px] text-brand-accent-text font-medium">
                                  (C)
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-brand-muted truncate">
                              <span className={w.alignment === 'face' ? 'text-[#22A06B]' : 'text-[#C84654]'}>
                                {w.alignment === 'face' ? 'Face' : 'Heel'}
                              </span>
                              {' · '}
                              {w.style}
                              {w.injury ? ` · Out ${w.injury.weeksRemaining}w` : w.resting ? ' · Resting' : ''}
                            </div>
                          </div>
                        </div>
                      </td>
                      {!selected && (
                        <td className="py-2.5 px-3 text-xs text-brand-muted whitespace-nowrap">
                          {formatPushLabel(w.push)}
                        </td>
                      )}
                      <td className="py-2.5 px-2.5 text-right font-mono-num font-semibold text-brand-ink">
                        {ovr}
                      </td>
                      <td className="py-2.5 px-2.5 text-right font-mono-num text-brand-body">
                        {w.popularity}
                      </td>
                      {!selected && (
                        <td className="py-2.5 px-2.5 text-right font-mono-num text-brand-muted">
                          {w.momentum}
                        </td>
                      )}
                      <td
                        className={`py-2.5 px-2.5 text-right font-mono-num ${
                          w.condition < 72 ? 'text-[#C84654]' : w.condition < 85 ? 'text-brand-accent-text' : 'text-[#22A06B]'
                        }`}
                      >
                        {w.condition}%
                      </td>
                      {!selected && (
                        <td
                          className={`py-2.5 px-2.5 text-right font-mono-num ${
                            w.morale < 65 ? 'text-[#C84654]' : 'text-brand-muted'
                          }`}
                        >
                          {w.morale}
                        </td>
                      )}
                      {!selected && (
                        <td className="py-2.5 px-3 text-right font-mono-num text-xs text-brand-muted whitespace-nowrap">
                          {w.wins}-{w.losses}
                        </td>
                      )}
                      <td className="py-2.5 px-4 text-right font-mono-num text-xs whitespace-nowrap">
                        <div className="text-brand-body">{formatMoney(w.contract.weeklyWage, true)}</div>
                        <div className={w.contract.weeksRemaining <= 8 ? 'text-brand-accent-text' : 'text-brand-dim'}>
                          {w.contract.weeksRemaining}w left
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Wrestler Profile Panel */}
        {selected && (() => {
          const extras = getWrestlerExtras(selected);
          const ovr = getOverallRating(selected);
          const chemPairs = state.chemistry
            .filter((c) => c.a === selected.id || c.b === selected.id)
            .map((c) => {
              const otherId = c.a === selected.id ? c.b : c.a;
              const other = state.roster.find((r) => r.id === otherId);
              return other ? { other, value: c.value, label: c.label } : null;
            })
            .filter((x): x is { other: Wrestler; value: number; label: string } => Boolean(x));
          const titlesHeld = state.championships.filter((c) => c.holderIds.includes(selected.id));

          return (
          <aside className="xl:col-span-5 rounded-lg border border-brand-line bg-brand-surface p-5 space-y-5">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-4 min-w-0">
                <WrestlerAvatar wrestler={selected} size="xl" />
                <div className="min-w-0 pt-0.5">
                  <div className="text-[11px] font-medium">
                    <span className={selected.alignment === 'face' ? 'text-[#22A06B]' : 'text-[#C84654]'}>
                      {selected.alignment === 'face' ? 'Babyface' : 'Heel'}
                    </span>
                    <span className="text-brand-dim mx-1.5">·</span>
                    <span className="text-brand-muted">{extras.trait}</span>
                  </div>
                  <h2 className="mt-0.5 font-display text-3xl font-bold tracking-wide text-brand-ink leading-none truncate">
                    {selected.name}
                  </h2>
                  <p className="mt-1.5 text-xs text-brand-muted">
                    {selected.origin} · Age {selected.age} ({extras.careerPhase})
                  </p>
                  <p className="mt-0.5 text-[11px] text-brand-dim font-mono-num">
                    {selected.height}, {selected.weight} · Debut {extras.debutYear}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onSelectWrestler(null)}
                aria-label="Close wrestler profile"
                className="p-1.5 rounded text-brand-muted hover:text-brand-ink hover:bg-brand-raised cursor-pointer shrink-0"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="text-xs leading-relaxed text-brand-muted">{selected.bio}</p>

            {/* Quick Summary Line */}
            <div className="grid grid-cols-5 gap-2 py-3 border-y border-brand-line-subtle text-center">
              <div>
                <div className="text-[10px] uppercase tracking-wider text-brand-dim">OVR</div>
                <div className="font-mono-num text-lg font-semibold text-brand-accent-text">{ovr}</div>
              </div>
              <div>
                <div className="text-[10px] uppercase tracking-wider text-brand-dim">POT</div>
                <div className="font-mono-num text-lg font-semibold text-[#4E9AF1]">{extras.potential}</div>
              </div>
              <div>
                <div className="text-[10px] uppercase tracking-wider text-brand-dim">Ring</div>
                <div className="font-mono-num text-lg font-semibold text-brand-body">
                  {getInRingRating(selected)}
                </div>
              </div>
              <div>
                <div className="text-[10px] uppercase tracking-wider text-brand-dim">Promo</div>
                <div className="font-mono-num text-lg font-semibold text-brand-body">
                  {getEntertainmentRating(selected)}
                </div>
              </div>
              <div>
                <div className="text-[10px] uppercase tracking-wider text-brand-dim">Win %</div>
                <div className="font-mono-num text-lg font-semibold text-brand-body">
                  {extras.winPct}%
                </div>
              </div>
            </div>

            {/* Moveset, Merch & Potential Dossier */}
            <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs bg-brand-sidebar border border-brand-line-subtle rounded-md p-3">
              <div>
                <div className="text-[10px] uppercase tracking-wider text-brand-dim">Finisher</div>
                <div className="text-brand-body font-medium mt-0.5 truncate">{selected.finisher}</div>
              </div>
              <div>
                <div className="text-[10px] uppercase tracking-wider text-brand-dim">Signature Move</div>
                <div className="text-brand-body mt-0.5 truncate">{extras.signatureMove}</div>
              </div>
              <div>
                <div className="text-[10px] uppercase tracking-wider text-brand-dim">Merch Draw</div>
                <div className="font-mono-num text-[#22A06B] mt-0.5">
                  ~{formatMoney(extras.weeklyMerchEst, true)}/wk
                </div>
              </div>
              <div>
                <div className="text-[10px] uppercase tracking-wider text-brand-dim">Record / Streak</div>
                <div className="font-mono-num text-brand-body mt-0.5">
                  {selected.wins}-{selected.losses}{selected.draws > 0 ? `-${selected.draws}` : ''}
                  {selected.winStreak > 0 ? ` (W${selected.winStreak})` : ''}
                </div>
              </div>
              {titlesHeld.length > 0 && (
                <div className="col-span-2 pt-2 border-t border-brand-line-subtle flex items-center justify-between">
                  <span className="text-[10px] uppercase tracking-wider text-brand-dim">Reigning Champion</span>
                  <span className="text-xs font-medium text-brand-accent-text truncate">
                    {titlesHeld.map((t) => t.name).join(' · ')}
                  </span>
                </div>
              )}
            </div>

            {/* Crowd Reaction Tracking */}
            {(() => {
              const reaction = getCrowdReaction(selected);
              const badge = getCrowdReactionBadge(reaction, selected.alignment);
              const meterPct = Math.round(((reaction + 100) / 200) * 100);
              const badgeColor =
                badge.tone === 'disconnect'
                  ? 'text-brand-accent-text'
                  : badge.tone === 'hot_face' || badge.tone === 'over'
                  ? 'text-[#22A06B]'
                  : badge.tone === 'heat' || badge.tone === 'nuclear_heel'
                  ? 'text-[#E06C78]'
                  : 'text-brand-muted';
              return (
                <div className="rounded-md bg-brand-sidebar border border-brand-line-subtle p-3 space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="text-brand-muted">Crowd Reaction</span>
                    <span className={`font-medium ${badgeColor}`}>
                      {badge.label} ({reaction > 0 ? `+${reaction}` : reaction})
                    </span>
                  </div>
                  <div className="relative h-2 rounded-full bg-brand-track overflow-hidden">
                    <div className="absolute left-1/2 top-0 bottom-0 w-px bg-brand-line" />
                    <div
                      className={`h-full rounded-full transition-all ${
                        reaction >= 0 ? 'bg-[#22A06B]' : 'bg-[#C84654]'
                      }`}
                      style={{ width: `${meterPct}%` }}
                    />
                  </div>
                  <div className="flex justify-between text-[10px] text-brand-dim font-mono-num">
                    <span>-100 Nuclear Boo</span>
                    <span>0 Split</span>
                    <span>+100 Mega Pop</span>
                  </div>
                </div>
              );
            })()}

            {/* Attributes Grid */}
            <div>
              <div className="flex items-center justify-between text-xs font-medium text-brand-muted mb-2.5">
                <span>Attributes</span>
                <span className="text-[11px] font-mono-num text-brand-dim">
                  Recent Form:{' '}
                  {selected.recentRatings.slice(-4).map((r, i) => (
                    <span key={i} className="text-brand-accent-text ml-1">
                      {r.toFixed(2).replace(/\.00$/, '').replace(/(\.\d)0$/, '$1')}★
                    </span>
                  ))}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-x-5 gap-y-2.5 text-xs">
                {(
                  [
                    ['Psychology', selected.attributes.psychology],
                    ['Technical', selected.attributes.technical],
                    ['Brawling', selected.attributes.brawling],
                    ['High Flying', selected.attributes.highFlying],
                    ['Mic Skills', selected.attributes.micSkills],
                    ['Charisma', selected.attributes.charisma],
                    ['Stamina', selected.attributes.stamina],
                    ['Safety', selected.attributes.safety],
                  ] as const
                ).map(([label, val]) => (
                  <div key={label}>
                    <div className="flex justify-between mb-1">
                      <span className="text-brand-muted">{label}</span>
                      <span className="font-mono-num text-brand-ink">{val}</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-brand-track overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          val >= 85 ? 'bg-brand-accent' : val >= 72 ? 'bg-[#4E74A6]' : 'bg-brand-dim'
                        }`}
                        style={{ width: `${val}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Chemistry Notes */}
            {chemPairs.length > 0 && (
              <div className="pt-3 border-t border-brand-line-subtle">
                <div className="text-xs font-medium text-brand-muted mb-2">Locker Room Chemistry</div>
                <div className="space-y-1.5 text-xs">
                  {chemPairs.map(({ other, value, label }) => (
                    <div key={other.id} className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => onSelectWrestler(other.id)}
                        className="text-brand-body hover:text-brand-accent-text cursor-pointer truncate"
                      >
                        {other.name}
                      </button>
                      <span className={`font-mono-num shrink-0 ${value >= 0 ? 'text-[#22A06B]' : 'text-[#E06C78]'}`}>
                        {label} ({value > 0 ? '+' : ''}{value})
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Head-to-Head History / Bad Blood */}
            {(() => {
              const historyEntries = Object.values(state.pairHistory ?? {})
                .filter((e) => e.a === selected.id || e.b === selected.id)
                .sort((x, y) => Math.abs(y.tension) - Math.abs(x.tension))
                .slice(0, 5);
              if (historyEntries.length === 0) return null;
              return (
                <div className="pt-3 border-t border-brand-line-subtle">
                  <div className="text-xs font-medium text-brand-muted mb-2">Head-to-Head History &amp; Bad Blood</div>
                  <div className="space-y-2 text-xs">
                    {historyEntries.map((entry) => {
                      const otherId = entry.a === selected.id ? entry.b : entry.a;
                      const other = state.roster.find((r) => r.id === otherId);
                      if (!other) return null;
                      const winsMe = entry.a === selected.id ? entry.winsA : entry.winsB;
                      const winsOther = entry.a === selected.id ? entry.winsB : entry.winsA;
                      const tSum = getPairTensionSummary(entry.tension);
                      return (
                        <div key={entry.key} className="space-y-0.5">
                          <div className="flex items-center justify-between gap-2">
                            <button
                              type="button"
                              onClick={() => onSelectWrestler(other.id)}
                              className="text-brand-body hover:text-brand-accent-text cursor-pointer truncate font-medium"
                            >
                              {other.name}
                            </button>
                            <span
                              className={`font-mono-num shrink-0 ${
                                tSum.tone === 'bad'
                                  ? 'text-[#E06C78]'
                                  : tSum.tone === 'warm'
                                  ? 'text-brand-accent-text'
                                  : tSum.tone === 'good'
                                  ? 'text-[#22A06B]'
                                  : 'text-brand-muted'
                              }`}
                            >
                              {winsMe}–{winsOther} · {entry.tension > 0 ? `+${entry.tension}` : entry.tension} tension
                            </span>
                          </div>
                          {entry.lastOutcome && (
                            <div className="text-[11px] text-brand-dim truncate">{entry.lastOutcome}</div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })()}

            {/* Creative Controls */}
            <div className="pt-3 border-t border-brand-line-subtle space-y-3">
              <div className="text-xs font-medium text-brand-muted">Creative Direction</div>
              <div className="grid grid-cols-2 gap-3">
                <label className="text-xs text-brand-muted">
                  Push Tier
                  <select
                    value={selected.push}
                    onChange={(e) => onUpdateWrestler(selected.id, { push: e.target.value as PushTier })}
                    className="mt-1 w-full px-2.5 py-2 rounded-md bg-brand-raised border border-brand-line text-xs text-brand-body"
                  >
                    <option value="main_event">Main Event</option>
                    <option value="upper_mid">Upper Midcard</option>
                    <option value="midcard">Midcard</option>
                    <option value="opener">Opener</option>
                  </select>
                </label>

                <div className="text-xs text-brand-muted">
                  Alignment &amp; Turn
                  <button
                    type="button"
                    onClick={() => {
                      const res = onStageTurn(selected.id);
                      setFeedback({ ok: res.ok, text: res.message });
                    }}
                    className="mt-1 w-full px-2.5 py-2 rounded-md bg-brand-raised border border-brand-line text-xs font-medium text-brand-body hover:border-brand-accent transition-colors cursor-pointer"
                  >
                    Stage {selected.alignment === 'face' ? 'Heel' : 'Face'} Turn
                  </button>
                  {selected.lastTurnWeek !== undefined && state.week - selected.lastTurnWeek < 3 && (
                    <div className="mt-1 text-[10px] text-brand-dim">
                      Cooldown: wait {3 - (state.week - selected.lastTurnWeek)}w
                    </div>
                  )}
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs text-brand-muted cursor-pointer">
                <input
                  type="checkbox"
                  checked={selected.resting}
                  onChange={(e) => onUpdateWrestler(selected.id, { resting: e.target.checked })}
                  className="accent-brand-accent"
                />
                Rest this week (accelerated condition recovery, pauses push complaints)
              </label>
            </div>

            {/* Contract Extension */}
            <div className="pt-3 border-t border-brand-line-subtle space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-brand-muted">Contract Negotiation</span>
                <span className="font-mono-num text-brand-dim">
                  Current: {formatMoney(selected.contract.weeklyWage)}/wk · {selected.contract.weeksRemaining}w
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <label className="text-[11px] text-brand-muted">
                  Weekly Wage ($)
                  <input
                    type="number"
                    min={1000}
                    step={500}
                    value={offerWage}
                    onChange={(e) => setOfferWage(e.target.value)}
                    className="mt-1 w-full px-2.5 py-1.5 rounded-md bg-brand-raised border border-brand-line font-mono-num text-xs text-brand-body"
                  />
                </label>
                <label className="text-[11px] text-brand-muted">
                  Length (Weeks)
                  <input
                    type="number"
                    min={4}
                    max={104}
                    value={offerWeeks}
                    onChange={(e) => setOfferWeeks(e.target.value)}
                    className="mt-1 w-full px-2.5 py-1.5 rounded-md bg-brand-raised border border-brand-line font-mono-num text-xs text-brand-body"
                  />
                </label>
              </div>
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => onOpenNegotiation(selected.id, 'renewal')}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-md bg-brand-accent text-brand-accent-ink text-xs font-semibold hover:bg-brand-accent-hover transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Handshake className="h-3.5 w-3.5" />
                  Negotiate Deal
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const res = onNegotiate(selected.id, Number(offerWage), Number(offerWeeks));
                    setFeedback({ ok: res.ok, text: res.message });
                  }}
                  className="px-3 py-2 rounded-md bg-brand-raised border border-brand-line text-brand-body text-xs font-medium hover:border-brand-accent transition-colors cursor-pointer whitespace-nowrap"
                >
                  Quick Offer
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const res = onRelease(selected.id);
                    setFeedback({ ok: res.ok, text: res.message });
                  }}
                  className="px-3 py-2 rounded-md bg-brand-raised border border-[#4A262B] text-[#E06C78] text-xs font-medium hover:bg-[#2A1518] transition-colors cursor-pointer"
                >
                  Release
                </button>
              </div>
              {feedback && (
                <p className={`text-xs ${feedback.ok ? 'text-[#22A06B]' : 'text-[#C84654]'}`}>
                  {feedback.text}
                </p>
              )}
            </div>
          </aside>
          );
        })()}
      </div>
      )}

      <CreateWrestlerModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onSubmit={onCreateWrestler}
      />
    </div>
  );
}
