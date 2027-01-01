import { getRoadToPleSummary } from '../game/engine';
import { formatWeekDate } from '../game/format';
import { GameState } from '../game/types';

interface CalendarViewProps {
  state: GameState;
}

export function CalendarView({ state }: CalendarViewProps) {
  const road = getRoadToPleSummary(state);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-wide text-brand-ink">
            Season Calendar
          </h1>
          <p className="mt-0.5 text-xs text-brand-muted">
            Weekly television schedule and monthly Premium Live Events.
          </p>
        </div>
        {road.nextPle && (
          <div className="rounded-md border border-brand-line bg-brand-surface px-4 py-2.5 text-xs">
            <div className="text-brand-accent-text font-semibold">
              Next PLE: {road.nextPle.name} ({road.weeksUntil === 0 ? 'Tonight' : `in ${road.weeksUntil}w`})
            </div>
            <div className="mt-0.5 text-brand-muted font-mono-num">
              Readiness {road.readinessScore}% · Est. +{road.projectedGateBonusPct}% gate &amp; buyrate stakes
              {road.productionBoostActive ? ' · Pyro Upgrade Locked' : ''}
            </div>
          </div>
        )}
      </div>

      <div className="rounded-lg border border-brand-line bg-brand-surface overflow-x-auto">
        <table className="w-full text-left border-collapse min-w-[640px]">
          <thead>
            <tr className="border-b border-brand-line text-[11px] font-medium text-brand-muted uppercase tracking-wider">
              <th className="py-2.5 px-4">Week</th>
              <th className="py-2.5 px-3">Date</th>
              <th className="py-2.5 px-3">Event</th>
              <th className="py-2.5 px-3">Venue &amp; City</th>
              <th className="py-2.5 px-3 text-right">Capacity</th>
              <th className="py-2.5 px-4 text-right">Result</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-brand-line-subtle text-[13px]">
            {state.calendar.map((entry) => {
              const isCurrent = entry.week === state.week;
              const isNextPle = road.nextPle?.week === entry.week;
              return (
                <tr
                  key={entry.week}
                  className={isCurrent ? 'bg-brand-elevated/80' : entry.tier === 'ppv' ? 'bg-brand-raised/45' : ''}
                >
                  <td className="py-2.5 px-4 font-mono-num text-xs text-brand-body">
                    Wk {entry.week}
                    {isCurrent && <span className="ml-2 text-brand-accent-text font-sans font-medium">Next</span>}
                  </td>
                  <td className="py-2.5 px-3 font-mono-num text-xs text-brand-muted">
                    {formatWeekDate(entry.week, state.year)}
                  </td>
                  <td className="py-2.5 px-3">
                    <span className={entry.tier === 'ppv' ? 'font-semibold text-brand-accent-text' : 'text-brand-body'}>
                      {entry.name}
                    </span>
                    <span className="ml-2 text-[11px] text-brand-dim">
                      {entry.tier === 'ppv' ? 'PLE' : 'TV'} · {entry.targetMinutes}m
                    </span>
                    {isNextPle && (
                      <span className="ml-2 text-[11px] font-mono-num text-[#22A06B]">
                        +{road.projectedGateBonusPct}% stakes
                      </span>
                    )}
                  </td>
                  <td className="py-2.5 px-3 text-xs text-brand-muted">
                    {entry.venue}, {entry.city}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono-num text-xs text-brand-muted">
                    {entry.capacity.toLocaleString()}
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono-num text-xs">
                    {entry.completed ? (
                      <span className="text-brand-accent-text">
                        {entry.overallRating?.toFixed(2)}★ · {entry.tvRating?.toFixed(2)} TV
                      </span>
                    ) : (
                      <span className="text-brand-dim">Scheduled</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
