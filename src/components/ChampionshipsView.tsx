import { useState } from 'react';
import { Briefcase, Plus } from 'lucide-react';
import { getBrandTheme } from '../game/brandThemes';
import { CreateChampionshipInput } from '../game/engine';
import { GameState } from '../game/types';
import { CreateChampionshipModal } from './CreationModals';
import { MediaImage } from './MediaImage';
import { WrestlerAvatar } from './WrestlerAvatar';

interface ChampionshipsViewProps {
  state: GameState;
  onSelectWrestler: (id: string) => void;
  onCreateTitle: (input: CreateChampionshipInput) => { ok: boolean; message: string };
  onScheduleCashIn?: (caseId: string) => void;
}

export function ChampionshipsView({
  state,
  onSelectWrestler,
  onCreateTitle,
  onScheduleCashIn,
}: ChampionshipsViewProps) {
  const [createOpen, setCreateOpen] = useState(false);
  const briefcases = state.briefcases ?? [];
  const brandTheme = getBrandTheme(state.promotionId);

  return (
    <div className="space-y-6">
      {/* Showcase Banner */}
      <section className="relative overflow-hidden rounded-lg border border-brand-line bg-brand-surface">
        <div className="h-1 w-full brand-top-stripe" aria-hidden="true" />
        <div className="grid grid-cols-1 md:grid-cols-12 items-stretch">
          <div className="md:col-span-7 p-6 flex flex-col justify-center">
            <div className="text-xs text-brand-accent-text font-medium">Title Committee</div>
            <h1 className="mt-1 font-display text-4xl font-bold tracking-wide text-brand-ink">
              Championships &amp; Lineage
            </h1>
            <p className="mt-2 text-sm text-brand-body max-w-[56ch]">
              High-prestige title defenses elevate main events and draw arena sellouts. Avoid cheap
              DQ finishes to protect championship credibility.
            </p>
            <div className="mt-4">
              <button
                type="button"
                onClick={() => setCreateOpen(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-brand-accent text-brand-accent-ink text-xs font-semibold hover:bg-brand-accent-hover transition-colors cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                Create Title
              </button>
            </div>
          </div>
          <div className="md:col-span-5 relative min-h-[160px]">
            <MediaImage
              src="/src/assets/images/championship_belt_1798588000118.jpg"
              alt="Antique gold championship belt on dark slate"
              className="absolute inset-0 h-full w-full object-cover object-center"
            />
            <div
              className="absolute inset-0"
              style={{
                background: `linear-gradient(90deg, var(--brand-surface) 0%, ${brandTheme.colors.heroGlow} 50%, transparent 100%)`,
              }}
            />
          </div>
        </div>
      </section>

      {/* Briefcases & Title Contracts */}
      {briefcases.length > 0 && (
        <section className="rounded-lg border border-brand-line bg-brand-surface p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-brand-line-subtle">
            <div className="flex items-center gap-2">
              <Briefcase className="h-4 w-4 text-brand-accent-text" />
              <h2 className="font-display text-2xl font-bold tracking-wide text-brand-ink">
                Money in the Bank &amp; Title Contracts
              </h2>
            </div>
            <span className="text-xs text-brand-muted">
              Win vacant briefcases in Non-Title Ladder Matches · Cash in live after title bouts
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {briefcases.map((box) => {
              const holder = box.holderId ? state.roster.find((w) => w.id === box.holderId) : null;
              const targetChamp = state.championships.find((c) =>
                box.division === 'women' ? c.division === 'women' : c.division === 'world'
              );
              const isExpired = state.week > box.expiresWeek;
              const canSchedule = Boolean(
                holder &&
                  !holder.injury &&
                  !isExpired &&
                  targetChamp &&
                  !targetChamp.holderIds.includes(holder.id) &&
                  onScheduleCashIn
              );
              return (
                <div
                  key={box.id}
                  className="rounded-md border border-brand-line-subtle bg-brand-canvas p-4 flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    {holder ? (
                      <WrestlerAvatar wrestler={holder} size="sm" />
                    ) : (
                      <div className="h-9 w-9 rounded-full bg-brand-raised border border-brand-line flex items-center justify-center shrink-0">
                        <Briefcase className="h-4 w-4 text-brand-dim" />
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-brand-accent-text truncate">
                        {box.label}
                      </div>
                      {holder ? (
                        <div className="text-xs text-brand-ink mt-0.5 truncate">
                          Holder:{' '}
                          <button
                            type="button"
                            onClick={() => onSelectWrestler(holder.id)}
                            className="font-semibold hover:text-brand-accent-text cursor-pointer"
                          >
                            {holder.name}
                          </button>{' '}
                          <span className="text-brand-dim font-mono-num">
                            · Exp Wk {box.expiresWeek}
                          </span>
                        </div>
                      ) : (
                        <div className="text-xs text-brand-muted mt-0.5">
                          VACANT — Book a Non-Title Ladder Match to award
                        </div>
                      )}
                    </div>
                  </div>
                  {canSchedule && (
                    <button
                      type="button"
                      onClick={() => onScheduleCashIn?.(box.id)}
                      className="px-3 py-1.5 rounded bg-brand-raised border border-brand-accent/70 text-xs font-semibold text-brand-accent-text hover:bg-brand-accent hover:text-brand-accent-ink transition-colors cursor-pointer shrink-0"
                    >
                      Schedule Cash-In Main Event
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Championship Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {state.championships.map((champ) => {
          const holders = champ.holderIds
            .map((id) => state.roster.find((w) => w.id === id))
            .filter(Boolean);
          const reignWeeks = state.week - champ.wonWeek;
          const divisionLabel =
            champ.division === 'world'
              ? 'World Division'
              : champ.division === 'secondary'
              ? 'Secondary Division'
              : champ.division === 'tag'
              ? 'Tag Team Division'
              : 'Women’s Division';

          const contenders = state.roster
            .filter((w) => {
              if (champ.division === 'women') return w.gender === 'female';
              if (champ.division === 'tag') return true;
              return w.gender !== 'female';
            })
            .filter((w) => !champ.holderIds.includes(w.id))
            .sort((a, b) => (b.popularity + b.momentum * 0.6) - (a.popularity + a.momentum * 0.6))
            .slice(0, 5);

          return (
            <article
              key={champ.id}
              className="rounded-lg border border-brand-line bg-brand-surface p-5 flex flex-col gap-4 overflow-hidden relative"
            >
              {champ.beltImageUrl && (
                <div className="relative h-28 rounded-md overflow-hidden border border-brand-line-subtle">
                  <MediaImage
                    src={champ.beltImageUrl}
                    alt={champ.name}
                    className="absolute inset-0 h-full w-full object-cover object-center brightness-90"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-brand-surface via-brand-surface/40 to-transparent" />
                  <div className="absolute bottom-2 left-3 right-3 flex items-end justify-between">
                    <div>
                      <div className="text-[10px] font-bold uppercase tracking-wider text-brand-accent-text">
                        {divisionLabel}
                      </div>
                      <h2 className="font-display text-xl font-bold tracking-wide text-brand-ink drop-shadow">
                        {champ.name}
                      </h2>
                    </div>
                  </div>
                </div>
              )}

              {!champ.beltImageUrl && (
                <div>
                  <div className={`text-xs font-medium ${champ.division === 'women' ? 'text-brand-accent-text' : 'text-brand-muted'}`}>
                    {divisionLabel}
                  </div>
                  <h2 className="mt-1 font-display text-2xl font-bold tracking-wide text-brand-ink">
                    {champ.name}
                  </h2>
                </div>
              )}

              <div className="py-3 border-y border-brand-line-subtle">
                <div className="text-[11px] text-brand-muted">Current Holder</div>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  {holders.length === 0 ? (
                    <span className="text-sm font-medium text-brand-muted">Vacant</span>
                  ) : (
                    holders.map((w, idx) =>
                      w ? (
                        <div key={w.id} className="inline-flex items-center gap-2">
                          {idx > 0 && <span className="text-brand-dim text-sm font-medium">&amp;</span>}
                          <button
                            type="button"
                            onClick={() => onSelectWrestler(w.id)}
                            className="inline-flex items-center gap-2 text-base font-semibold text-brand-accent-text hover:underline cursor-pointer"
                          >
                            <WrestlerAvatar wrestler={w} size="xs" />
                            <span>{w.name}</span>
                          </button>
                        </div>
                      ) : null
                    )
                  )}
                </div>
                <div className="mt-2 flex items-center gap-4 text-xs font-mono-num text-brand-body">
                  <span>{reignWeeks}w reign</span>
                  <span>·</span>
                  <span>{champ.defenses} defenses</span>
                </div>
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1.5">
                  <span className="text-brand-muted">Title Prestige</span>
                  <span className="font-mono-num text-brand-ink">{champ.prestige}/100</span>
                </div>
                <div className="h-1.5 rounded-full bg-brand-track overflow-hidden">
                  <div
                    className="h-full rounded-full bg-brand-accent"
                    style={{ width: `${champ.prestige}%` }}
                  />
                </div>
              </div>

              {/* Dynamic Top 5 Contender Rankings */}
              <div>
                <div className="text-[11px] uppercase tracking-wider text-brand-accent-text font-semibold mb-2">
                  Official Contender Rankings (Top 5)
                </div>
                <div className="space-y-1.5 text-xs">
                  {contenders.map((w, rankIdx) => (
                    <div
                      key={w.id}
                      className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded bg-brand-canvas border border-brand-line-subtle"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="font-mono-num text-xs font-bold text-brand-accent-text w-4 shrink-0">
                          #{rankIdx + 1}
                        </span>
                        <button
                          type="button"
                          onClick={() => onSelectWrestler(w.id)}
                          className="font-medium text-brand-ink hover:text-brand-accent-text truncate cursor-pointer"
                        >
                          {w.name}
                        </button>
                      </div>
                      <div className="flex items-center gap-2 text-[11px] font-mono-num text-brand-dim shrink-0">
                        <span>Pop {w.popularity}</span>
                        <span>·</span>
                        <span>Mom {w.momentum}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <div className="text-[11px] uppercase tracking-wider text-brand-dim mb-2">
                  Recent Lineage
                </div>
                <div className="space-y-1.5 text-xs">
                  {[...champ.history].reverse().slice(0, 3).map((h, i) => (
                    <div key={i} className="flex items-center justify-between gap-2 text-brand-body">
                      <span className="truncate text-brand-ink">{h.holderNames}</span>
                      <span className="font-mono-num text-brand-dim shrink-0">
                        {h.defenses} def.
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </article>
          );
        })}
      </div>

      <CreateChampionshipModal
        open={createOpen}
        state={state}
        onClose={() => setCreateOpen(false)}
        onSubmit={onCreateTitle}
      />
    </div>
  );
}
