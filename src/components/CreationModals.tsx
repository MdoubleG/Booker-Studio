import { useState } from 'react';
import { X } from 'lucide-react';
import { CreateChampionshipInput, CreateWrestlerInput } from '../game/engine';
import {
  Alignment,
  CustomMatchType,
  GameState,
  PushTier,
  WrestlingStyle,
} from '../game/types';

const STYLES: WrestlingStyle[] = [
  'Technician',
  'Brawler',
  'High Flyer',
  'Powerhouse',
  'Showman',
  'Striker',
];

interface CreateWrestlerModalProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (input: CreateWrestlerInput) => { ok: boolean; message: string };
}

export function CreateWrestlerModal({ open, onClose, onSubmit }: CreateWrestlerModalProps) {
  const [name, setName] = useState('');
  const [gender, setGender] = useState<'male' | 'female'>('male');
  const [origin, setOrigin] = useState('');
  const [age, setAge] = useState('27');
  const [style, setStyle] = useState<WrestlingStyle>('Technician');
  const [alignment, setAlignment] = useState<Alignment>('face');
  const [push, setPush] = useState<PushTier>('midcard');
  const [finisher, setFinisher] = useState('');
  const [popularity, setPopularity] = useState('68');
  const [ringSkill, setRingSkill] = useState('78');
  const [micSkill, setMicSkill] = useState('74');
  const [weeklyWage, setWeeklyWage] = useState('18000');
  const [bio, setBio] = useState('');
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const res = onSubmit({
      name,
      gender,
      origin,
      age: Number(age) || 27,
      style,
      alignment,
      push,
      finisher,
      popularity: Number(popularity) || 68,
      ringSkill: Number(ringSkill) || 78,
      micSkill: Number(micSkill) || 74,
      weeklyWage: Number(weeklyWage) || 18000,
      bio,
    });
    if (!res.ok) {
      setError(res.message);
      return;
    }
    setName('');
    setOrigin('');
    setFinisher('');
    setBio('');
    setError(null);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-wrestler-title"
    >
      <form
        onSubmit={handleSave}
        className="w-full max-w-xl rounded-lg bg-brand-surface border border-brand-line overflow-hidden max-h-[90vh] flex flex-col"
      >
        <div className="h-1 w-full brand-top-stripe shrink-0" />
        <div className="p-6 space-y-4 overflow-y-auto">
          <div className="flex items-start justify-between gap-4 border-b border-brand-line-subtle pb-3">
            <div>
              <h2 id="create-wrestler-title" className="font-display text-2xl font-bold text-brand-ink">
                Create Custom Wrestler
              </h2>
              <p className="text-xs text-brand-muted">Add a new signed competitor directly to your roster.</p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close modal"
              className="p-1.5 rounded text-brand-muted hover:text-brand-ink hover:bg-brand-raised cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs text-brand-muted">
            <label>
              Ring Name *
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Bryan Danielson"
                className="mt-1 w-full px-3 py-2 rounded-md bg-brand-raised border border-brand-line text-sm text-brand-body"
              />
            </label>
            <label>
              Hometown / Origin
              <input
                type="text"
                value={origin}
                onChange={(e) => setOrigin(e.target.value)}
                placeholder="e.g., Chicago, IL"
                className="mt-1 w-full px-3 py-2 rounded-md bg-brand-raised border border-brand-line text-sm text-brand-body"
              />
            </label>
            <label>
              Style
              <select
                value={style}
                onChange={(e) => setStyle(e.target.value as WrestlingStyle)}
                className="mt-1 w-full px-2.5 py-2 rounded-md bg-brand-raised border border-brand-line text-xs text-brand-body"
              >
                {STYLES.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </label>
            <label>
              Finishing Move
              <input
                type="text"
                value={finisher}
                onChange={(e) => setFinisher(e.target.value)}
                placeholder="e.g., Eclipse Driver"
                className="mt-1 w-full px-3 py-2 rounded-md bg-brand-raised border border-brand-line text-sm text-brand-body"
              />
            </label>
            <label>
              Alignment
              <select
                value={alignment}
                onChange={(e) => setAlignment(e.target.value as Alignment)}
                className="mt-1 w-full px-2.5 py-2 rounded-md bg-brand-raised border border-brand-line text-xs text-brand-body"
              >
                <option value="face">Babyface</option>
                <option value="heel">Heel</option>
              </select>
            </label>
            <label>
              Division
              <select
                value={gender}
                onChange={(e) => setGender(e.target.value as 'male' | 'female')}
                className="mt-1 w-full px-2.5 py-2 rounded-md bg-brand-raised border border-brand-line text-xs text-brand-body"
              >
                <option value="male">Men&apos;s Division</option>
                <option value="female">Women&apos;s Division</option>
              </select>
            </label>
            <label>
              Push Tier
              <select
                value={push}
                onChange={(e) => setPush(e.target.value as PushTier)}
                className="mt-1 w-full px-2.5 py-2 rounded-md bg-brand-raised border border-brand-line text-xs text-brand-body"
              >
                <option value="main_event">Main Event</option>
                <option value="upper_mid">Upper Midcard</option>
                <option value="midcard">Midcard</option>
                <option value="opener">Opener</option>
              </select>
            </label>
            <label>
              Age
              <input
                type="number"
                min={18}
                max={52}
                value={age}
                onChange={(e) => setAge(e.target.value)}
                className="mt-1 w-full px-3 py-2 rounded-md bg-brand-raised border border-brand-line font-mono-num text-xs text-brand-body"
              />
            </label>
            <label>
              Weekly Wage ($)
              <input
                type="number"
                min={2500}
                step={500}
                value={weeklyWage}
                onChange={(e) => setWeeklyWage(e.target.value)}
                className="mt-1 w-full px-3 py-2 rounded-md bg-brand-raised border border-brand-line font-mono-num text-xs text-brand-body"
              />
            </label>
          </div>

          <div className="grid grid-cols-3 gap-3 text-xs text-brand-muted pt-1">
            <label>
              Ring Skill ({ringSkill})
              <input
                type="range"
                min={45}
                max={95}
                value={ringSkill}
                onChange={(e) => setRingSkill(e.target.value)}
                className="mt-1.5 w-full accent-brand-accent"
              />
            </label>
            <label>
              Mic &amp; Charisma ({micSkill})
              <input
                type="range"
                min={45}
                max={95}
                value={micSkill}
                onChange={(e) => setMicSkill(e.target.value)}
                className="mt-1.5 w-full accent-brand-accent"
              />
            </label>
            <label>
              Popularity ({popularity})
              <input
                type="range"
                min={30}
                max={92}
                value={popularity}
                onChange={(e) => setPopularity(e.target.value)}
                className="mt-1.5 w-full accent-brand-accent"
              />
            </label>
          </div>

          <label className="block text-xs text-brand-muted">
            Scouting Bio
            <input
              type="text"
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Brief background or gimmick description"
              className="mt-1 w-full px-3 py-2 rounded-md bg-brand-raised border border-brand-line text-xs text-brand-body"
            />
          </label>

          {error && <p className="text-xs text-[#E06C78]">{error}</p>}

          <div className="flex justify-end gap-2 pt-2 border-t border-brand-line-subtle">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-md bg-brand-raised border border-brand-line text-xs text-brand-body cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-md bg-brand-accent text-brand-accent-ink text-xs font-semibold hover:bg-brand-accent-hover cursor-pointer"
            >
              Sign to Roster
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}

interface CreateChampionshipModalProps {
  open: boolean;
  state: GameState;
  onClose: () => void;
  onSubmit: (input: CreateChampionshipInput) => { ok: boolean; message: string };
}

export function CreateChampionshipModal({
  open,
  state,
  onClose,
  onSubmit,
}: CreateChampionshipModalProps) {
  const [name, setName] = useState('');
  const [division, setDivision] = useState<'world' | 'secondary' | 'tag' | 'women'>('secondary');
  const [prestige, setPrestige] = useState('70');
  const [holderIds, setHolderIds] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const maxHolders = division === 'tag' ? 2 : 1;

  const toggleHolder = (id: string) => {
    setHolderIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length < maxHolders) return [...prev, id];
      return [...prev.slice(1), id];
    });
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const res = onSubmit({
      name,
      division,
      prestige: Number(prestige) || 70,
      holderIds: holderIds.slice(0, maxHolders),
    });
    if (!res.ok) {
      setError(res.message);
      return;
    }
    setName('');
    setHolderIds([]);
    setError(null);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-title-heading"
    >
      <form
        onSubmit={handleSave}
        className="w-full max-w-lg rounded-lg bg-brand-surface border border-brand-line overflow-hidden max-h-[90vh] flex flex-col"
      >
        <div className="h-1 w-full brand-top-stripe shrink-0" />
        <div className="p-6 space-y-4 overflow-y-auto">
          <div className="flex items-start justify-between gap-4 border-b border-brand-line-subtle pb-3">
            <div>
              <h2 id="create-title-heading" className="font-display text-2xl font-bold text-brand-ink">
                Create Championship
              </h2>
              <p className="text-xs text-brand-muted">Introduce a new belt and crown its inaugural holder.</p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close modal"
              className="p-1.5 rounded text-brand-muted hover:text-brand-ink hover:bg-brand-raised cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <label className="block text-xs text-brand-muted">
            Championship Name *
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Television Championship"
              className="mt-1 w-full px-3 py-2 rounded-md bg-brand-raised border border-brand-line text-sm text-brand-body"
            />
          </label>

          <div className="grid grid-cols-2 gap-3 text-xs text-brand-muted">
            <label>
              Division
              <select
                value={division}
                onChange={(e) => {
                  const d = e.target.value as 'world' | 'secondary' | 'tag' | 'women';
                  setDivision(d);
                  setHolderIds((prev) => prev.slice(0, d === 'tag' ? 2 : 1));
                }}
                className="mt-1 w-full px-2.5 py-2 rounded-md bg-brand-raised border border-brand-line text-xs text-brand-body"
              >
                <option value="world">World Division</option>
                <option value="secondary">Secondary Division</option>
                <option value="tag">Tag Division</option>
                <option value="women">Women&apos;s Division</option>
              </select>
            </label>
            <label>
              Starting Prestige ({prestige}/100)
              <input
                type="range"
                min={35}
                max={95}
                value={prestige}
                onChange={(e) => setPrestige(e.target.value)}
                className="mt-2.5 w-full accent-brand-accent"
              />
            </label>
          </div>

          <div>
            <div className="text-xs text-brand-muted mb-2">
              Inaugural Holder{maxHolders === 2 ? 's' : ''} (optional, up to {maxHolders})
            </div>
            <div className="grid grid-cols-2 gap-2 max-h-48 overflow-y-auto pr-1">
              {state.roster.map((w) => {
                const picked = holderIds.includes(w.id);
                return (
                  <button
                    key={w.id}
                    type="button"
                    onClick={() => toggleHolder(w.id)}
                    className={`px-2.5 py-1.5 rounded border text-left text-xs cursor-pointer truncate ${
                      picked
                        ? 'bg-brand-elevated border-brand-accent text-brand-ink'
                        : 'bg-brand-raised border-brand-line text-brand-muted hover:border-brand-accent-muted'
                    }`}
                  >
                    {w.name}
                  </button>
                );
              })}
            </div>
          </div>

          {error && <p className="text-xs text-[#E06C78]">{error}</p>}

          <div className="flex justify-end gap-2 pt-2 border-t border-brand-line-subtle">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-md bg-brand-raised border border-brand-line text-xs text-brand-body cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-md bg-brand-accent text-brand-accent-ink text-xs font-semibold hover:bg-brand-accent-hover cursor-pointer"
            >
              Unveil Title
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}

interface CreateMatchTypeModalProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (input: Omit<CustomMatchType, 'id'>) => { ok: boolean; message: string; created?: CustomMatchType };
}

export function CreateMatchTypeModal({ open, onClose, onSubmit }: CreateMatchTypeModalProps) {
  const [label, setLabel] = useState('');
  const [participants, setParticipants] = useState('2');
  const [heatBonus, setHeatBonus] = useState('7');
  const [injuryMult, setInjuryMult] = useState('1.4');
  const [sweetSpotMin, setSweetSpotMin] = useState('18');
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const count = Number(participants) || 2;
    const res = onSubmit({
      label,
      minParticipants: count,
      maxParticipants: count,
      heatBonus: Number(heatBonus) || 7,
      injuryMult: Number(injuryMult) || 1.4,
      sweetSpotMin: Number(sweetSpotMin) || 18,
    });
    if (!res.ok) {
      setError(res.message);
      return;
    }
    setLabel('');
    setError(null);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-match-title"
    >
      <form
        onSubmit={handleSave}
        className="w-full max-w-md rounded-lg bg-brand-surface border border-brand-line overflow-hidden"
      >
        <div className="h-1 w-full brand-top-stripe" />
        <div className="p-6 space-y-4">
          <div className="flex items-start justify-between gap-4 border-b border-brand-line-subtle pb-3">
            <div>
              <h2 id="create-match-title" className="font-display text-2xl font-bold text-brand-ink">
                Custom Match Template
              </h2>
              <p className="text-xs text-brand-muted">Define a signature stipulation for your promotion.</p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close modal"
              className="p-1.5 rounded text-brand-muted hover:text-brand-ink hover:bg-brand-raised cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <label className="block text-xs text-brand-muted">
            Stipulation Name *
            <input
              type="text"
              required
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="e.g., Barbed Wire Massacre"
              className="mt-1 w-full px-3 py-2 rounded-md bg-brand-raised border border-brand-line text-sm text-brand-body"
            />
          </label>

          <div className="grid grid-cols-2 gap-3 text-xs text-brand-muted">
            <label>
              Competitors
              <select
                value={participants}
                onChange={(e) => setParticipants(e.target.value)}
                className="mt-1 w-full px-2.5 py-2 rounded-md bg-brand-raised border border-brand-line text-xs text-brand-body"
              >
                <option value="2">2 (Singles)</option>
                <option value="3">3 (Triple)</option>
                <option value="4">4 (Fatal 4 / Tag)</option>
                <option value="6">6 (Six-Man)</option>
              </select>
            </label>
            <label>
              Sweet Spot (min)
              <input
                type="number"
                min={8}
                max={35}
                value={sweetSpotMin}
                onChange={(e) => setSweetSpotMin(e.target.value)}
                className="mt-1 w-full px-3 py-2 rounded-md bg-brand-raised border border-brand-line font-mono-num text-xs text-brand-body"
              />
            </label>
            <label>
              Spectacle Heat (+{heatBonus})
              <input
                type="range"
                min={0}
                max={12}
                value={heatBonus}
                onChange={(e) => setHeatBonus(e.target.value)}
                className="mt-2 w-full accent-brand-accent"
              />
            </label>
            <label>
              Injury Risk ({Number(injuryMult).toFixed(1)}×)
              <input
                type="range"
                min={0.8}
                max={2.1}
                step={0.1}
                value={injuryMult}
                onChange={(e) => setInjuryMult(e.target.value)}
                className="mt-2 w-full accent-[#C84654]"
              />
            </label>
          </div>

          {error && <p className="text-xs text-[#E06C78]">{error}</p>}

          <div className="flex justify-end gap-2 pt-2 border-t border-brand-line-subtle">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-md bg-brand-raised border border-brand-line text-xs text-brand-body cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-md bg-brand-accent text-brand-accent-ink text-xs font-semibold hover:bg-brand-accent-hover cursor-pointer"
            >
              Save Template
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
