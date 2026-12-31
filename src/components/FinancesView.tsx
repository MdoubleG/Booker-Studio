import { useState } from 'react';
import { Award, CheckCircle2, Tv } from 'lucide-react';
import {
  ARENA_SPONSOR_CATALOG,
  createInitialDeals,
  getTvDealCatalog,
  TV_NETWORK_CATALOG,
} from '../game/deals';
import { formatMoney } from '../game/format';
import { GameState } from '../game/types';

interface FinancesViewProps {
  state: GameState;
  onSignTvDeal: (dealId: string) => { ok: boolean; message: string };
  onSignSponsor: (sponsorId: string) => { ok: boolean; message: string };
}

export function FinancesView({ state, onSignTvDeal, onSignSponsor }: FinancesViewProps) {
  const payroll = state.roster.reduce((s, w) => s + w.contract.weeklyWage, 0);
  const annualPayroll = payroll * 52;
  const last = state.lastShowResult;
  const [dealFeedback, setDealFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const fallbackDeals = createInitialDeals(state.promotion);
  const activeTv = state.tvDeal ?? fallbackDeals.tvDeal;
  const activeSp = state.sponsorDeal ?? fallbackDeals.sponsorDeal;
  const tvOffers = getTvDealCatalog(state.promotion);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-bold tracking-wide text-brand-ink">
          Finances, TV Rights &amp; Sponsors
        </h1>
        <p className="mt-0.5 text-xs text-brand-muted">
          Negotiate broadcast rights packages, hit weekly arena sponsor objectives, and keep payroll balanced.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 border border-brand-line rounded-lg bg-brand-surface divide-y sm:divide-y-0 sm:divide-x divide-brand-line">
        <div className="p-5">
          <div className="text-xs text-brand-muted">Cash Reserves</div>
          <div className="mt-1 font-mono-num text-2xl font-semibold text-brand-ink">
            {formatMoney(state.balance)}
          </div>
        </div>
        <div className="p-5">
          <div className="text-xs text-brand-muted">Weekly Roster Payroll</div>
          <div className="mt-1 font-mono-num text-2xl font-semibold text-[#E06C78]">
            {formatMoney(payroll)}
          </div>
          <div className="mt-0.5 text-xs text-brand-dim font-mono-num">
            {formatMoney(annualPayroll, true)} / yr projected
          </div>
        </div>
        <div className="p-5">
          <div className="text-xs text-brand-muted">Active TV Rights ({activeTv.networkName})</div>
          <div className="mt-1 font-mono-num text-2xl font-semibold text-[#22A06B]">
            {formatMoney(activeTv.weeklyPayout, true)} / {formatMoney(activeTv.ppvBonus, true)} PPV
          </div>
          <div className="mt-0.5 text-xs text-brand-dim font-mono-num">
            Target {activeTv.targetTvRating.toFixed(2)} TV · {activeTv.weeksRemaining}w left
          </div>
        </div>
      </div>

      {dealFeedback && (
        <div
          className={`rounded-md border px-4 py-2.5 text-xs font-medium ${
            dealFeedback.ok
              ? 'border-[#22A06B]/50 bg-[#12221B] text-[#22A06B]'
              : 'border-[#C84654]/50 bg-[#231418] text-[#E06C78]'
          }`}
        >
          {dealFeedback.text}
        </div>
      )}

      {/* TV Network Deals & Arena Sponsors */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* TV Network Rights */}
        <section className="rounded-lg border border-brand-line bg-brand-surface p-5 space-y-4">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-brand-line-subtle">
            <div className="flex items-center gap-2">
              <Tv className="h-4 w-4 text-brand-accent-text" />
              <h2 className="font-display text-xl font-bold text-brand-ink">
                TV Network Rights Deals
              </h2>
            </div>
            <span className="text-[11px] font-mono-num text-brand-muted">
              Misses: {activeTv.consecutiveMisses}/3
            </span>
          </div>

          <div className="space-y-2.5">
            {tvOffers.map((offer) => {
              const tpl = TV_NETWORK_CATALOG.find((t) => t.id === offer.id);
              const isActive = activeTv.id === offer.id;
              const buyoutFee =
                !isActive && activeTv.weeksRemaining > 2
                  ? Math.round(activeTv.weeklyPayout * 0.25)
                  : 0;
              return (
                <div
                  key={offer.id}
                  className={`rounded-md border p-3.5 space-y-2 ${
                    isActive
                      ? 'border-brand-accent bg-brand-raised'
                      : 'border-brand-line-subtle bg-brand-canvas'
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="text-sm font-semibold text-brand-ink flex items-center gap-2">
                        <span>{offer.networkName}</span>
                        {isActive && (
                          <span className="inline-flex items-center gap-1 text-[11px] text-brand-accent-text">
                            <CheckCircle2 className="h-3 w-3" /> Active ({activeTv.weeksRemaining}w)
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-brand-muted">{offer.tierLabel}</div>
                    </div>
                    {!isActive && (
                      <button
                        type="button"
                        onClick={() => {
                          const res = onSignTvDeal(offer.id);
                          setDealFeedback({ ok: res.ok, text: res.message });
                        }}
                        className="px-3 py-1 rounded bg-brand-accent text-brand-accent-ink text-xs font-semibold hover:bg-brand-accent-hover cursor-pointer"
                      >
                        {buyoutFee > 0
                          ? `Switch (-${formatMoney(buyoutFee, true)})`
                          : 'Sign Deal'}
                      </button>
                    )}
                  </div>
                  {tpl && <p className="text-xs text-brand-body">{tpl.note}</p>}
                  <div className="flex flex-wrap items-center gap-4 text-[11px] font-mono-num text-brand-muted">
                    <span className="text-[#22A06B]">TV {formatMoney(offer.weeklyPayout, true)}/wk</span>
                    <span className="text-brand-accent-text">PPV {formatMoney(offer.ppvBonus, true)}</span>
                    <span>Target {offer.targetTvRating.toFixed(2)} TV</span>
                    <span>{offer.weeksRemaining}w term</span>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Arena Sponsor Objectives */}
        <section className="rounded-lg border border-brand-line bg-brand-surface p-5 space-y-4">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-brand-line-subtle">
            <div className="flex items-center gap-2">
              <Award className="h-4 w-4 text-brand-accent-text" />
              <h2 className="font-display text-xl font-bold text-brand-ink">
                Arena Sponsor Objectives
              </h2>
            </div>
            <span className="text-[11px] font-mono-num text-brand-muted">
              {activeSp.timesCompleted} hits · {activeSp.weeksRemaining}w left
            </span>
          </div>

          <div className="space-y-2.5">
            {ARENA_SPONSOR_CATALOG.map((sp) => {
              const isActive = activeSp.id === sp.id;
              return (
                <div
                  key={sp.id}
                  className={`rounded-md border p-3.5 space-y-1.5 ${
                    isActive
                      ? 'border-brand-accent bg-brand-raised'
                      : 'border-brand-line-subtle bg-brand-canvas'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className="h-2.5 w-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: sp.accentColor }}
                      />
                      <span className="text-sm font-semibold text-brand-ink">{sp.brandName}</span>
                      <span className="text-[11px] text-brand-dim">{sp.tagline}</span>
                    </div>
                    {isActive ? (
                      <span className="text-[11px] font-semibold text-brand-accent-text">
                        Active Apron Partner
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          const res = onSignSponsor(sp.id);
                          setDealFeedback({ ok: res.ok, text: res.message });
                        }}
                        className="px-3 py-1 rounded bg-brand-raised border border-brand-line text-xs font-medium text-brand-ink hover:border-brand-accent cursor-pointer"
                      >
                        Partner
                      </button>
                    )}
                  </div>
                  <div className="flex items-center justify-between gap-3 text-xs">
                    <span className="text-brand-body">{sp.objectiveLabel}</span>
                    <span className="font-mono-num font-semibold text-[#22A06B] shrink-0">
                      +{formatMoney(sp.bonusPerHit, true)}/hit
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {last && (
        <section className="rounded-lg border border-brand-line bg-brand-surface p-5">
          <h2 className="font-display text-xl font-bold text-brand-ink pb-3 border-b border-brand-line-subtle">
            Most Recent Show P&amp;L — {last.showName}
          </h2>
          <div className="mt-4 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-4 text-xs font-mono-num">
            <div>
              <div className="text-brand-muted font-sans">Ticket Gate</div>
              <div className="mt-1 text-sm text-[#22A06B]">+{formatMoney(last.financials.gateRevenue, true)}</div>
            </div>
            <div>
              <div className="text-brand-muted font-sans">Merchandise</div>
              <div className="mt-1 text-sm text-[#22A06B]">+{formatMoney(last.financials.merchRevenue, true)}</div>
            </div>
            <div>
              <div className="text-brand-muted font-sans">Broadcast</div>
              <div className="mt-1 text-sm text-[#22A06B]">+{formatMoney(last.financials.broadcastRevenue, true)}</div>
            </div>
            <div>
              <div className="text-brand-muted font-sans">Sponsor Bonus</div>
              <div className="mt-1 text-sm text-brand-accent-text">
                +{formatMoney(last.financials.sponsorRevenue ?? 0, true)}
              </div>
            </div>
            <div>
              <div className="text-brand-muted font-sans">Payroll</div>
              <div className="mt-1 text-sm text-[#E06C78]">-{formatMoney(last.financials.payrollCost, true)}</div>
            </div>
            <div>
              <div className="text-brand-muted font-sans">Production</div>
              <div className="mt-1 text-sm text-[#E06C78]">-{formatMoney(last.financials.productionCost, true)}</div>
            </div>
            <div>
              <div className="text-brand-muted font-sans">Net Profit</div>
              <div className={`mt-1 text-sm font-semibold ${last.financials.netProfit >= 0 ? 'text-[#22A06B]' : 'text-[#E06C78]'}`}>
                {formatMoney(last.financials.netProfit, true)}
              </div>
            </div>
          </div>
        </section>
      )}

      <section className="rounded-lg border border-brand-line bg-brand-surface overflow-x-auto">
        <div className="px-4 py-3 border-b border-brand-line-subtle">
          <h2 className="font-display text-xl font-bold text-brand-ink">Transaction Ledger</h2>
        </div>
        <table className="w-full text-left border-collapse min-w-[540px]">
          <thead>
            <tr className="border-b border-brand-line text-[11px] font-medium text-brand-muted uppercase tracking-wider">
              <th className="py-2.5 px-4">Week</th>
              <th className="py-2.5 px-3">Description</th>
              <th className="py-2.5 px-3 text-right">Revenue</th>
              <th className="py-2.5 px-3 text-right">Expense</th>
              <th className="py-2.5 px-3 text-right">Net</th>
              <th className="py-2.5 px-4 text-right">Balance</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-brand-line-subtle text-xs font-mono-num">
            {state.ledger.map((row, i) => (
              <tr key={i}>
                <td className="py-2.5 px-4 text-brand-muted">Wk {row.week}</td>
                <td className="py-2.5 px-3 font-sans text-brand-ink">{row.label}</td>
                <td className="py-2.5 px-3 text-right text-[#22A06B]">
                  {row.revenue > 0 ? `+${formatMoney(row.revenue, true)}` : '—'}
                </td>
                <td className="py-2.5 px-3 text-right text-[#E06C78]">
                  {row.expense > 0 ? `-${formatMoney(row.expense, true)}` : '—'}
                </td>
                <td className={`py-2.5 px-3 text-right ${row.net >= 0 ? 'text-[#22A06B]' : 'text-[#E06C78]'}`}>
                  {row.net >= 0 ? '+' : ''}
                  {formatMoney(row.net, true)}
                </td>
                <td className="py-2.5 px-4 text-right text-brand-ink">{formatMoney(row.balanceAfter, true)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
