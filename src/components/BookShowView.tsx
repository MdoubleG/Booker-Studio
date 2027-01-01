import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Dices,
  GripVertical,
  Play,
  Plus,
  Redo2,
  Shuffle,
  Sparkles,
  Trash2,
  Undo2,
} from 'lucide-react';
import { PROMO_TYPE_META } from '../game/catalog';
import {
  checkBlowoffEligibility,
  getCurrentShow,
  isWorldChampionship,
  previewSegmentResult,
  validateCard,
} from '../game/engine';
import { FINISH_META, MATCH_TYPE_META, resolveMatchMeta, ROAD_AGENT_META } from '../game/rating';
import {
  BookedSegment,
  CustomMatchType,
  FinishType,
  GameState,
  MatchType,
  PromoType,
  RoadAgentFocus,
  SegmentType,
} from '../game/types';
import {
  analyzeCardPacing,
  analyzeSegmentChemistryAndFatigue,
} from '../game/chemistry';
import { CreateMatchTypeModal } from './CreationModals';
import { ChemistryFatiguePanel, ShowPacingArc } from './ChemistryFatiguePanel';
import { MatchupPoster } from './MatchupPoster';

interface BookShowViewProps {
  state: GameState;
  onUpdateCard: (card: BookedSegment[]) => void;
  onAutoBook: () => void;
  onRandomizeSegment: (segmentId: string, mode?: 'full' | 'keep_core') => void;
  onCreateMatchType: (input: Omit<CustomMatchType, 'id'>) => {
    ok: boolean;
    message: string;
    created?: CustomMatchType;
  };
  onRunShow: () => void;
}

export function BookShowView({
  state,
  onUpdateCard,
  onAutoBook,
  onRandomizeSegment,
  onCreateMatchType,
  onRunShow,
}: BookShowViewProps) {
  const show = getCurrentShow(state);
  const issues = validateCard(state.currentCard, state);
  const errors = issues.filter((i) => i.level === 'error');
  const warnings = issues.filter((i) => i.level === 'warning');
  const totalMinutes = state.currentCard.reduce((sum, s) => sum + s.plannedMinutes, 0);

  const [selectedSegId, setSelectedSegId] = useState<string>(state.currentCard[0]?.id ?? '');
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [dragOverIdx, setDragOverIdx] = useState<number | null>(null);
  const [customMatchOpen, setCustomMatchOpen] = useState(false);
  const [divisionFilter, setDivisionFilter] = useState<'all' | 'male' | 'female'>('all');

  // Undo / Redo card history stack (resets cleanly when show week advances)
  const [history, setHistory] = useState<{ past: BookedSegment[][]; future: BookedSegment[][] }>({
    past: [],
    future: [],
  });
  const historyRef = useRef(history);
  historyRef.current = history;
  const cardRef = useRef(state.currentCard);
  cardRef.current = state.currentCard;

  const weekRef = useRef(state.week);
  useEffect(() => {
    if (weekRef.current !== state.week) {
      weekRef.current = state.week;
      setHistory({ past: [], future: [] });
    }
  }, [state.week]);

  const applyCardWithHistory = (nextCard: BookedSegment[]) => {
    setHistory((h) => ({
      past: [...h.past.slice(-29), cardRef.current],
      future: [],
    }));
    onUpdateCard(nextCard);
  };

  const handleUndo = () => {
    const h = historyRef.current;
    if (h.past.length === 0) return;
    const previous = h.past[h.past.length - 1];
    const current = cardRef.current;
    setHistory({
      past: h.past.slice(0, -1),
      future: [current, ...h.future.slice(0, 29)],
    });
    onUpdateCard(previous);
  };

  const handleRedo = () => {
    const h = historyRef.current;
    if (h.future.length === 0) return;
    const next = h.future[0];
    const current = cardRef.current;
    setHistory({
      past: [...h.past.slice(-29), current],
      future: h.future.slice(1),
    });
    onUpdateCard(next);
  };

  const pushSnapshot = () => {
    setHistory((h) => ({
      past: [...h.past.slice(-29), cardRef.current],
      future: [],
    }));
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) {
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const selectedSeg =
    state.currentCard.find((s) => s.id === selectedSegId) ?? state.currentCard[0] ?? null;

  const customMatchTypes = state.customMatchTypes ?? [];

  const updateSegment = (id: string, patch: Partial<BookedSegment>) => {
    const next = state.currentCard.map((s) => {
      if (s.id !== id) return s;
      const merged = { ...s, ...patch };
      if (
        (patch.matchType && patch.matchType !== s.matchType) ||
        (patch.customMatchTypeId !== undefined && patch.customMatchTypeId !== s.customMatchTypeId)
      ) {
        const meta = resolveMatchMeta(merged, customMatchTypes);
        if (merged.participantIds.length > meta.maxParticipants) {
          merged.participantIds = merged.participantIds.slice(0, meta.maxParticipants);
          merged.winnerIds = merged.winnerIds.filter((wid) => merged.participantIds.includes(wid));
        }
      }
      return merged;
    });
    applyCardWithHistory(next);
  };

  const addSegment = (type: SegmentType) => {
    const healthy = state.roster.filter((w) => !w.injury);
    const p1 = healthy[0];
    const p2 = healthy[1];
    const id = `seg_${Date.now()}`;
    const newSeg: BookedSegment = {
      id,
      type,
      promoType: type === 'promo' ? 'contract_signing' : undefined,
      title:
        type === 'promo'
          ? `Contract Signing: ${p1?.name ?? 'Talent'}${p2 ? ` & ${p2.name}` : ''}`
          : `${p1?.name ?? 'TBD'} vs. ${p2?.name ?? 'TBD'}`,
      participantIds: [p1?.id, p2?.id].filter(Boolean) as string[],
      matchType: 'singles',
      customMatchTypeId: null,
      championshipId: null,
      storylineId: null,
      winnerIds: p1 ? [p1.id] : [],
      finish: 'clean_pin',
      roadAgentFocus: type === 'promo' ? 'storytelling' : 'balanced',
      plannedMinutes: 12,
      isMainEvent: state.currentCard.length === 0,
    };
    applyCardWithHistory([...state.currentCard, newSeg]);
    setSelectedSegId(id);
  };

  const moveSegment = (fromIdx: number, toIdx: number) => {
    if (toIdx < 0 || toIdx >= state.currentCard.length || fromIdx === toIdx) return;
    const copy = [...state.currentCard];
    const [item] = copy.splice(fromIdx, 1);
    copy.splice(toIdx, 0, item);
    const updated = copy.map((s, i) => ({ ...s, isMainEvent: i === copy.length - 1 }));
    applyCardWithHistory(updated);
  };

  const removeSegment = (id: string) => {
    const copy = state.currentCard.filter((s) => s.id !== id);
    const updated = copy.map((s, i) => ({ ...s, isMainEvent: i === copy.length - 1 }));
    applyCardWithHistory(updated);
    if (selectedSegId === id) setSelectedSegId(updated[0]?.id ?? '');
  };

  const toggleParticipant = (seg: BookedSegment, wrestlerId: string) => {
    const max =
      seg.type === 'promo'
        ? PROMO_TYPE_META[seg.promoType ?? 'in_ring_confrontation'].maxSpeakers
        : resolveMatchMeta(seg, customMatchTypes).maxParticipants;
    let nextIds: string[];
    if (seg.participantIds.includes(wrestlerId)) {
      nextIds = seg.participantIds.filter((id) => id !== wrestlerId);
    } else if (seg.participantIds.length < max) {
      nextIds = [...seg.participantIds, wrestlerId];
    } else {
      nextIds = [...seg.participantIds.slice(1), wrestlerId];
    }
    const nextWinners = seg.winnerIds.filter((id) => nextIds.includes(id));
    if (nextWinners.length === 0 && nextIds.length > 0) nextWinners.push(nextIds[0]);
    updateSegment(seg.id, { participantIds: nextIds, winnerIds: nextWinners });
  };

  const toggleWinner = (seg: BookedSegment, wrestlerId: string) => {
    const maxWinners =
      seg.type === 'match' && seg.matchType === 'six_man_tag' && !seg.customMatchTypeId
        ? 3
        : seg.type === 'match' && seg.matchType === 'tag' && !seg.customMatchTypeId
        ? 2
        : 1;
    if (maxWinners === 1) {
      updateSegment(seg.id, { winnerIds: [wrestlerId] });
      return;
    }
    if (seg.winnerIds.includes(wrestlerId)) {
      updateSegment(seg.id, { winnerIds: seg.winnerIds.filter((id) => id !== wrestlerId) });
    } else if (seg.winnerIds.length < maxWinners) {
      updateSegment(seg.id, { winnerIds: [...seg.winnerIds, wrestlerId] });
    } else {
      updateSegment(seg.id, { winnerIds: [...seg.winnerIds.slice(1), wrestlerId] });
    }
  };

  const toggleTurnWrestler = (seg: BookedSegment, wrestlerId: string) => {
    const currentTurns = seg.turnWrestlerIds ?? [];
    const nextTurns = currentTurns.includes(wrestlerId)
      ? currentTurns.filter((id) => id !== wrestlerId)
      : [...currentTurns, wrestlerId];
    updateSegment(seg.id, { turnWrestlerIds: nextTurns });
  };

  const handleSelectStipulation = (seg: BookedSegment, value: string) => {
    if (value.startsWith('custom:')) {
      const cid = value.slice('custom:'.length);
      const custom = customMatchTypes.find((c) => c.id === cid);
      updateSegment(seg.id, {
        customMatchTypeId: cid,
        plannedMinutes: custom?.sweetSpotMin ?? seg.plannedMinutes,
      });
    } else {
      updateSegment(seg.id, {
        matchType: value as MatchType,
        customMatchTypeId: null,
      });
    }
  };

  const selectedMatchValue = selectedSeg?.customMatchTypeId
    ? `custom:${selectedSeg.customMatchTypeId}`
    : selectedSeg?.matchType ?? 'singles';

  const cardPreviews = state.currentCard.map((seg) => previewSegmentResult(seg, state));
  const selectedIndex = selectedSeg
    ? state.currentCard.findIndex((s) => s.id === selectedSeg.id)
    : -1;
  const preview = selectedIndex >= 0 ? cardPreviews[selectedIndex] : null;
  const pacingReport = analyzeCardPacing(state.currentCard, cardPreviews, state.roster);
  const chemistryReport = selectedSeg
    ? analyzeSegmentChemistryAndFatigue(
        selectedSeg,
        selectedSeg.participantIds
          .map((id) => state.roster.find((w) => w.id === id))
          .filter((w): w is typeof state.roster[number] => Boolean(w)),
        state.storylines.find((s) => s.id === selectedSeg.storylineId) ?? null,
        state.chemistry,
        state.currentCard,
        {
          currentWeek: state.week,
          pairHistory: state.pairHistory,
          customMatchTypes,
          factions: state.factions,
          isPpv: show.tier === 'ppv',
        }
      )
    : null;
  const runtimePct = Math.min(100, Math.round((totalMinutes / show.targetMinutes) * 100));

  return (
    <div className="space-y-5">
      {/* Header & Runtime Bar */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="text-xs text-brand-accent-text font-semibold uppercase tracking-wider">
            {show.tier === 'ppv' ? 'Premium Live Event' : 'Weekly Television'} · Week {show.week}
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-wide text-brand-ink">
            Book {show.name}
          </h1>
          <p className="text-xs text-brand-muted">
            {show.venue} · {show.city} · Target runtime {show.targetMinutes} min
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center rounded-md border border-brand-line bg-brand-raised overflow-hidden">
            <button
              type="button"
              disabled={history.past.length === 0}
              onClick={handleUndo}
              title="Undo card edit (Ctrl+Z)"
              aria-label="Undo card edit"
              className="p-2 text-brand-body hover:text-brand-accent-text disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
            >
              <Undo2 className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              disabled={history.future.length === 0}
              onClick={handleRedo}
              title="Redo card edit (Ctrl+Y)"
              aria-label="Redo card edit"
              className="p-2 border-l border-brand-line text-brand-body hover:text-brand-accent-text disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
            >
              <Redo2 className="h-3.5 w-3.5" />
            </button>
          </div>
          <button
            type="button"
            onClick={() => setCustomMatchOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md bg-brand-raised border border-brand-line text-xs font-medium text-brand-body hover:border-brand-accent cursor-pointer whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5 text-brand-accent-text" />
            Custom Match
          </button>
          <button
            type="button"
            onClick={() => {
              pushSnapshot();
              onAutoBook();
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-brand-raised border border-brand-line text-xs font-medium text-brand-body hover:border-brand-accent-muted cursor-pointer whitespace-nowrap"
          >
            <Sparkles className="h-3.5 w-3.5 text-brand-accent-text" />
            Auto-Book Card
          </button>
          <button
            type="button"
            disabled={errors.length > 0}
            onClick={onRunShow}
            className={`inline-flex items-center gap-2 px-5 py-2 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
              errors.length > 0
                ? 'bg-brand-track text-brand-dim cursor-not-allowed'
                : 'bg-brand-accent text-brand-accent-ink hover:bg-brand-accent-hover cursor-pointer'
            }`}
          >
            <Play className="h-3.5 w-3.5 fill-current" />
            Run Live Show
          </button>
        </div>
      </div>

      {/* Runtime Progress & Validation */}
      <div className="rounded-lg border border-brand-line bg-brand-surface px-4 py-3 space-y-2">
        <div className="flex items-center justify-between text-xs">
          <span className="text-brand-muted">Broadcast Runtime Allocation</span>
          <span
            className={`font-mono-num font-medium ${
              totalMinutes > show.targetMinutes + 10
                ? 'text-[#C84654]'
                : totalMinutes >= show.targetMinutes - 15
                ? 'text-[#22A06B]'
                : 'text-brand-accent-text'
            }`}
          >
            {totalMinutes} / {show.targetMinutes} min
          </span>
        </div>
        <div className="h-1.5 w-full rounded-full bg-brand-track overflow-hidden">
          <div
            className={`h-full rounded-full transition-all ${
              totalMinutes > show.targetMinutes + 10 ? 'bg-[#C84654]' : 'bg-brand-accent'
            }`}
            style={{ width: `${runtimePct}%` }}
          />
        </div>
        {(errors.length > 0 || warnings.length > 0) && (
          <div className="pt-1 space-y-1 text-xs">
            {errors.map((err, i) => (
              <div key={`e-${i}`} className="flex items-center gap-1.5 text-[#E06C78]">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                <span>{err.message}</span>
              </div>
            ))}
            {warnings.map((warn, i) => (
              <div key={`w-${i}`} className="flex items-center gap-1.5 text-brand-accent-text">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                <span>{warn.message}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 2-Column Card Builder */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Left: Ordered Run Sheet with Drag-and-Drop + Re-roll */}
        <section className="xl:col-span-5 rounded-lg border border-brand-line bg-brand-surface overflow-hidden">
          <div className="h-1 w-full brand-top-stripe" />
          <div className="px-4 py-3 border-b border-brand-line-subtle flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-xl font-bold text-brand-ink">Run Sheet</h2>
              <div className="text-[11px] text-brand-dim">Drag rows to reorder · dice to re-roll</div>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => addSegment('match')}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-brand-raised border border-brand-line text-[11px] font-medium text-brand-body hover:border-brand-accent cursor-pointer"
              >
                <Plus className="h-3 w-3" /> Match
              </button>
              <button
                type="button"
                onClick={() => addSegment('promo')}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-brand-raised border border-brand-line text-[11px] font-medium text-brand-body hover:border-brand-accent cursor-pointer"
              >
                <Plus className="h-3 w-3" /> Promo
              </button>
            </div>
          </div>

          <ShowPacingArc
            pacing={pacingReport}
            selectedSegId={selectedSeg?.id ?? ''}
            onSelectSegment={(id) => setSelectedSegId(id)}
          />

          <div className="divide-y divide-brand-line-subtle">
            {state.currentCard.map((seg, idx) => {
              const est = cardPreviews[idx];
              const isActive = seg.id === selectedSeg?.id;
              const isMain = idx === state.currentCard.length - 1;
              const isDragTarget = dragOverIdx === idx && dragIdx !== null && dragIdx !== idx;
              const segLabel = isMain
                ? 'Main Event'
                : seg.type === 'promo'
                ? PROMO_TYPE_META[seg.promoType ?? 'in_ring_confrontation'].label
                : resolveMatchMeta(seg, customMatchTypes).label;

              return (
                <div
                  key={seg.id}
                  draggable
                  onDragStart={(e) => {
                    setDragIdx(idx);
                    e.dataTransfer.effectAllowed = 'move';
                    e.dataTransfer.setData('text/plain', String(idx));
                  }}
                  onDragOver={(e) => {
                    e.preventDefault();
                    if (dragOverIdx !== idx) setDragOverIdx(idx);
                  }}
                  onDragLeave={() => {
                    if (dragOverIdx === idx) setDragOverIdx(null);
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    const from = dragIdx ?? Number(e.dataTransfer.getData('text/plain'));
                    if (!Number.isNaN(from)) moveSegment(from, idx);
                    setDragIdx(null);
                    setDragOverIdx(null);
                  }}
                  onDragEnd={() => {
                    setDragIdx(null);
                    setDragOverIdx(null);
                  }}
                  onClick={() => setSelectedSegId(seg.id)}
                  className={`px-3 py-3 cursor-pointer transition-colors ${
                    isDragTarget ? 'border-t-2 border-t-brand-accent' : ''
                  } ${
                    dragIdx === idx
                      ? 'opacity-60 bg-brand-elevated'
                      : isActive
                      ? 'bg-brand-elevated'
                      : 'hover:bg-brand-raised/55'
                  }`}
                >
                  <div className="flex items-start gap-2">
                    <span
                      title="Drag to reorder"
                      className="mt-1 text-brand-dim hover:text-brand-body cursor-grab active:cursor-grabbing shrink-0"
                    >
                      <GripVertical className="h-4 w-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="text-[11px] text-brand-muted">
                        <span className="font-mono-num">0{idx + 1}</span> ·{' '}
                        <span className={isMain ? 'text-brand-accent-text font-medium' : ''}>
                          {segLabel}
                        </span>{' '}
                        · <span className="font-mono-num">{seg.plannedMinutes}m</span>
                      </div>
                      <div className="mt-0.5 text-sm font-medium text-brand-body truncate">
                        {seg.title}
                      </div>
                      <div className="mt-0.5 text-[11px] text-brand-dim truncate">
                        Est. <span className="font-mono-num text-brand-accent-text">{est.stars.toFixed(2)}★</span> · Heat{' '}
                        <span className="font-mono-num">{est.crowdHeat}</span>
                        {est.isStale && <span className="ml-2 text-[#E06C78] font-medium">· Stale</span>}
                        {est.isBlowoff && <span className="ml-2 text-brand-accent-text font-medium">· Blowoff</span>}
                      </div>
                    </div>
                    <div className="flex items-center gap-0.5 shrink-0" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        title="Keep wrestlers & storyline, re-roll setup"
                        aria-label={`Re-roll setup for ${seg.title}`}
                        onClick={() => {
                          pushSnapshot();
                          onRandomizeSegment(seg.id, 'keep_core');
                        }}
                        className="p-1 text-brand-muted hover:text-[#22A06B] cursor-pointer"
                      >
                        <Shuffle className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        title="Randomize full segment & wrestlers"
                        aria-label={`Randomize ${seg.title}`}
                        onClick={() => {
                          pushSnapshot();
                          onRandomizeSegment(seg.id, 'full');
                        }}
                        className="p-1 text-brand-muted hover:text-brand-accent-text cursor-pointer"
                      >
                        <Dices className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Move ${seg.title} up`}
                        disabled={idx === 0}
                        onClick={() => moveSegment(idx, idx - 1)}
                        className="p-1 text-brand-muted hover:text-brand-ink disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Move ${seg.title} down`}
                        disabled={idx === state.currentCard.length - 1}
                        onClick={() => moveSegment(idx, idx + 1)}
                        className="p-1 text-brand-muted hover:text-brand-ink disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Remove ${seg.title}`}
                        onClick={() => removeSegment(seg.id)}
                        className="p-1 text-brand-muted hover:text-[#C84654] cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Right: Matchup Poster + Segment Editor */}
        {selectedSeg && (
          <section className="xl:col-span-7 rounded-lg border border-brand-line bg-brand-surface p-5 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-brand-line-subtle">
              <div>
                <div className="text-xs text-brand-muted">
                  {selectedSeg.type === 'promo' ? 'Promo Segment' : 'Match Booking Sheet'}
                </div>
                <h2 className="font-display text-2xl font-bold text-brand-ink">
                  Segment Editor
                </h2>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  title="Keep exact same wrestlers & storyline; re-roll stipulation, finish, winner & focus"
                  onClick={() => {
                    pushSnapshot();
                    onRandomizeSegment(selectedSeg.id, 'keep_core');
                  }}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-brand-raised border border-brand-line text-xs font-medium text-brand-body hover:border-[#22A06B] cursor-pointer"
                >
                  <Shuffle className="h-3.5 w-3.5 text-[#22A06B]" />
                  Re-roll Setup
                </button>
                <button
                  type="button"
                  title="Randomize entire segment including wrestlers"
                  onClick={() => {
                    pushSnapshot();
                    onRandomizeSegment(selectedSeg.id, 'full');
                  }}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-brand-raised border border-brand-line text-xs font-medium text-brand-body hover:border-brand-accent cursor-pointer"
                >
                  <Dices className="h-3.5 w-3.5 text-brand-accent-text" />
                  Re-roll All
                </button>
                {preview && (
                  <div className="text-right font-mono-num">
                    <div className="text-xl font-semibold text-brand-accent-text">
                      Est. {preview.stars.toFixed(2)}★
                    </div>
                    <div className="text-[11px] text-brand-muted">
                      Heat {preview.crowdHeat}/100
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Graphic Head-to-Head Matchup Poster */}
            <MatchupPoster
              segment={selectedSeg}
              state={state}
              isStale={preview?.isStale}
              isBlowoff={preview?.isBlowoff}
              projectedStars={preview?.stars}
              projectedHeat={preview?.crowdHeat}
            />

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <label className="md:col-span-2 text-xs text-brand-muted">
                Segment Title
                <input
                  type="text"
                  value={selectedSeg.title}
                  onChange={(e) => updateSegment(selectedSeg.id, { title: e.target.value })}
                  className="mt-1 w-full px-3 py-2 rounded-md bg-brand-raised border border-brand-line text-sm text-brand-body"
                />
              </label>

              <label className="text-xs text-brand-muted">
                Runtime (Minutes)
                <input
                  type="number"
                  min={4}
                  max={60}
                  value={selectedSeg.plannedMinutes}
                  onChange={(e) =>
                    updateSegment(selectedSeg.id, {
                      plannedMinutes: Math.max(4, Math.min(60, Number(e.target.value) || 8)),
                    })
                  }
                  className="mt-1 w-full px-3 py-2 rounded-md bg-brand-raised border border-brand-line font-mono-num text-sm text-brand-body"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <label className="text-xs text-brand-muted">
                Type
                <select
                  value={selectedSeg.type}
                  onChange={(e) => {
                    const nextType = e.target.value as SegmentType;
                    updateSegment(selectedSeg.id, {
                      type: nextType,
                      promoType: nextType === 'promo' ? selectedSeg.promoType ?? 'in_ring_confrontation' : undefined,
                    });
                  }}
                  className="mt-1 w-full px-2.5 py-2 rounded-md bg-brand-raised border border-brand-line text-xs text-brand-body"
                >
                  <option value="match">Match</option>
                  <option value="promo">Promo / Segment</option>
                </select>
              </label>

              {selectedSeg.type === 'match' ? (
                <label className="text-xs text-brand-muted">
                  Match Stipulation ({Object.keys(MATCH_TYPE_META).length + customMatchTypes.length})
                  <select
                    value={selectedMatchValue}
                    onChange={(e) => handleSelectStipulation(selectedSeg, e.target.value)}
                    className="mt-1 w-full px-2.5 py-2 rounded-md bg-brand-raised border border-brand-line text-xs text-brand-body"
                  >
                    <optgroup label="Standard & Specialty">
                      {Object.entries(MATCH_TYPE_META).map(([k, v]) => (
                        <option key={k} value={k}>
                          {v.label} ({v.minParticipants === v.maxParticipants ? v.minParticipants : `${v.minParticipants}-${v.maxParticipants}`})
                        </option>
                      ))}
                    </optgroup>
                    {customMatchTypes.length > 0 && (
                      <optgroup label="Custom Templates">
                        {customMatchTypes.map((c) => (
                          <option key={c.id} value={`custom:${c.id}`}>
                            {c.label} ({c.minParticipants})
                          </option>
                        ))}
                      </optgroup>
                    )}
                  </select>
                </label>
              ) : (
                <label className="text-xs text-brand-muted">
                  Promo Format ({Object.keys(PROMO_TYPE_META).length})
                  <select
                    value={selectedSeg.promoType ?? 'in_ring_confrontation'}
                    onChange={(e) => {
                      const promoType = e.target.value as PromoType;
                      const meta = PROMO_TYPE_META[promoType];
                      const trimmed = selectedSeg.participantIds.slice(0, meta.maxSpeakers);
                      updateSegment(selectedSeg.id, {
                        promoType,
                        participantIds: trimmed,
                        winnerIds: selectedSeg.winnerIds.filter((id) => trimmed.includes(id)),
                        plannedMinutes: meta.sweetSpotMin,
                      });
                    }}
                    className="mt-1 w-full px-2.5 py-2 rounded-md bg-brand-raised border border-brand-line text-xs text-brand-body"
                  >
                    {Object.entries(PROMO_TYPE_META).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v.label}
                      </option>
                    ))}
                  </select>
                </label>
              )}

              <label className="text-xs text-brand-muted">
                Storyline Tie-In
                <select
                  value={selectedSeg.storylineId ?? ''}
                  onChange={(e) => {
                    const nextStoryId = e.target.value || null;
                    updateSegment(selectedSeg.id, {
                      storylineId: nextStoryId,
                      ...(nextStoryId ? {} : { isBlowoff: false }),
                    });
                  }}
                  className="mt-1 w-full px-2.5 py-2 rounded-md bg-brand-raised border border-brand-line text-xs text-brand-body"
                >
                  <option value="">None (Standalone)</option>
                  {state.storylines
                    .filter((s) => s.active)
                    .map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.title} (Heat {s.heat})
                      </option>
                    ))}
                </select>
              </label>
            </div>

            {selectedSeg.type === 'match' && (() => {
              const otherTvTitleSeg =
                show.tier === 'tv'
                  ? state.currentCard.find(
                      (s) => s.id !== selectedSeg.id && s.type === 'match' && Boolean(s.championshipId)
                    )
                  : undefined;
              const selectedChamp = state.championships.find((c) => c.id === selectedSeg.championshipId);
              const needsMainEventMove =
                show.tier === 'tv' &&
                Boolean(selectedChamp && !isWorldChampionship(selectedChamp)) &&
                !selectedSeg.isMainEvent;
              const linkedStory = state.storylines.find((s) => s.id === selectedSeg.storylineId) ?? null;
              const blowoffCheck = checkBlowoffEligibility(selectedSeg, linkedStory, state.roster);

              return (
                <div className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <label className="text-xs text-brand-muted">
                      Championship {show.tier === 'tv' ? '(Max 1 TV Midcard/Tag)' : '(PLE Multi-Title)'}
                      <select
                        value={selectedSeg.championshipId ?? ''}
                        onChange={(e) => {
                          const cid = e.target.value || null;
                          updateSegment(selectedSeg.id, {
                            championshipId: cid,
                            ...(cid ? { isContenderMatch: false, contenderChampionshipId: null } : {}),
                          });
                        }}
                        className="mt-1 w-full px-2.5 py-2 rounded-md bg-brand-raised border border-brand-line text-xs text-brand-body"
                      >
                        <option value="">Non-Title</option>
                        {state.championships.map((c) => {
                          const blockedWorldTv = show.tier === 'tv' && isWorldChampionship(c);
                          const blockedTvCap =
                            show.tier === 'tv' && Boolean(otherTvTitleSeg) && selectedSeg.championshipId !== c.id;
                          const isDisabled = blockedWorldTv || blockedTvCap;
                          return (
                            <option key={c.id} value={c.id} disabled={isDisabled}>
                              {c.name}
                              {blockedWorldTv
                                ? ' (PLE Only)'
                                : blockedTvCap
                                ? ' (1 TV Title Booked)'
                                : ''}
                            </option>
                          );
                        })}
                      </select>
                    </label>

                    <label className="text-xs text-brand-muted">
                      Booked Finish
                      <select
                        value={selectedSeg.finish}
                        onChange={(e) =>
                          updateSegment(selectedSeg.id, { finish: e.target.value as FinishType })
                        }
                        className="mt-1 w-full px-2.5 py-2 rounded-md bg-brand-raised border border-brand-line text-xs text-brand-body"
                      >
                        {Object.entries(FINISH_META).map(([k, v]) => (
                          <option key={k} value={k}>
                            {v.label}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="text-xs text-brand-muted">
                      Road Agent Focus
                      <select
                        value={selectedSeg.roadAgentFocus}
                        onChange={(e) =>
                          updateSegment(selectedSeg.id, {
                            roadAgentFocus: e.target.value as RoadAgentFocus,
                          })
                        }
                        className="mt-1 w-full px-2.5 py-2 rounded-md bg-brand-raised border border-brand-line text-xs text-brand-body"
                      >
                        {Object.entries(ROAD_AGENT_META).map(([k, v]) => (
                          <option key={k} value={k}>
                            {v.label}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>

                  {needsMainEventMove && (
                    <div className="rounded-md bg-brand-sidebar border border-brand-accent/50 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="text-brand-body">
                        Weekly TV title defenses carry extra prestige in the Main Event (-3.5 rating drag in the undercard).
                      </span>
                      <button
                        type="button"
                        onClick={() => moveSegment(selectedIndex, state.currentCard.length - 1)}
                        className="px-3 py-1 rounded bg-brand-accent text-brand-accent-ink font-semibold hover:bg-brand-accent-hover cursor-pointer shrink-0"
                      >
                        Move to Main Event
                      </button>
                    </div>
                  )}

                  {linkedStory && (
                    <div className="rounded-md bg-brand-sidebar border border-brand-line-subtle px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
                      <label
                        className={`inline-flex items-center gap-2 font-medium ${
                          blowoffCheck.eligible || selectedSeg.isBlowoff
                            ? 'text-brand-body cursor-pointer'
                            : 'text-brand-dim cursor-not-allowed'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={Boolean(selectedSeg.isBlowoff)}
                          disabled={!blowoffCheck.eligible && !selectedSeg.isBlowoff}
                          onChange={(e) =>
                            updateSegment(selectedSeg.id, { isBlowoff: e.target.checked })
                          }
                          className="accent-brand-accent"
                        />
                        <span>Feud Blowoff Match (Direct Rivalry Payoff)</span>
                      </label>
                      <span
                        className={`text-[11px] ${
                          blowoffCheck.eligible ? 'text-[#22A06B]' : 'text-brand-muted'
                        }`}
                      >
                        {blowoffCheck.eligible
                          ? 'Direct face-off verified · Heat 75+ ready'
                          : blowoffCheck.reason}
                      </span>
                    </div>
                  )}
                </div>
              );
            })()}

            {selectedSeg.type === 'match' && !selectedSeg.championshipId && (
              <div className="rounded-md bg-brand-sidebar border border-brand-line-subtle px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
                <label className="inline-flex items-center gap-2 text-brand-body font-medium cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(selectedSeg.isContenderMatch)}
                    onChange={(e) =>
                      updateSegment(selectedSeg.id, {
                        isContenderMatch: e.target.checked,
                        contenderChampionshipId: e.target.checked
                          ? selectedSeg.contenderChampionshipId ?? state.championships[0]?.id ?? null
                          : null,
                      })
                    }
                    className="accent-brand-accent"
                  />
                  <span>#1 Contender Match (Winner earns Title Shot)</span>
                </label>
                {selectedSeg.isContenderMatch && (
                  <select
                    aria-label="Target championship for #1 Contender Match"
                    value={selectedSeg.contenderChampionshipId ?? state.championships[0]?.id ?? ''}
                    onChange={(e) =>
                      updateSegment(selectedSeg.id, { contenderChampionshipId: e.target.value || null })
                    }
                    className="px-2.5 py-1 rounded bg-brand-raised border border-brand-line text-xs text-brand-body"
                  >
                    {state.championships.map((c) => (
                      <option key={c.id} value={c.id}>
                        For {c.name}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            )}

            {selectedSeg.type === 'match' &&
              selectedSeg.championshipId &&
              (state.contenderShots ?? []).some(
                (shot) =>
                  shot.championshipId === selectedSeg.championshipId &&
                  selectedSeg.participantIds.includes(shot.wrestlerId)
              ) && (
                <div className="rounded-md bg-brand-elevated/70 border border-brand-accent/60 px-3.5 py-2 text-xs text-brand-accent-text font-medium">
                  Earned #1 Contender Title Shot active in this match (+3.8 rating &amp; +10 heat bonus).
                </div>
              )}

            {selectedSeg.type === 'promo' && (() => {
              const pMeta = PROMO_TYPE_META[selectedSeg.promoType ?? 'in_ring_confrontation'];
              return (
                <div className="rounded-md bg-brand-sidebar border border-brand-line-subtle px-3.5 py-2.5 text-xs flex flex-wrap items-center justify-between gap-2">
                  <span className="text-brand-body">{pMeta.shortDesc}</span>
                  <span className="font-mono-num text-brand-accent-text">
                    Sweet spot {pMeta.sweetSpotMin}m · {pMeta.minSpeakers === pMeta.maxSpeakers ? pMeta.minSpeakers : `${pMeta.minSpeakers}-${pMeta.maxSpeakers}`} speakers
                  </span>
                </div>
              );
            })()}

            {/* Participants Picker */}
            <div>
              {(() => {
                const matchGenderLock =
                  selectedSeg.type === 'match' && selectedSeg.participantIds.length > 0
                    ? state.roster.find((r) => r.id === selectedSeg.participantIds[0])?.gender ?? 'male'
                    : null;
                const filteredRoster = state.roster.filter(
                  (w) => divisionFilter === 'all' || (w.gender ?? 'male') === divisionFilter
                );

                return (
                  <>
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                      <div className="text-xs text-brand-muted">
                        Select Participants ({selectedSeg.participantIds.length} /{' '}
                        {selectedSeg.type === 'promo'
                          ? PROMO_TYPE_META[selectedSeg.promoType ?? 'in_ring_confrontation'].maxSpeakers
                          : resolveMatchMeta(selectedSeg, customMatchTypes).maxParticipants}{' '}
                        chosen
                        {matchGenderLock
                          ? ` · Locked to ${matchGenderLock === 'female' ? 'Women’s' : 'Men’s'} Division`
                          : ' · injured talent flagged'}
                        )
                      </div>
                      <div className="inline-flex items-center p-0.5 rounded-md bg-brand-sidebar border border-brand-line">
                        {(['all', 'male', 'female'] as const).map((div) => (
                          <button
                            key={div}
                            type="button"
                            onClick={() => setDivisionFilter(div)}
                            className={`px-2 py-0.5 text-[11px] rounded transition-colors cursor-pointer ${
                              divisionFilter === div
                                ? 'bg-brand-elevated text-brand-accent-text font-medium'
                                : 'text-brand-muted hover:text-brand-body'
                            }`}
                          >
                            {div === 'all' ? 'All' : div === 'male' ? 'Men' : 'Women'}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {filteredRoster.map((w) => {
                        const picked = selectedSeg.participantIds.includes(w.id);
                        const wGender = w.gender ?? 'male';
                        const crossGenderBlocked =
                          selectedSeg.type === 'match' &&
                          !picked &&
                          matchGenderLock !== null &&
                          wGender !== matchGenderLock;

                        return (
                          <button
                            key={w.id}
                            type="button"
                            disabled={crossGenderBlocked}
                            title={crossGenderBlocked ? 'Cross-gender matches disabled' : undefined}
                            onClick={() => toggleParticipant(selectedSeg, w.id)}
                            className={`px-2.5 py-2 rounded-md border text-left text-xs transition-colors ${
                              picked
                                ? 'bg-brand-elevated border-brand-accent text-brand-ink cursor-pointer'
                                : crossGenderBlocked
                                ? 'bg-brand-canvas border-brand-line-subtle text-brand-dim opacity-55 cursor-not-allowed'
                                : w.injury
                                ? 'bg-[#1A1316] border-[#402328] text-[#8C6A70] cursor-pointer'
                                : 'bg-brand-raised border-brand-line text-brand-muted hover:border-brand-accent-muted cursor-pointer'
                            }`}
                          >
                            <div className="font-medium truncate flex items-center justify-between gap-1">
                              <span className="truncate">{w.name}</span>
                              {(w.consecutiveMatchWeeks ?? 0) >= 4 && (
                                <span
                                  title={`Wrestled ${w.consecutiveMatchWeeks} consecutive weeks — crowd overexposure risk`}
                                  className="text-[10px] font-mono-num text-[#E06C78] shrink-0"
                                >
                                  {w.consecutiveMatchWeeks}w TV
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] font-mono-num text-brand-dim truncate">
                              {crossGenderBlocked
                                ? 'Cross-gender matches disabled'
                                : w.injury
                                ? `Injured (${w.injury.weeksRemaining}w)`
                                : `${w.alignment === 'face' ? 'F' : 'H'} · Pop ${w.popularity} · Fit ${w.condition}%`}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </>
                );
              })()}
            </div>

            {/* Booked Winner, Live Alignment Turn & Briefcase Cash-In */}
            {selectedSeg.participantIds.length > 0 && (
              <div className="pt-3 border-t border-brand-line-subtle space-y-4">
                <div>
                  <div className="text-xs text-brand-muted mb-2">
                    {selectedSeg.type === 'promo'
                      ? 'Gets the Upper Hand'
                      : selectedSeg.matchType === 'six_man_tag' && !selectedSeg.customMatchTypeId
                      ? 'Booked Winning Trio (pick 3)'
                      : selectedSeg.matchType === 'tag' && !selectedSeg.customMatchTypeId
                      ? 'Booked Winning Team (pick 2)'
                      : 'Booked Winner'}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {selectedSeg.participantIds.map((pid) => {
                      const w = state.roster.find((r) => r.id === pid);
                      if (!w) return null;
                      const won = selectedSeg.winnerIds.includes(pid);
                      return (
                        <button
                          key={pid}
                          type="button"
                          onClick={() => toggleWinner(selectedSeg, pid)}
                          className={`px-3 py-1.5 rounded-md border text-xs font-medium cursor-pointer transition-colors ${
                            won
                              ? 'bg-brand-accent border-brand-accent text-brand-accent-ink'
                              : 'bg-brand-raised border-brand-line text-brand-body hover:border-brand-accent'
                          }`}
                        >
                          {w.name}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-brand-line-subtle">
                  <div>
                    <div className="text-xs text-brand-muted mb-1.5">
                      Post-Segment Alignment Turn (Optional Twist)
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {selectedSeg.participantIds.map((pid) => {
                        const w = state.roster.find((r) => r.id === pid);
                        if (!w) return null;
                        const turning = (selectedSeg.turnWrestlerIds ?? []).includes(pid);
                        const nextAlign = w.alignment === 'face' ? 'Heel' : 'Face';
                        return (
                          <button
                            key={`turn-${pid}`}
                            type="button"
                            onClick={() => toggleTurnWrestler(selectedSeg, pid)}
                            className={`px-2.5 py-1 rounded-md border text-[11px] font-medium cursor-pointer transition-colors ${
                              turning
                                ? 'bg-[#C84654]/20 border-[#C84654] text-brand-ink'
                                : 'bg-brand-sidebar border-brand-line text-brand-muted hover:text-brand-body hover:border-brand-accent-muted'
                            }`}
                          >
                            {w.name} → Turn {nextAlign}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {selectedSeg.type === 'match' &&
                    selectedSeg.championshipId &&
                    (state.briefcases ?? []).some(
                      (b) => b.holderId && selectedSeg.participantIds.includes(b.holderId)
                    ) && (
                      <label className="inline-flex items-center gap-2 text-xs text-brand-accent-text font-medium cursor-pointer">
                        <input
                          type="checkbox"
                          checked={Boolean(selectedSeg.isCashIn)}
                          onChange={(e) =>
                            updateSegment(selectedSeg.id, { isCashIn: e.target.checked })
                          }
                          className="accent-brand-accent"
                        />
                        Official Briefcase Cash-In Match
                      </label>
                    )}
                </div>
              </div>
            )}

            {/* Agent Preview Notes */}
            {preview && preview.notes.length > 0 && (
              <div className="pt-3 border-t border-brand-line-subtle">
                <div className="text-[11px] uppercase tracking-wider text-brand-dim mb-1.5">
                  Road Agent Scouting Notes
                </div>
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-brand-muted">
                  {preview.notes.map((n, i) => {
                    const isWarn = n.toLowerCase().includes('stale');
                    const isPayoff = n.toLowerCase().includes('blowoff') || n.toLowerCase().includes('grudge');
                    return (
                      <span
                        key={i}
                        className={`inline-flex items-center gap-2.5 ${
                          isWarn ? 'text-[#E06C78]' : isPayoff ? 'text-brand-accent-text font-medium' : ''
                        }`}
                      >
                        {i > 0 && (
                          <span aria-hidden="true" className="text-brand-line">
                            ·
                          </span>
                        )}
                        {n}
                      </span>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Chemistry & Fatigue Diagnostic Report */}
            {chemistryReport && <ChemistryFatiguePanel report={chemistryReport} />}

            {/* Star-Rating Factor Breakdown */}
            {preview && preview.ratingBreakdown && preview.ratingBreakdown.length > 0 && (
              <div className="pt-3 border-t border-brand-line-subtle">
                <div className="text-[11px] uppercase tracking-wider text-brand-dim mb-2">
                  Projected Rating Breakdown
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-1.5 text-xs">
                  {preview.ratingBreakdown.map((factor, idx) => (
                    <div key={`${factor.label}-${idx}`} className="flex items-center justify-between gap-2">
                      <span className="text-brand-muted truncate">{factor.label}</span>
                      <span
                        className={`font-mono-num shrink-0 font-medium ${
                          factor.tone === 'pos'
                            ? 'text-[#22A06B]'
                            : factor.tone === 'neg'
                            ? 'text-[#E06C78]'
                            : 'text-brand-body'
                        }`}
                      >
                        {factor.tone === 'pos' ? '+' : ''}
                        {factor.delta.toFixed(1)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>
        )}
      </div>

      <CreateMatchTypeModal
        open={customMatchOpen}
        onClose={() => setCustomMatchOpen(false)}
        onSubmit={(input) => {
          const res = onCreateMatchType(input);
          if (res.ok && res.created && selectedSeg && selectedSeg.type === 'match') {
            updateSegment(selectedSeg.id, {
              customMatchTypeId: res.created.id,
              plannedMinutes: res.created.sweetSpotMin,
            });
          }
          return res;
        }}
      />
    </div>
  );
}
