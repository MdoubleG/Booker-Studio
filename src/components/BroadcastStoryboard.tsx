import { getBrandTheme } from '../game/brandThemes';
import { PROMO_TYPE_META } from '../game/catalog';
import { resolveMatchMeta } from '../game/rating';
import { BookedSegment, CommentaryBeat, GameState, Wrestler } from '../game/types';
import { PromotionEmblem } from './BrandMark';
import { WrestlerAvatar } from './WrestlerAvatar';

interface BroadcastStoryboardProps {
  state: GameState;
  segment: BookedSegment;
  participants: Wrestler[];
  activeBeat: CommentaryBeat | null;
  liveHeat: number;
  currentMinute: number;
  plannedTotal: number;
  audiblePaused: boolean;
  segFinished: boolean;
  isTitleMatch: boolean;
  titleName?: string;
}

export function BroadcastStoryboard({
  state,
  segment,
  participants,
  activeBeat,
  liveHeat,
  currentMinute,
  plannedTotal,
  audiblePaused,
  segFinished,
  isTitleMatch,
  titleName,
}: BroadcastStoryboardProps) {
  const brandTheme = getBrandTheme(state.promotionId);
  const brandAccent = brandTheme.colors.accent;

  const callout = (() => {
    if (segFinished) {
      return isTitleMatch
        ? { label: 'CHAMPIONSHIP DECISION', cls: 'bg-brand-accent text-brand-accent-ink' }
        : { label: 'BELL SOUNDED — FINAL', cls: 'bg-brand-accent text-brand-accent-ink' };
    }
    if (audiblePaused) {
      return { label: 'PRODUCER AUDIBLE WINDOW', cls: 'bg-[#C84654] text-white' };
    }
    if (!activeBeat) return null;
    if (activeBeat.tag === 'nearfall') {
      return { label: 'NEAR FALL!', cls: 'bg-[#C84654] text-white' };
    }
    if (activeBeat.tag === 'finish') {
      return segment.finish === 'interference'
        ? { label: 'INTERFERENCE!', cls: 'bg-[#C84654] text-white' }
        : { label: 'FINISHER LANDED!', cls: 'bg-brand-accent text-brand-accent-ink' };
    }
    if (activeBeat.tag === 'call') {
      return { label: 'LIVE CUE EXECUTED', cls: 'bg-brand-raised text-brand-accent-text border border-brand-accent' };
    }
    if (segment.type === 'promo' && segment.promoType === 'contract_signing') {
      return { label: 'CONTRACT SIGNING', cls: 'bg-brand-raised text-brand-accent-text border border-brand-accent/60' };
    }
    return null;
  })();

  const subLabel =
    segment.type === 'promo'
      ? PROMO_TYPE_META[segment.promoType ?? 'in_ring_confrontation'].label
      : resolveMatchMeta(segment, state.customMatchTypes).label;

  const barCount = 24;
  const bars = Array.from({ length: barCount }, (_, i) => {
    const wave = Math.sin(currentMinute * 1.3 + i * 0.65) * 0.5 + 0.5;
    return Math.max(16, Math.min(100, Math.round(liveHeat * (0.42 + wave * 0.68))));
  });

  return (
    <div
      className="relative w-full min-h-[290px] sm:min-h-[330px] rounded-lg overflow-hidden border border-brand-line bg-brand-canvas flex flex-col justify-between p-5"
      style={{
        backgroundImage: `radial-gradient(circle at 50% 0%, ${brandTheme.colors.heroGlow} 0%, rgba(0,0,0,0) 64%)`,
      }}
    >
      {/* Top Broadcast Ticker Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 text-[11px] font-mono-num uppercase tracking-wider text-brand-body">
          <PromotionEmblem promotionId={state.promotionId} className="h-4 w-auto shrink-0" />
          <span className="text-brand-ink font-semibold">{brandTheme.broadcastBug}</span>
          <span className="text-brand-dim">·</span>
          <span>{subLabel}</span>
          {titleName && (
            <>
              <span className="text-brand-dim">·</span>
              <span className="text-brand-accent-text">{titleName}</span>
            </>
          )}
        </div>
        {callout && (
          <div
            className={`px-3 py-1 rounded text-xs font-display font-bold tracking-wider uppercase ${callout.cls}`}
          >
            {callout.label}
          </div>
        )}
      </div>

      {/* Center Participant Stage Cards */}
      <div className="my-4 flex flex-wrap items-center justify-center gap-6 sm:gap-10">
        {participants.slice(0, 4).map((w, idx) => (
          <div key={w.id} className="flex items-center gap-4">
            {idx === Math.ceil(participants.slice(0, 4).length / 2) &&
              segment.type === 'match' &&
              participants.length >= 2 && (
                <span className="font-display text-3xl font-bold text-brand-accent-text select-none mr-2">
                  VS
                </span>
              )}
            <div className="flex flex-col items-center text-center gap-2">
              <WrestlerAvatar
                wrestler={w}
                size="xl"
                className={
                  segFinished && segment.winnerIds.includes(w.id)
                    ? 'ring-2 ring-brand-accent ring-offset-2 ring-offset-brand-canvas'
                    : ''
                }
              />
              <div>
                <div className="font-display text-xl font-bold tracking-wide text-brand-ink leading-none">
                  {w.name}
                </div>
                <div
                  className={`mt-1 text-[11px] font-medium ${
                    w.alignment === 'face' ? 'text-[#22A06B]' : 'text-[#E06C78]'
                  }`}
                >
                  {segFinished && segment.winnerIds.includes(w.id)
                    ? 'WINNER'
                    : w.alignment === 'face'
                    ? 'Babyface'
                    : 'Heel'}{' '}
                  · {w.style}
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Lower-Third Headline & Crowd Heat Waveform */}
      <div className="space-y-3 border-t border-brand-line pt-3">
        <div className="rounded-md bg-brand-surface border border-brand-line overflow-hidden">
          <div className="h-0.5 w-full brand-top-stripe" aria-hidden="true" />
          <div className="px-4 py-2.5 flex items-center justify-between gap-4">
            <div className="min-w-0">
              <div className="text-[10px] font-mono-num uppercase tracking-wider text-brand-muted">
                {activeBeat ? `Minute ${activeBeat.minute}' · Live Commentary` : 'Broadcast Underway'}
              </div>
              <p className="mt-0.5 text-sm text-brand-ink font-medium leading-snug">
                {activeBeat?.text ?? `${segment.title} — bell sounded inside ${state.promotion.shortName} Arena.`}
              </p>
            </div>
            <div className="text-right shrink-0 font-mono-num">
              <div className="text-xl font-bold text-brand-accent-text">{liveHeat}</div>
              <div className="text-[10px] uppercase text-brand-dim">Crowd</div>
            </div>
          </div>
        </div>

        {/* Crowd Heat Waveform */}
        <div className="flex items-end gap-1 h-7" aria-label={`Live crowd heat meter at ${liveHeat}`}>
          {bars.map((h, i) => (
            <div
              key={i}
              className="flex-1 rounded-sm transition-all duration-300"
              style={{
                height: `${h}%`,
                backgroundColor:
                  h >= 80 ? brandTheme.colors.sparkColor : h >= 58 ? brandAccent : 'var(--brand-track)',
                opacity: 0.45 + (i / barCount) * 0.55,
              }}
            />
          ))}
        </div>
        <div className="flex justify-between text-[10px] font-mono-num text-brand-dim">
          <span>CLOCK {currentMinute}&apos; / {plannedTotal}&apos;</span>
          <span>HEAT WAVEFORM</span>
        </div>
      </div>
    </div>
  );
}
