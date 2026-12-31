import * as THREE from 'three';
import { WrestlerBuildSpec } from '../../game/arena3dDirector';

export type BoneName =
  | 'Hips'
  | 'Spine'
  | 'Chest'
  | 'Neck'
  | 'Head'
  | 'LShoulder'
  | 'LUpperArm'
  | 'LForearm'
  | 'LHand'
  | 'RShoulder'
  | 'RUpperArm'
  | 'RForearm'
  | 'RHand'
  | 'LHip'
  | 'LShin'
  | 'LFoot'
  | 'RHip'
  | 'RShin'
  | 'RFoot';

export const BONE_INDEX: Record<BoneName, number> = {
  Hips: 0,
  Spine: 1,
  Chest: 2,
  Neck: 3,
  Head: 4,
  LShoulder: 5,
  LUpperArm: 6,
  LForearm: 7,
  LHand: 8,
  RShoulder: 9,
  RUpperArm: 10,
  RForearm: 11,
  RHand: 12,
  LHip: 13,
  LShin: 14,
  LFoot: 15,
  RHip: 16,
  RShin: 17,
  RFoot: 18,
};

export interface SkinnedBodyResult {
  mesh: THREE.SkinnedMesh;
  bones: Record<BoneName, THREE.Bone>;
  skeleton: THREE.Skeleton;
  geometry: THREE.BufferGeometry;
  material: THREE.MeshPhysicalMaterial;
  albedoTex: THREE.CanvasTexture;
  bumpTex: THREE.CanvasTexture;
}

interface TubeRing {
  center: [number, number, number];
  rx: number;
  rz: number;
  tiltX?: number;
  pecBulge?: number;
  vUv: number;
  weights: [number, number, number, number];
  indices: [number, number, number, number];
}

function appendLoftedPart(
  positions: number[],
  uvs: number[],
  skinIndices: number[],
  skinWeights: number[],
  indicesOut: number[],
  rings: TubeRing[],
  radialSegs: number,
  uMin: number,
  uMax: number,
  capBottom: boolean,
  capTop: boolean
) {
  const baseVertex = positions.length / 3;
  const stride = radialSegs + 1;

  for (let r = 0; r < rings.length; r++) {
    const ring = rings[r];
    const [cx, cy, cz] = ring.center;
    const tilt = ring.tiltX ?? 0;
    const cosT = Math.cos(tilt);
    const sinT = Math.sin(tilt);

    for (let s = 0; s <= radialSegs; s++) {
      const frac = s / radialSegs;
      // Start at -Z/front wrapping cleanly so seam stays along the back (-Z)
      const ang = frac * Math.PI * 2 - Math.PI;
      const sinA = Math.sin(ang);
      const cosA = Math.cos(ang);

      let lx = sinA * ring.rx;
      let lz = cosA * ring.rz;

      // Subtle anatomical pectoral & ribcage forward shaping on +Z front
      if (ring.pecBulge && cosA > 0) {
        const pecSplit = Math.abs(sinA);
        const pecCurve = Math.sin(Math.min(1, pecSplit * 1.45) * Math.PI);
        lz += ring.pecBulge * Math.pow(cosA, 1.3) * (0.45 + 0.55 * pecCurve);
      }

      const ry = -lz * sinT;
      const rz = lz * cosT;

      positions.push(cx + lx, cy + ry, cz + rz);
      uvs.push(uMin + frac * (uMax - uMin), ring.vUv);
      skinIndices.push(...ring.indices);
      skinWeights.push(...ring.weights);
    }
  }

  for (let r = 0; r < rings.length - 1; r++) {
    for (let s = 0; s < radialSegs; s++) {
      const a = baseVertex + r * stride + s;
      const b = baseVertex + r * stride + s + 1;
      const c = baseVertex + (r + 1) * stride + s;
      const d = baseVertex + (r + 1) * stride + s + 1;
      indicesOut.push(a, b, d);
      indicesOut.push(a, d, c);
    }
  }

  if (capBottom && rings.length > 0) {
    const r0 = rings[0];
    const centerIdx = positions.length / 3;
    positions.push(r0.center[0], r0.center[1], r0.center[2]);
    uvs.push((uMin + uMax) * 0.5, r0.vUv);
    skinIndices.push(...r0.indices);
    skinWeights.push(...r0.weights);
    for (let s = 0; s < radialSegs; s++) {
      indicesOut.push(centerIdx, baseVertex + s + 1, baseVertex + s);
    }
  }

  if (capTop && rings.length > 0) {
    const lastIdx = rings.length - 1;
    const rt = rings[lastIdx];
    const rowStart = baseVertex + lastIdx * stride;
    const centerIdx = positions.length / 3;
    positions.push(rt.center[0], rt.center[1], rt.center[2]);
    uvs.push((uMin + uMax) * 0.5, rt.vUv);
    skinIndices.push(...rt.indices);
    skinWeights.push(...rt.weights);
    for (let s = 0; s < radialSegs; s++) {
      indicesOut.push(centerIdx, rowStart + s, rowStart + s + 1);
    }
  }
}

/**
 * Generates a unified 512x512 Character Body Texture Atlas:
 * - U [0.00..0.46]: Torso & Pelvis (V 0..0.32 trunks/belt, V 0.32..0.92 skin/singlet + muscle shading + abs/pecs/tattoos)
 * - U [0.46..0.73]: Arms (deltoid/bicep tattoos -> bare forearm -> wrist tape -> taped knuckles)
 * - U [0.73..1.00]: Legs & Boots (thigh/tights -> knee pad with emblem -> calf -> laced pro-wrestling boots)
 */
function createHumanoidBodyAtlas(
  build: WrestlerBuildSpec,
  isReferee: boolean
): { albedo: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const W = 512;
  const H = 512;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = W;
  bumpCanvas.height = H;
  const bCtx = bumpCanvas.getContext('2d')!;

  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, W, H);

  // Fill base skin tone
  ctx.fillStyle = build.skinToneHex;
  ctx.fillRect(0, 0, W, H);

  const drawGearFabric = (x: number, y: number, w: number, h: number, primary: string, accent: string) => {
    ctx.fillStyle = primary;
    ctx.fillRect(x, y, w, h);

    // Subtle fabric weave in bump & color
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    bCtx.fillStyle = '#8C8C8C';
    for (let yy = y; yy < y + h; yy += 6) {
      ctx.fillRect(x, yy, w, 2);
      bCtx.fillRect(x, yy, w, 2);
    }

    ctx.fillStyle = accent;
    if (build.gearPattern === 'stripes') {
      ctx.fillRect(x + w * 0.22, y, w * 0.08, h);
      ctx.fillRect(x + w * 0.7, y, w * 0.08, h);
    } else if (build.gearPattern === 'chevron') {
      ctx.strokeStyle = accent;
      ctx.lineWidth = 6;
      for (let yy = y + 18; yy < y + h; yy += 36) {
        ctx.beginPath();
        ctx.moveTo(x, yy);
        ctx.lineTo(x + w * 0.5, yy + 14);
        ctx.lineTo(x + w, yy);
        ctx.stroke();
      }
    } else if (build.gearPattern === 'stars') {
      for (let i = 0; i < 6; i++) {
        ctx.beginPath();
        ctx.arc(x + ((i * 47 + 20) % Math.max(24, w - 16)), y + ((i * 37 + 16) % Math.max(24, h - 16)), 5, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (build.gearPattern === 'lightning') {
      ctx.strokeStyle = accent;
      ctx.lineWidth = 5;
      for (let i = 0; i < 3; i++) {
        const lx = x + w * (0.2 + i * 0.3);
        ctx.beginPath();
        ctx.moveTo(lx, y + 6);
        ctx.lineTo(lx - 12, y + h * 0.45);
        ctx.lineTo(lx + 10, y + h * 0.52);
        ctx.lineTo(lx - 6, y + h - 8);
        ctx.stroke();
      }
    } else if (build.gearPattern === 'flames') {
      ctx.fillStyle = accent;
      for (let fx = x + 6; fx < x + w - 8; fx += 24) {
        ctx.beginPath();
        ctx.moveTo(fx, y + h);
        ctx.quadraticCurveTo(fx + 6, y + h * 0.38, fx + 12, y + h * 0.25);
        ctx.quadraticCurveTo(fx + 18, y + h * 0.42, fx + 22, y + h);
        ctx.closePath();
        ctx.fill();
      }
    } else {
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      for (let i = 0; i < 10; i++) {
        ctx.fillRect(x + ((i * 39) % Math.max(24, w - 28)), y + ((i * 31) % Math.max(24, h - 16)), 26, 16);
      }
    }
  };

  // --- 1. TORSO REGION (U: 0..236 px, Y from bottom=0% up to top=100%, Canvas Y = H*(1 - v)) ---
  const tW = 236;
  if (isReferee) {
    // Classic Referee Striped Shirt (top 68%) + Dark Slacks (bottom 32%)
    ctx.fillStyle = '#141821';
    ctx.fillRect(0, H * 0.66, tW, H * 0.34);
    const stripes = 12;
    const sw = tW / stripes;
    for (let i = 0; i < stripes; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#E8EDF5' : '#12161F';
      ctx.fillRect(i * sw, 0, sw + 1, H * 0.66);
    }
    // Shirt collar & pocket
    ctx.fillStyle = '#0F131C';
    ctx.fillRect(tW * 0.38, 0, tW * 0.24, 18);
  } else {
    // Subtle anatomical pectoral & abdominal definition
    const pecY = H * 0.26;
    ctx.fillStyle = 'rgba(0,0,0,0.12)';
    bCtx.fillStyle = '#9E9E9E';
    for (const px of [tW * 0.38, tW * 0.62]) {
      ctx.beginPath();
      ctx.ellipse(px, pecY, 24, 16, 0, 0, Math.PI * 2);
      ctx.fill();
      bCtx.beginPath();
      bCtx.ellipse(px, pecY, 22, 14, 0, 0, Math.PI * 2);
      bCtx.fill();
    }
    // Ab lines
    ctx.strokeStyle = 'rgba(0,0,0,0.13)';
    ctx.lineWidth = 3;
    bCtx.strokeStyle = '#6A6A6A';
    bCtx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(tW * 0.5, pecY + 18);
    ctx.lineTo(tW * 0.5, H * 0.64);
    ctx.stroke();
    bCtx.beginPath();
    bCtx.moveTo(tW * 0.5, pecY + 18);
    bCtx.lineTo(tW * 0.5, H * 0.64);
    bCtx.stroke();
    for (let row = 0; row < 3; row++) {
      const ay = pecY + 34 + row * 28;
      ctx.beginPath();
      ctx.moveTo(tW * 0.38, ay);
      ctx.lineTo(tW * 0.62, ay);
      ctx.stroke();
    }

    // Chest tattoos on bare upper-body brawlers/strikers
    if (build.hasTattoos && build.trunksStyle === 'trunks' && !build.isFemale) {
      ctx.strokeStyle = 'rgba(18, 25, 36, 0.52)';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(tW * 0.64, pecY - 6, 18, 0, Math.PI * 1.6);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(tW * 0.66, pecY + 6);
      ctx.lineTo(tW * 0.78, pecY + 32);
      ctx.stroke();
    }

    // Singlet / Women's Top / Ring Trunks
    if (build.trunksStyle === 'singlet' || build.isFemale) {
      drawGearFabric(0, H * 0.12, tW, H * 0.88, build.gearPrimaryHex, build.gearAccentHex);
      // Skin cutout around upper chest & neck
      ctx.fillStyle = build.skinToneHex;
      ctx.beginPath();
      ctx.ellipse(tW * 0.5, H * 0.12, tW * 0.24, H * 0.16, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      drawGearFabric(0, H * 0.65, tW, H * 0.35, build.gearPrimaryHex, build.gearAccentHex);
    }

    // Metallic Waistband Trim
    ctx.fillStyle = build.gearAccentHex;
    ctx.fillRect(0, H * 0.63, tW, 14);
    bCtx.fillStyle = '#B8B8B8';
    bCtx.fillRect(0, H * 0.63, tW, 14);
  }

  // --- 2. ARMS REGION (U: 236..374 px, V=1 shoulder down to V=0 fist) ---
  const aX = 236;
  const aW = 138;
  if (isReferee) {
    // Striped short sleeves on upper 35%, bare forearms, black wrist/watch
    const stripes = 8;
    const sw = aW / stripes;
    for (let i = 0; i < stripes; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#E8EDF5' : '#12161F';
      ctx.fillRect(aX + i * sw, 0, sw + 1, H * 0.35);
    }
    ctx.fillStyle = '#141821';
    ctx.fillRect(aX, H * 0.72, aW, H * 0.08);
  } else {
    // Arm tattoo sleeve if seeded
    if (build.hasTattoos) {
      ctx.strokeStyle = 'rgba(22, 30, 42, 0.55)';
      ctx.lineWidth = 4;
      for (let i = 0; i < 6; i++) {
        const yy = H * 0.12 + i * 38;
        ctx.beginPath();
        ctx.moveTo(aX + 10, yy);
        ctx.bezierCurveTo(aX + 46, yy - 16, aX + 92, yy + 16, aX + aW - 10, yy);
        ctx.stroke();
      }
    }
    // Crisp White/Accent Wrist Tape (V: 0.13..0.24 => Canvas Y: 0.76..0.87)
    if (build.hasWristTape) {
      ctx.fillStyle = '#EEF2F8';
      ctx.fillRect(aX, H * 0.75, aW, H * 0.11);
      ctx.fillStyle = build.gearAccentHex;
      ctx.fillRect(aX, H * 0.75, aW, 6);
      bCtx.fillStyle = '#9F9F9F';
      bCtx.fillRect(aX, H * 0.75, aW, H * 0.11);
    }
  }

  // --- 3. LEGS & BOOTS REGION (U: 374..512 px, V=1 thigh top down to V=0 boot sole) ---
  const lX = 374;
  const lW = 138;
  if (isReferee) {
    // Dark slacks + black referee shoes
    ctx.fillStyle = '#151922';
    ctx.fillRect(lX, 0, lW, H);
    ctx.fillStyle = '#090B0F';
    ctx.fillRect(lX, H * 0.86, lW, H * 0.14);
  } else {
    // Tights vs Shorts / MMA Shorts vs Bare Thighs
    if (build.trunksStyle === 'tights') {
      drawGearFabric(lX, 0, lW, H * 0.68, build.gearPrimaryHex, build.gearAccentHex);
    } else if (build.trunksStyle === 'shorts' || build.trunksStyle === 'mma_shorts') {
      const shortsLen = build.trunksStyle === 'shorts' ? H * 0.34 : H * 0.28;
      drawGearFabric(lX, 0, lW, shortsLen, build.gearPrimaryHex, build.gearAccentHex);
      ctx.fillStyle = build.gearAccentHex;
      ctx.fillRect(lX, shortsLen - 6, lW, 6);
    }

    // Kneepad (Canvas Y: 0.37..0.52)
    if (build.hasKneePads) {
      ctx.fillStyle = '#141821';
      ctx.fillRect(lX, H * 0.37, lW, H * 0.15);
      ctx.fillStyle = build.gearAccentHex;
      ctx.fillRect(lX + lW * 0.38, H * 0.41, lW * 0.24, H * 0.06);
      bCtx.fillStyle = '#B0B0B0';
      bCtx.fillRect(lX, H * 0.37, lW, H * 0.15);
    }

    // Laced Wrestling Boots (Canvas Y: 0.66..1.0)
    ctx.fillStyle = '#11141B';
    ctx.fillRect(lX, H * 0.66, lW, H * 0.34);
    ctx.fillStyle = build.gearAccentHex;
    ctx.fillRect(lX, H * 0.66, lW, 12);
    // Crisp white/silver boot laces down front (+Z at middle of leg UV)
    ctx.strokeStyle = '#DCE3EE';
    ctx.lineWidth = 3;
    for (let y = H * 0.72; y < H * 0.92; y += 12) {
      ctx.beginPath();
      ctx.moveTo(lX + lW * 0.44, y);
      ctx.lineTo(lX + lW * 0.56, y + 6);
      ctx.moveTo(lX + lW * 0.56, y);
      ctx.lineTo(lX + lW * 0.44, y + 6);
      ctx.stroke();
    }
    // Boot rubber sole rim
    ctx.fillStyle = '#222834';
    ctx.fillRect(lX, H * 0.95, lW, H * 0.05);
  }

  const albedo = new THREE.CanvasTexture(canvas);
  albedo.colorSpace = THREE.SRGBColorSpace;
  albedo.needsUpdate = true;

  const bump = new THREE.CanvasTexture(bumpCanvas);
  bump.needsUpdate = true;

  return { albedo, bump };
}

export function createSkinnedBody(
  build: WrestlerBuildSpec,
  isReferee: boolean
): SkinnedBodyResult {
  const sh = build.shoulderScale;
  const wb = isReferee ? 1 : (build.waistBulk ?? 1);
  const musc = isReferee ? 0.6 : (build.muscularity ?? 1);
  const lb = isReferee ? 1 : (build.limbBulk ?? 1);

  // 1. Construct 19-Bone Anatomical Skeleton matching exact rest bind-pose coordinates
  const hips = new THREE.Bone();
  hips.name = 'Hips';
  hips.position.set(0, 0.94, 0);

  const spine = new THREE.Bone();
  spine.name = 'Spine';
  spine.position.set(0, 0.14, 0);
  hips.add(spine);

  const chest = new THREE.Bone();
  chest.name = 'Chest';
  chest.position.set(0, 0.21, 0);
  spine.add(chest);

  const neck = new THREE.Bone();
  neck.name = 'Neck';
  neck.position.set(0, 0.25, 0);
  chest.add(neck);

  const head = new THREE.Bone();
  head.name = 'Head';
  head.position.set(0, 0.11, 0);
  neck.add(head);

  const lShoulder = new THREE.Bone();
  lShoulder.name = 'LShoulder';
  lShoulder.position.set(-0.18 * sh, 0.21, 0);
  chest.add(lShoulder);

  const lUpperArm = new THREE.Bone();
  lUpperArm.name = 'LUpperArm';
  lUpperArm.position.set(-0.07 * sh, -0.02, 0);
  lShoulder.add(lUpperArm);

  const lForearm = new THREE.Bone();
  lForearm.name = 'LForearm';
  lForearm.position.set(0, -0.26, 0);
  lUpperArm.add(lForearm);

  const lHand = new THREE.Bone();
  lHand.name = 'LHand';
  lHand.position.set(0, -0.24, 0);
  lForearm.add(lHand);

  const rShoulder = new THREE.Bone();
  rShoulder.name = 'RShoulder';
  rShoulder.position.set(0.18 * sh, 0.21, 0);
  chest.add(rShoulder);

  const rUpperArm = new THREE.Bone();
  rUpperArm.name = 'RUpperArm';
  rUpperArm.position.set(0.07 * sh, -0.02, 0);
  rShoulder.add(rUpperArm);

  const rForearm = new THREE.Bone();
  rForearm.name = 'RForearm';
  rForearm.position.set(0, -0.26, 0);
  rUpperArm.add(rForearm);

  const rHand = new THREE.Bone();
  rHand.name = 'RHand';
  rHand.position.set(0, -0.24, 0);
  rForearm.add(rHand);

  const lHip = new THREE.Bone();
  lHip.name = 'LHip';
  lHip.position.set(-0.105 * (0.85 + wb * 0.15), -0.04, 0);
  hips.add(lHip);

  const lShin = new THREE.Bone();
  lShin.name = 'LShin';
  lShin.position.set(0, -0.41, 0);
  lHip.add(lShin);

  const lFoot = new THREE.Bone();
  lFoot.name = 'LFoot';
  lFoot.position.set(0, -0.41, 0);
  lShin.add(lFoot);

  const rHip = new THREE.Bone();
  rHip.name = 'RHip';
  rHip.position.set(0.105 * (0.85 + wb * 0.15), -0.04, 0);
  hips.add(rHip);

  const rShin = new THREE.Bone();
  rShin.name = 'RShin';
  rShin.position.set(0, -0.41, 0);
  rHip.add(rShin);

  const rFoot = new THREE.Bone();
  rFoot.name = 'RFoot';
  rFoot.position.set(0, -0.41, 0);
  rShin.add(rFoot);

  const boneArray: THREE.Bone[] = [
    hips,
    spine,
    chest,
    neck,
    head,
    lShoulder,
    lUpperArm,
    lForearm,
    lHand,
    rShoulder,
    rUpperArm,
    rForearm,
    rHand,
    lHip,
    lShin,
    lFoot,
    rHip,
    rShin,
    rFoot,
  ];

  // 2. Loft Smooth Continuous Geometry in Bind-Pose World Space (Hips at Y=0.94, Feet at Y=0)
  const positions: number[] = [];
  const uvs: number[] = [];
  const skinIndices: number[] = [];
  const skinWeights: number[] = [];
  const indices: number[] = [];

  // Torso (Pelvis -> Abs -> V-Taper Chest -> Traps -> Neck)
  appendLoftedPart(
    positions,
    uvs,
    skinIndices,
    skinWeights,
    indices,
    [
      {
        center: [0, 0.84, 0],
        rx: 0.168 * wb,
        rz: 0.128 * wb,
        vUv: 0.04,
        indices: [BONE_INDEX.Hips, 0, 0, 0],
        weights: [1, 0, 0, 0],
      },
      {
        center: [0, 0.94, 0],
        rx: 0.184 * wb,
        rz: 0.138 * wb,
        vUv: 0.22,
        indices: [BONE_INDEX.Hips, BONE_INDEX.Spine, 0, 0],
        weights: [0.85, 0.15, 0, 0],
      },
      {
        center: [0, 1.07, 0.004 * Math.max(0, wb - 1)],
        rx: 0.168 * wb,
        rz: 0.122 * (wb * 1.06),
        vUv: 0.39,
        indices: [BONE_INDEX.Spine, BONE_INDEX.Hips, 0, 0],
        weights: [0.75, 0.25, 0, 0],
      },
      {
        center: [0, 1.2, 0.01],
        rx: 0.195 * (0.86 + sh * 0.14),
        rz: 0.135 * (0.88 + wb * 0.12),
        pecBulge: 0.016 * musc,
        vUv: 0.56,
        indices: [BONE_INDEX.Spine, BONE_INDEX.Chest, 0, 0],
        weights: [0.45, 0.55, 0, 0],
      },
      {
        center: [0, 1.36, 0.015],
        rx: 0.238 * sh,
        rz: 0.148 * (0.86 + musc * 0.14),
        pecBulge: isReferee ? 0.01 : 0.028 * musc,
        vUv: 0.74,
        indices: [BONE_INDEX.Chest, BONE_INDEX.Spine, 0, 0],
        weights: [0.85, 0.15, 0, 0],
      },
      {
        center: [0, 1.49, 0.005],
        rx: 0.22 * sh,
        rz: 0.136 * (0.9 + musc * 0.1),
        vUv: 0.87,
        indices: [BONE_INDEX.Chest, BONE_INDEX.Neck, 0, 0],
        weights: [0.82, 0.18, 0, 0],
      },
      {
        center: [0, 1.56, 0],
        rx: 0.078 * (0.88 + lb * 0.12),
        rz: 0.076 * (0.88 + lb * 0.12),
        vUv: 0.94,
        indices: [BONE_INDEX.Neck, BONE_INDEX.Chest, 0, 0],
        weights: [0.65, 0.35, 0, 0],
      },
      {
        center: [0, 1.66, 0],
        rx: 0.066 * (0.92 + lb * 0.08),
        rz: 0.068 * (0.92 + lb * 0.08),
        vUv: 0.99,
        indices: [BONE_INDEX.Head, BONE_INDEX.Neck, 0, 0],
        weights: [0.55, 0.45, 0, 0],
      },
    ],
    18,
    0.0,
    0.455,
    true,
    true
  );

  // Arms (tucked organically inside shoulder socket -> deltoid -> bicep -> elbow -> forearm -> fist)
  const buildArmGeo = (side: -1 | 1) => {
    const shBone = side < 0 ? BONE_INDEX.LShoulder : BONE_INDEX.RShoulder;
    const upBone = side < 0 ? BONE_INDEX.LUpperArm : BONE_INDEX.RUpperArm;
    const foBone = side < 0 ? BONE_INDEX.LForearm : BONE_INDEX.RForearm;
    const hdBone = side < 0 ? BONE_INDEX.LHand : BONE_INDEX.RHand;
    const sx = side * 0.25 * sh;

    appendLoftedPart(
      positions,
      uvs,
      skinIndices,
      skinWeights,
      indices,
      [
        {
          // Tucked into Chest shoulder socket
          center: [side * 0.175 * sh, 1.49, 0],
          rx: 0.076 * lb,
          rz: 0.076 * lb,
          vUv: 0.99,
          indices: [BONE_INDEX.Chest, shBone, 0, 0],
          weights: [0.65, 0.35, 0, 0],
        },
        {
          // Deltoid Cap
          center: [sx, 1.49, 0],
          rx: 0.088 * lb * (0.9 + musc * 0.1),
          rz: 0.082 * lb * (0.9 + musc * 0.1),
          vUv: 0.88,
          indices: [upBone, shBone, 0, 0],
          weights: [0.65, 0.35, 0, 0],
        },
        {
          // Bicep Peak
          center: [sx, 1.37, 0.005],
          rx: 0.075 * lb * (0.9 + musc * 0.1),
          rz: 0.076 * lb * (0.9 + musc * 0.1),
          vUv: 0.68,
          indices: [upBone, 0, 0, 0],
          weights: [1, 0, 0, 0],
        },
        {
          // Smooth Elbow Blend (70/30 overlap prevents pinching)
          center: [sx, 1.24, 0],
          rx: 0.056 * lb,
          rz: 0.056 * lb,
          vUv: 0.5,
          indices: [upBone, foBone, 0, 0],
          weights: [0.55, 0.45, 0, 0],
        },
        {
          // Muscular Forearm
          center: [sx, 1.13, 0.006],
          rx: 0.06 * lb,
          rz: 0.058 * lb,
          vUv: 0.34,
          indices: [foBone, upBone, 0, 0],
          weights: [0.88, 0.12, 0, 0],
        },
        {
          // Taped Wrist
          center: [sx, 1.01, 0.005],
          rx: 0.044 * (0.92 + lb * 0.08),
          rz: 0.044 * (0.92 + lb * 0.08),
          vUv: 0.18,
          indices: [foBone, hdBone, 0, 0],
          weights: [0.65, 0.35, 0, 0],
        },
        {
          // Clenched Fist Knuckles
          center: [sx, 0.94, 0.015],
          rx: 0.05 * (0.9 + lb * 0.1),
          rz: 0.054 * (0.9 + lb * 0.1),
          vUv: 0.04,
          indices: [hdBone, foBone, 0, 0],
          weights: [0.85, 0.15, 0, 0],
        },
      ],
      14,
      0.465,
      0.725,
      true,
      true
    );
  };
  buildArmGeo(-1);
  buildArmGeo(1);

  // Legs (Hip Socket -> Muscular Quad -> Knee -> Sculpted Calf -> Ankle -> Boot Sole & Toe)
  const buildLegGeo = (side: -1 | 1) => {
    const hipBone = side < 0 ? BONE_INDEX.LHip : BONE_INDEX.RHip;
    const shinBone = side < 0 ? BONE_INDEX.LShin : BONE_INDEX.RShin;
    const footBone = side < 0 ? BONE_INDEX.LFoot : BONE_INDEX.RFoot;
    const lx = side * 0.105 * (0.85 + wb * 0.15);

    appendLoftedPart(
      positions,
      uvs,
      skinIndices,
      skinWeights,
      indices,
      [
        {
          // Toe / Forefoot sitting flush on Y = 0.0
          center: [lx, 0.015, 0.06],
          rx: 0.062 * (0.92 + lb * 0.08),
          rz: 0.115 * (0.94 + lb * 0.06),
          vUv: 0.02,
          indices: [footBone, 0, 0, 0],
          weights: [1, 0, 0, 0],
        },
        {
          // Boot Instep
          center: [lx, 0.075, 0.032],
          rx: 0.058 * (0.92 + lb * 0.08),
          rz: 0.088 * (0.94 + lb * 0.06),
          vUv: 0.09,
          indices: [footBone, shinBone, 0, 0],
          weights: [0.75, 0.25, 0, 0],
        },
        {
          // Boot Cuff / Ankle
          center: [lx, 0.19, 0.005],
          rx: 0.058 * lb,
          rz: 0.06 * lb,
          vUv: 0.23,
          indices: [shinBone, footBone, 0, 0],
          weights: [0.88, 0.12, 0, 0],
        },
        {
          // Sculpted Calf Bulge
          center: [lx, 0.34, -0.008],
          rx: 0.076 * lb,
          rz: 0.078 * lb,
          vUv: 0.38,
          indices: [shinBone, 0, 0, 0],
          weights: [1, 0, 0, 0],
        },
        {
          // Smooth Knee Pad Joint
          center: [lx, 0.49, 0.01],
          rx: 0.076 * lb,
          rz: 0.078 * lb,
          vUv: 0.54,
          indices: [hipBone, shinBone, 0, 0],
          weights: [0.48, 0.52, 0, 0],
        },
        {
          // Mid Quad Sweep
          center: [lx, 0.68, 0.008],
          rx: 0.094 * lb,
          rz: 0.096 * lb,
          vUv: 0.74,
          indices: [hipBone, 0, 0, 0],
          weights: [1, 0, 0, 0],
        },
        {
          // Upper Thigh into Hip Socket
          center: [lx, 0.89, 0],
          rx: 0.102 * lb,
          rz: 0.104 * lb,
          vUv: 0.96,
          indices: [hipBone, BONE_INDEX.Hips, 0, 0],
          weights: [0.65, 0.35, 0, 0],
        },
      ],
      14,
      0.735,
      0.995,
      true,
      true
    );
  };
  buildLegGeo(-1);
  buildLegGeo(1);

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndices, 4));
  geometry.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeights, 4));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();

  const { albedo, bump } = createHumanoidBodyAtlas(build, isReferee);
  const material = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: albedo,
    bumpMap: bump,
    bumpScale: 0.015,
    roughness: isReferee ? 0.62 : 0.46,
    metalness: isReferee ? 0.05 : 0.12,
    sheen: isReferee ? 0.1 : 0.55,
    sheenColor: new THREE.Color(build.gearAccentHex),
    clearcoat: isReferee ? 0 : 0.15,
  });

  const mesh = new THREE.SkinnedMesh(geometry, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;

  // Bind Skeleton to SkinnedMesh cleanly
  mesh.add(hips);
  hips.updateMatrixWorld(true);
  const skeleton = new THREE.Skeleton(boneArray);
  mesh.bind(skeleton);

  return {
    mesh,
    bones: {
      Hips: hips,
      Spine: spine,
      Chest: chest,
      Neck: neck,
      Head: head,
      LShoulder: lShoulder,
      LUpperArm: lUpperArm,
      LForearm: lForearm,
      LHand: lHand,
      RShoulder: rShoulder,
      RUpperArm: rUpperArm,
      RForearm: rForearm,
      RHand: rHand,
      LHip: lHip,
      LShin: lShin,
      LFoot: lFoot,
      RHip: rHip,
      RShin: rShin,
      RFoot: rFoot,
    },
    skeleton,
    geometry,
    material,
    albedoTex: albedo,
    bumpTex: bump,
  };
}
