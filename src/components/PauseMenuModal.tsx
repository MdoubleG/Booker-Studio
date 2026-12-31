import { useEffect, useState } from 'react';
import { Home, Play, RotateCcw, Save, X } from 'lucide-react';
import { GameSettings } from '../game/types';

interface PauseMenuModalProps {
  open: boolean;
  promotionName: string;
  week: number;
  settings: GameSettings;
  onUpdateSettings: (partial: Partial<GameSettings>) => void;
  onResume: () => void;
  onSave: () => void;
  onReturnTitle: () => void;
  onResetCareer: () => void;
}

function budgetLabel(val: number): string {
  if (val <= 0.75) return 'Generous';
  if (val <= 0.92) return 'Forgiving';
  if (val <= 1.12) return 'Balanced';
  if (val <= 1.32) return 'Tight';
  return 'Cutthroat';
}

function aggressionLabel(val: number): string {
  if (val <= 0.75) return 'Calm';
  if (val <= 0.92) return 'Measured';
  if (val <= 1.12) return 'Standard';
  if (val <= 1.32) return 'Aggressive';
  return 'Fierce';
}

export function PauseMenuModal({
  open,
  promotionName,
  week,
  settings,
  onUpdateSettings,
  onResume,
  onSave,
  onReturnTitle,
  onResetCareer,
}: PauseMenuModalProps) {
  const [confirmReset, setConfirmReset] = useState(false);

  useEffect(() => {
    if (!open) setConfirmReset(false);
  }, [open]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pause-title"
    >
      <div className="w-full max-w-md rounded-lg bg-brand-surface border border-brand-line overflow-hidden shadow-2xl">
        <div className="h-1 w-full brand-top-stripe" />
        <div className="p-6 space-y-5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 id="pause-title" className="font-display text-3xl font-bold tracking-wide text-brand-ink">
                Game Menu
              </h2>
              <p className="mt-0.5 text-xs text-brand-muted">
                {promotionName} · Week {week}
              </p>
            </div>
            <button
              type="button"
              onClick={onResume}
              aria-label="Close menu"
              className="p-2 rounded-md text-brand-muted hover:text-brand-ink hover:bg-brand-raised cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Difficulty Controls */}
          <div className="rounded-md bg-brand-sidebar border border-brand-line-subtle p-4 space-y-3.5">
            <div className="text-[11px] uppercase tracking-wider text-brand-dim font-medium">
              Career Difficulty
            </div>

            <label className="block text-xs">
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-brand-body">Budget Difficulty</span>
                <span className="font-mono-num text-brand-accent-text">
                  {settings.budgetDifficulty.toFixed(1)}× · {budgetLabel(settings.budgetDifficulty)}
                </span>
              </div>
              <input
                type="range"
                min={0.6}
                max={1.5}
                step={0.1}
                value={settings.budgetDifficulty}
                onChange={(e) => onUpdateSettings({ budgetDifficulty: Number(e.target.value) })}
                className="w-full accent-brand-accent"
              />
              <div className="flex justify-between text-[10px] text-brand-dim mt-0.5">
                <span>0.6× Generous</span>
                <span>1.5× Cutthroat</span>
              </div>
            </label>

            <label className="block text-xs">
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-brand-body">Rival Aggression</span>
                <span className="font-mono-num text-brand-accent-text">
                  {settings.rivalAggression.toFixed(1)}× · {aggressionLabel(settings.rivalAggression)}
                </span>
              </div>
              <input
                type="range"
                min={0.6}
                max={1.5}
                step={0.1}
                value={settings.rivalAggression}
                onChange={(e) => onUpdateSettings({ rivalAggression: Number(e.target.value) })}
                className="w-full accent-[#C84654]"
              />
              <div className="flex justify-between text-[10px] text-brand-dim mt-0.5">
                <span>0.6× Calm</span>
                <span>1.5× Fierce</span>
              </div>
            </label>

            <label className="flex items-center justify-between pt-2 border-t border-brand-line-subtle text-xs cursor-pointer">
              <span className="text-brand-body">Broadcast Sound Effects (Bell &amp; Pops)</span>
              <input
                type="checkbox"
                checked={settings.soundEnabled ?? true}
                onChange={(e) => onUpdateSettings({ soundEnabled: e.target.checked })}
                className="accent-brand-accent"
              />
            </label>
          </div>

          <div className="flex flex-col gap-2.5">
            <button
              type="button"
              onClick={onResume}
              className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-md bg-brand-accent text-brand-accent-ink text-sm font-semibold hover:bg-brand-accent-hover transition-colors cursor-pointer"
            >
              <Play className="h-4 w-4 fill-current" />
              Resume
            </button>
            <button
              type="button"
              onClick={onSave}
              className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-md bg-brand-raised border border-brand-line text-brand-body text-sm font-medium hover:border-brand-accent transition-colors cursor-pointer"
            >
              <Save className="h-4 w-4" />
              Save Career
            </button>
            <button
              type="button"
              onClick={onReturnTitle}
              className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-md bg-brand-raised border border-brand-line text-brand-body text-sm font-medium hover:border-brand-accent transition-colors cursor-pointer"
            >
              <Home className="h-4 w-4" />
              Return to Title Screen
            </button>
            <button
              type="button"
              onClick={() => {
                if (!confirmReset) {
                  setConfirmReset(true);
                  return;
                }
                setConfirmReset(false);
                onResetCareer();
              }}
              className={`w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-md border text-sm font-medium transition-colors cursor-pointer ${
                confirmReset
                  ? 'bg-[#6B1520] border-[#E06C78] text-white'
                  : 'bg-brand-raised border-[#4A262B] text-[#E06C78] hover:bg-[#2A1518]'
              }`}
            >
              <RotateCcw className="h-4 w-4" />
              {confirmReset ? 'Confirm Reset (Erases Current Save)' : 'Restart Promotion from Week 1'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
