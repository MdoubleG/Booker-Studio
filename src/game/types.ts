export type PromotionId = 'wwe_raw' | 'wwe_sd' | 'aew';

export type Alignment = 'face' | 'heel';

export type PushTier = 'main_event' | 'upper_mid' | 'midcard' | 'opener';

export type WrestlingStyle =
  | 'Technician'
  | 'Brawler'
  | 'High Flyer'
  | 'Powerhouse'
  | 'Showman'
  | 'Striker';

export type SegmentType = 'match' | 'promo';

export type MatchType =
  | 'singles'
  | 'tag'
  | 'six_man_tag'
  | 'triple_threat'
  | 'fatal_four_way'
  | 'ladder'
  | 'tlc'
  | 'steel_cage'
  | 'elimination_chamber'
  | 'iron_man'
  | 'last_man_standing'
  | 'submission_match'
  | 'two_out_of_three'
  | 'i_quit'
  | 'battle_royal'
  | 'no_dq';

export type PromoType =
  | 'in_ring_confrontation'
  | 'contract_signing'
  | 'backstage_ambush'
  | 'open_challenge'
  | 'championship_ceremony'
  | 'pipebomb'
  | 'sit_down_interview'
  | 'video_package'
  | 'faction_formation'
  | 'announcement';

export type StorylineArchetype =
  | 'championship_chase'
  | 'betrayal'
  | 'underdog_rise'
  | 'respect_rivalry'
  | 'blood_feud'
  | 'corporate_struggle'
  | 'open_challenge_series'
  | 'legend_vs_phenom'
  | 'tag_dissension'
  | 'stolen_spotlight'
  | 'faction_war'
  | 'career_on_line';

export type FinishType =
  | 'clean_pin'
  | 'submission'
  | 'roll_up'
  | 'interference'
  | 'dq'
  | 'countout';

export type RoadAgentFocus =
  | 'balanced'
  | 'workrate'
  | 'storytelling'
  | 'crowd_pleaser'
  | 'protect_loser';

export type TacticalCallId =
  | 'call_high_spot'
  | 'slow_pace'
  | 'crowd_work'
  | 'steal_finish'
  | 'go_home_early';

export interface WrestlerAttributes {
  psychology: number;
  technical: number;
  brawling: number;
  highFlying: number;
  micSkills: number;
  charisma: number;
  stamina: number;
  safety: number;
}

export interface InjuryState {
  name: string;
  weeksRemaining: number;
  severity: 'minor' | 'moderate' | 'major';
}

export interface Contract {
  weeklyWage: number;
  weeksRemaining: number;
  exclusive: boolean;
}

export interface Wrestler {
  id: string;
  name: string;
  monogram: string;
  origin: string;
  age: number;
  height: string;
  weight: string;
  style: WrestlingStyle;
  finisher: string;
  alignment: Alignment;
  push: PushTier;
  popularity: number;
  momentum: number;
  morale: number;
  condition: number;
  attributes: WrestlerAttributes;
  contract: Contract;
  wins: number;
  losses: number;
  draws: number;
  winStreak: number;
  injury: InjuryState | null;
  resting: boolean;
  lastAppearanceWeek: number;
  askingWage: number;
  scouted: boolean;
  bio: string;
  recentRatings: number[];
  // Enhanced profile metadata (optional for backward compatibility with older saves)
  portraitUrl?: string;
  signatureMove?: string;
  trait?: string;
  potential?: number;
  debutYear?: number;
  merchFactor?: number;
  gender?: 'male' | 'female';
  crowdReaction?: number; // -100 (nuclear heel heat) to +100 (red-hot babyface cheers)
  lastTurnWeek?: number;
  matchLog?: WrestlerMatchLogEntry[];
  bestMatchRating?: number;
  consecutiveMatchWeeks?: number;
}

export interface WrestlerMatchLogEntry {
  week: number;
  showName: string;
  tier: ShowTier;
  opponentNames: string;
  matchType: MatchType;
  rating: number;
  outcome: 'win' | 'loss' | 'draw';
  titleName?: string;
  isMainEvent?: boolean;
  isBlowoff?: boolean;
}

export interface TitleReign {
  holderIds: string[];
  holderNames: string;
  wonWeek: number;
  defenses: number;
}

export interface Championship {
  id: string;
  name: string;
  division: 'world' | 'secondary' | 'tag' | 'women';
  prestige: number;
  holderIds: string[];
  wonWeek: number;
  defenses: number;
  history: TitleReign[];
  beltImageUrl?: string;
}

export type StorylineTwistType =
  | 'stipulation_escalation'
  | 'third_rival'
  | 'personal_stakes';

export interface Storyline {
  id: string;
  title: string;
  summary: string;
  participantIds: string[];
  heat: number;
  intensity: 1 | 2 | 3;
  startWeek: number;
  targetBlowoffWeek: number;
  active: boolean;
  segmentsRun: number;
  archetype?: StorylineArchetype;
  weeksAtPeak?: number;
  staleness?: number; // 0-100; >=40 triggers staleness backlash
  twistUsed?: boolean;
  twistLabel?: string;
  dominance?: Record<string, number>;
  blowoffCompletedWeek?: number;
  allowExtendedRun?: boolean;
}

export interface BookedSegment {
  id: string;
  type: SegmentType;
  promoType?: PromoType;
  title: string;
  participantIds: string[];
  matchType: MatchType;
  customMatchTypeId?: string | null;
  championshipId: string | null;
  storylineId: string | null;
  winnerIds: string[];
  finish: FinishType;
  roadAgentFocus: RoadAgentFocus;
  plannedMinutes: number;
  isMainEvent: boolean;
  turnWrestlerIds?: string[];
  isCashIn?: boolean;
  isContenderMatch?: boolean;
  contenderChampionshipId?: string | null;
  isBlowoff?: boolean;
}

export interface TacticalCallOption {
  id: TacticalCallId;
  label: string;
  effectSummary: string;
  ratingDelta: number;
  heatDelta: number;
  fatigueDelta: number;
  injuryRiskDelta: number;
  timeDelta: number;
}

export interface CommentaryBeat {
  minute: number;
  crowdHeat: number;
  text: string;
  tag: 'open' | 'exchange' | 'nearfall' | 'call' | 'finish' | 'promo';
}

export interface SegmentResult {
  segmentId: string;
  title: string;
  type: SegmentType;
  promoType?: PromoType;
  matchType: MatchType;
  customMatchTypeId?: string | null;
  participantIds: string[];
  winnerIds: string[];
  championshipId: string | null;
  storylineId: string | null;
  finish: FinishType;
  plannedMinutes: number;
  actualMinutes: number;
  rating: number;
  crowdHeatEnd: number;
  heatCurve: number[];
  beats: CommentaryBeat[];
  tacticalCallsUsed: TacticalCallId[];
  titleChanged: boolean;
  injuries: { wrestlerId: string; wrestlerName: string; injuryName: string; weeks: number }[];
  notes: string[];
  ratingBreakdown?: RatingFactor[];
  varianceNote?: string;
  varianceDelta?: number;
  turnWrestlerIds?: string[];
  isCashIn?: boolean;
  isMainEvent?: boolean;
  isContenderMatch?: boolean;
  contenderChampionshipId?: string | null;
  isBlowoff?: boolean;
}

export type ShowTier = 'tv' | 'ppv';

export interface ShowCalendarEntry {
  week: number;
  name: string;
  tier: ShowTier;
  venue: string;
  city: string;
  capacity: number;
  targetMinutes: number;
  completed: boolean;
  overallRating?: number;
  tvRating?: number;
  attendance?: number;
}

export interface ShowFinancials {
  gateRevenue: number;
  merchRevenue: number;
  broadcastRevenue: number;
  sponsorRevenue?: number;
  payrollCost: number;
  productionCost: number;
  otherCost: number;
  totalRevenue: number;
  totalCost: number;
  netProfit: number;
}

export interface ShowResult {
  week: number;
  showName: string;
  tier: ShowTier;
  venue: string;
  city: string;
  overallRating: number;
  tvRating: number;
  tvRatingDelta: number;
  attendance: number;
  capacity: number;
  peakCrowdHeat: number;
  segments: SegmentResult[];
  financials: ShowFinancials;
  matchOfTheNight: string;
  newsBullets: string[];
  pressReactions?: PressReaction[];
  mvpWrestler?: { wrestlerId: string; name: string; rating: number };
  pleStakesBonus?: {
    gateBonus: number;
    buyrateBonus: number;
    blowoffCount: number;
    titleMatchCount: number;
    productionBoostUsed: boolean;
  };
}

export interface InboxDecisionOption {
  id: string;
  label: string;
  effectHint: string;
}

export interface InboxMessage {
  id: string;
  week: number;
  sender: string;
  role: string;
  subject: string;
  body: string;
  category: 'talent' | 'network' | 'medical' | 'scouting' | 'finance';
  read: boolean;
  resolved: boolean;
  relatedWrestlerId?: string;
  decisionOptions?: InboxDecisionOption[];
  resolutionNote?: string;
}

export interface FinancialRecord {
  week: number;
  label: string;
  revenue: number;
  expense: number;
  net: number;
  balanceAfter: number;
}

export interface PromotionConfig {
  id: PromotionId;
  name: string;
  shortName: string;
  tagline: string;
  homeCity: string;
  tvShowName: string;
  tierLabel: string;
  difficulty: 'Established' | 'Balanced' | 'Challenging';
  startingBalance: number;
  startingFanBase: number;
  startingTvRating: number;
  startingPrestige: number;
  broadcastFeePerTv: number;
  broadcastFeePerPpv: number;
  avgTicketPrice: number;
  productionCostTv: number;
  productionCostPpv: number;
  accentStyle: string;
  styleIdentity: string;
}

export interface RivalStar {
  name: string;
  alignment: Alignment;
  role: 'Main Event' | 'Upper Midcard' | 'Women’s Ace';
  popularity: number;
  momentum: number;
  style: WrestlingStyle;
}

export interface RivalTitle {
  id: string;
  name: string;
  division: 'world' | 'secondary' | 'women';
  holder: string;
  prestige: number;
  defenses: number;
  wonWeek: number;
}

export interface RivalMegaFeud {
  id: string;
  title: string;
  stars: [string, string];
  heat: number;
  blowoffWeek: number;
  active: boolean;
}

export interface RivalCounterProgram {
  targetWeek: number;
  eventName: string;
  headlineMatch: string;
  strength: number; // star rating target (e.g. 4.05 - 4.55)
  tvPressure: number; // potential TV rating drag if player loses the night
}

export interface RivalPromotion {
  id: string;
  name: string;
  shortName: string;
  homeCity: string;
  tvShowName: string;
  styleIdentity: string;
  tvRating: number;
  tvRatingDelta: number;
  fanBase: number;
  prestige: number;
  avgShowRating: number;
  lastShowRating: number;
  lastAttendance: number;
  topStar: string;
  worldChampion: string;
  tvRatingHistory: { week: number; rating: number }[];
  recentHeadline: string;
  momentumTrend: 'rising' | 'steady' | 'cooling';
  roster?: RivalStar[];
  titles?: RivalTitle[];
  megaFeuds?: RivalMegaFeud[];
  counterProgram?: RivalCounterProgram | null;
  weeklyWinsVsPlayer?: number;
  weeklyLossesVsPlayer?: number;
  recentShowRatings?: number[];
}

export interface IndustryHeadline {
  week: number;
  promotionShort: string;
  text: string;
}

export interface ChemistryPair {
  a: string;
  b: string;
  value: number;
  label: string;
}

export interface ValidationIssue {
  level: 'error' | 'warning';
  segmentId?: string;
  message: string;
}

export interface PairHistoryEntry {
  key: string;
  a: string;
  b: string;
  matches: number;
  winsA: number;
  winsB: number;
  lastMatchWeek: number;
  recentMatchWeeks: number[];
  tension: number; // -100 (friendly) to +100 (bitter bad blood)
  lastOutcome: string;
}

export interface CustomMatchType {
  id: string;
  label: string;
  minParticipants: number;
  maxParticipants: number;
  heatBonus: number;
  injuryMult: number;
  sweetSpotMin: number;
}

export type TeamKind = 'tag_team' | 'faction';

export type ManagerStyle = 'mouthpiece' | 'strategist' | 'enforcer' | 'executive';

export interface Faction {
  id: string;
  name: string;
  kind: TeamKind;
  alignment: Alignment;
  memberIds: string[];
  leaderId?: string | null;
  managerName?: string;
  managerStyle?: ManagerStyle;
  chemistry: number; // 0-100
  wins: number;
  losses: number;
  active: boolean;
  formedWeek: number;
  description: string;
}

export interface RatingFactor {
  label: string;
  delta: number;
  tone: 'pos' | 'neg' | 'neutral';
}

export interface PressReaction {
  id: string;
  source: string;
  role: 'fan' | 'press' | 'insider';
  sentiment: 'hype' | 'positive' | 'mixed' | 'critical';
  text: string;
}

export type ContractPerk = 'none' | 'push_promise' | 'title_shot' | 'creative_control';

export interface ContractOffer {
  weeklyWage: number;
  weeks: number;
  exclusive: boolean;
  signingBonus: number;
  perk: ContractPerk;
}

export interface NegotiationRoundLog {
  round: number;
  offer: ContractOffer;
  reply: string;
  outcome: 'accepted' | 'counter' | 'walk_away';
}

export interface NegotiationSession {
  targetType: 'free_agent' | 'renewal';
  wrestlerId: string;
  wrestlerName: string;
  round: number;
  maxRounds: number;
  patience: number; // 0-100
  status: 'open' | 'accepted' | 'walked_away';
  rivalInterest: 'low' | 'medium' | 'high';
  rivalBidder?: string;
  counterWage: number;
  counterWeeks: number;
  counterBonus: number;
  agentReply: string;
  history: NegotiationRoundLog[];
  acceptedOffer?: ContractOffer;
}

export interface QuickSimWeekSummary {
  week: number;
  showName: string;
  tier: ShowTier;
  overallRating: number;
  tvRating: number;
  tvRatingDelta: number;
  netProfit: number;
  titleChanges: string[];
  injuries: string[];
  dramaCount: number;
}

export interface GameSettings {
  budgetDifficulty: number; // 0.6 (Generous) to 1.5 (Cutthroat), default 1.0
  rivalAggression: number; // 0.6 (Calm) to 1.5 (Fierce), default 1.0
  soundEnabled?: boolean;
}

export interface StorylineSuggestion {
  id: string;
  title: string;
  summary: string;
  participantIds: string[];
  archetype: StorylineArchetype;
  estimatedHeat: number;
  estimatedIntensity: 1 | 2 | 3;
  reason: string;
}

export type SponsorObjectiveType =
  | 'stipulation_match'
  | 'womens_match'
  | 'tag_showcase'
  | 'high_attendance'
  | 'clean_main_event';

export interface TvNetworkDeal {
  id: string;
  networkName: string;
  tierLabel: string;
  weeklyPayout: number;
  ppvBonus: number;
  targetTvRating: number;
  weeksRemaining: number;
  signedWeek: number;
  consecutiveMisses: number;
}

export interface ArenaSponsorDeal {
  id: string;
  brandName: string;
  tagline: string;
  accentColor: string;
  objectiveType: SponsorObjectiveType;
  objectiveLabel: string;
  bonusPerHit: number;
  weeksRemaining: number;
  timesCompleted: number;
}

export interface MoneyInTheBankCase {
  id: string;
  label: string;
  division: 'men' | 'women';
  holderId: string | null;
  wonWeek: number;
  expiresWeek: number;
}

export interface ContenderShot {
  id: string;
  wrestlerId: string;
  championshipId: string;
  earnedWeek: number;
  sourceLabel: string;
  expiresWeek?: number;
}

export type GmActionId = 'recovery_day' | 'ple_media_blitz' | 'ple_pyro_upgrade';

export interface RoadToPleSummary {
  nextPle: ShowCalendarEntry | null;
  weeksUntil: number;
  readinessScore: number;
  hotFeudsReady: number;
  activeContenderShots: number;
  productionBoostActive: boolean;
  hypeBonusPct: number;
  projectedGateBonusPct: number;
}

export interface GameState {
  saveVersion: number;
  promotionId: PromotionId;
  promotion: PromotionConfig;
  week: number;
  year: number;
  balance: number;
  fanBase: number;
  tvRating: number;
  tvRatingHistory: { week: number; rating: number; showName: string }[];
  prestige: number;
  boardConfidence: number;
  roster: Wrestler[];
  freeAgents: Wrestler[];
  championships: Championship[];
  storylines: Storyline[];
  calendar: ShowCalendarEntry[];
  currentCard: BookedSegment[];
  showHistory: ShowResult[];
  lastShowResult: ShowResult | null;
  inbox: InboxMessage[];
  ledger: FinancialRecord[];
  chemistry: ChemistryPair[];
  rivals?: RivalPromotion[];
  industryNews?: IndustryHeadline[];
  pairHistory?: Record<string, PairHistoryEntry>;
  customMatchTypes?: CustomMatchType[];
  factions?: Faction[];
  settings?: GameSettings;
  tvDeal?: TvNetworkDeal;
  sponsorDeal?: ArenaSponsorDeal;
  briefcases?: MoneyInTheBankCase[];
  contenderShots?: ContenderShot[];
  gmActionsUsedWeek?: number;
  pleProductionBoost?: boolean;
  pleHypeBonus?: number;
  lastSavedAt: string;
}

export type NavView =
  | 'office'
  | 'book'
  | 'roster'
  | 'wrestler_profile'
  | 'storylines'
  | 'championships'
  | 'competition'
  | 'scouting'
  | 'calendar'
  | 'finances'
  | 'inbox';
