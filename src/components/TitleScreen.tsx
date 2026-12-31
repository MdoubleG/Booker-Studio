import { useEffect, useState } from 'react';
import { ArrowRight, Play, RotateCcw } from 'lucide-react';
import { applyBrandToDocument, getBrandTheme } from '../game/brandThemes';
import { PROMOTIONS } from '../game/seed';
import { formatFans, formatMoney } from '../game/format';
import { PromotionId } from '../game/types';
import { BrandMark, PromotionEmblem } from './BrandMark';
import { MediaImage } from './MediaImage';

interface TitleScreenProps {
  hasSave: boolean;
  savedPromotionName?: string;
  savedPromotionId?: PromotionId;
  savedWeek?: number;
  onStartNew: (promotionId: PromotionId) => void;
  onContinue: () => void;
  onOpenCenaTest?: () => void;
}

const PROMO_ORDER: PromotionId[] = ['wwe_raw', 'wwe_sd', 'aew'];

export function TitleScreen({
  hasSave,
  savedPromotionName,
  savedPromotionId,
  savedWeek,
  onStartNew,
  onContinue,
  onOpenCenaTest,
}: TitleScreenProps) {
  const [selected, setSelected] = useState<PromotionId>(savedPromotionId ?? 'wwe_raw');

  useEffect(() => {
    applyBrandToDocument(selected);
  }, [selected]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag === 'BUTTON' || tag === 'INPUT' || tag === 'SELECT') return;
        e.preventDefault();
        if (hasSave) onContinue();
        else onStartNew(selected);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [hasSave, onContinue, onStartNew, selected]);

  const activePromo = PROMOTIONS[selected];
  const activeTheme = getBrandTheme(selected);

  return (
    <div
      data-brand={selected}
      className="relative min-h-screen w-full overflow-hidden bg-brand-canvas flex flex-col justify-between transition-colors duration-300"
    >
      {/* Top Promotion Broadcast Signature Bar */}
      <div className="relative z-20 h-1.5 w-full brand-top-stripe" aria-hidden="true" />

      {/* Arena Key-Art Backdrop + Dynamic Brand Spotlight Tint */}
      <div className="absolute inset-0 pointer-events-none">
        <MediaImage
          src="/src/assets/images/title_arena_bg_1798587999628.jpg"
          alt="Illuminated championship wrestling arena at dusk"
          className="h-full w-full object-cover object-center opacity-80"
        />
        <div
          className="absolute inset-0 transition-opacity duration-300"
          style={{
            background: `linear-gradient(100deg, var(--brand-canvas) 14%, rgba(0,0,0,0.78) 54%, ${activeTheme.colors.heroGlow} 100%)`,
          }}
        />
        <div
          className="absolute inset-0"
          style={{
            background: 'linear-gradient(0deg, var(--brand-canvas) 0%, transparent 45%, var(--brand-canvas) 100%)',
            opacity: 0.72,
          }}
        />
      </div>

      {/* Main Content anchored in calm left negative space */}
      <main className="relative z-10 flex-1 flex items-center px-6 sm:px-12 lg:px-16 py-10">
        <div className="w-full max-w-[640px]">
          <BrandMark size="lg" promotionId={selected} />

          <p className="mt-5 text-[15px] leading-relaxed text-brand-body max-w-[54ch]">
            Take the headset in the front office. Manage rosters, contracts, long-term rivalries,
            championship lineage, weekly television ratings, and live tactical calls from ringside.
          </p>

          {/* Promotion Selection */}
          <div className="mt-7">
            <div className="flex items-center justify-between gap-2 mb-3">
              <span className="text-xs font-medium tracking-[0.14em] uppercase text-brand-muted">
                Choose Your Brand Interface
              </span>
              <span className="text-[11px] font-mono-num text-brand-accent-text">
                {activeTheme.shortBrand} Theme Active
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3" role="radiogroup" aria-label="Choose promotion">
              {PROMO_ORDER.map((id) => {
                const p = PROMOTIONS[id];
                const t = getBrandTheme(id);
                const isSelected = selected === id;
                return (
                  <button
                    key={id}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    onClick={() => setSelected(id)}
                    className={`text-left px-3.5 py-3.5 rounded-md border transition-all whitespace-nowrap sm:whitespace-normal cursor-pointer ${
                      isSelected
                        ? 'bg-brand-raised border-brand-accent text-brand-ink shadow-md'
                        : 'bg-brand-surface/85 border-brand-line text-brand-muted hover:border-brand-accent-muted hover:text-brand-ink'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <PromotionEmblem promotionId={id} className="h-5 w-auto" />
                      <span
                        className="h-2.5 w-2.5 rounded-full shrink-0 border border-white/20"
                        style={{ backgroundColor: t.colors.accent }}
                        aria-hidden="true"
                      />
                    </div>
                    <div className="mt-2.5 font-display text-xl font-bold tracking-wide leading-tight text-brand-ink">
                      {p.shortName}
                    </div>
                    <div className="mt-0.5 text-xs text-brand-muted truncate">{p.difficulty}</div>
                    <div className="mt-2 font-mono-num text-xs font-medium text-brand-accent-text">
                      {formatMoney(p.startingBalance, true)}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Selected Promotion Brief */}
            <div className="mt-4 pt-4 border-t border-brand-line">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-wide text-brand-ink">
                  {activePromo.name}
                </h2>
                <span className="text-xs text-brand-accent-text font-medium">
                  {activePromo.homeCity} · {activePromo.styleIdentity}
                </span>
              </div>
              <p className="mt-1.5 text-sm text-brand-body leading-relaxed">{activePromo.tagline}</p>

              <div className="mt-4 grid grid-cols-3 gap-4 text-xs">
                <div>
                  <div className="text-brand-dim">Fan Base</div>
                  <div className="mt-0.5 font-mono-num text-sm font-medium text-brand-ink">
                    {formatFans(activePromo.startingFanBase)}
                  </div>
                </div>
                <div>
                  <div className="text-brand-dim">TV Rating</div>
                  <div className="mt-0.5 font-mono-num text-sm font-medium text-brand-ink">
                    {activePromo.startingTvRating.toFixed(2)}
                  </div>
                </div>
                <div>
                  <div className="text-brand-dim">Flagship Show</div>
                  <div className="mt-0.5 text-sm font-medium text-brand-ink truncate">
                    {activePromo.tvShowName}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Primary Actions */}
          <div className="mt-8 flex flex-wrap items-center gap-3">
            {hasSave && (
              <button
                type="button"
                data-start="true"
                onClick={onContinue}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-md bg-brand-accent text-brand-accent-ink text-sm font-semibold hover:bg-brand-accent-hover transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Play className="h-4 w-4 fill-current" />
                Continue {savedPromotionName ? `(${savedPromotionName} · Wk ${savedWeek})` : 'Career'}
              </button>
            )}
            <button
              type="button"
              data-start={hasSave ? undefined : 'true'}
              onClick={() => onStartNew(selected)}
              className={`inline-flex items-center gap-2 px-6 py-3 rounded-md text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                hasSave
                  ? 'bg-brand-raised border border-brand-line text-brand-ink hover:border-brand-accent'
                  : 'bg-brand-accent text-brand-accent-ink hover:bg-brand-accent-hover'
              }`}
            >
              {hasSave ? <RotateCcw className="h-4 w-4" /> : null}
              {hasSave ? `New Career (${activePromo.shortName})` : `Enter ${activePromo.shortName} Front Office`}
              {!hasSave && <ArrowRight className="h-4 w-4" />}
            </button>
            {onOpenCenaTest && (
              <button
                type="button"
                data-testid="open-cena-rig-test"
                onClick={onOpenCenaTest}
                className="inline-flex items-center gap-2 px-4 py-3 rounded-md bg-brand-surface/90 border border-brand-line text-xs font-medium text-brand-body hover:text-brand-ink hover:border-brand-accent transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                3D Rig Test: John Cena (Temp)
              </button>
            )}
          </div>
        </div>
      </main>

      {/* Clean Single-Line Footer Hint */}
      <footer className="relative z-10 px-6 sm:px-12 lg:px-16 pb-6 text-xs text-brand-dim tracking-wide">
        Enter to start · Auto-saves locally after every decision · {activeTheme.arenaTagline}
      </footer>
    </div>
  );
}
