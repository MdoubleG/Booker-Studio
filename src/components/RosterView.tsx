import { useMemo, useState } from 'react';
import { ArrowUpDown, ChevronRight, Plus, Search } from 'lucide-react';
import { CreateWrestlerInput } from '../game/engine';
import { formatMoney, formatPushLabel } from '../game/format';
import { getOverallRating } from '../game/rating';
import { Alignment, GameState, ManagerStyle, PushTier, TeamKind, Wrestler } from '../game/types';
import { CreateWrestlerModal } from './CreationModals';
import { FactionsPanel } from './FactionsPanel';
import { WrestlerAvatar } from './WrestlerAvatar';
import { WrestlerComparePanel } from './WrestlerComparePanel';

interface RosterViewProps {
  state: GameState;
  onSelectWrestler: (id: string) => void;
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
  onSelectWrestler,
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
            {formatMoney(state.roster.reduce((s, w) => s + w.contract.weeklyWage, 0))} weekly payroll ·
            Click any superstar to open their 3D Profile &amp; Dossier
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

      {/* Full-Width Roster Table */}
      {subTab === 'wrestlers' && (
        <div className="rounded-lg border border-brand-line bg-brand-surface overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[740px]">
            <thead>
              <tr className="border-b border-brand-line text-[11px] font-medium text-brand-muted uppercase tracking-wider">
                <th className="py-2.5 px-4">Wrestler</th>
                <th className="py-2.5 px-3">Role</th>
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
                <th className="py-2.5 px-2.5 text-right">
                  <button type="button" onClick={() => handleSort('momentum')} className="inline-flex items-center gap-1 hover:text-brand-ink cursor-pointer">
                    MOM <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="py-2.5 px-2.5 text-right">
                  <button type="button" onClick={() => handleSort('condition')} className="inline-flex items-center gap-1 hover:text-brand-ink cursor-pointer">
                    FIT <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="py-2.5 px-2.5 text-right">
                  <button type="button" onClick={() => handleSort('morale')} className="inline-flex items-center gap-1 hover:text-brand-ink cursor-pointer">
                    MOR <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="py-2.5 px-3 text-right">Record</th>
                <th className="py-2.5 px-4 text-right">
                  <button type="button" onClick={() => handleSort('contract')} className="inline-flex items-center gap-1 hover:text-brand-ink cursor-pointer">
                    Deal <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="py-2.5 pr-4 pl-2 text-right">Profile</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-brand-line-subtle text-[13px]">
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-10 text-center text-sm text-brand-muted">
                    No talent match your current filter.
                  </td>
                </tr>
              ) : (
                rows.map((w) => {
                  const ovr = getOverallRating(w);
                  const heldTitle = titleByWrestler(w.id);
                  const tvRun = w.consecutiveMatchWeeks ?? 0;
                  return (
                    <tr
                      key={w.id}
                      onClick={() => onSelectWrestler(w.id)}
                      className="cursor-pointer transition-colors hover:bg-brand-raised/60 group"
                    >
                      <td className="py-2.5 px-4">
                        <div className="flex items-center gap-3">
                          <WrestlerAvatar wrestler={w} size="sm" />
                          <div className="min-w-0">
                            <div className="font-medium text-brand-body group-hover:text-brand-accent-text transition-colors truncate">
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
                              {tvRun >= 4 ? ` · ${tvRun}w TV streak` : ''}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-xs text-brand-muted whitespace-nowrap">
                        {formatPushLabel(w.push)}
                      </td>
                      <td className="py-2.5 px-2.5 text-right font-mono-num font-semibold text-brand-ink">
                        {ovr}
                      </td>
                      <td className="py-2.5 px-2.5 text-right font-mono-num text-brand-body">
                        {w.popularity}
                      </td>
                      <td className="py-2.5 px-2.5 text-right font-mono-num text-brand-muted">
                        {w.momentum}
                      </td>
                      <td
                        className={`py-2.5 px-2.5 text-right font-mono-num ${
                          w.condition < 72 ? 'text-[#C84654]' : w.condition < 85 ? 'text-brand-accent-text' : 'text-[#22A06B]'
                        }`}
                      >
                        {w.condition}%
                      </td>
                      <td
                        className={`py-2.5 px-2.5 text-right font-mono-num ${
                          w.morale < 65 ? 'text-[#C84654]' : 'text-brand-muted'
                        }`}
                      >
                        {w.morale}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono-num text-xs text-brand-muted whitespace-nowrap">
                        {w.wins}-{w.losses}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono-num text-xs whitespace-nowrap">
                        <div className="text-brand-body">{formatMoney(w.contract.weeklyWage, true)}</div>
                        <div className={w.contract.weeksRemaining <= 8 ? 'text-brand-accent-text' : 'text-brand-dim'}>
                          {w.contract.weeksRemaining}w left
                        </div>
                      </td>
                      <td className="py-2.5 pr-4 pl-2 text-right whitespace-nowrap">
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-brand-muted group-hover:text-brand-accent-text transition-colors">
                          3D Dossier
                          <ChevronRight className="h-3.5 w-3.5" />
                        </span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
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
