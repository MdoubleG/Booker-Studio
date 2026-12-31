import * as THREE from 'three';
import { AssetLoaderManager } from './assetLoader';
import { adaptMixamoClip } from './mixamoClipAdapter';
import type { WrestlerModelClipSpec } from './wrestlerModelRegistry';

interface CachedRawClip {
  clip: THREE.AnimationClip;
  rigHeight: number;
}

const rawClipCache = new Map<string, Promise<CachedRawClip | null>>();
const adaptedClipCache = new Map<string, THREE.AnimationClip>();

/**
 * Extracts and caches ONLY the AnimationClip + rigHeight from an FBX/GLB animation file,
 * immediately disposing embedded mesh geometries/materials so repeated wrestlers never
 * retain duplicate multi-MB animation meshes in memory.
 */
export async function loadAnimationClipOnly(sourceUrl: string): Promise<CachedRawClip | null> {
  if (rawClipCache.has(sourceUrl)) {
    return rawClipCache.get(sourceUrl)!;
  }

  const promise = (async (): Promise<CachedRawClip | null> => {
    try {
      const isGlb = sourceUrl.toLowerCase().endsWith('.glb') || sourceUrl.toLowerCase().endsWith('.gltf');
      const obj = isGlb
        ? await AssetLoaderManager.loadGlb(sourceUrl)
        : await AssetLoaderManager.loadFbx(sourceUrl);

      obj.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(obj);
      const size = new THREE.Vector3();
      box.getSize(size);
      const rigHeight = Math.max(0.1, size.y);
      const sourceClip = obj.animations?.[0] ? obj.animations[0].clone() : null;

      // Release cloned mesh geometries/materials — only the AnimationClip & rigHeight are retained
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

      if (!sourceClip) return null;
      return { clip: sourceClip, rigHeight };
    } catch (err) {
      console.warn(`[AnimationClipCache] Failed to load animation clip from ${sourceUrl}:`, err);
      return null;
    }
  })();

  rawClipCache.set(sourceUrl, promise);
  return promise;
}

/**
 * Returns a cached, height-scaled, ring-safe AnimationClip adapted for a target character rig.
 */
export async function loadAdaptedClip(
  spec: WrestlerModelClipSpec,
  characterHeight: number,
  hipsBoneName = 'mixamorigHips'
): Promise<THREE.AnimationClip | null> {
  const cacheKey = `${spec.id}|${spec.sourceUrl}|${characterHeight.toFixed(3)}|${hipsBoneName}`;
  const existing = adaptedClipCache.get(cacheKey);
  if (existing) return existing;

  const raw = await loadAnimationClipOnly(spec.sourceUrl);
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
