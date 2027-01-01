import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import {
  Award,
  Calendar,
  ClipboardList,
  DollarSign,
  Flame,
  Globe,
  Inbox,
  LayoutDashboard,
  Menu,
  Play,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  applyStorylineTwist,
  autoBookShow,
  bookStorylineSegmentToCard,
  createCustomChampionship,
  createCustomMatchType,
  createCustomWrestler,
  createInitialState,
  createStoryline,
  endStoryline,
  getCurrentShow,
  negotiateContract,
  performGmBackstageAction,
  quickSimWeeks,
  randomizeSegment,
  releaseWrestler,
  resolveInboxDecision,
  setStorylineExtendedRun,
  signFreeAgent,
  updateGameSettings,
  updateWrestler,
  validateCard,
} from './game/engine';
import { createFaction, deleteFaction, updateFaction } from './game/factions';
import { signSponsorDeal, signTvNetworkDeal, stageAlignmentTurn } from './game/deals';
import { applyBrandToDocument, getBrandTheme } from './game/brandThemes';
import { formatMoney, formatWeekDate } from './game/format';
import {
  clearSavedGame,
  loadGameFromStorage,
  saveGameToStorage,
} from './game/storage';
import {
  BookedSegment,
  GameState,
  NavView,
  PromotionId,
  QuickSimWeekSummary,
  Wrestler,
} from './game/types';
import { BrandMark, PromotionEmblem } from './components/BrandMark';
import { ContractNegotiationModal } from './components/ContractNegotiationModal';
import { TitleScreen } from './components/TitleScreen';
import { OfficeView } from './components/OfficeView';
import { QuickSimModal } from './components/QuickSimModal';
import { RosterView } from './components/RosterView';
import { BookShowView } from './components/BookShowView';
import { StorylinesView } from './components/StorylinesView';
import { ChampionshipsView } from './components/ChampionshipsView';
import { CompetitionView } from './components/CompetitionView';
import { ScoutingView } from './components/ScoutingView';
import { CalendarView } from './components/CalendarView';
import { FinancesView } from './components/FinancesView';
import { InboxView } from './components/InboxView';
import { LiveShowModal } from './components/LiveShowModal';
import { PauseMenuModal } from './components/PauseMenuModal';
import { WrestlerProfileView } from './components/WrestlerProfileView';

const CenaRigTestStage = lazy(() =>
  import('./components/CenaRigTestStage').then((m) => ({ default: m.CenaRigTestStage }))
);

type AppScreen = 'title' | 'playing' | 'cena_test';

const NAV_ITEMS: { id: NavView; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'office', label: 'Office', icon: LayoutDashboard },
  { id: 'book', label: 'Book Show', icon: ClipboardList },
  { id: 'roster', label: 'Roster', icon: Users },
  { id: 'storylines', label: 'Storylines', icon: Flame },
  { id: 'championships', label: 'Championships', icon: Award },
  { id: 'competition', label: 'Competition', icon: Globe },
  { id: 'scouting', label: 'Scouting', icon: UserPlus },
  { id: 'calendar', label: 'Calendar', icon: Calendar },
  { id: 'finances', label: 'Finances', icon: DollarSign },
  { id: 'inbox', label: 'Inbox', icon: Inbox },
];

export default function App() {
  const initialSave = useMemo(() => loadGameFromStorage(), []);
  const shouldAutostart = useMemo(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('autostart') === '1';
  }, []);
  const shouldOpenCenaTest = useMemo(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('cena_test') === '1';
  }, []);

  const [screen, setScreen] = useState<AppScreen>(
    shouldOpenCenaTest ? 'cena_test' : shouldAutostart ? 'playing' : 'title'
  );
  const [gameState, setGameState] = useState<GameState>(() => initialSave ?? createInitialState('wwe_raw'));
  const [savedSnapshot, setSavedSnapshot] = useState<GameState | null>(initialSave);
  const [view, setView] = useState<NavView>('office');
  const [previousView, setPreviousView] = useState<NavView>('roster');
  const [selectedWrestlerId, setSelectedWrestlerId] = useState<string | null>(null);
  const [liveShowOpen, setLiveShowOpen] = useState(false);
  const [pauseOpen, setPauseOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [negotiationTarget, setNegotiationTarget] = useState<{
    wrestlerId: string;
    targetType: 'free_agent' | 'renewal';
  } | null>(null);
  const [quickSimSummaries, setQuickSimSummaries] = useState<QuickSimWeekSummary[]>([]);
  const [quickSimOpen, setQuickSimOpen] = useState(false);

  const notify = useCallback((message: string) => {
    setToast(message);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(t);
  }, [toast]);

  // Mirror state and active promotion brand to body
  useEffect(() => {
    if (typeof document === 'undefined') return;
    document.body.dataset.state = pauseOpen ? 'paused' : screen;
    if (screen === 'playing' || screen === 'cena_test') {
      applyBrandToDocument(gameState.promotionId);
    }
  }, [screen, pauseOpen, gameState.promotionId]);

  // Keyboard Escape opens/closes pause menu
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && screen === 'playing' && !liveShowOpen) {
        setPauseOpen((p) => !p);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [screen, liveShowOpen]);

  const commitState = useCallback((next: GameState) => {
    setGameState(next);
    saveGameToStorage(next);
    setSavedSnapshot(next);
  }, []);

  const handleStartNew = useCallback(
    (promotionId: PromotionId) => {
      const fresh = createInitialState(promotionId);
      commitState(fresh);
      setView('office');
      setPreviousView('roster');
      setSelectedWrestlerId(null);
      setPauseOpen(false);
      setScreen('playing');
      if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    },
    [commitState]
  );

  const openWrestlerProfile = useCallback(
    (wrestlerId: string) => {
      if (view !== 'wrestler_profile') {
        setPreviousView(view);
      }
      setSelectedWrestlerId(wrestlerId);
      setView('wrestler_profile');
    },
    [view]
  );

  const handleContinue = useCallback(() => {
    if (savedSnapshot) {
      setGameState(savedSnapshot);
    }
    setPauseOpen(false);
    setScreen('playing');
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  }, [savedSnapshot]);

  const handleLaunchShow = () => {
    const issues = validateCard(gameState.currentCard, gameState);
    const errors = issues.filter((i) => i.level === 'error');
    if (errors.length > 0) {
      setView('book');
      notify(errors[0].message);
      return;
    }
    setLiveShowOpen(true);
  };

  const handleQuickSim = (mode: 'one_week' | 'next_ppv') => {
    const { nextState, summaries } = quickSimWeeks(gameState, mode);
    if (summaries.length === 0) {
      notify('No weeks available to simulate.');
      return;
    }
    commitState(nextState);
    setQuickSimSummaries(summaries);
    setQuickSimOpen(true);
  };

  const unreadCount = gameState.inbox.filter((m) => !m.resolved || !m.read).length;
  const activeShow = getCurrentShow(gameState);
  const brandTheme = getBrandTheme(gameState.promotionId);

  if (screen === 'cena_test') {
    return (
      <Suspense
        fallback={
          <div className="h-screen w-screen bg-[#070A10] text-brand-muted flex items-center justify-center text-sm">
            Loading 3D rig sandbox…
          </div>
        }
      >
        <CenaRigTestStage onExit={() => setScreen('title')} />
      </Suspense>
    );
  }

  const showDevTools = useMemo(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('dev') === '1';
  }, []);

  if (screen === 'title') {
    return (
      <TitleScreen
        hasSave={Boolean(savedSnapshot)}
        savedPromotionName={savedSnapshot?.promotion.shortName}
        savedPromotionId={savedSnapshot?.promotionId}
        savedWeek={savedSnapshot?.week}
        onStartNew={handleStartNew}
        onContinue={handleContinue}
        onOpenCenaTest={showDevTools ? () => setScreen('cena_test') : undefined}
      />
    );
  }

  return (
    <div
      data-brand={gameState.promotionId}
      className="min-h-screen bg-brand-canvas brand-atmosphere text-brand-ink flex"
    >
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-56 xl:w-60 shrink-0 flex-col bg-brand-sidebar border-r border-brand-line-subtle sticky top-0 h-screen">
        <div className="h-1 w-full brand-top-stripe shrink-0" aria-hidden="true" />
        <div className="px-5 h-16 flex items-center justify-between gap-2 border-b border-brand-line-subtle">
          <button
            type="button"
            onClick={() => setPauseOpen(true)}
            className="text-left cursor-pointer"
            aria-label="Open career menu"
          >
            <BrandMark size="sm" promotionId={gameState.promotionId} />
          </button>
          <span className="text-[10px] font-mono-num uppercase tracking-wider text-brand-dim">
            Front Office
          </span>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto" aria-label="Primary navigation">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const active = view === id || (view === 'wrestler_profile' && id === previousView);
            return (
              <button
                key={id}
                type="button"
                onClick={() => setView(id)}
                className={`w-full flex items-center justify-between gap-2.5 px-3 py-2 rounded-md text-sm transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-brand-raised text-brand-ink font-semibold border border-brand-line'
                    : 'text-brand-muted hover:bg-brand-surface hover:text-brand-ink border border-transparent'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon
                    className={`h-4 w-4 shrink-0 ${active ? 'text-brand-accent-text' : 'text-brand-dim'}`}
                    strokeWidth={1.75}
                  />
                  {label}
                </span>
                {id === 'inbox' && unreadCount > 0 && (
                  <span className="font-mono-num text-[11px] font-semibold text-brand-accent-text">{unreadCount}</span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-brand-line-subtle space-y-2 bg-brand-surface/50">
          <div className="text-[10px] font-mono-num uppercase tracking-wider text-brand-accent-text truncate">
            {brandTheme.networkTag}
          </div>
          <div className="text-xs font-medium text-brand-ink truncate">
            {gameState.promotion.name}
          </div>
          <div className="text-[11px] text-brand-dim font-mono-num">
            Week {gameState.week} · {formatWeekDate(gameState.week, gameState.year)}, {gameState.year}
          </div>
          <button
            type="button"
            onClick={() => setPauseOpen(true)}
            className="w-full mt-1 py-1.5 px-3 rounded-md bg-brand-raised border border-brand-line text-xs text-brand-body hover:text-brand-ink hover:border-brand-accent transition-colors cursor-pointer"
          >
            Career Menu
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/75"
            onClick={() => setMobileNavOpen(false)}
          />
          <aside className="relative z-10 w-64 max-w-[80vw] bg-brand-sidebar border-r border-brand-line-subtle flex flex-col">
            <div className="h-1 w-full brand-top-stripe shrink-0" aria-hidden="true" />
            <div className="px-4 h-14 flex items-center justify-between border-b border-brand-line-subtle">
              <BrandMark size="sm" promotionId={gameState.promotionId} />
              <button
                type="button"
                aria-label="Close navigation"
                onClick={() => setMobileNavOpen(false)}
                className="p-2 text-brand-muted hover:text-brand-ink cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
              {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
                const active = view === id || (view === 'wrestler_profile' && id === previousView);
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      setView(id);
                      setMobileNavOpen(false);
                    }}
                    className={`w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-md text-sm cursor-pointer ${
                      active
                        ? 'bg-brand-raised text-brand-ink font-semibold border border-brand-line'
                        : 'text-brand-muted hover:text-brand-ink border border-transparent'
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon className={`h-4 w-4 ${active ? 'text-brand-accent-text' : 'text-brand-dim'}`} />
                      {label}
                    </span>
                    {id === 'inbox' && unreadCount > 0 && (
                      <span className="font-mono-num text-xs font-semibold text-brand-accent-text">{unreadCount}</span>
                    )}
                  </button>
                );
              })}
            </nav>
            <div className="p-4 border-t border-brand-line-subtle">
              <button
                type="button"
                onClick={() => {
                  setMobileNavOpen(false);
                  setPauseOpen(true);
                }}
                className="w-full py-2 rounded-md bg-brand-raised border border-brand-line text-xs text-brand-ink cursor-pointer"
              >
                Career Menu
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Context Bar */}
        <header className="sticky top-0 z-30 h-14 lg:h-16 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 bg-brand-canvas/95 backdrop-blur-sm border-b border-brand-line-subtle">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              aria-label="Open navigation menu"
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden p-1.5 -ml-1.5 rounded text-brand-body hover:text-brand-ink cursor-pointer"
            >
              <Menu className="h-5 w-5" />
            </button>
            <PromotionEmblem promotionId={gameState.promotionId} className="h-5 w-auto hidden sm:block shrink-0" />
            <div className="text-sm text-brand-muted truncate">
              <span className="font-semibold text-brand-ink">{gameState.promotion.shortName}</span>
              <span className="mx-2 text-brand-dim" aria-hidden="true">/</span>
              <span className="tabular-nums">
                Wk {gameState.week} · {activeShow.name}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-4 shrink-0">
            <span className="hidden sm:inline font-mono-num text-xs text-brand-body whitespace-nowrap">
              {formatMoney(gameState.balance, true)}
            </span>
            <button
              type="button"
              onClick={handleLaunchShow}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-brand-accent text-brand-accent-ink text-xs font-semibold hover:bg-brand-accent-hover transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Play className="h-3.5 w-3.5 fill-current" />
              Run Show
            </button>
          </div>
        </header>

        {/* Scrollable Workspace Viewport */}
        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 max-w-[1280px] w-full mx-auto">
          {view === 'office' && (
            <OfficeView
              state={gameState}
              onNavigate={setView}
              onLaunchShow={handleLaunchShow}
              onQuickSim={handleQuickSim}
              onGmAction={(actionId) => {
                const res = performGmBackstageAction(gameState, actionId);
                if (res.ok) {
                  commitState(res.state);
                }
                notify(res.message);
              }}
              onSelectWrestler={openWrestlerProfile}
            />
          )}

          {view === 'roster' && (
            <RosterView
              state={gameState}
              onSelectWrestler={openWrestlerProfile}
              onCreateWrestler={(input) => {
                const res = createCustomWrestler(gameState, input);
                if (res.ok) {
                  commitState(res.state);
                  notify(res.message);
                }
                return { ok: res.ok, message: res.message };
              }}
              onCreateFaction={(input) => {
                const res = createFaction(gameState, input);
                if (res.ok) {
                  commitState(res.state);
                  notify(res.message);
                }
                return { ok: res.ok, message: res.message };
              }}
              onToggleFactionActive={(factionId, active) => {
                commitState(updateFaction(gameState, factionId, { active }));
                notify(active ? 'Unit reactivated.' : 'Unit disbanded.');
              }}
              onDeleteFaction={(factionId) => {
                commitState(deleteFaction(gameState, factionId));
                notify('Unit removed.');
              }}
            />
          )}

          {view === 'wrestler_profile' && selectedWrestlerId && (
            <WrestlerProfileView
              state={gameState}
              wrestlerId={selectedWrestlerId}
              backLabel={
                previousView === 'storylines'
                  ? 'Back to Storylines'
                  : previousView === 'championships'
                  ? 'Back to Championships'
                  : previousView === 'office'
                  ? 'Back to Office'
                  : 'Back to Roster'
              }
              onBack={() => setView(previousView === 'wrestler_profile' ? 'roster' : previousView)}
              onSelectWrestler={(id) => setSelectedWrestlerId(id)}
              onUpdateWrestler={(id: string, changes: Partial<Pick<Wrestler, 'push' | 'alignment' | 'resting'>>) => {
                commitState(updateWrestler(gameState, id, changes));
                notify('Roster update saved.');
              }}
              onStageTurn={(id: string) => {
                const res = stageAlignmentTurn(gameState, id);
                if (res.ok) {
                  commitState(res.state);
                  notify(res.message);
                }
                return { ok: res.ok, message: res.message };
              }}
              onNegotiate={(id, wage, weeks) => {
                const res = negotiateContract(gameState, id, wage, weeks);
                if (res.ok) {
                  commitState(res.state);
                  notify(res.message);
                }
                return { ok: res.ok, message: res.message };
              }}
              onOpenNegotiation={(wrestlerId, targetType) =>
                setNegotiationTarget({ wrestlerId, targetType })
              }
              onRelease={(id) => {
                const res = releaseWrestler(gameState, id);
                if (res.ok) {
                  commitState(res.state);
                  setSelectedWrestlerId(null);
                  setView('roster');
                  notify(res.message);
                }
                return { ok: res.ok, message: res.message };
              }}
            />
          )}

          {view === 'book' && (
            <BookShowView
              state={gameState}
              onUpdateCard={(card: BookedSegment[]) => {
                commitState({ ...gameState, currentCard: card });
              }}
              onAutoBook={() => {
                const booked = autoBookShow(gameState);
                commitState({ ...gameState, currentCard: booked });
                notify('Auto-booked a slow-build card.');
              }}
              onRandomizeSegment={(segmentId, mode = 'full') => {
                const nextCard = randomizeSegment(gameState, segmentId, Math.random, mode);
                commitState({ ...gameState, currentCard: nextCard });
                notify(
                  mode === 'keep_core'
                    ? 'Re-rolled stipulation & setup (same wrestlers & feud).'
                    : 'Re-rolled segment with fresh pairing.'
                );
              }}
              onCreateMatchType={(input) => {
                const res = createCustomMatchType(gameState, input);
                if (res.ok) {
                  commitState(res.state);
                  notify(res.message);
                }
                return { ok: res.ok, message: res.message, created: res.created };
              }}
              onRunShow={handleLaunchShow}
            />
          )}

          {view === 'storylines' && (
            <StorylinesView
              state={gameState}
              onCreate={(title, summary, participantIds, weeks, archetype) => {
                const res = createStoryline(gameState, title, summary, participantIds, weeks, archetype);
                if (res.ok) {
                  commitState(res.state);
                  notify(res.message);
                }
                return { ok: res.ok, message: res.message };
              }}
              onEnd={(storyId) => {
                commitState(endStoryline(gameState, storyId));
                notify('Storyline concluded and archived.');
              }}
              onApplyTwist={(storyId, twist, extraWrestlerId) => {
                const res = applyStorylineTwist(gameState, storyId, twist, extraWrestlerId);
                if (res.ok) {
                  commitState(res.state);
                  notify(res.message);
                }
                return { ok: res.ok, message: res.message };
              }}
              onBookSegment={(storyId, asBlowoff) => {
                const res = bookStorylineSegmentToCard(gameState, storyId, asBlowoff);
                if (res.ok) {
                  commitState(res.state);
                  setView('book');
                  notify(res.message);
                } else {
                  notify(res.message);
                }
                return { ok: res.ok, message: res.message };
              }}
              onToggleExtendedRun={(storyId, extended) => {
                commitState(setStorylineExtendedRun(gameState, storyId, extended));
                notify(extended ? 'Feud extended past Peak Heat.' : 'Extended run cleared.');
              }}
              onSelectWrestler={openWrestlerProfile}
            />
          )}

          {view === 'championships' && (
            <ChampionshipsView
              state={gameState}
              onSelectWrestler={openWrestlerProfile}
              onCreateTitle={(input) => {
                const res = createCustomChampionship(gameState, input);
                if (res.ok) {
                  commitState(res.state);
                  notify(res.message);
                }
                return { ok: res.ok, message: res.message };
              }}
              onScheduleCashIn={(caseId) => {
                const box = (gameState.briefcases ?? []).find((b) => b.id === caseId);
                if (!box || !box.holderId) return;
                if (gameState.week > box.expiresWeek) {
                  notify(`This ${box.label} has expired and can no longer be cashed in.`);
                  return;
                }
                const holder = gameState.roster.find((w) => w.id === box.holderId);
                const targetChamp = gameState.championships.find((c) =>
                  box.division === 'women' ? c.division === 'women' : c.division === 'world'
                );
                const champion = targetChamp?.holderIds[0]
                  ? gameState.roster.find((w) => w.id === targetChamp.holderIds[0])
                  : null;
                if (!holder || !targetChamp || !champion || champion.id === holder.id) {
                  notify('Unable to schedule cash-in for that title right now.');
                  return;
                }
                const cashInSeg: BookedSegment = {
                  id: `seg_cashin_${Date.now()}`,
                  type: 'match',
                  title: `CASH-IN Main Event: ${holder.name} vs. ${champion.name}`,
                  participantIds: [holder.id, champion.id],
                  matchType: 'singles',
                  championshipId: targetChamp.id,
                  storylineId: null,
                  winnerIds: [holder.id],
                  finish: 'clean_pin',
                  roadAgentFocus: 'crowd_pleaser',
                  plannedMinutes: 8,
                  isMainEvent: true,
                  isCashIn: true,
                };
                const updatedCard = [
                  ...gameState.currentCard.map((s) => ({ ...s, isMainEvent: false })),
                  cashInSeg,
                ];
                commitState({ ...gameState, currentCard: updatedCard });
                setView('book');
                notify(`${holder.name}'s Briefcase Cash-In added as tonight's Main Event!`);
              }}
            />
          )}

          {view === 'competition' && <CompetitionView state={gameState} />}

          {view === 'scouting' && (
            <ScoutingView
              state={gameState}
              onSign={(id, wage, weeks) => {
                const res = signFreeAgent(gameState, id, wage, weeks);
                if (res.ok) {
                  commitState(res.state);
                  notify(res.message);
                }
                return { ok: res.ok, message: res.message };
              }}
              onOpenNegotiation={(wrestlerId, targetType) =>
                setNegotiationTarget({ wrestlerId, targetType })
              }
            />
          )}

          {view === 'calendar' && <CalendarView state={gameState} />}

          {view === 'finances' && (
            <FinancesView
              state={gameState}
              onSignTvDeal={(dealId) => {
                const res = signTvNetworkDeal(gameState, dealId);
                if (res.ok) {
                  commitState(res.state);
                  notify(res.message);
                }
                return { ok: res.ok, message: res.message };
              }}
              onSignSponsor={(sponsorId) => {
                const res = signSponsorDeal(gameState, sponsorId);
                if (res.ok) {
                  commitState(res.state);
                  notify(res.message);
                }
                return { ok: res.ok, message: res.message };
              }}
            />
          )}

          {view === 'inbox' && (
            <InboxView
              state={gameState}
              onDecide={(messageId, optionId) => {
                commitState(resolveInboxDecision(gameState, messageId, optionId));
                notify('Decision logged.');
              }}
              onMarkRead={(messageId) => {
                commitState({
                  ...gameState,
                  inbox: gameState.inbox.map((m) =>
                    m.id === messageId ? { ...m, read: true } : m
                  ),
                });
              }}
            />
          )}
        </main>
      </div>

      {/* Live Broadcast Simulator */}
      {liveShowOpen && (
        <LiveShowModal
          state={gameState}
          onCancel={() => setLiveShowOpen(false)}
          onComplete={(nextState, result) => {
            commitState(nextState);
            setLiveShowOpen(false);
            setView('office');
            notify(`${result.showName} finished (${result.overallRating.toFixed(2)}★). Advanced to Week ${nextState.week}.`);
          }}
        />
      )}

      {/* Interactive Multi-Round Contract Negotiation */}
      <ContractNegotiationModal
        open={Boolean(negotiationTarget)}
        state={gameState}
        wrestlerId={negotiationTarget?.wrestlerId ?? null}
        targetType={negotiationTarget?.targetType ?? 'renewal'}
        onClose={() => setNegotiationTarget(null)}
        onComplete={(nextState, message) => {
          commitState(nextState);
          notify(message);
        }}
      />

      {/* Quick-Sim Recap Modal */}
      <QuickSimModal
        open={quickSimOpen}
        summaries={quickSimSummaries}
        currentWeek={gameState.week}
        onClose={() => setQuickSimOpen(false)}
      />

      {/* Career Pause Menu */}
      <PauseMenuModal
        open={pauseOpen}
        promotionName={gameState.promotion.name}
        week={gameState.week}
        settings={gameState.settings ?? { budgetDifficulty: 1.0, rivalAggression: 1.0, soundEnabled: true }}
        onUpdateSettings={(partial) => {
          commitState(updateGameSettings(gameState, partial));
        }}
        onResume={() => setPauseOpen(false)}
        onSave={() => {
          const saved = saveGameToStorage(gameState);
          if (saved) {
            setSavedSnapshot(gameState);
            setPauseOpen(false);
            notify('Career saved to browser storage.');
          } else {
            notify('Could not save career — browser storage may be full or restricted.');
          }
        }}
        onReturnTitle={() => {
          setPauseOpen(false);
          setScreen('title');
        }}
        onResetCareer={() => {
          clearSavedGame();
          const fresh = createInitialState(gameState.promotionId);
          commitState(fresh);
          setSelectedWrestlerId(null);
          setView('office');
          setPauseOpen(false);
          notify(`Restarted ${fresh.promotion.shortName} from Week 1.`);
        }}
      />

      {/* Quiet Toast Feedback */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-md bg-brand-raised border border-brand-accent/70 text-xs font-medium text-brand-ink shadow-lg"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
