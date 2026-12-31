import { useMemo, useState } from 'react';
import { Archive, Flame, Plus, Sparkles } from 'lucide-react';
import { STORYLINE_TEMPLATES, StorylineTemplate } from '../game/catalog';
import { computeDynamicRivalryStart, getStorylineSuggestions } from '../game/history';
import { GameState, StorylineArchetype } from '../game/types';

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
}

export function StorylinesView({ state, onCreate, onEnd }: StorylinesViewProps) {
  const [showForm, setShowForm] = useState(false);
  const [selectedArchetype, setSelectedArchetype] = useState<StorylineArchetype>('championship_chase');
  const [title, setTitle] = useState('');
  const [summary, setSummary] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [weeks, setWeeks] = useState('6');
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const active = state.storylines.filter((s) => s.active);
  const archived = state.storylines.filter((s) => !s.active);

  const suggestions = useMemo(() => getStorylineSuggestions(state), [state]);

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
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-wide text-brand-ink">
            Storylines &amp; Rivalries
          </h1>
          <p className="mt-0.5 text-xs text-brand-muted">
            {active.length} active feuds · Starting heat scales dynamically with past matches and bad blood.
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

      {feedback && (
        <p className={`text-xs ${feedback.ok ? 'text-[#22A06B]' : 'text-[#C84654]'}`}>{feedback.text}</p>
      )}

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

          {/* Dynamic History & Starting Heat Preview */}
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

      {/* Active Feuds */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {active.map((story) => {
          const names = story.participantIds
            .map((id) => state.roster.find((w) => w.id === id)?.name)
            .filter(Boolean)
            .join(' vs. ');
          const weeksLeft = story.targetBlowoffWeek - state.week;
          return (
            <article
              key={story.id}
              className="rounded-lg border border-brand-line bg-brand-surface p-5 flex flex-col justify-between gap-4"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-xs text-brand-muted">
                      {story.archetype
                        ? `${STORYLINE_TEMPLATES.find((t) => t.id === story.archetype)?.label ?? intensityText(story.intensity)} · `
                        : ''}
                      {intensityText(story.intensity)} · {story.segmentsRun} segments ·{' '}
                      {weeksLeft > 0 ? `Blowoff in ${weeksLeft}w` : 'Ready for Blowoff'}
                    </div>
                    <h2 className="mt-1 font-display text-2xl font-bold tracking-wide text-brand-ink">
                      {story.title}
                    </h2>
                  </div>
                  <div className="flex items-center gap-1 font-mono-num text-sm font-semibold text-brand-accent-text shrink-0">
                    <Flame className="h-4 w-4" />
                    {story.heat}
                  </div>
                </div>
                <p className="mt-2 text-xs text-brand-muted leading-relaxed">{story.summary}</p>
                <div className="mt-3 text-xs text-brand-body">{names}</div>
              </div>

              <div>
                <div className="h-1.5 w-full rounded-full bg-brand-track overflow-hidden mb-3">
                  <div className="h-full rounded-full bg-brand-accent" style={{ width: `${story.heat}%` }} />
                </div>
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => onEnd(story.id)}
                    className="inline-flex items-center gap-1.5 text-xs text-brand-muted hover:text-brand-body cursor-pointer"
                  >
                    <Archive className="h-3.5 w-3.5" />
                    Conclude &amp; Archive
                  </button>
                </div>
              </div>
            </article>
          );
        })}
      </div>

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
