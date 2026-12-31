import { useMemo, useState } from 'react';
import { getPairHistory, getPairTensionSummary } from '../game/history';
import { getEntertainmentRating, getInRingRating, getOverallRating } from '../game/rating';
import { GameState, Wrestler } from '../game/types';
import { WrestlerAvatar } from './WrestlerAvatar';

interface WrestlerComparePanelProps {
  state: GameState;
}

const COMPARE_STATS: { label: string; get: (w: Wrestler) => number }[] = [
  { label: 'Overall Rating', get: (w) => getOverallRating(w) },
  { label: 'In-Ring Rating', get: (w) => getInRingRating(w) },
  { label: 'Entertainment', get: (w) => getEntertainmentRating(w) },
  { label: 'Popularity', get: (w) => w.popularity },
  { label: 'Momentum', get: (w) => w.momentum },
  { label: 'Morale', get: (w) => w.morale },
  { label: 'Condition', get: (w) => w.condition },
  { label: 'Psychology', get: (w) => w.attributes.psychology },
  { label: 'Technical', get: (w) => w.attributes.technical },
  { label: 'Brawling', get: (w) => w.attributes.brawling },
  { label: 'High Flying', get: (w) => w.attributes.highFlying },
  { label: 'Mic Skills', get: (w) => w.attributes.micSkills },
  { label: 'Charisma', get: (w) => w.attributes.charisma },
  { label: 'Stamina', get: (w) => w.attributes.stamina },
  { label: 'Safety', get: (w) => w.attributes.safety },
];

export function WrestlerComparePanel({ state }: WrestlerComparePanelProps) {
  const [leftId, setLeftId] = useState(state.roster[0]?.id ?? '');
  const [rightId, setRightId] = useState(state.roster[1]?.id ?? state.roster[0]?.id ?? '');

  const left = state.roster.find((w) => w.id === leftId) ?? state.roster[0];
  const right = state.roster.find((w) => w.id === rightId) ?? state.roster[1] ?? state.roster[0];

  const h2h = useMemo(() => {
    if (!left || !right || left.id === right.id) return null;
    const entry = getPairHistory(state.pairHistory, left.id, right.id);
    const leftWins = entry ? (entry.a === left.id ? entry.winsA : entry.winsB) : 0;
    const rightWins = entry ? (entry.a === right.id ? entry.winsA : entry.winsB) : 0;
    const tension = entry?.tension ?? 0;
    const summary = getPairTensionSummary(tension);
    return { matches: entry?.matches ?? 0, leftWins, rightWins, tension, label: summary.label };
  }, [state.pairHistory, left, right]);

  if (!left || !right) return null;

  return (
    <div className="rounded-lg border border-brand-line bg-brand-surface p-5 space-y-5">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
        <div>
          <label className="block text-[11px] text-brand-muted mb-1">Corner A</label>
          <select
            value={left.id}
            onChange={(e) => setLeftId(e.target.value)}
            className="w-full px-3 py-2 rounded-md bg-brand-raised border border-brand-line text-sm text-brand-ink"
          >
            {state.roster.map((w) => (
              <option key={w.id} value={w.id}>
                {w.name} ({w.alignment === 'face' ? 'Face' : 'Heel'} · OVR {getOverallRating(w)})
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-[11px] text-brand-muted mb-1">Corner B</label>
          <select
            value={right.id}
            onChange={(e) => setRightId(e.target.value)}
            className="w-full px-3 py-2 rounded-md bg-brand-raised border border-brand-line text-sm text-brand-ink"
          >
            {state.roster.map((w) => (
              <option key={w.id} value={w.id}>
                {w.name} ({w.alignment === 'face' ? 'Face' : 'Heel'} · OVR {getOverallRating(w)})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Head-to-head Banner */}
      <div className="rounded-lg border border-brand-line bg-gradient-to-r from-[#132620]/60 via-brand-surface to-[#2B171D]/60 p-4 grid grid-cols-1 sm:grid-cols-3 gap-4 items-center">
        <div className="flex items-center gap-3">
          <WrestlerAvatar wrestler={left} size="lg" />
          <div>
            <div className="font-display text-xl font-bold text-brand-ink leading-tight">{left.name}</div>
            <div className="text-xs text-brand-muted capitalize">
              {left.alignment} · {left.style}
            </div>
            <div className="text-[11px] font-mono-num text-brand-muted mt-0.5">
              {left.wins}-{left.losses} · ${left.contract.weeklyWage.toLocaleString()}/wk
            </div>
          </div>
        </div>

        <div className="text-center">
          <div className="font-display text-lg font-bold text-brand-accent-text tracking-widest">VS</div>
          {h2h && (
            <div className="mt-1 space-y-0.5">
              <div className="font-mono-num text-xs text-brand-body">
                H2H {h2h.leftWins}–{h2h.rightWins} ({h2h.matches} bouts)
              </div>
              <div className="text-[11px] text-brand-muted">
                {h2h.label} ({h2h.tension >= 0 ? '+' : ''}{h2h.tension})
              </div>
            </div>
          )}
        </div>

        <div className="flex items-center gap-3 sm:justify-end sm:text-right">
          <div className="order-2 sm:order-1">
            <div className="font-display text-xl font-bold text-brand-ink leading-tight">{right.name}</div>
            <div className="text-xs text-brand-muted capitalize">
              {right.alignment} · {right.style}
            </div>
            <div className="text-[11px] font-mono-num text-brand-muted mt-0.5">
              {right.wins}-{right.losses} · ${right.contract.weeklyWage.toLocaleString()}/wk
            </div>
          </div>
          <div className="order-1 sm:order-2">
            <WrestlerAvatar wrestler={right} size="lg" />
          </div>
        </div>
      </div>

      {/* Stat comparison bars */}
      <div className="space-y-2.5">
        {COMPARE_STATS.map(({ label, get }) => {
          const vL = get(left);
          const vR = get(right);
          const diff = vL - vR;
          return (
            <div key={label} className="grid grid-cols-[1fr_130px_1fr] items-center gap-3 text-xs">
              <div className="flex items-center gap-2 justify-end">
                <span className={`font-mono-num font-medium ${diff > 0 ? 'text-[#22A06B]' : 'text-brand-muted'}`}>
                  {vL}
                </span>
                <div className="w-full max-w-[180px] h-2 rounded-full bg-brand-track overflow-hidden flex justify-end">
                  <div
                    className={`h-full rounded-full ${diff > 0 ? 'bg-[#22A06B]' : 'bg-brand-line'}`}
                    style={{ width: `${Math.min(100, vL)}%` }}
                  />
                </div>
              </div>

              <div className="text-center text-[11px] text-brand-muted truncate">{label}</div>

              <div className="flex items-center gap-2">
                <div className="w-full max-w-[180px] h-2 rounded-full bg-brand-track overflow-hidden">
                  <div
                    className={`h-full rounded-full ${diff < 0 ? 'bg-[#C84654]' : 'bg-brand-line'}`}
                    style={{ width: `${Math.min(100, vR)}%` }}
                  />
                </div>
                <span className={`font-mono-num font-medium ${diff < 0 ? 'text-[#C84654]' : 'text-brand-muted'}`}>
                  {vR}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
