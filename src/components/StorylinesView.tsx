import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  Calendar,
  Flame,
  Plus,
  Sparkles,
  Swords,
  Zap,
} from 'lucide-react';
import { STORYLINE_TEMPLATES, StorylineTemplate } from '../game/catalog';
import { getCurrentShow, getStorylineStatus } from '../game/engine';
import { computeDynamicRivalryStart, getStorylineSuggestions } from '../game/history';
import { GameState, StorylineArchetype, StorylineTwistType } from '../game/types';
import { WrestlerAvatar } from './WrestlerAvatar';

interface StorylinesViewProps {
  state: GameState;
  onCreate: (
    title: string,
    summary: string,
    participantIds: string[],
    weeks: number,
    archetype?: StorylineArchetype
  ) => { ok: boolean; message: string };
  onEnd: (storylineId: string) => void;
  onApplyTwist?: (
    storylineId: string,
    twist: StorylineTwistType,
    extraWrestlerId?: string
  ) => { ok: boolean; message: string };
  onBookSegment?: (storylineId: string, asBlowoff: boolean) => { ok: boolean; message: string };
  onToggleExtendedRun?: (storylineId: string, extended: boolean) => void;
  onSelectWrestler?: (wrestlerId: string) => void;
}

const ARC_STAGES = ['Spark', 'Escalation', 'Boiling Point', 'Blowoff'] as const;

export function StorylinesView({
  state,
  onCreate,
  onEnd,
  onApplyTwist,
  onBookSegment,
  onToggleExtendedRun,
  onSelectWrestler,
}: StorylinesViewProps) {
  const [showForm, setShowForm] = useState(false);
  const [selectedArchetype, setSelectedArchetype] = useState<StorylineArchetype>('championship_chase');
  const [title, setTitle] = useState('');
  const [summary, setSummary] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [weeks, setWeeks] = useState('6');
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  // Creative Twist drawer state (tracks which storyline card has the twist picker open)
  const [twistStoryId, setTwistStoryId] = useState<string | null>(null);
  const [thirdRivalId, setThirdRivalId] = useState<string>('');

  const active = state.storylines.filter((s) => s.active);
  const archived = state.storylines.filter((s) => !s.active);
  const currentShow = getCurrentShow(state);
  const nextPle = state.calendar.find((c) => c.week >= state.week && c.tier === 'ppv');

  const suggestions = useMemo(() => getStorylineSuggestions(state), [state]);

  const statusMap = useMemo(() => {
    const map = new Map<string, ReturnType<typeof getStorylineStatus>>();
    for (const st of active) {
      map.set(st.id, getStorylineStatus(st, state.week));
    }
    return map;
  }, [active, state.week]);

  const blowoffReadyCount = active.filter((s) => statusMap.get(s.id)?.blowoffReady).length;
  const staleCount = active.filter((s) => statusMap.get(s.id)?.isStale).length;

  const dynamicPreview = useMemo(() => {
    if (selectedIds.length < 2) return null;
    return computeDynamicRivalryStart(state.pairHistory, state.chemistry, selectedIds, selectedArchetype);
  }, [state.pairHistory, state.chemistry, selectedIds, selectedArchetype]);

  const toggleParticipant = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : prev.length < 4 ? [...prev, id] : prev
    );
  };

  const applyTemplate = (tpl: StorylineTemplate) => {
    setSelectedArchetype(tpl.id);
    setWeeks(String(tpl.suggestedWeeks));
    setSummary(tpl.defaultSummary);
    if (!title.trim()) {
      setTitle(tpl.label);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = onCreate(title, summary, selectedIds, Number(weeks), selectedArchetype);
    setFeedback({ ok: res.ok, text: res.message });
    if (res.ok) {
      setTitle('');
      setSummary('');
      setSelectedIds([]);
      setWeeks('6');
      setShowForm(false);
    }
  };

  const intensityText = (lvl: 1 | 2 | 3) =>
    lvl === 3 ? 'Blood Feud' : lvl === 2 ? 'Heated' : 'Simmering';

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="text-xs font-semibold uppercase tracking-wider text-brand-accent-text">
            Creative Command Room
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-wide text-brand-ink">
            Storylines &amp; Rivalries
          </h1>
          <p className="mt-0.5 text-xs text-brand-muted">
            Build heat to 75+ to unlock direct-clash blowoffs, trigger twists to keep long feuds fresh, and avoid stale overstays.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowForm((s) => !s)}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-brand-accent text-brand-accent-ink text-xs font-semibold hover:bg-brand-accent-hover transition-colors cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          {showForm ? 'Cancel' : 'New Storyline'}
        </button>
      </div>

      {/* 4-Metric Command Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-lg border border-brand-line bg-brand-surface px-4 py-3">
          <div className="text-[11px] uppercase tracking-wider text-brand-dim">Active Feuds</div>
          <div className="mt-1 font-mono-num text-2xl font-bold text-brand-ink">{active.length}</div>
          <div className="text-[11px] text-brand-muted">On-air programs</div>
        </div>
        <div className="rounded-lg border border-brand-line bg-brand-surface px-4 py-3">
          <div className="text-[11px] uppercase tracking-wider text-brand-dim">Blowoff Ready</div>
          <div className="mt-1 font-mono-num text-2xl font-bold text-[#22A06B]">{blowoffReadyCount}</div>
          <div className="text-[11px] text-brand-muted">Heat 75+ &amp; 2+ segments</div>
        </div>
        <div className="rounded-lg border border-brand-line bg-brand-surface px-4 py-3">
          <div className="text-[11px] uppercase tracking-wider text-brand-dim">Staleness Alerts</div>
          <div
            className={`mt-1 font-mono-num text-2xl font-bold ${
              staleCount > 0 ? 'text-[#E06C78]' : 'text-brand-ink'
            }`}
          >
            {staleCount}
          </div>
          <div className="text-[11px] text-brand-muted">
            {staleCount > 0 ? 'Needs blowoff or twist' : 'All rivalries fresh'}
          </div>
        </div>
        <div className="rounded-lg border border-brand-line bg-brand-surface px-4 py-3">
          <div className="text-[11px] uppercase tracking-wider text-brand-dim">Next PLE Stage</div>
          <div className="mt-1 text-base font-display font-bold text-brand-accent-text truncate">
            {nextPle ? nextPle.name : currentShow.name}
          </div>
          <div className="text-[11px] font-mono-num text-brand-muted">
            {nextPle
              ? nextPle.week === state.week
                ? 'This Week (PLE Live)'
                : `Week ${nextPle.week} (${nextPle.week - state.week}w away)`
              : `Week ${state.week}`}
          </div>
        </div>
      </div>

      {feedback && (
        <div
          className={`rounded-md border px-3.5 py-2 text-xs ${
            feedback.ok
              ? 'border-[#22A06B]/40 bg-[#22A06B]/10 text-[#22A06B]'
              : 'border-[#C84654]/40 bg-[#C84654]/10 text-[#E06C78]'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* New Storyline Creator */}
      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="rounded-lg border border-brand-line bg-brand-surface p-5 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-xl font-bold text-brand-ink">Launch New Rivalry</h2>
            <span className="text-xs text-brand-muted">
              {STORYLINE_TEMPLATES.length} storyline templates available
            </span>
          </div>

          <div>
            <div className="text-xs text-brand-muted mb-2">Choose Storyline Archetype</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {STORYLINE_TEMPLATES.map((tpl) => {
                const isActive = selectedArchetype === tpl.id;
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => applyTemplate(tpl)}
                    className={`px-3 py-2.5 rounded-md border text-left transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-brand-elevated border-brand-accent text-brand-ink'
                        : 'bg-brand-raised border-brand-line text-brand-body hover:border-brand-accent-muted'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold truncate">{tpl.label}</span>
                      <span className="font-mono-num text-[10px] text-brand-accent-text shrink-0">
                        Base {tpl.startingHeat}
                      </span>
                    </div>
                    <div className="text-[11px] text-brand-muted mt-0.5 truncate">{tpl.tagline}</div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <label className="text-xs text-brand-muted md:col-span-2">
              Storyline Title
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Battle for the Main Event"
                className="mt-1 w-full px-3 py-2 rounded-md bg-brand-raised border border-brand-line text-sm text-brand-body"
              />
            </label>
            <label className="text-xs text-brand-muted">
              Weeks to Blowoff
              <input
                type="number"
                min={2}
                max={16}
                value={weeks}
                onChange={(e) => setWeeks(e.target.value)}
                className="mt-1 w-full px-3 py-2 rounded-md bg-brand-raised border border-brand-line font-mono-num text-sm text-brand-body"
              />
            </label>
          </div>
          <label className="block text-xs text-brand-muted">
            Creative Premise
            <input
              type="text"
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="What sparks the tension between these competitors?"
              className="mt-1 w-full px-3 py-2 rounded-md bg-brand-raised border border-brand-line text-sm text-brand-body"
            />
          </label>
          <div>
            <div className="text-xs text-brand-muted mb-2">
              Select 2–4 Participants ({selectedIds.length} chosen)
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
              {state.roster.map((w) => {
                const picked = selectedIds.includes(w.id);
                return (
                  <button
                    key={w.id}
                    type="button"
                    onClick={() => toggleParticipant(w.id)}
                    className={`px-3 py-2 rounded-md border text-left text-xs transition-colors cursor-pointer ${
                      picked
                        ? 'bg-brand-elevated border-brand-accent text-brand-ink'
                        : 'bg-brand-raised border-brand-line text-brand-muted hover:border-brand-accent-muted'
                    }`}
                  >
                    <div className="font-medium truncate">{w.name}</div>
                    <div className="text-[11px] text-brand-dim">
                      {w.alignment === 'face' ? 'Face' : 'Heel'} · Pop {w.popularity}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {dynamicPreview && (
            <div className="rounded-md bg-brand-sidebar border border-brand-line px-4 py-3 flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-[11px] uppercase tracking-wider text-brand-dim">
                  Dynamic Starting Intensity
                </div>
                <div className="mt-0.5 text-xs text-brand-body">{dynamicPreview.reason}</div>
              </div>
              <div className="text-right font-mono-num shrink-0">
                <div className="text-lg font-semibold text-brand-accent-text">
                  Heat {dynamicPreview.startingHeat}
                </div>
                <div className="text-[11px] text-brand-muted">
                  {intensityText(dynamicPreview.intensity)}
                  {dynamicPreview.tension !== 0 &&
                    ` · Tension ${dynamicPreview.tension > 0 ? '+' : ''}${dynamicPreview.tension}`}
                </div>
              </div>
            </div>
          )}

          <div className="flex justify-end">
            <button
              type="submit"
              className="px-5 py-2 rounded-md bg-brand-accent text-brand-accent-ink text-xs font-semibold hover:bg-brand-accent-hover cursor-pointer"
            >
              Start Storyline
            </button>
          </div>
        </form>
      )}

      {/* Active Feud Command Cards */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        {active.map((story) => {
          const status = statusMap.get(story.id) ?? getStorylineStatus(story, state.week);
          const participants = story.participantIds
            .map((id) => state.roster.find((w) => w.id === id))
            .filter((w): w is typeof state.roster[number] => Boolean(w));
          const weeksLeft = story.targetBlowoffWeek - state.week;
          const dom = story.dominance ?? {};
          const isTwistOpen = twistStoryId === story.id;
          const leadGender = participants[0]?.gender ?? 'male';
          const twistCandidates = state.roster.filter(
            (w) =>
              !w.injury &&
              !story.participantIds.includes(w.id) &&
              (w.gender ?? 'male') === leadGender
          );
          const tplLabel = story.archetype
            ? STORYLINE_TEMPLATES.find((t) => t.id === story.archetype)?.label
            : null;

          return (
            <article
              key={story.id}
              className="rounded-lg border border-brand-line bg-brand-surface overflow-hidden flex flex-col justify-between"
            >
              <div className="p-5 space-y-4">
                {/* Top Meta & Heat Score */}
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-[11px] text-brand-muted">
                      {tplLabel ? `${tplLabel} · ` : ''}
                      {intensityText(story.intensity)} ·{' '}
                      <span className="font-mono-num">{story.segmentsRun}</span> segs ·{' '}
                      {weeksLeft > 0 ? `Target Wk ${story.targetBlowoffWeek} (${weeksLeft}w)` : 'Target Reached'}
                    </div>
                    <h2 className="mt-0.5 font-display text-2xl font-bold tracking-wide text-brand-ink truncate">
                      {story.title}
                    </h2>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="inline-flex items-center gap-1 font-mono-num text-lg font-bold text-brand-accent-text">
                      <Flame className="h-4 w-4" />
                      {story.heat}
                    </div>
                    <div
                      className={`text-[11px] font-medium ${
                        status.isStale
                          ? 'text-[#E06C78]'
                          : status.blowoffReady
                          ? 'text-[#22A06B]'
                          : 'text-brand-muted'
                      }`}
                    >
                      {status.stageLabel}
                    </div>
                  </div>
                </div>

                {/* Participant Matchup Strip with Dominance Scores (clickable to open 3D Profile!) */}
                <div className="rounded-md border border-brand-line-subtle bg-brand-sidebar p-3 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2.5">
                    {participants.map((w, idx) => (
                      <div key={w.id} className="inline-flex items-center gap-2">
                        {idx > 0 && <span className="text-[10px] uppercase text-brand-dim font-semibold">vs</span>}
                        <button
                          type="button"
                          onClick={() => onSelectWrestler?.(w.id)}
                          className="inline-flex items-center gap-2 text-left group cursor-pointer"
                          title={`Open ${w.name} 3D Superstar Profile`}
                        >
                          <WrestlerAvatar wrestler={w} size="sm" />
                          <div className="leading-tight">
                            <div className="text-xs font-semibold text-brand-body group-hover:text-brand-accent-text transition-colors">
                              {w.name}
                            </div>
                            <div className="text-[10px] font-mono-num text-brand-dim">
                              Edge {dom[w.id] ?? 0} · {w.alignment === 'face' ? 'Face' : 'Heel'}
                            </div>
                          </div>
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                <p className="text-xs text-brand-muted leading-relaxed">{story.summary}</p>

                {/* 4-Stage Story Arc Progress */}
                <div className="space-y-1.5">
                  <div className="grid grid-cols-4 gap-1.5">
                    {ARC_STAGES.map((label, idx) => {
                      const reached = status.stageIndex >= idx + 1;
                      return (
                        <div key={label} className="space-y-1">
                          <div
                            className={`h-1.5 rounded-full ${
                              reached
                                ? status.isStale && idx === 3
                                  ? 'bg-[#C84654]'
                                  : 'bg-brand-accent'
                                : 'bg-brand-track'
                            }`}
                          />
                          <div
                            className={`text-[10px] truncate ${
                              reached ? 'text-brand-body font-medium' : 'text-brand-dim'
                            }`}
                          >
                            {label}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Status / Staleness / Twist / Unlocked Stipulations Readouts */}
                <div className="space-y-1.5 text-[11px]">
                  {status.isStale && (
                    <div className="flex items-start gap-2 rounded-md bg-[#241216] border border-[#5A2630] px-3 py-2 text-[#E06C78]">
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                      <span>
                        Feud Fatigue ({status.staleness}%): Crowds are growing restless (-{status.stalenessPenalty.toFixed(1)} rating drag &amp; weekly heat bleed). Book a direct blowoff or apply a Creative Twist.
                      </span>
                    </div>
                  )}

                  {story.heat >= 98 && !status.isStale && (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-brand-sidebar border border-brand-line-subtle px-3 py-2 text-brand-body">
                      <span>
                        Peak Heat (100) reached — you can trigger the Blowoff now or let this saga continue (watch staleness after 3 peak weeks).
                      </span>
                      {onToggleExtendedRun && (
                        <button
                          type="button"
                          onClick={() => onToggleExtendedRun(story.id, !story.allowExtendedRun)}
                          className="text-brand-accent-text hover:underline font-medium cursor-pointer shrink-0"
                        >
                          {story.allowExtendedRun ? 'Extended Run Active' : 'Keep Saga Running'}
                        </button>
                      )}
                    </div>
                  )}

                  {story.twistLabel && (
                    <div className="text-brand-accent-text">
                      Creative Twist Used: <span className="font-medium text-brand-body">{story.twistLabel}</span>
                    </div>
                  )}

                  {status.unlockedStipulations.length > 0 && (
                    <div className="text-brand-muted">
                      Unlocked Blowoff Stipulations:{' '}
                      <span className="text-brand-body">{status.unlockedStipulations.join(' · ')}</span>
                    </div>
                  )}
                </div>

                {/* Inline Creative Twist Picker */}
                {isTwistOpen && onApplyTwist && (
                  <div className="rounded-md border border-brand-accent/50 bg-brand-sidebar p-3.5 space-y-3 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-brand-ink">
                        Trigger Once-Per-Feud Creative Twist (+8 Heat · Resets Staleness)
                      </span>
                      <button
                        type="button"
                        onClick={() => setTwistStoryId(null)}
                        className="text-brand-muted hover:text-brand-ink cursor-pointer"
                      >
                        Close
                      </button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          const res = onApplyTwist(story.id, 'stipulation_escalation');
                          setFeedback({ ok: res.ok, text: res.message });
                          if (res.ok) setTwistStoryId(null);
                        }}
                        className="p-2.5 rounded border border-brand-line bg-brand-raised text-left hover:border-brand-accent cursor-pointer"
                      >
                        <div className="font-semibold text-brand-body">Stipulation Escalation</div>
                        <div className="text-[11px] text-brand-muted mt-0.5">
                          Escalate into hardcore warfare and extend blowoff window +3w.
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const res = onApplyTwist(story.id, 'personal_stakes');
                          setFeedback({ ok: res.ok, text: res.message });
                          if (res.ok) setTwistStoryId(null);
                        }}
                        className="p-2.5 rounded border border-brand-line bg-brand-raised text-left hover:border-brand-accent cursor-pointer"
                      >
                        <div className="font-semibold text-brand-body">Raise Personal Stakes</div>
                        <div className="text-[11px] text-brand-muted mt-0.5">
                          Personal betrayal angle reignites crowd investment for +3w.
                        </div>
                      </button>
                    </div>
                    {twistCandidates.length > 0 && story.participantIds.length < 4 && (
                      <div className="pt-2 border-t border-brand-line-subtle flex flex-wrap items-center gap-2">
                        <select
                          value={thirdRivalId}
                          onChange={(e) => setThirdRivalId(e.target.value)}
                          className="flex-1 min-w-[160px] px-2.5 py-1.5 rounded bg-brand-raised border border-brand-line text-xs text-brand-body"
                        >
                          <option value="">Inject Third Rival into Feud…</option>
                          {twistCandidates.map((w) => (
                            <option key={w.id} value={w.id}>
                              {w.name} ({w.alignment === 'face' ? 'Face' : 'Heel'} · Pop {w.popularity})
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          disabled={!thirdRivalId}
                          onClick={() => {
                            const res = onApplyTwist(story.id, 'third_rival', thirdRivalId);
                            setFeedback({ ok: res.ok, text: res.message });
                            if (res.ok) {
                              setTwistStoryId(null);
                              setThirdRivalId('');
                            }
                          }}
                          className="px-3 py-1.5 rounded bg-brand-accent text-brand-accent-ink font-semibold disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                        >
                          Add Rival
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Action Footer */}
              <div className="px-5 py-3 border-t border-brand-line-subtle bg-brand-sidebar/60 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  {onBookSegment && (
                    <button
                      type="button"
                      onClick={() => {
                        const res = onBookSegment(story.id, false);
                        setFeedback({ ok: res.ok, text: res.message });
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-brand-raised border border-brand-line text-xs font-medium text-brand-body hover:border-brand-accent cursor-pointer"
                    >
                      <Calendar className="h-3.5 w-3.5 text-brand-accent-text" />
                      Book Segment
                    </button>
                  )}
                  {onBookSegment && status.blowoffReady && (
                    <button
                      type="button"
                      onClick={() => {
                        const res = onBookSegment(story.id, true);
                        setFeedback({ ok: res.ok, text: res.message });
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-brand-accent text-brand-accent-ink text-xs font-semibold hover:bg-brand-accent-hover cursor-pointer"
                    >
                      <Swords className="h-3.5 w-3.5" />
                      Book Direct Blowoff
                    </button>
                  )}
                  {onApplyTwist && status.canTwist && (
                    <button
                      type="button"
                      onClick={() => {
                        setTwistStoryId(isTwistOpen ? null : story.id);
                        setThirdRivalId('');
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-brand-raised border border-brand-accent/60 text-xs font-medium text-brand-accent-text hover:bg-brand-elevated cursor-pointer"
                    >
                      <Zap className="h-3.5 w-3.5" />
                      Creative Twist
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => onEnd(story.id)}
                  className="inline-flex items-center gap-1.5 text-xs text-brand-muted hover:text-brand-body cursor-pointer"
                >
                  <Archive className="h-3.5 w-3.5" />
                  Archive
                </button>
              </div>
            </article>
          );
        })}
      </div>

      {/* Auto-Generated Suggested Feuds */}
      {suggestions.length > 0 && (
        <section className="rounded-lg border border-brand-line bg-brand-surface p-5 space-y-3">
          <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-brand-line-subtle">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-brand-accent-text" />
              <h2 className="font-display text-xl font-bold tracking-wide text-brand-ink">
                Suggested Feuds from Roster
              </h2>
            </div>
            <span className="text-xs text-brand-muted">Generated from history, titles &amp; alignments</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {suggestions.map((sug) => {
              const names = sug.participantIds
                .map((id) => state.roster.find((w) => w.id === id)?.name)
                .filter(Boolean)
                .join(' vs. ');
              return (
                <div
                  key={sug.id}
                  className="rounded-md border border-brand-line-subtle bg-brand-sidebar p-3.5 flex flex-col justify-between gap-2.5"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="text-xs font-semibold text-brand-ink">{sug.title}</div>
                      <span className="font-mono-num text-[11px] text-brand-accent-text shrink-0">
                        Heat {sug.estimatedHeat}
                      </span>
                    </div>
                    <div className="mt-1 text-[11px] text-brand-muted">{sug.reason}</div>
                    <div className="mt-1 text-xs text-brand-body">{names}</div>
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-brand-line-subtle">
                    <span className="text-[11px] text-brand-dim">
                      {intensityText(sug.estimatedIntensity)}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        const res = onCreate(
                          sug.title,
                          sug.summary,
                          sug.participantIds,
                          6,
                          sug.archetype
                        );
                        setFeedback({ ok: res.ok, text: res.message });
                      }}
                      className="px-3 py-1 rounded bg-brand-raised border border-brand-line text-[11px] font-medium text-brand-accent-text hover:border-brand-accent cursor-pointer"
                    >
                      Launch Feud
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {archived.length > 0 && (
        <section className="rounded-lg border border-brand-line bg-brand-surface p-5">
          <h3 className="font-display text-xl font-bold text-brand-ink pb-3 border-b border-brand-line-subtle">
            Concluded Programs
          </h3>
          <div className="divide-y divide-brand-line-subtle text-xs">
            {archived.map((s) => (
              <div key={s.id} className="py-2.5 flex items-center justify-between gap-4">
                <span className="text-brand-body font-medium">{s.title}</span>
                <span className="font-mono-num text-brand-muted">
                  Peak Heat {s.heat} · {s.segmentsRun} segments
                </span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
