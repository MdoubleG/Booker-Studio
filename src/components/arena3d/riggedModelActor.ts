import * as THREE from 'three';
import { ActorTargetState, RING_MAT_Y } from '../../game/arena3dDirector';
import { loadAdaptedClip } from '../../game/animationClipCache';
import { AssetLoaderManager } from '../../game/assetLoader';
import { mapPoseToAnimSelection, MatchAnimContext } from '../../game/matchInteraction';
import {
  BoneFloorProbe,
  clampInsideRing,
  collectFloorProbes,
  groundActorToRingMat,
  RING_SAFE_HALF_EXTENT,
} from '../../game/mixamoClipAdapter';
import {
  WrestlerAnimationController,
  WrestlerAnimState,
} from '../../game/wrestlerAnimationController';
import { resolveWrestlerClips, WrestlerModelSpec } from '../../game/wrestlerModelRegistry';

export interface RiggedModelActor {
  wrestlerId: string;
  spec: WrestlerModelSpec;
  root: THREE.Group;
  modelRoot: THREE.Group;
  mixer: THREE.AnimationMixer;
  controller: WrestlerAnimationController;
  floorProbes: BoneFloorProbe[];
  lastAnimState: WrestlerAnimState | null;
  lastAnimClipId: string | null;
  boneCount: number;
  skinnedMeshCount: number;
  hasTextures: boolean;
  shadowMesh: THREE.Mesh;
  shadowMat: THREE.MeshBasicMaterial;
  shadowGeo: THREE.PlaneGeometry;
}

const _hipsTmp = new THREE.Vector3();

/**
 * Loads a rigged GLB/FBX wrestler model via AssetLoaderManager, preserves embedded
 * textures/materials, binds the reusable WrestlerAnimationController, and prepares
 * floor probes for ring grounding.
 *
 * Returns null if the asset fails to load or contains no skeleton so callers can
 * fall back cleanly to procedural SkinnedMesh humanoids.
 */
export async function loadRiggedModelActor(
  spec: WrestlerModelSpec,
  contactShadowTex: THREE.Texture,
  isSoftwareGl: boolean
): Promise<RiggedModelActor | null> {
  try {
    const model =
      spec.format === 'glb'
        ? await AssetLoaderManager.loadGlb(spec.modelUrl)
        : await AssetLoaderManager.loadFbx(spec.modelUrl);

    const diag = AssetLoaderManager.inspectAsset(model, spec.displayName);
    if (diag.skinnedMeshCount === 0 || diag.boneCount === 0) {
      console.warn(
        `[RiggedModelActor] "${spec.displayName}" has no skeleton (${diag.skinnedMeshCount} SkinnedMeshes, ${diag.boneCount} bones). Falling back to procedural rig.`
      );
      return null;
    }

    model.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(model);
    const size = new THREE.Vector3();
    box.getSize(size);
    const rawHeight = Math.max(0.1, size.y);
    const scale = spec.targetHeightMeters / rawHeight;
    model.scale.setScalar(scale);
    model.position.set(0, -box.min.y * scale, 0);
    if (spec.yawOffsetRad) {
      model.rotation.y = spec.yawOffsetRad;
    }

    // Preserve all original textures/materials while ensuring shadows & culling are safe
    let hasTextures = false;
    model.traverse((child) => {
      const mesh = child as THREE.Mesh;
      if (mesh.isMesh) {
        mesh.castShadow = !isSoftwareGl;
        mesh.receiveShadow = true;
        mesh.frustumCulled = false;
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        for (const m of mats) {
          if (m && 'map' in m && (m as THREE.MeshStandardMaterial).map) {
            hasTextures = true;
          }
        }
      }
    });

    const root = new THREE.Group();
    root.name = `rigged_actor_${spec.wrestlerId}`;
    root.position.set(0, RING_MAT_Y, 0);
    root.add(model);

    const shadowGeo = new THREE.PlaneGeometry(1.05, 1.05);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
    });
    const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
    shadowMesh.rotation.x = -Math.PI / 2;
    shadowMesh.position.set(0, RING_MAT_Y + 0.008, 0);

    const mixer = new THREE.AnimationMixer(model);
    const controller = new WrestlerAnimationController(mixer);
    const hipsBoneName = spec.hipsBoneName ?? 'mixamorigHips';

    const clipSpecs = resolveWrestlerClips(spec);
    await Promise.all(
      clipSpecs.map(async (cs) => {
        const adapted = await loadAdaptedClip(cs, rawHeight, hipsBoneName);
        if (adapted) {
          controller.registerClip({
            id: cs.id,
            state: cs.state,
            label: cs.label,
            clip: adapted,
            loop: cs.loop,
            returnToState: cs.returnToState,
          });
        }
      })
    );

    controller.playState('stance', 0, { crossfadeSec: 0 });
    const initialSnap = controller.getSnapshot();
    const floorProbes = collectFloorProbes(root);

    return {
      wrestlerId: spec.wrestlerId,
      spec,
      root,
      modelRoot: model,
      mixer,
      controller,
      floorProbes,
      lastAnimState: initialSnap.activeState,
      lastAnimClipId: initialSnap.activeClipId,
      boneCount: diag.boneCount,
      skinnedMeshCount: diag.skinnedMeshCount,
      hasTextures,
      shadowMesh,
      shadowMat,
      shadowGeo,
    };
  } catch (err) {
    console.warn(`[RiggedModelActor] Failed to load "${spec.displayName}" (${spec.modelUrl}):`, err);
    return null;
  }
}

export function updateRiggedModelActor(
  actor: RiggedModelActor,
  target: ActorTargetState,
  dt: number,
  animCtx?: MatchAnimContext
): void {
  if (animCtx?.tempoScale !== undefined) {
    actor.controller.setTimeScale(animCtx.tempoScale);
  }
  if (animCtx?.fatigue01 !== undefined) {
    actor.controller.setExhaustion(animCtx.fatigue01);
  }
  const selection = mapPoseToAnimSelection(target.pose, animCtx);
  if (selection.preferredClipId !== actor.lastAnimClipId || selection.state !== actor.lastAnimState) {
    const force = selection.state === 'victory' || selection.state === 'defeat';
    const playedPreferred = actor.controller.playClip(selection.preferredClipId, { forceRestart: force });
    if (!playedPreferred) {
      actor.controller.playState(selection.state, selection.variantIndex, { forceRestart: force });
    }
    const snap = actor.controller.getSnapshot();
    actor.lastAnimState = snap.activeState;
    actor.lastAnimClipId = snap.activeClipId;
  }
  actor.controller.update(dt);

  const clamped = clampInsideRing(target.position.x, target.position.z, RING_SAFE_HALF_EXTENT);
  const posX = target.position.z > RING_SAFE_HALF_EXTENT + 0.6 ? target.position.x : clamped.x;
  const posZ = target.position.z > RING_SAFE_HALF_EXTENT + 0.6 ? target.position.z : clamped.z;
  // Director already emits world-space Y (includes RING_MAT_Y when standing on the mat).
  const targetY = target.position.y;

  // Smooth positional & rotational damping prevents abrupt snapping between match beats
  const posAlpha = dt > 0 ? 1 - Math.exp(-14 * dt) : 1;
  const distSq =
    (posX - actor.root.position.x) ** 2 +
    (posZ - actor.root.position.z) ** 2;
  if (distSq > 9.0) {
    // Large scene jump (e.g. ramp -> ring transition): snap cleanly
    actor.root.position.set(posX, targetY, posZ);
    actor.root.rotation.y = target.yaw;
  } else {
    actor.root.position.x = THREE.MathUtils.lerp(actor.root.position.x, posX, posAlpha);
    actor.root.position.y = THREE.MathUtils.lerp(actor.root.position.y, targetY, posAlpha);
    actor.root.position.z = THREE.MathUtils.lerp(actor.root.position.z, posZ, posAlpha);
    // Shortest-angle yaw damping
    let dYaw = target.yaw - actor.root.rotation.y;
    while (dYaw > Math.PI) dYaw -= Math.PI * 2;
    while (dYaw < -Math.PI) dYaw += Math.PI * 2;
    actor.root.rotation.y += dYaw * posAlpha;
  }

  if (actor.floorProbes.length > 0) {
    groundActorToRingMat(actor.root, actor.floorProbes, actor.root.position.y);
  } else {
    actor.root.updateMatrixWorld(true);
  }

  const hipsBone = actor.root.getObjectByName(actor.spec.hipsBoneName ?? 'mixamorigHips');
  if (hipsBone) {
    hipsBone.getWorldPosition(_hipsTmp);
    actor.shadowMesh.position.set(_hipsTmp.x, RING_MAT_Y + 0.008, _hipsTmp.z);
  } else {
    actor.shadowMesh.position.set(posX, RING_MAT_Y + 0.008, posZ);
  }
}

export function disposeRiggedModelActor(actor: RiggedModelActor): void {
  actor.controller.dispose();
  actor.shadowGeo.dispose();
  actor.shadowMat.dispose();
  actor.root.parent?.remove(actor.root);
  actor.shadowMesh.parent?.remove(actor.shadowMesh);
}
