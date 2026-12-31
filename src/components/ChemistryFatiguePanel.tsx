import { Activity, AlertTriangle, CheckCircle2, Sparkles, Zap } from 'lucide-react';
import { CardPacingReport, SegmentChemistryReport } from '../game/chemistry';

interface ChemistryFatiguePanelProps {
  report: SegmentChemistryReport;
}

const GRADE_STYLES: Record<SegmentChemistryReport['grade'], string> = {
  Electric: 'text-[#22A06B]',
  Strong: 'text-brand-accent-text',
  Balanced: 'text-brand-body',
  Flat: 'text-[#E5B84B]',
  Clashing: 'text-[#E06C78]',
};

const STATUS_STYLES = {
  fresh: 'bg-[#22A06B]',
  manageable: 'bg-brand-accent',
  taxed: 'bg-[#E5B84B]',
  critical: 'bg-[#E06C78]',
  injured: 'bg-[#C84654]',
};

export function ChemistryFatiguePanel({ report }: ChemistryFatiguePanelProps) {
  return (
    <div
      data-testid="chemistry-fatigue-panel"
      className="pt-4 border-t border-brand-line-subtle space-y-4"
    >
      {/* Header + Chemistry Meter */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-brand-accent-text shrink-0" />
          <span className="text-[11px] font-semibold uppercase tracking-wider text-brand-muted">
            Chemistry &amp; Fatigue Report
          </span>
        </div>
        <div className="flex items-center gap-3 text-xs font-mono-num">
          <span className={`font-semibold ${GRADE_STYLES[report.grade]}`}>
            {report.grade}
          </span>
          <span className="text-brand-ink font-semibold">{report.score}/100</span>
          <span
            className={
              report.ratingDelta > 0
                ? 'text-[#22A06B]'
                : report.ratingDelta < 0
                  ? 'text-[#E06C78]'
                  : 'text-brand-dim'
            }
          >
            {report.ratingDelta > 0 ? '+' : ''}
            {report.ratingDelta.toFixed(1)} pts
          </span>
        </div>
      </div>

      {/* Slim Chemistry Progress Bar */}
      <div className="h-1.5 w-full rounded-full bg-brand-track overflow-hidden">
        <div
          className="h-full rounded-full transition-all duration-300"
          style={{
            width: `${report.score}%`,
            backgroundColor:
              report.score >= 80
                ? '#22A06B'
                : report.score >= 60
                  ? 'var(--brand-accent)'
                  : report.score >= 42
                    ? '#E5B84B'
                    : '#E06C78',
          }}
        />
      </div>

      {/* Compact Chemistry Diagnostic Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs">
        {report.styleMatchup && (
          <div className="rounded-md bg-brand-canvas border border-brand-line-subtle px-3 py-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-brand-dim text-[11px]">Style Clash</span>
              <span
                className={`font-mono-num text-[11px] font-semibold ${
                  report.styleMatchup.bonus > 0
                    ? 'text-[#22A06B]'
                    : report.styleMatchup.bonus < 0
                      ? 'text-[#E06C78]'
                      : 'text-brand-body'
                }`}
              >
                {report.styleMatchup.bonus > 0 ? '+' : ''}
                {report.styleMatchup.bonus.toFixed(1)}
              </span>
            </div>
            <div className="mt-0.5 font-medium text-brand-ink truncate">
              {report.styleMatchup.label}
            </div>
          </div>
        )}

        <div className="rounded-md bg-brand-canvas border border-brand-line-subtle px-3 py-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-brand-dim text-[11px]">Alignment</span>
            <span
              className={`font-mono-num text-[11px] font-semibold ${
                report.alignmentDynamic === 'contrast'
                  ? 'text-[#22A06B]'
                  : report.alignmentDynamic === 'same'
                    ? 'text-[#E06C78]'
                    : 'text-brand-body'
              }`}
            >
              {report.alignmentDynamic === 'contrast'
                ? '+2.6'
                : report.alignmentDynamic === 'same'
                  ? '-3.5'
                  : '0.0'}
            </span>
          </div>
          <div className="mt-0.5 font-medium text-brand-ink truncate">
            {report.alignmentNote}
          </div>
        </div>

        <div className="rounded-md bg-brand-canvas border border-brand-line-subtle px-3 py-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-brand-dim text-[11px]">Freshness</span>
            <span
              className={`text-[11px] font-semibold uppercase ${
                report.freshnessStatus === 'blowoff' || report.freshnessStatus === 'grudge'
                  ? 'text-brand-accent-text'
                  : report.freshnessStatus === 'stale'
                    ? 'text-[#E06C78]'
                    : 'text-[#22A06B]'
              }`}
            >
              {report.freshnessStatus}
            </span>
          </div>
          <div className="mt-0.5 font-medium text-brand-ink truncate">
            {report.freshnessNote}
          </div>
        </div>
      </div>

      {(report.storedChemLabel || report.factionNote) && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-brand-body">
          {report.storedChemLabel && (
            <span className="inline-flex items-center gap-1.5">
              <Zap className="h-3 w-3 text-brand-accent-text shrink-0" />
              <span>
                {report.storedChemLabel}{' '}
                <strong className="font-mono-num text-brand-ink">
                  ({report.storedChemDelta > 0 ? '+' : ''}
                  {report.storedChemDelta.toFixed(1)})
                </strong>
              </span>
            </span>
          )}
          {report.factionNote && (
            <span className="inline-flex items-center gap-1.5 text-[#22A06B]">
              <CheckCircle2 className="h-3 w-3 shrink-0" />
              <span>{report.factionNote}</span>
            </span>
          )}
        </div>
      )}

      {/* Per-Wrestler Fatigue & Stamina Load */}
      {report.wrestlers.length > 0 && (
        <div className="space-y-2">
          <div className="flex items-center justify-between text-[11px]">
            <span className="inline-flex items-center gap-1.5 text-brand-dim uppercase tracking-wider font-medium">
              <Activity className="h-3 w-3" />
              Stamina &amp; Fatigue Load
            </span>
            {report.fatigueWarningCount > 0 ? (
              <span className="text-[#E5B84B] font-medium">
                {report.fatigueWarningCount} warning{report.fatigueWarningCount > 1 ? 's' : ''}
              </span>
            ) : (
              <span className="text-[#22A06B] font-medium">All green</span>
            )}
          </div>

          <div className="divide-y divide-brand-line-subtle rounded-md border border-brand-line-subtle bg-brand-canvas">
            {report.wrestlers.map((w) => (
              <div key={w.wrestlerId} className="px-3 py-2 space-y-1">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className={`h-2 w-2 rounded-full shrink-0 ${STATUS_STYLES[w.status]}`}
                      aria-hidden="true"
                    />
                    <span className="font-medium text-brand-ink truncate">{w.name}</span>
                    <span className="text-[10px] text-brand-dim shrink-0">
                      {w.style} · STM {w.stamina}
                    </span>
                  </div>
                  <div className="font-mono-num text-[11px] shrink-0">
                    <span className="text-brand-body">{w.condition}%</span>
                    {w.status !== 'injured' && (
                      <>
                        <span className="text-brand-dim mx-1">→</span>
                        <span
                          className={
                            w.projectedAfter < 65
                              ? 'text-[#E06C78] font-semibold'
                              : w.projectedAfter < 78
                                ? 'text-[#E5B84B]'
                                : 'text-[#22A06B]'
                          }
                        >
                          {w.projectedAfter}%
                        </span>
                        <span className="text-brand-dim ml-1">(-{w.projectedDrain})</span>
                      </>
                    )}
                  </div>
                </div>
                <div className="h-1 w-full rounded-full bg-brand-track overflow-hidden relative">
                  <div
                    className="h-full bg-brand-dim/40 absolute left-0 top-0"
                    style={{ width: `${w.condition}%` }}
                  />
                  <div
                    className={`h-full absolute left-0 top-0 ${STATUS_STYLES[w.status]}`}
                    style={{ width: `${w.projectedAfter}%` }}
                  />
                </div>
                {w.warnings.length > 0 && (
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-[#E5B84B]">
                    <AlertTriangle className="h-3 w-3 shrink-0" />
                    <span>{w.warnings.join(' · ')}</span>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Actionable Agent Tip */}
      <div className="text-[11px] text-brand-muted italic">{report.summaryTip}</div>
    </div>
  );
}

interface ShowPacingArcProps {
  pacing: CardPacingReport;
  selectedSegId: string;
  onSelectSegment: (id: string) => void;
}

export function ShowPacingArc({ pacing, selectedSegId, onSelectSegment }: ShowPacingArcProps) {
  if (pacing.slots.length === 0) return null;

  return (
    <div
      data-testid="show-pacing-arc"
      className="px-4 py-3 border-b border-brand-line-subtle bg-brand-sidebar/60 space-y-2"
    >
      <div className="flex items-center justify-between gap-2 text-[11px]">
        <span className="font-semibold uppercase tracking-wider text-brand-muted">
          Show Pacing Arc
        </span>
        <span
          className={`font-mono-num font-semibold ${
            pacing.pacingScore >= 80
              ? 'text-[#22A06B]'
              : pacing.pacingScore >= 60
                ? 'text-brand-accent-text'
                : 'text-[#E5B84B]'
          }`}
        >
          {pacing.pacingScore}/100
        </span>
      </div>
      <div className="flex items-end gap-1.5 h-12" role="group" aria-label="Show pacing heat curve">
        {pacing.slots.map((slot) => {
          const active = slot.segmentId === selectedSegId;
          const barColor = slot.isStale
            ? '#E06C78'
            : slot.isMainEvent
              ? 'var(--brand-accent)'
              : slot.type === 'promo'
                ? '#38BDF8'
                : slot.isFatigued
                  ? '#E5B84B'
                  : '#22A06B';
          return (
            <button
              key={slot.segmentId}
              type="button"
              onClick={() => onSelectSegment(slot.segmentId)}
              title={`${slot.label}: Heat ${slot.intensity}, Est. ${slot.stars.toFixed(2)}★ (${slot.minutes}m)`}
              className={`flex-1 flex flex-col items-center justify-end h-full gap-1 cursor-pointer group ${
                active ? 'opacity-100' : 'opacity-75 hover:opacity-100'
              }`}
            >
              <div
                className={`w-full rounded-t transition-all ${
                  active ? 'ring-1 ring-white/80' : ''
                }`}
                style={{
                  height: `${Math.max(20, Math.round(slot.intensity * 0.85))}%`,
                  backgroundColor: barColor,
                }}
              />
              <span className="text-[9px] font-mono-num text-brand-dim group-hover:text-brand-ink leading-none">
                {slot.label}
              </span>
            </button>
          );
        })}
      </div>
      <p className="text-[11px] text-brand-muted leading-snug">{pacing.pacingNote}</p>
    </div>
  );
}
