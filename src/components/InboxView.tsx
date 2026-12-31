import { getBrandTheme } from '../game/brandThemes';
import { GameState } from '../game/types';
import { MediaImage } from './MediaImage';

interface InboxViewProps {
  state: GameState;
  onDecide: (messageId: string, optionId: string) => void;
  onMarkRead: (messageId: string) => void;
}

export function InboxView({ state, onDecide, onMarkRead }: InboxViewProps) {
  const brandTheme = getBrandTheme(state.promotionId);

  return (
    <div className="space-y-6">
      <section className="relative overflow-hidden rounded-lg border border-brand-line bg-brand-surface">
        <div className="h-1 w-full brand-top-stripe" />
        <div className="grid grid-cols-1 md:grid-cols-12 items-stretch">
          <div className="md:col-span-7 p-6 flex flex-col justify-center">
            <div className="text-xs text-brand-accent-text font-semibold uppercase tracking-wider">
              {brandTheme.shortBrand} · Backstage Office
            </div>
            <h1 className="mt-1 font-display text-4xl font-bold tracking-wide text-brand-ink">
              Front Office Inbox
            </h1>
            <p className="mt-2 text-sm text-brand-body">
              Network mandates, locker-room concerns, medical clearance reports, and contract notices.
            </p>
          </div>
          <div className="md:col-span-5 relative min-h-[140px]">
            <MediaImage
              src="/src/assets/images/locker_room_doc_1798588000085.jpg"
              alt="Backstage wrestling arena corridor leading to entrance light"
              className="absolute inset-0 h-full w-full object-cover object-center"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-brand-surface via-brand-surface/40 to-transparent" />
            <div
              className="absolute inset-0 pointer-events-none"
              style={{
                background: `radial-gradient(circle at 80% 30%, ${brandTheme.colors.heroGlow}, transparent 68%)`,
              }}
            />
          </div>
        </div>
      </section>

      <div className="space-y-3">
        {state.inbox.length === 0 ? (
          <div className="rounded-lg border border-brand-line bg-brand-surface p-10 text-center text-sm text-brand-muted">
            Your inbox is clear.
          </div>
        ) : (
          state.inbox.map((msg) => (
            <article
              key={msg.id}
              onClick={() => !msg.read && onMarkRead(msg.id)}
              className={`rounded-lg border bg-brand-surface p-5 transition-colors ${
                !msg.resolved ? 'border-brand-accent/65' : 'border-brand-line'
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="text-xs text-brand-muted">
                    {msg.sender} · {msg.role} · Week {msg.week}
                  </div>
                  <h2 className="mt-1 text-base font-semibold text-brand-ink">{msg.subject}</h2>
                </div>
                <span className="text-xs text-brand-muted capitalize">
                  {msg.category}
                  {!msg.resolved ? ' · Decision Required' : ''}
                </span>
              </div>
              <p className="mt-2.5 text-sm leading-relaxed text-brand-body max-w-[75ch]">{msg.body}</p>

              {!msg.resolved && msg.decisionOptions && (
                <div className="mt-4 flex flex-wrap gap-2.5">
                  {msg.decisionOptions.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDecide(msg.id, opt.id);
                      }}
                      className="px-4 py-2 rounded-md bg-brand-raised border border-brand-line text-left hover:border-brand-accent transition-colors cursor-pointer"
                    >
                      <div className="text-xs font-semibold text-brand-ink">{opt.label}</div>
                      <div className="text-[11px] text-brand-muted">{opt.effectHint}</div>
                    </button>
                  ))}
                </div>
              )}

              {msg.resolutionNote && (
                <div className="mt-3 pt-3 border-t border-brand-line-subtle text-xs text-[#22A06B]">
                  Resolved: {msg.resolutionNote}
                </div>
              )}
            </article>
          ))
        )}
      </div>
    </div>
  );
}
