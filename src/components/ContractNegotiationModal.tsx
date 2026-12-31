import { useEffect, useState } from 'react';
import { AlertTriangle, Check, Handshake, ShieldCheck, X } from 'lucide-react';
import {
  CONTRACT_PERK_META,
  finalizeNegotiation,
  startNegotiation,
  submitNegotiationOffer,
} from '../game/negotiation';
import { ContractPerk, GameState, NegotiationSession } from '../game/types';
import { WrestlerAvatar } from './WrestlerAvatar';

interface ContractNegotiationModalProps {
  open: boolean;
  state: GameState;
  wrestlerId: string | null;
  targetType: 'free_agent' | 'renewal';
  onClose: () => void;
  onComplete: (nextState: GameState, message: string) => void;
}

export function ContractNegotiationModal({
  open,
  state,
  wrestlerId,
  targetType,
  onClose,
  onComplete,
}: ContractNegotiationModalProps) {
  const [session, setSession] = useState<NegotiationSession | null>(null);
  const [wage, setWage] = useState(10000);
  const [weeks, setWeeks] = useState(26);
  const [exclusive, setExclusive] = useState(true);
  const [signingBonus, setSigningBonus] = useState(0);
  const [perk, setPerk] = useState<ContractPerk>('none');

  useEffect(() => {
    if (!open || !wrestlerId) return;
    const init = startNegotiation(state, wrestlerId, targetType);
    setSession(init);
    if (init) {
      setWage(init.counterWage);
      setWeeks(init.counterWeeks);
      setExclusive(true);
      setSigningBonus(init.counterBonus);
      setPerk('none');
    }
  }, [open, wrestlerId, targetType]);

  if (!open || !session || !wrestlerId) return null;

  const pool = targetType === 'free_agent' ? state.freeAgents : state.roster;
  const wrestler = pool.find((w) => w.id === wrestlerId);
  if (!wrestler) return null;

  const handleSubmit = () => {
    const updated = submitNegotiationOffer(state, session, {
      weeklyWage: wage,
      weeks,
      exclusive,
      signingBonus,
      perk,
    });
    setSession(updated);
    if (updated.status === 'open') {
      setWage(updated.counterWage);
    }
  };

  const handleFinalize = () => {
    const res = finalizeNegotiation(state, session);
    if (res.ok) {
      onComplete(res.state, res.message);
      onClose();
    }
  };

  const patienceColor =
    session.patience >= 65
      ? 'bg-[#22A06B]'
      : session.patience >= 35
      ? 'bg-brand-accent'
      : 'bg-[#C84654]';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80">
      <div className="w-full max-w-2xl rounded-lg border border-brand-line bg-brand-surface shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
        <div className="h-1 w-full brand-top-stripe shrink-0" />
        {/* Header */}
        <div className="px-5 py-4 border-b border-brand-line flex items-center justify-between gap-4 bg-brand-sidebar">
          <div className="flex items-center gap-3 min-w-0">
            <WrestlerAvatar wrestler={wrestler} size="md" />
            <div className="min-w-0">
              <div className="text-[11px] text-brand-accent-text font-medium">
                {targetType === 'free_agent' ? 'Free Agent Negotiation' : 'Contract Extension'} · Round {session.round}/{session.maxRounds}
              </div>
              <h2 className="font-display text-2xl font-bold text-brand-ink truncate leading-tight">
                {wrestler.name}
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close negotiation"
            className="p-1.5 rounded text-brand-muted hover:text-brand-ink hover:bg-brand-raised cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-5">
          {/* Status meters */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="rounded-md border border-brand-line bg-brand-raised p-3">
              <div className="text-[11px] text-brand-muted">Agent Patience</div>
              <div className="mt-1 flex items-center gap-2">
                <div className="flex-1 h-1.5 rounded-full bg-brand-track overflow-hidden">
                  <div className={`h-full transition-all ${patienceColor}`} style={{ width: `${session.patience}%` }} />
                </div>
                <span className="font-mono-num text-xs text-brand-body">{session.patience}%</span>
              </div>
            </div>
            <div className="rounded-md border border-brand-line bg-brand-raised p-3">
              <div className="text-[11px] text-brand-muted">Rival Market Heat</div>
              <div
                className={`mt-1 text-xs font-medium capitalize ${
                  session.rivalInterest === 'high'
                    ? 'text-[#C84654]'
                    : session.rivalInterest === 'medium'
                    ? 'text-brand-accent-text'
                    : 'text-[#22A06B]'
                }`}
              >
                {session.rivalInterest}
                {session.rivalBidder ? ` · ${session.rivalBidder}` : ''}
              </div>
            </div>
            <div className="rounded-md border border-brand-line bg-brand-raised p-3">
              <div className="text-[11px] text-brand-muted">Available Cash</div>
              <div className="mt-1 font-mono-num text-xs font-medium text-brand-body">
                ${state.balance.toLocaleString()}
              </div>
            </div>
          </div>

          {/* Agent Response */}
          <div
            className={`rounded-md border px-4 py-3 text-sm leading-relaxed ${
              session.status === 'accepted'
                ? 'border-[#22A06B]/60 bg-[#22A06B]/10 text-[#E6F7EF]'
                : session.status === 'walked_away'
                ? 'border-[#C84654]/60 bg-[#C84654]/10 text-[#FBE9EC]'
                : 'border-brand-line bg-brand-raised text-brand-body'
            }`}
          >
            <div className="text-[11px] font-medium mb-1 flex items-center gap-1.5 text-brand-muted">
              {session.status === 'accepted' ? (
                <Check className="h-3.5 w-3.5 text-[#22A06B]" />
              ) : session.status === 'walked_away' ? (
                <AlertTriangle className="h-3.5 w-3.5 text-[#C84654]" />
              ) : (
                <Handshake className="h-3.5 w-3.5 text-brand-accent-text" />
              )}
              Agent Response
            </div>
            {session.agentReply}
          </div>

          {/* Controls when open */}
          {session.status === 'open' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block">
                  <span className="text-xs text-brand-muted">Weekly Wage ($/wk)</span>
                  <input
                    type="number"
                    min={1500}
                    step={250}
                    value={wage}
                    onChange={(e) => setWage(Number(e.target.value) || 0)}
                    className="mt-1 w-full px-3 py-2 rounded-md bg-brand-sidebar border border-brand-line font-mono-num text-sm text-brand-ink focus:border-brand-accent focus:outline-none"
                  />
                  <div className="mt-1 text-[11px] text-brand-dim font-mono-num">
                    Ask: ${session.counterWage.toLocaleString()}/wk
                  </div>
                </label>

                <label className="block">
                  <span className="text-xs text-brand-muted">Signing Bonus ($)</span>
                  <input
                    type="number"
                    min={0}
                    step={1000}
                    value={signingBonus}
                    onChange={(e) => setSigningBonus(Math.max(0, Number(e.target.value) || 0))}
                    className="mt-1 w-full px-3 py-2 rounded-md bg-brand-sidebar border border-brand-line font-mono-num text-sm text-brand-ink focus:border-brand-accent focus:outline-none"
                  />
                  <div className="mt-1 text-[11px] text-brand-dim">
                    Upfront cash lowers weekly ask
                  </div>
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <span className="text-xs text-brand-muted">Contract Length</span>
                  <div className="mt-1.5 grid grid-cols-3 gap-2">
                    {[12, 26, 52].map((term) => (
                      <button
                        key={term}
                        type="button"
                        onClick={() => setWeeks(term)}
                        className={`py-2 rounded-md border text-xs font-mono-num cursor-pointer transition-colors ${
                          weeks === term
                            ? 'bg-brand-accent/15 border-brand-accent text-brand-ink'
                            : 'bg-brand-sidebar border-brand-line text-brand-muted hover:border-brand-accent-muted'
                        }`}
                      >
                        {term}w
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <span className="text-xs text-brand-muted">Exclusivity</span>
                  <div className="mt-1.5 grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setExclusive(true)}
                      className={`py-2 rounded-md border text-xs cursor-pointer transition-colors ${
                        exclusive
                          ? 'bg-brand-accent/15 border-brand-accent text-brand-ink'
                          : 'bg-brand-sidebar border-brand-line text-brand-muted hover:border-brand-accent-muted'
                      }`}
                    >
                      Exclusive
                    </button>
                    <button
                      type="button"
                      onClick={() => setExclusive(false)}
                      className={`py-2 rounded-md border text-xs cursor-pointer transition-colors ${
                        !exclusive
                          ? 'bg-brand-accent/15 border-brand-accent text-brand-ink'
                          : 'bg-brand-sidebar border-brand-line text-brand-muted hover:border-brand-accent-muted'
                      }`}
                    >
                      Open (-13%)
                    </button>
                  </div>
                </div>
              </div>

              <div>
                <span className="text-xs text-brand-muted">Contract Perk / Clause</span>
                <div className="mt-1.5 grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {(Object.keys(CONTRACT_PERK_META) as ContractPerk[]).map((key) => {
                    const meta = CONTRACT_PERK_META[key];
                    const active = perk === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setPerk(key)}
                        className={`text-left px-3 py-2 rounded-md border transition-colors cursor-pointer ${
                          active
                            ? 'bg-brand-accent/15 border-brand-accent'
                            : 'bg-brand-sidebar border-brand-line hover:border-brand-accent-muted'
                        }`}
                      >
                        <div className="text-xs font-medium text-brand-ink">{meta.label}</div>
                        <div className="text-[11px] text-brand-muted">{meta.hint}</div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* Prior Rounds Log */}
          {session.history.length > 0 && (
            <div className="border-t border-brand-line-subtle pt-3 space-y-1.5">
              <div className="text-[11px] text-brand-dim font-medium">Offer History</div>
              {session.history.map((h) => (
                <div key={h.round} className="text-xs text-brand-muted flex items-center justify-between gap-2">
                  <span className="font-mono-num">
                    R{h.round}: ${h.offer.weeklyWage.toLocaleString()}/wk · {h.offer.weeks}w
                    {h.offer.signingBonus > 0 ? ` · +$${h.offer.signingBonus.toLocaleString()}` : ''}
                  </span>
                  <span
                    className={`capitalize text-[11px] font-medium ${
                      h.outcome === 'accepted'
                        ? 'text-[#22A06B]'
                        : h.outcome === 'walk_away'
                        ? 'text-[#C84654]'
                        : 'text-brand-accent-text'
                    }`}
                  >
                    {h.outcome.replace('_', ' ')}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-4 border-t border-brand-line bg-brand-sidebar flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-md border border-brand-line text-xs font-medium text-brand-muted hover:text-brand-ink cursor-pointer"
          >
            {session.status === 'walked_away' ? 'Close' : 'Leave Table'}
          </button>

          {session.status === 'open' && (
            <button
              type="button"
              onClick={handleSubmit}
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-md bg-brand-accent text-brand-accent-ink text-xs font-semibold hover:bg-brand-accent-hover cursor-pointer"
            >
              <Handshake className="h-3.5 w-3.5" />
              Submit Offer (Round {session.round})
            </button>
          )}

          {session.status === 'accepted' && (
            <button
              type="button"
              onClick={handleFinalize}
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-md bg-[#22A06B] text-[#08130E] text-xs font-semibold hover:bg-[#2BB87C] cursor-pointer"
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              Sign Contract
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
