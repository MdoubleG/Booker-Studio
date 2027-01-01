import * as THREE from 'three';
import { RING_MAT_Y } from './arena3dDirector';

export const RING_SAFE_HALF_EXTENT = 2.15;

export type RootMotionMode = 'in_place' | 'clamped';

export interface AdaptMixamoClipOptions {
  characterHeight: number;
  animationRigHeight: number;
  hipsBoneName?: string;
  rootMotionMode?: RootMotionMode;
  maxHorizontalDrift?: number;
  trimStartSec?: number;
  trimEndSec?: number;
  stripMissingReferenceTracks?: boolean;
  minHipsLocalY?: number;
}

export interface AdaptedMixamoClipResult {
  clip: THREE.AnimationClip;
  stats: {
    originalTrackCount: number;
    keptTrackCount: number;
    removedPositionTracks: number;
    removedScaleTracks: number;
    removedReferenceTracks: number;
    hipsScaleFactor: number;
    hasHipsPositionTrack: boolean;
  };
}

function sliceTrackTimeWindow(
  track: THREE.KeyframeTrack,
  startSec: number,
  endSec: number
): THREE.KeyframeTrack {
  const cloned = track.clone();
  if (startSec <= 0 && endSec >= track.times[track.times.length - 1]) {
    return cloned;
  }

  const valueSize = track.getValueSize();
  const times = track.times;
  const values = track.values;

  const newTimes: number[] = [];
  const newValues: number[] = [];

  const sampleAt = (t: number): number[] => {
    const interp = (track as any).createInterpolant ? (track as any).createInterpolant() : null;
    if (interp) {
      const res = interp.evaluate(t);
      return Array.from(res as ArrayLike<number>);
    }
    return Array.from(values.slice(0, valueSize));
  };

  // Start boundary keyframe
  newTimes.push(0);
  newValues.push(...sampleAt(startSec));

  for (let i = 0; i < times.length; i++) {
    const t = times[i];
    if (t > startSec + 1e-5 && t < endSec - 1e-5) {
      newTimes.push(t - startSec);
      const offset = i * valueSize;
      for (let k = 0; k < valueSize; k++) {
        newValues.push(values[offset + k]);
      }
    }
  }

  // End boundary keyframe
  const clampedEnd = Math.max(startSec + 0.03, endSec);
  newTimes.push(clampedEnd - startSec);
  newValues.push(...sampleAt(clampedEnd));

  const TrackCtor = cloned.constructor as new (
    name: string,
    times: ArrayLike<number>,
    values: ArrayLike<number>
  ) => THREE.KeyframeTrack;
  const sliced = new TrackCtor(cloned.name, newTimes, newValues);
  sliced.setInterpolation(cloned.getInterpolation());
  return sliced;
}

/**
 * Adapts a Mixamo FBX AnimationClip for playback on a scaled Mixamo-rigged character:
 * 1. Strips all non-Hips `.position` tracks (prevents centimeter-scale bone offset blowups).
 * 2. Strips `.scale` tracks (avoids unintended scale overrides).
 * 3. Strips `mixamorigReference.*` tracks if absent from the target character.
 * 4. Scales `mixamorigHips.position` by `characterHeight / animationRigHeight`.
 * 5. Prevents horizontal root-motion drift (`in_place` zeroes XZ; `clamped` centers at frame-0 and clamps XZ).
 * 6. Optionally slices `[trimStartSec, trimEndSec]` to skip Mixamo's t=0 T-pose frame.
 */
export function adaptMixamoClip(
  sourceClip: THREE.AnimationClip,
  options: AdaptMixamoClipOptions
): AdaptedMixamoClipResult {
  const hipsBoneName = options.hipsBoneName ?? 'mixamorigHips';
  const hipsPosTrackName = `${hipsBoneName}.position`;
  const rootMotionMode = options.rootMotionMode ?? 'in_place';
  const maxDrift = options.maxHorizontalDrift ?? RING_SAFE_HALF_EXTENT;
  const stripRef = options.stripMissingReferenceTracks ?? true;

  const safeAnimHeight = Math.max(0.001, options.animationRigHeight);
  const hipsScaleFactor = options.characterHeight / safeAnimHeight;

  const maxClipTime = sourceClip.duration;
  const startSec = Math.max(0, Math.min(options.trimStartSec ?? 0, maxClipTime - 0.05));
  const endSec =
    options.trimEndSec !== undefined
      ? Math.max(startSec + 0.05, Math.min(options.trimEndSec, maxClipTime))
      : maxClipTime;

  let removedPositionTracks = 0;
  let removedScaleTracks = 0;
  let removedReferenceTracks = 0;
  let hasHipsPositionTrack = false;

  const adaptedTracks: THREE.KeyframeTrack[] = [];

  for (const rawTrack of sourceClip.tracks) {
    if (rawTrack.name.includes('.morphTargetInfluences')) {
      removedReferenceTracks++;
      continue;
    }
    if (stripRef && rawTrack.name.startsWith('mixamorigReference.')) {
      removedReferenceTracks++;
      continue;
    }
    if (rawTrack.name.endsWith('.scale')) {
      removedScaleTracks++;
      continue;
    }
    if (rawTrack.name.endsWith('.position') && rawTrack.name !== hipsPosTrackName) {
      removedPositionTracks++;
      continue;
    }

    const track = sliceTrackTimeWindow(rawTrack, startSec, endSec);

    if (track.name === hipsPosTrackName) {
      hasHipsPositionTrack = true;
      const baseX = track.values[0] ?? 0;
      const baseZ = track.values[2] ?? 0;
      for (let i = 0; i < track.values.length; i += 3) {
        const rawX = track.values[i];
        const rawY = track.values[i + 1];
        const rawZ = track.values[i + 2];

        let scaledY = rawY * hipsScaleFactor;
        if (options.minHipsLocalY !== undefined) {
          scaledY = Math.max(options.minHipsLocalY, scaledY);
        }

        if (rootMotionMode === 'in_place') {
          track.values[i] = 0;
          track.values[i + 1] = scaledY;
          track.values[i + 2] = 0;
        } else {
          const dx = (rawX - baseX) * hipsScaleFactor;
          const dz = (rawZ - baseZ) * hipsScaleFactor;
          track.values[i] = Math.max(-maxDrift, Math.min(maxDrift, dx));
          track.values[i + 1] = scaledY;
          track.values[i + 2] = Math.max(-maxDrift, Math.min(maxDrift, dz));
        }
      }
    }

    adaptedTracks.push(track);
  }

  const adaptedClip = new THREE.AnimationClip(
    sourceClip.name,
    Math.max(0.05, endSec - startSec),
    adaptedTracks
  );

  return {
    clip: adaptedClip,
    stats: {
      originalTrackCount: sourceClip.tracks.length,
      keptTrackCount: adaptedTracks.length,
      removedPositionTracks,
      removedScaleTracks,
      removedReferenceTracks,
      hipsScaleFactor,
      hasHipsPositionTrack,
    },
  };
}

export interface BoneFloorProbe {
  bone: THREE.Object3D;
  radiusMeters: number;
}

const DEFAULT_FLOOR_BONE_RADII: Array<[string, number]> = [
  ['mixamorigLeftToe_End', 0.036],
  ['mixamorigRightToe_End', 0.036],
  ['mixamorigLeftToeBase', 0.055],
  ['mixamorigRightToeBase', 0.055],
  ['mixamorigLeftFoot', 0.088],
  ['mixamorigRightFoot', 0.088],
  ['mixamorigLeftLeg', 0.085],
  ['mixamorigRightLeg', 0.085],
  ['mixamorigHips', 0.145],
  ['mixamorigSpine2', 0.145],
  ['mixamorigHead', 0.125],
  ['mixamorigLeftShoulder', 0.105],
  ['mixamorigRightShoulder', 0.105],
  ['mixamorigLeftHand', 0.05],
  ['mixamorigRightHand', 0.05],
];

export function collectFloorProbes(root: THREE.Object3D): BoneFloorProbe[] {
  const probes: BoneFloorProbe[] = [];
  for (const [name, radiusMeters] of DEFAULT_FLOOR_BONE_RADII) {
    const bone = root.getObjectByName(name);
    if (bone) {
      probes.push({ bone, radiusMeters });
    }
  }
  return probes;
}

const _probeVec = new THREE.Vector3();

/**
 * Grounds `actorRoot.position.y` so the lowest body/foot probe rests flush on `matY`,
 * preventing both floating above the canvas and sinking through the mat during knockdowns.
 */
export function groundActorToRingMat(
  actorRoot: THREE.Object3D,
  probes: BoneFloorProbe[],
  matY: number = RING_MAT_Y
): { lowestYBefore: number; appliedOffsetY: number } {
  if (probes.length === 0) {
    return { lowestYBefore: matY, appliedOffsetY: 0 };
  }
  actorRoot.updateMatrixWorld(true);
  let lowestY = Infinity;
  for (let i = 0; i < probes.length; i++) {
    probes[i].bone.getWorldPosition(_probeVec);
    const bottom = _probeVec.y - probes[i].radiusMeters;
    if (bottom < lowestY) lowestY = bottom;
  }
  if (!Number.isFinite(lowestY)) {
    return { lowestYBefore: matY, appliedOffsetY: 0 };
  }
  const offset = matY - lowestY;
  actorRoot.position.y += offset;
  actorRoot.updateMatrixWorld(true);
  return { lowestYBefore: lowestY, appliedOffsetY: offset };
}

/**
 * Clamps horizontal world position strictly inside the squared circle ropes.
 */
export function clampInsideRing(
  x: number,
  z: number,
  halfExtent: number = RING_SAFE_HALF_EXTENT
): { x: number; z: number; clamped: boolean } {
  const cx = Math.max(-halfExtent, Math.min(halfExtent, x));
  const cz = Math.max(-halfExtent, Math.min(halfExtent, z));
  return {
    x: cx,
    z: cz,
    clamped: cx !== x || cz !== z,
  };
}
