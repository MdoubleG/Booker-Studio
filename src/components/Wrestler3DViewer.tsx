import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RotateCcw } from 'lucide-react';
import { loadAdaptedClip } from '../game/animationClipCache';
import { AssetLoaderManager } from '../game/assetLoader';
import {
  calibrateFloorProbesFromBindPose,
  extractSkeletonRestPose,
  groundActorToRingMat,
} from '../game/mixamoClipAdapter';
import { Wrestler } from '../game/types';
import {
  DEFAULT_MIXAMO_CLIP_SET,
  getWrestlerModelSpec,
  resolveWrestlerClips,
} from '../game/wrestlerModelRegistry';
import { createWrestlerRig, disposeWrestlerRig, WrestlerRig } from './arena3d/wrestlerRig';
import { WrestlerAvatar } from './WrestlerAvatar';

interface Wrestler3DViewerProps {
  wrestler: Wrestler;
}

function createSoftContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 62);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.56)');
  grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.24)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

export function Wrestler3DViewer({ wrestler }: Wrestler3DViewerProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const defaultCameraPosRef = useRef<THREE.Vector3>(new THREE.Vector3(0.45, 1.48, 2.95));
  const defaultTargetRef = useRef<THREE.Vector3>(new THREE.Vector3(0, 0.96, 0));

  const [status, setStatus] = useState<'loading' | 'ready' | 'fallback'>('loading');
  const [rigBadge, setRigBadge] = useState<'Custom 3D Model' | '3D Superstar Rig'>('3D Superstar Rig');

  const handleResetView = () => {
    const cam = cameraRef.current;
    const ctrl = controlsRef.current;
    if (!cam || !ctrl) return;
    cam.position.copy(defaultCameraPosRef.current);
    ctrl.target.copy(defaultTargetRef.current);
    ctrl.update();
  };

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let disposed = false;
    let rafId: number | null = null;
    let timerId: number | null = null;
    let mixer: THREE.AnimationMixer | null = null;
    let proceduralRig: WrestlerRig | null = null;

    setStatus('loading');

    const width = Math.max(240, container.clientWidth);
    const height = Math.max(320, container.clientHeight);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        powerPreference: 'high-performance',
        alpha: false,
      });
    } catch {
      setStatus('fallback');
      return;
    }

    const gl = renderer.getContext();
    if (!gl) {
      renderer.dispose();
      setStatus('fallback');
      return;
    }

    let rendererInfo = '';
    try {
      const dbg = gl.getExtension('WEBGL_debug_renderer_info');
      if (dbg) {
        rendererInfo = String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) ?? '');
      }
    } catch {
      // ignore GPU info probe errors
    }
    const isSoftwareGl = /swiftshader|llvmpipe|software|angle.+swiftshader/i.test(rendererInfo);

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isSoftwareGl ? 1.25 : 2));
    renderer.setSize(width, height);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.92;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const canvas = renderer.domElement;
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.display = 'block';
    container.innerHTML = '';
    container.appendChild(canvas);

    const onContextLost = (ev: Event) => {
      ev.preventDefault();
      if (!disposed) setStatus('fallback');
    };
    canvas.addEventListener('webglcontextlost', onContextLost, false);

    // Studio scene setup
    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#0E1016');
    scene.fog = new THREE.Fog('#0E1016', 7.5, 16);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    scene.environmentIntensity = 0.65;
    roomEnv.dispose();
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 30);
    camera.position.set(0.42, 1.48, 2.95);
    cameraRef.current = camera;

    const controls = new OrbitControls(camera, canvas);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.enablePan = false;
    controls.enableZoom = true;
    controls.enableRotate = true;
    controls.minDistance = 1.65;
    controls.maxDistance = 4.6;
    controls.minPolarAngle = 0.28;
    controls.maxPolarAngle = Math.PI * 0.49;
    controls.target.set(0, 0.96, 0);
    controls.update();
    controlsRef.current = controls;

    // 3-point studio lighting (warm key, cool hemisphere fill, crisp rim)
    const hemi = new THREE.HemisphereLight('#DCE6FF', '#1A1C24', 0.85);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight('#FFF3E0', 1.85);
    keyLight.position.set(2.8, 4.2, 3.2);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 0.5;
      keyLight.shadow.camera.far = 12;
      keyLight.shadow.camera.left = -2;
      keyLight.shadow.camera.right = 2;
      keyLight.shadow.camera.top = 2.6;
      keyLight.shadow.camera.bottom = -0.5;
      keyLight.shadow.bias = -0.0005;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight('#93C5FD', 1.15);
    rimLight.position.set(-2.6, 2.8, -2.9);
    scene.add(rimLight);

    const fillLight = new THREE.DirectionalLight('#C7D2FE', 0.45);
    fillLight.position.set(-2.4, 1.5, 2.0);
    scene.add(fillLight);

    // Grounded broadcast studio turntable plinth
    const studioDisposables: {
      geos: THREE.BufferGeometry[];
      mats: THREE.Material[];
      texs: THREE.Texture[];
    } = { geos: [], mats: [], texs: [] };

    const plinthGeo = new THREE.CylinderGeometry(1.12, 1.24, 0.14, 48);
    const plinthMat = new THREE.MeshStandardMaterial({
      color: '#191D26',
      roughness: 0.62,
      metalness: 0.35,
    });
    const plinthMesh = new THREE.Mesh(plinthGeo, plinthMat);
    plinthMesh.position.set(0, -0.07, 0);
    plinthMesh.receiveShadow = true;
    scene.add(plinthMesh);
    studioDisposables.geos.push(plinthGeo);
    studioDisposables.mats.push(plinthMat);

    const ringGeo = new THREE.TorusGeometry(1.12, 0.014, 12, 64);
    const ringMat = new THREE.MeshStandardMaterial({
      color: '#D4A853',
      roughness: 0.35,
      metalness: 0.78,
    });
    const ringMesh = new THREE.Mesh(ringGeo, ringMat);
    ringMesh.rotation.x = Math.PI / 2;
    ringMesh.position.set(0, 0.002, 0);
    scene.add(ringMesh);
    studioDisposables.geos.push(ringGeo);
    studioDisposables.mats.push(ringMat);

    const floorGeo = new THREE.PlaneGeometry(18, 18);
    const floorMat = new THREE.MeshStandardMaterial({
      color: '#0C0E13',
      roughness: 0.92,
      metalness: 0.08,
    });
    const floorMesh = new THREE.Mesh(floorGeo, floorMat);
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.position.set(0, -0.14, 0);
    floorMesh.receiveShadow = true;
    scene.add(floorMesh);
    studioDisposables.geos.push(floorGeo);
    studioDisposables.mats.push(floorMat);

    const contactShadowTex = createSoftContactShadowTexture();
    studioDisposables.texs.push(contactShadowTex);

    const shadowGeo = new THREE.PlaneGeometry(1.2, 1.2);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
    });
    const contactShadow = new THREE.Mesh(shadowGeo, shadowMat);
    contactShadow.rotation.x = -Math.PI / 2;
    contactShadow.position.set(0, 0.004, 0);
    scene.add(contactShadow);
    studioDisposables.geos.push(shadowGeo);
    studioDisposables.mats.push(shadowMat);

    let actorGroup: THREE.Group | null = null;
    let floorProbes: ReturnType<typeof calibrateFloorProbesFromBindPose> = [];

    const frameActorHeight = (heightMeters: number) => {
      const targetY = Math.max(0.76, heightMeters * 0.49);
      const dist = Math.max(3.05, heightMeters * 1.88);
      defaultTargetRef.current.set(0, targetY, 0);
      defaultCameraPosRef.current.set(0.45, targetY + 0.3, dist);
      camera.position.copy(defaultCameraPosRef.current);
      controls.target.copy(defaultTargetRef.current);
      controls.update();
    };

    const mountProceduralFallback = () => {
      if (disposed) return;
      const rig = createWrestlerRig(wrestler, contactShadowTex);
      rig.root.position.set(0, 0, 0);
      rig.shadowMesh.visible = false;
      rig.entranceGearGroup.visible = false;
      rig.micProp.visible = false;
      rig.briefcaseProp.visible = false;
      rig.chairProp.visible = false;
      rig.beltWaistProp.visible = false;
      rig.beltRaisedProp.visible = false;
      if (rig.actions.idle) {
        rig.actions.idle.reset().play();
      }
      scene.add(rig.root);
      proceduralRig = rig;
      mixer = rig.mixer;
      setRigBadge('3D Superstar Rig');
      frameActorHeight(1.85 * rig.build.heightScale);
      setStatus('ready');
    };

    const loadCharacter = async () => {
      const spec = getWrestlerModelSpec(wrestler.id);
      if (!spec) {
        mountProceduralFallback();
        return;
      }

      try {
        const model =
          spec.format === 'glb'
            ? await AssetLoaderManager.loadGlb(spec.modelUrl)
            : await AssetLoaderManager.loadFbx(spec.modelUrl);

        if (disposed) return;

        const diag = AssetLoaderManager.inspectAsset(model, spec.displayName);
        if (diag.skinnedMeshCount === 0 || diag.boneCount === 0) {
          mountProceduralFallback();
          return;
        }

        model.updateMatrixWorld(true);
        const box = new THREE.Box3().setFromObject(model);
        const size = new THREE.Vector3();
        box.getSize(size);
        const rawHeight = Math.max(0.1, size.y);

        const hipsBoneName = spec.hipsBoneName ?? 'mixamorigHips';
        let rawHipsHeight: number | undefined;
        const hipsBone = model.getObjectByName(hipsBoneName);
        if (hipsBone) {
          const tmp = new THREE.Vector3();
          hipsBone.getWorldPosition(tmp);
          const hDelta = tmp.y - box.min.y;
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

        model.traverse((child) => {
          const mesh = child as THREE.Mesh;
          if (mesh.isMesh) {
            mesh.castShadow = !isSoftwareGl;
            mesh.receiveShadow = true;
            mesh.frustumCulled = false;
          }
        });

        const root = new THREE.Group();
        root.position.set(0, 0, 0);
        root.add(model);
        scene.add(root);
        actorGroup = root;

        floorProbes = calibrateFloorProbesFromBindPose(root, model, spec.targetHeightMeters);
        const targetRestPose = extractSkeletonRestPose(model);

        // Load ONLY the combat idle clip (fast & faithful to combat idle viewer spec)
        const clips = resolveWrestlerClips(spec);
        const idleSpec =
          clips.find((c) => c.id === 'idle') ??
          clips.find((c) => c.state === 'stance') ??
          DEFAULT_MIXAMO_CLIP_SET[0];

        const validNodeNames = new Set<string>();
        model.traverse((obj) => {
          if (obj.name) validNodeNames.add(obj.name);
        });

        const adapted = await loadAdaptedClip(
          idleSpec,
          rawHeight,
          hipsBoneName,
          rawHipsHeight,
          targetRestPose
        );
        if (disposed) return;

        const animMixer = new THREE.AnimationMixer(model);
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
          const action = animMixer.clipAction(cleanClip);
          action.setLoop(THREE.LoopRepeat, Infinity);
          action.play();
          animMixer.update(0.016);
        }
        mixer = animMixer;

        // Ground immediately flush onto y = 0 plinth
        if (floorProbes.length > 0) {
          groundActorToRingMat(root, floorProbes, 0);
        }

        setRigBadge('Custom 3D Model');
        frameActorHeight(spec.targetHeightMeters);
        setStatus('ready');
      } catch {
        if (!disposed) {
          mountProceduralFallback();
        }
      }
    };

    void loadCharacter();

    const resizeObserver = new ResizeObserver(() => {
      if (disposed || !container) return;
      const w = Math.max(240, container.clientWidth);
      const h = Math.max(320, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(container);

    let lastTime = performance.now();

    const scheduleNext = () => {
      if (disposed) return;
      if (isSoftwareGl) {
        timerId = window.setTimeout(tick, 100);
      } else {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(isSoftwareGl ? 0.1 : 0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      if (!document.hidden) {
        if (mixer) {
          mixer.update(dt);
        }

        // Keep rigged GLB character planted flush at y = 0 during idle breathing/weight shifts
        if (actorGroup && floorProbes.length > 0) {
          groundActorToRingMat(actorGroup, floorProbes, 0);
        }

        controls.update();
        renderer.render(scene, camera);
      }
      scheduleNext();
    };

    scheduleNext();

    return () => {
      disposed = true;
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      if (timerId !== null) window.clearTimeout(timerId);
      resizeObserver.disconnect();
      canvas.removeEventListener('webglcontextlost', onContextLost);
      controls.dispose();

      if (proceduralRig) {
        scene.remove(proceduralRig.root);
        disposeWrestlerRig(proceduralRig);
        proceduralRig = null;
      }
      if (actorGroup) {
        scene.remove(actorGroup);
        actorGroup = null;
      }
      if (mixer) {
        mixer.stopAllAction();
        mixer = null;
      }

      for (const g of studioDisposables.geos) g.dispose();
      for (const m of studioDisposables.mats) m.dispose();
      for (const t of studioDisposables.texs) t.dispose();
      envTarget.dispose();
      renderer.dispose();
      if (container) container.innerHTML = '';
    };
  }, [wrestler.id]);

  if (status === 'fallback') {
    return (
      <div className="relative h-[430px] sm:h-[480px] w-full rounded-lg border border-brand-line bg-[#0E1016] flex flex-col items-center justify-center gap-4 p-6 text-center">
        <WrestlerAvatar wrestler={wrestler} size="lg" />
        <div>
          <div className="font-display text-2xl font-bold text-brand-ink">{wrestler.name}</div>
          <div className="mt-1 text-xs text-brand-muted">
            3D Studio unavailable in this browser context · Showing 2D superstar portrait
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="relative h-[430px] sm:h-[480px] w-full rounded-lg border border-brand-line bg-[#0E1016] overflow-hidden select-none">
      {/* Isolated WebGL canvas mount — never place backdrop-filter overlays over WebGL */}
      <div ref={mountRef} className="absolute inset-0 cursor-grab active:cursor-grabbing" />

      {/* Top-left subtle model label */}
      <div className="pointer-events-none absolute top-3 left-3 px-2.5 py-1 rounded bg-[#101218] border border-brand-line text-[11px] font-medium text-brand-muted">
        {rigBadge} · Combat Idle
      </div>

      {/* Loading veil */}
      {status === 'loading' && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-[#0E1016]/85">
          <div className="text-xs text-brand-muted font-medium">
            Loading 3D Superstar Model…
          </div>
        </div>
      )}

      {/* Bottom controls: orbit/zoom hint + single Reset View button */}
      <div className="pointer-events-none absolute bottom-3 left-3 right-3 flex items-center justify-between gap-2">
        <span className="px-2.5 py-1 rounded bg-[#101218] border border-brand-line text-[11px] text-brand-dim">
          Drag to orbit · Scroll to zoom
        </span>
        <button
          type="button"
          onClick={handleResetView}
          className="pointer-events-auto inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#101218] border border-brand-line text-[11px] font-medium text-brand-body hover:border-brand-accent hover:text-brand-ink cursor-pointer transition-colors"
        >
          <RotateCcw className="h-3 w-3 text-brand-accent-text" />
          Reset View
        </button>
      </div>
    </div>
  );
}
