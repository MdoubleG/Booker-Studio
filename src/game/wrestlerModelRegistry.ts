import type { WrestlerAnimState } from './wrestlerAnimationController';

export type ModelFormat = 'glb' | 'fbx';

export interface WrestlerModelClipSpec {
  id: string;
  state: WrestlerAnimState;
  label: string;
  sourceUrl: string;
  trimStartSec?: number;
  trimEndSec?: number;
  loop?: boolean;
  returnToState?: WrestlerAnimState;
}

export interface WrestlerModelSpec {
  wrestlerId: string;
  displayName: string;
  modelUrl: string;
  format: ModelFormat;
  targetHeightMeters: number;
  hipsBoneName?: string;
  yawOffsetRad?: number;
  /** Optional custom clip list; defaults to DEFAULT_MIXAMO_CLIP_SET when omitted. */
  clips?: WrestlerModelClipSpec[];
}

/**
 * Shared Mixamo FBX animation set (all 7 clips verified present and valid on develop).
 * Used as the default clip library for any Mixamo-rigged character registered below.
 */
export const DEFAULT_MIXAMO_CLIP_SET: readonly WrestlerModelClipSpec[] = [
  {
    id: 'idle',
    state: 'idle',
    label: 'Fighting Idle',
    sourceUrl: '/models/animations/FightingIdle_mixamo.fbx',
    trimStartSec: 0.45,
    trimEndSec: 6.2,
    loop: true,
  },
  {
    id: 'stance',
    state: 'stance',
    label: 'Combat Stance',
    sourceUrl: '/models/animations/FightingIdle_mixamo.fbx',
    trimStartSec: 6.2,
    trimEndSec: 12.0,
    loop: true,
  },
  {
    id: 'exhausted',
    state: 'exhausted',
    label: 'Exhausted Breath',
    sourceUrl: '/models/animations/FightingIdle_mixamo.fbx',
    trimStartSec: 2.4,
    trimEndSec: 7.4,
    loop: true,
  },
  {
    id: 'move',
    state: 'move',
    label: 'Shadow Boxing Approach',
    sourceUrl: '/models/animations/ShadowBoxing_mixamo.fbx',
    trimStartSec: 0.45,
    trimEndSec: 6.2,
    loop: true,
  },
  {
    id: 'circle',
    state: 'move',
    label: 'Ring Circling Footwork',
    sourceUrl: '/models/animations/ShadowBoxing_mixamo.fbx',
    trimStartSec: 6.2,
    trimEndSec: 12.0,
    loop: true,
  },
  {
    id: 'block',
    state: 'block',
    label: 'Defensive Guard Block',
    sourceUrl: '/models/animations/ShadowBoxing_mixamo.fbx',
    trimStartSec: 1.2,
    trimEndSec: 3.1,
    loop: false,
    returnToState: 'stance',
  },
  {
    id: 'strike_boxing',
    state: 'strike',
    label: 'Boxing Combo',
    sourceUrl: '/models/animations/Boxing_mixamo.fbx',
    trimStartSec: 0.42,
    trimEndSec: 2.35,
    loop: false,
    returnToState: 'stance',
  },
  {
    id: 'strike_hook',
    state: 'strike',
    label: 'Heavy Hook / Lariat',
    sourceUrl: '/models/animations/Boxing_mixamo.fbx',
    trimStartSec: 2.35,
    loop: false,
    returnToState: 'stance',
  },
  {
    id: 'strike_front_kick',
    state: 'strike',
    label: 'Big Front Kick',
    sourceUrl: '/models/animations/BigFrontKick_mixamo.fbx',
    trimStartSec: 2.7,
    trimEndSec: 5.5,
    loop: false,
    returnToState: 'stance',
  },
  {
    id: 'strike_roundhouse',
    state: 'strike',
    label: 'Roundhouse Kick',
    sourceUrl: '/models/animations/RoundHouseKick_mixamo.fbx',
    trimStartSec: 6.3,
    trimEndSec: 9.6,
    loop: false,
    returnToState: 'stance',
  },
  {
    id: 'grapple_lockup',
    state: 'grapple',
    label: 'Collar-and-Elbow Lockup',
    sourceUrl: '/models/animations/ShadowBoxing_mixamo.fbx',
    trimStartSec: 3.2,
    trimEndSec: 5.4,
    loop: true,
  },
  {
    id: 'react',
    state: 'react',
    label: 'Hit Reaction',
    sourceUrl: '/models/animations/KnockOut_Loser_mixamo.fbx',
    trimStartSec: 8.8,
    trimEndSec: 10.6,
    loop: false,
    returnToState: 'stance',
  },
  {
    id: 'knockdown',
    state: 'knockdown',
    label: 'Knockdown Fall',
    sourceUrl: '/models/animations/KnockOut_Loser_mixamo.fbx',
    trimStartSec: 9.5,
    trimEndSec: 13.6,
    loop: false,
    returnToState: 'grounded',
  },
  {
    id: 'grounded',
    state: 'grounded',
    label: 'Grounded Mat Sell',
    sourceUrl: '/models/animations/KnockOut_Loser_mixamo.fbx',
    trimStartSec: 13.6,
    trimEndSec: 15.2,
    loop: true,
  },
  {
    id: 'recovery',
    state: 'recovery',
    label: 'Recovery Get-Up',
    sourceUrl: '/models/animations/KnockOut_Loser_mixamo.fbx',
    trimStartSec: 15.2,
    trimEndSec: 20.2,
    loop: false,
    returnToState: 'stance',
  },
  {
    id: 'defeat',
    state: 'defeat',
    label: 'Match Defeat Down',
    sourceUrl: '/models/animations/KnockOut_Loser_mixamo.fbx',
    trimStartSec: 11.4,
    trimEndSec: 15.2,
    loop: false,
  },
  {
    id: 'taunt',
    state: 'taunt',
    label: 'Crowd Taunt',
    sourceUrl: '/models/animations/KnockOut_Winner_mixamo.fbx',
    trimStartSec: 0.45,
    trimEndSec: 3.2,
    loop: false,
    returnToState: 'stance',
  },
  {
    id: 'victory',
    state: 'victory',
    label: 'Victory Celebration',
    sourceUrl: '/models/animations/KnockOut_Winner_mixamo.fbx',
    trimStartSec: 0.45,
    loop: true,
  },
];

/**
 * Character-agnostic registry of rigged 3D wrestler models.
 * Only register models that actually possess a compatible skeleton and exist under public/models/.
 * Unregistered wrestlers automatically fall back to the procedural SkinnedMesh WrestlerRig.
 */
const registry = new Map<string, WrestlerModelSpec>();

export function registerWrestlerModel(spec: WrestlerModelSpec): void {
  registry.set(spec.wrestlerId, { ...spec });
}

export function unregisterWrestlerModel(wrestlerId: string): boolean {
  return registry.delete(wrestlerId);
}

export function getWrestlerModelSpec(wrestlerId: string): WrestlerModelSpec | null {
  return registry.get(wrestlerId) ?? null;
}

export function listRegisteredWrestlerModels(): WrestlerModelSpec[] {
  return Array.from(registry.values());
}

export function resolveWrestlerClips(spec: WrestlerModelSpec): readonly WrestlerModelClipSpec[] {
  return spec.clips && spec.clips.length > 0 ? spec.clips : DEFAULT_MIXAMO_CLIP_SET;
}

export function resetWrestlerModelRegistryForTest(): void {
  registry.clear();
}

// Register the verified rigged John Cena FBX (65-bone Mixamo skeleton, currently untextured grey)
// for normal live gameplay under his seeded RAW wrestler ID (`raw_cena`) as well as the legacy
// sandbox key (`demo_john_cena_fbx`). Additional rigged wrestlers can be registered here without
// modifying Arena3DStage.tsx.
registerWrestlerModel({
  wrestlerId: 'raw_cena',
  displayName: 'John Cena',
  modelUrl: '/models/characters/john_cena_mixamo_rigged.fbx',
  format: 'fbx',
  targetHeightMeters: 1.94,
  hipsBoneName: 'mixamorigHips',
});
registerWrestlerModel({
  wrestlerId: 'demo_john_cena_fbx',
  displayName: 'John Cena (Mixamo FBX)',
  modelUrl: '/models/characters/john_cena_mixamo_rigged.fbx',
  format: 'fbx',
  targetHeightMeters: 1.94,
  hipsBoneName: 'mixamorigHips',
});
