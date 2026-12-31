import { useState } from 'react';
import { Crown, Plus, Shield, Trash2, Users } from 'lucide-react';
import { MANAGER_STYLE_META } from '../game/factions';
import { Alignment, Faction, GameState, ManagerStyle, TeamKind } from '../game/types';

interface FactionsPanelProps {
  state: GameState;
  onCreateFaction: (input: {
    name: string;
    kind: TeamKind;
    alignment: Alignment;
    memberIds: string[];
    leaderId?: string | null;
    managerName?: string;
    managerStyle?: ManagerStyle;
    description?: string;
  }) => { ok: boolean; message: string };
  onToggleFactionActive: (factionId: string, active: boolean) => void;
  onDeleteFaction: (factionId: string) => void;
}

export function FactionsPanel({
  state,
  onCreateFaction,
  onToggleFactionActive,
  onDeleteFaction,
}: FactionsPanelProps) {
  const factions: Faction[] = state.factions ?? [];
  const [formOpen, setFormOpen] = useState(false);
  const [name, setName] = useState('');
  const [kind, setKind] = useState<TeamKind>('tag_team');
  const [alignment, setAlignment] = useState<Alignment>('face');
  const [memberIds, setMemberIds] = useState<string[]>([]);
  const [leaderId, setLeaderId] = useState('');
  const [managerName, setManagerName] = useState('');
  const [managerStyle, setManagerStyle] = useState<ManagerStyle>('mouthpiece');
  const [description, setDescription] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);

  const toggleMember = (id: string) => {
    setMemberIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : prev.length < 6 ? [...prev, id] : prev
    );
  };

  const handleCreate = () => {
    const res = onCreateFaction({
      name,
      kind,
      alignment,
      memberIds,
      leaderId: leaderId || memberIds[0],
      managerName,
      managerStyle,
      description,
    });
    setFeedback(res.message);
    if (res.ok) {
      setName('');
      setMemberIds([]);
      setLeaderId('');
      setManagerName('');
      setDescription('');
      setFormOpen(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-bold text-brand-ink">Tag Teams, Factions &amp; Managers</h2>
          <p className="text-xs text-brand-muted">
            Teamed members build chemistry over time and unlock match &amp; promo bonuses with ringside managers.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setFormOpen((o) => !o)}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-brand-accent text-brand-accent-ink text-xs font-semibold hover:bg-brand-accent-hover cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5" />
          {formOpen ? 'Cancel' : 'Form Team / Faction'}
        </button>
      </div>

      {feedback && (
        <div className="text-xs text-brand-accent-text bg-brand-raised border border-brand-line rounded-md px-3 py-2">
          {feedback}
        </div>
      )}

      {formOpen && (
        <div className="rounded-lg border border-brand-accent/45 bg-brand-surface p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="block">
              <span className="text-[11px] text-brand-muted">Unit Name</span>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Apex Dynasty"
                className="mt-1 w-full px-3 py-2 rounded-md bg-brand-raised border border-brand-line text-sm text-brand-ink"
              />
            </label>
            <label className="block">
              <span className="text-[11px] text-brand-muted">Type</span>
              <select
                value={kind}
                onChange={(e) => setKind(e.target.value as TeamKind)}
                className="mt-1 w-full px-3 py-2 rounded-md bg-brand-raised border border-brand-line text-sm text-brand-ink"
              >
                <option value="tag_team">Tag Team</option>
                <option value="faction">Faction / Stable</option>
              </select>
            </label>
            <label className="block">
              <span className="text-[11px] text-brand-muted">Alignment</span>
              <select
                value={alignment}
                onChange={(e) => setAlignment(e.target.value as Alignment)}
                className="mt-1 w-full px-3 py-2 rounded-md bg-brand-raised border border-brand-line text-sm text-brand-ink"
              >
                <option value="face">Face</option>
                <option value="heel">Heel</option>
              </select>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block">
              <span className="text-[11px] text-brand-muted">Manager Name (Optional)</span>
              <input
                type="text"
                value={managerName}
                onChange={(e) => setManagerName(e.target.value)}
                placeholder="e.g. Victor Sterling"
                className="mt-1 w-full px-3 py-2 rounded-md bg-brand-raised border border-brand-line text-sm text-brand-ink"
              />
            </label>
            <label className="block">
              <span className="text-[11px] text-brand-muted">Manager Style</span>
              <select
                value={managerStyle}
                onChange={(e) => setManagerStyle(e.target.value as ManagerStyle)}
                className="mt-1 w-full px-3 py-2 rounded-md bg-brand-raised border border-brand-line text-sm text-brand-ink"
              >
                {(Object.keys(MANAGER_STYLE_META) as ManagerStyle[]).map((style) => (
                  <option key={style} value={style}>
                    {MANAGER_STYLE_META[style].label} — {MANAGER_STYLE_META[style].effect}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div>
            <div className="text-[11px] text-brand-muted mb-1.5">Select Members ({memberIds.length} chosen · min 2)</div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 max-h-44 overflow-y-auto pr-1">
              {state.roster.map((w) => {
                const picked = memberIds.includes(w.id);
                return (
                  <button
                    key={w.id}
                    type="button"
                    onClick={() => toggleMember(w.id)}
                    className={`text-left px-2.5 py-2 rounded-md border text-xs cursor-pointer transition-colors ${
                      picked
                        ? 'bg-brand-accent/15 border-brand-accent text-brand-ink'
                        : 'bg-brand-sidebar border-brand-line text-brand-muted hover:border-brand-accent-muted'
                    }`}
                  >
                    <div className="font-medium truncate">{w.name}</div>
                    <div className="text-[10px] text-brand-dim capitalize">{w.alignment} · Pop {w.popularity}</div>
                  </button>
                );
              })}
            </div>
          </div>

          {memberIds.length >= 2 && (
            <label className="block max-w-xs">
              <span className="text-[11px] text-brand-muted">Unit Leader</span>
              <select
                value={leaderId || memberIds[0]}
                onChange={(e) => setLeaderId(e.target.value)}
                className="mt-1 w-full px-3 py-2 rounded-md bg-brand-raised border border-brand-line text-xs text-brand-ink"
              >
                {memberIds.map((id) => {
                  const w = state.roster.find((r) => r.id === id);
                  return (
                    <option key={id} value={id}>
                      {w?.name ?? id}
                    </option>
                  );
                })}
              </select>
            </label>
          )}

          <div className="flex justify-end">
            <button
              type="button"
              onClick={handleCreate}
              className="px-4 py-2 rounded-md bg-brand-accent text-brand-accent-ink text-xs font-semibold hover:bg-brand-accent-hover cursor-pointer"
            >
              Confirm Unit
            </button>
          </div>
        </div>
      )}

      {/* Existing Units */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {factions.map((fac) => {
          const members = fac.memberIds
            .map((id) => state.roster.find((w) => w.id === id))
            .filter(Boolean);
          const leader = state.roster.find((w) => w.id === fac.leaderId);
          return (
            <div
              key={fac.id}
              className={`rounded-lg border p-5 flex flex-col gap-3 bg-brand-surface ${
                fac.active ? 'border-brand-line' : 'border-brand-line-subtle opacity-60'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-[11px] text-brand-muted flex items-center gap-1.5">
                    {fac.kind === 'faction' ? (
                      <Shield className="h-3.5 w-3.5 text-brand-accent-text" />
                    ) : (
                      <Users className="h-3.5 w-3.5 text-brand-accent-text" />
                    )}
                    <span>{fac.kind === 'faction' ? 'Faction' : 'Tag Team'}</span>
                    <span>·</span>
                    <span className={fac.alignment === 'face' ? 'text-[#22A06B]' : 'text-[#C84654]'}>
                      {fac.alignment === 'face' ? 'Face' : 'Heel'}
                    </span>
                    {!fac.active && <span className="text-brand-dim">· Disbanded</span>}
                  </div>
                  <h3 className="font-display text-2xl font-bold text-brand-ink leading-tight mt-0.5">
                    {fac.name}
                  </h3>
                </div>
                <div className="text-right font-mono-num">
                  <div className="text-sm font-semibold text-brand-accent-text">{fac.chemistry}%</div>
                  <div className="text-[10px] text-brand-dim">Chem</div>
                </div>
              </div>

              <p className="text-xs text-brand-muted leading-relaxed">{fac.description}</p>

              <div className="flex flex-wrap gap-1.5 text-xs">
                {members.map((m) => (
                  <span
                    key={m!.id}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded bg-brand-raised border border-brand-line text-brand-body"
                  >
                    {leader?.id === m!.id && <Crown className="h-3 w-3 text-brand-accent-text" />}
                    {m!.name}
                  </span>
                ))}
              </div>

              <div className="mt-auto space-y-2.5 pt-1">
                {fac.managerName && fac.managerStyle && (
                  <div className="text-xs text-brand-muted border-t border-brand-line-subtle pt-2.5 flex items-center justify-between">
                    <span>
                      Manager: <span className="text-brand-ink font-medium">{fac.managerName}</span>
                    </span>
                    <span className="text-[11px] text-brand-accent-text">
                      {MANAGER_STYLE_META[fac.managerStyle].label}
                    </span>
                  </div>
                )}

                <div className="flex items-center justify-between border-t border-brand-line-subtle pt-2.5 text-xs">
                  <span className="font-mono-num text-brand-muted">
                    Record: <span className="text-brand-body">{fac.wins}–{fac.losses}</span>
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onToggleFactionActive(fac.id, !fac.active)}
                      className="text-[11px] text-brand-muted hover:text-brand-ink cursor-pointer"
                    >
                      {fac.active ? 'Disband' : 'Reactivate'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteFaction(fac.id)}
                      aria-label={`Delete ${fac.name}`}
                      className="p-1 text-brand-dim hover:text-[#C84654] cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
