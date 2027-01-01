import type { Wrestler, WrestlingStyle } from './types';

export type WrestlerArchetypeId =
  | 'giant'
  | 'heavyweight_powerhouse'
  | 'brawler'
  | 'technical_wrestler'
  | 'high_flyer'
  | 'cruiserweight'
  | 'athletic_all_rounder'
  | 'tag_team_specialist';

export type WrestlerHairStyle =
  | 'short'
  | 'long'
  | 'mohawk'
  | 'bald'
  | 'ponytail'
  | 'mask'
  | 'headband'
  | 'spiky';

export type WrestlerAttireStyle =
  | 'trunks'
  | 'tights'
  | 'singlet'
  | 'shorts'
  | 'mma_shorts';

export type WrestlerGearPattern =
  | 'chevron'
  | 'stripes'
  | 'stars'
  | 'camo'
  | 'lightning'
  | 'flames';

export interface WrestlerArchetypeProfile {
  id: WrestlerArchetypeId;
  label: string;
  baseHeightScale: number;
  shoulderScale: number;
  torsoWidth: number;
  waistBulk: number;
  muscularity: number;
  limbBulk: number;
  /** Animation playback speed multiplier tuned to the wrestler's physical archetype. */
  movementTempoScale: number;
  defaultAttire: WrestlerAttireStyle;
  preferredAccessories: {
    kneePads: boolean;
    elbowPads: boolean;
    armbands: boolean;
    wristTape: boolean;
    kickPads: boolean;
  };
}

export const WRESTLER_ARCHETYPES: Record<WrestlerArchetypeId, WrestlerArchetypeProfile> = {
  giant: {
    id: 'giant',
    label: 'Giant',
    baseHeightScale: 1.18,
    shoulderScale: 1.3,
    torsoWidth: 1.24,
    waistBulk: 1.28,
    muscularity: 0.72,
    limbBulk: 1.24,
    movementTempoScale: 0.84,
    defaultAttire: 'singlet',
    preferredAccessories: {
      kneePads: true,
      elbowPads: false,
      armbands: false,
      wristTape: true,
      kickPads: false,
    },
  },
  heavyweight_powerhouse: {
    id: 'heavyweight_powerhouse',
    label: 'Heavyweight Powerhouse',
    baseHeightScale: 1.09,
    shoulderScale: 1.27,
    torsoWidth: 1.16,
    waistBulk: 0.96,
    muscularity: 1.28,
    limbBulk: 1.2,
    movementTempoScale: 0.92,
    defaultAttire: 'singlet',
    preferredAccessories: {
      kneePads: true,
      elbowPads: true,
      armbands: true,
      wristTape: true,
      kickPads: false,
    },
  },
  brawler: {
    id: 'brawler',
    label: 'Brawler',
    baseHeightScale: 1.04,
    shoulderScale: 1.14,
    torsoWidth: 1.11,
    waistBulk: 1.08,
    muscularity: 0.96,
    limbBulk: 1.1,
    movementTempoScale: 0.97,
    defaultAttire: 'shorts',
    preferredAccessories: {
      kneePads: true,
      elbowPads: true,
      armbands: false,
      wristTape: true,
      kickPads: false,
    },
  },
  technical_wrestler: {
    id: 'technical_wrestler',
    label: 'Technical Wrestler',
    baseHeightScale: 1.0,
    shoulderScale: 1.02,
    torsoWidth: 0.99,
    waistBulk: 0.94,
    muscularity: 1.04,
    limbBulk: 0.99,
    movementTempoScale: 1.0,
    defaultAttire: 'trunks',
    preferredAccessories: {
      kneePads: true,
      elbowPads: false,
      armbands: false,
      wristTape: true,
      kickPads: true,
    },
  },
  high_flyer: {
    id: 'high_flyer',
    label: 'High-Flyer',
    baseHeightScale: 0.95,
    shoulderScale: 0.95,
    torsoWidth: 0.92,
    waistBulk: 0.88,
    muscularity: 1.08,
    limbBulk: 0.92,
    movementTempoScale: 1.14,
    defaultAttire: 'tights',
    preferredAccessories: {
      kneePads: true,
      elbowPads: true,
      armbands: true,
      wristTape: true,
      kickPads: true,
    },
  },
  cruiserweight: {
    id: 'cruiserweight',
    label: 'Cruiserweight',
    baseHeightScale: 0.92,
    shoulderScale: 0.91,
    torsoWidth: 0.89,
    waistBulk: 0.85,
    muscularity: 1.02,
    limbBulk: 0.88,
    movementTempoScale: 1.12,
    defaultAttire: 'mma_shorts',
    preferredAccessories: {
      kneePads: true,
      elbowPads: false,
      armbands: true,
      wristTape: true,
      kickPads: true,
    },
  },
  athletic_all_rounder: {
    id: 'athletic_all_rounder',
    label: 'Athletic All-Rounder',
    baseHeightScale: 1.03,
    shoulderScale: 1.09,
    torsoWidth: 1.04,
    waistBulk: 0.92,
    muscularity: 1.15,
    limbBulk: 1.04,
    movementTempoScale: 1.04,
    defaultAttire: 'tights',
    preferredAccessories: {
      kneePads: true,
      elbowPads: true,
      armbands: true,
      wristTape: true,
      kickPads: false,
    },
  },
  tag_team_specialist: {
    id: 'tag_team_specialist',
    label: 'Tag-Team Specialist',
    baseHeightScale: 0.99,
    shoulderScale: 1.03,
    torsoWidth: 0.98,
    waistBulk: 0.93,
    muscularity: 1.05,
    limbBulk: 0.98,
    movementTempoScale: 1.05,
    defaultAttire: 'tights',
    preferredAccessories: {
      kneePads: true,
      elbowPads: true,
      armbands: true,
      wristTape: true,
      kickPads: true,
    },
  },
};

/**
 * Parses imperial height strings such as `6'4"` or `5'10"` into inches.
 * Falls back cleanly to 72 inches (6'0") if missing or malformed.
 */
export function parseHeightInches(heightStr?: string): number {
  if (!heightStr) return 72;
  const match = heightStr.match(/(\d+)\s*'\s*(\d+)?/);
  if (!match) return 72;
  const feet = Number(match[1]);
  const inches = Number(match[2] ?? 0);
  if (!Number.isFinite(feet) || !Number.isFinite(inches)) return 72;
  return Math.max(56, Math.min(90, feet * 12 + inches));
}

/**
 * Parses weight strings such as `"250 lb"` or `"135 lb"` into pounds.
 * Falls back to 220 lb if missing or malformed.
 */
export function parseWeightLbs(weightStr?: string): number {
  if (!weightStr) return 220;
  const match = weightStr.match(/(\d+(?:\.\d+)?)/);
  if (!match) return 220;
  const lbs = Number(match[1]);
  if (!Number.isFinite(lbs)) return 220;
  return Math.max(95, Math.min(450, lbs));
}

/**
 * Classifies any roster wrestler into one of the 8 distinct visual body archetypes
 * using their parsed height, weight, wrestling style, bio cues, and gender.
 */
export function classifyWrestlerArchetype(
  wrestler: Pick<Wrestler, 'id' | 'name' | 'style' | 'gender'> &
    Partial<Pick<Wrestler, 'height' | 'weight' | 'bio'>>
): WrestlerArchetypeId {
  const inches = parseHeightInches(wrestler.height);
  const lbs = parseWeightLbs(wrestler.weight);
  const bioLower = (wrestler.bio ?? '').toLowerCase();
  const isFemale = wrestler.gender === 'female';

  // Giants / Super-Heavyweights (tall >= 6'5" with heavy frame, or >= 295 lb)
  if (!isFemale && (lbs >= 295 || (inches >= 77 && lbs >= 255))) {
    return 'giant';
  }

  // Tag-Team Specialists detected from bio or tag-team identity
  if (
    bioLower.includes('tag team') ||
    bioLower.includes('co-hold') ||
    bioLower.includes('half of') ||
    bioLower.includes('partnering')
  ) {
    return 'tag_team_specialist';
  }

  const style: WrestlingStyle = wrestler.style;
  if (style === 'Powerhouse') {
    return isFemale || lbs < 225 ? 'heavyweight_powerhouse' : 'heavyweight_powerhouse';
  }
  if (style === 'High Flyer') {
    return lbs <= 198 && !isFemale ? 'cruiserweight' : 'high_flyer';
  }
  if (style === 'Brawler') {
    return 'brawler';
  }
  if (style === 'Technician') {
    return !isFemale && lbs <= 202 ? 'cruiserweight' : 'technical_wrestler';
  }
  if (style === 'Striker') {
    return lbs <= 205 ? 'cruiserweight' : 'athletic_all_rounder';
  }
  // Showman / balanced main-eventers
  return 'athletic_all_rounder';
}
