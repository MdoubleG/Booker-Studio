import * as THREE from 'three';
import { ARENA_FLOOR_Y, RING_MAT_Y } from './arena3dDirector';

/** Authoritative world-space top surface Y of the ring mat at rest (1.08m). */
export const RING_MAT_TOP_Y = RING_MAT_Y;
/** Half-width/depth of the visual ring canvas mesh (6.05m x 6.05m). */
export const RING_MAT_HALF_EXTENT = 3.025;
/** Safe interior half-extent inside the ropes so wrestlers stay within the squared circle. */
export const RING_SAFE_HALF_EXTENT = 2.15;

// Entrance ramp geometry constants synchronized with arenaProps.ts rampDeck & stagePlatform
const RAMP_CENTER_Y = 0.56;
const RAMP_CENTER_Z = -10.2;
const RAMP_HALF_THICKNESS = 0.12;
const RAMP_PITCH_RAD = 0.085;
const RAMP_HALF_WIDTH = 1.68;
const RAMP_FRONT_Z = -4.35;
const STAGE_FRONT_Z = -15.0;
const STAGE_TOP_Y = 1.12;

export type RootMotionMode = 'in_place' | 'clamped' | 'paired_local';

export interface SkeletonRestPose {
  signature: string;
  boneCount: number;
  restWorld: Map<string, THREE.Quaternion>;
  restLocal: Map<string, THREE.Quaternion>;
  parentName: Map<string, string | null>;
}

export interface AdaptMixamoClipOptions {
  characterHeight: number;
  animationRigHeight: number;
  /** Optional pelvis height of the target character (same coordinate units as characterHeight) for anatomically accurate leg-length scaling. */
  characterHipsHeight?: number;
  /** Optional pelvis height of the source animation skeleton (same coordinate units as animationRigHeight). */
  animationHipsHeight?: number;
  /** Optional source skeleton bind-pose rest orientations for world-space similarity retargeting. */
  sourceRestPose?: SkeletonRestPose;
  /** Optional target character bind-pose rest orientations for world-space similarity retargeting. */
  targetRestPose?: SkeletonRestPose;
  hipsBoneName?: string;
  rootMotionMode?: RootMotionMode;
  maxHorizontalDrift?: number;
  /** World-to-model-local scale factor (rawHeight / targetHeightMeters) used in paired_local mode so two differently scaled rigs share exact world-meter spacing & carry height. */
  pairedWorldToLocalScale?: number;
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

/**
 * Returns true if (x, z) lies on or over the elevated ring canvas footprint.
 */
export function isInsideRingFootprint(x: number, z: number): boolean {
  return Math.abs(x) <= RING_MAT_HALF_EXTENT && Math.abs(z) <= RING_MAT_HALF_EXTENT;
}

/**
 * Returns true if (x, z) is on the entrance ramp or stage area (negative Z behind ring).
 */
export function isOnEntranceRampOrStage(x: number, z: number): boolean {
  if (z <= STAGE_FRONT_Z && Math.abs(x) <= 7.8) return true;
  if (z < RAMP_FRONT_Z && z > STAGE_FRONT_Z && Math.abs(x) <= RAMP_HALF_WIDTH + 0.35) return true;
  return false;
}

/**
 * Computes the exact authoritative world-space walking surface Y for any (x, z) coordinate:
 * - Inside the ring canvas: `matSurfaceY` (defaults to `RING_MAT_Y = 1.08`, or compressed recoil height).
 * - On the entrance stage: `STAGE_TOP_Y = 1.12`.
 * - On the sloped entrance ramp (`z in (-15.0, -4.35)`): exact top plane of `rampDeck`.
 * - Elsewhere on the arena floor: `ARENA_FLOOR_Y = 0.0`.
 */
export function getArenaSurfaceY(
  x: number,
  z: number,
  matSurfaceY: number = RING_MAT_Y
): number {
  if (isInsideRingFootprint(x, z)) {
    return matSurfaceY;
  }
  if (z <= STAGE_FRONT_Z && Math.abs(x) <= 7.8) {
    return STAGE_TOP_Y;
  }
  if (z < RAMP_FRONT_Z && z > STAGE_FRONT_Z && Math.abs(x) <= RAMP_HALF_WIDTH) {
    const cosR = Math.cos(RAMP_PITCH_RAD);
    const sinR = Math.sin(RAMP_PITCH_RAD);
    const localZ = (z - RAMP_CENTER_Z - RAMP_HALF_THICKNESS * sinR) / cosR;
    const rampTopY = RAMP_CENTER_Y + RAMP_HALF_THICKNESS * cosR - localZ * sinR;
    return Math.max(ARENA_FLOOR_Y, Math.min(STAGE_TOP_Y, rampTopY));
  }
  return ARENA_FLOOR_Y;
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

const SIGNATURE_BONES = [
  'mixamorigHips',
  'mixamorigSpine2',
  'mixamorigLeftShoulder',
  'mixamorigLeftArm',
  'mixamorigLeftForeArm',
  'mixamorigRightArm',
  'mixamorigLeftUpLeg',
  'mixamorigLeftFoot',
] as const;

const RETARGET_CHECK_BONES = [
  'mixamorigHips',
  'mixamorigSpine',
  'mixamorigSpine2',
  'mixamorigLeftArm',
  'mixamorigRightArm',
  'mixamorigLeftForeArm',
  'mixamorigLeftFoot',
] as const;

/**
 * Extracts bind-pose world/local bone orientations relative to `root`.
 * Traverses strictly `THREE.Bone` instances (never arbitrary nodes matching prefixes)
 * so FBX/GLB meshes that share naming prefixes never cause parent-chain cycles.
 */
export function extractSkeletonRestPose(root: THREE.Object3D): SkeletonRestPose {
  root.updateMatrixWorld(true);
  const rootWorldInv = new THREE.Quaternion();
  root.getWorldQuaternion(rootWorldInv).invert();

  const boneByName = new Map<string, THREE.Bone>();
  root.traverse((o) => {
    if ((o as THREE.Bone).isBone && o.name && !boneByName.has(o.name)) {
      boneByName.set(o.name, o as THREE.Bone);
    }
  });

  const restWorld = new Map<string, THREE.Quaternion>();
  const restLocal = new Map<string, THREE.Quaternion>();
  const parentName = new Map<string, string | null>();

  for (const [name, bone] of boneByName) {
    const wq = new THREE.Quaternion();
    bone.getWorldQuaternion(wq);
    wq.premultiply(rootWorldInv).normalize();
    restWorld.set(name, wq);
    restLocal.set(name, bone.quaternion.clone().normalize());

    let p: THREE.Object3D | null = bone.parent;
    let resolvedParent: string | null = null;
    while (p && p !== root) {
      if ((p as THREE.Bone).isBone && boneByName.has(p.name) && p.name !== name) {
        resolvedParent = p.name;
        break;
      }
      p = p.parent;
    }
    parentName.set(name, resolvedParent);
  }

  const sigParts: string[] = [String(boneByName.size)];
  for (const bn of SIGNATURE_BONES) {
    const q = restLocal.get(bn);
    if (!q) {
      sigParts.push('x');
    } else {
      const sign = q.w < 0 ? -1 : 1;
      sigParts.push(
        `${(q.x * sign).toFixed(2)},${(q.y * sign).toFixed(2)},${(q.z * sign).toFixed(2)},${(q.w * sign).toFixed(2)}`
      );
    }
  }

  return {
    signature: sigParts.join('|'),
    boneCount: boneByName.size,
    restWorld,
    restLocal,
    parentName,
  };
}

/**
 * Retargets quaternion keyframe tracks from `srcRest` bind pose to `tgtRest` bind pose
 * using top-down world-space similarity transfer:
 *   Q_tgtWorld(t) = Q_srcWorld(t) * inv(Q_srcRestWorld) * Q_tgtRestWorld
 *   Q_tgtLocal(t) = inv(Q_tgtWorld(parent, t)) * Q_tgtWorld(t)
 * Returns the original clip untouched if shared bones already align within 4 degrees.
 */
export function retargetClipBindPose(
  clip: THREE.AnimationClip,
  srcRest: SkeletonRestPose,
  tgtRest: SkeletonRestPose
): { clip: THREE.AnimationClip; retargeted: boolean; maxRestDiffDeg: number } {
  let maxRestDiffDeg = 0;
  for (const bn of RETARGET_CHECK_BONES) {
    const sW = srcRest.restWorld.get(bn);
    const tW = tgtRest.restWorld.get(bn);
    if (sW && tW) {
      const deg = (sW.angleTo(tW) * 180) / Math.PI;
      if (deg > maxRestDiffDeg) maxRestDiffDeg = deg;
    }
  }

  if (maxRestDiffDeg < 4.0) {
    return { clip, retargeted: false, maxRestDiffDeg };
  }

  const qTracks = new Map<string, THREE.KeyframeTrack>();
  for (const tr of clip.tracks) {
    if (tr.name.endsWith('.quaternion')) {
      qTracks.set(tr.name.slice(0, -11), tr);
    }
  }

  const interps = new Map<string, any>();
  for (const [bn, tr] of qTracks) {
    if (typeof (tr as any).createInterpolant === 'function') {
      interps.set(bn, (tr as any).createInterpolant());
    }
  }

  const evalSrcWorld = (
    bn: string,
    t: number,
    cache: Map<string, THREE.Quaternion>,
    visiting: Set<string>
  ): THREE.Quaternion => {
    const hit = cache.get(bn);
    if (hit) return hit;
    if (visiting.has(bn)) {
      return new THREE.Quaternion();
    }
    visiting.add(bn);

    const pName = srcRest.parentName.get(bn) ?? null;
    const pW = pName ? evalSrcWorld(pName, t, cache, visiting) : new THREE.Quaternion();

    const interp = interps.get(bn);
    let loc: THREE.Quaternion;
    if (interp) {
      const v = interp.evaluate(t) as ArrayLike<number>;
      loc = new THREE.Quaternion(v[0], v[1], v[2], v[3]).normalize();
    } else {
      loc = (srcRest.restLocal.get(bn) ?? new THREE.Quaternion()).clone();
    }

    const w = pW.clone().multiply(loc).normalize();
    visiting.delete(bn);
    cache.set(bn, w);
    return w;
  };

  const outTracks: THREE.KeyframeTrack[] = [];
  for (const tr of clip.tracks) {
    if (!tr.name.endsWith('.quaternion')) {
      outTracks.push(tr.clone());
      continue;
    }

    const bn = tr.name.slice(0, -11);
    const sRestW = srcRest.restWorld.get(bn);
    const tRestW = tgtRest.restWorld.get(bn);
    if (!sRestW || !tRestW) {
      outTracks.push(tr.clone());
      continue;
    }
    const sRestWInv = sRestW.clone().invert();

    // Find nearest target ancestor present in srcRest (handles skipped twist/helper bones cleanly)
    let pName = tgtRest.parentName.get(bn) ?? null;
    const ancestorGuard = new Set<string>([bn]);
    while (pName && (!srcRest.restWorld.has(pName) || !tgtRest.restWorld.has(pName))) {
      if (ancestorGuard.has(pName)) {
        pName = null;
        break;
      }
      ancestorGuard.add(pName);
      pName = tgtRest.parentName.get(pName) ?? null;
    }
    const psRestW = pName ? srcRest.restWorld.get(pName) : null;
    const ptRestW = pName ? tgtRest.restWorld.get(pName) : null;
    const psRestWInv = psRestW ? psRestW.clone().invert() : null;

    const times = tr.times;
    const values = new Float32Array(times.length * 4);
    let prevQ: THREE.Quaternion | null = null;

    for (let i = 0; i < times.length; i++) {
      const t = times[i];
      const cache = new Map<string, THREE.Quaternion>();
      const visiting = new Set<string>();
      const sW = evalSrcWorld(bn, t, cache, visiting);
      const tW = sW.clone().multiply(sRestWInv).multiply(tRestW).normalize();

      let tLocal: THREE.Quaternion;
      if (pName && psRestWInv && ptRestW) {
        const psW = evalSrcWorld(pName, t, cache, visiting);
        const ptW = psW.clone().multiply(psRestWInv).multiply(ptRestW).normalize();
        tLocal = ptW.clone().invert().multiply(tW).normalize();
      } else {
        tLocal = tW;
      }

      if (prevQ && prevQ.dot(tLocal) < 0) {
        tLocal.set(-tLocal.x, -tLocal.y, -tLocal.z, -tLocal.w);
      }
      prevQ = tLocal.clone();
      const offset = i * 4;
      values[offset] = tLocal.x;
      values[offset + 1] = tLocal.y;
      values[offset + 2] = tLocal.z;
      values[offset + 3] = tLocal.w;
    }

    outTracks.push(new THREE.QuaternionKeyframeTrack(tr.name, Float32Array.from(times), values));
  }

  return {
    clip: new THREE.AnimationClip(clip.name, clip.duration, outTracks),
    retargeted: true,
    maxRestDiffDeg,
  };
}

/**
 * Adapts a Mixamo FBX or GLB AnimationClip for playback on a scaled Mixamo-rigged character:
 * 1. Strips all non-Hips `.position` tracks (prevents centimeter-scale bone offset blowups).
 * 2. Strips `.scale` tracks (avoids unintended scale overrides).
 * 3. Strips `mixamorigReference.*` tracks if absent from the target character.
 * 4. Scales `mixamorigHips.position` by pelvis ratio (`characterHipsHeight / animationHipsHeight`)
 *    when available, or `characterHeight / animationRigHeight`.
 * 5. Handles root motion: `in_place` zeroes XZ; `clamped` centers at frame-0 and clamps XZ;
 *    `paired_local` preserves exact XZ offsets relative to the shared pair origin (0,0), clamped to maxDrift.
 * 6. Optionally slices `[trimStartSec, trimEndSec]` to skip Mixamo's t=0 T-pose frame.
 * 7. When `sourceRestPose` and `targetRestPose` are provided, applies world-space bind-pose similarity retargeting.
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
  const useHipsRatio =
    options.characterHipsHeight !== undefined &&
    options.animationHipsHeight !== undefined &&
    options.characterHipsHeight > 0.01 &&
    options.animationHipsHeight > 0.01;
  const hipsScaleFactor = useHipsRatio
    ? options.characterHipsHeight! / options.animationHipsHeight!
    : options.characterHeight / safeAnimHeight;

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
      const ws = options.pairedWorldToLocalScale ?? 1.0;
      const refAnimHips = options.animationHipsHeight ?? safeAnimHeight * 0.55;
      for (let i = 0; i < track.values.length; i += 3) {
        const rawX = track.values[i];
        const rawY = track.values[i + 1];
        const rawZ = track.values[i + 2];

        let scaledY = rawY * hipsScaleFactor;
        if (rootMotionMode === 'paired_local') {
          const airAlpha = Math.max(
            0,
            Math.min(1, (rawY - refAnimHips * 1.05) / Math.max(0.01, refAnimHips * 0.25))
          );
          const groundY = rawY * hipsScaleFactor;
          const airY = rawY * ws;
          scaledY = groundY * (1 - airAlpha) + airY * airAlpha;
        }
        if (options.minHipsLocalY !== undefined) {
          scaledY = Math.max(options.minHipsLocalY, scaledY);
        }

        if (rootMotionMode === 'in_place') {
          track.values[i] = 0;
          track.values[i + 1] = scaledY;
          track.values[i + 2] = 0;
        } else if (rootMotionMode === 'paired_local') {
          const px = rawX * ws;
          const pz = rawZ * ws;
          track.values[i] = Math.max(-maxDrift * ws, Math.min(maxDrift * ws, px));
          track.values[i + 1] = scaledY;
          track.values[i + 2] = Math.max(-maxDrift * ws, Math.min(maxDrift * ws, pz));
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

  let adaptedClip = new THREE.AnimationClip(
    sourceClip.name,
    Math.max(0.05, endSec - startSec),
    adaptedTracks
  );

  if (options.sourceRestPose && options.targetRestPose) {
    adaptedClip = retargetClipBindPose(
      adaptedClip,
      options.sourceRestPose,
      options.targetRestPose
    ).clip;
  }

  return {
    clip: adaptedClip,
    stats: {
      originalTrackCount: sourceClip.tracks.length,
      keptTrackCount: adaptedClip.tracks.length,
      removedPositionTracks,
      removedScaleTracks,
      removedReferenceTracks,
      hipsScaleFactor,
      hasHipsPositionTrack,
    },
  };
}

export type FloorProbeKind = 'foot' | 'body';

export interface BoneFloorProbe {
  bone: THREE.Object3D;
  radiusMeters: number;
  name?: string;
  kind?: FloorProbeKind;
  calibratedFromBindPose?: boolean;
}

const FOOT_PROBE_NAMES = new Set<string>([
  'mixamorigLeftToe_End',
  'mixamorigRightToe_End',
  'mixamorigLeftToeBase',
  'mixamorigRightToeBase',
  'mixamorigLeftFoot',
  'mixamorigRightFoot',
]);

const DEFAULT_FLOOR_BONE_RADII: Array<[string, number, FloorProbeKind]> = [
  ['mixamorigLeftToe_End', 0.022, 'foot'],
  ['mixamorigRightToe_End', 0.022, 'foot'],
  ['mixamorigLeftToeBase', 0.052, 'foot'],
  ['mixamorigRightToeBase', 0.052, 'foot'],
  ['mixamorigLeftFoot', 0.095, 'foot'],
  ['mixamorigRightFoot', 0.095, 'foot'],
  ['mixamorigLeftLeg', 0.075, 'body'],
  ['mixamorigRightLeg', 0.075, 'body'],
  ['mixamorigHips', 0.135, 'body'],
  ['mixamorigSpine2', 0.135, 'body'],
  ['mixamorigHead', 0.115, 'body'],
  ['mixamorigLeftShoulder', 0.095, 'body'],
  ['mixamorigRightShoulder', 0.095, 'body'],
  ['mixamorigLeftHand', 0.045, 'body'],
  ['mixamorigRightHand', 0.045, 'body'],
];

/**
 * Collects standard floor probes using default radii (scaled optionally by targetHeightMeters).
 */
export function collectFloorProbes(
  root: THREE.Object3D,
  targetHeightMeters: number = 1.88
): BoneFloorProbe[] {
  const heightRatio = Math.max(0.72, Math.min(1.25, targetHeightMeters / 1.88));
  const probes: BoneFloorProbe[] = [];
  for (const [name, defaultRadius, kind] of DEFAULT_FLOOR_BONE_RADII) {
    const bone = root.getObjectByName(name);
    if (bone) {
      probes.push({
        bone,
        name,
        kind,
        radiusMeters: defaultRadius * heightRatio,
        calibratedFromBindPose: false,
      });
    }
  }
  return probes;
}

const _probeVec = new THREE.Vector3();
const _bindBox = new THREE.Box3();

/**
 * Calibrates exact per-character foot and body floor probes directly from the model's
 * scaled bind-pose geometry so foot soles align to 0.000m on the ring mat regardless of
 * wrestler height (1.58m high-flyer to 2.05m giant) or boot/shoe thickness.
 *
 * Call BEFORE playing any animation clips, right after scaling/placing `modelRoot` inside `actorRoot`.
 */
export function calibrateFloorProbesFromBindPose(
  actorRoot: THREE.Object3D,
  modelRoot: THREE.Object3D,
  targetHeightMeters: number = 1.88
): BoneFloorProbe[] {
  actorRoot.updateMatrixWorld(true);
  _bindBox.setFromObject(modelRoot);
  const bindMinY = Number.isFinite(_bindBox.min.y) ? _bindBox.min.y : actorRoot.position.y;
  const heightRatio = Math.max(0.72, Math.min(1.25, targetHeightMeters / 1.88));

  const probes: BoneFloorProbe[] = [];
  for (const [name, defaultRadius, kind] of DEFAULT_FLOOR_BONE_RADII) {
    const bone = actorRoot.getObjectByName(name);
    if (!bone) continue;

    bone.getWorldPosition(_probeVec);
    if (FOOT_PROBE_NAMES.has(name)) {
      const exactOffset = _probeVec.y - bindMinY;
      // Guard against degenerate or inverted foot bone data while preserving millimeter accuracy
      const calibratedRadius =
        Number.isFinite(exactOffset) && exactOffset >= 0.005 && exactOffset <= 0.24
          ? exactOffset
          : defaultRadius * heightRatio;
      probes.push({
        bone,
        name,
        kind: 'foot',
        radiusMeters: calibratedRadius,
        calibratedFromBindPose: true,
      });
    } else {
      probes.push({
        bone,
        name,
        kind,
        radiusMeters: defaultRadius * heightRatio,
        calibratedFromBindPose: true,
      });
    }
  }
  return probes;
}

export interface GroundActorOptions {
  /**
   * 'grounded': locks lowest calibrated foot/body probe onto `matY` (prevents both sinking & unintended floating).
   * 'airborne': preserves intentional vertical lift above `matY` while enforcing a strict floor penetration guard (`lowestY >= matY`).
   */
  mode?: 'grounded' | 'airborne';
  /**
   * Optional blending alpha (0..1) for smooth landing/transition damping when lowering an actor down to the mat.
   * Upward floor-penetration corrections are ALWAYS applied immediately (1.0) so feet never clip through the mat.
   */
  downwardBlendAlpha?: number;
}

export interface GroundActorResult {
  lowestYBefore: number;
  lowestFootYBefore: number;
  lowestYAfter: number;
  lowestFootYAfter: number;
  appliedOffsetY: number;
  isGroundedContact: boolean;
}

/**
 * Measures the lowest world-space contact point across foot and body probes without mutating transforms.
 */
export function measureActorFloorContact(
  actorRoot: THREE.Object3D,
  probes: BoneFloorProbe[]
): { lowestY: number; lowestFootY: number } {
  actorRoot.updateMatrixWorld(true);
  let lowestY = Infinity;
  let lowestFootY = Infinity;
  for (let i = 0; i < probes.length; i++) {
    const p = probes[i];
    p.bone.getWorldPosition(_probeVec);
    const bottom = _probeVec.y - p.radiusMeters;
    if (bottom < lowestY) lowestY = bottom;
    if ((p.kind === 'foot' || (p.name && FOOT_PROBE_NAMES.has(p.name))) && bottom < lowestFootY) {
      lowestFootY = bottom;
    }
  }
  if (!Number.isFinite(lowestFootY)) {
    lowestFootY = lowestY;
  }
  return { lowestY, lowestFootY };
}

/**
 * Grounds `actorRoot.position.y` relative to the authoritative surface `matY`:
 * - In `grounded` mode (default): locks the lowest foot/body probe cleanly onto `matY`,
 *   preventing both floating above the canvas and sinking through the mat during knockdowns/grapples.
 * - In `airborne` mode: preserves genuine jump/lift/aerial elevation while strictly blocking mat penetration.
 */
export function groundActorToRingMat(
  actorRoot: THREE.Object3D,
  probes: BoneFloorProbe[],
  matY: number = RING_MAT_Y,
  options?: GroundActorOptions
): GroundActorResult {
  if (probes.length === 0) {
    return {
      lowestYBefore: matY,
      lowestFootYBefore: matY,
      lowestYAfter: matY,
      lowestFootYAfter: matY,
      appliedOffsetY: 0,
      isGroundedContact: true,
    };
  }

  const { lowestY, lowestFootY } = measureActorFloorContact(actorRoot, probes);
  if (!Number.isFinite(lowestY)) {
    return {
      lowestYBefore: matY,
      lowestFootYBefore: matY,
      lowestYAfter: matY,
      lowestFootYAfter: matY,
      appliedOffsetY: 0,
      isGroundedContact: true,
    };
  }

  const mode = options?.mode ?? 'grounded';
  const rawOffset = matY - lowestY;
  let appliedOffsetY = 0;

  if (mode === 'airborne') {
    // Allow intentional airborne lift above the mat, but NEVER allow sinking below matY
    appliedOffsetY = rawOffset > 0 ? rawOffset : 0;
  } else {
    // Grounded: always push out of mat immediately; optionally damp downward settling on landing
    if (rawOffset >= 0) {
      appliedOffsetY = rawOffset;
    } else {
      const alpha = options?.downwardBlendAlpha ?? 1;
      appliedOffsetY = rawOffset * Math.max(0.05, Math.min(1, alpha));
    }
  }

  if (Math.abs(appliedOffsetY) > 1e-6) {
    actorRoot.position.y += appliedOffsetY;
    actorRoot.updateMatrixWorld(true);
  }

  const lowestYAfter = lowestY + appliedOffsetY;
  const lowestFootYAfter = lowestFootY + appliedOffsetY;
  const isGroundedContact = lowestYAfter <= matY + 0.025;

  return {
    lowestYBefore: lowestY,
    lowestFootYBefore: lowestFootY,
    lowestYAfter,
    lowestFootYAfter,
    appliedOffsetY,
    isGroundedContact,
  };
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
