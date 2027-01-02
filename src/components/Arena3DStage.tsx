import { useEffect, useMemo, useRef, useState } from 'react';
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
  ActiveCameraAngle,
  CameraPresetId,
  ChoreographyFrame,
  ChoreographyInput,
  computeCameraRigTarget,
  computeChoreographyPlan,
  evaluateChoreographyMotion,
  getBrandArenaPalette,
} from '../game/arena3dDirector';
import { detectSoftwareWebGL } from '../game/webglUtils';
import { detectAdaptiveRenderProfile } from '../game/mobilePerformance';
import { coordinateMatchActors } from '../game/matchInteraction';
import { getWrestlerModelSpec } from '../game/wrestlerModelRegistry';
import {
  getWrestlingMoveSpecByAttackerClipId,
  resolveWrestlerFinisherMove,
} from '../game/wrestlingMoves';
import { classifyWrestlerArchetype, WRESTLER_ARCHETYPES } from '../game/wrestlerArchetypes';
import { getWrestlerPortrait } from '../game/catalog';
import {
  ArenaSponsorDeal,
  BookedSegment,
  CommentaryBeat,
  PromotionId,
  Wrestler,
} from '../game/types';
import { ArenaWorld, createArenaWorld } from './arena3d/arenaProps';
import { createContactShadowTexture, TitantronRenderer } from './arena3d/arenaTextures';
import {
  disposeRiggedModelActor,
  loadRiggedModelActor,
  RiggedModelActor,
  updateRiggedModelActor,
} from './arena3d/riggedModelActor';
import {
  createWrestlerRig,
  disposeWrestlerRig,
  updateRefereeRig,
  updateWrestlerRig,
  WrestlerRig,
} from './arena3d/wrestlerRig';
import { Camera, ChevronDown, ChevronUp, Eye, Flame, RotateCcw, Tv } from 'lucide-react';

export interface Arena3DStageProps {
  promotionId: PromotionId;
  segment: BookedSegment;
  participants: Wrestler[];
  activeBeat: CommentaryBeat | null;
  currentMinute: number;
  plannedTotal: number;
  liveHeat: number;
  isPlaying: boolean;
  audiblePaused: boolean;
  segFinished: boolean;
  managerName?: string;
  isTitleMatch: boolean;
  sponsorDeal?: ArenaSponsorDeal;
  titleName?: string;
  manualPyroKey?: number;
  forcedFinisherKey?: number;
  forcedFinisherWrestlerId?: string | null;
  onForcedFinisherComplete?: () => void;
  onAutoPairedMoveActiveChange?: (active: boolean) => void;
  onFirePyro?: () => void;
  onFinisherImpact?: () => void;
  onSwitchToBroadcast?: () => void;
}

const CAMERA_OPTIONS: { id: CameraPresetId; label: string }[] = [
  { id: 'auto', label: 'Auto' },
  { id: 'hard_cam', label: 'Hard' },
  { id: 'ringside', label: 'Ringside' },
  { id: 'ramp', label: 'Ramp' },
  { id: 'corner', label: 'Corner' },
  { id: 'overhead', label: 'Overhead' },
];

// Reusable module-scope math temporaries (zero per-frame allocations)
const _camTargetPos = new THREE.Vector3();
const _camLookTarget = new THREE.Vector3();

export function Arena3DStage({
  promotionId,
  segment,
  participants,
  activeBeat,
  currentMinute,
  plannedTotal,
  liveHeat,
  isPlaying,
  audiblePaused,
  segFinished,
  managerName,
  isTitleMatch,
  sponsorDeal,
  titleName,
  manualPyroKey = 0,
  forcedFinisherKey = 0,
  forcedFinisherWrestlerId = null,
  onForcedFinisherComplete,
  onAutoPairedMoveActiveChange,
  onFirePyro,
  onFinisherImpact,
  onSwitchToBroadcast,
}: Arena3DStageProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [cameraPreset, setCameraPreset] = useState<CameraPresetId>('auto');
  const [manualOrbit, setManualOrbit] = useState(false);
  const [hudCollapsed, setHudCollapsed] = useState(
    () => typeof window !== 'undefined' && window.innerWidth < 640
  );
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(max-width: 639px)');
    const onChange = (e: MediaQueryListEvent) => setHudCollapsed(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);
  const [cinemaClean, setCinemaClean] = useState(false);
  const [webglError, setWebglError] = useState(false);
  const [contextLost, setContextLost] = useState(false);
  const [finisherBanner, setFinisherBanner] = useState<{ move: string; attacker: string } | null>(null);
  const [pinCallout, setPinCallout] = useState<{ text: string; tone: 'count' | 'kickout' | 'bell' } | null>(null);
  const [flashVisible, setFlashVisible] = useState(false);
  const [activePairedAttr, setActivePairedAttr] = useState<string>('');
  const [liveSpotLabel, setLiveSpotLabel] = useState<string | null>(null);
  const [liveAutoCamera, setLiveAutoCamera] = useState<ActiveCameraAngle | null>(null);
  const finisherTimerRef = useRef<number>(0);
  const pinTimerRef = useRef<number>(0);
  const flashTimerRef = useRef<number>(0);

  const palette = useMemo(() => getBrandArenaPalette(promotionId), [promotionId]);

  const choreographyInput: ChoreographyInput = useMemo(
    () => ({
      segment,
      participants,
      activeBeat,
      currentMinute,
      plannedTotal,
      liveHeat,
      isPlaying,
      audiblePaused,
      segFinished,
      isTitleMatch,
      sponsorDeal,
    }),
    [
      segment,
      participants,
      activeBeat,
      currentMinute,
      plannedTotal,
      liveHeat,
      isPlaying,
      audiblePaused,
      segFinished,
      isTitleMatch,
      sponsorDeal,
    ]
  );

  const choreography: ChoreographyFrame = useMemo(
    () => computeChoreographyPlan(choreographyInput),
    [choreographyInput]
  );

  // Refs synced to latest React props so WebGL initializes once & never tears down
  const simRef = useRef({
    choreographyInput,
    choreography,
    participants,
    palette,
    liveHeat,
    isTitleMatch,
    sponsorDeal,
    titleName,
    cameraPreset,
    manualOrbit,
    isPlaying,
    manualPyroKey,
    forcedFinisherKey,
    forcedFinisherWrestlerId,
    onForcedFinisherComplete,
    onAutoPairedMoveActiveChange,
    onFinisherImpact,
  });
  simRef.current = {
    choreographyInput,
    choreography,
    participants,
    palette,
    liveHeat,
    isTitleMatch,
    sponsorDeal,
    titleName,
    cameraPreset,
    manualOrbit,
    isPlaying,
    manualPyroKey,
    forcedFinisherKey,
    forcedFinisherWrestlerId,
    onForcedFinisherComplete,
    onAutoPairedMoveActiveChange,
    onFinisherImpact,
  };

  const manualOrbitRef = useRef(manualOrbit);
  manualOrbitRef.current = manualOrbit;

  // Toggle HUD collapse with [H] key cleanly
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        return;
      }
      if (e.key === 'h' || e.key === 'H') {
        setHudCollapsed((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Initialize Three.js WebGL stage once inside dedicated empty mountRef container
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const renderProfile = detectAdaptiveRenderProfile(isSoftwareGl);
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: renderProfile.enableAntialias,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglError(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.88;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, renderProfile.maxPixelRatio));
    renderer.shadowMap.enabled = renderProfile.enableShadows;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const rect = container.getBoundingClientRect();
    const initW = Math.max(320, Math.floor(rect.width) || 800);
    const initH = Math.max(240, Math.floor(rect.height) || 450);
    renderer.setSize(initW, initH);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onContextRestored = () => {
      setContextLost(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#070A10');
    scene.fog = new THREE.FogExp2('#070A10', 0.0155);

    // Subtle studio environment reflections (keeps metallic trim sharp without washing out skin or ring mat)
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    scene.environmentIntensity = 0.28;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(40, initW / initH, 0.25, 130);
    camera.position.set(0, 4.9, 10.6);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.08;
    controls.enablePan = false;
    controls.minDistance = 4.2;
    controls.maxDistance = 26;
    controls.maxPolarAngle = Math.PI * 0.475;
    controls.target.set(0, 2.0, -0.5);
    controls.update();

    const onControlStart = () => {
      if (!manualOrbitRef.current) {
        setManualOrbit(true);
      }
    };
    controls.addEventListener('start', onControlStart);

    const maxAniso = Math.min(renderer.capabilities.getMaxAnisotropy(), renderProfile.maxAnisotropy);
    const titantron = new TitantronRenderer(maxAniso);
    const contactShadowTex = createContactShadowTexture();

    const initialSim = simRef.current;
    const arenaWorld: ArenaWorld = createArenaWorld(
      initialSim.palette,
      titantron.texture,
      maxAniso,
      initialSim.isTitleMatch,
      initialSim.sponsorDeal,
      {
        crowdCount: renderProfile.crowdCount,
        shadowMapSize: renderProfile.shadowMapSize,
        enableShadows: renderProfile.enableShadows,
      }
    );
    scene.add(arenaWorld.root);

    const rigs = new Map<string, WrestlerRig>();

    // Instantiate dedicated live 3D Referee actor
    const refereeRig = createWrestlerRig(null, contactShadowTex, {
      isReferee: true,
    });
    scene.add(refereeRig.root);

    let lastBrandSig = `${initialSim.palette.promotionId}|${initialSim.isTitleMatch}|${initialSim.sponsorDeal?.id ?? ''}`;
    let shakeTrauma = 0;
    let lastSpotKey = '';
    let lastImpactKey = -1;
    let lastFinisherKey = '';
    let lastPinKey = '';
    let lastManualPyroSeen = initialSim.manualPyroKey ?? 0;
    let lastForcedFinisherSeen = initialSim.forcedFinisherKey ?? 0;
    let activeForcedFinisher: {
      moveId: string;
      attackerId: string;
      elapsedSec: number;
      triggerKey: number;
    } | null = null;
    let activeAutoPairedMove: {
      moveId: string;
      attackerId: string;
      elapsedSec: number;
      durationSec: number;
      triggerKey: number;
    } | null = null;
    let lastAutoPairedKey = '';
    let lastAutoPairedHoldSent = false;
    let lastSegmentId = initialSim.choreographyInput.segment.id;
    let lastSegFinished = initialSim.choreographyInput.segFinished;
    let lastLiveSpotLabelSent = '';
    let lastLiveAutoCameraSent: ActiveCameraAngle | null = null;
    let lastPairedAttrSent = '';
    let slowMoTimer = 1;

    const riggedActors = new Map<string, RiggedModelActor>();
    const pendingRiggedLoads = new Set<string>();

    const syncRigs = (actors: ChoreographyFrame['actors'], roster: Wrestler[]) => {
      const neededIds = new Set(actors.map((a) => a.wrestlerId));
      for (const [id, rig] of rigs.entries()) {
        if (!neededIds.has(id)) {
          scene.remove(rig.root);
          disposeWrestlerRig(rig);
          rigs.delete(id);
        }
      }
      for (const [id, rActor] of riggedActors.entries()) {
        if (!neededIds.has(id)) {
          disposeRiggedModelActor(rActor);
          riggedActors.delete(id);
        }
      }
      for (const act of actors) {
        if (!rigs.has(act.wrestlerId) && !riggedActors.has(act.wrestlerId)) {
          const wrestler = roster.find((w) => w.id === act.wrestlerId);
          if (!wrestler) continue;
          // Immediate procedural rig ensures zero blank ring frames & automatic fallback
          const rig = createWrestlerRig(wrestler, contactShadowTex);
          rig.root.position.set(act.position.x, act.position.y, act.position.z);
          rig.root.rotation.y = act.yaw;
          scene.add(rig.root);
          rigs.set(act.wrestlerId, rig);

          // If a rigged GLB/FBX model is registered for this wrestler, load & swap seamlessly
          const modelSpec = getWrestlerModelSpec(wrestler.id);
          if (modelSpec && !pendingRiggedLoads.has(wrestler.id)) {
            pendingRiggedLoads.add(wrestler.id);
            loadRiggedModelActor(modelSpec, contactShadowTex, isSoftwareGl).then((loaded) => {
              pendingRiggedLoads.delete(wrestler.id);
              if (disposed || !loaded) {
                if (loaded) disposeRiggedModelActor(loaded);
                return;
              }
              const oldRig = rigs.get(wrestler.id);
              if (!oldRig) {
                // Wrestler left the ring while model was downloading
                disposeRiggedModelActor(loaded);
                return;
              }
              scene.remove(oldRig.root);
              disposeWrestlerRig(oldRig);
              rigs.delete(wrestler.id);
              scene.add(loaded.root);
              scene.add(loaded.shadowMesh);
              riggedActors.set(wrestler.id, loaded);
            });
          }
        }
      }
    };

    syncRigs(initialSim.choreography.actors, initialSim.participants);
    titantron.update(
      initialSim.palette,
      initialSim.participants,
      initialSim.choreography,
      initialSim.liveHeat,
      0,
      initialSim.titleName
    );

    let composer: EffectComposer | null = null;
    let bloomPass: UnrealBloomPass | null = null;
    let vignettePass: ShaderPass | null = null;
    let outputPass: OutputPass | null = null;

    if (renderProfile.enablePostProcessing) {
      renderer.compile(scene, camera);
      composer = new EffectComposer(renderer);
      composer.setPixelRatio(Math.min(window.devicePixelRatio || 1, renderProfile.maxPixelRatio));
      composer.setSize(initW, initH);
      composer.addPass(new RenderPass(scene, camera));

      // Restrained bloom: high threshold (0.95) so ONLY bright LEDs & pyro glow — never skin, tights, or canvas
      bloomPass = new UnrealBloomPass(new THREE.Vector2(initW, initH), 0.15, 0.28, 0.95);
      composer.addPass(bloomPass);

      vignettePass = new ShaderPass(VignetteShader);
      vignettePass.uniforms['offset'].value = 0.96;
      vignettePass.uniforms['darkness'].value = 0.68;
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
    let frameId = 0;
    let lastMs = performance.now();
    let elapsed = 0;
    let tronTickAccum = 0;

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
      // Pose/camera damping tracks wall-clock deltas (up to 0.22s) so 10fps software WebGL stays synced with live clock
      const poseDt = Math.min(rawDt, 0.22);
      const sim = simRef.current;

      // Apply brief impact slow-motion dilation smoothly
      const stepTime = sim.isPlaying ? dt * slowMoTimer : dt * 0.25;
      elapsed += stepTime;

      // Update branding dynamically if promotion/title/sponsor changes between segments
      const nextBrandSig = `${sim.palette.promotionId}|${sim.isTitleMatch}|${sim.sponsorDeal?.id ?? ''}`;
      if (nextBrandSig !== lastBrandSig) {
        lastBrandSig = nextBrandSig;
        arenaWorld.updateBranding(sim.palette, sim.isTitleMatch, maxAniso, sim.sponsorDeal);
      }

      // Latch player-triggered paired finisher cleanly without tearing down WebGL
      const pairedDt = sim.isPlaying ? Math.min(rawDt, 0.25) * slowMoTimer : 0;

      if (
        sim.choreographyInput.segment.id !== lastSegmentId ||
        sim.choreographyInput.currentMinute <= 1
      ) {
        lastSegmentId = sim.choreographyInput.segment.id;
        lastAutoPairedKey = '';
        if (activeAutoPairedMove || lastAutoPairedHoldSent) {
          activeAutoPairedMove = null;
          lastAutoPairedHoldSent = false;
          sim.onAutoPairedMoveActiveChange?.(false);
        }
      }

      if (sim.forcedFinisherKey > lastForcedFinisherSeen && sim.forcedFinisherWrestlerId) {
        lastForcedFinisherSeen = sim.forcedFinisherKey;
        const moveSpec = resolveWrestlerFinisherMove(sim.forcedFinisherWrestlerId);
        if (moveSpec) {
          activeAutoPairedMove = null;
          if (lastAutoPairedHoldSent) {
            lastAutoPairedHoldSent = false;
            sim.onAutoPairedMoveActiveChange?.(false);
          }
          activeForcedFinisher = {
            moveId: moveSpec.id,
            attackerId: sim.forcedFinisherWrestlerId,
            elapsedSec: 0,
            triggerKey: sim.forcedFinisherKey,
          };
        }
      }

      if (activeForcedFinisher) {
        activeForcedFinisher.elapsedSec += pairedDt;
        const moveSpec = resolveWrestlerFinisherMove(activeForcedFinisher.attackerId);
        if (
          !moveSpec ||
          activeForcedFinisher.elapsedSec > moveSpec.durationSec + 0.65 ||
          sim.choreographyInput.segFinished
        ) {
          activeForcedFinisher = null;
          sim.onForcedFinisherComplete?.();
        }
      } else if (activeAutoPairedMove) {
        if (!sim.choreographyInput.audiblePaused && !sim.choreographyInput.segFinished) {
          activeAutoPairedMove.elapsedSec += pairedDt;
        }
        if (
          activeAutoPairedMove.elapsedSec > activeAutoPairedMove.durationSec + 0.35 ||
          sim.choreographyInput.segFinished ||
          sim.choreographyInput.audiblePaused
        ) {
          activeAutoPairedMove = null;
          if (lastAutoPairedHoldSent) {
            lastAutoPairedHoldSent = false;
            sim.onAutoPairedMoveActiveChange?.(false);
          }
        }
      }

      const latchedMove = activeForcedFinisher ?? activeAutoPairedMove;
      const motionInput = latchedMove
        ? {
            ...sim.choreographyInput,
            forcedFinisher: {
              moveId: latchedMove.moveId,
              attackerId: latchedMove.attackerId,
              elapsedSec: Math.max(0, latchedMove.elapsedSec),
              triggerKey: latchedMove.triggerKey,
            },
          }
        : sim.choreographyInput;

      // Evaluate dynamic continuous sub-minute choreography & physics signals
      let dynamicFrame = evaluateChoreographyMotion(
        sim.choreography,
        motionInput,
        elapsed
      );

      // Auto-latch any general paired wrestling move once entered so its full sequence plays without minute-tick truncation
      const autoKey = `${sim.choreographyInput.segment.id}|${sim.choreographyInput.currentMinute}|${sim.choreographyInput.activeBeat?.tag ?? ''}`;
      const matchedAutoActor =
        !activeForcedFinisher &&
        !activeAutoPairedMove &&
        autoKey !== lastAutoPairedKey &&
        sim.isPlaying &&
        !sim.choreographyInput.audiblePaused &&
        !sim.choreographyInput.segFinished
          ? dynamicFrame.actors.find((a) => {
              const spec = getWrestlingMoveSpecByAttackerClipId(a.pairedMoveClipId);
              return Boolean(spec && spec.ownership === 'general');
            })
          : undefined;
      if (matchedAutoActor) {
        const matchedSpec = getWrestlingMoveSpecByAttackerClipId(
          matchedAutoActor.pairedMoveClipId
        )!;
        lastAutoPairedKey = autoKey;
        activeAutoPairedMove = {
          moveId: matchedSpec.id,
          attackerId: matchedAutoActor.wrestlerId,
          elapsedSec: 0,
          durationSec: matchedSpec.durationSec,
          triggerKey: Math.floor(elapsed * 10) + 100,
        };
        if (!lastAutoPairedHoldSent) {
          lastAutoPairedHoldSent = true;
          sim.onAutoPairedMoveActiveChange?.(true);
        }
        dynamicFrame = evaluateChoreographyMotion(
          sim.choreography,
          {
            ...sim.choreographyInput,
            forcedFinisher: {
              moveId: activeAutoPairedMove.moveId,
              attackerId: activeAutoPairedMove.attackerId,
              elapsedSec: 0,
              triggerKey: activeAutoPairedMove.triggerKey,
            },
          },
          elapsed
        );
      }

      const nextPairedAttr =
        dynamicFrame.actors.find((a) => a.pairedMoveClipId)?.pairedMoveClipId ?? '';
      if (nextPairedAttr !== lastPairedAttrSent) {
        lastPairedAttrSent = nextPairedAttr;
        setActivePairedAttr(nextPairedAttr);
      }
      const nextLiveSpotLabel = nextPairedAttr ? dynamicFrame.spotLabel : '';
      if (nextLiveSpotLabel !== lastLiveSpotLabelSent) {
        lastLiveSpotLabelSent = nextLiveSpotLabel;
        setLiveSpotLabel(nextLiveSpotLabel || null);
      }
      if (dynamicFrame.autoCamera !== lastLiveAutoCameraSent) {
        lastLiveAutoCameraSent = dynamicFrame.autoCamera;
        setLiveAutoCamera(dynamicFrame.autoCamera);
      }
      slowMoTimer = THREE.MathUtils.damp(
        slowMoTimer,
        dynamicFrame.motion.slowMoFactor,
        10,
        poseDt
      );

      // Sync wrestler rigs with current participants & spot state
      syncRigs(dynamicFrame.actors, sim.participants);

      const spotKey = `${dynamicFrame.spotLabel}|${dynamicFrame.spotTag}|${dynamicFrame.actors[0]?.pose ?? ''}`;
      let spotChanged = false;
      if (spotKey !== lastSpotKey) {
        lastSpotKey = spotKey;
        spotChanged = true;
        if (dynamicFrame.impactShake > 0) {
          shakeTrauma = Math.min(1, shakeTrauma + dynamicFrame.impactShake);
        }
      }
      if (
        dynamicFrame.motion.impactPulseKey > 0 &&
        dynamicFrame.motion.impactPulseKey !== lastImpactKey
      ) {
        lastImpactKey = dynamicFrame.motion.impactPulseKey;
        shakeTrauma = Math.min(1, shakeTrauma + (dynamicFrame.motion.finisherActive ? 0.58 : 0.36));
      }

      if (sim.manualPyroKey > lastManualPyroSeen) {
        lastManualPyroSeen = sim.manualPyroKey;
        shakeTrauma = Math.min(1, shakeTrauma + 0.34);
        window.clearTimeout(flashTimerRef.current);
        setFlashVisible(true);
        flashTimerRef.current = window.setTimeout(() => setFlashVisible(false), 180);
      }

      // Transient Finisher Callout & Impact Flash (fires strictly on transition, never 60Hz)
      const finKey = dynamicFrame.motion.finisherActive
        ? `${dynamicFrame.motion.finisherMoveName}|${dynamicFrame.motion.impactPulseKey}|${sim.choreographyInput.currentMinute}`
        : '';
      if (finKey && finKey !== lastFinisherKey) {
        lastFinisherKey = finKey;
        const attIdx = dynamicFrame.motion.finisherAttackerIdx ?? 0;
        const attackerName = sim.participants[attIdx]?.name ?? 'Superstar';
        const moveName = dynamicFrame.motion.finisherMoveName ?? 'Finisher';
        setFinisherBanner({ move: moveName, attacker: attackerName });
        setFlashVisible(true);
        sim.onFinisherImpact?.();
        window.clearTimeout(flashTimerRef.current);
        window.clearTimeout(finisherTimerRef.current);
        flashTimerRef.current = window.setTimeout(() => setFlashVisible(false), 220);
        finisherTimerRef.current = window.setTimeout(() => setFinisherBanner(null), 2200);
      } else if (!finKey) {
        lastFinisherKey = '';
      }

      // Transient Pinfall Count & 2.9 Near-Fall Kickout Callout (transition-only, never 60Hz)
      if (sim.choreographyInput.segFinished && !lastSegFinished) {
        window.clearTimeout(pinTimerRef.current);
        setPinCallout(null);
        lastPinKey = '';
      }
      lastSegFinished = sim.choreographyInput.segFinished;

      const pinBeat = dynamicFrame.motion.pinCountBeat ?? 0;
      const isKickout = Boolean(dynamicFrame.motion.isNearFallKickout);
      const nextPinKey = isKickout
        ? `kickout|${dynamicFrame.motion.impactPulseKey}|${sim.choreographyInput.currentMinute}`
        : pinBeat > 0
          ? `count|${pinBeat}|${sim.choreographyInput.currentMinute}`
          : '';
      if (nextPinKey && nextPinKey !== lastPinKey) {
        lastPinKey = nextPinKey;
        window.clearTimeout(pinTimerRef.current);
        if (isKickout) {
          setPinCallout({ text: '2.9! KICKOUT!', tone: 'kickout' });
          pinTimerRef.current = window.setTimeout(() => setPinCallout(null), 1350);
        } else if (pinBeat >= 3) {
          setPinCallout({ text: '1 · 2 · 3! BELL!', tone: 'bell' });
          pinTimerRef.current = window.setTimeout(() => setPinCallout(null), 1800);
        } else {
          setPinCallout({
            text: pinBeat === 1 ? 'ONE!' : 'TWO! NEAR FALL!',
            tone: 'count',
          });
          pinTimerRef.current = window.setTimeout(() => setPinCallout(null), 1100);
        }
      } else if (!nextPinKey && lastPinKey) {
        lastPinKey = '';
      }

      shakeTrauma = Math.max(0, shakeTrauma - poseDt * 1.9);

      arenaWorld.update(
        dt,
        elapsed,
        sim.liveHeat,
        dynamicFrame.props,
        dynamicFrame.impactShake,
        sim.palette,
        dynamicFrame.motion,
        sim.manualPyroKey
      );
      const currentMatSurfaceY = arenaWorld.getCurrentMatSurfaceY();

      const coordinated = coordinateMatchActors(dynamicFrame.actors);
      const matchFatigue = Math.max(
        0,
        Math.min(
          1,
          sim.choreographyInput.currentMinute / Math.max(1, sim.choreographyInput.plannedTotal)
        )
      );
      const baseAnimCtx = {
        segFinished: sim.choreographyInput.segFinished,
        fatigue01: matchFatigue,
      };
      // Update grounded paired carriers BEFORE airborne partners so we can weld vertical grounding offsets
      const groundedFirst = [...coordinated.actors].sort((a, b) => {
        const aa = a.preservePairedTransform && a.pairedMoveAirborne ? 1 : 0;
        const bb = b.preservePairedTransform && b.pairedMoveAirborne ? 1 : 0;
        return aa - bb;
      });
      let pairedCarrierOffsetY = 0;
      for (const actor of groundedFirst) {
        const rActor = riggedActors.get(actor.wrestlerId);
        if (rActor) {
          const wObj = sim.participants.find((w) => w.id === actor.wrestlerId);
          const arch = rActor.spec.archetype ?? (wObj ? classifyWrestlerArchetype(wObj) : 'athletic_all_rounder');
          const tempoScale = WRESTLER_ARCHETYPES[arch]?.movementTempoScale ?? 1.0;
          const pairOffset =
            actor.preservePairedTransform && actor.pairedMoveAirborne ? pairedCarrierOffsetY : 0;
          updateRiggedModelActor(
            rActor,
            actor,
            actor.pairedMoveClipId ? pairedDt : dt,
            { ...baseAnimCtx, tempoScale },
            currentMatSurfaceY,
            pairOffset
          );
          if (actor.preservePairedTransform && !actor.pairedMoveAirborne) {
            pairedCarrierOffsetY = rActor.lastGrounding.appliedOffsetY;
          }
          continue;
        }
        const rig = rigs.get(actor.wrestlerId);
        if (rig) {
          updateWrestlerRig(rig, actor, elapsed, poseDt, currentMatSurfaceY);
        }
      }
      updateRefereeRig(refereeRig, dynamicFrame.referee, elapsed, poseDt, currentMatSurfaceY);

      (window as any).__BOOKER_3D_DIAG__ = {
        renderTier: renderProfile.tier,
        spotLabel: dynamicFrame.spotLabel,
        spotTag: dynamicFrame.spotTag,
        pinCountBeat: dynamicFrame.motion.pinCountBeat ?? 0,
        isNearFallKickout: Boolean(dynamicFrame.motion.isNearFallKickout),
        finisherActive: Boolean(dynamicFrame.motion.finisherActive),
        activePairedClipId: nextPairedAttr || null,
        matSurfaceY: Number(currentMatSurfaceY.toFixed(4)),
        riggedActors: Array.from(riggedActors.values()).map((ra) => {
          const snap = ra.controller.getSnapshot();
          return {
            wrestlerId: ra.wrestlerId,
            displayName: ra.spec.displayName,
            boneCount: ra.boneCount,
            skinnedMeshCount: ra.skinnedMeshCount,
            hasTextures: ra.hasTextures,
            activeState: snap.activeState,
            activeClipId: snap.activeClipId,
            exhaustion: snap.exhaustion,
            registeredClipIds: snap.registeredClipIds,
            y: Number(ra.root.position.y.toFixed(3)),
            x: Number(ra.root.position.x.toFixed(3)),
            z: Number(ra.root.position.z.toFixed(3)),
            surfaceY: Number(ra.lastGrounding.surfaceY.toFixed(4)),
            lowestFootY: Number(ra.lastGrounding.lowestFootY.toFixed(4)),
            footClearance: Number(ra.lastGrounding.footClearance.toFixed(4)),
            isAirborne: ra.lastGrounding.isAirborne,
          };
        }),
        proceduralActorIds: Array.from(rigs.keys()),
      };

      // Update LED Titantron immediately on spot changes and at ~6Hz cadence
      tronTickAccum += rawDt;
      if (spotChanged || tronTickAccum >= 0.16) {
        tronTickAccum = 0;
        titantron.update(
          sim.palette,
          sim.participants,
          dynamicFrame,
          sim.liveHeat,
          Math.floor(elapsed * 6),
          sim.titleName
        );
      }

      // Camera Director glide (canceled automatically while user drags OrbitControls)
      if (!sim.manualOrbit) {
        const activePreset =
          sim.cameraPreset === 'auto' ? dynamicFrame.autoCamera : sim.cameraPreset;
        const camRig = computeCameraRigTarget(activePreset, dynamicFrame, elapsed);

        const shakeMag = shakeTrauma * shakeTrauma * 0.22;
        const sx = shakeMag > 0.001 ? Math.sin(elapsed * 43) * shakeMag : 0;
        const sy = shakeMag > 0.001 ? Math.cos(elapsed * 37) * shakeMag : 0;

        _camTargetPos.set(camRig.position.x + sx, camRig.position.y + sy, camRig.position.z);
        _camLookTarget.set(camRig.lookAt.x, camRig.lookAt.y, camRig.lookAt.z);

        const camLerp = 1 - Math.exp(-4.2 * poseDt);
        camera.position.lerp(_camTargetPos, camLerp);
        controls.target.lerp(_camLookTarget, camLerp);
        const nextFov = THREE.MathUtils.damp(camera.fov, camRig.fov, 5.0, poseDt);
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
      clearTimeout(finisherTimerRef.current);
      clearTimeout(pinTimerRef.current);
      clearTimeout(flashTimerRef.current);
      resizeObserver.disconnect();
      controls.removeEventListener('start', onControlStart);
      controls.dispose();
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);

      for (const rig of rigs.values()) {
        disposeWrestlerRig(rig);
      }
      rigs.clear();
      for (const rActor of riggedActors.values()) {
        disposeRiggedModelActor(rActor);
      }
      riggedActors.clear();
      disposeWrestlerRig(refereeRig);
      arenaWorld.dispose();
      titantron.dispose();
      contactShadowTex.dispose();
      envTex.dispose();
      bloomPass?.dispose();
      vignettePass?.dispose();
      outputPass?.dispose();
      composer?.dispose();
      renderer.dispose();
      delete (window as any).__BOOKER_3D_DIAG__;
    };
  }, []);

  const lowerActor = participants[choreography.lowerThirdActorIndex] ?? participants[0] ?? null;
  const lowerPortrait = lowerActor ? getWrestlerPortrait(lowerActor) : null;
  const effectiveAutoCamera = liveAutoCamera ?? choreography.autoCamera;
  const activeCameraLabel =
    cameraPreset === 'auto'
      ? `AUTO · ${effectiveAutoCamera.replace('_', ' ').toUpperCase()}`
      : cameraPreset.replace('_', ' ').toUpperCase();

  if (webglError) {
    return (
      <div
        data-testid="arena-3d-fallback"
        className="rounded-lg border border-brand-line bg-brand-canvas p-8 text-center space-y-3 min-h-[360px] flex flex-col items-center justify-center"
      >
        <div className="font-display text-2xl font-bold text-brand-ink">
          3D Broadcast Renderer Unavailable
        </div>
        <p className="text-xs text-brand-muted max-w-md">
          Hardware or software WebGL could not initialize on this browser tab. Switch to TV Broadcast mode for instant play-by-play cards.
        </p>
        {onSwitchToBroadcast && (
          <button
            type="button"
            onClick={onSwitchToBroadcast}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-brand-accent hover:bg-brand-accent-hover text-brand-accent-ink text-xs font-semibold cursor-pointer"
          >
            <Tv className="h-3.5 w-3.5" />
            Switch to TV Broadcast View
          </button>
        )}
      </div>
    );
  }

  return (
    <div
      data-testid="arena-3d-stage"
      data-camera-mode={cameraPreset}
      data-auto-angle={effectiveAutoCamera}
      data-spot-pose={choreography.actors[0]?.pose ?? 'idle'}
      data-hud-collapsed={hudCollapsed ? 'true' : 'false'}
      data-pyro-active={choreography.props.pyroActive || manualPyroKey > 0 ? 'true' : 'false'}
      data-finisher-active={finisherBanner ? 'true' : 'false'}
      data-paired-move={activePairedAttr || 'none'}
      className="relative w-full h-[360px] sm:h-[440px] lg:h-[480px] rounded-lg border border-brand-line bg-brand-canvas overflow-hidden select-none"
    >
      {/* Dedicated Empty WebGL Mount Container */}
      <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

      {/* Brief Warm Gold Impact / Pyro Flash Pulse (solid alpha only, zero backdrop-blur) */}
      {flashVisible && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'radial-gradient(circle at 50% 55%, rgba(253,224,71,0.34) 0%, rgba(251,146,60,0.12) 48%, rgba(0,0,0,0) 78%)',
          }}
        />
      )}

      {/* Dramatic Finisher Impact Callout Banner */}
      {!cinemaClean && finisherBanner && (
        <div className="pointer-events-none absolute top-11 sm:top-14 left-1/2 -translate-x-1/2 z-10 px-3 sm:px-4 py-1 sm:py-1.5 rounded border border-[#FDE047] bg-[#0B0E14]/92 text-center shadow-lg max-w-[90%]">
          <div className="text-[9px] font-bold uppercase tracking-[0.2em] text-[#FDE047]">
            Signature Finisher
          </div>
          <div className="font-display text-sm sm:text-xl font-extrabold italic tracking-wide text-white leading-tight truncate">
            {finisherBanner.attacker} — {finisherBanner.move}!
          </div>
        </div>
      )}

      {/* Live Pinfall Count & 2.9 Near-Fall Kickout Callout */}
      {!cinemaClean && pinCallout && !finisherBanner && (
        <div
          data-testid="pin-count-callout"
          className={`pointer-events-none absolute top-11 sm:top-14 left-1/2 -translate-x-1/2 z-10 px-3.5 py-1 rounded border text-center shadow-lg ${
            pinCallout.tone === 'kickout'
              ? 'border-[#F97316] bg-[#1C0F0A]/92 text-[#FDBA74]'
              : pinCallout.tone === 'bell'
                ? 'border-[#22C55E] bg-[#091A12]/92 text-[#86EFAC]'
                : 'border-[#FDE047] bg-[#0B0E14]/92 text-[#FDE047]'
          }`}
        >
          <div className="font-display text-base sm:text-2xl font-extrabold italic tracking-wider whitespace-nowrap">
            {pinCallout.text}
          </div>
        </div>
      )}

      {/* Top-Left Compact Broadcast Bug (ultra-lean on mobile <640px) */}
      {!cinemaClean && (
        <div className="pointer-events-none absolute top-2 left-2 sm:top-3 sm:left-3 flex flex-col items-start gap-1 sm:gap-1.5 max-w-[68%]">
          <div className="inline-flex items-center gap-1.5 sm:gap-2 px-2 sm:px-2.5 py-0.5 sm:py-1 rounded bg-brand-canvas/90 border border-brand-line max-w-full">
            <span
              className={`px-1.5 py-0.5 rounded text-[9px] sm:text-[10px] font-bold tracking-wider shrink-0 ${
                audiblePaused
                  ? 'bg-brand-accent text-brand-accent-ink'
                  : segFinished
                    ? 'bg-[#22A06B] text-[#0B0E14]'
                    : 'bg-[#C84654] text-[#F2F5FA]'
              }`}
            >
              {audiblePaused ? 'AUDIBLE' : segFinished ? 'FINAL' : 'LIVE'}
            </span>
            <span className="font-display text-xs sm:text-sm font-bold tracking-wide text-brand-ink truncate">
              {palette.label}
            </span>
            <span className="font-mono-num text-[10px] sm:text-[11px] text-brand-accent-text border-l border-brand-line pl-1.5 sm:pl-2 shrink-0">
              {currentMinute}&apos;/{plannedTotal}&apos;
            </span>
          </div>
          {(titleName || sponsorDeal || managerName) && (
            <div className="hidden sm:inline-flex flex-wrap items-center gap-x-2 gap-y-0.5 px-2.5 py-1 rounded bg-brand-canvas/88 border border-brand-line text-[11px] text-brand-muted">
              {titleName && <span className="text-brand-accent-text font-semibold">{titleName}</span>}
              {sponsorDeal && <span>Presented by {sponsorDeal.brandName}</span>}
              {managerName && <span>Ringside: {managerName}</span>}
            </div>
          )}
          {lowerActor && choreography.lowerThirdMode && (
            <div className="hidden sm:flex items-center gap-2 px-2.5 py-1.5 rounded bg-brand-canvas/92 border border-brand-line-strong max-w-[250px]">
              <div className="h-8 w-8 rounded overflow-hidden border border-brand-accent bg-brand-elevated shrink-0 flex items-center justify-center">
                {lowerPortrait ? (
                  <img
                    src={lowerPortrait}
                    alt={lowerActor.name}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover object-top"
                  />
                ) : (
                  <span className="font-display text-xs font-bold text-brand-accent-text">
                    {lowerActor.monogram}
                  </span>
                )}
              </div>
              <div className="min-w-0">
                <div className="text-[9px] font-bold uppercase tracking-wider text-brand-accent-text truncate">
                  {choreography.lowerThirdMode === 'cashin'
                    ? 'Money in the Bank Cash-In'
                    : choreography.lowerThirdMode === 'turn'
                      ? 'Alignment Turn'
                      : choreography.lowerThirdMode === 'finish'
                        ? isTitleMatch
                          ? 'Championship Decision'
                          : 'Segment Winner'
                        : choreography.lowerThirdMode === 'entrance'
                          ? 'Making Way to the Ring'
                          : 'In the Squared Circle'}
                </div>
                <div className="font-display text-sm font-bold leading-tight text-brand-ink truncate">
                  {lowerActor.name}
                </div>
                <div className="text-[10px] text-brand-muted truncate">
                  {lowerActor.alignment.toUpperCase()} · {lowerActor.style} · {lowerActor.finisher}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Top-Right Camera & Spot Readout + Cinema Clean Toggle */}
      <div className="pointer-events-none absolute top-2 right-2 sm:top-3 sm:right-3 flex items-start gap-1.5 max-w-[56%] sm:max-w-[68%]">
        {!cinemaClean && (
          <div className="hidden sm:flex items-center gap-2 px-2.5 py-1 rounded bg-brand-canvas/90 border border-brand-line text-[11px] min-w-0">
            <span
              data-testid="arena-camera-badge"
              className="hidden xl:inline font-mono-num text-brand-muted shrink-0"
            >
              {activeCameraLabel}
            </span>
            <span
              data-testid="arena-spot-label"
              className="text-brand-accent-text font-semibold xl:border-l xl:border-brand-line xl:pl-2 leading-tight max-w-[360px] lg:max-w-[460px] break-words"
            >
              {liveSpotLabel ?? choreography.spotLabel}
            </span>
          </div>
        )}
        <button
          type="button"
          onClick={() => setCinemaClean((c) => !c)}
          aria-label={cinemaClean ? 'Show broadcast overlays' : 'Cinema clean view'}
          title={cinemaClean ? 'Show overlays' : 'Cinema clean view'}
          className="pointer-events-auto inline-flex items-center gap-1 px-2 py-1 rounded bg-brand-canvas/90 border border-brand-line text-[11px] text-brand-muted hover:text-brand-ink hover:border-brand-accent cursor-pointer"
        >
          <Eye className="h-3.5 w-3.5" />
          <span className="hidden md:inline">{cinemaClean ? 'Overlays' : 'Clean'}</span>
        </button>
      </div>

      {/* Context-Lost Recovery Banner */}
      {contextLost && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-brand-canvas/85">
          <div className="px-4 py-2 rounded border border-brand-accent bg-brand-surface text-xs text-brand-ink">
            Restoring 3D Arena WebGL context...
          </div>
        </div>
      )}

      {/* Collapsible Bottom Camera Control Dock (single-row scroll on mobile, centered wrap on desktop) */}
      {!cinemaClean && (
        <div className="pointer-events-none absolute bottom-1.5 sm:bottom-2 left-1/2 -translate-x-1/2 flex flex-col items-center gap-1 w-[calc(100%-0.75rem)] max-w-[96%]">
          <button
            type="button"
            onClick={() => setHudCollapsed((h) => !h)}
            aria-expanded={!hudCollapsed}
            aria-label={hudCollapsed ? 'Show 3D camera controls' : 'Hide 3D camera controls'}
            className="pointer-events-auto inline-flex items-center gap-1 px-2.5 py-0.5 rounded bg-brand-canvas/92 border border-brand-line text-[10px] font-medium text-brand-muted hover:text-brand-ink hover:border-brand-accent cursor-pointer whitespace-nowrap"
          >
            {hudCollapsed ? (
              <>
                <ChevronUp className="h-3 w-3" />
                <span>Cameras</span>
                <span className="hidden sm:inline">[H]</span>
              </>
            ) : (
              <>
                <ChevronDown className="h-3 w-3" />
                <span>Hide Dock</span>
                <span className="hidden sm:inline">[H]</span>
              </>
            )}
          </button>

          {!hudCollapsed && (
            <div
              className="pointer-events-auto flex flex-nowrap sm:flex-wrap overflow-x-auto sm:overflow-visible justify-start sm:justify-center items-center gap-1 px-1.5 sm:px-2 py-1 rounded-md bg-brand-canvas/92 border border-brand-line max-w-full"
              role="group"
              aria-label="3D Arena camera angles"
            >
              <span className="inline-flex items-center px-1 text-[10px] text-brand-muted shrink-0">
                <Camera className="h-3 w-3 text-brand-accent-text" />
              </span>
              {CAMERA_OPTIONS.map((opt) => {
                const active = cameraPreset === opt.id && !manualOrbit;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      setCameraPreset(opt.id);
                      setManualOrbit(false);
                    }}
                    className={`px-2 py-1 sm:py-0.5 rounded text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-brand-accent text-brand-accent-ink font-semibold'
                        : 'bg-brand-surface text-brand-muted hover:text-brand-ink border border-brand-line'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
              {onFirePyro && (
                <button
                  type="button"
                  onClick={onFirePyro}
                  aria-label="Fire arena pyro"
                  className="inline-flex items-center gap-1 px-2.5 py-1 sm:py-0.5 rounded text-[11px] font-semibold bg-[#B45309] hover:bg-[#D97706] text-[#FFFBEB] border border-[#FBBF24] cursor-pointer whitespace-nowrap shrink-0 ml-0.5 transition-colors"
                >
                  <Flame className="h-3 w-3" />
                  <span>Pyro</span>
                </button>
              )}
              {manualOrbit && (
                <button
                  type="button"
                  onClick={() => setManualOrbit(false)}
                  className="inline-flex items-center gap-1 px-2 py-1 sm:py-0.5 rounded text-[11px] font-medium bg-brand-elevated border border-brand-accent text-brand-accent-text cursor-pointer whitespace-nowrap shrink-0"
                >
                  <RotateCcw className="h-3 w-3" />
                  Reset
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
