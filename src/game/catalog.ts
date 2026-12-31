import { PromoType, StorylineArchetype, Wrestler } from './types';
import { WRESTLER_PORTRAIT_URLS } from './portraits';

export interface PromoTypeMeta {
  label: string;
  shortDesc: string;
  sweetSpotMin: number;
  heatBonus: number;
  storylineHeatBonus: number;
  ratingDelta: number;
  micWeight: number;
  charismaWeight: number;
  minSpeakers: number;
  maxSpeakers: number;
  brawlRisk: number;
}

export const PROMO_TYPE_META: Record<PromoType, PromoTypeMeta> = {
  in_ring_confrontation: {
    label: 'In-Ring Confrontation',
    shortDesc: 'Classic face-to-face war of words',
    sweetSpotMin: 10,
    heatBonus: 6,
    storylineHeatBonus: 4,
    ratingDelta: 2,
    micWeight: 0.48,
    charismaWeight: 0.38,
    minSpeakers: 2,
    maxSpeakers: 4,
    brawlRisk: 0.08,
  },
  contract_signing: {
    label: 'Contract Signing',
    shortDesc: 'Big-match table signing · huge heat & brawl chance',
    sweetSpotMin: 12,
    heatBonus: 14,
    storylineHeatBonus: 8,
    ratingDelta: 5,
    micWeight: 0.44,
    charismaWeight: 0.42,
    minSpeakers: 2,
    maxSpeakers: 4,
    brawlRisk: 0.22,
  },
  backstage_ambush: {
    label: 'Backstage Ambush',
    shortDesc: 'Surprise attack · gritty intensity & rivalry surge',
    sweetSpotMin: 6,
    heatBonus: 12,
    storylineHeatBonus: 7,
    ratingDelta: 1,
    micWeight: 0.22,
    charismaWeight: 0.56,
    minSpeakers: 2,
    maxSpeakers: 4,
    brawlRisk: 0.3,
  },
  open_challenge: {
    label: 'Open Challenge',
    shortDesc: 'Bold call-out to anyone in the locker room',
    sweetSpotMin: 8,
    heatBonus: 8,
    storylineHeatBonus: 3,
    ratingDelta: 2,
    micWeight: 0.45,
    charismaWeight: 0.45,
    minSpeakers: 1,
    maxSpeakers: 2,
    brawlRisk: 0.05,
  },
  championship_ceremony: {
    label: 'Championship Ceremony',
    shortDesc: 'Spotlight title celebration & challenger stare-down',
    sweetSpotMin: 10,
    heatBonus: 10,
    storylineHeatBonus: 6,
    ratingDelta: 3,
    micWeight: 0.4,
    charismaWeight: 0.48,
    minSpeakers: 1,
    maxSpeakers: 4,
    brawlRisk: 0.14,
  },
  pipebomb: {
    label: 'Unscripted Shoot Promo',
    shortDesc: 'High-risk mic clinic · rewards elite talkers',
    sweetSpotMin: 9,
    heatBonus: 15,
    storylineHeatBonus: 6,
    ratingDelta: 6,
    micWeight: 0.65,
    charismaWeight: 0.25,
    minSpeakers: 1,
    maxSpeakers: 2,
    brawlRisk: 0.02,
  },
  sit_down_interview: {
    label: 'Sit-Down Interview',
    shortDesc: 'Personal storytelling · adds depth to babyfaces & heels',
    sweetSpotMin: 8,
    heatBonus: 4,
    storylineHeatBonus: 5,
    ratingDelta: 3,
    micWeight: 0.52,
    charismaWeight: 0.32,
    minSpeakers: 1,
    maxSpeakers: 2,
    brawlRisk: 0.0,
  },
  video_package: {
    label: 'Hype Video Package',
    shortDesc: 'High-gloss broadcast vignette · zero fatigue risk',
    sweetSpotMin: 5,
    heatBonus: 9,
    storylineHeatBonus: 5,
    ratingDelta: 2,
    micWeight: 0.2,
    charismaWeight: 0.5,
    minSpeakers: 1,
    maxSpeakers: 4,
    brawlRisk: 0.0,
  },
  faction_formation: {
    label: 'Alliance / Faction Reveal',
    shortDesc: 'Shocking partnership or new stable unveiling',
    sweetSpotMin: 10,
    heatBonus: 11,
    storylineHeatBonus: 6,
    ratingDelta: 3,
    micWeight: 0.38,
    charismaWeight: 0.5,
    minSpeakers: 2,
    maxSpeakers: 4,
    brawlRisk: 0.12,
  },
  announcement: {
    label: 'Return / Career Announcement',
    shortDesc: 'Major life or comeback update from the center ring',
    sweetSpotMin: 8,
    heatBonus: 10,
    storylineHeatBonus: 4,
    ratingDelta: 2,
    micWeight: 0.45,
    charismaWeight: 0.45,
    minSpeakers: 1,
    maxSpeakers: 2,
    brawlRisk: 0.04,
  },
};

export interface StorylineTemplate {
  id: StorylineArchetype;
  label: string;
  tagline: string;
  defaultIntensity: 1 | 2 | 3;
  startingHeat: number;
  suggestedWeeks: number;
  heatBonusPerSegment: number;
  defaultSummary: string;
}

export const STORYLINE_TEMPLATES: StorylineTemplate[] = [
  {
    id: 'championship_chase',
    label: 'Championship Chase',
    tagline: 'Contender hunts the reigning titleholder',
    defaultIntensity: 2,
    startingHeat: 54,
    suggestedWeeks: 6,
    heatBonusPerSegment: 3,
    defaultSummary: 'After earning top contender status, the challenger refuses to leave empty-handed until the gold changes hands.',
  },
  {
    id: 'betrayal',
    label: 'Betrayal & Turn',
    tagline: 'Former ally strikes from behind',
    defaultIntensity: 3,
    startingHeat: 62,
    suggestedWeeks: 5,
    heatBonusPerSegment: 4,
    defaultSummary: 'A trusted ally turned their back in the middle of the ring, shattering a longtime friendship into bitter vengeance.',
  },
  {
    id: 'underdog_rise',
    label: 'Underdog Miracle Run',
    tagline: 'Outmatched fan favorite defies odds',
    defaultIntensity: 2,
    startingHeat: 48,
    suggestedWeeks: 8,
    heatBonusPerSegment: 3,
    defaultSummary: 'Dismissed as too small and unproven, an underdog keeps surviving punishing battles to win over the arena.',
  },
  {
    id: 'respect_rivalry',
    label: 'Respect & Pure Competition',
    tagline: 'Two elite athletes chasing perfection',
    defaultIntensity: 1,
    startingHeat: 46,
    suggestedWeeks: 6,
    heatBonusPerSegment: 2,
    defaultSummary: 'No shortcuts or excuses — two ring generals collide repeatedly to prove who truly owns the canvas.',
  },
  {
    id: 'blood_feud',
    label: 'No-Mercy Blood Feud',
    tagline: 'Personal hatred beyond the belt',
    defaultIntensity: 3,
    startingHeat: 66,
    suggestedWeeks: 4,
    heatBonusPerSegment: 4,
    defaultSummary: 'Professional boundaries are gone. Backstage ambushes and family insults have pushed this feud to a breaking point.',
  },
  {
    id: 'corporate_struggle',
    label: 'Power Struggle',
    tagline: 'Rebel star clashes with top brass',
    defaultIntensity: 2,
    startingHeat: 56,
    suggestedWeeks: 8,
    heatBonusPerSegment: 3,
    defaultSummary: 'One outspoken star accuses management of stacking the deck, igniting a rebellion across weekly television.',
  },
  {
    id: 'open_challenge_series',
    label: 'Open Challenge Gauntlet',
    tagline: 'Fighting champion takes all comers',
    defaultIntensity: 1,
    startingHeat: 45,
    suggestedWeeks: 6,
    heatBonusPerSegment: 2,
    defaultSummary: 'Weekly open defenses test stamina and grit until the wrong challenger finally answers the bell.',
  },
  {
    id: 'legend_vs_phenom',
    label: 'Icon vs. Rising Phenom',
    tagline: 'Torch-passing clash of generations',
    defaultIntensity: 2,
    startingHeat: 60,
    suggestedWeeks: 6,
    heatBonusPerSegment: 3,
    defaultSummary: 'A decorated veteran fights to prove one prime run remains against the hottest breakout athlete in the business.',
  },
  {
    id: 'tag_dissension',
    label: 'Tag Team Implosion',
    tagline: 'Miscommunication threatens a duo',
    defaultIntensity: 1,
    startingHeat: 44,
    suggestedWeeks: 5,
    heatBonusPerSegment: 2,
    defaultSummary: 'Costly blind tags and bruised egos slowly fracture a once-dominant partnership.',
  },
  {
    id: 'stolen_spotlight',
    label: 'Stolen Spotlight',
    tagline: 'Jealousy over main-event status',
    defaultIntensity: 2,
    startingHeat: 50,
    suggestedWeeks: 5,
    heatBonusPerSegment: 3,
    defaultSummary: 'One star is convinced their rival took the poster slot and push they rightfully earned.',
  },
  {
    id: 'faction_war',
    label: 'Faction Warfare',
    tagline: 'Stable dominance vs. locker-room resistance',
    defaultIntensity: 3,
    startingHeat: 58,
    suggestedWeeks: 10,
    heatBonusPerSegment: 4,
    defaultSummary: 'A ruthless alliance runs roughshod over the broadcast until outnumbered rivals band together.',
  },
  {
    id: 'career_on_line',
    label: 'Stakes / Career on the Line',
    tagline: 'Win or leave the promotion',
    defaultIntensity: 3,
    startingHeat: 64,
    suggestedWeeks: 4,
    heatBonusPerSegment: 4,
    defaultSummary: 'With everything at risk in the blowoff stipulation, neither side can afford a single mistake.',
  },
];

// Lightweight real-world wrestler portrait URLs (250px Wikimedia Commons thumbnails)
export const WRESTLER_PORTRAITS: Record<string, string> = WRESTLER_PORTRAIT_URLS;

const SIGNATURE_MOVES: Record<string, string> = {
  // WWE RAW
  raw_gunther: 'Imperial Chop',
  raw_punk: 'Anaconda Vise',
  raw_seth: 'Pedigree',
  raw_drew: 'Future Shock DDT',
  raw_jey: 'Uso Splash',
  raw_bron: 'Military Press Powerslam',
  raw_sami: 'Blue Thunder Bomb',
  raw_finn: '1916',
  raw_jd: 'Devil Inside',
  raw_dom: '619',
  raw_priest: 'South of Heaven',
  raw_sheamus: 'Ten Beats of the Bodhrán',
  raw_bronson: 'Senton Bomb',
  raw_kaiser: 'Penalty Kick',
  raw_gable: 'Ankle Lock',
  raw_penta: 'Penta Driver',
  raw_ilja: 'Constantine Special',
  raw_rhea: 'Prism Trap',
  raw_liv: 'Codebreaker',
  raw_iyo: 'Over the Moonsault',
  raw_lyra: 'Nightwing',
  raw_becky: 'Dis-arm-her',
  raw_raquel: 'Chingona Bomb',
  raw_shayna: 'Kirifuda Clutch',
  raw_zoey: 'Z360',
  // WWE SmackDown
  sd_cody: 'Cody Cutter',
  sd_roman: 'Superman Punch',
  sd_ko: 'Pop-up Powerbomb',
  sd_orton: 'Draping DDT',
  sd_laknight: 'Jumping Elbow Drop',
  sd_solo: 'Spinning Solo',
  sd_jacob: 'Springboard Moonsault',
  sd_tama: 'Gun Stun',
  sd_jimmy: 'Superkick',
  sd_nakamura: 'Reverse Exploder',
  sd_gargano: 'Garga-No-Escape',
  sd_ciampa: 'Willow’s Bell',
  sd_melo: 'First 48',
  sd_andrade: 'Three Amigos',
  sd_santos: 'Phantom Driver',
  sd_braun: 'Running Powerslam',
  sd_rey: '619',
  sd_tiffany: 'Prettiest Moonsault Ever',
  sd_bianca: '450 Splash',
  sd_nia: 'Samoan Drop',
  sd_bayley: 'Rose Plant',
  sd_naomi: 'Split-Legged Moonsault',
  sd_chelsea: 'Unprettier',
  sd_jade: 'Pump Kick',
  sd_charlotte: 'Figure-Eight Leglock',
  // AEW
  aew_mox: 'Paradigm Shift',
  aew_ospreay: 'OsCutter',
  aew_swerve: 'Swerve Stomp',
  aew_mjf: 'Heat Seeker',
  aew_okada: 'Tombstone Piledriver',
  aew_omega: 'V-Trigger',
  aew_hangman: 'Deadeye',
  aew_takeshita: 'Blue Thunder Bomb',
  aew_darby: 'Code Red',
  aew_claudio: 'Giant Swing',
  aew_matt: 'Meltzer Driver',
  aew_nick: '450 Splash',
  aew_orange: 'Beach Break',
  aew_fletcher: 'Michinoku Driver',
  aew_copeland: 'Impaler DDT',
  aew_pac: 'Brutalizer',
  aew_joe: 'Coquina Clutch',
  aew_toni: 'Hip Attack',
  aew_mercedes: 'Bank Statement',
  aew_mariah: 'Mayday',
  aew_hayter: 'Ripcord Lariat',
  aew_stat: 'Saturday Night Fever',
  aew_willow: 'Babe With The Powerbomb',
  aew_britt: 'Lockjaw',
  aew_rosa: 'Fire Thunder Driver',
  // Free Agents
  fa_jericho: 'Walls of Jericho',
  fa_fenix: 'Frog Splash',
  fa_vaquer: 'SVB Backbreaker',
  fa_giulia: 'Northern Lights Bomb',
  fa_malakai: 'Dante’s Inferno',
  fa_matthews: 'Curb Stomp',
  fa_starks: 'Tornado DDT',
  fa_cardona: 'Rough Ryder',
  fa_hendry: 'Standing Ovation Chokeslam',
};

const TRAIT_POOL = [
  'Big-Match Player',
  'Locker Room Leader',
  'Ring General',
  'Crowd Magnet',
  'Iron Workhorse',
  'Mic Technician',
  'High-Risk Showstopper',
  'Cold Tactician',
];

export function getWrestlerPortrait(w: Pick<Wrestler, 'id' | 'portraitUrl'>): string | undefined {
  return w.portraitUrl ?? WRESTLER_PORTRAITS[w.id];
}

export function getWrestlerExtras(w: Wrestler): {
  signatureMove: string;
  trait: string;
  potential: number;
  debutYear: number;
  careerPhase: string;
  weeklyMerchEst: number;
  winPct: number;
} {
  const hash = w.id.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  const sig = w.signatureMove ?? SIGNATURE_MOVES[w.id] ?? `${w.style} Suplex`;
  const trait =
    w.trait ??
    (w.attributes.psychology >= 88
      ? 'Ring General'
      : w.attributes.charisma >= 90
      ? 'Crowd Magnet'
      : w.attributes.micSkills >= 86
      ? 'Mic Technician'
      : w.attributes.stamina >= 90
      ? 'Iron Workhorse'
      : TRAIT_POOL[hash % TRAIT_POOL.length]);

  const baseOvr = Math.round(
    (w.attributes.psychology + w.attributes.technical + w.attributes.brawling + w.attributes.charisma) / 4
  );
  const potential =
    w.potential ??
    Math.min(98, baseOvr + (w.age <= 26 ? 12 : w.age <= 30 ? 7 : w.age <= 33 ? 3 : 0));

  const debutYear = w.debutYear ?? Math.max(2009, 2027 - Math.max(2, w.age - 19));
  const careerPhase =
    w.age <= 25 ? 'Rising Prospect' : w.age <= 32 ? 'In Prime' : 'Seasoned Veteran';

  const weeklyMerchEst = Math.round((w.popularity * w.popularity * (w.merchFactor ?? 1)) * 4.2);
  const totalMatches = w.wins + w.losses + w.draws;
  const winPct = totalMatches > 0 ? Math.round((w.wins / totalMatches) * 100) : 0;

  return {
    signatureMove: sig,
    trait,
    potential,
    debutYear,
    careerPhase,
    weeklyMerchEst,
    winPct,
  };
}
