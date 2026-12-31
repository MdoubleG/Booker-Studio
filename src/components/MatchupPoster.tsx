import { AlertTriangle, Award, Flame, Mic } from 'lucide-react';
import { getBrandTheme } from '../game/brandThemes';
import { PROMO_TYPE_META } from '../game/catalog';
import { getSegmentFactionBonus } from '../game/factions';
import { getPairHistory, getPairTensionSummary } from '../game/history';
import { resolveMatchMeta } from '../game/rating';
import { BookedSegment, GameState, Wrestler } from '../game/types';
import { WrestlerAvatar } from './WrestlerAvatar';

interface MatchupPosterProps {
  segment: BookedSegment;
  state: GameState;
  compact?: boolean;
  isStale?: boolean;
  isBlowoff?: boolean;
  projectedStars?: number;
  projectedHeat?: number;
}

export function MatchupPoster({
  segment,
  state,
  compact = false,
  isStale = false,
  isBlowoff = false,
  projectedStars,
  projectedHeat,
}: MatchupPosterProps) {
  const brandTheme = getBrandTheme(state.promotionId);
  const participants = segment.participantIds
    .map((id) => state.roster.find((w) => w.id === id))
    .filter((w): w is Wrestler => Boolean(w));

  const storyline = segment.storylineId
    ? state.storylines.find((s) => s.id === segment.storylineId) ?? null
    : null;
  const championship = segment.championshipId
    ? state.championships.find((c) => c.id === segment.championshipId) ?? null
    : null;

  const isPromo = segment.type === 'promo';
  const matchMeta = resolveMatchMeta(segment, state.customMatchTypes);
  const bannerLabel = isPromo
    ? PROMO_TYPE_META[segment.promoType ?? 'in_ring_confrontation'].label
    : matchMeta.label;

  const splitIdx =
    participants.length === 4 && segment.matchType === 'tag'
      ? 2
      : participants.length === 6 && segment.matchType === 'six_man_tag'
      ? 3
      : participants.length === 2
      ? 1
      : 0;

  const leftSide = splitIdx > 0 ? participants.slice(0, splitIdx) : [];
  const rightSide = splitIdx > 0 ? participants.slice(splitIdx) : [];

  const h2h =
    participants.length === 2
      ? getPairHistory(state.pairHistory, participants[0].id, participants[1].id)
      : null;
  const h2hSummary = h2h ? getPairTensionSummary(h2h.tension) : null;
  const h2hRecord = (() => {
    if (!h2h || h2h.matches === 0 || participants.length !== 2) return null;
    const p0 = participants[0];
    const wins0 = h2h.a === p0.id ? h2h.winsA : h2h.winsB;
    const wins1 = h2h.a === p0.id ? h2h.winsB : h2h.winsA;
    return `${p0.name.split(' ')[1] ?? p0.name} ${wins0}–${wins1} ${
      participants[1].name.split(' ')[1] ?? participants[1].name
    }`;
  })();

  const factionBonus = getSegmentFactionBonus(state.factions, segment.participantIds, isPromo);

  const leftGlow =
    leftSide[0]?.alignment === 'face'
      ? 'from-[#22A06B]/20'
      : 'from-[#C84654]/20';
  const rightGlow =
    rightSide[0]?.alignment === 'face'
      ? 'from-[#22A06B]/20'
      : 'from-[#C84654]/20';

  const avatarSize = compact ? 'md' : 'lg';

  return (
    <div className="relative overflow-hidden rounded-lg border border-brand-line bg-brand-canvas">
      {splitIdx > 0 ? (
        <>
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r ${leftGlow} to-transparent`}
          />
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute inset-y-0 right-0 w-1/2 bg-gradient-to-l ${rightGlow} to-transparent`}
          />
        </>
      ) : (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background: `linear-gradient(180deg, ${brandTheme.colors.heroGlow}, transparent)`,
          }}
        />
      )}

      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-75"
        style={{
          background: `radial-gradient(circle at 50% 45%, ${brandTheme.colors.heroGlow}, transparent 62%)`,
        }}
      />

      <div className={`relative ${compact ? 'px-4 py-3' : 'px-5 py-4'} space-y-3`}>
        {/* Top Billing Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <div className="flex items-center gap-2 min-w-0">
            {isPromo ? (
              <Mic className="h-3.5 w-3.5 text-brand-accent-text shrink-0" />
            ) : championship ? (
              <Award className="h-3.5 w-3.5 text-brand-accent-text shrink-0" />
            ) : null}
            <span className="font-semibold text-brand-accent-text tracking-wide truncate">
              {segment.isMainEvent ? `Main Event · ${bannerLabel}` : bannerLabel}
            </span>
            {championship && (
              <span className="text-brand-ink truncate">
                <span className="text-brand-dim mr-1.5">·</span>
                {championship.name}
              </span>
            )}
          </div>

          <div className="flex items-center gap-3 font-mono-num shrink-0">
            {isBlowoff && (
              <span className="inline-flex items-center gap-1 text-brand-accent-text font-semibold">
                <Flame className="h-3 w-3" />
                Blowoff Payoff
              </span>
            )}
            {isStale && (
              <span className="inline-flex items-center gap-1 text-[#E06C78] font-medium">
                <AlertTriangle className="h-3 w-3" />
                Stale Rematch
              </span>
            )}
            {projectedStars !== undefined && (
              <span className="text-brand-ink font-semibold">
                {projectedStars.toFixed(2)}★
                {projectedHeat !== undefined && (
                  <span className="text-brand-muted font-normal ml-1.5">H{projectedHeat}</span>
                )}
              </span>
            )}
          </div>
        </div>

        {/* Center Graphic Matchup */}
        {participants.length === 0 ? (
          <div className="py-6 text-center text-xs text-brand-dim">
            Select competitors below to generate the matchup poster.
          </div>
        ) : splitIdx > 0 ? (
          <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 sm:gap-5 py-1">
            {/* Left Competitor(s) */}
            <div className="flex flex-col items-end text-right min-w-0">
              <div className="flex items-center justify-end gap-2">
                {leftSide.map((w) => (
                  <WrestlerAvatar
                    key={w.id}
                    wrestler={w}
                    size={avatarSize}
                    className="shadow-lg"
                  />
                ))}
              </div>
              <div className={`mt-1.5 font-display font-bold tracking-wide text-brand-ink leading-tight truncate max-w-full ${compact ? 'text-lg' : 'text-xl sm:text-2xl'}`}>
                {leftSide.map((w) => w.name).join(' & ')}
              </div>
              <div className="text-[11px] font-mono-num text-brand-muted">
                <span className={leftSide[0].alignment === 'face' ? 'text-[#22A06B]' : 'text-[#E06C78]'}>
                  {leftSide[0].alignment === 'face' ? 'Face' : 'Heel'}
                </span>
                {' · '}Pop {Math.round(leftSide.reduce((s, w) => s + w.popularity, 0) / leftSide.length)}
              </div>
            </div>

            {/* Center VS Stamp */}
            <div className="flex flex-col items-center justify-center px-1 select-none">
              <span
                className={`font-display font-extrabold tracking-widest leading-none ${
                  compact ? 'text-2xl' : 'text-3xl sm:text-4xl'
                } text-brand-accent-text`}
              >
                {isPromo ? '&' : 'VS'}
              </span>
              <span className="mt-1 font-mono-num text-[10px] text-brand-dim">
                {segment.plannedMinutes} MIN
              </span>
            </div>

            {/* Right Competitor(s) */}
            <div className="flex flex-col items-start text-left min-w-0">
              <div className="flex items-center justify-start gap-2">
                {rightSide.map((w) => (
                  <WrestlerAvatar
                    key={w.id}
                    wrestler={w}
                    size={avatarSize}
                    className="shadow-lg"
                  />
                ))}
              </div>
              <div className={`mt-1.5 font-display font-bold tracking-wide text-brand-ink leading-tight truncate max-w-full ${compact ? 'text-lg' : 'text-xl sm:text-2xl'}`}>
                {rightSide.map((w) => w.name).join(' & ')}
              </div>
              <div className="text-[11px] font-mono-num text-brand-muted">
                Pop {Math.round(rightSide.reduce((s, w) => s + w.popularity, 0) / rightSide.length)}
                {' · '}
                <span className={rightSide[0].alignment === 'face' ? 'text-[#22A06B]' : 'text-[#E06C78]'}>
                  {rightSide[0].alignment === 'face' ? 'Face' : 'Heel'}
                </span>
              </div>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-center gap-4 py-2">
            {participants.map((w) => (
              <div key={w.id} className="flex flex-col items-center text-center min-w-[78px]">
                <WrestlerAvatar wrestler={w} size={compact ? 'sm' : 'md'} className="shadow-lg" />
                <div className="mt-1.5 font-display text-sm sm:text-base font-bold text-brand-ink leading-none truncate max-w-[110px]">
                  {w.name.split(' ')[1] ?? w.name}
                </div>
                <div className={`text-[10px] font-mono-num ${w.alignment === 'face' ? 'text-[#22A06B]' : 'text-[#E06C78]'}`}>
                  {w.alignment === 'face' ? 'Face' : 'Heel'} · {w.popularity}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Bottom Context Strip */}
        {(storyline || h2h || factionBonus.activeLabels.length > 0 || factionBonus.managerLabel) && (
          <div className="pt-2.5 border-t border-brand-line-subtle flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 text-[11px]">
            {storyline ? (
              <div className="flex items-center gap-2 min-w-0">
                <Flame className="h-3.5 w-3.5 text-brand-accent-text shrink-0" />
                <span className="text-brand-ink font-medium truncate">{storyline.title}</span>
                <div className="w-16 h-1 rounded-full bg-brand-track overflow-hidden shrink-0">
                  <div className="h-full bg-brand-accent" style={{ width: `${storyline.heat}%` }} />
                </div>
                <span className="font-mono-num text-brand-accent-text">{storyline.heat}</span>
              </div>
            ) : factionBonus.activeLabels.length > 0 || factionBonus.managerLabel ? (
              <div className="text-brand-body truncate">
                {factionBonus.activeLabels.length > 0 && (
                  <span className="text-brand-accent-text font-medium">{factionBonus.activeLabels.join(' / ')}</span>
                )}
                {factionBonus.activeLabels.length > 0 && factionBonus.managerLabel && ' · '}
                {factionBonus.managerLabel && <span>Ringside: {factionBonus.managerLabel}</span>}
              </div>
            ) : (
              <span className="text-brand-dim">Standalone booking</span>
            )}

            {h2h && h2hSummary && (
              <div className="flex items-center gap-2 font-mono-num">
                <span
                  className={
                    h2hSummary.tone === 'bad'
                      ? 'text-[#E06C78]'
                      : h2hSummary.tone === 'warm'
                      ? 'text-brand-accent-text'
                      : h2hSummary.tone === 'good'
                      ? 'text-[#22A06B]'
                      : 'text-brand-muted'
                  }
                >
                  {h2hSummary.label}
                  {h2h.tension !== 0 && ` (${h2h.tension > 0 ? '+' : ''}${h2h.tension})`}
                </span>
                {h2hRecord && (
                  <>
                    <span className="text-brand-dim">·</span>
                    <span className="text-brand-body">H2H {h2hRecord}</span>
                  </>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
