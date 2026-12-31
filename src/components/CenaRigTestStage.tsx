import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { VignetteShader } from 'three/addons/shaders/VignetteShader.js';
import {
  ArrowLeft,
  Bone,
  Camera,
  ChevronDown,
  ChevronUp,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import {
  ChoreographyFrame,
  getBrandArenaPalette,
  RING_MAT_Y,
} from '../game/arena3dDirector';
import { AssetDiagnosticInfo, AssetLoaderManager } from '../game/assetLoader';
import {
  adaptMixamoClip,
  BoneFloorProbe,
  clampInsideRing,
  collectFloorProbes,
  groundActorToRingMat,
  RING_SAFE_HALF_EXTENT,
  RootMotionMode,
} from '../game/mixamoClipAdapter';
import { ArenaWorld, createArenaWorld } from './arena3d/arenaProps';
import { createContactShadowTexture, TitantronRenderer } from './arena3d/arenaTextures';

export type TestClipId =
  | 'stance'
  | 'boxing'
  | 'front_kick'
  | 'roundhouse_kick'
  | 'ko_loser'
  | 'ko_winner'
  | 'neutral';

type TestCameraPreset = 'hard_cam' | 'ringside' | 'corner' | 'overhead' | 'closeup';

interface ClipConfig {
  id: TestClipId;
  label: string;
  sourceUrl: string;
  sourceClipIndex: number;
  trimStartSec: number;
  trimEndSec?: number;
  loop: boolean;
  sequenceDurationSec: number;
}

const TARGET_CENA_HEIGHT = 1.88;

const CLIP_CONFIGS: ClipConfig[] = [
  {
    id: 'stance',
    label: 'Fighting Stance',
    sourceUrl: '/models/animations/BigFrontKick_mixamo.fbx',
    sourceClipIndex: 0,
    trimStartSec: 0.75,
    trimEndSec: 2.55,
    loop: true,
    sequenceDurationSec: 2.4,
  },
  {
    id: 'boxing',
    label: 'Boxing',
    sourceUrl: '/models/animations/Boxing_mixamo.fbx',
    sourceClipIndex: 0,
    trimStartSec: 0.42,
    loop: true,
    sequenceDurationSec: 4.0,
  },
  {
    id: 'front_kick',
    label: 'Big Front Kick',
    sourceUrl: '/models/animations/BigFrontKick_mixamo.fbx',
    sourceClipIndex: 0,
    trimStartSec: 2.7,
    trimEndSec: 5.5,
    loop: true,
    sequenceDurationSec: 2.8,
  },
  {
    id: 'roundhouse_kick',
    label: 'Roundhouse Kick',
    sourceUrl: '/models/animations/RoundHouseKick_mixamo.fbx',
    sourceClipIndex: 0,
    trimStartSec: 6.3,
    trimEndSec: 9.6,
    loop: true,
    sequenceDurationSec: 3.3,
  },
  {
    id: 'ko_loser',
    label: 'KO & Recovery',
    sourceUrl: '/models/animations/KnockOut_Loser_mixamo.fbx',
    sourceClipIndex: 0,
    trimStartSec: 9.5,
    trimEndSec: 20.2,
    loop: true,
    sequenceDurationSec: 10.7,
  },
  {
    id: 'ko_winner',
    label: 'KO Winner',
    sourceUrl: '/models/animations/KnockOut_Winner_mixamo.fbx',
    sourceClipIndex: 0,
    trimStartSec: 0.45,
    loop: true,
    sequenceDurationSec: 4.0,
  },
  {
    id: 'neutral',
    label: 'Bind Pose',
    sourceUrl: '/models/characters/john_cena_mixamo_rigged.fbx',
    sourceClipIndex: 0,
    trimStartSec: 0,
    loop: true,
    sequenceDurationSec: 1.5,
  },
];

const CAMERA_PRESETS: Record<TestCameraPreset, { label: string; pos: [number, number, number]; target: [number, number, number]; fov: number }> = {
  hard_cam: { label: 'Hard', pos: [0, 3.15, 7.6], target: [0, RING_MAT_Y + 0.92, 0], fov: 39 },
  ringside: { label: 'Ringside', pos: [5.4, 2.45, 2.1], target: [0, RING_MAT_Y + 0.92, 0], fov: 40 },
  corner: { label: 'Corner', pos: [-4.9, 3.25, 2.6], target: [0, RING_MAT_Y + 0.92, 0], fov: 38 },
  overhead: { label: 'Overhead', pos: [0, 8.6, 4.6], target: [0, RING_MAT_Y + 0.5, 0], fov: 42 },
  closeup: { label: 'Close-Up', pos: [1.3, RING_MAT_Y + 1.25, 2.85], target: [0, RING_MAT_Y + 0.95, 0], fov: 36 },
};

const SEQUENCE_ORDER: TestClipId[] = [
  'stance',
  'boxing',
  'front_kick',
  'roundhouse_kick',
  'ko_loser',
  'ko_winner',
];

function detectSoftwareWebGL(): boolean {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

interface TelemetryState {
  activeClipId: TestClipId;
  clipTime: number;
  clipDuration: number;
  hipsRingPos: [number, number, number];
  lowestProbeY: number;
  matClearance: number;
  insideRing: boolean;
  fps: number;
  loadStatus: string;
  charDiag: AssetDiagnosticInfo | null;
}

export interface CenaRigTestStageProps {
  onExit: () => void;
}

const _tmpVec = new THREE.Vector3();
const _camGoalPos = new THREE.Vector3();
const _camGoalTarget = new THREE.Vector3();

export function CenaRigTestStage({ onExit }: CenaRigTestStageProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);

  const [activeClipId, setActiveClipId] = useState<TestClipId>('stance');
  const [autoSequence, setAutoSequence] = useState<boolean>(false);
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [speed, setSpeed] = useState<number>(1);
  const [rootMotionMode, setRootMotionMode] = useState<RootMotionMode>('in_place');
  const [autoGround, setAutoGround] = useState<boolean>(true);
  const [fullClipMode, setFullClipMode] = useState<boolean>(false);
  const [showSkeleton, setShowSkeleton] = useState<boolean>(false);
  const [cameraPreset, setCameraPreset] = useState<TestCameraPreset>('hard_cam');
  const [manualOrbit, setManualOrbit] = useState<boolean>(false);
  const [hudCollapsed, setHudCollapsed] = useState<boolean>(false);
  const [scrubRequest, setScrubRequest] = useState<{ time: number; seq: number } | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [telemetry, setTelemetry] = useState<TelemetryState>({
    activeClipId: 'stance',
    clipTime: 0,
    clipDuration: 1,
    hipsRingPos: [0, 0.9, 0],
    lowestProbeY: RING_MAT_Y,
    matClearance: 0,
    insideRing: true,
    fps: 0,
    loadStatus: 'Loading rigged John Cena FBX & Mixamo clips via AssetLoaderManager...',
    charDiag: null,
  });

  const controlsRef = useRef({
    activeClipId,
    autoSequence,
    isPlaying,
    speed,
    rootMotionMode,
    autoGround,
    fullClipMode,
    showSkeleton,
    cameraPreset,
    manualOrbit,
    scrubRequest,
  });
  controlsRef.current = {
    activeClipId,
    autoSequence,
    isPlaying,
    speed,
    rootMotionMode,
    autoGround,
    fullClipMode,
    showSkeleton,
    cameraPreset,
    manualOrbit,
    scrubRequest,
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'h' || e.key === 'H') setHudCollapsed((v) => !v);
      if (e.key === ' ') {
        e.preventDefault();
        setIsPlaying((p) => !p);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.96;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const rect = container.getBoundingClientRect();
    const initW = Math.max(320, Math.floor(rect.width) || window.innerWidth);
    const initH = Math.max(240, Math.floor(rect.height) || window.innerHeight);
    renderer.setSize(initW, initH);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#070A10');
    scene.fog = new THREE.FogExp2('#070A10', 0.017);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    scene.environmentIntensity = 0.5;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(39, initW / initH, 0.2, 130);
    camera.position.set(...CAMERA_PRESETS.hard_cam.pos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.08;
    controls.minDistance = 1.8;
    controls.maxDistance = 18;
    controls.maxPolarAngle = Math.PI * 0.49;
    controls.target.set(...CAMERA_PRESETS.hard_cam.target);
    controls.update();

    const onControlStart = () => {
      setManualOrbit(true);
    };
    controls.addEventListener('start', onControlStart);

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const palette = getBrandArenaPalette('wwe_raw');
    const titantron = new TitantronRenderer(maxAniso);
    const tronFrame: ChoreographyFrame = {
      spotLabel: 'CENA RIG SANDBOX',
      spotTag: 'entrance',
      actors: [],
      referee: { visible: false, position: { x: 0, y: 0, z: 0 }, yaw: 0, pose: 'ref_patrol', countBeat: 0 },
      autoCamera: 'hard_cam',
      focusTarget: { x: 0, y: RING_MAT_Y + 0.9, z: 0 },
      impactShake: 0,
      fovPulse: 0,
      lowerThirdMode: null,
      lowerThirdActorIndex: 0,
      props: {
        showCage: false,
        showLadders: false,
        showSuspendedBelt: false,
        showSuspendedBriefcase: false,
        showPromoTable: false,
        promoTableFlipped: false,
        showPodium: false,
        showChairs: false,
        showBreakTable: false,
        breakTableBroken: false,
        pyroActive: false,
        confettiActive: false,
      },
      motion: {
        matRecoil: 0,
        ropeDeflectSide: null,
        ropeDeflectAmp: 0,
        impactPoint: null,
        impactPulseKey: 0,
        slowMoFactor: 1,
      },
    };
    titantron.update(palette, [], tronFrame, 78, 0, 'FBX ANIMATION SANDBOX');
    const contactShadowTex = createContactShadowTexture();

    const arenaWorld: ArenaWorld = createArenaWorld(
      palette,
      titantron.texture,
      maxAniso,
      false
    );
    scene.add(arenaWorld.root);

    // Subtle key fill on front so untextured gray Cena reads clearly inside the ring
    const frontFill = new THREE.DirectionalLight('#DCE7FF', 1.15);
    frontFill.position.set(-2.5, 4.8, 6.2);
    scene.add(frontFill);

    // Soft contact shadow disc on the ring mat beneath John Cena
    const shadowGeo = new THREE.PlaneGeometry(1.15, 1.15);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
    });
    const contactShadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
    contactShadowMesh.rotation.x = -Math.PI / 2;
    contactShadowMesh.position.set(0, RING_MAT_Y + 0.008, 0);
    scene.add(contactShadowMesh);

    let composer: EffectComposer | null = null;
    let bloomPass: UnrealBloomPass | null = null;
    let vignettePass: ShaderPass | null = null;
    let outputPass: OutputPass | null = null;

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
      composer = new EffectComposer(renderer);
      composer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      composer.setSize(initW, initH);
      composer.addPass(new RenderPass(scene, camera));

      bloomPass = new UnrealBloomPass(new THREE.Vector2(initW, initH), 0.28, 0.35, 0.88);
      composer.addPass(bloomPass);

      vignettePass = new ShaderPass(VignetteShader);
      vignettePass.uniforms['offset'].value = 0.92;
      vignettePass.uniforms['darkness'].value = 0.82;
      composer.addPass(vignettePass);

      outputPass = new OutputPass();
      composer.addPass(outputPass);
    }

    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const w = Math.max(320, Math.floor(entry.contentRect.width));
      const h = Math.max(240, Math.floor(entry.contentRect.height));
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      composer?.setSize(w, h);
      bloomPass?.resolution.set(w, h);
    });
    resizeObserver.observe(container);

    let disposed = false;
    let actorRoot: THREE.Group | null = null;
    let skelHelper: THREE.SkeletonHelper | null = null;
    let mixer: THREE.AnimationMixer | null = null;
    let floorProbes: BoneFloorProbe[] = [];
    let charHeight = 5.435;
    let charDiag: AssetDiagnosticInfo | null = null;

    const rawSources = new Map<string, { clip: THREE.AnimationClip; rigHeight: number }>();
    const adaptedCache = new Map<string, THREE.AnimationClip>();
    let currentAction: THREE.AnimationAction | null = null;
    let prevFadeAction: THREE.AnimationAction | null = null;
    let currentClipKey = '';
    let lastAppliedClipId: TestClipId = 'stance';
    let lastScrubSeq = -1;
    let sequenceIdx = 0;
    let sequenceTimer = 0;

    const buildAndPlayClip = (
      clipId: TestClipId,
      rootMode: RootMotionMode,
      fullMode: boolean,
      crossfadeSec: number
    ) => {
      if (!mixer || !actorRoot) return;
      const cfg = CLIP_CONFIGS.find((c) => c.id === clipId) ?? CLIP_CONFIGS[0];
      const src = rawSources.get(cfg.sourceUrl);
      if (!src) return;

      const cacheKey = `${clipId}|${rootMode}|${fullMode}`;
      let adaptedClip = adaptedCache.get(cacheKey);
      if (!adaptedClip) {
        const useTrimStart = fullMode ? 0 : cfg.trimStartSec;
        const useTrimEnd = fullMode ? undefined : cfg.trimEndSec;

        const adapted = adaptMixamoClip(src.clip, {
          characterHeight: charHeight,
          animationRigHeight: src.rigHeight,
          rootMotionMode: rootMode,
          maxHorizontalDrift: RING_SAFE_HALF_EXTENT,
          trimStartSec: useTrimStart,
          trimEndSec: useTrimEnd,
          stripMissingReferenceTracks: true,
          minHipsLocalY: -0.05,
        });
        adaptedClip = adapted.clip;
        adaptedCache.set(cacheKey, adaptedClip);
      }

      const nextAction = mixer.clipAction(adaptedClip);
      if (prevFadeAction && prevFadeAction !== currentAction && prevFadeAction !== nextAction) {
        prevFadeAction.stop();
      }

      if (crossfadeSec <= 0 || !currentAction || currentAction === nextAction) {
        mixer.stopAllAction();
        prevFadeAction = null;
      } else {
        prevFadeAction = currentAction;
      }

      nextAction.loop = cfg.loop ? THREE.LoopRepeat : THREE.LoopOnce;
      nextAction.clampWhenFinished = !cfg.loop;
      nextAction.reset();
      nextAction.enabled = true;
      nextAction.setEffectiveTimeScale(1);
      nextAction.setEffectiveWeight(1);
      nextAction.play();

      if (currentAction && currentAction !== nextAction && crossfadeSec > 0) {
        currentAction.crossFadeTo(nextAction, crossfadeSec, true);
      }

      currentAction = nextAction;
      currentClipKey = cacheKey;
    };

    (async () => {
      try {
        const uniqueUrls = Array.from(
          new Set([
            '/models/characters/john_cena_mixamo_rigged.fbx',
            ...CLIP_CONFIGS.map((c) => c.sourceUrl),
          ])
        );

        const loaded = new Map<string, THREE.Group>();
        await Promise.all(
          uniqueUrls.map(async (url) => {
            const obj = await AssetLoaderManager.loadFbx(url);
            loaded.set(url, obj);
          })
        );
        if (disposed) return;

        const cenaFbx = loaded.get('/models/characters/john_cena_mixamo_rigged.fbx')!;
        charDiag = AssetLoaderManager.inspectAsset(cenaFbx, 'john_cena_mixamo_rigged.fbx');

        cenaFbx.updateMatrixWorld(true);
        const charBox = new THREE.Box3().setFromObject(cenaFbx);
        const charSize = new THREE.Vector3();
        charBox.getSize(charSize);
        charHeight = Math.max(0.1, charSize.y);

        const modelScale = TARGET_CENA_HEIGHT / charHeight;
        cenaFbx.scale.setScalar(modelScale);
        cenaFbx.position.set(0, -charBox.min.y * modelScale, 0);

        cenaFbx.traverse((obj) => {
          if ((obj as THREE.Mesh).isMesh) {
            const mesh = obj as THREE.Mesh;
            mesh.castShadow = !isSoftwareGl;
            mesh.receiveShadow = true;
            mesh.frustumCulled = false;
            const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
            for (const m of mats) {
              if (m && (m as THREE.MeshPhongMaterial).color) {
                (m as THREE.MeshPhongMaterial).shininess = 24;
              }
            }
          }
        });

        actorRoot = new THREE.Group();
        actorRoot.position.set(0, RING_MAT_Y, 0);
        actorRoot.add(cenaFbx);
        scene.add(actorRoot);

        skelHelper = new THREE.SkeletonHelper(actorRoot);
        skelHelper.visible = controlsRef.current.showSkeleton;
        scene.add(skelHelper);

        floorProbes = collectFloorProbes(actorRoot);
        mixer = new THREE.AnimationMixer(cenaFbx);

        for (const [url, obj] of loaded.entries()) {
          obj.updateMatrixWorld(true);
          const b = new THREE.Box3().setFromObject(obj);
          const h = Math.max(0.1, b.getSize(new THREE.Vector3()).y);
          const clip = obj.animations?.[0];
          if (clip) {
            rawSources.set(url, { clip, rigHeight: h });
          }
        }

        // Start initial animation cleanly
        const initCtrl = controlsRef.current;
        lastAppliedClipId = initCtrl.activeClipId;
        buildAndPlayClip(initCtrl.activeClipId, initCtrl.rootMotionMode, initCtrl.fullClipMode, 0);

        setTelemetry((prev) => ({
          ...prev,
          charDiag,
          loadStatus: `Ready: ${charDiag?.skinnedMeshCount ?? 0} SkinnedMeshes, ${charDiag?.boneCount ?? 0} unique bones`,
        }));
      } catch (err: any) {
        if (!disposed) {
          setLoadError(err?.message || 'Failed to load John Cena FBX or animation clips.');
        }
      }
    })();

    let frameId = 0;
    let lastMs = performance.now();
    let elapsed = 0;
    let fpsFrames = 0;
    let fpsAccum = 0;
    let currentFps = 0;
    let telemetryTimer = 0;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      if (!sync) {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      gl.flush();
      const poll = () => {
        if (disposed) {
          gl.deleteSync(sync);
          return;
        }
        const status = gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (status === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    const tick = () => {
      if (disposed) return;

      const now = performance.now();
      const rawDt = Math.max((now - lastMs) / 1000, 0.001);
      lastMs = now;
      const dt = Math.min(rawDt, 0.05);
      const poseDt = Math.min(rawDt, 0.22);
      const ctrl = controlsRef.current;

      elapsed += dt;
      fpsFrames++;
      fpsAccum += rawDt;
      if (fpsAccum >= 0.5) {
        currentFps = Math.round(fpsFrames / fpsAccum);
        fpsFrames = 0;
        fpsAccum = 0;
      }

      if (skelHelper) {
        skelHelper.visible = ctrl.showSkeleton;
      }

      // Auto Sequence cycling through all 6 animations with smooth crossfades
      if (ctrl.autoSequence && ctrl.isPlaying && mixer) {
        sequenceTimer += dt * ctrl.speed;
        const seqClipId = SEQUENCE_ORDER[sequenceIdx];
        const cfg = CLIP_CONFIGS.find((c) => c.id === seqClipId)!;
        if (sequenceTimer >= cfg.sequenceDurationSec) {
          sequenceTimer = 0;
          sequenceIdx = (sequenceIdx + 1) % SEQUENCE_ORDER.length;
          const nextId = SEQUENCE_ORDER[sequenceIdx];
          setActiveClipId(nextId);
        }
      } else {
        sequenceTimer = 0;
        const idx = SEQUENCE_ORDER.indexOf(ctrl.activeClipId);
        if (idx >= 0) sequenceIdx = idx;
      }

      // Detect clip / rootMotion / fullClipMode change
      const desiredKey = `${ctrl.activeClipId}|${ctrl.rootMotionMode}|${ctrl.fullClipMode}`;
      if (mixer && desiredKey !== currentClipKey) {
        const useFade = ctrl.activeClipId !== lastAppliedClipId && ctrl.isPlaying ? 0.28 : 0;
        lastAppliedClipId = ctrl.activeClipId;
        buildAndPlayClip(ctrl.activeClipId, ctrl.rootMotionMode, ctrl.fullClipMode, useFade);
      }

      // Apply timeline scrub or advance AnimationMixer
      if (mixer && currentAction) {
        if (ctrl.scrubRequest && ctrl.scrubRequest.seq !== lastScrubSeq) {
          lastScrubSeq = ctrl.scrubRequest.seq;
          const targetTime = Math.max(
            0,
            Math.min(ctrl.scrubRequest.time, currentAction.getClip().duration)
          );
          mixer.stopAllAction();
          prevFadeAction = null;
          currentAction.reset();
          currentAction.enabled = true;
          currentAction.setEffectiveTimeScale(1);
          currentAction.setEffectiveWeight(1);
          currentAction.play();
          currentAction.time = targetTime;
          mixer.update(0);
        } else if (ctrl.isPlaying) {
          mixer.update(dt * ctrl.speed);
        }
      }

      // Grounding + Ring-Safe Clamping
      let lowestProbeY = RING_MAT_Y;
      let hipsX = 0;
      let hipsY = 0.9;
      let hipsZ = 0;
      let insideRing = true;

      if (actorRoot) {
        actorRoot.position.y = RING_MAT_Y;
        if (ctrl.autoGround && floorProbes.length > 0) {
          const g = groundActorToRingMat(actorRoot, floorProbes, RING_MAT_Y);
          lowestProbeY = g.lowestYBefore + g.appliedOffsetY;
        } else {
          actorRoot.updateMatrixWorld(true);
        }

        const hipsBone = actorRoot.getObjectByName('mixamorigHips');
        if (hipsBone) {
          hipsBone.getWorldPosition(_tmpVec);
          const clamped = clampInsideRing(_tmpVec.x, _tmpVec.z, RING_SAFE_HALF_EXTENT);
          if (clamped.clamped) {
            actorRoot.position.x += clamped.x - _tmpVec.x;
            actorRoot.position.z += clamped.z - _tmpVec.z;
            actorRoot.updateMatrixWorld(true);
            hipsBone.getWorldPosition(_tmpVec);
          }
          hipsX = _tmpVec.x;
          hipsY = _tmpVec.y - RING_MAT_Y;
          hipsZ = _tmpVec.z;
          insideRing =
            Math.abs(_tmpVec.x) <= RING_SAFE_HALF_EXTENT + 0.05 &&
            Math.abs(_tmpVec.z) <= RING_SAFE_HALF_EXTENT + 0.05;
        }

        contactShadowMesh.position.set(hipsX, RING_MAT_Y + 0.008, hipsZ);
      }

      // Update game arena lighting/crowd subtly
      arenaWorld.update(dt, elapsed, 68, {
        showCage: false,
        showLadders: false,
        showSuspendedBelt: false,
        showSuspendedBriefcase: false,
        showPromoTable: false,
        promoTableFlipped: false,
        showPodium: false,
        showChairs: false,
        showBreakTable: false,
        breakTableBroken: false,
        pyroActive: false,
        confettiActive: false,
      }, 0, palette);

      // Camera preset damping (released cleanly on manual OrbitControls drag)
      if (!ctrl.manualOrbit) {
        const preset = CAMERA_PRESETS[ctrl.cameraPreset];
        _camGoalPos.set(...preset.pos);
        _camGoalTarget.set(...preset.target);
        const lerpAmt = 1 - Math.exp(-6.0 * poseDt);
        camera.position.lerp(_camGoalPos, lerpAmt);
        controls.target.lerp(_camGoalTarget, lerpAmt);
        const nextFov = THREE.MathUtils.damp(camera.fov, preset.fov, 6.0, poseDt);
        if (Math.abs(nextFov - camera.fov) > 0.02) {
          camera.fov = nextFov;
          camera.updateProjectionMatrix();
        }
      }

      controls.update();
      if (!isSoftwareGl && composer) {
        composer.render();
      } else {
        renderer.render(scene, camera);
      }

      // Expose read-only metrics for automated verification & HUD readout (~8Hz)
      telemetryTimer += rawDt;
      if (telemetryTimer >= 0.12) {
        telemetryTimer = 0;
        const clipTime = currentAction ? currentAction.time : 0;
        const clipDuration = currentAction ? currentAction.getClip().duration : 1;
        const metrics: TelemetryState = {
          activeClipId: ctrl.activeClipId,
          clipTime: Number(clipTime.toFixed(2)),
          clipDuration: Number(clipDuration.toFixed(2)),
          hipsRingPos: [Number(hipsX.toFixed(3)), Number(hipsY.toFixed(3)), Number(hipsZ.toFixed(3))],
          lowestProbeY: Number(lowestProbeY.toFixed(3)),
          matClearance: Number((lowestProbeY - RING_MAT_Y).toFixed(3)),
          insideRing,
          fps: currentFps,
          loadStatus: charDiag
            ? `Loaded (${charDiag.skinnedMeshCount} SkinnedMeshes, ${charDiag.boneCount} bones)`
            : 'Loading...',
          charDiag,
        };
        setTelemetry(metrics);
        (window as any).__CENA_TEST_METRICS__ = metrics;
      }

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    if (isSoftwareGl) {
      frameId = window.setTimeout(tick, 16);
    } else {
      frameId = requestAnimationFrame(tick);
    }

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      controls.removeEventListener('start', onControlStart);
      controls.dispose();
      if (mixer) mixer.stopAllAction();
      shadowGeo.dispose();
      shadowMat.dispose();
      arenaWorld.dispose();
      titantron.dispose();
      contactShadowTex.dispose();
      envTex.dispose();
      bloomPass?.dispose();
      vignettePass?.dispose();
      outputPass?.dispose();
      composer?.dispose();
      renderer.dispose();
      delete (window as any).__CENA_TEST_METRICS__;
    };
  }, []);

  const activeCfg = CLIP_CONFIGS.find((c) => c.id === activeClipId) ?? CLIP_CONFIGS[0];

  return (
    <div
      data-testid="cena-rig-test-stage"
      className="relative h-screen w-screen overflow-hidden bg-[#070A10] text-brand-ink select-none"
    >
      {/* Dedicated Empty WebGL Container */}
      <div ref={mountRef} className="h-full w-full cursor-grab active:cursor-grabbing" />

      {/* Minimal Top-Left Readout & Back Button */}
      <div className="pointer-events-none absolute top-3 left-3 z-10 flex flex-col gap-1.5 max-w-[92vw] sm:max-w-[560px]">
        <div className="pointer-events-auto inline-flex flex-wrap items-center gap-2 px-3 py-1.5 rounded-md bg-brand-canvas/92 border border-brand-line">
          <button
            type="button"
            onClick={onExit}
            className="inline-flex items-center gap-1.5 px-2 py-1 rounded bg-brand-raised border border-brand-line text-xs text-brand-ink hover:border-brand-accent cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Exit Test
          </button>
          <span className="font-display text-sm font-bold tracking-wide text-brand-ink">
            JOHN CENA FBX RIG SANDBOX
          </span>
          <span className="text-[11px] font-mono-num text-brand-accent-text">
            {telemetry.fps > 0 ? `${telemetry.fps} FPS` : 'WebGL'}
          </span>
        </div>

        <div className="inline-flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-1.5 rounded-md bg-brand-canvas/90 border border-brand-line text-[11px] font-mono-num text-brand-muted">
          <span>
            Clip: <strong className="text-brand-ink">{activeCfg.label}</strong> ({telemetry.clipTime.toFixed(2)}s / {telemetry.clipDuration.toFixed(2)}s)
          </span>
          <span>
            Hips: [{telemetry.hipsRingPos.join(', ')}]
          </span>
          <span className={telemetry.insideRing ? 'text-[#34D399]' : 'text-[#F87171]'}>
            {telemetry.insideRing ? 'IN RING' : 'OUT OF BOUNDS'}
          </span>
          <span>
            Mat ΔY: {telemetry.matClearance >= 0 ? `+${telemetry.matClearance.toFixed(3)}m` : `${telemetry.matClearance.toFixed(3)}m`}
          </span>
        </div>

        {loadError && (
          <div className="px-3 py-2 rounded-md bg-[#450A0A] border border-[#F87171] text-xs text-[#FECACA]">
            Load error: {loadError}
          </div>
        )}
      </div>

      {/* Collapsible Unified Bottom Control Dock */}
      <div className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 z-10 flex flex-col items-center gap-1.5 w-[calc(100%-1rem)] max-w-[980px]">
        <button
          type="button"
          onClick={() => setHudCollapsed((h) => !h)}
          className="pointer-events-auto inline-flex items-center gap-1 px-3 py-1 rounded bg-brand-canvas/92 border border-brand-line text-[11px] font-medium text-brand-muted hover:text-brand-ink hover:border-brand-accent cursor-pointer"
        >
          {hudCollapsed ? (
            <>
              <ChevronUp className="h-3.5 w-3.5" />
              <span>Show Test Controls [H]</span>
            </>
          ) : (
            <>
              <ChevronDown className="h-3.5 w-3.5" />
              <span>Hide Controls [H]</span>
            </>
          )}
        </button>

        {!hudCollapsed && (
          <div className="pointer-events-auto w-full rounded-lg bg-brand-canvas/94 border border-brand-line p-2.5 space-y-2 shadow-xl">
            {/* Row 1: Animation Selection */}
            <div className="flex flex-wrap items-center gap-1.5">
              {CLIP_CONFIGS.map((cfg) => {
                const active = activeClipId === cfg.id && !autoSequence;
                return (
                  <button
                    key={cfg.id}
                    type="button"
                    data-anim-id={cfg.id}
                    onClick={() => {
                      setAutoSequence(false);
                      setActiveClipId(cfg.id);
                      setIsPlaying(true);
                    }}
                    className={`px-2.5 py-1 rounded text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-brand-accent text-brand-accent-ink font-semibold'
                        : 'bg-brand-surface text-brand-muted hover:text-brand-ink border border-brand-line'
                    }`}
                  >
                    {cfg.label}
                  </button>
                );
              })}

              <button
                type="button"
                data-anim-id="auto_sequence"
                onClick={() => {
                  setAutoSequence((a) => !a);
                  setIsPlaying(true);
                }}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  autoSequence
                    ? 'bg-[#22A06B] text-[#070A10]'
                    : 'bg-brand-raised text-brand-ink border border-brand-accent/60 hover:border-brand-accent'
                }`}
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>{autoSequence ? 'Auto Cycle: ON' : 'Auto Cycle'}</span>
              </button>
            </div>

            {/* Row 2: Scrubber + Playback Speed + Track Adjustment Toggles */}
            <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-brand-line/60 text-xs">
              <button
                type="button"
                onClick={() => setIsPlaying((p) => !p)}
                aria-label={isPlaying ? 'Pause animation' : 'Play animation'}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-brand-raised border border-brand-line text-brand-ink hover:border-brand-accent cursor-pointer"
              >
                {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                <span>{isPlaying ? 'Pause' : 'Play'}</span>
              </button>

              <div className="flex items-center gap-1">
                {[0.25, 0.5, 1].map((spd) => (
                  <button
                    key={spd}
                    type="button"
                    onClick={() => setSpeed(spd)}
                    className={`px-2 py-0.5 rounded font-mono-num text-[11px] cursor-pointer ${
                      speed === spd
                        ? 'bg-brand-accent text-brand-accent-ink font-semibold'
                        : 'bg-brand-surface text-brand-muted border border-brand-line hover:text-brand-ink'
                    }`}
                  >
                    {spd}x
                  </button>
                ))}
              </div>

              <input
                type="range"
                min={0}
                max={Math.max(0.1, telemetry.clipDuration)}
                step={0.05}
                value={Math.min(telemetry.clipTime, telemetry.clipDuration)}
                aria-label="Animation timeline scrubber"
                onChange={(e) => {
                  const t = Number(e.target.value);
                  setIsPlaying(false);
                  setScrubRequest((prev) => ({ time: t, seq: (prev?.seq ?? 0) + 1 }));
                }}
                className="flex-1 min-w-[120px] accent-amber-400 cursor-pointer"
              />

              <button
                type="button"
                onClick={() =>
                  setRootMotionMode((m) => (m === 'in_place' ? 'clamped' : 'in_place'))
                }
                className="px-2 py-1 rounded bg-brand-surface border border-brand-line text-[11px] text-brand-body hover:text-brand-ink cursor-pointer whitespace-nowrap"
              >
                Root: {rootMotionMode === 'in_place' ? 'In-Place' : 'Clamped'}
              </button>

              <button
                type="button"
                onClick={() => setAutoGround((g) => !g)}
                className={`px-2 py-1 rounded border text-[11px] cursor-pointer whitespace-nowrap ${
                  autoGround
                    ? 'bg-brand-raised border-brand-accent text-brand-accent-text'
                    : 'bg-brand-surface border-brand-line text-brand-muted'
                }`}
              >
                Mat Ground: {autoGround ? 'ON' : 'OFF'}
              </button>

              <button
                type="button"
                onClick={() => setFullClipMode((f) => !f)}
                className={`px-2 py-1 rounded border text-[11px] cursor-pointer whitespace-nowrap ${
                  fullClipMode
                    ? 'bg-brand-raised border-brand-accent text-brand-accent-text'
                    : 'bg-brand-surface border-brand-line text-brand-muted'
                }`}
              >
                {fullClipMode ? 'Full Take' : 'Action Window'}
              </button>

              <button
                type="button"
                onClick={() => setShowSkeleton((s) => !s)}
                className={`inline-flex items-center gap-1 px-2 py-1 rounded border text-[11px] cursor-pointer whitespace-nowrap ${
                  showSkeleton
                    ? 'bg-brand-raised border-brand-accent text-brand-accent-text'
                    : 'bg-brand-surface border-brand-line text-brand-muted'
                }`}
              >
                <Bone className="h-3 w-3" />
                <span>Bones</span>
              </button>
            </div>

            {/* Row 3: Camera Presets & Note */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-brand-line/60 text-[11px]">
              <div className="flex flex-wrap items-center gap-1">
                <Camera className="h-3.5 w-3.5 text-brand-accent-text mr-1" />
                {(Object.keys(CAMERA_PRESETS) as TestCameraPreset[]).map((camId) => {
                  const active = cameraPreset === camId && !manualOrbit;
                  return (
                    <button
                      key={camId}
                      type="button"
                      onClick={() => {
                        setCameraPreset(camId);
                        setManualOrbit(false);
                      }}
                      className={`px-2 py-0.5 rounded cursor-pointer ${
                        active
                          ? 'bg-brand-accent text-brand-accent-ink font-semibold'
                          : 'bg-brand-surface text-brand-muted border border-brand-line hover:text-brand-ink'
                      }`}
                    >
                      {CAMERA_PRESETS[camId].label}
                    </button>
                  );
                })}
                {manualOrbit && (
                  <button
                    type="button"
                    onClick={() => setManualOrbit(false)}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-brand-elevated border border-brand-accent text-brand-accent-text cursor-pointer"
                  >
                    <RotateCcw className="h-3 w-3" />
                    <span>Reset Cam</span>
                  </button>
                )}
              </div>

              <span className="text-brand-dim truncate">
                {telemetry.loadStatus} · Untextured Mixamo FBX test (FightingIdle_mixamo.fbx stub skipped; stance uses BigFrontKick guard)
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
