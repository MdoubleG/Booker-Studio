import { Handshake } from 'lucide-react';
import { useState } from 'react';
import { getWrestlerExtras } from '../game/catalog';
import { formatMoney } from '../game/format';
import { getEntertainmentRating, getInRingRating, getOverallRating } from '../game/rating';
import { GameState, Wrestler } from '../game/types';
import { WrestlerAvatar } from './WrestlerAvatar';

interface ScoutingViewProps {
  state: GameState;
  onSign: (id: string, wage: number, weeks: number) => { ok: boolean; message: string };
  onOpenNegotiation: (id: string, targetType: 'free_agent' | 'renewal') => void;
}

export function ScoutingView({ state, onSign, onOpenNegotiation }: ScoutingViewProps) {
  const [selectedId, setSelectedId] = useState<string | null>(state.freeAgents[0]?.id ?? null);
  const [wageInput, setWageInput] = useState('');
  const [weeksInput, setWeeksInput] = useState('24');
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const selected: Wrestler | null =
    state.freeAgents.find((w) => w.id === selectedId) ?? state.freeAgents[0] ?? null;

  const activeWage = wageInput ? Number(wageInput) : selected?.askingWage ?? 0;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-wide text-brand-ink">
            Scouting &amp; Free Agency
          </h1>
          <p className="mt-0.5 text-xs text-brand-muted tabular-nums">
            Available treasury: <span className="text-brand-accent-text font-mono-num">{formatMoney(state.balance)}</span> ·
            Signing bonus equals 2 weeks of weekly wage.
          </p>
        </div>
      </div>

      {state.freeAgents.length === 0 ? (
        <div className="rounded-lg border border-brand-line bg-brand-surface p-10 text-center text-sm text-brand-muted">
          You have signed every scouted free agent on the market.
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          <div className="xl:col-span-7 rounded-lg border border-brand-line bg-brand-surface overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[560px]">
              <thead>
                <tr className="border-b border-brand-line text-[11px] font-medium text-brand-muted uppercase tracking-wider">
                  <th className="py-2.5 px-4">Free Agent</th>
                  <th className="py-2.5 px-3">Style</th>
                  <th className="py-2.5 px-2.5 text-right">Age</th>
                  <th className="py-2.5 px-2.5 text-right">OVR</th>
                  <th className="py-2.5 px-2.5 text-right">Ring</th>
                  <th className="py-2.5 px-2.5 text-right">Promo</th>
                  <th className="py-2.5 px-4 text-right">Asking</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-brand-line-subtle text-[13px]">
                {state.freeAgents.map((w) => {
                  const isSel = selected?.id === w.id;
                  return (
                    <tr
                      key={w.id}
                      onClick={() => {
                        setSelectedId(w.id);
                        setWageInput(String(w.askingWage));
                        setFeedback(null);
                      }}
                      className={`cursor-pointer transition-colors ${isSel ? 'bg-brand-elevated' : 'hover:bg-brand-raised/55'}`}
                    >
                      <td className="py-2.5 px-4">
                        <div className="flex items-center gap-3">
                          <WrestlerAvatar wrestler={w} size="sm" />
                          <div className="min-w-0">
                            <div className="font-medium text-brand-body truncate">{w.name}</div>
                            <div className="text-[11px] text-brand-muted truncate">
                              {w.origin} ·{' '}
                              <span className={w.alignment === 'face' ? 'text-[#22A06B]' : 'text-[#C84654]'}>
                                {w.alignment === 'face' ? 'Face' : 'Heel'}
                              </span>
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-xs text-brand-muted">{w.style}</td>
                      <td className="py-2.5 px-2.5 text-right font-mono-num text-xs text-brand-muted">{w.age}</td>
                      <td className="py-2.5 px-2.5 text-right font-mono-num font-semibold text-brand-ink">
                        {getOverallRating(w)}
                      </td>
                      <td className="py-2.5 px-2.5 text-right font-mono-num text-xs text-brand-body">
                        {getInRingRating(w)}
                      </td>
                      <td className="py-2.5 px-2.5 text-right font-mono-num text-xs text-brand-body">
                        {getEntertainmentRating(w)}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono-num text-xs text-brand-accent-text">
                        {formatMoney(w.askingWage, true)}/wk
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {selected && (() => {
            const extras = getWrestlerExtras(selected);
            return (
            <aside className="xl:col-span-5 rounded-lg border border-brand-line bg-brand-surface p-5 space-y-5">
              <div className="flex items-start gap-4">
                <WrestlerAvatar wrestler={selected} size="lg" />
                <div className="min-w-0">
                  <div className="text-[11px] text-brand-muted">
                    {extras.trait} · {extras.careerPhase}
                  </div>
                  <h2 className="font-display text-3xl font-bold text-brand-ink leading-none mt-0.5 truncate">
                    {selected.name}
                  </h2>
                  <p className="mt-1.5 text-xs text-brand-muted">
                    {selected.style} · {selected.origin} · Age {selected.age}
                  </p>
                </div>
              </div>
              <p className="text-xs leading-relaxed text-brand-muted">{selected.bio}</p>

              <div className="grid grid-cols-3 gap-2 text-xs bg-brand-sidebar border border-brand-line-subtle rounded-md p-3">
                <div>
                  <div className="text-[10px] uppercase tracking-wider text-brand-dim">Potential</div>
                  <div className="font-mono-num text-[#4E9AF1] font-semibold mt-0.5">{extras.potential}</div>
                </div>
                <div>
                  <div className="text-[10px] uppercase tracking-wider text-brand-dim">Finisher</div>
                  <div className="text-brand-body mt-0.5 truncate">{selected.finisher}</div>
                </div>
                <div>
                  <div className="text-[10px] uppercase tracking-wider text-brand-dim">Signature</div>
                  <div className="text-brand-body mt-0.5 truncate">{extras.signatureMove}</div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-x-5 gap-y-2 text-xs">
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
                    <div className="flex justify-between mb-0.5">
                      <span className="text-brand-muted">{label}</span>
                      <span className="font-mono-num text-brand-ink">{val}</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-brand-track overflow-hidden">
                      <div className="h-full rounded-full bg-brand-accent" style={{ width: `${val}%` }} />
                    </div>
                  </div>
                ))}
              </div>

              <div className="pt-3 border-t border-brand-line-subtle space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <label className="text-xs text-brand-muted">
                    Offered Wage ($/wk)
                    <input
                      type="number"
                      min={1000}
                      step={500}
                      value={wageInput || selected.askingWage}
                      onChange={(e) => setWageInput(e.target.value)}
                      className="mt-1 w-full px-2.5 py-2 rounded-md bg-brand-raised border border-brand-line font-mono-num text-xs text-brand-body"
                    />
                  </label>
                  <label className="text-xs text-brand-muted">
                    Contract Weeks
                    <input
                      type="number"
                      min={8}
                      max={104}
                      value={weeksInput}
                      onChange={(e) => setWeeksInput(e.target.value)}
                      className="mt-1 w-full px-2.5 py-2 rounded-md bg-brand-raised border border-brand-line font-mono-num text-xs text-brand-body"
                    />
                  </label>
                </div>
                <div className="text-xs text-brand-muted font-mono-num">
                  Signing Bonus (2× wage): <span className="text-brand-body">{formatMoney(activeWage * 2)}</span>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenNegotiation(selected.id, 'free_agent')}
                  className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 rounded-md bg-brand-accent text-brand-accent-ink text-xs font-semibold hover:bg-brand-accent-hover transition-colors cursor-pointer"
                >
                  <Handshake className="h-3.5 w-3.5" />
                  Negotiate Contract ({selected.name})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const res = onSign(selected.id, activeWage, Number(weeksInput));
                    setFeedback({ ok: res.ok, text: res.message });
                    if (res.ok) setWageInput('');
                  }}
                  className="w-full py-2 rounded-md bg-brand-raised border border-brand-line text-brand-body text-xs font-medium hover:border-brand-accent transition-colors cursor-pointer"
                >
                  Quick-Sign at Offer
                </button>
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
    </div>
  );
}
