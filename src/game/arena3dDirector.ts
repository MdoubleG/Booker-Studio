import {
  ArenaSponsorDeal,
  BookedSegment,
  CommentaryBeat,
  PromotionId,
  Wrestler,
} from './types';
import {
  classifyWrestlerArchetype,
  parseHeightInches,
  parseWeightLbs,
  WRESTLER_ARCHETYPES,
  WrestlerArchetypeId,
  WrestlerAttireStyle,
  WrestlerGearPattern,
  WrestlerHairStyle,
} from './wrestlerArchetypes';
import {
  evaluatePairedSequence,
  evaluateSyncedPairedMove,
  PairedInteractionKind,
} from './pairedInteractions';
import {
  canWrestlerPerformMove,
  getWrestlingMoveSpec,
  resolveWrestlerFinisherMove,
  selectGeneralPairedMove,
} from './wrestlingMoves';

export type CameraPresetId =
  | 'auto'
  | 'hard_cam'
  | 'ringside'
  | 'ramp'
  | 'corner'
  | 'overhead';

export type ActiveCameraAngle = Exclude<CameraPresetId, 'auto'>;

export type WrestlerPoseId =
  | 'idle'
  | 'ready_stance'
  | 'walk_ramp'
  | 'taunt'
  | 'lockup'
  | 'strike_windup'
  | 'strike_hit'
  | 'stagger_hit'
  | 'irish_whip_run'
  | 'clothesline'
  | 'spear_lunge'
  | 'superkick'
  | 'suplex_lift'
  | 'suplex_slam'
  | 'powerbomb_lift'
  | 'powerbomb_slam'
  | 'lifted_victim'
  | 'springboard'
  | 'mat_sell'
  | 'kickout'
  | 'pin_cover'
  | 'submission_hold'
  | 'mic_talk'
  | 'table_flip'
  | 'cage_climb'
  | 'ladder_climb'
  | 'chair_swing'
  | 'cash_in_sprint'
  | 'victory_belt'
  | 'turn_betrayal'
  | 'ref_patrol'
  | 'ref_count'
  | 'ref_signal_win';

export interface BrandArenaPalette {
  promotionId: PromotionId;
  label: string;
  tagline: string;
  primaryHex: string;
  secondaryHex: string;
  apronHex: string;
  matHex: string;
  ropeTopHex: string;
  ropeMidHex: string;
  ropeBotHex: string;
  stageFloorHex: string;
}

export interface WrestlerBuildSpec {
  archetype: WrestlerArchetypeId;
  heightScale: number;
  shoulderScale: number;
  torsoWidth: number;
  waistBulk: number;
  muscularity: number;
  limbBulk: number;
  gearPrimaryHex: string;
  gearAccentHex: string;
  skinToneHex: string;
  hairColorHex: string;
  hairStyle: WrestlerHairStyle;
  trunksStyle: WrestlerAttireStyle;
  hasKneePads: boolean;
  hasElbowPads: boolean;
  hasArmbands: boolean;
  hasKickPads: boolean;
  hasWristTape: boolean;
  hasTattoos: boolean;
  hasBeard: boolean;
  gearPattern: WrestlerGearPattern;
  isFemale: boolean;
  seed: number;
}

export interface Vec3Tuple {
  x: number;
  y: number;
  z: number;
}

export interface ActorTargetState {
  wrestlerId: string;
  position: Vec3Tuple;
  yaw: number;
  pose: WrestlerPoseId;
  poseBlendPhase?: number;
  hasMic: boolean;
  hasBriefcase: boolean;
  hasChair: boolean;
  hasTitleBelt: boolean;
  wearsEntranceGear: boolean;
  pairedMoveClipId?: string;
  pairedMoveTimeSec?: number;
  pairedMoveAirborne?: boolean;
  preservePairedTransform?: boolean;
}

export interface RefereeTargetState {
  visible: boolean;
  position: Vec3Tuple;
  yaw: number;
  pose: 'ref_patrol' | 'ref_count' | 'ref_signal_win';
  countBeat: number;
}

export interface ArenaPropConfig {
  showCage: boolean;
  showLadders: boolean;
  showSuspendedBelt: boolean;
  showSuspendedBriefcase: boolean;
  showPromoTable: boolean;
  promoTableFlipped: boolean;
  showPodium: boolean;
  showChairs: boolean;
  showBreakTable: boolean;
  breakTableBroken: boolean;
  pyroActive: boolean;
  cornerPyroActive?: boolean;
  pyroIntensity?: number;
  confettiActive: boolean;
}

export interface ArenaMotionSignals {
  matRecoil: number;
  ropeDeflectSide: 'left' | 'right' | 'north' | 'south' | null;
  ropeDeflectAmp: number;
  impactPoint: Vec3Tuple | null;
  impactPulseKey: number;
  slowMoFactor: number;
  finisherActive?: boolean;
  finisherMoveName?: string | null;
  finisherAttackerIdx?: number;
  flashBurst?: number;
  pinCountBeat?: number;
  isNearFallKickout?: boolean;
}

export type LowerThirdMode = 'entrance' | 'clash' | 'finish' | 'turn' | 'cashin' | null;

export interface ForcedFinisherTrigger {
  moveId: string;
  attackerId: string;
  elapsedSec: number;
  triggerKey: number;
}

export interface ChoreographyInput {
  segment: BookedSegment;
  participants: Wrestler[];
  activeBeat: CommentaryBeat | null;
  currentMinute: number;
  plannedTotal: number;
  liveHeat: number;
  isPlaying: boolean;
  audiblePaused: boolean;
  segFinished: boolean;
  isTitleMatch: boolean;
  sponsorDeal?: ArenaSponsorDeal;
  forcedFinisher?: ForcedFinisherTrigger | null;
}

export interface ChoreographyFrame {
  spotLabel: string;
  spotTag: CommentaryBeat['tag'] | 'entrance' | 'paused' | 'victory';
  actors: ActorTargetState[];
  referee: RefereeTargetState;
  autoCamera: ActiveCameraAngle;
  focusTarget: Vec3Tuple;
  impactShake: number;
  fovPulse: number;
  lowerThirdMode: LowerThirdMode;
  lowerThirdActorIndex: number;
  props: ArenaPropConfig;
  motion: ArenaMotionSignals;
}

export interface CameraRigTarget {
  position: Vec3Tuple;
  lookAt: Vec3Tuple;
  fov: number;
}

export const RING_MAT_Y = 1.08;
export const ARENA_FLOOR_Y = 0;

function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * clamp01(t);
}

function smoothstep(t: number): number {
  const x = clamp01(t);
  return x * x * (3 - 2 * x);
}

function faceYaw(from: Vec3Tuple, to: Vec3Tuple): number {
  return Math.atan2(to.x - from.x, to.z - from.z);
}

export function getBrandArenaPalette(promotionId: PromotionId): BrandArenaPalette {
  if (promotionId === 'wwe_raw') {
    return {
      promotionId,
      label: 'MONDAY NIGHT RAW',
      tagline: 'RED BRAND LIVE',
      primaryHex: '#D93B48',
      secondaryHex: '#F2F5FA',
      apronHex: '#180B0F',
      matHex: '#C5CBD7',
      ropeTopHex: '#D93B48',
      ropeMidHex: '#E8EDF5',
      ropeBotHex: '#D93B48',
      stageFloorHex: '#10131B',
    };
  }
  if (promotionId === 'wwe_sd') {
    return {
      promotionId,
      label: 'FRIDAY NIGHT SMACKDOWN',
      tagline: 'BLUE BRAND LIVE',
      primaryHex: '#3B82F6',
      secondaryHex: '#E8EDF5',
      apronHex: '#0A1324',
      matHex: '#C2CAD8',
      ropeTopHex: '#2563EB',
      ropeMidHex: '#E8EDF5',
      ropeBotHex: '#2563EB',
      stageFloorHex: '#0D131F',
    };
  }
  return {
    promotionId,
    label: 'AEW DYNAMITE',
    tagline: 'ALL ELITE LIVE',
    primaryHex: '#D4A43E',
    secondaryHex: '#F4F6FA',
    apronHex: '#12151D',
    matHex: '#1D222D',
    ropeTopHex: '#D4A43E',
    ropeMidHex: '#1A1F2B',
    ropeBotHex: '#D4A43E',
    stageFloorHex: '#0E1118',
  };
}

const SKIN_TONES = ['#E3B896', '#D8A884', '#C48D66', '#A87049', '#7D4D31', '#563320', '#DFAF8C'];
const GEAR_FACE = ['#2E7CF6', '#D4A43E', '#22A06B', '#0EA5E9', '#06B6D4', '#E14E5A', '#10B981', '#F59E0B'];
const GEAR_HEEL = ['#A61E34', '#181C24', '#6D28D9', '#B45309', '#334155', '#BE123C', '#4C1D95', '#991B1B'];
const HAIR_COLORS = ['#1C1917', '#3B281B', '#7C4D25', '#D6A84E', '#0F172A', '#7F1D1D', '#E2E8F0'];
const GEAR_PATTERNS: WrestlerGearPattern[] = ['chevron', 'stripes', 'stars', 'camo', 'lightning', 'flames'];

export function resolveWrestlerBuild(wrestler: Wrestler): WrestlerBuildSpec {
  const h = hashString(wrestler.id + wrestler.name);
  const isFemale = wrestler.gender === 'female';
  const archetypeId = classifyWrestlerArchetype(wrestler);
  const profile = WRESTLER_ARCHETYPES[archetypeId];
  const gearPool = wrestler.alignment === 'face' ? GEAR_FACE : GEAR_HEEL;

  // Blend real parsed height & weight with archetype proportions so giants tower & cruiserweights look nimble
  const heightInches = parseHeightInches(wrestler.height);
  const weightLbs = parseWeightLbs(wrestler.weight);
  const heightFactor = Math.max(0.84, Math.min(1.26, heightInches / 72));
  const weightFactor = Math.max(0.8, Math.min(1.32, weightLbs / 225));

  const hairOptions: WrestlerHairStyle[] = isFemale
    ? ['long', 'ponytail', 'short', 'headband']
    : archetypeId === 'high_flyer' || archetypeId === 'cruiserweight'
      ? ['mask', 'spiky', 'headband', 'short', 'long']
      : archetypeId === 'giant' || archetypeId === 'heavyweight_powerhouse'
        ? ['bald', 'short', 'mohawk', 'long']
        : ['short', 'long', 'mohawk', 'bald', 'headband', 'spiky'];

  const heightScale = Number(
    (
      (profile.baseHeightScale * 0.55 + heightFactor * 0.45) * (isFemale ? 0.96 : 1.0) +
      ((h % 5) - 2) * 0.008
    ).toFixed(3)
  );
  const shoulderScale = Number(
    ((profile.shoulderScale * 0.72 + weightFactor * 0.28) * (isFemale ? 0.85 : 1.0)).toFixed(3)
  );
  const torsoWidth = Number(
    ((profile.torsoWidth * 0.68 + weightFactor * 0.32) * (isFemale ? 0.86 : 1.0)).toFixed(3)
  );
  const waistBulk = Number(
    ((profile.waistBulk * 0.7 + weightFactor * 0.3) * (isFemale ? 0.82 : 1.0)).toFixed(3)
  );
  const muscularity = Number(
    (profile.muscularity * (isFemale ? 0.85 : 1.0)).toFixed(3)
  );
  const limbBulk = Number(
    ((profile.limbBulk * 0.72 + weightFactor * 0.28) * (isFemale ? 0.85 : 1.0)).toFixed(3)
  );

  const gearPrimaryHex = gearPool[h % gearPool.length];
  const gearAccentHex =
    wrestler.alignment === 'face'
      ? h % 3 === 0
        ? '#FACC15'
        : '#F4F6FA'
      : h % 2 === 0
        ? '#D4A43E'
        : '#EF4444';

  const hairStyle =
    wrestler.name.toLowerCase().includes('penta') || wrestler.name.toLowerCase().includes('rey')
      ? 'mask'
      : hairOptions[(h >> 2) % hairOptions.length];

  const attirePool: WrestlerAttireStyle[] = [
    profile.defaultAttire,
    'trunks',
    'tights',
    'singlet',
    'shorts',
    'mma_shorts',
  ];
  const trunksStyle: WrestlerAttireStyle = isFemale
    ? 'tights'
    : h % 3 === 0
      ? attirePool[(h >> 3) % attirePool.length]
      : profile.defaultAttire;

  return {
    archetype: archetypeId,
    heightScale,
    shoulderScale,
    torsoWidth,
    waistBulk,
    muscularity,
    limbBulk,
    gearPrimaryHex,
    gearAccentHex,
    skinToneHex: SKIN_TONES[(h >> 3) % SKIN_TONES.length],
    hairColorHex: HAIR_COLORS[(h >> 6) % HAIR_COLORS.length],
    hairStyle,
    trunksStyle,
    hasKneePads: profile.preferredAccessories.kneePads || h % 2 === 0,
    hasElbowPads: profile.preferredAccessories.elbowPads || h % 3 === 1,
    hasArmbands: profile.preferredAccessories.armbands || h % 4 === 2,
    hasKickPads: profile.preferredAccessories.kickPads || trunksStyle === 'mma_shorts',
    hasWristTape: profile.preferredAccessories.wristTape,
    hasTattoos:
      !isFemale &&
      (archetypeId === 'brawler' ||
        archetypeId === 'heavyweight_powerhouse' ||
        wrestler.style === 'Striker' ||
        h % 3 === 1),
    hasBeard: !isFemale && hairStyle !== 'mask' && (archetypeId === 'brawler' || archetypeId === 'giant' || h % 2 === 1),
    gearPattern: GEAR_PATTERNS[(h >> 4) % GEAR_PATTERNS.length],
    isFemale,
    seed: h,
  };
}

export function computeChoreographyPlan(input: ChoreographyInput): ChoreographyFrame {
  const {
    segment,
    participants,
    activeBeat,
    currentMinute,
    plannedTotal,
    liveHeat,
    audiblePaused,
    segFinished,
    isTitleMatch,
  } = input;

  const mt = segment.matchType;
  const isPromo = segment.type === 'promo';
  const promoType = segment.promoType ?? 'in_ring_confrontation';
  const hasCage = !isPromo && (mt === 'steel_cage' || mt === 'elimination_chamber');
  const hasLadder = !isPromo && (mt === 'ladder' || mt === 'tlc');
  const hasHardcoreProps =
    !isPromo && (mt === 'tlc' || mt === 'no_dq' || mt === 'last_man_standing');
  const isContractSigning = isPromo && promoType === 'contract_signing';
  const isCeremony = isPromo && promoType === 'championship_ceremony';
  const isPipebomb = isPromo && promoType === 'pipebomb';
  const isAmbush = isPromo && promoType === 'backstage_ambush';

  const progress = Math.max(0, Math.min(1, currentMinute / Math.max(1, plannedTotal)));
  const beatTag = activeBeat?.tag ?? (currentMinute <= 1 ? 'open' : 'exchange');
  const turnIds = new Set(segment.turnWrestlerIds ?? []);
  const winnerIds = new Set(segment.winnerIds);

  const count = Math.max(1, participants.length);
  const attackerIdx = segFinished
    ? Math.max(
        0,
        participants.findIndex((p) => winnerIds.has(p.id))
      )
    : (currentMinute + (beatTag === 'nearfall' ? 1 : 0)) % count;
  const defenderIdx = count > 1 ? (attackerIdx + 1) % count : 0;

  const baseProps: ArenaPropConfig = {
    showCage: hasCage,
    showLadders: hasLadder,
    showSuspendedBelt: hasLadder && isTitleMatch,
    showSuspendedBriefcase: hasLadder && !isTitleMatch,
    showPromoTable: isContractSigning,
    promoTableFlipped:
      isContractSigning && (segFinished || beatTag === 'finish' || progress >= 0.72),
    showPodium: isCeremony,
    showChairs: isContractSigning || hasHardcoreProps,
    showBreakTable: hasHardcoreProps,
    breakTableBroken:
      hasHardcoreProps && (segFinished || beatTag === 'finish' || progress >= 0.78),
    pyroActive: false,
    cornerPyroActive: false,
    pyroIntensity: 0,
    confettiActive: false,
  };

  const defaultRef: RefereeTargetState = {
    visible: !isPromo,
    position: { x: -1.85, y: RING_MAT_Y, z: -1.95 },
    yaw: 0.72,
    pose: 'ref_patrol',
    countBeat: 0,
  };

  const noMotion: ArenaMotionSignals = {
    matRecoil: 0,
    ropeDeflectSide: null,
    ropeDeflectAmp: 0,
    impactPoint: null,
    impactPulseKey: 0,
    slowMoFactor: 1,
    finisherActive: false,
    finisherMoveName: null,
    finisherAttackerIdx: 0,
    flashBurst: 0,
    pinCountBeat: 0,
    isNearFallKickout: false,
  };

  // 1. CASH-IN SPRINT AT MINUTE 1
  if (segment.isCashIn && currentMinute <= 1 && !segFinished) {
    const actors = participants.map((w, idx): ActorTargetState => {
      if (idx === 0) {
        return {
          wrestlerId: w.id,
          position: { x: 0, y: 0.54, z: -8.6 },
          yaw: 0,
          pose: 'cash_in_sprint',
          hasMic: false,
          hasBriefcase: true,
          hasChair: false,
          hasTitleBelt: false,
          wearsEntranceGear: false,
        };
      }
      return {
        wrestlerId: w.id,
        position: { x: 0, y: RING_MAT_Y, z: 0.3 },
        yaw: Math.PI,
        pose: 'mat_sell',
        hasMic: false,
        hasBriefcase: false,
        hasChair: false,
        hasTitleBelt: isTitleMatch,
        wearsEntranceGear: false,
      };
    });
    return {
      spotLabel: 'BRIEFCASE CASH-IN SPRINT!',
      spotTag: 'entrance',
      actors,
      referee: defaultRef,
      autoCamera: 'ramp',
      focusTarget: { x: 0, y: 1.5, z: -4.5 },
      impactShake: 0.3,
      fovPulse: 6,
      lowerThirdMode: 'cashin',
      lowerThirdActorIndex: 0,
      props: { ...baseProps, pyroActive: true, cornerPyroActive: true, pyroIntensity: 1.4 },
      motion: { ...noMotion, flashBurst: 0.35 },
    };
  }

  // 2. FINISH / VICTORY CELEBRATION
  if (segFinished || beatTag === 'finish') {
    const winIdx = Math.max(
      0,
      participants.findIndex((p) => winnerIds.has(p.id))
    );
    const isTurnSpot = turnIds.size > 0;
    const actors = participants.map((w, idx): ActorTargetState => {
      const isWinner = idx === winIdx;
      const turned = turnIds.has(w.id);
      if (isPromo) {
        if (isTurnSpot && turned) {
          return {
            wrestlerId: w.id,
            position: { x: -0.6, y: RING_MAT_Y, z: 0.2 },
            yaw: Math.PI * 0.45,
            pose: 'turn_betrayal',
            hasMic: false,
            hasBriefcase: false,
            hasChair: false,
            hasTitleBelt: false,
            wearsEntranceGear: true,
          };
        }
        return {
          wrestlerId: w.id,
          position: { x: isWinner ? 0 : 1.7, y: RING_MAT_Y, z: isWinner ? -0.3 : 1.1 },
          yaw: isWinner ? 0 : Math.PI * 0.85,
          pose: isWinner ? (isTitleMatch ? 'victory_belt' : 'taunt') : 'mat_sell',
          hasMic: isWinner && !isContractSigning && !isTurnSpot,
          hasBriefcase: false,
          hasChair: false,
          hasTitleBelt: isWinner && isTitleMatch,
          wearsEntranceGear: true,
        };
      }

      if (isWinner) {
        return {
          wrestlerId: w.id,
          position: { x: 0, y: RING_MAT_Y, z: -0.35 },
          yaw: 0,
          pose: isTitleMatch || hasLadder ? 'victory_belt' : 'taunt',
          hasMic: false,
          hasBriefcase: Boolean(segment.isCashIn) || (hasLadder && !isTitleMatch),
          hasChair: false,
          hasTitleBelt: isTitleMatch,
          wearsEntranceGear: false,
        };
      }
      const spreadAngle = ((idx + 1) * 1.4) % (Math.PI * 2);
      return {
        wrestlerId: w.id,
        position: {
          x: Math.cos(spreadAngle) * 1.85,
          y: RING_MAT_Y,
          z: 0.65 + Math.sin(spreadAngle) * 0.9,
        },
        yaw: spreadAngle + Math.PI,
        pose: 'mat_sell',
        hasMic: false,
        hasBriefcase: false,
        hasChair: false,
        hasTitleBelt: false,
        wearsEntranceGear: false,
      };
    });

    return {
      spotLabel: isTurnSpot
        ? 'SHOCKING HEEL/FACE TURN!'
        : isTitleMatch
          ? 'CHAMPION CROWNED!'
          : isPromo
            ? isContractSigning
              ? 'TABLE FLIPPED!'
              : 'MIC DROP STATEMENT'
            : 'THREE COUNT — VICTORY!',
      spotTag: 'victory',
      actors,
      referee: {
        visible: !isPromo,
        position: { x: -1.1, y: RING_MAT_Y, z: -0.5 },
        yaw: 0.4,
        pose: 'ref_signal_win',
        countBeat: 3,
      },
      autoCamera: isTurnSpot ? 'corner' : 'ringside',
      focusTarget: { x: 0, y: RING_MAT_Y + 1.15, z: 0 },
      impactShake: segFinished ? 0.12 : 0.48,
      fovPulse: isTitleMatch ? 4 : 0,
      lowerThirdMode: isTurnSpot ? 'turn' : 'finish',
      lowerThirdActorIndex: winIdx,
      props: {
        ...baseProps,
        pyroActive: true,
        cornerPyroActive: isTitleMatch || !isPromo,
        pyroIntensity: isTitleMatch ? 1.5 : segFinished ? 1.05 : 1.25,
        confettiActive: isTitleMatch || Boolean(segment.isCashIn),
      },
      motion: {
        ...noMotion,
        matRecoil: segFinished ? 0 : 0.45,
        finisherActive: !isPromo && !segFinished && participants[winIdx] != null,
        finisherMoveName: !isPromo ? (participants[winIdx]?.finisher ?? null) : null,
        finisherAttackerIdx: winIdx,
        flashBurst: segFinished ? 0.25 : 0.72,
      },
    };
  }

  // 3. OPENING ENTRANCE SEQUENCE (Minute 1 on non-ambush segments)
  if (currentMinute <= 1 && !isAmbush && !isPipebomb) {
    const actors = participants.map((w, idx): ActorTargetState => {
      if (idx === 0) {
        return {
          wrestlerId: w.id,
          position: { x: 0, y: 0.48, z: -7.9 },
          yaw: 0,
          pose: 'walk_ramp',
          hasMic: isPromo && !isContractSigning,
          hasBriefcase: false,
          hasChair: false,
          hasTitleBelt: isTitleMatch && winnerIds.has(w.id),
          wearsEntranceGear: true,
        };
      }
      const sideX = idx % 2 === 1 ? 1.45 : -1.45;
      const ringZ = idx > 1 ? 1.35 : 0.45;
      return {
        wrestlerId: w.id,
        position: { x: sideX, y: RING_MAT_Y, z: ringZ },
        yaw: Math.PI,
        pose: 'taunt',
        hasMic: isPromo && !isContractSigning,
        hasBriefcase: false,
        hasChair: false,
        hasTitleBelt: isTitleMatch && winnerIds.has(w.id),
        wearsEntranceGear: true,
      };
    });

    return {
      spotLabel: 'SUPERSTAR ENTRANCE',
      spotTag: 'entrance',
      actors,
      referee: {
        ...defaultRef,
        position: { x: 2.1, y: RING_MAT_Y, z: -2.1 },
        yaw: -0.6,
      },
      autoCamera: 'ramp',
      focusTarget: { x: 0, y: 1.65, z: -6.2 },
      impactShake: 0.15,
      fovPulse: 3,
      lowerThirdMode: 'entrance',
      lowerThirdActorIndex: 0,
      props: {
        ...baseProps,
        pyroActive: true,
        cornerPyroActive: isTitleMatch || liveHeat >= 68,
        pyroIntensity: isTitleMatch ? 1.35 : 0.95,
      },
      motion: noMotion,
    };
  }

  // 4. AUDIBLE PAUSE STANDOFF / EARPIECE HOLD
  if (audiblePaused) {
    const actors = participants.map((w, idx): ActorTargetState => {
      const side = idx === 0 ? -1.45 : idx === 1 ? 1.45 : (idx - 1.5) * 1.1;
      const zOff = idx > 1 ? 1.4 : 0;
      return {
        wrestlerId: w.id,
        position: { x: side, y: RING_MAT_Y, z: zOff },
        yaw: side < 0 ? Math.PI * 0.5 : -Math.PI * 0.5,
        pose: isPromo ? 'mic_talk' : 'lockup',
        hasMic: isPromo,
        hasBriefcase: false,
        hasChair: false,
        hasTitleBelt: false,
        wearsEntranceGear: isPromo,
      };
    });

    return {
      spotLabel: 'AUDIBLE CHECK',
      spotTag: 'paused',
      actors,
      referee: defaultRef,
      autoCamera: 'hard_cam',
      focusTarget: { x: 0, y: RING_MAT_Y + 1.1, z: 0 },
      impactShake: 0,
      fovPulse: 0,
      lowerThirdMode: 'clash',
      lowerThirdActorIndex: 0,
      props: baseProps,
      motion: noMotion,
    };
  }

  // 5. PROMO SEGMENT CHOREOGRAPHY
  if (isPromo) {
    const actors = participants.map((w, idx): ActorTargetState => {
      if (isPipebomb && idx === 0) {
        return {
          wrestlerId: w.id,
          position: { x: 0, y: 1.15, z: -9.0 },
          yaw: 0,
          pose: 'mic_talk',
          hasMic: true,
          hasBriefcase: false,
          hasChair: false,
          hasTitleBelt: false,
          wearsEntranceGear: true,
        };
      }
      if (isAmbush) {
        const isAttacker = idx === attackerIdx;
        return {
          wrestlerId: w.id,
          position: { x: isAttacker ? -0.55 : 0.65, y: ARENA_FLOOR_Y, z: -5.4 },
          yaw: isAttacker ? Math.PI * 0.5 : -Math.PI * 0.5,
          pose: isAttacker ? 'chair_swing' : 'mat_sell',
          hasMic: false,
          hasBriefcase: false,
          hasChair: isAttacker,
          hasTitleBelt: false,
          wearsEntranceGear: true,
        };
      }
      const spacing = count <= 2 ? 1.55 : 1.25;
      const offsetX = (idx - (count - 1) / 2) * spacing;
      const isSpeaker = idx === attackerIdx;
      return {
        wrestlerId: w.id,
        position: {
          x: offsetX,
          y: RING_MAT_Y,
          z: isContractSigning ? -0.85 : isCeremony && isSpeaker ? -0.35 : 0.15,
        },
        yaw: offsetX < 0 ? Math.PI * 0.35 : offsetX > 0 ? -Math.PI * 0.35 : 0,
        pose:
          isContractSigning && progress > 0.55 && isSpeaker
            ? 'table_flip'
            : isSpeaker
              ? 'mic_talk'
              : 'taunt',
        hasMic: isSpeaker,
        hasBriefcase: false,
        hasChair: false,
        hasTitleBelt: isCeremony && idx === 0,
        wearsEntranceGear: true,
      };
    });

    return {
      spotLabel: isPipebomb
        ? 'RAMP PIPEBOMB MONOLOGUE'
        : isAmbush
          ? 'RAMP AMBUSH ATTACK!'
          : isContractSigning
            ? 'HEATED CONTRACT SIGNING'
            : isCeremony
              ? 'CHAMPIONSHIP CEREMONY'
              : 'IN-RING WAR OF WORDS',
      spotTag: 'promo',
      actors,
      referee: { ...defaultRef, visible: false },
      autoCamera: isPipebomb || isAmbush ? 'ramp' : currentMinute % 2 === 0 ? 'ringside' : 'hard_cam',
      focusTarget:
        isPipebomb || isAmbush
          ? { x: 0, y: 1.5, z: -7.0 }
          : { x: 0, y: RING_MAT_Y + 1.2, z: 0 },
      impactShake: isAmbush ? 0.35 : 0,
      fovPulse: 0,
      lowerThirdMode: 'clash',
      lowerThirdActorIndex: attackerIdx,
      props: baseProps,
      motion: noMotion,
    };
  }

  // 6. ACTIVE WRESTLING MATCH CHOREOGRAPHY BY BEAT & STIPULATION
  let attackerPose: WrestlerPoseId = 'lockup';
  let defenderPose: WrestlerPoseId = 'lockup';
  let attackerPos: Vec3Tuple = { x: -0.75, y: RING_MAT_Y, z: 0 };
  let defenderPos: Vec3Tuple = { x: 0.75, y: RING_MAT_Y, z: 0 };
  let autoCamera: ActiveCameraAngle = 'hard_cam';
  let spotLabel = 'COLLAR-AND-ELBOW LOCKUP';
  let impactShake = 0;
  let fovPulse = 0;
  let attackerChair = false;

  if (hasLadder && (beatTag === 'nearfall' || beatTag === 'call' || progress >= 0.6)) {
    attackerPose = 'ladder_climb';
    defenderPose = count > 1 && currentMinute % 2 === 0 ? 'ladder_climb' : 'mat_sell';
    attackerPos = { x: -0.72, y: RING_MAT_Y + 0.95, z: 0 };
    defenderPos =
      defenderPose === 'ladder_climb'
        ? { x: 0.72, y: RING_MAT_Y + 0.85, z: 0 }
        : { x: 1.8, y: RING_MAT_Y, z: 0.8 };
    autoCamera = 'corner';
    spotLabel = 'RACING UP THE LADDERS!';
    fovPulse = 4;
  } else if (hasCage && (beatTag === 'nearfall' || currentMinute % 3 === 0)) {
    attackerPose = 'cage_climb';
    defenderPose = 'strike_windup';
    attackerPos = { x: 0, y: RING_MAT_Y + 1.3, z: -2.6 };
    defenderPos = { x: 0.35, y: RING_MAT_Y, z: -1.65 };
    autoCamera = 'ringside';
    spotLabel = 'SCALING THE STEEL CAGE!';
    fovPulse = 3;
  } else if (beatTag === 'nearfall') {
    attackerPose = 'pin_cover';
    defenderPose = 'mat_sell';
    attackerPos = { x: -0.35, y: RING_MAT_Y, z: 0.1 };
    defenderPos = { x: 0.25, y: RING_MAT_Y, z: 0.1 };
    autoCamera = 'ringside';
    spotLabel = 'TWO-AND-A-HALF! NEAR FALL!';
    impactShake = 0.25;
  } else if (beatTag === 'call' || mt === 'submission_match' || mt === 'i_quit') {
    if (mt === 'submission_match' || mt === 'i_quit') {
      attackerPose = 'submission_hold';
      defenderPose = 'mat_sell';
      attackerPos = { x: -0.45, y: RING_MAT_Y, z: 0 };
      defenderPos = { x: 0.35, y: RING_MAT_Y, z: 0 };
      autoCamera = 'corner';
      spotLabel = 'LOCKED IN SUBMISSION HOLD!';
    } else if (hasHardcoreProps) {
      attackerPose = 'chair_swing';
      defenderPose = 'mat_sell';
      attackerChair = true;
      attackerPos = { x: -0.8, y: RING_MAT_Y, z: -0.2 };
      defenderPos = { x: 0.55, y: RING_MAT_Y, z: 0.1 };
      autoCamera = 'ringside';
      spotLabel = 'STEEL CHAIR COLLISION!';
      impactShake = 0.42;
      fovPulse = 5;
    } else {
      attackerPose = 'springboard';
      defenderPose = 'mat_sell';
      attackerPos = { x: -1.5, y: RING_MAT_Y + 0.85, z: -0.2 };
      defenderPos = { x: 0.55, y: RING_MAT_Y, z: 0.1 };
      autoCamera = 'overhead';
      spotLabel = 'HIGH-RISK AERIAL DIVE!';
      impactShake = 0.35;
      fovPulse = 6;
    }
  } else {
    const cycle = currentMinute % 4;
    if (cycle === 0) {
      attackerPose = 'suplex_lift';
      defenderPose = 'mat_sell';
      attackerPos = { x: -0.5, y: RING_MAT_Y, z: 0 };
      defenderPos = { x: 0.45, y: RING_MAT_Y + 0.35, z: 0 };
      autoCamera = 'hard_cam';
      spotLabel = 'HEAVY SUPLEX SLAM!';
      impactShake = 0.24;
    } else if (cycle === 1) {
      attackerPose = 'strike_hit';
      defenderPose = 'strike_windup';
      attackerPos = { x: -0.75, y: RING_MAT_Y, z: 0.1 };
      defenderPos = { x: 0.75, y: RING_MAT_Y, z: -0.1 };
      autoCamera = 'ringside';
      spotLabel = 'TRADING HEAVY STRIKES!';
      impactShake = 0.15;
    } else if (cycle === 2) {
      const style = participants[attackerIdx]?.style;
      attackerPose = style === 'High Flyer' ? 'springboard' : 'suplex_slam';
      defenderPose = 'mat_sell';
      attackerPos = { x: -0.6, y: RING_MAT_Y + (style === 'High Flyer' ? 0.65 : 0), z: -0.2 };
      defenderPos = { x: 0.5, y: RING_MAT_Y, z: 0.15 };
      autoCamera = 'corner';
      spotLabel = style === 'High Flyer' ? 'SPRINGBOARD OFF THE ROPES!' : 'PLANTED ON THE CANVAS!';
      impactShake = 0.3;
    } else {
      attackerPose = 'lockup';
      defenderPose = 'lockup';
      attackerPos = { x: -0.7, y: RING_MAT_Y, z: 0 };
      defenderPos = { x: 0.7, y: RING_MAT_Y, z: 0 };
      autoCamera = 'hard_cam';
      spotLabel = 'CHAIN WRESTLING EXCHANGE';
    }
  }

  const actors = participants.map((w, idx): ActorTargetState => {
    if (idx === attackerIdx) {
      return {
        wrestlerId: w.id,
        position: attackerPos,
        yaw: attackerPos.x <= defenderPos.x ? Math.PI * 0.5 : -Math.PI * 0.5,
        pose: attackerPose,
        hasMic: false,
        hasBriefcase: false,
        hasChair: attackerChair,
        hasTitleBelt: false,
        wearsEntranceGear: false,
      };
    }
    if (idx === defenderIdx) {
      return {
        wrestlerId: w.id,
        position: defenderPos,
        yaw: defenderPos.x >= attackerPos.x ? -Math.PI * 0.5 : Math.PI * 0.5,
        pose: defenderPose,
        hasMic: false,
        hasBriefcase: false,
        hasChair: false,
        hasTitleBelt: false,
        wearsEntranceGear: false,
      };
    }
    const isPartner = segment.matchType === 'tag' || segment.matchType === 'six_man_tag';
    const apronSide = idx % 2 === 0 ? -3.15 : 3.15;
    const apronZ = idx < 4 ? 1.8 : -1.8;
    return {
      wrestlerId: w.id,
      position: isPartner
        ? { x: apronSide, y: RING_MAT_Y, z: apronZ }
        : { x: idx % 2 === 0 ? -2.0 : 2.0, y: RING_MAT_Y, z: idx > 2 ? -1.8 : 1.8 },
      yaw: apronSide < 0 ? Math.PI * 0.5 : -Math.PI * 0.5,
      pose: isPartner ? 'taunt' : 'ready_stance',
      hasMic: false,
      hasBriefcase: false,
      hasChair: false,
      hasTitleBelt: false,
      wearsEntranceGear: false,
    };
  });

  return {
    spotLabel,
    spotTag: beatTag,
    actors,
    referee: defaultRef,
    autoCamera,
    focusTarget: {
      x: (attackerPos.x + defenderPos.x) * 0.5,
      y: RING_MAT_Y + 1.0,
      z: (attackerPos.z + defenderPos.z) * 0.5,
    },
    impactShake,
    fovPulse,
    lowerThirdMode: currentMinute === 2 ? 'clash' : null,
    lowerThirdActorIndex: attackerIdx,
    props: baseProps,
    motion: noMotion,
  };
}

/**
 * Evaluates continuous sub-minute choreographed wrestling sequences (multi-beat windup,
 * rope runs, aerial arcs, powerbomb/spear/superkick impacts, referee 1-2-kickout counts,
 * entrance walks down the ramp, and dynamic promo pacing) from the current minute plan.
 */
export function evaluateChoreographyMotion(
  base: ChoreographyFrame,
  input: ChoreographyInput,
  timeSec: number
): ChoreographyFrame {
  if (input.audiblePaused || base.actors.length === 0) {
    return base;
  }

  const cloneActors = (): ActorTargetState[] =>
    base.actors.map((a) => ({
      ...a,
      position: { ...a.position },
    }));

  const actors = cloneActors();
  let referee: RefereeTargetState = { ...base.referee, position: { ...base.referee.position } };
  const motion: ArenaMotionSignals = { ...base.motion };
  let spotLabel = base.spotLabel;
  let focusTarget = { ...base.focusTarget };
  let autoCamera = base.autoCamera;
  let fovPulse = base.fovPulse;

  const isPromo = input.segment.type === 'promo';
  const count = Math.max(1, input.participants.length);
  const attackerIdx = input.segFinished
    ? Math.max(0, input.participants.findIndex((p) => input.segment.winnerIds.includes(p.id)))
    : (input.currentMinute + (base.spotTag === 'nearfall' ? 1 : 0)) % count;
  const defenderIdx = count > 1 ? (attackerIdx + 1) % count : 0;
  const attackerStyle = input.participants[attackerIdx]?.style ?? 'Brawler';

  // A) Entrance Walk Sequence: smooth walk down ramp -> ringside taunt
  if (base.spotTag === 'entrance' && !input.segFinished) {
    const entrant = actors[0];
    if (entrant) {
      const cycle = ((timeSec * 0.22) % 1);
      if (entrant.pose === 'cash_in_sprint') {
        const z = lerp(-15.8, -3.5, smoothstep(cycle));
        const y = z < -4.2 ? 0.52 + ((-z - 4.2) / 11.6) * 0.52 : ARENA_FLOOR_Y + 0.1;
        entrant.position = { x: Math.sin(timeSec * 8) * 0.08, y, z };
        entrant.yaw = 0;
        focusTarget = { x: 0, y: y + 1.25, z: z + 0.6 };
      } else {
        // Walk from stage (-15.4) toward ring steps (-4.3), pause briefly to taunt at -6.0
        const walkPhase = Math.min(1, cycle * 1.15);
        const z = lerp(-15.4, -4.4, walkPhase);
        const y = 0.22 + ((-z - 4.4) / 11.0) * 0.72;
        const isTauntingMidRamp = cycle > 0.42 && cycle < 0.62;
        entrant.position = { x: 0, y, z };
        entrant.yaw = isTauntingMidRamp ? Math.sin(timeSec * 2) * 0.4 : 0;
        entrant.pose = isTauntingMidRamp ? 'taunt' : 'walk_ramp';
        focusTarget = { x: 0, y: y + 1.35, z };
      }
    }
    return {
      ...base,
      actors,
      referee,
      focusTarget,
      motion,
    };
  }

  // B) Victory Celebration: winner climbs / raises arm while referee holds victory stance
  if (base.spotTag === 'victory') {
    const winIdx = Math.max(0, input.participants.findIndex((p) => input.segment.winnerIds.includes(p.id)));
    const winner = actors[winIdx];
    if (winner && !isPromo && input.segment.type === 'match') {
      const sway = Math.sin(timeSec * 2.2) * 0.18;
      winner.yaw = sway;
      if (!input.segFinished && (timeSec % 4.5) < 1.3) {
        // Final pin count moment leading right into celebration
        const phase = (timeSec % 4.5) / 1.3;
        if (phase < 0.78) {
          winner.pose = 'pin_cover';
          winner.position = { x: -0.25, y: RING_MAT_Y, z: 0.1 };
          const cBeat = Math.min(3, Math.floor(phase * 3.85) + 1);
          referee = {
            visible: true,
            position: { x: 0.92, y: RING_MAT_Y, z: -1.05 },
            yaw: -0.68,
            pose: 'ref_count',
            countBeat: cBeat,
          };
          motion.pinCountBeat = cBeat;
          spotLabel = cBeat >= 3 ? '1... 2... 3!! RING THE BELL!' : `COUNTING... ${cBeat}!`;
        }
      }
    }
    return {
      ...base,
      spotLabel,
      actors,
      referee,
      focusTarget,
      motion,
    };
  }

  // C) Promo Motion: Speaker paces & gestures; opponent reacts
  if (isPromo) {
    for (let i = 0; i < actors.length; i++) {
      const a = actors[i];
      if (a.pose === 'mic_talk') {
        a.position.z += Math.sin(timeSec * 1.4 + i) * 0.22;
        a.yaw += Math.sin(timeSec * 1.1) * 0.24;
      } else if (a.pose === 'table_flip') {
        const flipCycle = (timeSec % 3.2) / 3.2;
        a.position.z = flipCycle < 0.4 ? -0.55 : -0.8;
      } else if (a.pose === 'chair_swing') {
        const swing = (timeSec * 0.75) % 1;
        a.pose = swing < 0.35 ? 'strike_windup' : swing < 0.65 ? 'chair_swing' : 'taunt';
      }
    }
    return { ...base, actors, referee, focusTarget, motion };
  }

  // D0) Forced Player-Triggered Signature Finisher (frame-locked full playback regardless of minute beat)
  if (input.forcedFinisher && !input.segFinished && !isPromo && count >= 2) {
    const move = getWrestlingMoveSpec(input.forcedFinisher.moveId);
    if (move && input.forcedFinisher.elapsedSec >= 0 && input.forcedFinisher.elapsedSec <= move.durationSec + 1.0) {
      const fAttIdx = Math.max(
        0,
        input.participants.findIndex((p) => p.id === input.forcedFinisher!.attackerId)
      );
      const fDefIdx = (fAttIdx + 1) % count;
      const fAtt = actors[fAttIdx];
      const fDef = actors[fDefIdx];
      if (fAtt && fDef) {
        const clampedElapsed = Math.min(move.durationSec, input.forcedFinisher.elapsedSec);
        const paired = evaluateSyncedPairedMove(
          move,
          clampedElapsed,
          900 + input.forcedFinisher.triggerKey
        );
        fAtt.position = { ...paired.attackerPos };
        fDef.position = { ...paired.defenderPos };
        fAtt.yaw = paired.attackerYaw;
        fDef.yaw = paired.defenderYaw;
        fAtt.pose = paired.attackerPose;
        fDef.pose = paired.defenderPose;
        fAtt.pairedMoveClipId = paired.attackerPairedClipId;
        fDef.pairedMoveClipId = paired.defenderPairedClipId;
        fAtt.pairedMoveTimeSec = paired.pairedMoveTimeSec;
        fDef.pairedMoveTimeSec = paired.pairedMoveTimeSec;
        fAtt.pairedMoveAirborne = paired.attackerAirborne;
        fDef.pairedMoveAirborne = paired.defenderAirborne;
        fAtt.preservePairedTransform = paired.preservePairedTransform;
        fDef.preservePairedTransform = paired.preservePairedTransform;
        Object.assign(motion, paired.motionPatch);
        if (paired.motionPatch.finisherActive) {
          motion.finisherAttackerIdx = fAttIdx;
        }
        referee = {
          visible: true,
          position: { x: -1.85, y: RING_MAT_Y, z: -1.95 },
          yaw: 0.72,
          pose: 'ref_patrol',
          countBeat: 0,
        };
        return {
          ...base,
          spotLabel: paired.spotLabel,
          actors,
          referee,
          autoCamera: paired.autoCamera,
          focusTarget: { x: 0.15, y: RING_MAT_Y + 1.15, z: 0 },
          fovPulse: paired.fovPulse,
          motion,
        };
      }
    }
  }

  // D) Active Wrestling Match Sub-Minute Choreography Sequences (4.2s cinematic exchange loops)
  const att = actors[attackerIdx];
  const def = count > 1 ? actors[defenderIdx] : undefined;
  if (!att || !def) {
    return { ...base, actors, referee, motion };
  }

  // 1. Ladder or Cage special sequences keep elevated climbing & punches
  if (base.props.showLadders && att.pose === 'ladder_climb') {
    const climbOsc = Math.sin(timeSec * 2.4) * 0.38;
    att.position = { x: -0.72, y: RING_MAT_Y + 0.9 + Math.max(0, climbOsc), z: 0 };
    att.yaw = Math.PI * 0.5;
    if (def.pose === 'ladder_climb') {
      def.position = { x: 0.72, y: RING_MAT_Y + 0.85 - Math.max(0, climbOsc * 0.5), z: 0 };
      def.yaw = -Math.PI * 0.5;
    }
    referee = {
      visible: true,
      position: { x: 0, y: RING_MAT_Y, z: 2.1 },
      yaw: Math.PI,
      pose: 'ref_patrol',
      countBeat: 0,
    };
    return { ...base, actors, referee, motion };
  }

  if (base.props.showCage && att.pose === 'cage_climb') {
    const climbOsc = (Math.sin(timeSec * 1.9) + 1) * 0.45;
    att.position = { x: 0, y: RING_MAT_Y + 1.05 + climbOsc, z: -2.6 };
    att.yaw = Math.PI;
    def.position = { x: 0.2, y: RING_MAT_Y, z: -1.8 };
    def.yaw = Math.PI;
    def.pose = climbOsc > 0.5 ? 'strike_hit' : 'strike_windup';
    referee = {
      visible: true,
      position: { x: -1.8, y: RING_MAT_Y, z: 1.9 },
      yaw: 2.4,
      pose: 'ref_patrol',
      countBeat: 0,
    };
    return { ...base, actors, referee, motion };
  }

  // 2. Nearfall Sequence: Pin cover -> Ref slides to clear side flank & counts 1... 2... 2.9 KICKOUT!
  if (base.spotTag === 'nearfall') {
    const loop = (timeSec % 4.0) / 4.0;
    const slamBeat = Math.floor(timeSec / 4.0);
    if (loop < 0.7) {
      // Pinning sequence with 1-2 referee count positioned cleanly off the camera-to-wrestlers line
      att.position = { x: -0.32, y: RING_MAT_Y, z: 0.12 };
      att.yaw = Math.PI * 0.5;
      att.pose = 'pin_cover';
      def.position = { x: 0.28, y: RING_MAT_Y, z: 0.12 };
      def.yaw = -Math.PI * 0.5;
      def.pose = 'mat_sell';
      const cBeat = loop < 0.34 ? 1 : 2;
      referee = {
        visible: true,
        position: { x: 1.05, y: RING_MAT_Y, z: -1.08 },
        yaw: -0.78,
        pose: 'ref_count',
        countBeat: cBeat,
      };
      motion.pinCountBeat = cBeat;
      motion.isNearFallKickout = false;
      spotLabel = cBeat === 1 ? 'ONE!!' : 'TWO!! ALMOST THREE!!';
      autoCamera = 'ringside';
    } else if (loop < 0.86) {
      // Dramatic Kickout at 2.9!
      att.position = { x: -0.95, y: RING_MAT_Y, z: 0.12 };
      att.yaw = Math.PI * 0.5;
      att.pose = 'stagger_hit';
      def.position = { x: 0.45, y: RING_MAT_Y, z: 0.12 };
      def.yaw = -Math.PI * 0.5;
      def.pose = 'kickout';
      referee = {
        visible: true,
        position: { x: 1.35, y: RING_MAT_Y, z: -1.55 },
        yaw: -0.72,
        pose: 'ref_patrol',
        countBeat: 0,
      };
      spotLabel = 'KICKOUT AT 2.9!!';
      motion.matRecoil = 0.28;
      motion.pinCountBeat = 0;
      motion.isNearFallKickout = true;
      motion.impactPoint = { x: 0.35, y: RING_MAT_Y, z: 0.12 };
      motion.impactPulseKey = slamBeat * 10 + 1;
      fovPulse = 4;
    } else {
      // Both breathing / getting back up
      att.position = { x: -1.25, y: RING_MAT_Y, z: 0.25 };
      att.yaw = Math.PI * 0.5;
      att.pose = 'ready_stance';
      def.position = { x: 1.05, y: RING_MAT_Y, z: 0.05 };
      def.yaw = -Math.PI * 0.5;
      def.pose = 'ready_stance';
      referee = {
        visible: true,
        position: { x: -1.85, y: RING_MAT_Y, z: -1.95 },
        yaw: 0.75,
        pose: 'ref_patrol',
        countBeat: 0,
      };
      spotLabel = 'BACK TO THEIR FEET!';
    }
    focusTarget = {
      x: (att.position.x + def.position.x) * 0.5,
      y: RING_MAT_Y + 0.75,
      z: 0.1,
    };
    return { ...base, spotLabel, actors, referee, autoCamera, focusTarget, fovPulse, motion };
  }

  // 3. Submission Sequence: Locked in with struggling torque & rope reach
  if (base.spotTag === 'call' && (input.segment.matchType === 'submission_match' || input.segment.matchType === 'i_quit')) {
    const torque = Math.sin(timeSec * 6.5) * 0.12;
    att.position = { x: -0.45 + torque * 0.4, y: RING_MAT_Y, z: 0 };
    att.yaw = Math.PI * 0.5;
    att.pose = 'submission_hold';
    def.position = { x: 0.35 + torque * 0.4, y: RING_MAT_Y, z: 0 };
    def.yaw = -Math.PI * 0.5;
    def.pose = 'mat_sell';
    referee = {
      visible: true,
      position: { x: 0.9, y: RING_MAT_Y, z: -0.9 },
      yaw: -0.7,
      pose: 'ref_count',
      countBeat: 1,
    };
    focusTarget = { x: 0, y: RING_MAT_Y + 0.65, z: 0 };
    return { ...base, actors, referee, focusTarget, motion };
  }

  // 4. Hardcore Chair Shot Cycle
  if (att.hasChair) {
    const cycleSec = 3.6;
    const t = (timeSec % cycleSec) / cycleSec;
    const beatId = Math.floor(timeSec / cycleSec);
    if (t < 0.32) {
      att.position = { x: lerp(-1.5, -0.75, smoothstep(t / 0.32)), y: RING_MAT_Y, z: 0 };
      att.pose = 'strike_windup';
      def.position = { x: 0.6, y: RING_MAT_Y, z: 0 };
      def.pose = 'stagger_hit';
    } else if (t < 0.55) {
      att.position = { x: -0.45, y: RING_MAT_Y, z: 0 };
      att.pose = 'chair_swing';
      const arc = Math.sin(((t - 0.32) / 0.23) * Math.PI);
      def.position = { x: lerp(0.6, 1.35, (t - 0.32) / 0.23), y: RING_MAT_Y + arc * 0.45, z: 0.1 };
      def.pose = t > 0.45 ? 'mat_sell' : 'stagger_hit';
      if (t > 0.44) {
        motion.matRecoil = 0.65;
        motion.impactPoint = { x: def.position.x, y: RING_MAT_Y, z: 0.1 };
        motion.impactPulseKey = beatId * 10 + 2;
        motion.slowMoFactor = 0.5;
      }
    } else {
      att.position = { x: -0.8, y: RING_MAT_Y, z: -0.25 };
      att.pose = 'taunt';
      def.position = { x: 1.35, y: RING_MAT_Y, z: 0.1 };
      def.pose = 'mat_sell';
    }
    att.yaw = faceYaw(att.position, def.position);
    def.yaw = faceYaw(def.position, att.position);
    referee = {
      visible: true,
      position: { x: 0.2, y: RING_MAT_Y, z: -1.85 },
      yaw: 0,
      pose: 'ref_patrol',
      countBeat: 0,
    };
    return { ...base, actors, referee, motion };
  }

  // 5. Dynamic Style-Tailored Signature & Paired Sequences (10 rich synchronized wrestling exchanges!)
  const cycleSec = 4.4;
  const loop = (timeSec % cycleSec) / cycleSec;
  const beatId = Math.floor(timeSec / cycleSec);
  const beatText = (input.activeBeat?.text ?? '').toLowerCase();
  const styleOffset =
    attackerStyle === 'Technician'
      ? 3
      : attackerStyle === 'Powerhouse' || attackerStyle === 'Brawler'
        ? 7
        : attackerStyle === 'High Flyer'
          ? 1
          : 0;
  let seqVariant = (((input.currentMinute - 3 + beatId + styleOffset) % 10) + 10) % 10;
  if (beatId === 0) {
    if (beatText.includes('whip') || beatText.includes('ropes')) {
      seqVariant = 0;
    } else if (beatText.includes('suplex')) {
      seqVariant = 2;
    } else if (beatText.includes('collar')) {
      seqVariant = 3;
    } else if (beatText.includes('ddt')) {
      seqVariant = 4;
    } else if (beatText.includes('submission') || beatText.includes('tap')) {
      seqVariant = 6;
    } else if (beatText.includes('body slam') || beatText.includes('powerbomb') || beatText.includes('slam')) {
      seqVariant = 7;
    } else if (beatText.includes('finisher') || beatText.includes('signature')) {
      seqVariant = 9;
    }
  }
  const defenderStyle = input.participants[defenderIdx]?.style ?? 'Technician';

  const PAIRED_KINDS: Record<number, PairedInteractionKind> = {
    2: 'general_paired_move',
    3: 'collar_tie_reversal',
    4: 'ddt_pin_drama',
    5: 'strike_block_counter',
    6: 'submission_rope_escape',
    7: 'bodyslam_grounded_assault',
    8: 'irish_whip_shoulder_tackle',
    9: 'finisher_nearfall_drama',
  };

  if (PAIRED_KINDS[seqVariant]) {
    const attackerWrestler = input.participants[attackerIdx];
    const attackerFinisherMoveId = resolveWrestlerFinisherMove(attackerWrestler?.id)?.id ?? null;
    const isLateMatchSlot = input.currentMinute >= Math.max(3, Math.round(input.plannedTotal * 0.6));
    let generalMoveId: string | null = null;
    if (PAIRED_KINDS[seqVariant] === 'general_paired_move') {
      if (beatText.includes('suplex')) {
        generalMoveId = 'german_suplex';
      } else if (beatText.includes('powerbomb')) {
        generalMoveId = 'powerbomb';
      } else if (beatText.includes('chokeslam')) {
        generalMoveId = 'chokeslam';
      } else if (beatText.includes('spinebuster')) {
        generalMoveId = 'spinebuster';
      } else if (beatText.includes('spear')) {
        generalMoveId = 'spear';
      } else if (beatText.includes('superkick')) {
        generalMoveId = 'superkick';
      } else if (beatText.includes('clothesline') || beatText.includes('lariat')) {
        generalMoveId = 'running_clothesline';
      } else if (beatText.includes('ddt')) {
        generalMoveId = 'ddt';
      } else if (beatText.includes('tombstone') || beatText.includes('piledriver')) {
        generalMoveId = 'tombstone_piledriver';
      } else if (beatText.includes('pedigree')) {
        generalMoveId = 'pedigree';
      } else if (beatText.includes('rko') || beatText.includes('cutter')) {
        generalMoveId = 'rko';
      } else {
        const moveSeed = Math.max(0, input.currentMinute * 3 + beatId + styleOffset);
        const picked = selectGeneralPairedMove(attackerStyle, moveSeed, isLateMatchSlot);
        generalMoveId = canWrestlerPerformMove(attackerWrestler?.id, picked.id)
          ? picked.id
          : 'german_suplex';
      }
    }
    const paired = evaluatePairedSequence({
      kind: PAIRED_KINDS[seqVariant],
      loop01: loop,
      beatId,
      attackerStyle,
      defenderStyle,
      attackerFinisherName: attackerWrestler?.finisher,
      attackerFinisherMoveId,
      generalMoveId,
      allowHighImpactGeneral: isLateMatchSlot,
    });
    att.position = { ...paired.attackerPos };
    def.position = { ...paired.defenderPos };
    att.yaw = paired.attackerYaw;
    def.yaw = paired.defenderYaw;
    att.pose = paired.attackerPose;
    def.pose = paired.defenderPose;
    if (paired.attackerPairedClipId && paired.defenderPairedClipId) {
      att.pairedMoveClipId = paired.attackerPairedClipId;
      def.pairedMoveClipId = paired.defenderPairedClipId;
      att.pairedMoveTimeSec = paired.pairedMoveTimeSec;
      def.pairedMoveTimeSec = paired.pairedMoveTimeSec;
      att.pairedMoveAirborne = paired.attackerAirborne;
      def.pairedMoveAirborne = paired.defenderAirborne;
      att.preservePairedTransform = paired.preservePairedTransform;
      def.preservePairedTransform = paired.preservePairedTransform;
    }
    spotLabel = paired.spotLabel;
    autoCamera = paired.autoCamera;
    fovPulse = paired.fovPulse;
    Object.assign(motion, paired.motionPatch);
    if (paired.motionPatch.finisherActive) {
      motion.finisherAttackerIdx = attackerIdx;
    }
  } else if (seqVariant === 0) {
    if (loop < 0.22) {
      // Collar lock & whip windup
      const p = smoothstep(loop / 0.22);
      att.position = { x: lerp(-0.85, -0.5, p), y: RING_MAT_Y, z: 0 };
      def.position = { x: lerp(0.85, 0.2, p), y: RING_MAT_Y, z: 0 };
      att.pose = 'lockup';
      def.pose = 'lockup';
      spotLabel = 'IRISH WHIP INTO THE ROPES!';
    } else if (loop < 0.48) {
      // Defender sprints to right ropes (+2.62), bounces ropes!
      const p = (loop - 0.22) / 0.26;
      const bounce = p < 0.65 ? smoothstep(p / 0.65) : 1 - smoothstep((p - 0.65) / 0.35);
      def.position = { x: lerp(0.2, 2.58, bounce), y: RING_MAT_Y, z: 0 };
      def.pose = 'irish_whip_run';
      def.yaw = p < 0.65 ? Math.PI * 0.5 : -Math.PI * 0.5;
      att.position = { x: lerp(-0.5, -1.35, p), y: RING_MAT_Y, z: 0 };
      att.pose = attackerStyle === 'Striker' ? 'strike_windup' : 'ready_stance';
      att.yaw = Math.PI * 0.5;
      if (p > 0.55 && p < 0.78) {
        motion.ropeDeflectSide = 'right';
        motion.ropeDeflectAmp = Math.sin(((p - 0.55) / 0.23) * Math.PI) * 0.48;
      }
      spotLabel = 'REBOUNDING OFF THE ROPES!';
    } else if (loop < 0.68) {
      // Full-speed collision in ring center!
      const p = (loop - 0.48) / 0.2;
      const hitAt = 0.55;
      if (p < hitAt) {
        const approach = p / hitAt;
        att.position = {
          x: lerp(-1.35, -0.25, approach),
          y: RING_MAT_Y + (attackerStyle === 'Powerhouse' ? Math.sin(approach * Math.PI) * 0.35 : 0),
          z: 0,
        };
        def.position = { x: lerp(2.1, 0.25, approach), y: RING_MAT_Y, z: 0 };
        att.pose =
          attackerStyle === 'Powerhouse'
            ? 'spear_lunge'
            : attackerStyle === 'Striker'
              ? 'superkick'
              : 'clothesline';
        def.pose = 'irish_whip_run';
        att.yaw = Math.PI * 0.5;
        def.yaw = -Math.PI * 0.5;
      } else {
        // Impact launch onto the canvas!
        const fly = (p - hitAt) / (1 - hitAt);
        const arc = Math.sin(fly * Math.PI);
        att.position = { x: lerp(-0.25, 0.25, fly), y: RING_MAT_Y, z: 0 };
        def.position = {
          x: lerp(0.25, 1.35, fly),
          y: RING_MAT_Y + arc * 0.72,
          z: lerp(0, 0.2, fly),
        };
        att.pose = attackerStyle === 'Powerhouse' ? 'spear_lunge' : 'clothesline';
        def.pose = 'mat_sell';
        att.yaw = Math.PI * 0.5;
        def.yaw = -Math.PI * 0.5;
        motion.slowMoFactor = 0.48;
        if (fly > 0.75) {
          motion.matRecoil = 0.82;
          motion.impactPoint = { x: def.position.x, y: RING_MAT_Y, z: def.position.z };
          motion.impactPulseKey = beatId * 10 + 3;
        }
      }
      spotLabel =
        attackerStyle === 'Powerhouse'
          ? 'DEVASTATING SPEAR!'
          : attackerStyle === 'Striker'
            ? 'CHIN MUSIC SUPERKICK!'
            : 'THUNDEROUS CLOTHESLINE!';
      autoCamera = 'ringside';
      fovPulse = 5;
    } else {
      // Follow-through taunt / standing over fallen opponent
      const p = (loop - 0.68) / 0.32;
      att.position = { x: lerp(0.25, -0.45, smoothstep(p)), y: RING_MAT_Y, z: -0.25 };
      def.position = { x: 1.35, y: RING_MAT_Y, z: 0.2 };
      att.pose = p < 0.7 ? 'taunt' : 'ready_stance';
      def.pose = 'mat_sell';
      att.yaw = faceYaw(att.position, def.position);
      def.yaw = -Math.PI * 0.5;
      spotLabel = 'THE CROWD IS ON ITS FEET!';
    }
  } else if (seqVariant === 1) {
    // Variant B: High-Impact Lift & Slam OR Top-Rope Springboard Dive!
    if (attackerStyle === 'High Flyer') {
      if (loop < 0.3) {
        const p = smoothstep(loop / 0.3);
        att.position = { x: lerp(-1.1, -2.55, p), y: RING_MAT_Y + p * 0.85, z: -0.1 };
        def.position = { x: 0.45, y: RING_MAT_Y, z: 0.1 };
        att.pose = 'cage_climb';
        def.pose = 'mat_sell';
        att.yaw = Math.PI * 0.5;
        motion.ropeDeflectSide = 'left';
        motion.ropeDeflectAmp = p * 0.36;
        spotLabel = 'ASCENDING THE TOP ROPE!';
      } else if (loop < 0.65) {
        const p = (loop - 0.3) / 0.35;
        const arc = Math.sin(p * Math.PI);
        att.position = {
          x: lerp(-2.55, 0.38, p),
          y: RING_MAT_Y + 0.85 * (1 - p) + arc * 1.95,
          z: lerp(-0.1, 0.1, p),
        };
        def.position = { x: 0.45, y: RING_MAT_Y, z: 0.1 };
        att.pose = 'springboard';
        def.pose = 'mat_sell';
        att.yaw = Math.PI * 0.5;
        motion.slowMoFactor = p > 0.7 ? 0.45 : 0.8;
        if (p > 0.85) {
          motion.matRecoil = 0.9;
          motion.impactPoint = { x: 0.42, y: RING_MAT_Y, z: 0.1 };
          motion.impactPulseKey = beatId * 10 + 4;
        }
        spotLabel = 'FLYING FROG SPLASH!';
        autoCamera = 'corner';
        fovPulse = 6;
      } else {
        att.position = { x: 0.1, y: RING_MAT_Y, z: 0.12 };
        def.position = { x: 0.5, y: RING_MAT_Y, z: 0.12 };
        att.pose = 'pin_cover';
        def.pose = 'mat_sell';
        att.yaw = Math.PI * 0.5;
        spotLabel = 'HOOKING THE LEG!';
      }
    } else {
      // Powerbomb / Suplex Lift -> Hold High -> Thunderous Slam!
      if (loop < 0.25) {
        const p = smoothstep(loop / 0.25);
        att.position = { x: lerp(-0.9, -0.35, p), y: RING_MAT_Y, z: 0 };
        def.position = { x: lerp(0.9, 0.3, p), y: RING_MAT_Y, z: 0 };
        att.pose = 'lockup';
        def.pose = 'stagger_hit';
        spotLabel = 'HOISTING FOR THE SLAM!';
      } else if (loop < 0.52) {
        // High vertical hoist!
        const p = smoothstep((loop - 0.25) / 0.27);
        att.position = { x: -0.35, y: RING_MAT_Y, z: 0 };
        def.position = { x: lerp(0.3, 0.05, p), y: RING_MAT_Y + p * 1.18, z: 0 };
        att.pose = attackerStyle === 'Powerhouse' ? 'powerbomb_lift' : 'suplex_lift';
        def.pose = 'lifted_victim';
        spotLabel = attackerStyle === 'Powerhouse' ? 'ELEVATED POWERBOMB LIFT!' : 'VERTICAL SUPLEX HOLD!';
      } else if (loop < 0.7) {
        // Thunderous slam straight into the canvas!
        const p = smoothstep((loop - 0.52) / 0.18);
        att.position = { x: -0.35, y: RING_MAT_Y, z: 0 };
        def.position = { x: lerp(0.05, 0.65, p), y: RING_MAT_Y + (1 - p) * 1.18, z: 0 };
        att.pose = attackerStyle === 'Powerhouse' ? 'powerbomb_slam' : 'suplex_slam';
        def.pose = 'mat_sell';
        motion.slowMoFactor = 0.52;
        if (p > 0.78) {
          motion.matRecoil = 0.95;
          motion.impactPoint = { x: 0.65, y: RING_MAT_Y, z: 0 };
          motion.impactPulseKey = beatId * 10 + 5;
        }
        spotLabel = attackerStyle === 'Powerhouse' ? 'CRUSHING POWERBOMB!' : 'EXPLOSIVE SUPLEX IMPACT!';
        autoCamera = 'ringside';
        fovPulse = 5;
      } else {
        att.position = { x: -0.6, y: RING_MAT_Y, z: -0.15 };
        def.position = { x: 0.7, y: RING_MAT_Y, z: 0.05 };
        att.pose = 'ready_stance';
        def.pose = 'mat_sell';
        spotLabel = 'HEAVY IMPACT ON THE MAT!';
      }
      att.yaw = Math.PI * 0.5;
      def.yaw = -Math.PI * 0.5;
    }
  } else {
    // Variant C: Fast-Paced Forearm & Strike Flurry Back-and-Forth!
    const punchPhase = (loop * 3) % 1;
    const step = Math.floor(loop * 3);
    const attLeads = step % 2 === 0;
    const shiftX = Math.sin(loop * Math.PI * 2) * 0.35;
    att.position = { x: -0.56 + shiftX, y: RING_MAT_Y, z: 0.08 };
    def.position = { x: 0.56 + shiftX, y: RING_MAT_Y, z: -0.05 };
    att.yaw = Math.PI * 0.5;
    def.yaw = -Math.PI * 0.5;

    if (attLeads) {
      att.pose = punchPhase < 0.42 ? 'strike_windup' : 'strike_hit';
      def.pose = punchPhase < 0.52 ? 'ready_stance' : 'stagger_hit';
    } else {
      def.pose = punchPhase < 0.42 ? 'strike_windup' : 'strike_hit';
      att.pose = punchPhase < 0.52 ? 'ready_stance' : 'stagger_hit';
    }
    if (punchPhase > 0.46 && punchPhase < 0.62) {
      motion.impactPoint = { x: shiftX, y: RING_MAT_Y + 1.15, z: 0 };
    }
    spotLabel = 'TRADING HEAVY STRIKES!';
  }

  // Position referee dynamically on the open back-flank triangle so they NEVER obstruct
  // the camera-to-wrestler sightline or photobomb directly behind close-up grapples.
  const actionMidX = (att.position.x + def.position.x) * 0.5;
  const actionMidZ = (att.position.z + def.position.z) * 0.5;
  if (att.pose === 'pin_cover') {
    const refPinX = Math.max(-2.15, Math.min(2.15, actionMidX + (actionMidX >= 0 ? -1.05 : 1.05)));
    const refPinZ = Math.max(-2.15, Math.min(2.15, actionMidZ - 1.05));
    const pinBeat = motion.pinCountBeat && motion.pinCountBeat > 0
      ? motion.pinCountBeat
      : Math.floor((timeSec * 2) % 2) + 1;
    motion.pinCountBeat = pinBeat;
    referee = {
      visible: true,
      position: { x: refPinX, y: RING_MAT_Y, z: refPinZ },
      yaw: faceYaw({ x: refPinX, y: RING_MAT_Y, z: refPinZ }, { x: actionMidX, y: RING_MAT_Y, z: actionMidZ }),
      pose: 'ref_count',
      countBeat: pinBeat,
    };
  } else {
    // Keep referee in the opposite far corner flank (> 2.0m away from grapple midpoint, never between cam & action)
    const flankSide = autoCamera === 'ringside' ? -1 : autoCamera === 'corner' ? 1 : actionMidX >= 0 ? -1 : 1;
    const sway = Math.sin(timeSec * 0.55) * 0.25;
    const rx = Math.max(-2.2, Math.min(2.2, flankSide * 1.92 + sway * 0.4));
    const rz = Math.max(-2.2, Math.min(-1.65, actionMidZ - 1.95 + Math.cos(timeSec * 0.45) * 0.18));
    referee = {
      visible: true,
      position: { x: rx, y: RING_MAT_Y, z: rz },
      yaw: faceYaw({ x: rx, y: RING_MAT_Y, z: rz }, { x: actionMidX, y: RING_MAT_Y, z: actionMidZ }),
      pose: 'ref_patrol',
      countBeat: 0,
    };
  }

  focusTarget = {
    x: actionMidX,
    y: Math.max(RING_MAT_Y + 0.92, (att.position.y + def.position.y) * 0.5 + 0.85),
    z: actionMidZ,
  };

  // Elevate signature finisher moment during high-heat late beats or heavy impact peaks
  const isLateMatch = !isPromo && !input.segFinished && input.currentMinute / Math.max(1, input.plannedTotal) >= 0.72;
  const heavyImpact = motion.matRecoil >= 0.75 || motion.slowMoFactor <= 0.6;
  if (heavyImpact && (isLateMatch || base.spotTag === 'call' || motion.finisherActive)) {
    const finWrestler = input.participants[attackerIdx];
    motion.finisherActive = true;
    motion.finisherMoveName = finWrestler?.finisher ?? motion.finisherMoveName ?? 'Signature Finisher';
    motion.finisherAttackerIdx = attackerIdx;
    motion.flashBurst = Math.max(motion.flashBurst ?? 0, isLateMatch ? 0.65 : 0.45);
    spotLabel = `FINISHER: ${motion.finisherMoveName.toUpperCase()}!`;
    fovPulse = Math.max(fovPulse, 8);
  } else if (heavyImpact) {
    motion.flashBurst = Math.max(motion.flashBurst ?? 0, 0.28);
  }

  return {
    ...base,
    spotLabel,
    actors,
    referee,
    autoCamera,
    focusTarget,
    fovPulse,
    motion,
    props: {
      ...base.props,
      pyroActive: base.props.pyroActive || Boolean(motion.finisherActive),
      cornerPyroActive: base.props.cornerPyroActive || Boolean(motion.finisherActive && isLateMatch),
      pyroIntensity: motion.finisherActive ? 1.25 : (base.props.pyroIntensity ?? 0.9),
    },
  };
}

/**
 * Computes action-aware camera framing that tracks the live centroid & bounding span
 * of active ring wrestlers while staying elevated cleanly above the top rope (y = 2.43m at z = 2.82m)
 * so close-up grapples, finishers, and pinfalls remain crisp and unobstructed.
 */
export function computeCameraRigTarget(
  preset: ActiveCameraAngle,
  choreography: ChoreographyFrame,
  timeSec: number
): CameraRigTarget {
  const driftX = Math.sin(timeSec * 0.6) * 0.2;
  const driftY = Math.cos(timeSec * 0.45) * 0.08;

  // Derive true live action centroid & span from active in-ring participants
  const ringActors = choreography.actors.filter(
    (a) => Math.abs(a.position.x) <= 3.3 && a.position.z >= -3.3 && a.position.z <= 3.3
  );
  let focus: Vec3Tuple = { ...choreography.focusTarget };
  let actorSpan = 1.6;
  if (ringActors.length >= 2) {
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity, sumY = 0;
    for (const ra of ringActors) {
      if (ra.position.x < minX) minX = ra.position.x;
      if (ra.position.x > maxX) maxX = ra.position.x;
      if (ra.position.z < minZ) minZ = ra.position.z;
      if (ra.position.z > maxZ) maxZ = ra.position.z;
      sumY += ra.position.y;
    }
    const cx = (minX + maxX) * 0.5;
    const cz = (minZ + maxZ) * 0.5;
    const avgY = sumY / ringActors.length;
    actorSpan = Math.max(1.0, Math.min(4.8, Math.hypot(maxX - minX, maxZ - minZ)));
    // Blend computed action centroid tightly into focusTarget when inside the ring
    if (choreography.spotTag !== 'entrance') {
      focus = {
        x: cx,
        y: Math.max(RING_MAT_Y + 0.88, avgY + 0.88),
        z: cz,
      };
    }
  }

  const hasPairedMove = ringActors.some((a) => Boolean(a.preservePairedTransform));
  const hasPairedAirborne = ringActors.some((a) => Boolean(a.pairedMoveAirborne));
  if (hasPairedMove) {
    // Paired skeletal moves share a {0, RING_MAT_Y, 0} root anchor while root motion spans ~2.6-3.1m
    // horizontally and up to 2.5m vertically during throws/slams/lifts.
    actorSpan = Math.max(actorSpan, hasPairedAirborne ? 3.1 : 2.55);
  }

  const spanZoom = Math.max(0, (actorSpan - 1.9) * 0.58);
  const isPinOrSub = choreography.actors.some(
    (a) => a.pose === 'pin_cover' || a.pose === 'submission_hold'
  );
  const isDramaticClose =
    Boolean(choreography.motion.finisherActive) ||
    choreography.spotTag === 'victory' ||
    isPinOrSub;
  // Never zoom tightly into a paired throw/slam — keep both wrestlers fully inside the frame!
  const dramaZoomIn = hasPairedMove ? (hasPairedAirborne ? 0.55 : 0.15) : isDramaticClose ? -0.8 : 0;
  const pairedAirborneLiftY = hasPairedAirborne ? 0.28 : hasPairedMove ? 0.08 : 0;
  const pairedFovBoost = hasPairedAirborne ? 3.6 : hasPairedMove ? 1.8 : 0;

  switch (preset) {
    case 'hard_cam':
      return {
        position: {
          x: focus.x * 0.52 + driftX * 0.45,
          y: 4.45 + driftY + spanZoom * 0.24 + (hasPairedAirborne ? 0.35 : 0),
          z: Math.max(7.2, focus.z + 8.35 + spanZoom + dramaZoomIn),
        },
        lookAt: {
          x: focus.x * 0.88,
          y: Math.max(RING_MAT_Y + 0.78, focus.y * 0.96) + pairedAirborneLiftY,
          z: focus.z * 0.82 - 0.08,
        },
        fov: Math.max(
          31,
          Math.min(
            42,
            35.5 +
              choreography.fovPulse * 0.38 -
              (isDramaticClose && !hasPairedMove ? 2.5 : 0) +
              pairedFovBoost
          )
        ),
      };
    case 'ringside':
      // Elevated ringside jib close-up: tracks active wrestlers directly while clearing the top rope (2.43m)
      return {
        position: {
          x: focus.x + 2.15 + Math.sin(timeSec * 0.48) * 0.28 + spanZoom * 0.3,
          y: (isPinOrSub ? 3.55 : 3.78) + driftY + spanZoom * 0.16 + (hasPairedAirborne ? 0.3 : 0),
          z: Math.max(4.75, focus.z + 5.15 + spanZoom * 0.42 + dramaZoomIn * 0.65),
        },
        lookAt: {
          x: focus.x,
          y: Math.max(RING_MAT_Y + (isPinOrSub ? 0.58 : 0.88), focus.y) + pairedAirborneLiftY,
          z: focus.z,
        },
        fov: Math.max(
          31,
          Math.min(
            42,
            36.5 +
              choreography.fovPulse * 0.42 -
              (isDramaticClose && !hasPairedMove ? 2.5 : 0) +
              pairedFovBoost
          )
        ),
      };
    case 'ramp':
      return {
        position: { x: -3.0 + driftX * 0.5, y: 3.05, z: Math.max(-4.5, focus.z + 4.8) },
        lookAt: { x: focus.x * 0.5, y: focus.y + 0.25, z: Math.min(-3.5, focus.z - 1.5) },
        fov: 44 + choreography.fovPulse * 0.6,
      };
    case 'corner':
      // High-angle turnbuckle boom: frames grapple/finisher impact cleanly above top rope & post
      return {
        position: {
          x: focus.x - 2.3 - spanZoom * 0.22,
          y: 3.92 + driftY + spanZoom * 0.16,
          z: Math.max(4.65, focus.z + 4.95 + spanZoom * 0.38 + dramaZoomIn * 0.4),
        },
        lookAt: {
          x: focus.x,
          y: Math.max(RING_MAT_Y + 0.85, focus.y + 0.1),
          z: focus.z,
        },
        fov: Math.max(31, 35.0 + choreography.fovPulse * 0.45 - (isDramaticClose ? 2.2 : 0)),
      };
    case 'overhead':
      return {
        position: { x: focus.x * 0.4 + driftX * 0.8, y: 11.0, z: focus.z + 5.6 },
        lookAt: { x: focus.x * 0.6, y: RING_MAT_Y + 0.5, z: focus.z - 0.2 },
        fov: 42,
      };
  }
}
