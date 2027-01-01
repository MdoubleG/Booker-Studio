import * as THREE from 'three';
import { AssetLoaderManager } from './assetLoader';
import { adaptMixamoClip } from './mixamoClipAdapter';
import type { WrestlerModelClipSpec } from './wrestlerModelRegistry';

interface CachedRawClipPack {
  clips: THREE.AnimationClip[];
  rigHeight: number;
}

const rawClipCache = new Map<string, Promise<CachedRawClipPack | null>>();
const adaptedClipCache = new Map<string, THREE.AnimationClip>();

function measureRigHeight(obj: THREE.Object3D): number {
  obj.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(obj);
  const size = new THREE.Vector3();
  box.getSize(size);
  if (size.y >= 0.45) {
    return size.y;
  }

  // Skeleton-only GLB animation pack (no full character mesh): measure world bone span
  let minY = Infinity;
  let maxY = -Infinity;
  const tmp = new THREE.Vector3();
  obj.traverse((child) => {
    if ((child as THREE.Bone).isBone || child.name.startsWith('mixamorig')) {
      child.getWorldPosition(tmp);
      if (Number.isFinite(tmp.y)) {
        if (tmp.y < minY) minY = tmp.y;
        if (tmp.y > maxY) maxY = tmp.y;
      }
    }
  });
  if (Number.isFinite(minY) && Number.isFinite(maxY) && maxY - minY >= 0.45) {
    // Head bone sits slightly below crown (~92% of standing height)
    return (maxY - minY) * 1.09;
  }
  return 1.91;
}

/**
 * Extracts and caches ONLY the AnimationClips + rigHeight from an FBX/GLB animation file
 * (including multi-clip GLB animation packs), immediately disposing embedded mesh
 * geometries/materials so repeated wrestlers never retain duplicate multi-MB meshes in memory.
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

      const rigHeight = measureRigHeight(obj);
      const clips = (obj.animations ?? []).map((c) => c.clone());

      // Release cloned mesh geometries/materials — only the AnimationClips & rigHeight are retained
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
      return { clips, rigHeight };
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
): Promise<{ clip: THREE.AnimationClip; rigHeight: number } | null> {
  const pack = await loadAnimationClipPack(sourceUrl);
  if (!pack || pack.clips.length === 0) return null;
  if (clipName) {
    const exact =
      pack.clips.find((c) => c.name === clipName) ??
      pack.clips.find((c) => c.name.startsWith(clipName));
    if (exact) {
      return { clip: exact, rigHeight: pack.rigHeight };
    }
    return null;
  }
  return { clip: pack.clips[0], rigHeight: pack.rigHeight };
}

/**
 * Returns a cached, height-scaled, ring-safe AnimationClip adapted for a target character rig.
 */
export async function loadAdaptedClip(
  spec: WrestlerModelClipSpec,
  characterHeight: number,
  hipsBoneName = 'mixamorigHips'
): Promise<THREE.AnimationClip | null> {
  const cacheKey = `${spec.id}|${spec.sourceUrl}|${spec.clipName ?? ''}|${characterHeight.toFixed(3)}|${hipsBoneName}`;
  const existing = adaptedClipCache.get(cacheKey);
  if (existing) return existing;

  const raw = await loadAnimationClipOnly(spec.sourceUrl, spec.clipName);
  if (!raw) return null;

  const adapted = adaptMixamoClip(raw.clip, {
    characterHeight,
    animationRigHeight: raw.rigHeight,
    hipsBoneName,
    rootMotionMode: 'in_place',
    trimStartSec: spec.trimStartSec,
    trimEndSec: spec.trimEndSec,
    stripMissingReferenceTracks: true,
    minHipsLocalY: -0.05,
  });

  adaptedClipCache.set(cacheKey, adapted.clip);
  return adapted.clip;
}

export function clearAnimationClipCache(): void {
  rawClipCache.clear();
  adaptedClipCache.clear();
}
