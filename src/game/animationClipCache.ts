import * as THREE from 'three';
import { AssetLoaderManager } from './assetLoader';
import {
  adaptMixamoClip,
  extractSkeletonRestPose,
  SkeletonRestPose,
} from './mixamoClipAdapter';
import type { WrestlerModelClipSpec } from './wrestlerModelRegistry';

interface CachedRawClipPack {
  clips: THREE.AnimationClip[];
  rigHeight: number;
  hipsHeight: number | null;
  restPose: SkeletonRestPose;
}

const rawClipCache = new Map<string, Promise<CachedRawClipPack | null>>();
const adaptedClipCache = new Map<string, THREE.AnimationClip>();

function measureRigMetrics(
  obj: THREE.Object3D,
  hipsBoneName = 'mixamorigHips'
): { rigHeight: number; hipsHeight: number | null } {
  obj.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(obj);
  const size = new THREE.Vector3();
  box.getSize(size);

  let minY = Number.isFinite(box.min.y) ? box.min.y : Infinity;
  let rigHeight = size.y >= 0.45 ? size.y : 0;

  if (rigHeight < 0.45) {
    // Skeleton-only GLB animation pack (no full character mesh): measure world bone span
    let boneMinY = Infinity;
    let boneMaxY = -Infinity;
    const tmp = new THREE.Vector3();
    obj.traverse((child) => {
      if ((child as THREE.Bone).isBone || child.name.startsWith('mixamorig')) {
        child.getWorldPosition(tmp);
        if (Number.isFinite(tmp.y)) {
          if (tmp.y < boneMinY) boneMinY = tmp.y;
          if (tmp.y > boneMaxY) boneMaxY = tmp.y;
        }
      }
    });
    if (Number.isFinite(boneMinY) && Number.isFinite(boneMaxY) && boneMaxY - boneMinY >= 0.45) {
      minY = boneMinY;
      // Head bone sits slightly below crown (~92% of standing height)
      rigHeight = (boneMaxY - boneMinY) * 1.09;
    } else {
      minY = 0;
      rigHeight = 1.91;
    }
  }

  let hipsHeight: number | null = null;
  const hipsBone = obj.getObjectByName(hipsBoneName);
  if (hipsBone) {
    const tmp = new THREE.Vector3();
    hipsBone.getWorldPosition(tmp);
    const delta = tmp.y - (Number.isFinite(minY) ? minY : 0);
    if (Number.isFinite(delta) && delta > rigHeight * 0.25 && delta < rigHeight * 0.75) {
      hipsHeight = delta;
    }
  }

  return { rigHeight, hipsHeight };
}

/**
 * Extracts and caches ONLY the AnimationClips + rigHeight/hipsHeight + bind-pose rest orientations
 * from an FBX/GLB animation file (including multi-clip GLB animation packs), immediately disposing
 * embedded mesh geometries/materials so repeated wrestlers never retain duplicate multi-MB meshes in memory.
 */
export async function loadAnimationClipPack(sourceUrl: string): Promise<CachedRawClipPack | null> {
  if (rawClipCache.has(sourceUrl)) {
    return rawClipCache.get(sourceUrl)!;
  }

  const promise = (async (): Promise<CachedRawClipPack | null> => {
    try {
      const isGlb = sourceUrl.toLowerCase().endsWith('.glb') || sourceUrl.toLowerCase().endsWith('.gltf');
      const obj = isGlb
        ? await AssetLoaderManager.loadGlb(sourceUrl)
        : await AssetLoaderManager.loadFbx(sourceUrl);

      const { rigHeight, hipsHeight } = measureRigMetrics(obj);
      const restPose = extractSkeletonRestPose(obj);
      const clips = (obj.animations ?? []).map((c) => c.clone());

      // Release cloned mesh geometries/materials — only the AnimationClips & metrics are retained
      obj.traverse((child) => {
        const mesh = child as THREE.Mesh;
        if (mesh.isMesh) {
          mesh.geometry?.dispose?.();
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          for (const m of mats) {
            m?.dispose?.();
          }
        }
      });

      if (clips.length === 0) return null;
      return { clips, rigHeight, hipsHeight, restPose };
    } catch (err) {
      console.warn(`[AnimationClipCache] Failed to load animation clip from ${sourceUrl}:`, err);
      return null;
    }
  })();

  rawClipCache.set(sourceUrl, promise);
  return promise;
}

export async function loadAnimationClipOnly(
  sourceUrl: string,
  clipName?: string
): Promise<{
  clip: THREE.AnimationClip;
  rigHeight: number;
  hipsHeight: number | null;
  restPose: SkeletonRestPose;
} | null> {
  const pack = await loadAnimationClipPack(sourceUrl);
  if (!pack || pack.clips.length === 0) return null;
  if (clipName) {
    const exact =
      pack.clips.find((c) => c.name === clipName) ??
      pack.clips.find((c) => c.name.startsWith(clipName));
    if (exact) {
      return {
        clip: exact,
        rigHeight: pack.rigHeight,
        hipsHeight: pack.hipsHeight,
        restPose: pack.restPose,
      };
    }
    return null;
  }
  return {
    clip: pack.clips[0],
    rigHeight: pack.rigHeight,
    hipsHeight: pack.hipsHeight,
    restPose: pack.restPose,
  };
}

/**
 * Returns a cached, height/pelvis-scaled, bind-pose-retargeted, ring-safe AnimationClip
 * adapted for a target character rig.
 */
export async function loadAdaptedClip(
  spec: WrestlerModelClipSpec,
  characterHeight: number,
  hipsBoneName = 'mixamorigHips',
  characterHipsHeight?: number,
  targetRestPose?: SkeletonRestPose,
  pairedWorldToLocalScale?: number
): Promise<THREE.AnimationClip | null> {
  const hipsKey = characterHipsHeight !== undefined ? characterHipsHeight.toFixed(3) : 'auto';
  const mode = spec.rootMotionMode ?? 'in_place';
  const rigSig = targetRestPose?.signature ?? 'raw';
  const wsKey = mode === 'paired_local' ? (pairedWorldToLocalScale ?? 1).toFixed(4) : 'std';
  const cacheKey = `${spec.id}|${spec.sourceUrl}|${spec.clipName ?? ''}|${characterHeight.toFixed(3)}|${hipsKey}|${hipsBoneName}|${mode}|${rigSig}|${wsKey}`;
  const existing = adaptedClipCache.get(cacheKey);
  if (existing) return existing;

  const raw = await loadAnimationClipOnly(spec.sourceUrl, spec.clipName);
  if (!raw) return null;

  const refHips = characterHipsHeight ?? characterHeight * 0.52;
  const adapted = adaptMixamoClip(raw.clip, {
    characterHeight,
    animationRigHeight: raw.rigHeight,
    characterHipsHeight: characterHipsHeight,
    animationHipsHeight: raw.hipsHeight ?? undefined,
    sourceRestPose: targetRestPose ? raw.restPose : undefined,
    targetRestPose,
    hipsBoneName,
    rootMotionMode: mode,
    pairedWorldToLocalScale,
    trimStartSec: spec.trimStartSec,
    trimEndSec: spec.trimEndSec,
    stripMissingReferenceTracks: true,
    minHipsLocalY: mode === 'paired_local' ? 0.02 : Math.max(0.02, refHips * 0.04),
  });

  adaptedClipCache.set(cacheKey, adapted.clip);
  return adapted.clip;
}

export function clearAnimationClipCache(): void {
  rawClipCache.clear();
  adaptedClipCache.clear();
}
