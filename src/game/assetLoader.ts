import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';

export interface AssetDiagnosticInfo {
  name: string;
  type: string;
  meshCount: number;
  skinnedMeshCount: number;
  boneCount: number;
  animationClipCount: number;
  animationClipNames: string[];
  skeletonRoots: string[];
  warnings: string[];
}

export class AssetLoaderManager {
  private static gltfLoader = new GLTFLoader();
  private static fbxLoader = new FBXLoader();
  private static cache = new Map<string, Promise<any>>();
  private static fbxWarnSuppressDepth = 0;
  private static origConsoleWarn: typeof console.warn | null = null;

  private static pushFbxWarnFilter(): void {
    if (this.fbxWarnSuppressDepth === 0) {
      const orig = console.warn.bind(console);
      this.origConsoleWarn = orig;
      console.warn = (...args: unknown[]) => {
        if (
          typeof args[0] === 'string' &&
          args[0].includes('THREE.FBXLoader: Vertex has more than 4 skinning weights')
        ) {
          return;
        }
        orig(...args);
      };
    }
    this.fbxWarnSuppressDepth++;
  }

  private static popFbxWarnFilter(): void {
    this.fbxWarnSuppressDepth = Math.max(0, this.fbxWarnSuppressDepth - 1);
    if (this.fbxWarnSuppressDepth === 0 && this.origConsoleWarn) {
      console.warn = this.origConsoleWarn;
      this.origConsoleWarn = null;
    }
  }

  /**
   * Loads a GLB/GLTF model with caching, progress tracking, and error handling.
   */
  public static async loadGlb(
    url: string,
    onProgress?: (progress: ProgressEvent<EventTarget>) => void
  ): Promise<THREE.Group> {
    if (this.cache.has(url)) {
      const cached = await this.cache.get(url);
      const source = cached.scene ? cached.scene : cached;
      const cloned = SkeletonUtils.clone(source) as THREE.Group;
      cloned.animations = cached.animations ? cached.animations.map((c: THREE.AnimationClip) => c.clone()) : [];
      return cloned;
    }

    const promise = new Promise<any>((resolve, reject) => {
      this.gltfLoader.load(
        url,
        (gltf) => {
          resolve(gltf);
        },
        (progress) => {
          if (onProgress) onProgress(progress);
        },
        (error) => {
          console.error(`[AssetLoader] Failed to load GLB from ${url}:`, error);
          reject(error);
        }
      );
    });

    this.cache.set(url, promise);
    const gltf = await promise;
    const source = gltf.scene ? gltf.scene : gltf;
    const cloned = SkeletonUtils.clone(source) as THREE.Group;
    cloned.animations = gltf.animations ? gltf.animations.map((c: THREE.AnimationClip) => c.clone()) : [];
    return cloned;
  }

  /**
   * Loads an FBX model/animation with caching, progress tracking, and error handling.
   */
  public static async loadFbx(
    url: string,
    onProgress?: (progress: ProgressEvent<EventTarget>) => void
  ): Promise<THREE.Group> {
    if (this.cache.has(url)) {
      const cached = await this.cache.get(url);
      const cloned = SkeletonUtils.clone(cached) as THREE.Group;
      cloned.animations = cached.animations ? cached.animations.map((c: THREE.AnimationClip) => c.clone()) : [];
      return cloned;
    }

    const promise = new Promise<THREE.Group>((resolve, reject) => {
      this.pushFbxWarnFilter();
      this.fbxLoader.load(
        url,
        (object) => {
          this.popFbxWarnFilter();
          resolve(object);
        },
        (progress) => {
          if (onProgress) onProgress(progress);
        },
        (error) => {
          this.popFbxWarnFilter();
          console.error(`[AssetLoader] Failed to load FBX from ${url}:`, error);
          reject(error);
        }
      );
    });

    this.cache.set(url, promise);
    const object = await promise;
    const cloned = SkeletonUtils.clone(object) as THREE.Group;
    cloned.animations = object.animations ? object.animations.map((c) => c.clone()) : [];
    return cloned;
  }

  /**
   * Inspects skeletons, bone hierarchies, rigs, and animation clips of a loaded 3D asset
   * to diagnose potential compatibility issues between FBX animations and GLB models.
   */
  public static inspectAsset(object: THREE.Object3D, assetName: string): AssetDiagnosticInfo {
    let meshCount = 0;
    let skinnedMeshCount = 0;
    const bones = new Set<string>();
    const skeletonRoots: string[] = [];
    const warnings: string[] = [];

    object.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        meshCount++;
      }
      if ((child as THREE.SkinnedMesh).isSkinnedMesh) {
        skinnedMeshCount++;
        const skinned = child as THREE.SkinnedMesh;
        if (skinned.skeleton) {
          skinned.skeleton.bones.forEach((b) => bones.add(b.name || b.uuid));
        }
      }
      if ((child as THREE.Bone).isBone) {
        bones.add((child as THREE.Bone).name || child.uuid);
      }
      if (child.type === 'Skeleton' || (child as any).isSkeleton) {
        if ((child as any).name) {
          skeletonRoots.push((child as any).name);
        }
      }
    });

    const animations: THREE.AnimationClip[] = (object as any).animations || [];
    const animationClipNames = animations.map((clip) => clip.name);

    // Compatibility checks
    if (skinnedMeshCount > 0 && bones.size === 0) {
      warnings.push(`Asset "${assetName}" has SkinnedMeshes but zero detected bones. Rig may be unweighted.`);
    }
    if (animations.length > 0 && bones.size === 0) {
      warnings.push(`Asset "${assetName}" contains ${animations.length} animation clips but no bone hierarchy was found.`);
    }

    return {
      name: assetName,
      type: object.type,
      meshCount,
      skinnedMeshCount,
      boneCount: bones.size,
      animationClipCount: animations.length,
      animationClipNames,
      skeletonRoots,
      warnings,
    };
  }

  /**
   * Clears the asset cache.
   */
  public static clearCache(): void {
    this.cache.clear();
  }
}
