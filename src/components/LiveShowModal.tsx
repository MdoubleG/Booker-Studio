import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  FastForward,
  MessageSquareQuote,
  Monitor,
  Pause,
  Play,
  Radio,
  SkipForward,
  Trophy,
  Tv,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { getBrandTheme } from '../game/brandThemes';
import { PROMO_TYPE_META } from '../game/catalog';
import { applyShowResults, getCurrentShow, previewSegmentResult } from '../game/engine';
import { formatMoney, getRatingLabel } from '../game/format';
import {
  applyExecutionVariance,
  buildCommentaryBeats,
  clamp,
  resolveMatchMeta,
  TACTICAL_CALLS,
} from '../game/rating';
import { canCashInOnSegment } from '../game/deals';
import { playAudibleChirp, playBellDing, playCrowdPop, playFinisherImpact, playPyroBoom } from '../game/sound';
import { resolveWrestlerFinisherMove } from '../game/wrestlingMoves';
import {
  BookedSegment,
  GameState,
  SegmentResult,
  ShowResult,
  TacticalCallId,
  Wrestler,
} from '../game/types';
import { ArenaStageCanvas } from './ArenaStageCanvas';

const Arena3DStage = lazy(() =>
  import('./Arena3DStage').then((m) => ({ default: m.Arena3DStage }))
);
import { PromotionEmblem } from './BrandMark';
import { BroadcastStoryboard } from './BroadcastStoryboard';
import { Sparkline } from './Sparkline';

interface LiveShowModalProps {
  state: GameState;
  onComplete: (nextState: GameState, result: ShowResult) => void;
  onCancel: () => void;
}

export function LiveShowModal({ state, onComplete, onCancel }: LiveShowModalProps) {
  const show = getCurrentShow(state);
  const [segmentsQueue, setSegmentsQueue] = useState<BookedSegment[]>(() => state.currentCard);

  const [segIndex, setSegIndex] = useState(0);
  const [callsBySeg, setCallsBySeg] = useState<Record<string, TacticalCallId[]>>({});
  const [completedSegments, setCompletedSegments] = useState<SegmentResult[]>([]);
  const [phase, setPhase] = useState<'live' | 'summary'>('live');
  const [finalResult, setFinalResult] = useState<ShowResult | null>(null);
  const [pendingNextState, setPendingNextState] = useState<GameState | null>(null);
  const [cashInPrompt, setCashInPrompt] = useState<{
    holder: Wrestler;
    champion: Wrestler | null;
    championshipId: string;
    championshipName: string;
    storylineId: string | null;
    pendingCompleted: SegmentResult[];
    atEndOfCard: boolean;
  } | null>(null);

  // Minute-by-minute ticker & mid-match audible pause state
  const [currentMinute, setCurrentMinute] = useState(1);
  const [isPlaying, setIsPlaying] = useState(true);
  const [speed, setSpeed] = useState<1 | 2>(1);
  const [audiblePromptOpen, setAudiblePromptOpen] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(state.settings?.soundEnabled ?? true);
  const [viewMode, setViewMode] = useState<'arena' | '3d' | 'broadcast'>('3d');
  const [manualPyroKey, setManualPyroKey] = useState(0);
  const [forcedFinisherKey, setForcedFinisherKey] = useState(0);
  const [forcedFinisherWrestlerId, setForcedFinisherWrestlerId] = useState<string | null>(null);
  const [finisherCalledForSeg, setFinisherCalledForSeg] = useState(false);
  const [finisherHoldActive, setFinisherHoldActive] = useState(false);
  const finisherHoldTimerRef = useRef<number>(0);
  const [autoPairedHoldActive, setAutoPairedHoldActive] = useState(false);
  const autoPairedHoldTimerRef = useRef<number>(0);
  const [expandedSegId, setExpandedSegId] = useState<string | null>(null);
  const triggeredCheckpointsRef = useRef<Set<string>>(new Set());
  const brandTheme = getBrandTheme(state.promotionId);

  const handleFirePyro = () => {
    setManualPyroKey((k) => k + 1);
    playPyroBoom(soundEnabled);
  };

  const currentSeg: BookedSegment | null = segmentsQueue[segIndex] ?? null;
  const activeCalls = currentSeg ? callsBySeg[currentSeg.id] ?? [] : [];

  const livePreview = useMemo(() => {
    if (!currentSeg) return null;
    const est = previewSegmentResult(currentSeg, state, activeCalls);
    const participants = currentSeg.participantIds
      .map((id) => state.roster.find((w) => w.id === id))
      .filter((w): w is Wrestler => Boolean(w));
    const beats = buildCommentaryBeats(
      currentSeg,
      participants,
      currentSeg.winnerIds,
      est.crowdHeat,
      activeCalls,
      state.customMatchTypes
    );
    return { est, beats, participants };
  }, [currentSeg, state, activeCalls]);

  const curveSeries = useMemo(() => {
    if (!livePreview || livePreview.beats.length === 0) {
      return { values: [50], labels: ['1m'] };
    }
    const sorted = [...livePreview.beats].sort((a, b) => a.minute - b.minute);
    const values: number[] = [];
    const labels: string[] = [];
    for (let m = 1; m <= currentMinute; m++) {
      let prev = sorted[0];
      let next = sorted[sorted.length - 1];
      for (let i = 0; i < sorted.length; i++) {
        if (sorted[i].minute <= m) prev = sorted[i];
        if (sorted[i].minute >= m) {
          next = sorted[i];
          break;
        }
      }
      if (prev.minute === next.minute) {
        values.push(prev.crowdHeat);
      } else {
        const t = clamp((m - prev.minute) / (next.minute - prev.minute), 0, 1);
        values.push(Math.round(prev.crowdHeat + (next.crowdHeat - prev.crowdHeat) * t));
      }
      labels.push(`${m}m`);
    }
    return { values, labels };
  }, [livePreview, currentMinute]);

  const plannedTotal = currentSeg ? Math.max(4, currentSeg.plannedMinutes) : 4;
  const cp1 = Math.max(2, Math.round(plannedTotal * 0.35));
  const cp2 = Math.max(cp1 + 2, Math.round(plannedTotal * 0.72));
  const segFinishedClock = currentMinute >= plannedTotal;

  // Resolve available paired 3D finisher for 1v1 matches (preferring booked winner if both have one)
  const callFinisherCandidate = useMemo(() => {
    if (!currentSeg || currentSeg.type !== 'match' || currentSeg.participantIds.length !== 2) {
      return null;
    }
    const orderedIds = [
      ...currentSeg.participantIds.filter((id) => currentSeg.winnerIds.includes(id)),
      ...currentSeg.participantIds.filter((id) => !currentSeg.winnerIds.includes(id)),
    ];
    for (const id of orderedIds) {
      const move = resolveWrestlerFinisherMove(id);
      if (move) {
        const wrestler = state.roster.find((w) => w.id === id);
        return { wrestlerId: id, wrestlerName: wrestler?.name ?? 'Superstar', move };
      }
    }
    return null;
  }, [currentSeg, state.roster]);

  const handleCallFinisher = () => {
    if (!callFinisherCandidate || finisherCalledForSeg || segFinishedClock) return;
    window.clearTimeout(autoPairedHoldTimerRef.current);
    setAutoPairedHoldActive(false);
    setFinisherCalledForSeg(true);
    setForcedFinisherWrestlerId(callFinisherCandidate.wrestlerId);
    setForcedFinisherKey((k) => k + 1);
    setAudiblePromptOpen(false);
    setIsPlaying(true);
    // Hold ONLY the minute ticker until Arena3DStage signals completion (event-driven, software-WebGL safe)
    if (viewMode === '3d') {
      setFinisherHoldActive(true);
    }
  };

  const handleForcedFinisherComplete = () => {
    window.clearTimeout(finisherHoldTimerRef.current);
    setFinisherHoldActive(false);
  };

  const handleAutoPairedMoveActiveChange = (active: boolean) => {
    window.clearTimeout(autoPairedHoldTimerRef.current);
    setAutoPairedHoldActive(active && viewMode === '3d' && speed === 1);
  };

  // Generous 15s safety guard only while actively playing in 3D mode (never cuts short normal or software WebGL playback)
  useEffect(() => {
    if (!finisherHoldActive) return;
    if (viewMode !== '3d' || segFinishedClock) {
      setFinisherHoldActive(false);
      return;
    }
    if (!isPlaying) return;
    window.clearTimeout(finisherHoldTimerRef.current);
    finisherHoldTimerRef.current = window.setTimeout(() => {
      setFinisherHoldActive(false);
    }, 15000);
    return () => {
      window.clearTimeout(finisherHoldTimerRef.current);
    };
  }, [finisherHoldActive, viewMode, isPlaying, segFinishedClock]);

  // Safety guard for auto-latched paired moves (e.g. German Suplex) while playing at 1x in 3D mode
  useEffect(() => {
    if (!autoPairedHoldActive) return;
    if (viewMode !== '3d' || segFinishedClock || speed !== 1) {
      setAutoPairedHoldActive(false);
      return;
    }
    if (!isPlaying) return;
    window.clearTimeout(autoPairedHoldTimerRef.current);
    autoPairedHoldTimerRef.current = window.setTimeout(() => {
      setAutoPairedHoldActive(false);
    }, 14000);
    return () => {
      window.clearTimeout(autoPairedHoldTimerRef.current);
    };
  }, [autoPairedHoldActive, viewMode, isPlaying, segFinishedClock, speed]);

  // Reset clock cleanly when moving to next segment
  useEffect(() => {
    setCurrentMinute(1);
    setAudiblePromptOpen(false);
    setIsPlaying(true);
    setFinisherCalledForSeg(false);
    setForcedFinisherWrestlerId(null);
    setFinisherHoldActive(false);
    setAutoPairedHoldActive(false);
    window.clearTimeout(finisherHoldTimerRef.current);
    window.clearTimeout(autoPairedHoldTimerRef.current);
  }, [segIndex]);

  useEffect(() => {
    return () => {
      window.clearTimeout(finisherHoldTimerRef.current);
      window.clearTimeout(autoPairedHoldTimerRef.current);
    };
  }, []);

  // Minute-by-minute ticker loop with automatic mid-match audible pauses
  useEffect(() => {
    if (
      phase !== 'live' ||
      !currentSeg ||
      !isPlaying ||
      audiblePromptOpen ||
      segFinishedClock ||
      finisherHoldActive ||
      autoPairedHoldActive
    ) {
      return;
    }

    const delayMs = speed === 2 ? 260 : 560;
    const timer = window.setTimeout(() => {
      const nextMin = Math.min(plannedTotal, currentMinute + 1);
      setCurrentMinute(nextMin);

      if (nextMin === plannedTotal) {
        playBellDing(soundEnabled, currentSeg.type === 'match' ? 3 : 1);
        playCrowdPop(soundEnabled, (livePreview?.est.crowdHeat ?? 60) >= 75 ? 'huge' : 'big');
        if (currentSeg.championshipId || currentSeg.isMainEvent) {
          playPyroBoom(soundEnabled);
        }
      } else if (nextMin < plannedTotal && activeCalls.length < 2) {
        const key1 = `${currentSeg.id}_cp1`;
        const key2 = `${currentSeg.id}_cp2`;
        if (nextMin === cp1 && !triggeredCheckpointsRef.current.has(key1)) {
          triggeredCheckpointsRef.current.add(key1);
          playAudibleChirp(soundEnabled);
          setIsPlaying(false);
          setAudiblePromptOpen(true);
        } else if (nextMin === cp2 && !triggeredCheckpointsRef.current.has(key2)) {
          triggeredCheckpointsRef.current.add(key2);
          playAudibleChirp(soundEnabled);
          playCrowdPop(soundEnabled, 'soft');
          setIsPlaying(false);
          setAudiblePromptOpen(true);
        }
      }
    }, delayMs);

    return () => window.clearTimeout(timer);
  }, [
    phase,
    currentSeg,
    isPlaying,
    audiblePromptOpen,
    segFinishedClock,
    finisherHoldActive,
    autoPairedHoldActive,
    speed,
    currentMinute,
    plannedTotal,
    cp1,
    cp2,
    activeCalls.length,
    soundEnabled,
    livePreview?.est.crowdHeat,
  ]);

  const applyAudibleAndResume = (callId: TacticalCallId | null) => {
    if (callId && currentSeg) {
      playCrowdPop(soundEnabled, callId === 'steal_finish' || callId === 'call_high_spot' ? 'big' : 'soft');
      setCallsBySeg((prev) => {
        const existing = prev[currentSeg.id] ?? [];
        if (existing.includes(callId) || existing.length >= 2) return prev;
        return { ...prev, [currentSeg.id]: [...existing, callId] };
      });
    }
    setAudiblePromptOpen(false);
    setIsPlaying(true);
  };

  const buildResultForSeg = (seg: BookedSegment, calls: TacticalCallId[]): SegmentResult => {
    const baseEst = previewSegmentResult(seg, state, calls);
    const participants = seg.participantIds
      .map((id) => state.roster.find((w) => w.id === id))
      .filter((w): w is Wrestler => Boolean(w));
    const est = applyExecutionVariance(baseEst, seg, participants);
    const beats = buildCommentaryBeats(
      seg,
      participants,
      seg.winnerIds,
      est.crowdHeat,
      calls,
      state.customMatchTypes
    );
    const timeDelta = calls.reduce(
      (sum, cid) => sum + (TACTICAL_CALLS.find((c) => c.id === cid)?.timeDelta ?? 0),
      0
    );
    const actualMinutes = clamp(seg.plannedMinutes + timeDelta, 4, 65);

    return {
      segmentId: seg.id,
      title: seg.title,
      type: seg.type,
      promoType: seg.promoType,
      matchType: seg.matchType,
      customMatchTypeId: seg.customMatchTypeId ?? null,
      participantIds: [...seg.participantIds],
      winnerIds: [...seg.winnerIds],
      championshipId: seg.championshipId,
      storylineId: seg.storylineId,
      finish: seg.finish,
      plannedMinutes: seg.plannedMinutes,
      actualMinutes,
      rating: est.stars,
      crowdHeatEnd: est.crowdHeat,
      heatCurve: beats.map((b) => b.crowdHeat),
      beats,
      tacticalCallsUsed: [...calls],
      titleChanged: false,
      injuries: [],
      notes: est.notes,
      ratingBreakdown: est.ratingBreakdown,
      varianceNote: est.varianceNote,
      varianceDelta: est.varianceDelta,
      turnWrestlerIds: seg.turnWrestlerIds ? [...seg.turnWrestlerIds] : undefined,
      isCashIn: seg.isCashIn,
      isMainEvent: seg.isMainEvent,
      isContenderMatch: seg.isContenderMatch,
      contenderChampionshipId: seg.contenderChampionshipId ?? null,
      isBlowoff: seg.isBlowoff,
    };
  };

  const finishShow = (allResults: SegmentResult[]) => {
    const { nextState, showResult } = applyShowResults(state, allResults);
    setFinalResult(showResult);
    setPendingNextState(nextState);
    setPhase('summary');
  };

  const handleFinishCurrentSegment = () => {
    if (!currentSeg) return;
    const res = buildResultForSeg(currentSeg, activeCalls);
    const nextCompleted = [...completedSegments, res];
    setCompletedSegments(nextCompleted);

    // Check if an unspent Money in the Bank / Gauntlet contract can cash in right now
    const cashIn = canCashInOnSegment(
      res,
      state.briefcases,
      state.championships,
      state.roster,
      state.week
    );
    const alreadyCashedTonight =
      cashIn &&
      nextCompleted.some((done) => done.isCashIn && done.participantIds.includes(cashIn.holder.id));
    if (cashIn && !alreadyCashedTonight) {
      playAudibleChirp(soundEnabled);
      setIsPlaying(false);
      setCashInPrompt({
        holder: cashIn.holder,
        champion: cashIn.champion,
        championshipId: cashIn.championship.id,
        championshipName: cashIn.championship.name,
        storylineId: res.storylineId,
        pendingCompleted: nextCompleted,
        atEndOfCard: segIndex + 1 >= segmentsQueue.length,
      });
      return;
    }

    if (segIndex + 1 >= segmentsQueue.length) {
      finishShow(nextCompleted);
    } else {
      setSegIndex(segIndex + 1);
    }
  };

  const handleTriggerCashIn = () => {
    if (!cashInPrompt) return;
    const { holder, champion, championshipId, championshipName, storylineId } = cashInPrompt;
    const pIds = champion ? [holder.id, champion.id] : [holder.id];
    const holderWins = Math.random() < 0.86 || !champion;
    const cashInSeg: BookedSegment = {
      id: `cashin_${Date.now()}`,
      type: 'match',
      title: `CASH-IN: ${holder.name} vs. ${champion?.name ?? 'Champion'} (${championshipName})`,
      participantIds: pIds,
      matchType: 'singles',
      customMatchTypeId: null,
      championshipId,
      storylineId,
      winnerIds: holderWins ? [holder.id] : [champion!.id],
      finish: 'clean_pin',
      roadAgentFocus: 'crowd_pleaser',
      plannedMinutes: 4,
      isMainEvent: true,
      isCashIn: true,
    };

    const insertAt = segIndex + 1;
    const nextQueue = [
      ...segmentsQueue.slice(0, insertAt),
      cashInSeg,
      ...segmentsQueue.slice(insertAt),
    ];
    playCrowdPop(soundEnabled, 'huge');
    playBellDing(soundEnabled, 1);
    setCashInPrompt(null);
    setSegmentsQueue(nextQueue);
    setSegIndex(insertAt);
  };

  const handleDeclineCashIn = () => {
    if (!cashInPrompt) return;
    const { pendingCompleted, atEndOfCard } = cashInPrompt;
    setCashInPrompt(null);
    if (atEndOfCard) {
      finishShow(pendingCompleted);
    } else {
      setSegIndex(segIndex + 1);
    }
  };

  const handleSimulateRest = () => {
    const allResults = [...completedSegments];
    for (let i = segIndex; i < segmentsQueue.length; i++) {
      const seg = segmentsQueue[i];
      allResults.push(buildResultForSeg(seg, callsBySeg[seg.id] ?? []));
    }
    setCompletedSegments(allResults);
    finishShow(allResults);
  };

  if (phase === 'summary' && finalResult && pendingNextState) {
    return (
      <div
        data-brand={state.promotionId}
        className="fixed inset-0 z-50 bg-brand-canvas brand-atmosphere text-brand-ink overflow-y-auto"
      >
        <div className="h-1.5 w-full brand-top-stripe sticky top-0 z-20" aria-hidden="true" />
        <div className="max-w-5xl mx-auto px-6 py-8 space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-brand-line pb-5">
            <div>
              <div className="flex items-center gap-2.5 text-xs text-brand-accent-text font-medium">
                <PromotionEmblem promotionId={state.promotionId} className="h-5 w-auto" />
                <span>Broadcast Complete · Week {finalResult.week}</span>
              </div>
              <h1 className="mt-2 font-display text-4xl sm:text-5xl font-bold tracking-wide text-brand-ink">
                {finalResult.showName} — Post-Show Report
              </h1>
              <p className="mt-1 text-sm text-brand-body">
                {finalResult.venue} · {finalResult.city}
              </p>
            </div>
            <div className="text-right">
              <div className="font-mono-num text-4xl font-semibold text-brand-accent-text">
                {finalResult.overallRating.toFixed(2)}★
              </div>
              <div className="text-xs text-brand-muted">
                {getRatingLabel(finalResult.overallRating)}
              </div>
            </div>
          </div>

          {/* KPI Summary Strip */}
          <div className="grid grid-cols-2 md:grid-cols-4 border border-brand-line rounded-lg bg-brand-surface divide-y md:divide-y-0 md:divide-x divide-brand-line">
            <div className="p-4">
              <div className="text-xs text-brand-muted">TV Rating</div>
              <div className="mt-1 font-mono-num text-2xl font-semibold text-brand-ink">
                {finalResult.tvRating.toFixed(2)}
              </div>
              <div
                className={`text-xs font-mono-num ${
                  finalResult.tvRatingDelta >= 0 ? 'text-[#22A06B]' : 'text-[#E06C78]'
                }`}
              >
                {finalResult.tvRatingDelta >= 0 ? '+' : ''}
                {finalResult.tvRatingDelta.toFixed(2)} vs last week
              </div>
            </div>
            <div className="p-4">
              <div className="text-xs text-brand-muted">Attendance</div>
              <div className="mt-1 font-mono-num text-2xl font-semibold text-brand-ink">
                {finalResult.attendance.toLocaleString()}
              </div>
              <div className="text-xs text-brand-dim font-mono-num">
                {Math.round((finalResult.attendance / finalResult.capacity) * 100)}% of{' '}
                {finalResult.capacity.toLocaleString()}
              </div>
            </div>
            <div className="p-4">
              <div className="text-xs text-brand-muted">Peak Crowd Heat</div>
              <div className="mt-1 font-mono-num text-2xl font-semibold text-brand-ink">
                {finalResult.peakCrowdHeat}/100
              </div>
              <div className="text-xs text-brand-dim">Arena response</div>
            </div>
            <div className="p-4">
              <div className="text-xs text-brand-muted">Net Profit</div>
              <div
                className={`mt-1 font-mono-num text-2xl font-semibold ${
                  finalResult.financials.netProfit >= 0 ? 'text-[#22A06B]' : 'text-[#E06C78]'
                }`}
              >
                {formatMoney(finalResult.financials.netProfit, true)}
              </div>
              <div className="text-xs text-brand-dim font-mono-num">
                Rev {formatMoney(finalResult.financials.totalRevenue, true)}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Segment Breakdown */}
            <div className="lg:col-span-7 rounded-lg border border-brand-line bg-brand-surface p-5">
              <h2 className="font-display text-xl font-bold text-brand-ink pb-3 border-b border-brand-line-subtle">
                Segment Ratings
                <span className="ml-2 text-xs font-sans font-normal text-brand-dim">
                  Click a row for breakdown
                </span>
              </h2>
              <div className="divide-y divide-brand-line-subtle">
                {finalResult.segments.map((s) => {
                  const isOpen = expandedSegId === s.segmentId;
                  return (
                    <div key={s.segmentId} className="py-3 space-y-2">
                      <button
                        type="button"
                        onClick={() => setExpandedSegId(isOpen ? null : s.segmentId)}
                        className="w-full flex items-center justify-between gap-3 text-left cursor-pointer"
                      >
                        <div className="min-w-0">
                          <div className="text-sm font-medium text-brand-ink truncate">{s.title}</div>
                          <div className="text-xs text-brand-muted">
                            {s.type === 'promo'
                              ? PROMO_TYPE_META[s.promoType ?? 'in_ring_confrontation'].label
                              : resolveMatchMeta(s, state.customMatchTypes).label}{' '}
                            · <span className="font-mono-num">{s.actualMinutes}m</span>
                            {s.isCashIn && (
                              <span className="ml-2 text-brand-accent-text font-semibold">Briefcase Cash-In!</span>
                            )}
                            {s.titleChanged && (
                              <span className="ml-2 text-brand-accent-text font-medium">Title Change!</span>
                            )}
                            {s.injuries.length > 0 && (
                              <span className="ml-2 text-[#E06C78] font-medium">
                                Injury: {s.injuries[0].wrestlerName}
                              </span>
                            )}
                          </div>
                          {s.varianceNote && (
                            <div className={`text-[11px] mt-0.5 ${(s.varianceDelta ?? 0) >= 0 ? 'text-[#22A06B]' : 'text-[#E06C78]'}`}>
                              {s.varianceNote}
                            </div>
                          )}
                        </div>
                        <div className="flex items-center gap-2 shrink-0 font-mono-num">
                          <div className="text-right">
                            <div className="text-sm font-semibold text-brand-accent-text">
                              {s.rating.toFixed(2)}★
                            </div>
                            <div className="text-[11px] text-brand-dim">Heat {s.crowdHeatEnd}</div>
                          </div>
                          {isOpen ? (
                            <ChevronUp className="h-4 w-4 text-brand-dim" />
                          ) : (
                            <ChevronDown className="h-4 w-4 text-brand-dim" />
                          )}
                        </div>
                      </button>
                      {isOpen && s.ratingBreakdown && s.ratingBreakdown.length > 0 && (
                        <div className="rounded-md bg-brand-canvas border border-brand-line-subtle p-3 grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1.5 text-xs">
                          {s.ratingBreakdown.map((f, idx) => (
                            <div key={idx} className="flex items-center justify-between gap-2">
                              <span className="text-brand-body truncate">{f.label}</span>
                              <span
                                className={`font-mono-num font-medium shrink-0 ${
                                  f.tone === 'pos'
                                    ? 'text-[#22A06B]'
                                    : f.tone === 'neg'
                                    ? 'text-[#E06C78]'
                                    : 'text-brand-ink'
                                }`}
                              >
                                {f.tone === 'pos' ? '+' : ''}
                                {f.delta.toFixed(1)}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Financials & Headlines */}
            <div className="lg:col-span-5 space-y-5">
              <div className="rounded-lg border border-brand-line bg-brand-surface p-5">
                <h2 className="font-display text-xl font-bold text-brand-ink pb-3 border-b border-brand-line-subtle">
                  Box Office &amp; Costs
                </h2>
                <dl className="mt-3 space-y-2 text-xs font-mono-num">
                  <div className="flex justify-between">
                    <dt className="text-brand-muted">Ticket Gate</dt>
                    <dd className="text-[#22A06B]">+{formatMoney(finalResult.financials.gateRevenue)}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-brand-muted">Merchandise</dt>
                    <dd className="text-[#22A06B]">+{formatMoney(finalResult.financials.merchRevenue)}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-brand-muted">Broadcast Fee</dt>
                    <dd className="text-[#22A06B]">+{formatMoney(finalResult.financials.broadcastRevenue)}</dd>
                  </div>
                  {(finalResult.financials.sponsorRevenue ?? 0) > 0 && (
                    <div className="flex justify-between">
                      <dt className="text-brand-muted">Sponsor Objective</dt>
                      <dd className="text-[#22A06B]">
                        +{formatMoney(finalResult.financials.sponsorRevenue ?? 0)}
                      </dd>
                    </div>
                  )}
                  <div className="flex justify-between pt-2 border-t border-brand-line-subtle">
                    <dt className="text-brand-muted">Roster Payroll</dt>
                    <dd className="text-[#E06C78]">-{formatMoney(finalResult.financials.payrollCost)}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-brand-muted">Production</dt>
                    <dd className="text-[#E06C78]">-{formatMoney(finalResult.financials.productionCost)}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-brand-muted">Venue Ops</dt>
                    <dd className="text-[#E06C78]">-{formatMoney(finalResult.financials.otherCost)}</dd>
                  </div>
                </dl>
              </div>

              <div className="rounded-lg border border-brand-line bg-brand-surface p-5 space-y-3">
                <div>
                  <div className="flex items-center gap-2 text-brand-accent-text text-xs font-medium mb-1">
                    <Trophy className="h-3.5 w-3.5" />
                    <span>Show Awards</span>
                  </div>
                  <div className="text-sm font-medium text-brand-ink">
                    Match of the Night: {finalResult.matchOfTheNight}
                  </div>
                  {finalResult.mvpWrestler && (
                    <div className="mt-1 text-xs text-brand-body">
                      MVP Performer:{' '}
                      <span className="text-brand-accent-text font-semibold">
                        {finalResult.mvpWrestler.name}
                      </span>{' '}
                      <span className="font-mono-num text-brand-muted">
                        ({finalResult.mvpWrestler.rating.toFixed(2)}★)
                      </span>
                    </div>
                  )}
                </div>

                {finalResult.pleStakesBonus && (
                  <div className="pt-3 border-t border-brand-line-subtle space-y-1 text-xs">
                    <div className="text-[11px] uppercase tracking-wider text-brand-accent-text font-medium">
                      PLE Stakes &amp; Buyrate Breakdown
                    </div>
                    <div className="flex justify-between font-mono-num">
                      <span className="text-brand-muted">PLE Gate Bonus</span>
                      <span className="text-[#22A06B]">
                        +{formatMoney(finalResult.pleStakesBonus.gateBonus)}
                      </span>
                    </div>
                    <div className="flex justify-between font-mono-num">
                      <span className="text-brand-muted">PLE Buyrate Bonus</span>
                      <span className="text-[#22A06B]">
                        +{formatMoney(finalResult.pleStakesBonus.buyrateBonus)}
                      </span>
                    </div>
                    <div className="text-[11px] text-brand-dim">
                      {finalResult.pleStakesBonus.titleMatchCount} title match{finalResult.pleStakesBonus.titleMatchCount === 1 ? '' : 'es'} · {finalResult.pleStakesBonus.blowoffCount} feud blowoff{finalResult.pleStakesBonus.blowoffCount === 1 ? '' : 's'}
                      {finalResult.pleStakesBonus.productionBoostUsed ? ' · Stage Pyro Upgrade active' : ''}
                    </div>
                  </div>
                )}

                {finalResult.newsBullets.length > 0 && (
                  <ul className="pt-3 border-t border-brand-line-subtle space-y-1.5 text-xs text-brand-body">
                    {finalResult.newsBullets.map((b, i) => (
                      <li key={i}>• {b}</li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>

          {/* Post-Show Fan & Press Reactions Feed */}
          {finalResult.pressReactions && finalResult.pressReactions.length > 0 && (
            <div className="rounded-lg border border-brand-line bg-brand-surface p-5 space-y-3">
              <div className="flex items-center gap-2 text-xs font-medium text-brand-accent-text pb-2 border-b border-brand-line-subtle">
                <MessageSquareQuote className="h-4 w-4" />
                <span>Fan &amp; Press Reactions</span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {finalResult.pressReactions.map((r) => (
                  <div
                    key={r.id}
                    className="rounded-md border border-brand-line-subtle bg-brand-canvas p-3.5 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="font-semibold text-brand-ink">{r.source}</span>
                      <span
                        className={`capitalize font-medium ${
                          r.sentiment === 'hype'
                            ? 'text-brand-accent-text'
                            : r.sentiment === 'positive'
                            ? 'text-[#22A06B]'
                            : r.sentiment === 'critical'
                            ? 'text-[#E06C78]'
                            : 'text-brand-muted'
                        }`}
                      >
                        {r.role} · {r.sentiment}
                      </span>
                    </div>
                    <p className="text-xs leading-relaxed text-brand-body">{r.text}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="flex justify-end pt-2">
            <button
              type="button"
              onClick={() => onComplete(pendingNextState, finalResult)}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-md bg-brand-accent text-brand-accent-ink text-sm font-semibold hover:bg-brand-accent-hover transition-colors cursor-pointer"
            >
              <Check className="h-4 w-4" />
              Advance to Week {pendingNextState.week}
            </button>
          </div>
        </div>
      </div>
    );
  }

  const visibleBeats = livePreview
    ? livePreview.beats.filter((b) => b.minute <= currentMinute)
    : [];
  const activeBeat = visibleBeats.length > 0 ? visibleBeats[visibleBeats.length - 1] : null;
  const activeTitle = currentSeg?.championshipId
    ? state.championships.find((c) => c.id === currentSeg.championshipId)
    : undefined;
  const ringsideManager = currentSeg
    ? (state.factions ?? []).find(
        (f) => f.active && f.managerName && f.memberIds.some((id) => currentSeg.participantIds.includes(id))
      )?.managerName
    : undefined;
  const liveHeatNow = curveSeries.values[curveSeries.values.length - 1] ?? livePreview?.est.crowdHeat ?? 0;
  const availableCalls = TACTICAL_CALLS.filter((call) =>
    currentSeg?.type === 'promo'
      ? call.id === 'crowd_work' || call.id === 'slow_pace' || call.id === 'go_home_early'
      : true
  );
  const progressPct = Math.min(100, Math.round((currentMinute / plannedTotal) * 100));

  return (
    <div
      data-brand={state.promotionId}
      className="fixed inset-0 z-50 bg-brand-canvas brand-atmosphere text-brand-ink overflow-y-auto"
    >
      <div className="h-1.5 w-full brand-top-stripe sticky top-0 z-30" aria-hidden="true" />
      {/* Top Broadcast Bar */}
      <header className="sticky top-1.5 z-20 flex flex-wrap items-center justify-between gap-2.5 px-3.5 sm:px-6 py-3 bg-brand-sidebar/95 backdrop-blur-sm border-b border-brand-line">
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
          <PromotionEmblem promotionId={state.promotionId} className="h-6 w-auto shrink-0" />
          <Radio className="h-4 w-4 text-brand-accent-text shrink-0" />
          <div className="min-w-0">
            <div className="font-display text-lg sm:text-xl font-bold tracking-wide text-brand-ink truncate leading-none">
              On Air: {show.name}
            </div>
            <div className="text-[11px] text-brand-muted font-mono-num">
              Segment {segIndex + 1} of {segmentsQueue.length} · {show.city}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 flex-wrap justify-start sm:justify-end">
          <div className="inline-flex items-center p-0.5 rounded-md bg-brand-surface border border-brand-line" role="group" aria-label="Broadcast view mode">
            <button
              type="button"
              onClick={() => setViewMode('3d')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-medium cursor-pointer transition-colors ${
                viewMode === '3d'
                  ? 'bg-brand-accent text-brand-accent-ink'
                  : 'text-brand-muted hover:text-brand-ink'
              }`}
            >
              <Monitor className="h-3.5 w-3.5" />
              <span>3D Broadcast</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('arena')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-medium cursor-pointer transition-colors ${
                viewMode === 'arena'
                  ? 'bg-brand-accent text-brand-accent-ink'
                  : 'text-brand-muted hover:text-brand-ink'
              }`}
            >
              <Monitor className="h-3.5 w-3.5" />
              <span>2.5D Arena</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('broadcast')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-medium cursor-pointer transition-colors ${
                viewMode === 'broadcast'
                  ? 'bg-brand-accent text-brand-accent-ink'
                  : 'text-brand-muted hover:text-brand-ink'
              }`}
            >
              <Tv className="h-3.5 w-3.5" />
              <span>TV Card</span>
            </button>
          </div>
          <button
            type="button"
            onClick={() => setSoundEnabled((s) => !s)}
            aria-label={soundEnabled ? 'Mute sound effects' : 'Enable sound effects'}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-brand-raised border border-brand-line text-xs text-brand-ink hover:border-brand-accent cursor-pointer"
          >
            {soundEnabled ? (
              <Volume2 className="h-3.5 w-3.5 text-brand-accent-text" />
            ) : (
              <VolumeX className="h-3.5 w-3.5 text-brand-dim" />
            )}
            <span className="hidden sm:inline">{soundEnabled ? 'SFX On' : 'Muted'}</span>
          </button>
          <button
            type="button"
            onClick={handleSimulateRest}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md bg-brand-raised border border-brand-line text-xs font-medium text-brand-ink hover:border-brand-accent cursor-pointer whitespace-nowrap"
          >
            <FastForward className="h-3.5 w-3.5" />
            Sim Remaining
          </button>
          <button
            type="button"
            onClick={onCancel}
            className="px-3 py-1.5 rounded-md text-xs text-brand-muted hover:text-brand-ink cursor-pointer whitespace-nowrap"
          >
            Exit
          </button>
        </div>
      </header>

      <div className="max-w-6xl mx-auto px-6 py-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Main Live Feed */}
        <div className="lg:col-span-8 space-y-5">
          {currentSeg && livePreview && (
            <>
              {/* Live Visual Broadcast Stage */}
              {viewMode === '3d' ? (
                <Suspense
                  fallback={
                    <div className="rounded-lg border border-brand-line bg-brand-canvas min-h-[380px] flex items-center justify-center text-xs text-brand-muted">
                      Loading 3D arena stage…
                    </div>
                  }
                >
                  <Arena3DStage
                    promotionId={state.promotionId}
                    segment={currentSeg}
                    participants={livePreview.participants}
                    activeBeat={activeBeat}
                    currentMinute={currentMinute}
                    plannedTotal={plannedTotal}
                    liveHeat={liveHeatNow}
                    isPlaying={isPlaying}
                    audiblePaused={audiblePromptOpen}
                    segFinished={segFinishedClock}
                    managerName={ringsideManager}
                    isTitleMatch={Boolean(activeTitle)}
                    sponsorDeal={state.sponsorDeal}
                    titleName={activeTitle?.name}
                    manualPyroKey={manualPyroKey}
                    forcedFinisherKey={forcedFinisherKey}
                    forcedFinisherWrestlerId={forcedFinisherWrestlerId}
                    onForcedFinisherComplete={handleForcedFinisherComplete}
                    onAutoPairedMoveActiveChange={handleAutoPairedMoveActiveChange}
                    onFirePyro={handleFirePyro}
                    onFinisherImpact={() => playFinisherImpact(soundEnabled)}
                    onSwitchToBroadcast={() => setViewMode('broadcast')}
                  />
                </Suspense>
              ) : viewMode === 'arena' ? (
                <ArenaStageCanvas
                  promotionId={state.promotionId}
                  segment={currentSeg}
                  participants={livePreview.participants}
                  activeBeat={activeBeat}
                  currentMinute={currentMinute}
                  plannedTotal={plannedTotal}
                  liveHeat={liveHeatNow}
                  isPlaying={isPlaying}
                  audiblePaused={audiblePromptOpen}
                  segFinished={segFinishedClock}
                  managerName={ringsideManager}
                  isTitleMatch={Boolean(activeTitle)}
                  sponsorDeal={state.sponsorDeal}
                  titleName={activeTitle?.name}
                />
              ) : (
                <BroadcastStoryboard
                  state={state}
                  segment={currentSeg}
                  participants={livePreview.participants}
                  activeBeat={activeBeat}
                  liveHeat={liveHeatNow}
                  currentMinute={currentMinute}
                  plannedTotal={plannedTotal}
                  audiblePaused={audiblePromptOpen}
                  segFinished={segFinishedClock}
                  isTitleMatch={Boolean(activeTitle)}
                  titleName={activeTitle?.name}
                />
              )}

              {/* Minute-by-Minute Clock & Controls */}
              <div className="rounded-lg border border-brand-line bg-brand-surface p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="font-mono-num text-2xl font-bold text-brand-ink">
                      {currentMinute}&apos;
                      <span className="text-sm font-normal text-brand-dim"> / {plannedTotal}&apos;</span>
                    </div>
                    <span className="text-xs text-brand-body">
                      {finisherHoldActive && callFinisherCandidate
                        ? `Executing ${callFinisherCandidate.move.name}!`
                        : audiblePromptOpen
                        ? 'Paused for producer audible'
                        : segFinishedClock
                        ? 'Bell sounded — segment complete'
                        : isPlaying
                        ? 'Broadcast live'
                        : 'Broadcast paused'}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {!segFinishedClock && (
                      <>
                        {callFinisherCandidate &&
                          currentMinute >= Math.max(3, Math.round(plannedTotal * 0.6)) && (
                            <button
                              type="button"
                              data-testid="call-finisher-btn"
                              disabled={finisherCalledForSeg || segFinishedClock}
                              onClick={handleCallFinisher}
                              className={`inline-flex items-center gap-1 px-3 py-1.5 rounded text-xs font-semibold border transition-colors whitespace-nowrap ${
                                finisherCalledForSeg
                                  ? 'bg-brand-elevated border-brand-line text-brand-dim cursor-not-allowed'
                                  : 'bg-brand-accent hover:bg-brand-accent-hover border-brand-accent text-brand-accent-ink cursor-pointer'
                              }`}
                            >
                              {finisherCalledForSeg
                                ? `${callFinisherCandidate.move.shortLabel} Called`
                                : `Call ${callFinisherCandidate.move.shortLabel}`}
                            </button>
                          )}
                        <button
                          type="button"
                          onClick={() => {
                            if (audiblePromptOpen) setAudiblePromptOpen(false);
                            setIsPlaying((p) => !p);
                          }}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded bg-brand-raised border border-brand-line text-xs font-medium text-brand-ink hover:border-brand-accent cursor-pointer"
                        >
                          {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                          {isPlaying ? 'Pause' : 'Resume'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setSpeed((s) => (s === 1 ? 2 : 1))}
                          className="px-2.5 py-1.5 rounded bg-brand-raised border border-brand-line font-mono-num text-xs font-medium text-brand-accent-text hover:border-brand-accent cursor-pointer"
                        >
                          {speed}×
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setAudiblePromptOpen(false);
                            setIsPlaying(false);
                            setCurrentMinute(plannedTotal);
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-brand-raised border border-brand-line text-xs text-brand-ink hover:border-brand-accent cursor-pointer"
                        >
                          <SkipForward className="h-3.5 w-3.5" />
                          Skip
                        </button>
                      </>
                    )}
                  </div>
                </div>

                <div className="h-1.5 w-full rounded-full bg-brand-track overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      audiblePromptOpen ? 'bg-[#C84654]' : 'bg-brand-accent'
                    }`}
                    style={{ width: `${progressPct}%` }}
                  />
                </div>

                {/* Live Crowd Heat Curve */}
                <div className="pt-1">
                  <div className="flex items-center justify-between text-[11px] uppercase tracking-wider text-brand-muted mb-1.5">
                    <span>Live Crowd Heat Trajectory</span>
                    <span className="font-mono-num text-brand-accent-text">
                      {liveHeatNow}/100
                    </span>
                  </div>
                  <Sparkline
                    values={curveSeries.values}
                    labels={curveSeries.labels}
                    color={brandTheme.colors.sparkColor}
                    min={0}
                    max={100}
                    height={84}
                    decimals={0}
                  />
                </div>
              </div>

              {/* Mid-Match Audible Prompt Banner */}
              {audiblePromptOpen && (
                <div className="rounded-lg border border-brand-accent bg-brand-raised p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-[11px] font-semibold uppercase tracking-wider text-brand-accent-text">
                        Turning Point · Minute {currentMinute}&apos;
                      </div>
                      <h3 className="font-display text-2xl font-bold text-brand-ink">
                        Call a Mid-Match Audible?
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => applyAudibleAndResume(null)}
                      className="px-3.5 py-1.5 rounded-md bg-brand-surface border border-brand-line text-xs font-medium text-brand-ink hover:border-brand-accent cursor-pointer"
                    >
                      Stick to Script
                    </button>
                  </div>
                  <p className="text-xs text-brand-body">
                    Radio a producer cue through the ref earpiece or stay the course ({activeCalls.length}/2 cues used).
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                    {availableCalls.map((call) => {
                      const used = activeCalls.includes(call.id);
                      const disabled = used || activeCalls.length >= 2;
                      return (
                        <button
                          key={call.id}
                          type="button"
                          disabled={disabled}
                          onClick={() => applyAudibleAndResume(call.id)}
                          className={`text-left px-3 py-2.5 rounded-md border transition-colors ${
                            used
                              ? 'bg-brand-elevated border-brand-accent text-brand-ink'
                              : disabled
                              ? 'bg-brand-surface border-brand-line-subtle text-brand-dim cursor-not-allowed'
                              : 'bg-brand-surface border-brand-line text-brand-ink hover:border-brand-accent cursor-pointer'
                          }`}
                        >
                          <div className="text-xs font-semibold">{call.label}</div>
                          <div className="mt-0.5 text-[11px] text-brand-muted">{call.effectSummary}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Play-by-Play Ticker Log */}
              <div className="rounded-lg border border-brand-line bg-brand-surface p-5">
                <div className="flex items-center justify-between pb-2.5 border-b border-brand-line-subtle">
                  <h3 className="font-display text-xl font-bold text-brand-ink">
                    Broadcast Play-by-Play
                  </h3>
                  <span className="text-[11px] font-mono-num text-brand-dim">
                    {activeCalls.length}/2 audibles called
                  </span>
                </div>
                <div className="mt-3 space-y-2.5 text-sm min-h-[110px]">
                  {visibleBeats.length === 0 ? (
                    <p className="text-xs text-brand-dim">Segment underway...</p>
                  ) : (
                    visibleBeats.map((b, i) => (
                      <div key={`${b.minute}-${i}`} className="flex items-start gap-3">
                        <span className="font-mono-num text-xs text-brand-dim w-8 shrink-0 pt-0.5">
                          {b.minute}&apos;
                        </span>
                        <p
                          className={
                            b.tag === 'call'
                              ? 'text-brand-accent-text'
                              : b.tag === 'finish'
                              ? 'text-brand-ink font-medium'
                              : 'text-brand-body'
                          }
                        >
                          {b.text}
                        </p>
                      </div>
                    ))
                  )}
                </div>

                {/* Manual Quick Audible strip when not paused on prompt */}
                {!audiblePromptOpen && !segFinishedClock && activeCalls.length < 2 && (
                  <div className="mt-4 pt-3 border-t border-brand-line-subtle flex flex-wrap items-center gap-2">
                    <span className="text-[11px] text-brand-dim mr-1">Quick Cue:</span>
                    {availableCalls.map((call) => {
                      const used = activeCalls.includes(call.id);
                      return (
                        <button
                          key={call.id}
                          type="button"
                          disabled={used}
                          onClick={() => applyAudibleAndResume(call.id)}
                          className={`px-2.5 py-1 rounded border text-[11px] cursor-pointer transition-colors ${
                            used
                              ? 'bg-brand-elevated border-brand-accent text-brand-accent-text cursor-not-allowed'
                              : 'bg-brand-raised border-brand-line text-brand-ink hover:border-brand-accent'
                          }`}
                        >
                          {call.label}
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* Live Money in the Bank Briefcase Cash-In Alert */}
                {cashInPrompt ? (
                  <div className="mt-5 rounded-lg border border-brand-accent bg-brand-raised p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="text-[11px] font-semibold uppercase tracking-wider text-brand-accent-text">
                          Money in the Bank Opportunity
                        </div>
                        <h4 className="font-display text-2xl font-bold text-brand-ink">
                          {cashInPrompt.holder.name} sprints to the ramp with the briefcase!
                        </h4>
                        <p className="text-xs text-brand-body mt-0.5">
                          Cash in immediately on {cashInPrompt.champion?.name ?? 'the exhausted champion'} for the{' '}
                          {cashInPrompt.championshipName}?
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2.5">
                      <button
                        type="button"
                        onClick={handleTriggerCashIn}
                        className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-brand-accent text-brand-accent-ink text-xs font-bold hover:bg-brand-accent-hover cursor-pointer"
                      >
                        CASH IN BRIEFCASE NOW! ({cashInPrompt.holder.name})
                      </button>
                      <button
                        type="button"
                        onClick={handleDeclineCashIn}
                        className="px-4 py-2 rounded-md bg-brand-surface border border-brand-line text-xs font-medium text-brand-ink hover:border-brand-accent cursor-pointer"
                      >
                        Save Cash-In for Later
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="mt-5 flex justify-end">
                    <button
                      type="button"
                      onClick={handleFinishCurrentSegment}
                      className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-md text-sm font-semibold transition-colors cursor-pointer ${
                        segFinishedClock
                          ? 'bg-brand-accent text-brand-accent-ink hover:bg-brand-accent-hover'
                          : 'bg-brand-raised border border-brand-line text-brand-ink hover:border-brand-accent'
                      }`}
                    >
                      <Play className="h-4 w-4 fill-current" />
                      {segIndex + 1 >= segmentsQueue.length
                        ? 'Wrap Show & View Report'
                        : segFinishedClock
                        ? 'Next Segment'
                        : 'Finish & Next Segment'}
                    </button>
                  </div>
                )}
              </div>
            </>
          )}
        </div>

        {/* Right: Card Progress Sidebar */}
        <aside className="lg:col-span-4 rounded-lg border border-brand-line bg-brand-surface p-5 h-fit">
          <h3 className="font-display text-xl font-bold text-brand-ink pb-3 border-b border-brand-line-subtle">
            Tonight&apos;s Run Sheet
          </h3>
          <div className="divide-y divide-brand-line-subtle">
            {segmentsQueue.map((seg, i) => {
              const done = completedSegments.find((r) => r.segmentId === seg.id);
              const isCurrent = i === segIndex;
              return (
                <div key={seg.id} className="py-3 flex items-center justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <div
                      className={`font-medium truncate ${
                        isCurrent ? 'text-brand-accent-text' : done ? 'text-brand-ink' : 'text-brand-dim'
                      }`}
                    >
                      {seg.title}
                    </div>
                    <div className="text-[11px] text-brand-dim font-mono-num">
                      {seg.plannedMinutes} min ·{' '}
                      {isCurrent ? 'Live now' : done ? 'Complete' : 'Up next'}
                    </div>
                  </div>
                  {done && (
                    <span className="font-mono-num font-semibold text-brand-accent-text shrink-0">
                      {done.rating.toFixed(2)}★
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </aside>
      </div>
    </div>
  );
}
