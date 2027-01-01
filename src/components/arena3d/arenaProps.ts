import * as THREE from 'three';
import {
  ArenaMotionSignals,
  ArenaPropConfig,
  BrandArenaPalette,
  RING_MAT_Y,
} from '../../game/arena3dDirector';
import {
  ArenaRibbonRenderer,
  createApronTexture,
  createCageWireTexture,
  createLightBeamTexture,
  createMatBumpTexture,
  createRingMatTexture,
  createWoodTableTexture,
} from './arenaTextures';
import { ArenaSponsorDeal } from '../../game/types';

// Reusable scratch helpers (zero GC inside frame loop)
const _dummy = new THREE.Object3D();
const _color = new THREE.Color();

interface CrowdSeed {
  x: number;
  y: number;
  z: number;
  phase: number;
  scale: number;
}

interface FlashSeed {
  x: number;
  y: number;
  z: number;
  nextAt: number;
  life: number;
}

interface ParticleSlot {
  active: boolean;
  life: number;
  maxLife: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rotY: number;
  rotVel: number;
  scale: number;
  kind: 'pyro' | 'dust' | 'confetti';
  color: THREE.Color;
}

interface RopeRefs {
  left: THREE.Mesh[];
  right: THREE.Mesh[];
  north: THREE.Mesh[];
  south: THREE.Mesh[];
}

export interface ArenaWorld {
  root: THREE.Group;
  ringMatMesh: THREE.Mesh;
  apronMeshes: THREE.Mesh[];
  titantronMesh: THREE.Mesh;
  cageGroup: THREE.Group;
  ladderGroup: THREE.Group;
  suspendedBelt: THREE.Group;
  suspendedBriefcase: THREE.Group;
  promoTableGroup: THREE.Group;
  podiumGroup: THREE.Group;
  chairsGroup: THREE.Group;
  breakTableGroup: THREE.Group;
  breakTableLeftHalf: THREE.Mesh;
  breakTableRightHalf: THREE.Mesh;
  ringSpotLight: THREE.SpotLight;
  stageSpotLight: THREE.PointLight;
  update: (
    dt: number,
    timeSec: number,
    liveHeat: number,
    props: ArenaPropConfig,
    impactBurst: number,
    palette: BrandArenaPalette,
    motion?: ArenaMotionSignals,
    manualPyroKey?: number
  ) => void;
  updateBranding: (
    palette: BrandArenaPalette,
    isTitleMatch: boolean,
    maxAnisotropy: number,
    sponsorDeal?: ArenaSponsorDeal
  ) => void;
  getCurrentMatSurfaceY: () => number;
  dispose: () => void;
}

export interface ArenaWorldQualityOptions {
  crowdCount?: number;
  shadowMapSize?: 512 | 1024 | 2048;
  enableShadows?: boolean;
}

export function createArenaWorld(
  palette: BrandArenaPalette,
  titantronTex: THREE.CanvasTexture,
  maxAnisotropy: number,
  isTitleMatch: boolean,
  sponsorDeal?: ArenaSponsorDeal,
  quality?: ArenaWorldQualityOptions
): ArenaWorld {
  const root = new THREE.Group();
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const texs: THREE.Texture[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };

  // Materials palette
  const floorMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#0C0F16',
      roughness: 0.86,
      metalness: 0.08,
    })
  );
  const darkMetalMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#1E2533',
      roughness: 0.34,
      metalness: 0.84,
    })
  );
  const chromeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#CBD5E1',
      roughness: 0.22,
      metalness: 0.9,
    })
  );
  const goldMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#E5B84B',
      roughness: 0.18,
      metalness: 0.92,
    })
  );
  const woodTex = createWoodTableTexture(maxAnisotropy);
  texs.push(woodTex);
  const woodMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: woodTex,
      roughness: 0.82,
      metalness: 0.04,
    })
  );
  const brandPadMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: palette.primaryHex,
      roughness: 0.45,
      metalness: 0.16,
    })
  );
  const ropeTopMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: palette.ropeTopHex,
      roughness: 0.48,
      metalness: 0.12,
    })
  );
  const ropeMidMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: palette.ropeMidHex,
      roughness: 0.48,
      metalness: 0.12,
    })
  );
  const ledStripMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: palette.primaryHex,
      emissive: palette.primaryHex,
      emissiveIntensity: 1.45,
      roughness: 0.25,
      metalness: 0.1,
    })
  );
  const monitorScreenMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#38BDF8',
      emissive: '#38BDF8',
      emissiveIntensity: 0.75,
      roughness: 0.25,
    })
  );

  // 1. Stadium Arena Concrete Floor & Tiered Bowl
  const floor = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(64, 48)), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  root.add(floor);

  const bowlWallMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#121826',
      roughness: 0.88,
      metalness: 0.08,
      side: THREE.DoubleSide,
    })
  );
  for (let t = 0; t < 3; t++) {
    const rInner = 11.5 + t * 4.2;
    const rOuter = rInner + 3.8;
    const riser = new THREE.Mesh(
      trackGeo(
        new THREE.CylinderGeometry(
          rOuter,
          rInner,
          2.2 + t * 1.4,
          28,
          1,
          true,
          Math.PI + 0.44,
          Math.PI * 2 - 0.88
        )
      ),
      bowlWallMat
    );
    riser.position.y = 0.8 + t * 1.4;
    root.add(riser);

    const deck = new THREE.Mesh(
      trackGeo(
        new THREE.RingGeometry(
          rInner - 0.6,
          rOuter + 0.2,
          28,
          1,
          Math.PI * 0.5 - 0.44,
          Math.PI * 2 - 0.88
        )
      ),
      bowlWallMat
    );
    deck.rotation.x = -Math.PI / 2;
    deck.rotation.z = -Math.PI * 0.5;
    deck.position.y = 1.62 + t * 1.45;
    root.add(deck);
  }

  // 360-Degree Arena LED Fascia Ribbon wrapping between Tier 1 & Tier 2
  const ribbonRenderer = new ArenaRibbonRenderer(maxAnisotropy);
  ribbonRenderer.texture.repeat.set(-4, 1);
  ribbonRenderer.update(palette, 50, isTitleMatch);
  const fasciaMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: ribbonRenderer.texture,
      emissive: '#ffffff',
      emissiveMap: ribbonRenderer.texture,
      emissiveIntensity: 0.78,
      roughness: 0.35,
      metalness: 0.08,
      side: THREE.BackSide,
    })
  );
  const fasciaMesh = new THREE.Mesh(
    trackGeo(
      new THREE.CylinderGeometry(
        15.1,
        15.1,
        0.86,
        40,
        1,
        true,
        Math.PI + 0.44,
        Math.PI * 2 - 0.88
      )
    ),
    fasciaMat
  );
  fasciaMesh.position.y = 3.55;
  root.add(fasciaMesh);

  // Ringside Barricades (4 sides with entrance gap on -Z north ramp)
  const barMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#141923', roughness: 0.55, metalness: 0.35 })
  );
  const addBarricade = (x: number, z: number, w: number, rotY: number) => {
    const b = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, 1.05, 0.22)), barMat);
    b.position.set(x, 0.525, z);
    b.rotation.y = rotY;
    b.castShadow = true;
    b.receiveShadow = true;
    root.add(b);
  };
  addBarricade(0, 6.2, 12.6, 0);
  addBarricade(-6.3, 0, 12.4, Math.PI / 2);
  addBarricade(6.3, 0, 12.4, Math.PI / 2);
  addBarricade(-4.1, -6.2, 4.4, 0);
  addBarricade(4.1, -6.2, 4.4, 0);

  // Detailed Ringside Announcer Desk with Dual Monitors, Mics & Chairs (+Z / +X corner)
  const deskGroup = new THREE.Group();
  deskGroup.position.set(5.4, 0, 4.4);
  deskGroup.rotation.y = -Math.PI * 0.25;
  const deskBody = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(2.5, 0.92, 0.88)),
    darkMetalMat
  );
  deskBody.position.y = 0.46;
  const deskTop = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(2.6, 0.08, 0.96)),
    brandPadMat
  );
  deskTop.position.y = 0.94;
  deskGroup.add(deskBody, deskTop);

  const monGeo = trackGeo(new THREE.BoxGeometry(0.42, 0.28, 0.06));
  const micStemGeo = trackGeo(new THREE.CylinderGeometry(0.012, 0.012, 0.22, 6));
  for (const mx of [-0.62, 0.62]) {
    const monitor = new THREE.Mesh(monGeo, darkMetalMat);
    monitor.position.set(mx, 1.1, -0.18);
    monitor.rotation.x = -0.25;
    const screen = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(0.36, 0.22)),
      monitorScreenMat
    );
    screen.position.set(mx, 1.1, -0.145);
    screen.rotation.x = -0.25;

    const mic = new THREE.Mesh(micStemGeo, chromeMat);
    mic.position.set(mx * 0.6, 1.07, 0.14);
    mic.rotation.x = 0.35;

    const chairSeat = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.44, 0.06, 0.44)),
      darkMetalMat
    );
    chairSeat.position.set(mx, 0.46, 0.72);
    const chairBack = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.44, 0.48, 0.06)),
      brandPadMat
    );
    chairBack.position.set(mx, 0.72, 0.92);
    deskGroup.add(monitor, screen, mic, chairSeat, chairBack);
  }
  root.add(deskGroup);

  // 2. Squared Circle Wrestling Ring (6.0m x 6.0m outer apron)
  const ringGroup = new THREE.Group();
  root.add(ringGroup);

  const RING_MAT_THICKNESS = 0.06;
  const ringBaseHeight = RING_MAT_Y - RING_MAT_THICKNESS;
  const ringBase = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(6.2, ringBaseHeight, 6.2)),
    darkMetalMat
  );
  ringBase.position.y = ringBaseHeight * 0.5;
  ringBase.receiveShadow = true;
  ringBase.castShadow = true;
  ringGroup.add(ringBase);

  const matBumpTex = createMatBumpTexture(maxAnisotropy);
  texs.push(matBumpTex);
  let matTex = createRingMatTexture(palette, maxAnisotropy, sponsorDeal);
  texs.push(matTex);

  const ringMatMaterial = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: matTex,
      bumpMap: matBumpTex,
      bumpScale: 0.032,
      roughness: 0.92,
      metalness: 0.02,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  const ringMatMesh = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(6.05, RING_MAT_THICKNESS, 6.05)),
    ringMatMaterial
  );
  // Top surface at rest is strictly baseMatY + RING_MAT_THICKNESS / 2 === RING_MAT_Y (1.08m)
  const baseMatY = RING_MAT_Y - RING_MAT_THICKNESS * 0.5;
  ringMatMesh.position.y = baseMatY;
  ringMatMesh.receiveShadow = true;
  ringGroup.add(ringMatMesh);

  // LED Ring Apron Panels
  let apronTex = createApronTexture(palette, maxAnisotropy, isTitleMatch);
  texs.push(apronTex);
  const apronMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: apronTex,
      emissive: '#ffffff',
      emissiveMap: apronTex,
      emissiveIntensity: 0.52,
      roughness: 0.4,
      metalness: 0.1,
    })
  );
  const apronGeo = trackGeo(new THREE.PlaneGeometry(6.05, 0.92));
  const apronMeshes: THREE.Mesh[] = [];
  const apronSpecs = [
    { x: 0, z: 3.12, ry: 0 },
    { x: 0, z: -3.12, ry: Math.PI },
    { x: 3.12, z: 0, ry: Math.PI / 2 },
    { x: -3.12, z: 0, ry: -Math.PI / 2 },
  ];
  for (const sp of apronSpecs) {
    const m = new THREE.Mesh(apronGeo, apronMat);
    m.position.set(sp.x, 0.56, sp.z);
    m.rotation.y = sp.ry;
    ringGroup.add(m);
    apronMeshes.push(m);
  }

  // Steel Ring Posts + LED Post Caps + Turnbuckle Pads
  const postGeo = trackGeo(new THREE.CylinderGeometry(0.088, 0.088, 2.52, 12));
  const postCapGeo = trackGeo(new THREE.CylinderGeometry(0.105, 0.105, 0.14, 12));
  const padGeo = trackGeo(new THREE.CylinderGeometry(0.082, 0.082, 0.24, 10));
  const cornerCoords: [number, number][] = [
    [-2.85, -2.85],
    [2.85, -2.85],
    [2.85, 2.85],
    [-2.85, 2.85],
  ];
  const ropeHeights = [RING_MAT_Y + 0.42, RING_MAT_Y + 0.82, RING_MAT_Y + 1.22];

  for (const [cx, cz] of cornerCoords) {
    const post = new THREE.Mesh(postGeo, chromeMat);
    post.position.set(cx, 1.26, cz);
    post.castShadow = true;
    ringGroup.add(post);

    const cap = new THREE.Mesh(postCapGeo, ledStripMat);
    cap.position.set(cx, 2.56, cz);
    ringGroup.add(cap);

    const ix = cx < 0 ? 0.22 : -0.22;
    const iz = cz < 0 ? 0.22 : -0.22;
    for (const ry of ropeHeights) {
      const pad = new THREE.Mesh(padGeo, brandPadMat);
      pad.position.set(cx + ix, ry, cz + iz);
      pad.rotation.z = Math.PI * 0.12 * (cx < 0 ? -1 : 1);
      pad.rotation.x = Math.PI * 0.12 * (cz < 0 ? 1 : -1);
      ringGroup.add(pad);
    }
  }

  // Ring Ropes (tracked per side for physical deflection on whips/rebounds)
  const ropeGeo = trackGeo(new THREE.CylinderGeometry(0.028, 0.028, 5.64, 8));
  const ropeMats = [ropeTopMat, ropeMidMat, ropeTopMat];
  const ropes: RopeRefs = { left: [], right: [], north: [], south: [] };
  for (let r = 0; r < 3; r++) {
    const ry = ropeHeights[r];
    const rMat = ropeMats[r];

    const south = new THREE.Mesh(ropeGeo, rMat);
    south.rotation.z = Math.PI / 2;
    south.position.set(0, ry, 2.85);

    const north = new THREE.Mesh(ropeGeo, rMat);
    north.rotation.z = Math.PI / 2;
    north.position.set(0, ry, -2.85);

    const left = new THREE.Mesh(ropeGeo, rMat);
    left.rotation.x = Math.PI / 2;
    left.position.set(-2.85, ry, 0);

    const right = new THREE.Mesh(ropeGeo, rMat);
    right.rotation.x = Math.PI / 2;
    right.position.set(2.85, ry, 0);

    ropes.south.push(south);
    ropes.north.push(north);
    ropes.left.push(left);
    ropes.right.push(right);
    ringGroup.add(south, north, left, right);
  }

  // Steel Ring Steps
  const stepLow = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.95, 0.34, 0.6)), chromeMat);
  stepLow.position.set(3.55, 0.17, 2.2);
  const stepHigh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.95, 0.68, 0.48)), chromeMat);
  stepHigh.position.set(3.38, 0.34, 1.75);
  ringGroup.add(stepLow, stepHigh);

  // 3. Entrance Ramp, Portal Arch, Side LED Pillars & Giant LED Titantron
  const stageGroup = new THREE.Group();
  root.add(stageGroup);

  const rampDeck = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(3.2, 0.24, 11.4)),
    darkMetalMat
  );
  rampDeck.position.set(0, 0.56, -10.2);
  rampDeck.rotation.x = 0.085;
  rampDeck.receiveShadow = true;
  stageGroup.add(rampDeck);

  // Center LED catwalk inlay down the ramp
  const rampCenterStrip = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.28, 0.02, 11.2)),
    ledStripMat
  );
  rampCenterStrip.position.set(0, 0.69, -10.2);
  rampCenterStrip.rotation.x = 0.085;
  stageGroup.add(rampCenterStrip);

  const railGeo = trackGeo(new THREE.BoxGeometry(0.14, 0.08, 11.4));
  const leftRail = new THREE.Mesh(railGeo, ledStripMat);
  leftRail.position.set(-1.55, 0.7, -10.2);
  leftRail.rotation.x = 0.085;
  const rightRail = new THREE.Mesh(railGeo, ledStripMat);
  rightRail.position.set(1.55, 0.7, -10.2);
  rightRail.rotation.x = 0.085;
  stageGroup.add(leftRail, rightRail);

  const stagePlatform = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(15.2, 1.12, 4.4)),
    darkMetalMat
  );
  stagePlatform.position.set(0, 0.56, -17.2);
  stagePlatform.receiveShadow = true;
  stageGroup.add(stagePlatform);

  const titantronFrame = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(13.8, 6.4, 0.42)),
    darkMetalMat
  );
  titantronFrame.position.set(0, 4.4, -18.8);
  stageGroup.add(titantronFrame);

  const titantronMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: titantronTex,
      emissive: '#ffffff',
      emissiveMap: titantronTex,
      emissiveIntensity: 0.82,
      roughness: 0.35,
      metalness: 0.05,
    })
  );
  const titantronMesh = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(13.2, 5.9)),
    titantronMat
  );
  titantronMesh.position.set(0, 4.4, -18.56);
  stageGroup.add(titantronMesh);

  // Towering Entrance Tunnel Arch & Vertical LED Totem Pillars flanking stage
  const pillarGeo = trackGeo(new THREE.BoxGeometry(0.58, 6.8, 0.58));
  const totemLedGeo = trackGeo(new THREE.BoxGeometry(0.18, 6.2, 0.62));
  for (const sx of [-7.5, -5.2, 5.2, 7.5]) {
    const pillar = new THREE.Mesh(pillarGeo, darkMetalMat);
    pillar.position.set(sx, 4.5, -18.1);
    const led = new THREE.Mesh(totemLedGeo, ledStripMat);
    led.position.set(sx, 4.5, -18.08);
    stageGroup.add(pillar, led);
  }
  const stageHeaderTruss = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(15.6, 0.55, 0.65)),
    chromeMat
  );
  stageHeaderTruss.position.set(0, 7.9, -18.1);
  stageGroup.add(stageHeaderTruss);

  // Pyro Mortar Boxes flanking the stage
  const pyroBoxGeo = trackGeo(new THREE.BoxGeometry(0.6, 0.32, 0.5));
  for (const px of [-3.6, -2.2, 2.2, 3.6]) {
    const pb = new THREE.Mesh(pyroBoxGeo, chromeMat);
    pb.position.set(px, 1.24, -15.6);
    stageGroup.add(pb);
  }

  // Overhead Lighting Rig Truss above the ring + Volumetric Spotlight Cones
  const trussGroup = new THREE.Group();
  trussGroup.position.set(0, 9.8, 0);
  const trussBeamGeo = trackGeo(new THREE.BoxGeometry(7.2, 0.28, 0.28));
  for (const tz of [-3.4, 3.4]) {
    const tb = new THREE.Mesh(trussBeamGeo, chromeMat);
    tb.position.z = tz;
    trussGroup.add(tb);
  }
  const sideBeamGeo = trackGeo(new THREE.BoxGeometry(0.28, 0.28, 7.2));
  for (const tx of [-3.4, 3.4]) {
    const sb = new THREE.Mesh(sideBeamGeo, chromeMat);
    sb.position.x = tx;
    trussGroup.add(sb);
  }
  root.add(trussGroup);

  // Translucent Additive Volumetric Spotlight Beams (soft feather, zero post-process overhead)
  const beamTex = createLightBeamTexture();
  texs.push(beamTex);
  const ringBeamMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: '#FFF4D6',
      map: beamTex,
      transparent: true,
      opacity: 0.22,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  const stageBeamMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: palette.primaryHex,
      map: beamTex,
      transparent: true,
      opacity: 0.24,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );

  // Shift cone apex to local origin (0,0,0) so beams sweep smoothly into the frame
  const beamConeGeo = trackGeo(new THREE.ConeGeometry(2.15, 10.6, 18, 1, true));
  beamConeGeo.translate(0, -5.3, 0);

  const beamPivots: { group: THREE.Group; baseRx: number; baseRz: number; phase: number }[] = [];
  const trussMountCoords: [number, number, number, number, number][] = [
    [-3.4, -3.4, -0.25, -0.28, 0.0],
    [3.4, -3.4, -0.25, 0.28, 1.4],
    [-3.4, 3.4, 0.22, -0.28, 2.7],
    [3.4, 3.4, 0.22, 0.28, 4.1],
  ];
  for (const [bx, bz, rx, rz, ph] of trussMountCoords) {
    const pivot = new THREE.Group();
    pivot.position.set(bx, 8.6, bz);
    pivot.rotation.set(rx, 0, rz);
    const beam = new THREE.Mesh(beamConeGeo, ringBeamMat);
    pivot.add(beam);
    root.add(pivot);
    beamPivots.push({ group: pivot, baseRx: rx, baseRz: rz, phase: ph });
  }

  const stageBeamGeo = trackGeo(new THREE.ConeGeometry(2.6, 11.8, 16, 1, true));
  stageBeamGeo.translate(0, -5.9, 0);
  const stageBeams: THREE.Group[] = [];
  for (const sx of [-5.2, 5.2]) {
    const sp = new THREE.Group();
    sp.position.set(sx, 7.6, -17.9);
    sp.rotation.set(0.55, 0, sx < 0 ? -0.28 : 0.28);
    sp.add(new THREE.Mesh(stageBeamGeo, stageBeamMat));
    root.add(sp);
    stageBeams.push(sp);
  }

  // 4. Instanced Stadium Audience Silhouettes + Crowd Camera Flashbulbs
  const crowdCount = Math.max(80, Math.min(460, quality?.crowdCount ?? 460));
  const crowdGeo = trackGeo(new THREE.CapsuleGeometry(0.21, 0.42, 4, 8));
  const crowdMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#ffffff',
      roughness: 0.78,
      metalness: 0.08,
    })
  );
  const crowdMesh = new THREE.InstancedMesh(crowdGeo, crowdMat, crowdCount);
  crowdMesh.frustumCulled = false;

  const crowdSeeds: CrowdSeed[] = [];
  let placed = 0;
  for (let tier = 0; tier < 3 && placed < crowdCount; tier++) {
    const radius = 11.2 + tier * 4.1;
    const baseHeight = 1.65 + tier * 1.45;
    const slotsInTier = tier === 0 ? 120 : tier === 1 ? 155 : 185;
    for (let i = 0; i < slotsInTier && placed < crowdCount; i++) {
      const angle = (i / slotsInTier) * Math.PI * 2;
      const z = Math.sin(angle) * radius;
      const x = Math.cos(angle) * radius;
      if (z < -6 && Math.abs(x) < 4.5) continue;

      const scale = 0.88 + ((placed * 17) % 24) * 0.01;
      const seed: CrowdSeed = {
        x,
        y: baseHeight,
        z,
        phase: placed * 0.37,
        scale,
      };
      crowdSeeds.push(seed);
      _dummy.position.set(x, baseHeight, z);
      _dummy.scale.set(scale, scale, scale);
      _dummy.updateMatrix();
      crowdMesh.setMatrixAt(placed, _dummy.matrix);

      const tintPick = placed % 6;
      if (tintPick === 0) _color.set(palette.primaryHex).multiplyScalar(0.38);
      else if (tintPick === 1) _color.set('#1E293B');
      else if (tintPick === 2) _color.set('#0F172A');
      else if (tintPick === 3) _color.set('#283447');
      else _color.set('#1A2232');
      crowdMesh.setColorAt(placed, _color);
      placed++;
    }
  }
  crowdMesh.count = placed;
  crowdMesh.instanceMatrix.needsUpdate = true;
  if (crowdMesh.instanceColor) crowdMesh.instanceColor.needsUpdate = true;
  crowdMesh.computeBoundingSphere();
  root.add(crowdMesh);

  // Camera Flashbulb Pops scattered through the crowd tiers
  const flashCount = 34;
  const flashGeo = trackGeo(new THREE.OctahedronGeometry(0.18, 0));
  const flashMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: '#FFFBEB',
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  const flashMesh = new THREE.InstancedMesh(flashGeo, flashMat, flashCount);
  flashMesh.frustumCulled = false;
  const flashSeeds: FlashSeed[] = [];
  for (let i = 0; i < flashCount; i++) {
    const src = crowdSeeds[(i * 13) % Math.max(1, crowdSeeds.length)] ?? {
      x: 12,
      y: 2,
      z: 0,
    };
    flashSeeds.push({
      x: src.x,
      y: src.y + 0.55,
      z: src.z,
      nextAt: (i * 0.27) % 2.4,
      life: 0,
    });
    _dummy.position.set(src.x, src.y + 0.55, src.z);
    _dummy.scale.setScalar(0.001);
    _dummy.updateMatrix();
    flashMesh.setMatrixAt(i, _dummy.matrix);
  }
  flashMesh.instanceMatrix.needsUpdate = true;
  root.add(flashMesh);

  // 5. Stipulation & Promo Props Pool
  const cageGroup = new THREE.Group();
  const cageTex = createCageWireTexture(maxAnisotropy);
  texs.push(cageTex);
  const cagePanelMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#B8C4D6',
      map: cageTex,
      transparent: true,
      alphaTest: 0.2,
      side: THREE.DoubleSide,
      roughness: 0.32,
      metalness: 0.82,
    })
  );
  const cageWallGeo = trackGeo(new THREE.PlaneGeometry(5.8, 3.65));
  const cageWalls = [
    { x: 0, z: 2.9, ry: 0 },
    { x: 0, z: -2.9, ry: Math.PI },
    { x: 2.9, z: 0, ry: Math.PI / 2 },
    { x: -2.9, z: 0, ry: -Math.PI / 2 },
  ];
  for (const w of cageWalls) {
    const panel = new THREE.Mesh(cageWallGeo, cagePanelMat);
    panel.position.set(w.x, RING_MAT_Y + 1.84, w.z);
    panel.rotation.y = w.ry;
    cageGroup.add(panel);
  }
  cageGroup.visible = false;
  root.add(cageGroup);

  const ladderGroup = new THREE.Group();
  const buildLadder = (lx: number, lz: number, ry: number) => {
    const lg = new THREE.Group();
    const railGeoL = trackGeo(new THREE.BoxGeometry(0.06, 3.1, 0.06));
    for (const sx of [-0.26, 0.26]) {
      const r1 = new THREE.Mesh(railGeoL, chromeMat);
      r1.position.set(sx, 1.5, -0.32);
      r1.rotation.x = 0.22;
      const r2 = new THREE.Mesh(railGeoL, chromeMat);
      r2.position.set(sx, 1.5, 0.32);
      r2.rotation.x = -0.22;
      lg.add(r1, r2);
    }
    const rungGeo = trackGeo(new THREE.BoxGeometry(0.52, 0.045, 0.09));
    for (let step = 0; step < 6; step++) {
      const rung = new THREE.Mesh(rungGeo, chromeMat);
      const frac = 0.35 + step * 0.44;
      rung.position.set(0, frac, -0.6 + step * 0.085);
      lg.add(rung);
    }
    lg.position.set(lx, RING_MAT_Y, lz);
    lg.rotation.y = ry;
    return lg;
  };
  ladderGroup.add(buildLadder(-0.95, 0, Math.PI * 0.5), buildLadder(0.95, 0, -Math.PI * 0.5));

  const cable = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.015, 0.015, 4.6, 6)),
    chromeMat
  );
  cable.position.set(0, RING_MAT_Y + 6.4, 0);
  ladderGroup.add(cable);

  const suspendedBelt = new THREE.Group();
  suspendedBelt.position.set(0, RING_MAT_Y + 4.1, 0);
  const susStrap = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.75, 0.16, 0.08)), floorMat);
  const susPlate = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.18, 0.18, 0.09, 14)), goldMat);
  susPlate.rotation.x = Math.PI / 2;
  suspendedBelt.add(susStrap, susPlate);
  ladderGroup.add(suspendedBelt);

  const suspendedBriefcase = new THREE.Group();
  suspendedBriefcase.position.set(0, RING_MAT_Y + 4.1, 0);
  const susCase = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.54, 0.38, 0.14)), goldMat);
  suspendedBriefcase.add(susCase);
  ladderGroup.add(suspendedBriefcase);

  ladderGroup.visible = false;
  root.add(ladderGroup);

  const promoTableGroup = new THREE.Group();
  promoTableGroup.position.set(0, RING_MAT_Y, 0.25);
  const tableTop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.1, 0.08, 0.9)), woodMat);
  tableTop.position.y = 0.78;
  const tableCloth = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(2.14, 0.42, 0.94)),
    trackMat(new THREE.MeshStandardMaterial({ color: '#111622', roughness: 0.7 }))
  );
  tableCloth.position.y = 0.56;
  const legGeo = trackGeo(new THREE.CylinderGeometry(0.03, 0.03, 0.76, 8));
  for (const [lx, lz] of [
    [-0.9, -0.35],
    [0.9, -0.35],
    [-0.9, 0.35],
    [0.9, 0.35],
  ]) {
    const leg = new THREE.Mesh(legGeo, chromeMat);
    leg.position.set(lx, 0.38, lz);
    promoTableGroup.add(leg);
  }
  promoTableGroup.add(tableTop, tableCloth);
  promoTableGroup.visible = false;
  root.add(promoTableGroup);

  const podiumGroup = new THREE.Group();
  podiumGroup.position.set(0, RING_MAT_Y, 0.1);
  const podBase = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.85, 1.05, 0.65)), brandPadMat);
  podBase.position.y = 0.525;
  const podTop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.95, 0.08, 0.75)), goldMat);
  podTop.position.y = 1.08;
  podiumGroup.add(podBase, podTop);
  podiumGroup.visible = false;
  root.add(podiumGroup);

  const chairsGroup = new THREE.Group();
  for (const cx of [-1.45, 1.45]) {
    const ch = new THREE.Group();
    ch.position.set(cx, RING_MAT_Y, 0.2);
    const seat = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.45, 0.05, 0.45)), darkMetalMat);
    seat.position.y = 0.46;
    const back = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.45, 0.48, 0.05)), darkMetalMat);
    back.position.set(0, 0.72, -0.2);
    const cLeg = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.42, 0.46, 0.42)), chromeMat);
    cLeg.position.y = 0.23;
    ch.add(seat, back, cLeg);
    chairsGroup.add(ch);
  }
  chairsGroup.visible = false;
  root.add(chairsGroup);

  const breakTableGroup = new THREE.Group();
  breakTableGroup.position.set(2.05, RING_MAT_Y, -2.05);
  breakTableGroup.rotation.y = -Math.PI * 0.25;
  const halfGeo = trackGeo(new THREE.BoxGeometry(0.92, 0.06, 0.82));
  const halfRailGeo = trackGeo(new THREE.BoxGeometry(0.94, 0.045, 0.84));
  const breakLegGeo = trackGeo(new THREE.CylinderGeometry(0.024, 0.024, 0.72, 8));

  const buildTableHalf = (sideSign: -1 | 1): THREE.Mesh => {
    const half = new THREE.Mesh(halfGeo, woodMat);
    half.position.set(sideSign * 0.46, 0.74, 0);
    half.castShadow = true;
    half.receiveShadow = true;
    const rail = new THREE.Mesh(halfRailGeo, darkMetalMat);
    rail.position.set(0, -0.04, 0);
    half.add(rail);
    for (const lz of [-0.32, 0.32]) {
      const leg = new THREE.Mesh(breakLegGeo, chromeMat);
      leg.position.set(sideSign * 0.36, -0.37, lz);
      half.add(leg);
    }
    return half;
  };
  const breakTableLeftHalf = buildTableHalf(-1);
  const breakTableRightHalf = buildTableHalf(1);
  breakTableGroup.add(breakTableLeftHalf, breakTableRightHalf);
  breakTableGroup.visible = false;
  root.add(breakTableGroup);

  // 6. Broadcast Arena Lighting Rig (balanced key spotlight + cool rim + subtle front fill for crisp material contrast)
  const hemiLight = new THREE.HemisphereLight('#7E9FD4', '#0E1320', 0.42);
  root.add(hemiLight);

  const shadowSize = quality?.shadowMapSize ?? 1024;
  const ringSpotLight = new THREE.SpotLight('#FFF2DC', 38, 42, Math.PI * 0.28, 0.56, 1.45);
  ringSpotLight.position.set(3.2, 12.4, 5.2);
  ringSpotLight.castShadow = quality?.enableShadows ?? true;
  ringSpotLight.shadow.mapSize.set(shadowSize, shadowSize);
  ringSpotLight.shadow.bias = -0.0005;
  ringSpotLight.shadow.normalBias = 0.02;
  ringSpotLight.target.position.set(0, RING_MAT_Y, 0);
  root.add(ringSpotLight, ringSpotLight.target);

  const rimLight = new THREE.DirectionalLight('#5B8EE6', 0.95);
  rimLight.position.set(-6.5, 9.5, -10.5);
  root.add(rimLight);

  // Subtle warm camera-side broadcast fill so wrestler musculature, gear, and faces stay defined without washing out
  const frontFillLight = new THREE.DirectionalLight('#F3DBC0', 0.38);
  frontFillLight.position.set(-3.8, 5.6, 9.2);
  root.add(frontFillLight);

  const stageSpotLight = new THREE.PointLight(palette.primaryHex, 24, 26, 1.5);
  stageSpotLight.position.set(0, 4.2, -13.2);
  root.add(stageSpotLight);

  // Two unshadowed warm pyro flare lights (kept within 3 active PointLights total)
  const pyroLightLeft = new THREE.PointLight('#FFB347', 0, 22, 1.4);
  pyroLightLeft.position.set(-3.2, 3.8, -11.0);
  const pyroLightRight = new THREE.PointLight('#FFB347', 0, 22, 1.4);
  pyroLightRight.position.set(3.2, 3.8, -1.8);
  root.add(pyroLightLeft, pyroLightRight);

  // 7. Zero-GC Pooled Instanced Particle System (Stage Pyro, Corner Geysers, Sparks, Dust & Confetti)
  const particleCount = 360;
  const particleGeo = trackGeo(new THREE.OctahedronGeometry(0.115, 0));
  const particleMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: '#ffffff',
      transparent: true,
      opacity: 0.95,
    })
  );
  const particleMesh = new THREE.InstancedMesh(particleGeo, particleMat, particleCount);
  particleMesh.frustumCulled = false;
  root.add(particleMesh);

  const pool: ParticleSlot[] = [];
  for (let i = 0; i < particleCount; i++) {
    pool.push({
      active: false,
      life: 0,
      maxLife: 1,
      x: 0,
      y: -20,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      rotY: 0,
      rotVel: 0,
      scale: 0,
      kind: 'pyro',
      color: new THREE.Color('#D4A43E'),
    });
    _dummy.position.set(0, -20, 0);
    _dummy.scale.setScalar(0.001);
    _dummy.updateMatrix();
    particleMesh.setMatrixAt(i, _dummy.matrix);
    particleMesh.setColorAt(i, _color.set('#D4A43E'));
  }

  let cursor = 0;
  let pyroCooldown = 0;
  let cornerPyroCooldown = 0;
  let confettiCooldown = 0;
  let lastImpactSig = 0;
  let lastPulseKey = -1;
  let lastManualPyroKey = 0;
  let manualPyroTimer = 0;
  let pyroLightEnergy = 0;
  let matCompression = 0;
  let activeIsTitleMatch = isTitleMatch;

  // Expanding Canvas Impact Shockwave Ring (inner flash + outer brand ring)
  const shockwaveMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: '#FDE68A',
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  const shockwaveMesh = new THREE.Mesh(
    trackGeo(new THREE.RingGeometry(0.24, 0.44, 32)),
    shockwaveMat
  );
  shockwaveMesh.rotation.x = -Math.PI / 2;
  shockwaveMesh.position.set(0, RING_MAT_Y + 0.025, 0);
  shockwaveMesh.visible = false;
  root.add(shockwaveMesh);

  const outerWaveMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: palette.primaryHex,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  const outerWaveMesh = new THREE.Mesh(
    trackGeo(new THREE.RingGeometry(0.32, 0.56, 32)),
    outerWaveMat
  );
  outerWaveMesh.rotation.x = -Math.PI / 2;
  outerWaveMesh.position.set(0, RING_MAT_Y + 0.02, 0);
  outerWaveMesh.visible = false;
  root.add(outerWaveMesh);

  let shockwaveTimer = 0;
  const SHOCKWAVE_DURATION = 0.52;

  // Stage & Corner Ring-Post Pyro Emitter positions
  const stageMortars = [-5.0, -3.6, -2.1, 2.1, 3.6, 5.0];
  const cornerEmitters: [number, number][] = [
    [-2.85, -2.85],
    [2.85, -2.85],
    [2.85, 2.85],
    [-2.85, 2.85],
  ];

  const spawnParticle = (
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    scale: number,
    maxLife: number,
    hex: string,
    kind: ParticleSlot['kind']
  ) => {
    const slot = pool[cursor];
    cursor = (cursor + 1) % particleCount;
    slot.active = true;
    slot.life = 0;
    slot.maxLife = maxLife;
    slot.x = x;
    slot.y = y;
    slot.z = z;
    slot.vx = vx;
    slot.vy = vy;
    slot.vz = vz;
    slot.rotY = Math.random() * Math.PI * 2;
    slot.rotVel = (Math.random() - 0.5) * 8;
    slot.scale = scale;
    slot.kind = kind;
    slot.color.set(hex);
  };

  const update = (
    dt: number,
    timeSec: number,
    liveHeat: number,
    props: ArenaPropConfig,
    impactBurst: number,
    activePalette: BrandArenaPalette,
    motion?: ArenaMotionSignals,
    manualPyroKey = 0
  ) => {
    // Detect manual producer pyro trigger
    if (manualPyroKey > lastManualPyroKey) {
      lastManualPyroKey = manualPyroKey;
      manualPyroTimer = 2.4;
      pyroLightEnergy = 1.6;
      // Instant concussive salvo from all 4 ring corners and stage mortars
      for (const [cx, cz] of cornerEmitters) {
        for (let k = 0; k < 7; k++) {
          spawnParticle(
            cx + (Math.random() - 0.5) * 0.16,
            2.68,
            cz + (Math.random() - 0.5) * 0.16,
            (Math.random() - 0.5) * 1.15,
            5.2 + Math.random() * 3.4,
            (Math.random() - 0.5) * 1.15,
            1.15,
            0.95,
            k % 3 === 0 ? '#FFFFFF' : k % 2 === 0 ? '#FDE047' : activePalette.primaryHex,
            'pyro'
          );
        }
      }
      for (const px of stageMortars) {
        for (let k = 0; k < 6; k++) {
          spawnParticle(
            px + (Math.random() - 0.5) * 0.25,
            1.4,
            -15.6,
            (Math.random() - 0.5) * 1.5,
            7.4 + Math.random() * 4.2,
            (Math.random() - 0.5) * 1.4,
            1.35,
            1.05,
            k % 3 === 0 ? '#FFFBEB' : k % 2 === 0 ? '#F59E0B' : activePalette.primaryHex,
            'pyro'
          );
        }
      }
    }
    if (manualPyroTimer > 0) {
      manualPyroTimer = Math.max(0, manualPyroTimer - dt);
    }

    // Stipulation props visibility & smooth transitions
    cageGroup.visible = props.showCage;
    ladderGroup.visible = props.showLadders;
    suspendedBelt.visible = props.showSuspendedBelt;
    suspendedBriefcase.visible = props.showSuspendedBriefcase;
    suspendedBelt.rotation.y = timeSec * 1.4;
    suspendedBriefcase.rotation.y = timeSec * 1.4;

    promoTableGroup.visible = props.showPromoTable;
    const targetFlip = props.promoTableFlipped ? 1.38 : 0;
    promoTableGroup.rotation.x = THREE.MathUtils.damp(
      promoTableGroup.rotation.x,
      targetFlip,
      8,
      dt
    );
    promoTableGroup.position.z = THREE.MathUtils.damp(
      promoTableGroup.position.z,
      props.promoTableFlipped ? -1.35 : 0.25,
      8,
      dt
    );

    podiumGroup.visible = props.showPodium;
    chairsGroup.visible = props.showChairs;
    breakTableGroup.visible = props.showBreakTable;
    const targetBreak = props.breakTableBroken ? 0.85 : 0;
    breakTableLeftHalf.rotation.z = THREE.MathUtils.damp(
      breakTableLeftHalf.rotation.z,
      -targetBreak,
      10,
      dt
    );
    breakTableRightHalf.rotation.z = THREE.MathUtils.damp(
      breakTableRightHalf.rotation.z,
      targetBreak,
      10,
      dt
    );
    breakTableLeftHalf.position.y = THREE.MathUtils.damp(
      breakTableLeftHalf.position.y,
      props.breakTableBroken ? 0.24 : 0.74,
      10,
      dt
    );
    breakTableRightHalf.position.y = THREE.MathUtils.damp(
      breakTableRightHalf.position.y,
      props.breakTableBroken ? 0.24 : 0.74,
      10,
      dt
    );

    // Dynamic ring mat compression & springy rope deflection
    const targetRecoil = motion?.matRecoil ?? 0;
    matCompression = THREE.MathUtils.damp(matCompression, targetRecoil * 0.065, 16, dt);
    ringMatMesh.position.y = baseMatY - matCompression;

    // 360-degree Arena LED Fascia Ribbon scroll & heat sync
    ribbonRenderer.update(activePalette, liveHeat, activeIsTitleMatch);
    ribbonRenderer.texture.offset.x = (timeSec * 0.025) % 1;

    const rSide = motion?.ropeDeflectSide ?? null;
    const rAmp = motion?.ropeDeflectAmp ?? 0;
    for (let r = 0; r < 3; r++) {
      const vib = matCompression * 0.55 * Math.sin(timeSec * 38 + r);
      const lTarget = -2.85 - (rSide === 'left' ? rAmp : 0) + vib;
      const rTarget = 2.85 + (rSide === 'right' ? rAmp : 0) - vib;
      const nTarget = -2.85 - (rSide === 'north' ? rAmp : 0) + vib;
      const sTarget = 2.85 + (rSide === 'south' ? rAmp : 0) - vib;

      ropes.left[r].position.x = THREE.MathUtils.damp(ropes.left[r].position.x, lTarget, 18, dt);
      ropes.right[r].position.x = THREE.MathUtils.damp(ropes.right[r].position.x, rTarget, 18, dt);
      ropes.north[r].position.z = THREE.MathUtils.damp(ropes.north[r].position.z, nTarget, 18, dt);
      ropes.south[r].position.z = THREE.MathUtils.damp(ropes.south[r].position.z, sTarget, 18, dt);
    }

    // Sweeping overhead & entrance volumetric spotlight beams
    for (const bp of beamPivots) {
      bp.group.rotation.x = bp.baseRx + Math.sin(timeSec * 0.75 + bp.phase) * 0.09;
      bp.group.rotation.z = bp.baseRz + Math.cos(timeSec * 0.6 + bp.phase) * 0.09;
    }
    ringBeamMat.opacity = 0.065 + (liveHeat / 100) * 0.045 + (props.pyroActive ? 0.03 : 0);
    stageBeamMat.opacity = props.pyroActive ? 0.2 : 0.11 + (liveHeat / 100) * 0.05;
    for (let i = 0; i < stageBeams.length; i++) {
      const sign = i === 0 ? -1 : 1;
      stageBeams[i].rotation.z = sign * (0.28 + Math.sin(timeSec * 1.15 + i) * 0.14);
    }

    // Crowd heat bounce animation
    const bounceAmp = 0.03 + (liveHeat / 100) * 0.14;
    const bounceFreq = 2.5 + (liveHeat / 100) * 4.5;
    for (let i = 0; i < placed; i++) {
      const s = crowdSeeds[i];
      const jump = Math.max(0, Math.sin(timeSec * bounceFreq + s.phase)) * bounceAmp;
      _dummy.position.set(s.x, s.y + jump, s.z);
      _dummy.scale.set(s.scale, s.scale, s.scale);
      _dummy.updateMatrix();
      crowdMesh.setMatrixAt(i, _dummy.matrix);
    }
    crowdMesh.instanceMatrix.needsUpdate = true;

    // Crowd camera flashbulbs (higher heat / impacts trigger crisper pops)
    const flashRate = 0.35 + (liveHeat / 100) * 1.1 + (targetRecoil > 0.2 ? 1.5 : 0);
    for (let i = 0; i < flashCount; i++) {
      const fs = flashSeeds[i];
      fs.nextAt -= dt * flashRate;
      if (fs.nextAt <= 0) {
        fs.life = 0.16;
        fs.nextAt = 0.8 + ((i * 7 + Math.floor(timeSec * 10)) % 19) * 0.14;
      }
      if (fs.life > 0) {
        fs.life = Math.max(0, fs.life - dt);
        const s = Math.sin((fs.life / 0.16) * Math.PI) * 1.25;
        _dummy.position.set(fs.x, fs.y, fs.z);
        _dummy.scale.setScalar(Math.max(0.01, s));
      } else {
        _dummy.position.set(fs.x, -30, fs.z);
        _dummy.scale.setScalar(0.001);
      }
      _dummy.updateMatrix();
      flashMesh.setMatrixAt(i, _dummy.matrix);
    }
    flashMesh.instanceMatrix.needsUpdate = true;

    // Pyro flares from towering 6-mortar stage bank + 4 ring-post corner fountains
    const manualOn = manualPyroTimer > 0;
    const stagePyroOn = props.pyroActive || manualOn;
    const cornerPyroOn = Boolean(props.cornerPyroActive) || manualOn;
    const pyroPower = Math.max(props.pyroIntensity ?? 1.0, manualOn ? 1.5 : 0.85);
    const finisherSurge = Boolean(motion?.finisherActive);

    pyroCooldown -= dt;
    if (stagePyroOn && pyroCooldown <= 0) {
      pyroCooldown = Math.max(0.065, 0.12 / pyroPower);
      pyroLightEnergy = Math.max(pyroLightEnergy, 0.9 * pyroPower);
      for (const px of stageMortars) {
        spawnParticle(
          px + (Math.random() - 0.5) * 0.28,
          1.4,
          -15.6,
          (Math.random() - 0.5) * 1.35,
          (6.6 + Math.random() * 3.8) * Math.min(1.35, pyroPower),
          (Math.random() - 0.5) * 1.25,
          1.05 + Math.random() * 0.35,
          0.95,
          Math.random() > 0.55 ? '#FFFBEB' : Math.random() > 0.35 ? '#FBBF24' : activePalette.primaryHex,
          'pyro'
        );
      }
    }

    cornerPyroCooldown -= dt;
    if (cornerPyroOn && cornerPyroCooldown <= 0) {
      cornerPyroCooldown = 0.085;
      pyroLightEnergy = Math.max(pyroLightEnergy, 1.05);
      for (const [cx, cz] of cornerEmitters) {
        spawnParticle(
          cx + (Math.random() - 0.5) * 0.14,
          2.68,
          cz + (Math.random() - 0.5) * 0.14,
          (Math.random() - 0.5) * 0.85,
          4.8 + Math.random() * 2.8,
          (Math.random() - 0.5) * 0.85,
          0.92,
          0.78,
          Math.random() > 0.45 ? '#FDE047' : '#FFFFFF',
          'pyro'
        );
      }
    }

    // Dynamic flare lights & finisher spotlight drama (controlled peak so skin/mat never blow out)
    pyroLightEnergy = Math.max(0, pyroLightEnergy - dt * 1.7);
    pyroLightLeft.intensity = pyroLightEnergy * 28 * (0.85 + Math.sin(timeSec * 31) * 0.15);
    pyroLightRight.intensity = pyroLightEnergy * 24 * (0.85 + Math.cos(timeSec * 29) * 0.15);
    const targetRingSpot = finisherSurge ? 54 : stagePyroOn ? 44 : 38;
    ringSpotLight.intensity = THREE.MathUtils.damp(ringSpotLight.intensity, targetRingSpot, 8, dt);

    // Victory confetti shower over center ring
    confettiCooldown -= dt;
    if (props.confettiActive && confettiCooldown <= 0) {
      confettiCooldown = 0.065;
      for (let c = 0; c < 4; c++) {
        const col = c === 0 ? '#D4A43E' : c === 1 ? activePalette.primaryHex : c === 2 ? '#F2F5FA' : '#FBBF24';
        spawnParticle(
          (Math.random() - 0.5) * 5.8,
          6.2,
          (Math.random() - 0.5) * 5.8,
          (Math.random() - 0.5) * 1.4,
          -1.6 - Math.random() * 1.1,
          (Math.random() - 0.5) * 1.4,
          0.72,
          2.5,
          col,
          'confetti'
        );
      }
    }

    // Mat dust burst & dual expanding shockwave rings on heavy / finisher impacts
    const pulseKey = motion?.impactPulseKey ?? 0;
    const triggeredByPulse = pulseKey > 0 && pulseKey !== lastPulseKey;
    const triggeredByBurst = impactBurst > 0.2 && lastImpactSig <= 0.2;
    if (triggeredByPulse || triggeredByBurst) {
      const ix = motion?.impactPoint?.x ?? 0;
      const iy = motion?.impactPoint?.y ?? RING_MAT_Y;
      const iz = motion?.impactPoint?.z ?? 0;
      shockwaveMesh.position.set(ix, Math.max(RING_MAT_Y + 0.025, iy + 0.025), iz);
      outerWaveMesh.position.set(ix, Math.max(RING_MAT_Y + 0.02, iy + 0.02), iz);
      shockwaveTimer = SHOCKWAVE_DURATION;
      shockwaveMesh.visible = true;
      outerWaveMesh.visible = true;
      if (finisherSurge) {
        pyroLightEnergy = Math.max(pyroLightEnergy, 1.35);
      }
      const burstCount = finisherSurge ? 24 : 16;
      for (let d = 0; d < burstCount; d++) {
        const a = (d / burstCount) * Math.PI * 2;
        spawnParticle(
          ix + Math.cos(a) * 0.28,
          iy + 0.1,
          iz + Math.sin(a) * 0.28,
          Math.cos(a) * (finisherSurge ? 3.9 : 2.9),
          1.35 + Math.random() * (finisherSurge ? 1.8 : 1.1),
          Math.sin(a) * (finisherSurge ? 3.9 : 2.9),
          finisherSurge ? 1.05 : 0.85,
          0.64,
          finisherSurge && d % 2 === 0 ? '#FDE047' : '#E2E8F0',
          'dust'
        );
      }
    }
    if (shockwaveTimer > 0) {
      shockwaveTimer = Math.max(0, shockwaveTimer - dt);
      const t = 1 - shockwaveTimer / SHOCKWAVE_DURATION;
      shockwaveMesh.scale.setScalar(1 + t * 5.8);
      shockwaveMat.opacity = (1 - t) * (1 - t) * 0.82;
      outerWaveMesh.scale.setScalar(1 + Math.max(0, t - 0.08) * 6.8);
      outerWaveMat.opacity = Math.max(0, 1 - t) * 0.56;
      if (shockwaveTimer === 0) {
        shockwaveMesh.visible = false;
        outerWaveMesh.visible = false;
      }
    }
    lastImpactSig = impactBurst;
    if (pulseKey > 0) lastPulseKey = pulseKey;

    // Step active particles
    for (let i = 0; i < particleCount; i++) {
      const p = pool[i];
      if (!p.active) continue;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        _dummy.position.set(0, -25, 0);
        _dummy.scale.setScalar(0.001);
        _dummy.updateMatrix();
        particleMesh.setMatrixAt(i, _dummy.matrix);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      if (p.kind === 'pyro') p.vy -= 5.2 * dt;
      if (p.kind === 'dust') p.vy -= 3.5 * dt;
      p.rotY += p.rotVel * dt;

      const fade = Math.max(0.05, 1 - p.life / p.maxLife);
      _dummy.position.set(p.x, p.y, p.z);
      _dummy.rotation.set(p.rotY * 0.5, p.rotY, 0);
      _dummy.scale.setScalar(p.scale * fade);
      _dummy.updateMatrix();
      particleMesh.setMatrixAt(i, _dummy.matrix);
      particleMesh.setColorAt(i, p.color);
    }
    particleMesh.instanceMatrix.needsUpdate = true;
    if (particleMesh.instanceColor) particleMesh.instanceColor.needsUpdate = true;
  };

  const updateBranding = (
    nextPalette: BrandArenaPalette,
    nextIsTitle: boolean,
    aniso: number,
    nextSponsor?: ArenaSponsorDeal
  ) => {
    activeIsTitleMatch = nextIsTitle;
    ribbonRenderer.update(nextPalette, 75, nextIsTitle);
    const nextMatTex = createRingMatTexture(nextPalette, aniso, nextSponsor);
    const nextApronTex = createApronTexture(nextPalette, aniso, nextIsTitle);
    texs.push(nextMatTex, nextApronTex);

    matTex.dispose();
    apronTex.dispose();
    matTex = nextMatTex;
    apronTex = nextApronTex;

    ringMatMaterial.map = matTex;
    ringMatMaterial.needsUpdate = true;
    apronMat.map = apronTex;
    apronMat.emissiveMap = apronTex;
    apronMat.needsUpdate = true;

    brandPadMat.color.set(nextPalette.primaryHex);
    ropeTopMat.color.set(nextPalette.ropeTopHex);
    ropeMidMat.color.set(nextPalette.ropeMidHex);
    ledStripMat.color.set(nextPalette.primaryHex);
    ledStripMat.emissive.set(nextPalette.primaryHex);
    stageSpotLight.color.set(nextPalette.primaryHex);
    stageBeamMat.color.set(nextPalette.primaryHex);
    outerWaveMat.color.set(nextPalette.primaryHex);
  };

  const dispose = () => {
    ribbonRenderer.dispose();
    for (const g of geos) g.dispose();
    for (const m of mats) m.dispose();
    for (const t of texs) t.dispose();
  };

  const getCurrentMatSurfaceY = () => RING_MAT_Y - matCompression;

  return {
    root,
    ringMatMesh,
    apronMeshes,
    titantronMesh,
    cageGroup,
    ladderGroup,
    suspendedBelt,
    suspendedBriefcase,
    promoTableGroup,
    podiumGroup,
    chairsGroup,
    breakTableGroup,
    breakTableLeftHalf,
    breakTableRightHalf,
    ringSpotLight,
    stageSpotLight,
    update,
    updateBranding,
    getCurrentMatSurfaceY,
    dispose,
  };
}
