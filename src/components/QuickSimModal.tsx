import { Check, FastForward, Trophy, X } from 'lucide-react';
import { formatMoney } from '../game/format';
import { QuickSimWeekSummary } from '../game/types';

interface QuickSimModalProps {
  open: boolean;
  summaries: QuickSimWeekSummary[];
  currentWeek: number;
  onClose: () => void;
}

export function QuickSimModal({ open, summaries, currentWeek, onClose }: QuickSimModalProps) {
  if (!open || summaries.length === 0) return null;

  const totalProfit = summaries.reduce((sum, s) => sum + s.netProfit, 0);
  const avgRating = summaries.reduce((sum, s) => sum + s.overallRating, 0) / summaries.length;
  const totalDrama = summaries.reduce((sum, s) => sum + s.dramaCount, 0);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80">
      <div className="w-full max-w-2xl rounded-lg border border-brand-line bg-brand-surface shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
        <div className="h-1 w-full brand-top-stripe shrink-0" />
        <div className="px-5 py-4 border-b border-brand-line bg-brand-sidebar flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <FastForward className="h-4 w-4 text-brand-accent-text" />
            <div>
              <h2 className="font-display text-2xl font-bold text-brand-ink leading-tight">
                Quick-Sim Recap
              </h2>
              <p className="text-xs text-brand-muted">
                Simulated {summaries.length} week{summaries.length > 1 ? 's' : ''} · Now on Week {currentWeek}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close recap"
            className="p-1.5 rounded text-brand-muted hover:text-brand-ink cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4">
          <div className="grid grid-cols-3 gap-3">
            <div className="rounded-md border border-brand-line bg-brand-raised p-3">
              <div className="text-[11px] text-brand-muted">Avg Show Rating</div>
              <div className="mt-0.5 font-mono-num text-xl font-semibold text-brand-accent-text">
                {avgRating.toFixed(2)}★
              </div>
            </div>
            <div className="rounded-md border border-brand-line bg-brand-raised p-3">
              <div className="text-[11px] text-brand-muted">Net Profit</div>
              <div
                className={`mt-0.5 font-mono-num text-xl font-semibold ${
                  totalProfit >= 0 ? 'text-[#22A06B]' : 'text-[#C84654]'
                }`}
              >
                {formatMoney(totalProfit, true)}
              </div>
            </div>
            <div className="rounded-md border border-brand-line bg-brand-raised p-3">
              <div className="text-[11px] text-brand-muted">New Inbox Alerts</div>
              <div className="mt-0.5 font-mono-num text-xl font-semibold text-brand-ink">
                {totalDrama}
              </div>
            </div>
          </div>

          <div className="divide-y divide-brand-line-subtle border border-brand-line rounded-md bg-brand-surface">
            {summaries.map((s) => (
              <div key={s.week} className="p-3.5 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <span className="text-[11px] font-mono-num text-brand-dim mr-2">Wk {s.week}</span>
                    <span className="text-sm font-medium text-brand-ink">{s.showName}</span>
                    {s.tier === 'ppv' && (
                      <span className="ml-2 text-[11px] text-brand-accent-text inline-flex items-center gap-1">
                        <Trophy className="h-3 w-3" /> PPV
                      </span>
                    )}
                  </div>
                  <div className="font-mono-num text-xs shrink-0 flex items-center gap-3">
                    <span className="text-brand-accent-text font-semibold">{s.overallRating.toFixed(2)}★</span>
                    <span className={s.tvRatingDelta >= 0 ? 'text-[#22A06B]' : 'text-[#C84654]'}>
                      TV {s.tvRating.toFixed(2)} ({s.tvRatingDelta >= 0 ? '+' : ''}{s.tvRatingDelta.toFixed(2)})
                    </span>
                    <span className={s.netProfit >= 0 ? 'text-[#22A06B]' : 'text-[#C84654]'}>
                      {formatMoney(s.netProfit, true)}
                    </span>
                  </div>
                </div>
                {(s.titleChanges.length > 0 || s.injuries.length > 0) && (
                  <div className="text-[11px] text-brand-body flex flex-wrap gap-3">
                    {s.titleChanges.map((tc, i) => (
                      <span key={i} className="text-brand-accent-text">Title Change: {tc}</span>
                    ))}
                    {s.injuries.map((inj, i) => (
                      <span key={i} className="text-[#C84654]">Injury: {inj}</span>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

        <div className="px-5 py-3.5 border-t border-brand-line bg-brand-sidebar flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 px-5 py-2 rounded-md bg-brand-accent text-brand-accent-ink text-xs font-semibold hover:bg-brand-accent-hover cursor-pointer"
          >
            <Check className="h-3.5 w-3.5" />
            Continue to Week {currentWeek}
          </button>
        </div>
      </div>
    </div>
  );
}
