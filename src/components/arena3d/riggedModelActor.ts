import * as THREE from 'three';
import { ActorTargetState, RING_MAT_Y, WrestlerPoseId } from '../../game/arena3dDirector';
import { loadAdaptedClip } from '../../game/animationClipCache';
import { AssetLoaderManager } from '../../game/assetLoader';
import { mapPoseToAnimSelection, MatchAnimContext } from '../../game/matchInteraction';
import {
  BoneFloorProbe,
  calibrateFloorProbesFromBindPose,
  clampInsideRing,
  extractSkeletonRestPose,
  getArenaSurfaceY,
  groundActorToRingMat,
  isOnEntranceRampOrStage,
  RING_SAFE_HALF_EXTENT,
} from '../../game/mixamoClipAdapter';
import {
  WrestlerAnimationController,
  WrestlerAnimState,
} from '../../game/wrestlerAnimationController';
import { resolveWrestlerClips, WrestlerModelSpec } from '../../game/wrestlerModelRegistry';

const AIRBORNE_POSES = new Set<WrestlerPoseId>([
  'springboard',
  'lifted_victim',
  'cage_climb',
  'ladder_climb',
]);

const RAMP_MOVEMENT_POSES = new Set<WrestlerPoseId>([
  'walk_ramp',
  'cash_in_sprint',
]);

export interface RiggedGroundingDiag {
  surfaceY: number;
  lowestFootY: number;
  lowestBodyY: number;
  footClearance: number;
  isAirborne: boolean;
  appliedOffsetY: number;
}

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
  /** Un-offset logical target position damped smoothly from director targets (prevents grounding feedback loops). */
  logicalPos: THREE.Vector3;
  hasInitialPosition: boolean;
  wasAirborne: boolean;
  lastGrounding: RiggedGroundingDiag;
}

const _hipsTmp = new THREE.Vector3();

/**
 * Loads a rigged GLB/FBX wrestler model via AssetLoaderManager, preserves embedded
 * textures/materials, calibrates exact bind-pose floor probes, binds the reusable
 * WrestlerAnimationController, and prepares ring-surface grounding.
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

    // Measure raw pelvis height in model coordinates for anatomically exact clip scaling
    const hipsBoneName = spec.hipsBoneName ?? 'mixamorigHips';
    let rawHipsHeight: number | undefined;
    const rawHipsBone = model.getObjectByName(hipsBoneName);
    if (rawHipsBone) {
      rawHipsBone.getWorldPosition(_hipsTmp);
      const hDelta = _hipsTmp.y - box.min.y;
      if (Number.isFinite(hDelta) && hDelta > rawHeight * 0.25 && hDelta < rawHeight * 0.75) {
        rawHipsHeight = hDelta;
      }
    }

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

    // Calibrate exact per-character foot & body floor probes + bind-pose rest orientations BEFORE playing animations
    const floorProbes = calibrateFloorProbesFromBindPose(root, model, spec.targetHeightMeters);
    const targetRestPose = extractSkeletonRestPose(model);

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

    const validNodeNames = new Set<string>();
    model.traverse((obj) => {
      if (obj.name) validNodeNames.add(obj.name);
    });

    const mixer = new THREE.AnimationMixer(model);
    const controller = new WrestlerAnimationController(mixer);

    const clipSpecs = resolveWrestlerClips(spec);
    await Promise.all(
      clipSpecs.map(async (cs) => {
        const adapted = await loadAdaptedClip(
          cs,
          rawHeight,
          hipsBoneName,
          rawHipsHeight,
          targetRestPose,
          rawHeight / spec.targetHeightMeters
        );
        if (adapted) {
          const keptTracks = adapted.tracks.filter((track) => {
            const dotIdx = track.name.indexOf('.');
            const nodeName = dotIdx > 0 ? track.name.slice(0, dotIdx) : track.name;
            return validNodeNames.has(nodeName);
          });
          const cleanClip =
            keptTracks.length === adapted.tracks.length
              ? adapted
              : new THREE.AnimationClip(adapted.name, adapted.duration, keptTracks);
          controller.registerClip({
            id: cs.id,
            state: cs.state,
            label: cs.label,
            clip: cleanClip,
            loop: cs.loop,
            returnToState: cs.returnToState,
          });
        }
      })
    );

    controller.playState('stance', 0, { crossfadeSec: 0 });
    const initialSnap = controller.getSnapshot();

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
      logicalPos: new THREE.Vector3(0, RING_MAT_Y, 0),
      hasInitialPosition: false,
      wasAirborne: false,
      lastGrounding: {
        surfaceY: RING_MAT_Y,
        lowestFootY: RING_MAT_Y,
        lowestBodyY: RING_MAT_Y,
        footClearance: 0,
        isAirborne: false,
        appliedOffsetY: 0,
      },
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
  animCtx?: MatchAnimContext,
  currentMatSurfaceY: number = RING_MAT_Y,
  pairBaseOffsetY: number = 0
): void {
  const isPairedLocked = Boolean(target.pairedMoveClipId);
  if (isPairedLocked && target.pairedMoveClipId) {
    // Keep both rigs strictly frame-locked at 1.0x speed (ignore fatigue tempo drift during paired moves)
    actor.controller.setTimeScale(1.0);
    actor.controller.setExhaustion(0);
    if (actor.lastAnimClipId !== target.pairedMoveClipId) {
      const played = actor.controller.playClip(target.pairedMoveClipId, {
        crossfadeSec: 0.12,
        loop: false,
        timeScale: 1.0,
      });
      if (!played) {
        const selection = mapPoseToAnimSelection(target.pose, animCtx);
        actor.controller.playState(selection.state, selection.variantIndex, { crossfadeSec: 0.12 });
      }
      const snap = actor.controller.getSnapshot();
      actor.lastAnimState = snap.activeState;
      actor.lastAnimClipId = snap.activeClipId;
    }
    actor.controller.update(dt);
    if (
      target.pairedMoveTimeSec !== undefined &&
      actor.lastAnimClipId === target.pairedMoveClipId
    ) {
      const snap = actor.controller.getSnapshot();
      const tol = target.pairedMoveTimeSec >= 0.08 ? 0.025 : 0.08;
      if (Math.abs(snap.clipTime - target.pairedMoveTimeSec) > tol) {
        actor.controller.seekTo(target.pairedMoveTimeSec);
      }
    }
  } else {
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
  }

  // Respect negative-Z entrance ramp & stage coordinates instead of pulling ramp entrants into the ring
  const onRampOrOutside =
    RAMP_MOVEMENT_POSES.has(target.pose) ||
    isOnEntranceRampOrStage(target.position.x, target.position.z) ||
    Math.abs(target.position.z) > RING_SAFE_HALF_EXTENT + 0.65;

  const clamped = clampInsideRing(target.position.x, target.position.z, RING_SAFE_HALF_EXTENT);
  const posX = onRampOrOutside ? target.position.x : clamped.x;
  const posZ = onRampOrOutside ? target.position.z : clamped.z;

  // Authoritative walking surface at target XZ (ring mat recoil, sloped ramp plane, stage, or arena floor)
  const targetSurfaceY = getArenaSurfaceY(posX, posZ, currentMatSurfaceY);
  // Director emits RING_MAT_Y-relative elevation in ring; preserve intentional airborne lift above surface
  const directorLift = onRampOrOutside
    ? Math.max(0, target.position.y - targetSurfaceY)
    : Math.max(0, target.position.y - RING_MAT_Y);
  const targetY = targetSurfaceY + directorLift;

  // Smoothly damp un-offset logicalPos (NEVER lerping from the post-grounding root.position.y!)
  const dampRate = target.preservePairedTransform ? 24 : 14;
  const posAlpha = dt > 0 ? 1 - Math.exp(-dampRate * dt) : 1;
  const distSq =
    (posX - actor.logicalPos.x) ** 2 +
    (posZ - actor.logicalPos.z) ** 2;

  if (!actor.hasInitialPosition || distSq > 9.0) {
    actor.logicalPos.set(posX, targetY, posZ);
    actor.root.rotation.y = target.yaw;
    actor.hasInitialPosition = true;
  } else {
    actor.logicalPos.x = THREE.MathUtils.lerp(actor.logicalPos.x, posX, posAlpha);
    actor.logicalPos.y = THREE.MathUtils.lerp(actor.logicalPos.y, targetY, posAlpha);
    actor.logicalPos.z = THREE.MathUtils.lerp(actor.logicalPos.z, posZ, posAlpha);
    // Shortest-angle yaw damping
    let dYaw = target.yaw - actor.root.rotation.y;
    while (dYaw > Math.PI) dYaw -= Math.PI * 2;
    while (dYaw < -Math.PI) dYaw += Math.PI * 2;
    actor.root.rotation.y += dYaw * posAlpha;
  }

  // Place root cleanly at un-offset logicalPos before applying authoritative surface grounding
  actor.root.position.copy(actor.logicalPos);

  const surfaceY = getArenaSurfaceY(actor.logicalPos.x, actor.logicalPos.z, currentMatSurfaceY);
  const elevationAboveSurface = actor.logicalPos.y - surfaceY;
  const isAirborne =
    Boolean(target.pairedMoveAirborne) ||
    AIRBORNE_POSES.has(target.pose) ||
    actor.lastAnimClipId === 'aerial_leap' ||
    actor.lastAnimClipId === 'climb' ||
    elevationAboveSurface > 0.06;

  // Weld airborne paired partner vertically to grounded carrier's grounding adjustment (prevents shoulder carry gaps)
  if (isAirborne && target.preservePairedTransform && pairBaseOffsetY !== 0) {
    actor.root.position.y += pairBaseOffsetY;
  }

  if (actor.floorProbes.length > 0) {
    const landingBlend = actor.wasAirborne && !isAirborne && dt > 0
      ? 1 - Math.exp(-22 * dt)
      : 1;
    const grounded = groundActorToRingMat(actor.root, actor.floorProbes, surfaceY, {
      mode: isAirborne ? 'airborne' : 'grounded',
      downwardBlendAlpha: landingBlend,
    });
    actor.lastGrounding = {
      surfaceY,
      lowestFootY: grounded.lowestFootYAfter,
      lowestBodyY: grounded.lowestYAfter,
      footClearance: grounded.lowestFootYAfter - surfaceY,
      isAirborne,
      appliedOffsetY: grounded.appliedOffsetY,
    };
  } else {
    actor.root.updateMatrixWorld(true);
    actor.lastGrounding = {
      surfaceY,
      lowestFootY: actor.root.position.y,
      lowestBodyY: actor.root.position.y,
      footClearance: actor.root.position.y - surfaceY,
      isAirborne,
      appliedOffsetY: 0,
    };
  }
  actor.wasAirborne = isAirborne;

  // Contact shadow tracks the authoritative surface height & dynamically fades when airborne
  const clearance = Math.max(0, actor.lastGrounding.footClearance);
  const hipsBone = actor.root.getObjectByName(actor.spec.hipsBoneName ?? 'mixamorigHips');
  if (hipsBone) {
    hipsBone.getWorldPosition(_hipsTmp);
    const shadowSurfaceY = getArenaSurfaceY(_hipsTmp.x, _hipsTmp.z, currentMatSurfaceY);
    actor.shadowMesh.position.set(_hipsTmp.x, shadowSurfaceY + 0.008, _hipsTmp.z);
  } else {
    actor.shadowMesh.position.set(actor.logicalPos.x, surfaceY + 0.008, actor.logicalPos.z);
  }
  const shadowScale = Math.max(0.5, 1 - clearance * 0.22);
  actor.shadowMesh.scale.setScalar(shadowScale);
  actor.shadowMat.opacity = Math.max(0.14, 0.48 - clearance * 0.22);
}

export function disposeRiggedModelActor(actor: RiggedModelActor): void {
  actor.controller.dispose();
  actor.shadowGeo.dispose();
  actor.shadowMat.dispose();
  actor.root.parent?.remove(actor.root);
  actor.shadowMesh.parent?.remove(actor.shadowMesh);
}
