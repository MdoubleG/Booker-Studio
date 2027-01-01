import {
  Alignment,
  BookedSegment,
  Championship,
  ChemistryPair,
  Faction,
  InboxMessage,
  IndustryHeadline,
  PairHistoryEntry,
  PromotionConfig,
  PromotionId,
  PushTier,
  RivalPromotion,
  ShowCalendarEntry,
  Storyline,
  Wrestler,
  WrestlingStyle,
} from './types';
import { WRESTLER_PORTRAITS } from './catalog';
import { pairKey } from './history';

export const PROMOTIONS: Record<PromotionId, PromotionConfig> = {
  wwe_raw: {
    id: 'wwe_raw',
    name: 'WWE Monday Night RAW',
    shortName: 'RAW',
    tagline: 'Flagship Monday night spectacle packed with main-event firepower, heated blood feuds, and world-class women’s action.',
    homeCity: 'Stamford, CT',
    tvShowName: 'Monday Night RAW',
    tierLabel: 'Global Flagship',
    difficulty: 'Established',
    startingBalance: 6_200_000,
    startingFanBase: 5_400_000,
    startingTvRating: 3.12,
    startingPrestige: 93,
    broadcastFeePerTv: 380_000,
    broadcastFeePerPpv: 960_000,
    avgTicketPrice: 76,
    productionCostTv: 215_000,
    productionCostPpv: 445_000,
    accentStyle: 'Star Power',
    styleIdentity: 'Mainstream Spectacle',
  },
  wwe_sd: {
    id: 'wwe_sd',
    name: 'WWE Friday Night SmackDown',
    shortName: 'SmackDown',
    tagline: 'The blue brand led by Cody Rhodes, Roman Reigns, and the deepest tag & women’s divisions in sports entertainment.',
    homeCity: 'Stamford, CT',
    tvShowName: 'Friday Night SmackDown',
    tierLabel: 'Prime-Time Flagship',
    difficulty: 'Established',
    startingBalance: 5_900_000,
    startingFanBase: 5_100_000,
    startingTvRating: 2.96,
    startingPrestige: 92,
    broadcastFeePerTv: 365_000,
    broadcastFeePerPpv: 930_000,
    avgTicketPrice: 74,
    productionCostTv: 205_000,
    productionCostPpv: 430_000,
    accentStyle: 'Drama',
    styleIdentity: 'Cinema & Legacy',
  },
  aew: {
    id: 'aew',
    name: 'All Elite Wrestling',
    shortName: 'AEW',
    tagline: 'Star-studded challenger built on dream matches, fierce factions, high-octane workrate, and international icons.',
    homeCity: 'Jacksonville, FL',
    tvShowName: 'AEW Dynamite',
    tierLabel: 'Major Challenger',
    difficulty: 'Balanced',
    startingBalance: 3_600_000,
    startingFanBase: 2_850_000,
    startingTvRating: 2.24,
    startingPrestige: 86,
    broadcastFeePerTv: 225_000,
    broadcastFeePerPpv: 610_000,
    avgTicketPrice: 60,
    productionCostTv: 150_000,
    productionCostPpv: 300_000,
    accentStyle: 'Workrate',
    styleIdentity: 'Athletic Spectacle',
  },
};

const PPV_NAMES: Record<PromotionId, string[]> = {
  wwe_raw: ['Royal Rumble', 'WrestleMania', 'SummerSlam', 'Survivor Series'],
  wwe_sd: ['Elimination Chamber', 'Backlash', 'Money in the Bank', 'Bad Blood'],
  aew: ['Revolution', 'Double or Nothing', 'All In', 'Full Gear'],
};

const CITIES: Record<PromotionId, { city: string; venue: string; baseCap: number }[]> = {
  wwe_raw: [
    { city: 'New York, NY', venue: 'Madison Square Garden', baseCap: 18500 },
    { city: 'Chicago, IL', venue: 'Allstate Arena', baseCap: 16200 },
    { city: 'Philadelphia, PA', venue: 'Wells Fargo Center', baseCap: 17400 },
    { city: 'Boston, MA', venue: 'TD Garden', baseCap: 16800 },
    { city: 'Toronto, ON', venue: 'Scotiabank Arena', baseCap: 17200 },
    { city: 'Atlanta, GA', venue: 'State Farm Arena', baseCap: 15900 },
    { city: 'Los Angeles, CA', venue: 'Crypto.com Arena', baseCap: 18200 },
    { city: 'Detroit, MI', venue: 'Little Caesars Arena', baseCap: 16400 },
  ],
  wwe_sd: [
    { city: 'Las Vegas, NV', venue: 'T-Mobile Arena', baseCap: 18000 },
    { city: 'Miami, FL', venue: 'Kaseya Center', baseCap: 16500 },
    { city: 'Dallas, TX', venue: 'American Airlines Center', baseCap: 17600 },
    { city: 'San Diego, CA', venue: 'Pechanga Arena', baseCap: 14800 },
    { city: 'Seattle, WA', venue: 'Climate Pledge Arena', baseCap: 16800 },
    { city: 'Denver, CO', venue: 'Ball Arena', baseCap: 16900 },
    { city: 'Nashville, TN', venue: 'Bridgestone Arena', baseCap: 15600 },
    { city: 'London, UK', venue: 'The O2 Arena', baseCap: 18400 },
  ],
  aew: [
    { city: 'Chicago, IL', venue: 'Wintrust Arena', baseCap: 10400 },
    { city: 'Jacksonville, FL', venue: 'Daily’s Place', baseCap: 8800 },
    { city: 'Las Vegas, NV', venue: 'MGM Grand Garden Arena', baseCap: 12200 },
    { city: 'London, UK', venue: 'Wembley Arena', baseCap: 12800 },
    { city: 'New York, NY', venue: 'Arthur Ashe Stadium', baseCap: 14200 },
    { city: 'Toronto, ON', venue: 'Coca-Cola Coliseum', baseCap: 9800 },
    { city: 'Washington, DC', venue: 'Entertainment & Sports Arena', baseCap: 8600 },
    { city: 'Seattle, WA', venue: 'Climate Pledge Arena', baseCap: 11400 },
  ],
};

export function buildCalendar(promotionId: PromotionId, startWeek = 1, count = 16): ShowCalendarEntry[] {
  const promo = PROMOTIONS[promotionId];
  const ppvs = PPV_NAMES[promotionId];
  const cityPool = CITIES[promotionId];
  const entries: ShowCalendarEntry[] = [];

  for (let i = 0; i < count; i++) {
    const week = startWeek + i;
    const isPpv = week % 4 === 0;
    const loc = cityPool[(week - 1) % cityPool.length];
    const ppvIndex = (Math.floor(week / 4) - 1) % ppvs.length;
    const capacity = Math.round((loc.baseCap * (isPpv ? 1.38 : 1)) / 100) * 100;

    entries.push({
      week,
      name: isPpv ? ppvs[ppvIndex] : promo.tvShowName,
      tier: isPpv ? 'ppv' : 'tv',
      venue: isPpv && promotionId !== 'aew' ? `${loc.venue} Stadium` : loc.venue,
      city: loc.city,
      capacity,
      targetMinutes: isPpv ? 140 : 90,
      completed: false,
    });
  }
  return entries;
}

interface WSeed {
  id: string;
  name: string;
  monogram: string;
  gender: 'male' | 'female';
  origin: string;
  age: number;
  height: string;
  weight: string;
  style: WrestlingStyle;
  finisher: string;
  alignment: Alignment;
  push: PushTier;
  pop: number;
  mom: number;
  mor: number;
  cond: number;
  attrs: [number, number, number, number, number, number, number, number]; // psy, tec, bra, fly, mic, cha, sta, saf
  wage: number;
  weeks: number;
  w: number;
  l: number;
  d?: number;
  streak: number;
  bio: string;
  ratings: number[];
  injury?: { name: string; weeksRemaining: number; severity: 'minor' | 'moderate' | 'major' } | null;
  isFreeAgent?: boolean;
}

function makeW(s: WSeed): Wrestler {
  const [psychology, technical, brawling, highFlying, micSkills, charisma, stamina, safety] = s.attrs;
  const portraitUrl = WRESTLER_PORTRAITS[s.id];
  const base: Wrestler = {
    id: s.id,
    name: s.name,
    monogram: s.monogram,
    gender: s.gender,
    origin: s.origin,
    age: s.age,
    height: s.height,
    weight: s.weight,
    style: s.style,
    finisher: s.finisher,
    alignment: s.alignment,
    push: s.push,
    popularity: s.pop,
    momentum: s.mom,
    morale: s.mor,
    condition: s.cond,
    attributes: { psychology, technical, brawling, highFlying, micSkills, charisma, stamina, safety },
    contract: s.isFreeAgent
      ? { weeklyWage: 0, weeksRemaining: 0, exclusive: false }
      : { weeklyWage: s.wage, weeksRemaining: s.weeks, exclusive: true },
    wins: s.w,
    losses: s.l,
    draws: s.d ?? 0,
    winStreak: s.streak,
    injury: s.injury ?? null,
    resting: false,
    lastAppearanceWeek: 0,
    askingWage: s.isFreeAgent ? s.wage : Math.round(s.wage * 1.1),
    scouted: true,
    bio: s.bio,
    recentRatings: s.ratings,
    crowdReaction:
      s.alignment === 'face'
        ? Math.min(92, Math.max(18, Math.round(s.pop * 0.72)))
        : -Math.min(92, Math.max(18, Math.round(s.pop * 0.72))),
  };
  return portraitUrl ? { ...base, portraitUrl } : base;
}

export function getInitialRoster(promotionId: PromotionId): {
  roster: Wrestler[];
  championships: Championship[];
  storylines: Storyline[];
  chemistry: ChemistryPair[];
  inbox: InboxMessage[];
  defaultCard: BookedSegment[];
} {
  if (promotionId === 'wwe_raw') {
    const roster: Wrestler[] = [
      // Men (18)
      makeW({ id: 'raw_cena', name: 'John Cena', monogram: 'JC', gender: 'male', origin: 'West Newbury, MA', age: 47, height: '6\'1"', weight: '251 lb', style: 'Showman', finisher: 'Attitude Adjustment', alignment: 'face', push: 'main_event', pop: 96, mom: 86, mor: 92, cond: 94, attrs: [92, 74, 86, 52, 95, 97, 86, 94], wage: 48000, weeks: 40, w: 14, l: 2, streak: 4, bio: 'Sixteen-time World Champion bringing hustle, loyalty, and respect to Monday Night RAW.', ratings: [4.25, 4.5, 4.25] }),
      makeW({ id: 'raw_gunther', name: 'Gunther', monogram: 'GU', gender: 'male', origin: 'Vienna, AT', age: 37, height: '6\'4"', weight: '250 lb', style: 'Striker', finisher: 'Powerbomb', alignment: 'heel', push: 'main_event', pop: 89, mom: 90, mor: 88, cond: 96, attrs: [95, 92, 95, 42, 84, 88, 92, 93], wage: 36000, weeks: 44, w: 17, l: 1, streak: 7, bio: 'The Ring General carrying the World Heavyweight Championship with crushing chops and relentless discipline.', ratings: [4.5, 4.75, 4.5] }),
      makeW({ id: 'raw_punk', name: 'CM Punk', monogram: 'CP', gender: 'male', origin: 'Chicago, IL', age: 46, height: '6\'2"', weight: '218 lb', style: 'Brawler', finisher: 'GTS', alignment: 'face', push: 'main_event', pop: 95, mom: 88, mor: 85, cond: 88, attrs: [94, 84, 85, 58, 98, 96, 78, 88], wage: 46000, weeks: 36, w: 11, l: 3, streak: 3, bio: 'Best in the World on the microphone and lightning rod for every bitter Monday night blood feud.', ratings: [4.75, 4.25, 4.5] }),
      makeW({ id: 'raw_seth', name: 'Seth Rollins', monogram: 'SR', gender: 'male', origin: 'Davenport, IA', age: 38, height: '6\'1"', weight: '217 lb', style: 'Showman', finisher: 'Curb Stomp', alignment: 'face', push: 'main_event', pop: 92, mom: 85, mor: 87, cond: 91, attrs: [92, 90, 80, 88, 90, 93, 90, 91], wage: 39000, weeks: 40, w: 13, l: 4, streak: 2, bio: 'Workhorse visionary who turns every RAW main event into unforgettable theatre.', ratings: [4.25, 4.5, 4.5] }),
      makeW({ id: 'raw_drew', name: 'Drew McIntyre', monogram: 'DM', gender: 'male', origin: 'Ayr, UK', age: 39, height: '6\'5"', weight: '265 lb', style: 'Powerhouse', finisher: 'Claymore', alignment: 'heel', push: 'main_event', pop: 89, mom: 85, mor: 82, cond: 94, attrs: [89, 79, 91, 62, 91, 89, 84, 89], wage: 33000, weeks: 38, w: 12, l: 5, streak: 2, bio: 'Relentless Scottish Warrior fueled by bitter grudges and devastating Claymore kicks.', ratings: [4.5, 4.25, 4.25] }),
      makeW({ id: 'raw_jey', name: 'Jey Uso', monogram: 'JU', gender: 'male', origin: 'San Francisco, CA', age: 39, height: '6\'2"', weight: '242 lb', style: 'Showman', finisher: 'Uso Splash', alignment: 'face', push: 'upper_mid', pop: 91, mom: 88, mor: 93, cond: 96, attrs: [84, 75, 82, 78, 85, 93, 87, 90], wage: 25000, weeks: 40, w: 14, l: 4, streak: 4, bio: 'Main Event Jey Uso brings electric arena entrances and top merchandise velocity.', ratings: [4.0, 4.25, 4.0] }),
      makeW({ id: 'raw_bron', name: 'Bron Breakker', monogram: 'BB', gender: 'male', origin: 'Woodstock, GA', age: 27, height: '6\'0"', weight: '232 lb', style: 'Powerhouse', finisher: 'Spear', alignment: 'heel', push: 'upper_mid', pop: 81, mom: 89, mor: 90, cond: 98, attrs: [80, 78, 89, 72, 77, 85, 92, 88], wage: 18500, weeks: 50, w: 14, l: 2, streak: 6, bio: 'Explosive next-generation juggernaut reigning as Intercontinental Champion.', ratings: [3.75, 4.0, 4.25] }),
      makeW({ id: 'raw_sami', name: 'Sami Zayn', monogram: 'SZ', gender: 'male', origin: 'Laval, QC', age: 40, height: '6\'1"', weight: '212 lb', style: 'Technician', finisher: 'Helluva Kick', alignment: 'face', push: 'upper_mid', pop: 86, mom: 80, mor: 88, cond: 93, attrs: [93, 88, 79, 79, 89, 90, 86, 92], wage: 21000, weeks: 28, w: 10, l: 6, streak: 1, bio: 'Beloved underdog storyteller elevating every emotional rivalry he enters.', ratings: [4.25, 4.0, 4.0] }),
      makeW({ id: 'raw_finn', name: 'Finn Bálor', monogram: 'FB', gender: 'male', origin: 'Bray, IE', age: 43, height: '5\'11"', weight: '190 lb', style: 'Technician', finisher: 'Coup de Grâce', alignment: 'heel', push: 'midcard', pop: 80, mom: 77, mor: 81, cond: 94, attrs: [89, 88, 74, 86, 79, 84, 87, 94], wage: 17500, weeks: 30, w: 9, l: 6, streak: 2, bio: 'Decorated veteran co-holding the World Tag Team Championship for The Judgment Day.', ratings: [3.75, 4.0, 3.75] }),
      makeW({ id: 'raw_jd', name: 'JD McDonagh', monogram: 'JM', gender: 'male', origin: 'Bray, IE', age: 34, height: '5\'10"', weight: '190 lb', style: 'Technician', finisher: 'Devlin Side', alignment: 'heel', push: 'opener', pop: 65, mom: 72, mor: 84, cond: 96, attrs: [82, 86, 74, 78, 74, 71, 87, 91], wage: 8800, weeks: 36, w: 7, l: 8, streak: 2, bio: 'Tenacious Irish Ace partnering with mentor Finn Bálor as Tag Team Champion.', ratings: [3.5, 3.75, 3.5] }),
      makeW({ id: 'raw_dom', name: 'Dominik Mysterio', monogram: 'DM', gender: 'male', origin: 'San Diego, CA', age: 27, height: '6\'1"', weight: '200 lb', style: 'High Flyer', finisher: 'Frog Splash', alignment: 'heel', push: 'midcard', pop: 84, mom: 79, mor: 90, cond: 97, attrs: [83, 74, 72, 82, 86, 91, 86, 91], wage: 14500, weeks: 42, w: 7, l: 9, streak: 1, bio: 'Generates deafening boos on command before stealing wins through Judgment Day chaos.', ratings: [3.5, 3.75, 3.75] }),
      makeW({ id: 'raw_priest', name: 'Damian Priest', monogram: 'DP', gender: 'male', origin: 'New York, NY', age: 42, height: '6\'5"', weight: '249 lb', style: 'Powerhouse', finisher: 'South of Heaven', alignment: 'face', push: 'upper_mid', pop: 83, mom: 82, mor: 86, cond: 94, attrs: [85, 79, 88, 71, 82, 86, 86, 90], wage: 22000, weeks: 38, w: 12, l: 4, streak: 3, bio: 'Former World Heavyweight Champion teaming alongside Rhea Ripley as The Terror Twins.', ratings: [4.0, 4.0, 4.25] }),
      makeW({ id: 'raw_sheamus', name: 'Sheamus', monogram: 'SH', gender: 'male', origin: 'Dublin, IE', age: 47, height: '6\'4"', weight: '267 lb', style: 'Brawler', finisher: 'Brogue Kick', alignment: 'face', push: 'midcard', pop: 79, mom: 73, mor: 84, cond: 90, attrs: [86, 76, 93, 46, 80, 82, 84, 88], wage: 18000, weeks: 24, w: 9, l: 6, streak: 1, bio: 'The Celtic Warrior bringing thunderous banger after banger in pursuit of IC gold.', ratings: [4.0, 4.25, 3.75] }),
      makeW({ id: 'raw_bronson', name: 'Bronson Reed', monogram: 'BR', gender: 'male', origin: 'Adelaide, AU', age: 36, height: '6\'0"', weight: '330 lb', style: 'Powerhouse', finisher: 'Tsunami', alignment: 'heel', push: 'midcard', pop: 73, mom: 80, mor: 86, cond: 93, attrs: [80, 72, 91, 66, 70, 77, 82, 85], wage: 13000, weeks: 36, w: 10, l: 5, streak: 3, bio: 'Unstoppable giant delivering earth-shaking Tsunamis to top main-eventers.', ratings: [3.75, 4.0, 3.75] }),
      makeW({ id: 'raw_kaiser', name: 'Ludwig Kaiser', monogram: 'LK', gender: 'male', origin: 'Pinneberg, DE', age: 34, height: '6\'3"', weight: '220 lb', style: 'Technician', finisher: 'Kaiser Driver', alignment: 'heel', push: 'midcard', pop: 70, mom: 74, mor: 85, cond: 96, attrs: [84, 86, 76, 68, 84, 81, 88, 92], wage: 10500, weeks: 34, w: 8, l: 6, streak: 2, bio: 'Poised Imperial lieutenant sharpening crisp European strikes beside Gunther.', ratings: [3.75, 3.75, 3.5] }),
      makeW({ id: 'raw_gable', name: 'Chad Gable', monogram: 'CG', gender: 'male', origin: 'Minneapolis, MN', age: 38, height: '5\'8"', weight: '202 lb', style: 'Technician', finisher: 'Chaos Theory', alignment: 'heel', push: 'midcard', pop: 74, mom: 73, mor: 82, cond: 95, attrs: [88, 94, 72, 74, 84, 79, 91, 95], wage: 12000, weeks: 32, w: 9, l: 7, streak: 1, bio: 'Olympic-caliber mat technician masking bitter arrogance behind American Made discipline.', ratings: [4.0, 4.0, 4.25] }),
      makeW({ id: 'raw_penta', name: 'Penta', monogram: 'PE', gender: 'male', origin: 'Ecatepec, MX', age: 39, height: '5\'11"', weight: '207 lb', style: 'High Flyer', finisher: 'Sacrifice', alignment: 'face', push: 'upper_mid', pop: 80, mom: 86, mor: 92, cond: 96, attrs: [85, 81, 84, 92, 76, 89, 88, 89], wage: 19500, weeks: 44, w: 8, l: 1, streak: 5, bio: 'Cero Miedo luchador taking Monday Night RAW by storm with explosive intensity.', ratings: [4.25, 4.0, 4.25] }),
      makeW({ id: 'raw_ilja', name: 'Ilja Dragunov', monogram: 'ID', gender: 'male', origin: 'Dresden, DE', age: 31, height: '5\'10"', weight: '198 lb', style: 'Striker', finisher: 'Torpedo Moscow', alignment: 'face', push: 'midcard', pop: 71, mom: 72, mor: 82, cond: 70, attrs: [86, 85, 90, 75, 74, 81, 90, 84], wage: 11500, weeks: 40, w: 7, l: 4, streak: 0, injury: { name: 'Knee Sprain', weeksRemaining: 2, severity: 'minor' }, bio: 'Unrelenting striker rehabilitating a minor knee sprain before returning to RAW.', ratings: [4.25, 4.0, 4.25] }),
      // Women (8)
      makeW({ id: 'raw_rhea', name: 'Rhea Ripley', monogram: 'RR', gender: 'female', origin: 'Adelaide, AU', age: 28, height: '5\'7"', weight: '137 lb', style: 'Powerhouse', finisher: 'Riptide', alignment: 'face', push: 'main_event', pop: 93, mom: 90, mor: 92, cond: 95, attrs: [88, 81, 87, 68, 85, 95, 89, 92], wage: 30000, weeks: 46, w: 15, l: 2, streak: 5, bio: 'Global crossover superstar and reigning Women’s World Champion.', ratings: [4.25, 4.5, 4.25] }),
      makeW({ id: 'raw_liv', name: 'Liv Morgan', monogram: 'LM', gender: 'female', origin: 'Elmwood Park, NJ', age: 30, height: '5\'3"', weight: '101 lb', style: 'Showman', finisher: 'ObLIVion', alignment: 'heel', push: 'upper_mid', pop: 83, mom: 84, mor: 88, cond: 94, attrs: [81, 74, 73, 81, 84, 86, 86, 90], wage: 17000, weeks: 34, w: 11, l: 5, streak: 2, bio: 'Devious Judgment Day centerpiece thriving on psychological warfare and heat.', ratings: [3.75, 4.0, 3.75] }),
      makeW({ id: 'raw_iyo', name: 'Iyo Sky', monogram: 'IS', gender: 'female', origin: 'Kamakura, JP', age: 34, height: '5\'1"', weight: '115 lb', style: 'High Flyer', finisher: 'Over the Moonsault', alignment: 'face', push: 'upper_mid', pop: 81, mom: 82, mor: 89, cond: 96, attrs: [88, 87, 74, 96, 70, 86, 92, 92], wage: 16500, weeks: 38, w: 12, l: 4, streak: 3, bio: 'Genius of the Sky delivering breathtaking moonsaults and marquee classics.', ratings: [4.25, 4.25, 4.5] }),
      makeW({ id: 'raw_becky', name: 'Becky Lynch', monogram: 'BL', gender: 'female', origin: 'Limerick, IE', age: 38, height: '5\'6"', weight: '135 lb', style: 'Brawler', finisher: 'Manhandle Slam', alignment: 'face', push: 'main_event', pop: 90, mom: 84, mor: 87, cond: 94, attrs: [91, 82, 81, 68, 92, 93, 85, 91], wage: 28000, weeks: 32, w: 13, l: 3, streak: 3, bio: 'The Man and multi-time world champion anchoring RAW’s Women’s Division.', ratings: [4.25, 4.25, 4.0] }),
      makeW({ id: 'raw_lyra', name: 'Lyra Valkyria', monogram: 'LV', gender: 'female', origin: 'Dublin, IE', age: 28, height: '5\'3"', weight: '125 lb', style: 'High Flyer', finisher: 'Nightwing', alignment: 'face', push: 'midcard', pop: 71, mom: 79, mor: 90, cond: 97, attrs: [79, 82, 70, 84, 72, 76, 87, 91], wage: 9500, weeks: 42, w: 9, l: 3, streak: 4, bio: 'Rising Irish prodigy soaring quickly up the Women’s Championship ladder.', ratings: [3.75, 4.0, 3.75] }),
      makeW({ id: 'raw_raquel', name: 'Raquel Rodriguez', monogram: 'RQ', gender: 'female', origin: 'La Feria, TX', age: 34, height: '6\'0"', weight: '185 lb', style: 'Powerhouse', finisher: 'Tejana Bomb', alignment: 'heel', push: 'midcard', pop: 69, mom: 74, mor: 84, cond: 95, attrs: [76, 70, 86, 54, 68, 74, 83, 89], wage: 10000, weeks: 34, w: 8, l: 5, streak: 2, bio: 'Towering Judgment Day enforcer backing up Liv Morgan at ringside.', ratings: [3.5, 3.5, 3.5] }),
      makeW({ id: 'raw_shayna', name: 'Shayna Baszler', monogram: 'SB', gender: 'female', origin: 'Sioux Falls, SD', age: 44, height: '5\'7"', weight: '136 lb', style: 'Technician', finisher: 'Kirifuda Clutch', alignment: 'heel', push: 'midcard', pop: 66, mom: 68, mor: 79, cond: 94, attrs: [84, 88, 86, 48, 72, 70, 84, 87], wage: 9500, weeks: 26, w: 7, l: 6, streak: 1, bio: 'Submission specialist hunting weak limbs across the women’s locker room.', ratings: [3.5, 3.75, 3.25] }),
      makeW({ id: 'raw_zoey', name: 'Zoey Stark', monogram: 'ZS', gender: 'female', origin: 'Clearfield, UT', age: 30, height: '5\'7"', weight: '140 lb', style: 'Striker', finisher: 'Z360', alignment: 'heel', push: 'opener', pop: 62, mom: 69, mor: 83, cond: 96, attrs: [76, 80, 78, 82, 66, 68, 89, 89], wage: 7500, weeks: 34, w: 6, l: 7, streak: 0, bio: 'Explosive athlete combining sharp knees with fearless springboard agility.', ratings: [3.5, 3.5, 3.5] }),
    ];

    const championships: Championship[] = [
      { id: 'c_raw_world', name: 'World Heavyweight Championship', division: 'world', prestige: 96, holderIds: ['raw_gunther'], wonWeek: -16, defenses: 5, history: [{ holderIds: ['raw_gunther'], holderNames: 'Gunther', wonWeek: -16, defenses: 5 }], beltImageUrl: '/src/assets/images/championship_belt_1798588000118.jpg' },
      { id: 'c_raw_ic', name: 'WWE Intercontinental Championship', division: 'secondary', prestige: 86, holderIds: ['raw_bron'], wonWeek: -8, defenses: 3, history: [{ holderIds: ['raw_bron'], holderNames: 'Bron Breakker', wonWeek: -8, defenses: 3 }], beltImageUrl: '/src/assets/images/championship_belt_1798588000118.jpg' },
      { id: 'c_raw_tag', name: 'World Tag Team Championship', division: 'tag', prestige: 78, holderIds: ['raw_finn', 'raw_jd'], wonWeek: -10, defenses: 2, history: [{ holderIds: ['raw_finn', 'raw_jd'], holderNames: 'Finn Bálor & JD McDonagh', wonWeek: -10, defenses: 2 }], beltImageUrl: '/src/assets/images/championship_belt_1798588000118.jpg' },
      { id: 'c_raw_women', name: 'Women’s World Championship', division: 'women', prestige: 89, holderIds: ['raw_rhea'], wonWeek: -6, defenses: 2, history: [{ holderIds: ['raw_rhea'], holderNames: 'Rhea Ripley', wonWeek: -6, defenses: 2 }], beltImageUrl: '/src/assets/images/championship_belt_1798588000118.jpg' },
    ];

    const storylines: Storyline[] = [
      { id: 's_punk_drew', title: 'Bitter Obsession', summary: 'CM Punk and Drew McIntyre cannot stay separated until one walks out of a brutal stipulation blowoff.', participantIds: ['raw_punk', 'raw_drew'], heat: 68, intensity: 3, startWeek: -3, targetBlowoffWeek: 4, active: true, segmentsRun: 4, archetype: 'blood_feud' },
      { id: 's_gunther_seth', title: 'Throne of the Ring General', summary: 'Seth Rollins targets Gunther’s World Heavyweight Championship in a battle of spectacle vs. discipline.', participantIds: ['raw_gunther', 'raw_seth'], heat: 60, intensity: 2, startWeek: -2, targetBlowoffWeek: 8, active: true, segmentsRun: 2, archetype: 'championship_chase' },
      { id: 's_rhea_liv', title: 'Revenge Tour Reckoning', summary: 'Rhea Ripley and Liv Morgan continue their deeply personal war over the Women’s World Championship.', participantIds: ['raw_rhea', 'raw_liv'], heat: 64, intensity: 3, startWeek: -3, targetBlowoffWeek: 4, active: true, segmentsRun: 4, archetype: 'blood_feud' },
      { id: 's_bron_penta', title: 'Unstoppable Meets Fearless', summary: 'Bron Breakker’s Intercontinental reign meets a wild new challenger in Penta.', participantIds: ['raw_bron', 'raw_penta'], heat: 48, intensity: 2, startWeek: -1, targetBlowoffWeek: 6, active: true, segmentsRun: 1, archetype: 'open_challenge_series' },
    ];

    const chemistry: ChemistryPair[] = [
      { a: 'raw_punk', b: 'raw_drew', value: 15, label: 'Electric Blood Feud' },
      { a: 'raw_gunther', b: 'raw_ilja', value: 16, label: 'Match-of-the-Year Duo' },
      { a: 'raw_finn', b: 'raw_jd', value: 12, label: 'Irish Ace Tandem' },
      { a: 'raw_rhea', b: 'raw_liv', value: 12, label: 'Personal Vendetta' },
      { a: 'raw_rhea', b: 'raw_iyo', value: 13, label: 'Showstealer Chemistry' },
      { a: 'raw_seth', b: 'raw_gunther', value: 11, label: 'Contrast of Styles' },
    ];

    const inbox: InboxMessage[] = [
      {
        id: 'm_raw_net', week: 1, sender: 'Network Executive', role: 'Monday Night Partner',
        subject: 'RAW Season Premiere Mandate',
        body: 'Global streaming numbers peak tonight. Deliver a 4.0★+ card showcasing the World Heavyweight and Women’s World divisions heading toward Royal Rumble.',
        category: 'network', read: false, resolved: false,
        decisionOptions: [
          { id: 'hype_main', label: 'Spotlight Main Feuds', effectHint: '+8 heat on Punk vs Drew' },
          { id: 'promo_blitz', label: 'Run Ad Blitz (-$60k)', effectHint: '+45,000 fans immediately' },
        ],
      },
      {
        id: 'm_raw_iyo', week: 1, sender: 'Iyo Sky', role: 'Women’s Division',
        subject: 'Title Shot Request',
        body: 'My momentum is climbing fast. Give me a featured showcase against the top contenders and I will tear the house down.',
        category: 'talent', read: false, resolved: false, relatedWrestlerId: 'raw_iyo',
        decisionOptions: [
          { id: 'reassure', label: 'Guarantee Featured Bout', effectHint: '+12 morale for Iyo Sky' },
          { id: 'firm', label: 'Stay Patient', effectHint: '-6 morale, keeps schedule flexible' },
        ],
      },
      {
        id: 'm_funny_pyro', week: 1, sender: 'Bleacher Creature Fan Club', role: 'Front Row Fan Mail',
        subject: 'URGENT: Pyrotechnic Smoke Levels',
        body: 'Dear Booker, my seat was in Row 3 and my lungs are currently 40% gunpowder. Also why did the heel win with a rollup? I demand answers or I am bringing a custom sign!',
        category: 'talent', read: false, resolved: false,
        decisionOptions: [
          { id: 'free_shirt', label: 'Send Free Merch Pack (-$5k)', effectHint: '+5,000 fan base morale' },
          { id: 'ignore_fans', label: 'Let Them Cough', effectHint: 'Zero cost · classic heel attitude' },
        ],
      },
      {
        id: 'm_funny_catering', week: 1, sender: 'Backstage Catering Committee', role: 'Locker Room Advisory',
        subject: 'The Vegan Muffin Crisis',
        body: 'Mr. Booker, the locker room protein muffins taste like damp cardboard and despair. Half the roster is threatening to jump to catering in catering trucks across town.',
        category: 'talent', read: false, resolved: false,
        decisionOptions: [
          { id: 'upgrade_catering', label: 'Upgrade Catering Budget (-$12k)', effectHint: '+8 roster morale across the board' },
          { id: 'tough_love', label: 'Eat the Muffins', effectHint: '-4 morale · builds grit' },
        ],
      },
    ];

    const defaultCard: BookedSegment[] = [
      { id: 'seg_1', type: 'promo', promoType: 'in_ring_confrontation', title: 'Opening Promo: CM Punk & Drew McIntyre Clash', participantIds: ['raw_punk', 'raw_drew'], matchType: 'singles', championshipId: null, storylineId: 's_punk_drew', winnerIds: ['raw_punk'], finish: 'clean_pin', roadAgentFocus: 'storytelling', plannedMinutes: 12, isMainEvent: false },
      { id: 'seg_2', type: 'match', title: 'Women’s Showcase: Rhea Ripley vs. Iyo Sky', participantIds: ['raw_rhea', 'raw_iyo'], matchType: 'singles', championshipId: null, storylineId: null, winnerIds: ['raw_rhea'], finish: 'clean_pin', roadAgentFocus: 'workrate', plannedMinutes: 14, isMainEvent: false },
      { id: 'seg_3', type: 'match', title: 'Tag Team Grudge: Bálor & McDonagh vs. Jey Uso & Sami Zayn', participantIds: ['raw_finn', 'raw_jd', 'raw_jey', 'raw_sami'], matchType: 'tag', championshipId: null, storylineId: null, winnerIds: ['raw_finn', 'raw_jd'], finish: 'interference', roadAgentFocus: 'protect_loser', plannedMinutes: 15, isMainEvent: false },
      { id: 'seg_4', type: 'match', title: 'Heavyweight Collision: Damian Priest vs. Bronson Reed', participantIds: ['raw_priest', 'raw_bronson'], matchType: 'no_dq', championshipId: null, storylineId: null, winnerIds: ['raw_priest'], finish: 'clean_pin', roadAgentFocus: 'crowd_pleaser', plannedMinutes: 15, isMainEvent: false },
      { id: 'seg_5', type: 'promo', promoType: 'contract_signing', title: 'Contract Signing: Gunther & Seth Rollins', participantIds: ['raw_gunther', 'raw_seth'], matchType: 'singles', championshipId: null, storylineId: 's_gunther_seth', winnerIds: ['raw_gunther'], finish: 'clean_pin', roadAgentFocus: 'storytelling', plannedMinutes: 11, isMainEvent: false },
      { id: 'seg_6', type: 'match', title: 'Main Event — Intercontinental Championship: Bron Breakker vs. Sheamus', participantIds: ['raw_bron', 'raw_sheamus'], matchType: 'singles', championshipId: 'c_raw_ic', storylineId: null, winnerIds: ['raw_bron'], finish: 'clean_pin', roadAgentFocus: 'crowd_pleaser', plannedMinutes: 19, isMainEvent: true },
    ];

    return { roster, championships, storylines, chemistry, inbox, defaultCard };
  }

  if (promotionId === 'wwe_sd') {
    const roster: Wrestler[] = [
      // Men (17)
      makeW({ id: 'sd_cody', name: 'Cody Rhodes', monogram: 'CR', gender: 'male', origin: 'Atlanta, GA', age: 39, height: '6\'2"', weight: '220 lb', style: 'Showman', finisher: 'Cross Rhodes', alignment: 'face', push: 'main_event', pop: 96, mom: 92, mor: 94, cond: 95, attrs: [93, 84, 83, 72, 94, 96, 88, 92], wage: 45000, weeks: 52, w: 18, l: 2, streak: 9, bio: 'The American Nightmare carrying the Undisputed WWE Championship on Friday nights.', ratings: [4.5, 4.75, 4.5] }),
      makeW({ id: 'sd_roman', name: 'Roman Reigns', monogram: 'RR', gender: 'male', origin: 'Pensacola, FL', age: 39, height: '6\'3"', weight: '265 lb', style: 'Powerhouse', finisher: 'Spear', alignment: 'face', push: 'main_event', pop: 98, mom: 90, mor: 87, cond: 95, attrs: [94, 78, 89, 52, 88, 98, 84, 90], wage: 52000, weeks: 48, w: 12, l: 2, streak: 4, bio: 'The Original Tribal Chief whose presence guarantees instant arena sellouts.', ratings: [4.5, 4.75, 4.5] }),
      makeW({ id: 'sd_ko', name: 'Kevin Owens', monogram: 'KO', gender: 'male', origin: 'Marieville, QC', age: 40, height: '6\'0"', weight: '266 lb', style: 'Brawler', finisher: 'Stunner', alignment: 'heel', push: 'upper_mid', pop: 87, mom: 84, mor: 81, cond: 92, attrs: [90, 81, 90, 68, 92, 88, 81, 88], wage: 26500, weeks: 28, w: 10, l: 6, streak: 2, bio: 'Combative prizefighter turning shattered friendships into vicious title wars.', ratings: [4.25, 4.25, 4.0] }),
      makeW({ id: 'sd_orton', name: 'Randy Orton', monogram: 'RO', gender: 'male', origin: 'St. Louis, MO', age: 44, height: '6\'5"', weight: '275 lb', style: 'Technician', finisher: 'RKO', alignment: 'face', push: 'main_event', pop: 92, mom: 83, mor: 88, cond: 90, attrs: [94, 86, 82, 58, 86, 94, 80, 93], wage: 38000, weeks: 40, w: 13, l: 3, streak: 3, bio: 'The Apex Predator striking out of nowhere with timeless big-match poise.', ratings: [4.25, 4.0, 4.25] }),
      makeW({ id: 'sd_laknight', name: 'LA Knight', monogram: 'LK', gender: 'male', origin: 'Hagerstown, MD', age: 42, height: '6\'1"', weight: '235 lb', style: 'Showman', finisher: 'BFT', alignment: 'face', push: 'upper_mid', pop: 88, mom: 82, mor: 89, cond: 95, attrs: [82, 73, 80, 62, 94, 92, 82, 89], wage: 21500, weeks: 34, w: 11, l: 5, streak: 2, bio: 'Outspoken crowd favorite delivering electric Attitude-era swagger every Friday.', ratings: [3.75, 4.0, 3.75] }),
      makeW({ id: 'sd_solo', name: 'Solo Sikoa', monogram: 'SS', gender: 'male', origin: 'Las Vegas, NV', age: 31, height: '6\'2"', weight: '250 lb', style: 'Brawler', finisher: 'Samoan Spike', alignment: 'heel', push: 'upper_mid', pop: 79, mom: 77, mor: 83, cond: 95, attrs: [78, 70, 86, 54, 79, 81, 83, 88], wage: 16500, weeks: 38, w: 9, l: 6, streak: 1, bio: 'Ruthless leader claiming the Ula Fala at the head of The Bloodline.', ratings: [3.5, 3.75, 3.5] }),
      makeW({ id: 'sd_jacob', name: 'Jacob Fatu', monogram: 'JF', gender: 'male', origin: 'San Francisco, CA', age: 32, height: '6\'2"', weight: '275 lb', style: 'Brawler', finisher: 'Moonsault', alignment: 'heel', push: 'upper_mid', pop: 80, mom: 88, mor: 89, cond: 96, attrs: [82, 76, 93, 84, 79, 87, 88, 84], wage: 17000, weeks: 46, w: 13, l: 2, streak: 6, bio: 'The Samoan Werewolf blending terrifying ferocity with impossible agility.', ratings: [4.0, 4.25, 4.25] }),
      makeW({ id: 'sd_tama', name: 'Tama Tonga', monogram: 'TT', gender: 'male', origin: 'Tonga', age: 42, height: '6\'0"', weight: '215 lb', style: 'Brawler', finisher: 'Gun Stun', alignment: 'heel', push: 'midcard', pop: 71, mom: 75, mor: 84, cond: 95, attrs: [82, 79, 84, 78, 72, 77, 86, 89], wage: 12000, weeks: 36, w: 9, l: 5, streak: 2, bio: 'Wild Bloodline wildcard ready to ambush any rival at ringside.', ratings: [3.5, 3.75, 3.5] }),
      makeW({ id: 'sd_jimmy', name: 'Jimmy Uso', monogram: 'JU', gender: 'male', origin: 'San Francisco, CA', age: 39, height: '6\'2"', weight: '251 lb', style: 'Showman', finisher: 'Uso Splash', alignment: 'face', push: 'midcard', pop: 80, mom: 78, mor: 88, cond: 94, attrs: [83, 75, 79, 76, 84, 86, 84, 90], wage: 16000, weeks: 36, w: 10, l: 6, streak: 2, bio: 'Loyal OG Bloodline stalwart bringing razor-sharp superkicks and charm.', ratings: [3.75, 3.75, 3.75] }),
      makeW({ id: 'sd_nakamura', name: 'Shinsuke Nakamura', monogram: 'SN', gender: 'male', origin: 'Kyoto, JP', age: 44, height: '6\'2"', weight: '229 lb', style: 'Striker', finisher: 'Kinshasa', alignment: 'heel', push: 'upper_mid', pop: 81, mom: 80, mor: 84, cond: 94, attrs: [87, 86, 85, 68, 74, 89, 84, 91], wage: 19000, weeks: 32, w: 11, l: 4, streak: 3, bio: 'The King of Strong Style reigning menacingly as United States Champion.', ratings: [3.75, 4.0, 3.75] }),
      makeW({ id: 'sd_gargano', name: 'Johnny Gargano', monogram: 'JG', gender: 'male', origin: 'Cleveland, OH', age: 37, height: '5\'10"', weight: '199 lb', style: 'Technician', finisher: 'One Final Beat', alignment: 'heel', push: 'midcard', pop: 74, mom: 79, mor: 87, cond: 95, attrs: [89, 90, 74, 86, 79, 81, 90, 93], wage: 13500, weeks: 38, w: 11, l: 4, streak: 3, bio: 'Co-holder of the WWE Tag Team Championship with sharp tactical cunning.', ratings: [4.0, 4.25, 4.0] }),
      makeW({ id: 'sd_ciampa', name: 'Tommaso Ciampa', monogram: 'TC', gender: 'male', origin: 'Milwaukee, WI', age: 39, height: '5\'11"', weight: '201 lb', style: 'Striker', finisher: 'Fairytale Ending', alignment: 'heel', push: 'midcard', pop: 73, mom: 79, mor: 86, cond: 92, attrs: [88, 86, 87, 68, 82, 81, 86, 89], wage: 13500, weeks: 38, w: 11, l: 4, streak: 3, bio: 'Vicious half of #DIY enforcing ruthless shortcuts to keep tag gold.', ratings: [4.0, 4.0, 3.75] }),
      makeW({ id: 'sd_melo', name: 'Carmelo Hayes', monogram: 'CH', gender: 'male', origin: 'Worcester, MA', age: 30, height: '5\'10"', weight: '210 lb', style: 'High Flyer', finisher: 'Nothing But Net', alignment: 'heel', push: 'midcard', pop: 72, mom: 76, mor: 85, cond: 98, attrs: [82, 83, 72, 91, 81, 84, 90, 90], wage: 12000, weeks: 44, w: 9, l: 6, streak: 1, bio: 'Blue-chip standout chasing his first main-roster championship breakout.', ratings: [4.0, 4.0, 3.75] }),
      makeW({ id: 'sd_andrade', name: 'Andrade', monogram: 'AN', gender: 'male', origin: 'Gómez Palacio, MX', age: 35, height: '5\'9"', weight: '210 lb', style: 'Technician', finisher: 'The Message', alignment: 'face', push: 'midcard', pop: 73, mom: 75, mor: 84, cond: 96, attrs: [84, 88, 76, 86, 68, 80, 88, 91], wage: 13500, weeks: 40, w: 10, l: 5, streak: 2, bio: 'El Ídolo turning Friday nights into crisp athletic clinics.', ratings: [4.0, 4.0, 4.0] }),
      makeW({ id: 'sd_santos', name: 'Santos Escobar', monogram: 'SE', gender: 'male', origin: 'Mexico City, MX', age: 40, height: '5\'11"', weight: '200 lb', style: 'Technician', finisher: 'Phantom Driver', alignment: 'heel', push: 'opener', pop: 68, mom: 69, mor: 82, cond: 95, attrs: [84, 85, 74, 81, 83, 79, 86, 92], wage: 10500, weeks: 30, w: 7, l: 7, streak: 0, bio: 'Calculated leader of Legado Del Fantasma pushing ruthless heritage politics.', ratings: [3.75, 3.75, 3.5] }),
      makeW({ id: 'sd_braun', name: 'Braun Strowman', monogram: 'BS', gender: 'male', origin: 'Sherrills Ford, NC', age: 41, height: '6\'8"', weight: '335 lb', style: 'Powerhouse', finisher: 'Running Powerslam', alignment: 'face', push: 'midcard', pop: 79, mom: 74, mor: 86, cond: 89, attrs: [76, 66, 94, 42, 74, 83, 76, 85], wage: 17500, weeks: 26, w: 10, l: 4, streak: 2, bio: 'The Monster Among Men leveling ringside obstacles whenever chaos erupts.', ratings: [3.5, 3.75, 3.5] }),
      makeW({ id: 'sd_rey', name: 'Rey Mysterio', monogram: 'RM', gender: 'male', origin: 'San Diego, CA', age: 50, height: '5\'6"', weight: '175 lb', style: 'High Flyer', finisher: '619', alignment: 'face', push: 'upper_mid', pop: 90, mom: 78, mor: 92, cond: 87, attrs: [94, 86, 68, 92, 82, 92, 82, 95], wage: 24000, weeks: 26, w: 11, l: 5, streak: 2, bio: 'Hall of Fame lucha icon still defying gravity against every challenger.', ratings: [4.0, 4.25, 4.0] }),
      // Women (8)
      makeW({ id: 'sd_tiffany', name: 'Tiffany Stratton', monogram: 'TS', gender: 'female', origin: 'Prior Lake, MN', age: 25, height: '5\'7"', weight: '143 lb', style: 'High Flyer', finisher: 'PME Moonsault', alignment: 'face', push: 'main_event', pop: 85, mom: 92, mor: 95, cond: 98, attrs: [80, 76, 75, 92, 85, 90, 91, 90], wage: 19000, weeks: 48, w: 14, l: 2, streak: 6, bio: 'Breakout WWE Women’s Champion blending athletic flair with star-power aura.', ratings: [4.0, 4.25, 4.25] }),
      makeW({ id: 'sd_bianca', name: 'Bianca Belair', monogram: 'BB', gender: 'female', origin: 'Knoxville, TN', age: 35, height: '5\'7"', weight: '165 lb', style: 'Powerhouse', finisher: 'KOD', alignment: 'face', push: 'main_event', pop: 89, mom: 85, mor: 92, cond: 97, attrs: [85, 80, 81, 86, 81, 91, 92, 93], wage: 24000, weeks: 38, w: 14, l: 3, streak: 3, bio: 'The EST of WWE brings unmatched strength and main-event reliability.', ratings: [4.0, 4.25, 4.25] }),
      makeW({ id: 'sd_charlotte', name: 'Charlotte Flair', monogram: 'CF', gender: 'female', origin: 'Charlotte, NC', age: 38, height: '5\'10"', weight: '143 lb', style: 'Technician', finisher: 'Natural Selection', alignment: 'heel', push: 'main_event', pop: 88, mom: 83, mor: 84, cond: 94, attrs: [89, 86, 80, 79, 84, 90, 89, 90], wage: 26000, weeks: 40, w: 12, l: 3, streak: 3, bio: 'The Queen returning with sights locked squarely on another WrestleMania spotlight.', ratings: [4.25, 4.25, 4.0] }),
      makeW({ id: 'sd_nia', name: 'Nia Jax', monogram: 'NJ', gender: 'female', origin: 'San Diego, CA', age: 40, height: '6\'0"', weight: '272 lb', style: 'Powerhouse', finisher: 'Annihilator', alignment: 'heel', push: 'upper_mid', pop: 76, mom: 78, mor: 84, cond: 95, attrs: [78, 68, 89, 36, 78, 79, 78, 82], wage: 15000, weeks: 34, w: 10, l: 5, streak: 1, bio: 'Imposing powerhouse demanding a rematch for the WWE Women’s Championship.', ratings: [3.5, 3.75, 3.5] }),
      makeW({ id: 'sd_bayley', name: 'Bayley', monogram: 'BY', gender: 'female', origin: 'San Jose, CA', age: 35, height: '5\'6"', weight: '119 lb', style: 'Technician', finisher: 'Rose Plant', alignment: 'face', push: 'upper_mid', pop: 82, mom: 77, mor: 87, cond: 94, attrs: [89, 84, 76, 74, 83, 85, 88, 93], wage: 18500, weeks: 34, w: 10, l: 5, streak: 2, bio: 'Veteran Role Model trusted to anchor championship matches every single week.', ratings: [4.0, 4.0, 3.75] }),
      makeW({ id: 'sd_naomi', name: 'Naomi', monogram: 'NA', gender: 'female', origin: 'Sanford, FL', age: 37, height: '5\'5"', weight: '125 lb', style: 'High Flyer', finisher: 'Rear View', alignment: 'face', push: 'midcard', pop: 77, mom: 78, mor: 89, cond: 96, attrs: [80, 75, 72, 86, 77, 83, 89, 91], wage: 13500, weeks: 36, w: 9, l: 5, streak: 2, bio: 'Glow-powered veteran bringing electric athleticism to the women’s bracket.', ratings: [3.75, 3.75, 3.75] }),
      makeW({ id: 'sd_chelsea', name: 'Chelsea Green', monogram: 'CG', gender: 'female', origin: 'Victoria, BC', age: 33, height: '5\'7"', weight: '125 lb', style: 'Showman', finisher: 'Unprettier', alignment: 'heel', push: 'midcard', pop: 75, mom: 80, mor: 91, cond: 97, attrs: [80, 72, 68, 74, 89, 86, 84, 90], wage: 11000, weeks: 40, w: 8, l: 6, streak: 2, bio: 'Charismatic scene-stealer turning every microphone moment into viral gold.', ratings: [3.5, 3.75, 3.75] }),
      makeW({ id: 'sd_jade', name: 'Jade Cargill', monogram: 'JC', gender: 'female', origin: 'Gifford, FL', age: 32, height: '5\'10"', weight: '160 lb', style: 'Powerhouse', finisher: 'Jaded', alignment: 'face', push: 'upper_mid', pop: 80, mom: 81, mor: 88, cond: 96, attrs: [72, 68, 86, 62, 76, 89, 86, 87], wage: 16500, weeks: 44, w: 12, l: 2, streak: 4, bio: 'Superstar physique and instant box-office presence towering over the division.', ratings: [3.5, 3.75, 3.75] }),
    ];

    const championships: Championship[] = [
      { id: 'c_sd_world', name: 'Undisputed WWE Championship', division: 'world', prestige: 98, holderIds: ['sd_cody'], wonWeek: -24, defenses: 6, history: [{ holderIds: ['sd_cody'], holderNames: 'Cody Rhodes', wonWeek: -24, defenses: 6 }], beltImageUrl: '/src/assets/images/championship_belt_1798588000118.jpg' },
      { id: 'c_sd_us', name: 'WWE United States Championship', division: 'secondary', prestige: 84, holderIds: ['sd_nakamura'], wonWeek: -6, defenses: 2, history: [{ holderIds: ['sd_nakamura'], holderNames: 'Shinsuke Nakamura', wonWeek: -6, defenses: 2 }], beltImageUrl: '/src/assets/images/championship_belt_1798588000118.jpg' },
      { id: 'c_sd_tag', name: 'WWE Tag Team Championship', division: 'tag', prestige: 80, holderIds: ['sd_gargano', 'sd_ciampa'], wonWeek: -5, defenses: 2, history: [{ holderIds: ['sd_gargano', 'sd_ciampa'], holderNames: 'Johnny Gargano & Tommaso Ciampa', wonWeek: -5, defenses: 2 }], beltImageUrl: '/src/assets/images/championship_belt_1798588000118.jpg' },
      { id: 'c_sd_women', name: 'WWE Women’s Championship', division: 'women', prestige: 88, holderIds: ['sd_tiffany'], wonWeek: -4, defenses: 1, history: [{ holderIds: ['sd_tiffany'], holderNames: 'Tiffany Stratton', wonWeek: -4, defenses: 1 }], beltImageUrl: '/src/assets/images/championship_belt_1798588000118.jpg' },
    ];

    const storylines: Storyline[] = [
      { id: 's_cody_ko', title: 'Broken Trust & Gold', summary: 'Kevin Owens snaps after claiming Cody Rhodes betrayed his ideals by teaming with Roman Reigns.', participantIds: ['sd_cody', 'sd_ko'], heat: 66, intensity: 3, startWeek: -3, targetBlowoffWeek: 4, active: true, segmentsRun: 4, archetype: 'betrayal' },
      { id: 's_bloodline', title: 'The Tribal War', summary: 'Roman Reigns and Solo Sikoa collide over the Ula Fala and the legacy of The Bloodline.', participantIds: ['sd_roman', 'sd_solo'], heat: 70, intensity: 3, startWeek: -4, targetBlowoffWeek: 4, active: true, segmentsRun: 5, archetype: 'faction_war' },
      { id: 's_tiffany_charlotte', title: 'It’s Tiffy Time vs. The Queen', summary: 'Charlotte Flair sets her sights on dethroning breakout sensation Tiffany Stratton.', participantIds: ['sd_tiffany', 'sd_charlotte'], heat: 58, intensity: 2, startWeek: -2, targetBlowoffWeek: 8, active: true, segmentsRun: 2, archetype: 'legend_vs_phenom' },
      { id: 's_laknight_nakamura', title: 'Strong Style vs. Mega Star', summary: 'LA Knight chases vengeance and the United States Championship against Shinsuke Nakamura.', participantIds: ['sd_laknight', 'sd_nakamura'], heat: 52, intensity: 2, startWeek: -2, targetBlowoffWeek: 4, active: true, segmentsRun: 3, archetype: 'championship_chase' },
    ];

    const chemistry: ChemistryPair[] = [
      { a: 'sd_cody', b: 'sd_roman', value: 14, label: 'Generational Icons' },
      { a: 'sd_cody', b: 'sd_ko', value: 12, label: 'Intense Rivals' },
      { a: 'sd_gargano', b: 'sd_ciampa', value: 16, label: 'Soulmates of Tag Wrestling' },
      { a: 'sd_bianca', b: 'sd_charlotte', value: 12, label: 'Big-Match Queens' },
      { a: 'sd_tiffany', b: 'sd_charlotte', value: 11, label: 'Generational Clash' },
      { a: 'sd_melo', b: 'sd_andrade', value: 13, label: 'Seven-Game Chemistry' },
    ];

    const inbox: InboxMessage[] = [
      {
        id: 'm_sd_net', week: 1, sender: 'Network Executive', role: 'Friday Prime-Time Desk',
        subject: 'SmackDown Friday Night Push',
        body: 'Advertisers want Cody Rhodes and Roman Reigns anchored in the opening and closing hours while Tiffany Stratton elevates the Women’s Division.',
        category: 'network', read: false, resolved: false,
        decisionOptions: [
          { id: 'hype_main', label: 'Spotlight Title War', effectHint: '+8 heat on Cody vs KO' },
          { id: 'promo_blitz', label: 'Run Prime-Time Promo (-$60k)', effectHint: '+45,000 fans immediately' },
        ],
      },
      {
        id: 'm_sd_ko', week: 1, sender: 'Kevin Owens', role: 'Roster Talent',
        subject: 'Make Me Look Dangerous',
        body: 'If I am challenging Cody Rhodes for the top prize, give me a commanding promo moment tonight before the blowoff.',
        category: 'talent', read: false, resolved: false, relatedWrestlerId: 'sd_ko',
        decisionOptions: [
          { id: 'reassure', label: 'Commit to Featured Angle', effectHint: '+12 morale for Kevin Owens' },
          { id: 'firm', label: 'Keep Focus Broad', effectHint: '-6 morale, sets firm tone' },
        ],
      },
    ];

    const defaultCard: BookedSegment[] = [
      { id: 'seg_1', type: 'promo', promoType: 'contract_signing', title: 'Contract Signing: Cody Rhodes & Kevin Owens', participantIds: ['sd_cody', 'sd_ko'], matchType: 'singles', championshipId: null, storylineId: 's_cody_ko', winnerIds: ['sd_ko'], finish: 'clean_pin', roadAgentFocus: 'storytelling', plannedMinutes: 12, isMainEvent: false },
      { id: 'seg_2', type: 'match', title: 'Women’s Showcase: Tiffany Stratton vs. Bayley', participantIds: ['sd_tiffany', 'sd_bayley'], matchType: 'singles', championshipId: null, storylineId: null, winnerIds: ['sd_tiffany'], finish: 'clean_pin', roadAgentFocus: 'crowd_pleaser', plannedMinutes: 14, isMainEvent: false },
      { id: 'seg_3', type: 'match', title: 'Tag Team Showcase: #DIY vs. Rey Mysterio & Jimmy Uso', participantIds: ['sd_gargano', 'sd_ciampa', 'sd_rey', 'sd_jimmy'], matchType: 'tag', championshipId: null, storylineId: null, winnerIds: ['sd_gargano', 'sd_ciampa'], finish: 'roll_up', roadAgentFocus: 'protect_loser', plannedMinutes: 15, isMainEvent: false },
      { id: 'seg_4', type: 'match', title: 'Grudge Match: Randy Orton vs. Jacob Fatu', participantIds: ['sd_orton', 'sd_jacob'], matchType: 'singles', championshipId: null, storylineId: null, winnerIds: ['sd_jacob'], finish: 'interference', roadAgentFocus: 'workrate', plannedMinutes: 16, isMainEvent: false },
      { id: 'seg_5', type: 'promo', promoType: 'in_ring_confrontation', title: 'Face-Off: Roman Reigns & Solo Sikoa', participantIds: ['sd_roman', 'sd_solo'], matchType: 'singles', championshipId: null, storylineId: 's_bloodline', winnerIds: ['sd_roman'], finish: 'clean_pin', roadAgentFocus: 'storytelling', plannedMinutes: 11, isMainEvent: false },
      { id: 'seg_6', type: 'match', title: 'Main Event — United States Championship: Shinsuke Nakamura vs. LA Knight', participantIds: ['sd_nakamura', 'sd_laknight'], matchType: 'singles', championshipId: 'c_sd_us', storylineId: 's_laknight_nakamura', winnerIds: ['sd_nakamura'], finish: 'clean_pin', roadAgentFocus: 'workrate', plannedMinutes: 19, isMainEvent: true },
    ];

    return { roster, championships, storylines, chemistry, inbox, defaultCard };
  }

  // AEW Dynamite (25 = 17 men + 8 women)
  const roster: Wrestler[] = [
    // Men (17)
    makeW({ id: 'aew_mox', name: 'Jon Moxley', monogram: 'JM', gender: 'male', origin: 'Cincinnati, OH', age: 39, height: '6\'2"', weight: '234 lb', style: 'Brawler', finisher: 'Death Rider', alignment: 'heel', push: 'main_event', pop: 90, mom: 89, mor: 86, cond: 92, attrs: [90, 78, 94, 58, 89, 92, 86, 84], wage: 34000, weeks: 46, w: 15, l: 2, streak: 7, bio: 'Ruthless AEW World Champion leading the Death Riders through hostile territory.', ratings: [4.25, 4.5, 4.25] }),
    makeW({ id: 'aew_ospreay', name: 'Will Ospreay', monogram: 'WO', gender: 'male', origin: 'Rainham, UK', age: 31, height: '6\'1"', weight: '215 lb', style: 'High Flyer', finisher: 'Storm Breaker', alignment: 'face', push: 'main_event', pop: 90, mom: 92, mor: 95, cond: 94, attrs: [93, 92, 84, 98, 84, 92, 95, 89], wage: 33000, weeks: 48, w: 16, l: 3, streak: 4, bio: 'The Aerial Assassin redefining modern match-of-the-year pacing on Dynamite.', ratings: [4.75, 5.0, 4.5] }),
    makeW({ id: 'aew_swerve', name: 'Swerve Strickland', monogram: 'SS', gender: 'male', origin: 'Tacoma, WA', age: 34, height: '6\'1"', weight: '210 lb', style: 'Showman', finisher: 'House Call', alignment: 'face', push: 'main_event', pop: 88, mom: 86, mor: 92, cond: 95, attrs: [89, 86, 84, 87, 89, 94, 89, 90], wage: 29500, weeks: 44, w: 14, l: 3, streak: 3, bio: 'Magnetically cool former champion whose House draws deafening crowd chants.', ratings: [4.5, 4.75, 4.25] }),
    makeW({ id: 'aew_mjf', name: 'MJF', monogram: 'MJ', gender: 'male', origin: 'Plainview, NY', age: 28, height: '5\'11"', weight: '216 lb', style: 'Technician', finisher: 'Salt of the Earth', alignment: 'heel', push: 'main_event', pop: 91, mom: 85, mor: 88, cond: 95, attrs: [92, 85, 79, 64, 97, 95, 88, 92], wage: 35000, weeks: 42, w: 12, l: 3, streak: 3, bio: 'Generational antagonist combining ruthless promos with old-school mat psychology.', ratings: [4.5, 4.25, 4.5] }),
    makeW({ id: 'aew_okada', name: 'Kazuchika Okada', monogram: 'KO', gender: 'male', origin: 'Anjo, JP', age: 37, height: '6\'3"', weight: '236 lb', style: 'Technician', finisher: 'Rainmaker', alignment: 'heel', push: 'main_event', pop: 88, mom: 84, mor: 90, cond: 96, attrs: [96, 93, 82, 70, 79, 94, 94, 95], wage: 33000, weeks: 40, w: 13, l: 2, d: 1, streak: 4, bio: 'The Rainmaker brings timeless poise and effortless five-star timing to The Elite.', ratings: [4.5, 4.75, 4.5] }),
    makeW({ id: 'aew_omega', name: 'Kenny Omega', monogram: 'KO', gender: 'male', origin: 'Winnipeg, MB', age: 41, height: '6\'0"', weight: '217 lb', style: 'Striker', finisher: 'One-Winged Angel', alignment: 'face', push: 'main_event', pop: 92, mom: 85, mor: 91, cond: 89, attrs: [95, 92, 83, 90, 84, 93, 86, 90], wage: 34000, weeks: 36, w: 11, l: 2, streak: 3, bio: 'The Best Bout Machine returning for marquee dream clashes worldwide.', ratings: [4.75, 4.5, 4.75] }),
    makeW({ id: 'aew_hangman', name: 'Hangman Adam Page', monogram: 'AP', gender: 'male', origin: 'Halifax, VA', age: 33, height: '6\'0"', weight: '228 lb', style: 'Brawler', finisher: 'Buckshot Lariat', alignment: 'heel', push: 'upper_mid', pop: 85, mom: 84, mor: 85, cond: 94, attrs: [90, 83, 90, 78, 87, 88, 89, 90], wage: 23000, weeks: 38, w: 11, l: 5, streak: 2, bio: 'Driven over the edge by his bitter blood feud with Swerve Strickland.', ratings: [4.5, 4.5, 4.25] }),
    makeW({ id: 'aew_takeshita', name: 'Konosuke Takeshita', monogram: 'KT', gender: 'male', origin: 'Osaka, JP', age: 29, height: '6\'2"', weight: '220 lb', style: 'Striker', finisher: 'Raging Fire', alignment: 'heel', push: 'upper_mid', pop: 80, mom: 88, mor: 92, cond: 98, attrs: [87, 88, 91, 86, 66, 84, 94, 92], wage: 18500, weeks: 44, w: 13, l: 3, streak: 5, bio: 'Reigning International Champion with explosive power and relentless forearms.', ratings: [4.5, 4.25, 4.5] }),
    makeW({ id: 'aew_darby', name: 'Darby Allin', monogram: 'DA', gender: 'male', origin: 'Seattle, WA', age: 31, height: '5\'8"', weight: '175 lb', style: 'High Flyer', finisher: 'Coffin Drop', alignment: 'face', push: 'upper_mid', pop: 83, mom: 79, mor: 88, cond: 84, attrs: [85, 76, 88, 95, 78, 88, 90, 78], wage: 17500, weeks: 34, w: 9, l: 5, streak: 1, bio: 'Fearless daredevil willing to risk everything to topple Jon Moxley’s regime.', ratings: [4.25, 4.0, 4.25] }),
    makeW({ id: 'aew_claudio', name: 'Claudio Castagnoli', monogram: 'CC', gender: 'male', origin: 'Lucerne, CH', age: 44, height: '6\'5"', weight: '232 lb', style: 'Powerhouse', finisher: 'Neutralizer', alignment: 'heel', push: 'midcard', pop: 77, mom: 78, mor: 86, cond: 96, attrs: [88, 92, 84, 64, 68, 80, 91, 96], wage: 16500, weeks: 30, w: 10, l: 5, streak: 2, bio: 'Swiss Superman and reliable Death Riders powerhouse revered for ring safety.', ratings: [4.0, 4.25, 4.0] }),
    makeW({ id: 'aew_matt', name: 'Matthew Jackson', monogram: 'MJ', gender: 'male', origin: 'Rancho Cucamonga, CA', age: 39, height: '5\'10"', weight: '172 lb', style: 'High Flyer', finisher: 'EVP Trigger', alignment: 'heel', push: 'midcard', pop: 80, mom: 77, mor: 89, cond: 94, attrs: [86, 79, 70, 92, 82, 85, 88, 91], wage: 18000, weeks: 50, w: 11, l: 4, streak: 3, bio: 'Half of The Young Bucks and reigning AEW World Tag Team Champion.', ratings: [4.0, 4.25, 4.0] }),
    makeW({ id: 'aew_nick', name: 'Nicholas Jackson', monogram: 'NJ', gender: 'male', origin: 'Rancho Cucamonga, CA', age: 35, height: '5\'10"', weight: '178 lb', style: 'High Flyer', finisher: 'EVP Trigger', alignment: 'heel', push: 'midcard', pop: 80, mom: 77, mor: 89, cond: 95, attrs: [85, 80, 68, 95, 78, 84, 90, 92], wage: 18000, weeks: 50, w: 11, l: 4, streak: 3, bio: 'High-flying dynamo completing the decorated Young Bucks tag tandem.', ratings: [4.0, 4.25, 4.0] }),
    makeW({ id: 'aew_orange', name: 'Orange Cassidy', monogram: 'OC', gender: 'male', origin: 'Wherever', age: 40, height: '5\'10"', weight: '160 lb', style: 'High Flyer', finisher: 'Orange Punch', alignment: 'face', push: 'midcard', pop: 82, mom: 78, mor: 90, cond: 94, attrs: [84, 82, 69, 88, 72, 89, 88, 93], wage: 15500, weeks: 32, w: 12, l: 4, streak: 3, bio: 'Effortlessly cool fan favorite fighting from the heart against the Death Riders.', ratings: [4.0, 4.0, 3.75] }),
    makeW({ id: 'aew_fletcher', name: 'Kyle Fletcher', monogram: 'KF', gender: 'male', origin: 'Sydney, AU', age: 26, height: '6\'4"', weight: '215 lb', style: 'Striker', finisher: 'Brainbuster', alignment: 'heel', push: 'upper_mid', pop: 74, mom: 84, mor: 90, cond: 98, attrs: [83, 84, 83, 89, 77, 81, 92, 89], wage: 13500, weeks: 46, w: 11, l: 4, streak: 4, bio: 'Protostar exploding up the card after betraying former mentor Will Ospreay.', ratings: [4.25, 4.5, 4.25] }),
    makeW({ id: 'aew_copeland', name: 'Adam Copeland', monogram: 'AC', gender: 'male', origin: 'Toronto, ON', age: 51, height: '6\'5"', weight: '241 lb', style: 'Showman', finisher: 'Spear', alignment: 'face', push: 'upper_mid', pop: 86, mom: 79, mor: 90, cond: 88, attrs: [92, 81, 84, 62, 88, 91, 78, 90], wage: 25000, weeks: 28, w: 10, l: 3, streak: 3, bio: 'Hall of Fame veteran chasing one more violent war against Jon Moxley.', ratings: [4.0, 4.25, 4.0] }),
    makeW({ id: 'aew_pac', name: 'PAC', monogram: 'PA', gender: 'male', origin: 'Newcastle, UK', age: 38, height: '5\'8"', weight: '206 lb', style: 'High Flyer', finisher: 'Black Arrow', alignment: 'heel', push: 'midcard', pop: 76, mom: 77, mor: 84, cond: 94, attrs: [86, 87, 83, 94, 78, 82, 91, 88], wage: 14500, weeks: 32, w: 9, l: 5, streak: 2, bio: 'The Bastard enforcing Death Riders brutality with flawless aerial precision.', ratings: [4.0, 4.25, 4.0] }),
    makeW({ id: 'aew_joe', name: 'Samoa Joe', monogram: 'SJ', gender: 'male', origin: 'Huntington Beach, CA', age: 45, height: '6\'2"', weight: '282 lb', style: 'Powerhouse', finisher: 'Muscle Buster', alignment: 'face', push: 'upper_mid', pop: 82, mom: 78, mor: 86, cond: 90, attrs: [91, 85, 92, 48, 88, 87, 80, 91], wage: 21000, weeks: 28, w: 11, l: 4, streak: 2, bio: 'Former AEW World Champion commanding instant respect with every walkout.', ratings: [4.0, 4.0, 4.25] }),
    // Women (8)
    makeW({ id: 'aew_toni', name: 'Toni Storm', monogram: 'TS', gender: 'female', origin: 'Gold Coast, AU', age: 29, height: '5\'6"', weight: '143 lb', style: 'Showman', finisher: 'Storm Zero', alignment: 'face', push: 'main_event', pop: 85, mom: 88, mor: 94, cond: 96, attrs: [86, 82, 80, 74, 92, 94, 86, 90], wage: 21000, weeks: 38, w: 13, l: 3, streak: 4, bio: 'Timeless AEW Women’s World Champion blending silver-screen promos with crisp suplexes.', ratings: [4.0, 4.25, 4.25] }),
    makeW({ id: 'aew_mercedes', name: 'Mercedes Moné', monogram: 'MM', gender: 'female', origin: 'Boston, MA', age: 32, height: '5\'5"', weight: '114 lb', style: 'Showman', finisher: 'Moné Maker', alignment: 'heel', push: 'main_event', pop: 87, mom: 87, mor: 90, cond: 96, attrs: [88, 86, 74, 82, 84, 92, 88, 91], wage: 27000, weeks: 40, w: 13, l: 1, streak: 6, bio: 'The CEO commanding global headlines and gold wherever she steps.', ratings: [4.0, 4.25, 4.25] }),
    makeW({ id: 'aew_mariah', name: 'Mariah May', monogram: 'MY', gender: 'female', origin: 'London, UK', age: 26, height: '5\'6"', weight: '126 lb', style: 'Striker', finisher: 'Storm Zero', alignment: 'heel', push: 'upper_mid', pop: 76, mom: 82, mor: 89, cond: 98, attrs: [80, 78, 79, 76, 83, 85, 88, 90], wage: 12500, weeks: 42, w: 11, l: 3, streak: 3, bio: 'Ruthless protégé turned archrival obsessed with erasing Toni Storm’s legacy.', ratings: [4.0, 4.0, 4.0] }),
    makeW({ id: 'aew_hayter', name: 'Jamie Hayter', monogram: 'JH', gender: 'female', origin: 'Southampton, UK', age: 29, height: '5\'8"', weight: '140 lb', style: 'Brawler', finisher: 'Hayterade', alignment: 'face', push: 'upper_mid', pop: 78, mom: 79, mor: 88, cond: 95, attrs: [84, 82, 88, 66, 78, 84, 87, 90], wage: 14500, weeks: 38, w: 10, l: 3, streak: 3, bio: 'Hard-hitting former champion throwing thunderous lariats on Dynamite.', ratings: [4.0, 4.25, 3.75] }),
    makeW({ id: 'aew_stat', name: 'Kris Statlander', monogram: 'KS', gender: 'female', origin: 'West Islip, NY', age: 29, height: '5\'8"', weight: '165 lb', style: 'Powerhouse', finisher: 'Sunday Night Fever', alignment: 'face', push: 'midcard', pop: 75, mom: 76, mor: 87, cond: 96, attrs: [82, 80, 84, 78, 70, 78, 89, 90], wage: 12000, weeks: 36, w: 10, l: 4, streak: 2, bio: 'Dominant powerhouse balancing crushing slams with effortless agility.', ratings: [3.75, 4.0, 4.0] }),
    makeW({ id: 'aew_willow', name: 'Willow Nightingale', monogram: 'WN', gender: 'female', origin: 'North Valley Stream, NY', age: 30, height: '5\'6"', weight: '175 lb', style: 'Powerhouse', finisher: 'Doctor Bomb', alignment: 'face', push: 'midcard', pop: 77, mom: 78, mor: 92, cond: 97, attrs: [80, 74, 82, 66, 82, 87, 86, 91], wage: 12000, weeks: 38, w: 10, l: 4, streak: 2, bio: 'Infectious babyface powering through brutal brawls with unstoppable heart.', ratings: [3.75, 4.0, 3.75] }),
    makeW({ id: 'aew_britt', name: 'Dr. Britt Baker', monogram: 'BB', gender: 'female', origin: 'Punxsutawney, PA', age: 33, height: '5\'7"', weight: '122 lb', style: 'Showman', finisher: 'Lockjaw', alignment: 'heel', push: 'midcard', pop: 79, mom: 73, mor: 82, cond: 93, attrs: [81, 74, 74, 62, 88, 86, 80, 87], wage: 16000, weeks: 32, w: 9, l: 5, streak: 1, bio: 'Founding pillar of AEW’s women’s division with sharp mic venom.', ratings: [3.5, 3.75, 3.75] }),
    makeW({ id: 'aew_rosa', name: 'Thunder Rosa', monogram: 'TR', gender: 'female', origin: 'Tijuana, MX', age: 38, height: '5\'3"', weight: '120 lb', style: 'Brawler', finisher: 'Fire Thunder Driver', alignment: 'face', push: 'opener', pop: 74, mom: 74, mor: 86, cond: 92, attrs: [82, 76, 84, 72, 76, 81, 84, 88], wage: 11500, weeks: 30, w: 9, l: 5, streak: 2, bio: 'Gritty former champion thriving in violent street-fight atmospheres.', ratings: [3.75, 3.75, 3.5] }),
  ];

  const championships: Championship[] = [
    { id: 'c_aew_world', name: 'AEW World Championship', division: 'world', prestige: 93, holderIds: ['aew_mox'], wonWeek: -10, defenses: 4, history: [{ holderIds: ['aew_mox'], holderNames: 'Jon Moxley', wonWeek: -10, defenses: 4 }], beltImageUrl: '/src/assets/images/championship_belt_1798588000118.jpg' },
    { id: 'c_aew_intl', name: 'AEW International Championship', division: 'secondary', prestige: 84, holderIds: ['aew_takeshita'], wonWeek: -7, defenses: 3, history: [{ holderIds: ['aew_takeshita'], holderNames: 'Konosuke Takeshita', wonWeek: -7, defenses: 3 }], beltImageUrl: '/src/assets/images/championship_belt_1798588000118.jpg' },
    { id: 'c_aew_tag', name: 'AEW World Tag Team Championship', division: 'tag', prestige: 83, holderIds: ['aew_matt', 'aew_nick'], wonWeek: -14, defenses: 3, history: [{ holderIds: ['aew_matt', 'aew_nick'], holderNames: 'Matthew & Nicholas Jackson', wonWeek: -14, defenses: 3 }], beltImageUrl: '/src/assets/images/championship_belt_1798588000118.jpg' },
    { id: 'c_aew_women', name: 'AEW Women’s World Championship', division: 'women', prestige: 86, holderIds: ['aew_toni'], wonWeek: -5, defenses: 2, history: [{ holderIds: ['aew_toni'], holderNames: 'Toni Storm', wonWeek: -5, defenses: 2 }], beltImageUrl: '/src/assets/images/championship_belt_1798588000118.jpg' },
  ];

  const storylines: Storyline[] = [
    { id: 's_swerve_hangman', title: 'Ashes of the House', summary: 'Swerve Strickland and Hangman Adam Page wage the most personal rivalry in Dynamite history.', participantIds: ['aew_swerve', 'aew_hangman'], heat: 70, intensity: 3, startWeek: -4, targetBlowoffWeek: 4, active: true, segmentsRun: 5, archetype: 'blood_feud' },
    { id: 's_mox_darby', title: 'Tear Down The Regime', summary: 'Darby Allin refuses to submit as Jon Moxley’s Death Riders tighten their grip on AEW.', participantIds: ['aew_mox', 'aew_darby'], heat: 62, intensity: 3, startWeek: -3, targetBlowoffWeek: 4, active: true, segmentsRun: 3, archetype: 'championship_chase' },
    { id: 's_toni_mariah', title: 'Timeless Betrayal', summary: 'Mariah May strikes from behind, igniting a cinematic war for the AEW Women’s World Title.', participantIds: ['aew_toni', 'aew_mariah'], heat: 64, intensity: 3, startWeek: -2, targetBlowoffWeek: 4, active: true, segmentsRun: 3, archetype: 'betrayal' },
    { id: 's_ospreay_fletcher', title: 'Brotherhood Shattered', summary: 'Don Callis drove a wedge between Will Ospreay and Kyle Fletcher ahead of Revolution.', participantIds: ['aew_ospreay', 'aew_fletcher'], heat: 56, intensity: 2, startWeek: -2, targetBlowoffWeek: 8, active: true, segmentsRun: 2, archetype: 'stolen_spotlight' },
  ];

  const chemistry: ChemistryPair[] = [
    { a: 'aew_swerve', b: 'aew_hangman', value: 16, label: 'Generational Blood Feud' },
    { a: 'aew_ospreay', b: 'aew_takeshita', value: 15, label: 'Five-Star Classics' },
    { a: 'aew_ospreay', b: 'aew_omega', value: 17, label: 'Dream Match Aura' },
    { a: 'aew_matt', b: 'aew_nick', value: 16, label: 'Telepathic Brothers' },
    { a: 'aew_toni', b: 'aew_mariah', value: 14, label: 'Cinema Rivals' },
    { a: 'aew_mercedes', b: 'aew_hayter', value: 12, label: 'Electric Clash' },
  ];

  const inbox: InboxMessage[] = [
    {
      id: 'm_aew_net', week: 1, sender: 'Network Executive', role: 'Prime-Time Desk',
      subject: 'Dynamite Workrate Benchmark',
      body: 'Fans expect breathless action from bell to bell. Keep Ospreay, Moxley, and Toni Storm featured heading into Revolution.',
      category: 'network', read: false, resolved: false,
      decisionOptions: [
        { id: 'hype_main', label: 'Spotlight Swerve vs Hangman', effectHint: '+8 heat on top blood feud' },
        { id: 'promo_blitz', label: 'Launch Digital Blitz (-$60k)', effectHint: '+45,000 fans immediately' },
      ],
    },
    {
      id: 'm_aew_mjf', week: 1, sender: 'MJF', role: 'Main Event Talent',
      subject: 'Live Microphone Time',
      body: 'Nobody moves a TV quarter-hour like me. Give me a live unscripted slot or watch the ratings dip.',
      category: 'talent', read: false, resolved: false, relatedWrestlerId: 'aew_mjf',
      decisionOptions: [
        { id: 'reassure', label: 'Grant Unscripted Slot', effectHint: '+12 morale for MJF' },
        { id: 'firm', label: 'Spread TV Time Evenly', effectHint: '-6 morale' },
      ],
    },
  ];

  const defaultCard: BookedSegment[] = [
    { id: 'seg_1', type: 'promo', promoType: 'pipebomb', title: 'Unscripted Mic: MJF Addresses the Locker Room', participantIds: ['aew_mjf'], matchType: 'singles', championshipId: null, storylineId: null, winnerIds: ['aew_mjf'], finish: 'clean_pin', roadAgentFocus: 'storytelling', plannedMinutes: 10, isMainEvent: false },
    { id: 'seg_2', type: 'match', title: 'Women’s Marquee: Toni Storm vs. Mercedes Moné', participantIds: ['aew_toni', 'aew_mercedes'], matchType: 'singles', championshipId: null, storylineId: null, winnerIds: ['aew_toni'], finish: 'roll_up', roadAgentFocus: 'workrate', plannedMinutes: 14, isMainEvent: false },
    { id: 'seg_3', type: 'match', title: 'Tag Team Showcase: The Young Bucks vs. Adam Copeland & Samoa Joe', participantIds: ['aew_matt', 'aew_nick', 'aew_copeland', 'aew_joe'], matchType: 'tag', championshipId: null, storylineId: null, winnerIds: ['aew_matt', 'aew_nick'], finish: 'interference', roadAgentFocus: 'crowd_pleaser', plannedMinutes: 15, isMainEvent: false },
    { id: 'seg_4', type: 'match', title: 'Dream Bout: Will Ospreay vs. Kazuchika Okada', participantIds: ['aew_ospreay', 'aew_okada'], matchType: 'singles', championshipId: null, storylineId: null, winnerIds: ['aew_ospreay'], finish: 'clean_pin', roadAgentFocus: 'workrate', plannedMinutes: 18, isMainEvent: false },
    { id: 'seg_5', type: 'promo', promoType: 'contract_signing', title: 'Contract Signing: Swerve Strickland & Hangman Page', participantIds: ['aew_swerve', 'aew_hangman'], matchType: 'singles', championshipId: null, storylineId: 's_swerve_hangman', winnerIds: ['aew_hangman'], finish: 'clean_pin', roadAgentFocus: 'storytelling', plannedMinutes: 11, isMainEvent: false },
    { id: 'seg_6', type: 'match', title: 'Main Event — International Championship: Konosuke Takeshita vs. Orange Cassidy', participantIds: ['aew_takeshita', 'aew_orange'], matchType: 'singles', championshipId: 'c_aew_intl', storylineId: null, winnerIds: ['aew_takeshita'], finish: 'clean_pin', roadAgentFocus: 'workrate', plannedMinutes: 19, isMainEvent: true },
  ];

  return { roster, championships, storylines, chemistry, inbox, defaultCard };
}

export function createOriginal3DFreeAgents(promotionId: PromotionId): Wrestler[] {
  const scale = promotionId === 'aew' ? 0.92 : 1.0;
  return [
    makeW({
      id: 'orig_titan_korrigan',
      name: 'Titan Korrigan',
      monogram: 'TK',
      gender: 'male',
      origin: 'Detroit, MI',
      age: 32,
      height: '6\'5"',
      weight: '286 lb',
      style: 'Powerhouse',
      finisher: 'Anvil Powerbomb',
      alignment: 'face',
      push: 'upper_mid',
      pop: 82,
      mom: 84,
      mor: 92,
      cond: 98,
      attrs: [84, 78, 93, 46, 80, 86, 88, 92],
      wage: Math.round(16000 * scale),
      weeks: 0,
      w: 0,
      l: 0,
      streak: 0,
      bio: 'The Iron Colossus — a 6\'5" heavyweight powerhouse with thunderous slams and custom 3D presentation.',
      ratings: [4.0, 4.25],
      isFreeAgent: true,
    }),
    makeW({
      id: 'orig_cole_mercer',
      name: 'Cole Mercer',
      monogram: 'CM',
      gender: 'male',
      origin: 'Charlotte, NC',
      age: 29,
      height: '6\'1"',
      weight: '226 lb',
      style: 'Showman',
      finisher: 'Mercer Cutter',
      alignment: 'face',
      push: 'upper_mid',
      pop: 81,
      mom: 85,
      mor: 94,
      cond: 98,
      attrs: [87, 86, 80, 78, 88, 90, 91, 93],
      wage: Math.round(15500 * scale),
      weeks: 0,
      w: 0,
      l: 0,
      streak: 0,
      bio: 'The Franchise — a polished athletic all-rounder built to headline marquee cards from bell to bell.',
      ratings: [4.25, 4.25],
      isFreeAgent: true,
    }),
    makeW({
      id: 'orig_kairo_vex',
      name: 'Kairo Vex',
      monogram: 'KV',
      gender: 'male',
      origin: 'Osaka, JP',
      age: 25,
      height: '5\'10"',
      weight: '188 lb',
      style: 'High Flyer',
      finisher: 'Starfall 450',
      alignment: 'face',
      push: 'midcard',
      pop: 77,
      mom: 86,
      mor: 95,
      cond: 99,
      attrs: [81, 82, 70, 96, 72, 85, 95, 90],
      wage: Math.round(13500 * scale),
      weeks: 0,
      w: 0,
      l: 0,
      streak: 0,
      bio: 'Zero-G — an electric aerial prodigy dazzling arenas with blistering pace and fearless top-rope offence.',
      ratings: [4.25, 4.5],
      isFreeAgent: true,
    }),
    makeW({
      id: 'orig_viktor_kowalski',
      name: 'Viktor Kowalski',
      monogram: 'VK',
      gender: 'male',
      origin: 'Gdansk, PL',
      age: 34,
      height: '6\'0"',
      weight: '214 lb',
      style: 'Technician',
      finisher: 'Balkan Crossface',
      alignment: 'heel',
      push: 'upper_mid',
      pop: 78,
      mom: 80,
      mor: 88,
      cond: 96,
      attrs: [92, 95, 84, 58, 76, 80, 92, 94],
      wage: Math.round(14500 * scale),
      weeks: 0,
      w: 0,
      l: 0,
      streak: 0,
      bio: 'The Surgeon — a ruthless mat technician who dissects limbs with surgical precision and relentless holds.',
      ratings: [4.25, 4.5],
      isFreeAgent: true,
    }),
    makeW({
      id: 'orig_brokk_stonewall',
      name: 'Brokk Stonewall',
      monogram: 'BS',
      gender: 'male',
      origin: 'Reykjavik, IS',
      age: 35,
      height: '6\'9"',
      weight: '338 lb',
      style: 'Brawler',
      finisher: 'Tectonic Chokeslam',
      alignment: 'heel',
      push: 'upper_mid',
      pop: 83,
      mom: 86,
      mor: 89,
      cond: 95,
      attrs: [82, 70, 96, 32, 75, 87, 82, 88],
      wage: Math.round(17000 * scale),
      weeks: 0,
      w: 0,
      l: 0,
      streak: 0,
      bio: 'The Mountain Breaker — a towering 6\'9" giant brawler whose raw power shakes the entire squared circle.',
      ratings: [4.0, 4.25],
      isFreeAgent: true,
    }),
  ];
}

export function getInitialFreeAgents(promotionId: PromotionId): Wrestler[] {
  const scale = promotionId === 'aew' ? 0.92 : 1.0;
  return [
    ...createOriginal3DFreeAgents(promotionId),
    makeW({ id: 'fa_jericho', name: 'Chris Jericho', monogram: 'CJ', gender: 'male', origin: 'Winnipeg, MB', age: 54, height: '6\'0"', weight: '227 lb', style: 'Showman', finisher: 'Judas Effect', alignment: 'heel', push: 'upper_mid', pop: 84, mom: 74, mor: 88, cond: 90, attrs: [92, 82, 76, 58, 92, 91, 74, 92], wage: Math.round(22000 * scale), weeks: 0, w: 0, l: 0, streak: 0, bio: 'Multi-time world champion and master of reinvention exploring major TV offers.', ratings: [3.75, 4.0], isFreeAgent: true }),
    makeW({ id: 'fa_fenix', name: 'Rey Fénix', monogram: 'RF', gender: 'male', origin: 'Ecatepec, MX', age: 34, height: '5\'9"', weight: '185 lb', style: 'High Flyer', finisher: 'Black Fire Driver', alignment: 'face', push: 'upper_mid', pop: 79, mom: 80, mor: 86, cond: 94, attrs: [85, 84, 72, 98, 66, 86, 92, 87], wage: Math.round(16500 * scale), weeks: 0, w: 0, l: 0, streak: 0, bio: 'One of the most jaw-dropping high-flyers on Earth seeking a premier main-event spotlight.', ratings: [4.25, 4.5], isFreeAgent: true }),
    makeW({ id: 'fa_vaquer', name: 'Stephanie Vaquer', monogram: 'SV', gender: 'female', origin: 'San Fernando, CL', age: 31, height: '5\'4"', weight: '123 lb', style: 'Technician', finisher: 'SVB Backbreaker', alignment: 'face', push: 'upper_mid', pop: 77, mom: 89, mor: 94, cond: 98, attrs: [86, 90, 82, 80, 73, 87, 91, 92], wage: Math.round(14500 * scale), weeks: 0, w: 0, l: 0, streak: 0, bio: 'Breakout international technician drawing immediate women’s championship buzz.', ratings: [4.25, 4.25], isFreeAgent: true }),
    makeW({ id: 'fa_giulia', name: 'Giulia', monogram: 'GI', gender: 'female', origin: 'London, UK', age: 30, height: '5\'4"', weight: '121 lb', style: 'Striker', finisher: 'Glorious Driver', alignment: 'face', push: 'upper_mid', pop: 78, mom: 87, mor: 93, cond: 98, attrs: [88, 84, 89, 78, 74, 90, 92, 89], wage: Math.round(15000 * scale), weeks: 0, w: 0, l: 0, streak: 0, bio: 'Beautiful Madness delivers fierce striking and unmistakable championship aura.', ratings: [4.25, 4.5], isFreeAgent: true }),
    makeW({ id: 'fa_malakai', name: 'Malakai Black', monogram: 'MB', gender: 'male', origin: 'Alkmaar, NL', age: 39, height: '6\'0"', weight: '215 lb', style: 'Striker', finisher: 'Black Mass', alignment: 'heel', push: 'upper_mid', pop: 78, mom: 75, mor: 82, cond: 92, attrs: [88, 84, 88, 72, 84, 88, 84, 90], wage: Math.round(15500 * scale), weeks: 0, w: 0, l: 0, streak: 0, bio: 'Brooding Dutch striker with cinematic presentation and knockout kicks.', ratings: [4.0, 4.0], isFreeAgent: true }),
    makeW({ id: 'fa_matthews', name: 'Buddy Matthews', monogram: 'BM', gender: 'male', origin: 'Melbourne, AU', age: 36, height: '5\'11"', weight: '227 lb', style: 'Striker', finisher: 'Murphy’s Law', alignment: 'heel', push: 'midcard', pop: 73, mom: 76, mor: 85, cond: 96, attrs: [83, 85, 86, 84, 70, 78, 91, 90], wage: Math.round(12500 * scale), weeks: 0, w: 0, l: 0, streak: 0, bio: 'Explosive Aussie striker known for relentless knee barrages and crisp pace.', ratings: [4.0, 4.0], isFreeAgent: true }),
    makeW({ id: 'fa_starks', name: 'Ricky Starks', monogram: 'RS', gender: 'male', origin: 'New Orleans, LA', age: 34, height: '6\'0"', weight: '210 lb', style: 'Showman', finisher: 'Roshambo', alignment: 'heel', push: 'midcard', pop: 74, mom: 75, mor: 84, cond: 98, attrs: [80, 79, 74, 72, 89, 87, 85, 90], wage: Math.round(12000 * scale), weeks: 0, w: 0, l: 0, streak: 0, bio: 'Absolute standout on the mic ready for a prime television push.', ratings: [3.75, 4.0], isFreeAgent: true }),
    makeW({ id: 'fa_cardona', name: 'Matt Cardona', monogram: 'MC', gender: 'male', origin: 'Merrick, NY', age: 39, height: '6\'2"', weight: '220 lb', style: 'Showman', finisher: 'Radio Silence', alignment: 'heel', push: 'midcard', pop: 71, mom: 80, mor: 92, cond: 96, attrs: [84, 74, 78, 64, 88, 86, 82, 91], wage: Math.round(10000 * scale), weeks: 0, w: 0, l: 0, streak: 0, bio: 'The Indy God who turns every appearance into instant heat and merch sales.', ratings: [3.75, 3.75], isFreeAgent: true }),
    makeW({ id: 'fa_hendry', name: 'Joe Hendry', monogram: 'JH', gender: 'male', origin: 'Edinburgh, UK', age: 36, height: '6\'2"', weight: '245 lb', style: 'Showman', finisher: 'Standing Ovation', alignment: 'face', push: 'upper_mid', pop: 81, mom: 88, mor: 95, cond: 97, attrs: [82, 78, 80, 62, 90, 93, 86, 91], wage: Math.round(14000 * scale), weeks: 0, w: 0, l: 0, streak: 0, bio: 'Viral crossover sensation who pops every arena crowd on entrance alone.', ratings: [3.75, 4.0], isFreeAgent: true }),
  ];
}

export function createInitialRivals(playerPromotionId: PromotionId): RivalPromotion[] {
  const catalog: Record<PromotionId, RivalPromotion> = {
    wwe_raw: {
      id: 'wwe_raw',
      name: 'WWE Monday Night RAW',
      shortName: 'RAW',
      homeCity: 'Stamford, CT',
      tvShowName: 'Monday Night RAW',
      styleIdentity: 'Mainstream Spectacle',
      tvRating: 3.12,
      tvRatingDelta: 0.04,
      fanBase: 5_400_000,
      prestige: 93,
      avgShowRating: 4.18,
      lastShowRating: 4.25,
      lastAttendance: 17_100,
      topStar: 'CM Punk',
      worldChampion: 'Gunther',
      tvRatingHistory: [
        { week: -2, rating: 3.03 },
        { week: -1, rating: 3.08 },
        { week: 0, rating: 3.12 },
      ],
      recentHeadline: 'Gunther retains the World Heavyweight Title before a packed MSG crowd.',
      momentumTrend: 'rising',
      weeklyWinsVsPlayer: 0,
      weeklyLossesVsPlayer: 0,
      recentShowRatings: [4.0, 4.25, 4.25],
      counterProgram: null,
      roster: [
        { name: 'CM Punk', alignment: 'face', role: 'Main Event', popularity: 94, momentum: 90, style: 'Technician' },
        { name: 'Gunther', alignment: 'heel', role: 'Main Event', popularity: 91, momentum: 92, style: 'Striker' },
        { name: 'Seth Rollins', alignment: 'face', role: 'Main Event', popularity: 93, momentum: 86, style: 'Showman' },
        { name: 'Drew McIntyre', alignment: 'heel', role: 'Main Event', popularity: 90, momentum: 88, style: 'Brawler' },
        { name: 'Rhea Ripley', alignment: 'face', role: 'Women’s Ace', popularity: 93, momentum: 91, style: 'Powerhouse' },
        { name: 'Jey Uso', alignment: 'face', role: 'Upper Midcard', popularity: 89, momentum: 87, style: 'High Flyer' },
        { name: 'Bron Breakker', alignment: 'heel', role: 'Upper Midcard', popularity: 83, momentum: 89, style: 'Powerhouse' },
        { name: 'Liv Morgan', alignment: 'heel', role: 'Women’s Ace', popularity: 85, momentum: 84, style: 'Showman' },
      ],
      titles: [
        { id: 'rt_raw_world', name: 'World Heavyweight Championship', division: 'world', holder: 'Gunther', prestige: 95, defenses: 5, wonWeek: -16 },
        { id: 'rt_raw_ic', name: 'Intercontinental Championship', division: 'secondary', holder: 'Bron Breakker', prestige: 86, defenses: 3, wonWeek: -8 },
        { id: 'rt_raw_women', name: 'Women’s World Championship', division: 'women', holder: 'Rhea Ripley', prestige: 91, defenses: 4, wonWeek: -10 },
      ],
      megaFeuds: [
        { id: 'rmf_raw_1', title: 'Bad Blood Encore', stars: ['CM Punk', 'Drew McIntyre'], heat: 82, blowoffWeek: 4, active: true },
        { id: 'rmf_raw_2', title: 'The Sacred Mat vs. The Visionary', stars: ['Gunther', 'Seth Rollins'], heat: 74, blowoffWeek: 4, active: true },
        { id: 'rmf_raw_3', title: 'Revenge Tour Reckoning', stars: ['Rhea Ripley', 'Liv Morgan'], heat: 78, blowoffWeek: 8, active: true },
      ],
    },
    wwe_sd: {
      id: 'wwe_sd',
      name: 'WWE Friday Night SmackDown',
      shortName: 'SmackDown',
      homeCity: 'Stamford, CT',
      tvShowName: 'Friday Night SmackDown',
      styleIdentity: 'Cinema & Legacy',
      tvRating: 2.96,
      tvRatingDelta: 0.03,
      fanBase: 5_100_000,
      prestige: 92,
      avgShowRating: 4.14,
      lastShowRating: 4.25,
      lastAttendance: 16_400,
      topStar: 'Roman Reigns',
      worldChampion: 'Cody Rhodes',
      tvRatingHistory: [
        { week: -2, rating: 2.88 },
        { week: -1, rating: 2.93 },
        { week: 0, rating: 2.96 },
      ],
      recentHeadline: 'Cody Rhodes and Roman Reigns spark record Friday night viewership.',
      momentumTrend: 'rising',
      weeklyWinsVsPlayer: 0,
      weeklyLossesVsPlayer: 0,
      recentShowRatings: [4.0, 4.25, 4.25],
      counterProgram: null,
      roster: [
        { name: 'Roman Reigns', alignment: 'face', role: 'Main Event', popularity: 98, momentum: 90, style: 'Powerhouse' },
        { name: 'Cody Rhodes', alignment: 'face', role: 'Main Event', popularity: 96, momentum: 92, style: 'Showman' },
        { name: 'Randy Orton', alignment: 'face', role: 'Main Event', popularity: 92, momentum: 84, style: 'Technician' },
        { name: 'Kevin Owens', alignment: 'heel', role: 'Main Event', popularity: 87, momentum: 86, style: 'Brawler' },
        { name: 'LA Knight', alignment: 'face', role: 'Upper Midcard', popularity: 88, momentum: 83, style: 'Showman' },
        { name: 'Jacob Fatu', alignment: 'heel', role: 'Upper Midcard', popularity: 82, momentum: 89, style: 'Brawler' },
        { name: 'Tiffany Stratton', alignment: 'face', role: 'Women’s Ace', popularity: 85, momentum: 91, style: 'High Flyer' },
        { name: 'Charlotte Flair', alignment: 'heel', role: 'Women’s Ace', popularity: 88, momentum: 84, style: 'Technician' },
      ],
      titles: [
        { id: 'rt_sd_world', name: 'Undisputed WWE Championship', division: 'world', holder: 'Cody Rhodes', prestige: 98, defenses: 6, wonWeek: -24 },
        { id: 'rt_sd_us', name: 'WWE United States Championship', division: 'secondary', holder: 'Shinsuke Nakamura', prestige: 84, defenses: 2, wonWeek: -6 },
        { id: 'rt_sd_women', name: 'WWE Women’s Championship', division: 'women', holder: 'Tiffany Stratton', prestige: 88, defenses: 2, wonWeek: -4 },
      ],
      megaFeuds: [
        { id: 'rmf_sd_1', title: 'Broken Trust & Gold', stars: ['Cody Rhodes', 'Kevin Owens'], heat: 80, blowoffWeek: 4, active: true },
        { id: 'rmf_sd_2', title: 'Tribal Combat Reckoning', stars: ['Roman Reigns', 'Jacob Fatu'], heat: 84, blowoffWeek: 4, active: true },
        { id: 'rmf_sd_3', title: 'Tiffy Time vs. The Queen', stars: ['Tiffany Stratton', 'Charlotte Flair'], heat: 72, blowoffWeek: 8, active: true },
      ],
    },
    aew: {
      id: 'aew',
      name: 'All Elite Wrestling',
      shortName: 'AEW',
      homeCity: 'Jacksonville, FL',
      tvShowName: 'AEW Dynamite',
      styleIdentity: 'Athletic Spectacle',
      tvRating: 2.24,
      tvRatingDelta: 0.05,
      fanBase: 2_850_000,
      prestige: 86,
      avgShowRating: 4.26,
      lastShowRating: 4.5,
      lastAttendance: 9_800,
      topStar: 'Will Ospreay',
      worldChampion: 'Jon Moxley',
      tvRatingHistory: [
        { week: -2, rating: 2.14 },
        { week: -1, rating: 2.19 },
        { week: 0, rating: 2.24 },
      ],
      recentHeadline: 'Will Ospreay and Kazuchika Okada steal Dynamite with a 4.5★ sprint.',
      momentumTrend: 'rising',
      weeklyWinsVsPlayer: 0,
      weeklyLossesVsPlayer: 0,
      recentShowRatings: [4.25, 4.25, 4.5],
      counterProgram: null,
      roster: [
        { name: 'Will Ospreay', alignment: 'face', role: 'Main Event', popularity: 90, momentum: 92, style: 'High Flyer' },
        { name: 'Jon Moxley', alignment: 'heel', role: 'Main Event', popularity: 90, momentum: 89, style: 'Brawler' },
        { name: 'Kenny Omega', alignment: 'face', role: 'Main Event', popularity: 92, momentum: 86, style: 'Striker' },
        { name: 'MJF', alignment: 'heel', role: 'Main Event', popularity: 91, momentum: 85, style: 'Technician' },
        { name: 'Swerve Strickland', alignment: 'face', role: 'Main Event', popularity: 88, momentum: 87, style: 'Showman' },
        { name: 'Kazuchika Okada', alignment: 'heel', role: 'Upper Midcard', popularity: 88, momentum: 84, style: 'Technician' },
        { name: 'Toni Storm', alignment: 'face', role: 'Women’s Ace', popularity: 85, momentum: 89, style: 'Showman' },
        { name: 'Mercedes Moné', alignment: 'heel', role: 'Women’s Ace', popularity: 87, momentum: 87, style: 'Showman' },
      ],
      titles: [
        { id: 'rt_aew_world', name: 'AEW World Championship', division: 'world', holder: 'Jon Moxley', prestige: 93, defenses: 4, wonWeek: -10 },
        { id: 'rt_aew_intl', name: 'AEW International Championship', division: 'secondary', holder: 'Konosuke Takeshita', prestige: 84, defenses: 3, wonWeek: -7 },
        { id: 'rt_aew_women', name: 'AEW Women’s World Championship', division: 'women', holder: 'Toni Storm', prestige: 86, defenses: 2, wonWeek: -5 },
      ],
      megaFeuds: [
        { id: 'rmf_aew_1', title: 'Ashes of the House', stars: ['Swerve Strickland', 'Hangman Adam Page'], heat: 84, blowoffWeek: 4, active: true },
        { id: 'rmf_aew_2', title: 'Best Bout Showdown', stars: ['Will Ospreay', 'Kazuchika Okada'], heat: 81, blowoffWeek: 4, active: true },
        { id: 'rmf_aew_3', title: 'Timeless vs. The CEO', stars: ['Toni Storm', 'Mercedes Moné'], heat: 77, blowoffWeek: 8, active: true },
      ],
    },
  };

  return (Object.values(catalog) as RivalPromotion[]).filter((r) => r.id !== playerPromotionId);
}

export function createInitialIndustryNews(playerPromotionId: PromotionId): IndustryHeadline[] {
  return createInitialRivals(playerPromotionId).map((r) => ({
    week: 0,
    promotionShort: r.shortName,
    text: r.recentHeadline,
  }));
}

export function createInitialPairHistory(promotionId: PromotionId): Record<string, PairHistoryEntry> {
  let entries: PairHistoryEntry[] = [];
  if (promotionId === 'wwe_raw') {
    entries = [
      { key: pairKey('raw_punk', 'raw_drew'), a: 'raw_drew', b: 'raw_punk', matches: 3, winsA: 1, winsB: 2, lastMatchWeek: -8, recentMatchWeeks: [-18, -12, -8], tension: 82, lastOutcome: 'CM Punk survived brutal Hell in a Cell finale' },
      { key: pairKey('raw_rhea', 'raw_liv'), a: 'raw_liv', b: 'raw_rhea', matches: 2, winsA: 1, winsB: 1, lastMatchWeek: -7, recentMatchWeeks: [-14, -7], tension: 68, lastOutcome: 'Rhea Ripley reclaimed the Women’s World Championship' },
      { key: pairKey('raw_gunther', 'raw_ilja'), a: 'raw_gunther', b: 'raw_ilja', matches: 2, winsA: 1, winsB: 1, lastMatchWeek: -20, recentMatchWeeks: [-20], tension: 58, lastOutcome: 'Classic hard-hitting championship slugfest' },
    ];
  } else if (promotionId === 'wwe_sd') {
    entries = [
      { key: pairKey('sd_cody', 'sd_roman'), a: 'sd_cody', b: 'sd_roman', matches: 2, winsA: 1, winsB: 1, lastMatchWeek: -24, recentMatchWeeks: [-24], tension: 64, lastOutcome: 'Cody Rhodes finished the story at WrestleMania' },
      { key: pairKey('sd_cody', 'sd_ko'), a: 'sd_cody', b: 'sd_ko', matches: 1, winsA: 1, winsB: 0, lastMatchWeek: -6, recentMatchWeeks: [-6], tension: 60, lastOutcome: 'Kevin Owens ambushed Cody in the parking lot' },
      { key: pairKey('sd_roman', 'sd_solo'), a: 'sd_roman', b: 'sd_solo', matches: 1, winsA: 1, winsB: 0, lastMatchWeek: -5, recentMatchWeeks: [-5], tension: 74, lastOutcome: 'Tribal Combat battle for the Ula Fala' },
    ];
  } else {
    entries = [
      { key: pairKey('aew_swerve', 'aew_hangman'), a: 'aew_hangman', b: 'aew_swerve', matches: 4, winsA: 1, winsB: 3, lastMatchWeek: -7, recentMatchWeeks: [-16, -7], tension: 88, lastOutcome: 'Brutal Lights Out Steel Cage warfare' },
      { key: pairKey('aew_ospreay', 'aew_fletcher'), a: 'aew_fletcher', b: 'aew_ospreay', matches: 1, winsA: 1, winsB: 0, lastMatchWeek: -5, recentMatchWeeks: [-5], tension: 56, lastOutcome: 'Kyle Fletcher betrayed Will Ospreay via Don Callis' },
      { key: pairKey('aew_toni', 'aew_mariah'), a: 'aew_mariah', b: 'aew_toni', matches: 2, winsA: 1, winsB: 1, lastMatchWeek: -6, recentMatchWeeks: [-12, -6], tension: 70, lastOutcome: 'Toni Storm reclaimed the Women’s World Title' },
    ];
  }

  const record: Record<string, PairHistoryEntry> = {};
  for (const e of entries) record[e.key] = e;
  return record;
}

export function createInitialFactions(promotionId: PromotionId): Faction[] {
  if (promotionId === 'wwe_raw') {
    return [
      { id: 'fac_judgment_day', name: 'The Judgment Day', kind: 'faction', alignment: 'heel', memberIds: ['raw_finn', 'raw_jd', 'raw_dom', 'raw_liv', 'raw_raquel'], leaderId: 'raw_finn', chemistry: 84, wins: 19, losses: 7, active: true, formedWeek: -32, description: 'Opportunistic RAW faction controlling tag gold and sabotaging top contenders.' },
      { id: 'fac_imperium', name: 'Imperium', kind: 'tag_team', alignment: 'heel', memberIds: ['raw_gunther', 'raw_kaiser'], leaderId: 'raw_gunther', chemistry: 89, wins: 21, losses: 3, active: true, formedWeek: -50, description: 'Sacred-mat purists ruling Monday Night RAW with iron discipline.' },
      { id: 'fac_terror_twins', name: 'The Terror Twins', kind: 'tag_team', alignment: 'face', memberIds: ['raw_rhea', 'raw_priest'], leaderId: 'raw_rhea', chemistry: 86, wins: 12, losses: 2, active: true, formedWeek: -14, description: 'Rhea Ripley and Damian Priest united to dismantle The Judgment Day.' },
    ];
  }
  if (promotionId === 'wwe_sd') {
    return [
      { id: 'fac_bloodline_og', name: 'The OG Bloodline', kind: 'tag_team', alignment: 'face', memberIds: ['sd_roman', 'sd_jimmy'], leaderId: 'sd_roman', managerName: 'Paul Heyman', managerStyle: 'mouthpiece', chemistry: 90, wins: 24, losses: 4, active: true, formedWeek: -45, description: 'Roman Reigns and Jimmy Uso marching beside Wiseman Paul Heyman.' },
      { id: 'fac_new_bloodline', name: 'The Bloodline', kind: 'faction', alignment: 'heel', memberIds: ['sd_solo', 'sd_jacob', 'sd_tama'], leaderId: 'sd_solo', chemistry: 81, wins: 14, losses: 4, active: true, formedWeek: -18, description: 'Solo Sikoa’s ruthless faction seizing SmackDown by force.' },
      { id: 'fac_diy', name: '#DIY', kind: 'tag_team', alignment: 'heel', memberIds: ['sd_gargano', 'sd_ciampa'], leaderId: 'sd_gargano', chemistry: 92, wins: 18, losses: 4, active: true, formedWeek: -35, description: 'Sharp-edged WWE Tag Team Champions willing to bend every rule.' },
    ];
  }
  return [
    { id: 'fac_death_riders', name: 'Death Riders', kind: 'faction', alignment: 'heel', memberIds: ['aew_mox', 'aew_claudio', 'aew_pac'], leaderId: 'aew_mox', chemistry: 86, wins: 17, losses: 2, active: true, formedWeek: -14, description: 'Hostile faction reshaping AEW through brutality and ruthless discipline.' },
    { id: 'fac_the_elite', name: 'The Elite', kind: 'faction', alignment: 'heel', memberIds: ['aew_matt', 'aew_nick', 'aew_okada'], leaderId: 'aew_matt', chemistry: 88, wins: 19, losses: 4, active: true, formedWeek: -30, description: 'Corporate-backed power trio anchored by the Young Bucks and Rainmaker.' },
    { id: 'fac_callis_family', name: 'Don Callis Family', kind: 'tag_team', alignment: 'heel', memberIds: ['aew_takeshita', 'aew_fletcher'], leaderId: 'aew_takeshita', managerName: 'Don Callis', managerStyle: 'mouthpiece', chemistry: 80, wins: 13, losses: 3, active: true, formedWeek: -18, description: 'Elite strike duo masterminded by silver-tongued manager Don Callis.' },
  ];
}
