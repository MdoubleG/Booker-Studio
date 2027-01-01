import * as THREE from 'three';
import {
  ActorTargetState,
  RefereeTargetState,
  resolveWrestlerBuild,
  RING_MAT_Y,
  WrestlerBuildSpec,
  WrestlerPoseId,
} from '../../game/arena3dDirector';
import { getArenaSurfaceY } from '../../game/mixamoClipAdapter';
import { Wrestler } from '../../game/types';
import { BoneName, createSkinnedBody } from './skinnedHumanoid';
import { getWrestlingClips } from './wrestlingClips';

export interface WrestlerRig {
  wrestlerId: string;
  isReferee?: boolean;
  root: THREE.Group;
  bodyPivot: THREE.Group;
  skinnedMesh: THREE.SkinnedMesh;
  bones: Record<BoneName, THREE.Bone>;
  skeleton: THREE.Skeleton;
  mixer: THREE.AnimationMixer;
  actions: Partial<Record<WrestlerPoseId, THREE.AnimationAction>>;
  activePose: WrestlerPoseId;
  hasStartedClip: boolean;
  shadowMesh: THREE.Mesh;
  shadowMat: THREE.MeshBasicMaterial;
  headGroup: THREE.Group;
  entranceGearGroup: THREE.Group;
  micProp: THREE.Group;
  briefcaseProp: THREE.Group;
  chairProp: THREE.Group;
  beltWaistProp: THREE.Group;
  beltRaisedProp: THREE.Group;
  build: WrestlerBuildSpec;
  disposables: {
    geometries: THREE.BufferGeometry[];
    materials: THREE.Material[];
    textures: THREE.Texture[];
  };
}

const ONE_SHOT_POSES = new Set<WrestlerPoseId>([
  'strike_windup',
  'clothesline',
  'spear_lunge',
  'superkick',
  'suplex_lift',
  'suplex_slam',
  'powerbomb_lift',
  'powerbomb_slam',
  'springboard',
  'kickout',
  'table_flip',
]);

const SNAPPY_CROSSFADE_POSES = new Set<WrestlerPoseId>([
  'strike_windup',
  'strike_hit',
  'stagger_hit',
  'clothesline',
  'spear_lunge',
  'superkick',
  'suplex_slam',
  'powerbomb_slam',
  'kickout',
  'chair_swing',
  'ref_count',
]);

function trackGeo<T extends THREE.BufferGeometry>(list: THREE.BufferGeometry[], geo: T): T {
  list.push(geo);
  return geo;
}

function trackMat<T extends THREE.Material>(list: THREE.Material[], mat: T): T {
  list.push(mat);
  return mat;
}

function trackTex<T extends THREE.Texture>(list: THREE.Texture[], tex: T): T {
  list.push(tex);
  return tex;
}

/**
 * Generates an expressive pro-wrestler face (eyes, brows, stubble/beard, mouth)
 * or Luchador mask mapped cleanly onto the front (+Z) hemisphere of the cranium.
 */
function createFaceCanvasTexture(
  build: WrestlerBuildSpec,
  alignment: 'face' | 'heel'
): THREE.CanvasTexture {
  const w = 256;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const isMask = build.hairStyle === 'mask';
  ctx.fillStyle = isMask ? build.gearPrimaryHex : build.skinToneHex;
  ctx.fillRect(0, 0, w, h);

  // Subtle ambient face shading gradient
  const grad = ctx.createRadialGradient(w * 0.5, h * 0.48, 22, w * 0.5, h * 0.5, 130);
  grad.addColorStop(0, 'rgba(255,255,255,0.08)');
  grad.addColorStop(1, 'rgba(0,0,0,0.28)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  if (isMask) {
    ctx.strokeStyle = build.gearAccentHex;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(w * 0.5, 28);
    ctx.lineTo(w * 0.41, h * 0.43);
    ctx.lineTo(w * 0.5, h * 0.56);
    ctx.lineTo(w * 0.59, h * 0.43);
    ctx.closePath();
    ctx.stroke();

    ctx.fillStyle = build.skinToneHex;
    ctx.beginPath();
    ctx.ellipse(w * 0.445, h * 0.47, 13, 8, -0.15, 0, Math.PI * 2);
    ctx.ellipse(w * 0.555, h * 0.47, 13, 8, 0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = build.gearAccentHex;
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.fillStyle = build.skinToneHex;
    ctx.beginPath();
    ctx.ellipse(w * 0.5, h * 0.71, 16, 9, 0, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = 'rgba(0,0,0,0.14)';
    ctx.beginPath();
    ctx.ellipse(w * 0.4, h * 0.56, 12, 8, 0.3, 0, Math.PI * 2);
    ctx.ellipse(w * 0.6, h * 0.56, 12, 8, -0.3, 0, Math.PI * 2);
    ctx.fill();

    if (build.hasBeard) {
      ctx.fillStyle = build.hairColorHex;
      ctx.globalAlpha = 0.88;
      ctx.beginPath();
      ctx.moveTo(w * 0.37, h * 0.6);
      ctx.quadraticCurveTo(w * 0.5, h * 0.92, w * 0.63, h * 0.6);
      ctx.lineTo(w * 0.64, h * 0.82);
      ctx.quadraticCurveTo(w * 0.5, h * 0.98, w * 0.36, h * 0.82);
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    ctx.strokeStyle = build.hairColorHex;
    ctx.lineWidth = build.isFemale ? 3.5 : 5;
    ctx.lineCap = 'round';
    const browTilt = alignment === 'heel' ? 4 : 1.5;
    ctx.beginPath();
    ctx.moveTo(w * 0.42, h * 0.42 - browTilt);
    ctx.lineTo(w * 0.475, h * 0.42 + browTilt);
    ctx.moveTo(w * 0.58, h * 0.42 - browTilt);
    ctx.lineTo(w * 0.525, h * 0.42 + browTilt);
    ctx.stroke();
  }

  const eyePositions = [w * 0.448, w * 0.552];
  for (const ex of eyePositions) {
    ctx.fillStyle = '#F8FAFC';
    ctx.beginPath();
    ctx.ellipse(ex, h * 0.475, 7.5, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.arc(ex, h * 0.475, 3.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(ex - 1, h * 0.47, 1.0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.strokeStyle = 'rgba(0,0,0,0.3)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(w * 0.5, h * 0.47);
  ctx.lineTo(w * 0.495, h * 0.59);
  ctx.lineTo(w * 0.515, h * 0.6);
  ctx.stroke();

  ctx.strokeStyle = build.isFemale ? '#881337' : '#3F1D17';
  ctx.lineWidth = build.isFemale ? 3.5 : 3;
  ctx.beginPath();
  if (alignment === 'heel') {
    ctx.moveTo(w * 0.46, h * 0.71);
    ctx.quadraticCurveTo(w * 0.5, h * 0.7, w * 0.54, h * 0.685);
  } else {
    ctx.moveTo(w * 0.46, h * 0.7);
    ctx.quadraticCurveTo(w * 0.5, h * 0.725, w * 0.54, h * 0.7);
  }
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createWrestlerRig(
  wrestler:
    | (Pick<Wrestler, 'id' | 'name' | 'alignment' | 'style' | 'gender'> &
        Partial<Pick<Wrestler, 'height' | 'weight' | 'bio'>>)
    | null,
  contactShadowTex: THREE.Texture,
  options?: { isReferee?: boolean }
): WrestlerRig {
  const isRef = Boolean(options?.isReferee) || !wrestler;
  const build: WrestlerBuildSpec = isRef
    ? {
        archetype: 'technical_wrestler',
        heightScale: 0.96,
        shoulderScale: 0.94,
        torsoWidth: 0.94,
        waistBulk: 0.96,
        muscularity: 0.65,
        limbBulk: 0.94,
        gearPrimaryHex: '#181C24',
        gearAccentHex: '#E8EDF5',
        skinToneHex: '#E2B694',
        hairColorHex: '#231D1A',
        hairStyle: 'short',
        trunksStyle: 'tights',
        hasKneePads: false,
        hasElbowPads: false,
        hasArmbands: false,
        hasKickPads: false,
        hasWristTape: false,
        hasTattoos: false,
        hasBeard: false,
        gearPattern: 'stripes',
        isFemale: false,
        seed: 7,
      }
    : resolveWrestlerBuild(wrestler as Wrestler);

  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const texs: THREE.Texture[] = [];

  // 1. Construct Seamless 19-Bone Anatomical SkinnedMesh Humanoid
  const skinnedBody = createSkinnedBody(build, isRef);
  geos.push(skinnedBody.geometry);
  mats.push(skinnedBody.material);
  texs.push(skinnedBody.albedoTex, skinnedBody.bumpTex);

  const faceTex = trackTex(
    texs,
    createFaceCanvasTexture(build, isRef || !wrestler ? 'face' : wrestler.alignment)
  );
  const skinMat = trackMat(
    mats,
    new THREE.MeshStandardMaterial({
      color: build.skinToneHex,
      roughness: 0.56,
      metalness: 0.06,
    })
  );
  const faceMat = trackMat(
    mats,
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: faceTex,
      roughness: 0.54,
      metalness: 0.06,
    })
  );
  const accentMat = trackMat(
    mats,
    new THREE.MeshPhysicalMaterial({
      color: build.gearAccentHex,
      roughness: 0.28,
      metalness: 0.42,
      clearcoat: 0.35,
    })
  );
  const bootMat = trackMat(
    mats,
    new THREE.MeshPhysicalMaterial({
      color: '#12151C',
      roughness: 0.38,
      metalness: 0.18,
      clearcoat: 0.28,
    })
  );
  const hairMat = trackMat(
    mats,
    new THREE.MeshStandardMaterial({
      color: build.hairStyle === 'mask' ? build.gearPrimaryHex : build.hairColorHex,
      roughness: build.hairStyle === 'mask' ? 0.34 : 0.75,
      metalness: build.hairStyle === 'mask' ? 0.25 : 0.04,
    })
  );
  const goldMat = trackMat(
    mats,
    new THREE.MeshStandardMaterial({
      color: '#E5B84B',
      roughness: 0.16,
      metalness: 0.92,
    })
  );
  const steelMat = trackMat(
    mats,
    new THREE.MeshStandardMaterial({
      color: '#A8B5C9',
      roughness: 0.26,
      metalness: 0.84,
    })
  );

  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  bodyPivot.scale.set(build.torsoWidth, build.heightScale, build.torsoWidth);
  bodyPivot.add(skinnedBody.mesh);
  root.add(bodyPivot);

  // Soft grounded contact shadow tracking the canvas/floor below root
  const shadowGeo = trackGeo(geos, new THREE.CircleGeometry(0.62, 24));
  const shadowMat = trackMat(
    mats,
    new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      opacity: 0.7,
      depthWrite: false,
    })
  );
  const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
  shadowMesh.rotation.x = -Math.PI / 2;
  shadowMesh.position.y = 0.015;
  root.add(shadowMesh);

  // 2. Sculpted Head / Face / Ears / Hair / Luchador Mask attached directly to bones.Head
  const headGroup = new THREE.Group();
  skinnedBody.bones.Head.add(headGroup);

  const cranium = new THREE.Mesh(
    trackGeo(geos, new THREE.SphereGeometry(0.135, 20, 16)),
    faceMat
  );
  cranium.position.y = 0.105;
  cranium.scale.set(0.92, 1.08, 0.98);
  cranium.rotation.y = -Math.PI * 0.5;
  cranium.castShadow = true;
  headGroup.add(cranium);

  if (build.hairStyle !== 'mask') {
    const nose = new THREE.Mesh(
      trackGeo(geos, new THREE.ConeGeometry(0.022, 0.055, 6)),
      skinMat
    );
    nose.position.set(0, 0.095, 0.135);
    nose.rotation.x = Math.PI * 0.35;
    headGroup.add(nose);

    const earGeo = trackGeo(geos, new THREE.SphereGeometry(0.028, 8, 6));
    for (const side of [-1, 1]) {
      const ear = new THREE.Mesh(earGeo, skinMat);
      ear.position.set(side * 0.125, 0.1, 0);
      ear.scale.set(0.55, 1.1, 0.8);
      headGroup.add(ear);
    }
  }

  if (build.hairStyle === 'mask') {
    const maskCrest = new THREE.Mesh(
      trackGeo(geos, new THREE.BoxGeometry(0.075, 0.11, 0.17)),
      accentMat
    );
    maskCrest.position.set(0, 0.19, 0.01);
    headGroup.add(maskCrest);
    // Sculpted Luchador side wings for dramatic silhouette
    const wingGeo = trackGeo(geos, new THREE.ConeGeometry(0.042, 0.11, 5));
    for (const side of [-1, 1]) {
      const wing = new THREE.Mesh(wingGeo, accentMat);
      wing.position.set(side * 0.14, 0.15, -0.01);
      wing.rotation.z = -side * 0.72;
      headGroup.add(wing);
    }
  } else if (build.hairStyle === 'short') {
    const cap = new THREE.Mesh(
      trackGeo(geos, new THREE.SphereGeometry(0.141, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.52)),
      hairMat
    );
    cap.position.set(0, 0.125, -0.015);
    cap.rotation.x = -0.22;
    headGroup.add(cap);
  } else if (build.hairStyle === 'headband') {
    const cap = new THREE.Mesh(
      trackGeo(geos, new THREE.SphereGeometry(0.142, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.5)),
      hairMat
    );
    cap.position.set(0, 0.128, -0.015);
    cap.rotation.x = -0.2;
    const band = new THREE.Mesh(
      trackGeo(geos, new THREE.TorusGeometry(0.128, 0.02, 8, 20)),
      accentMat
    );
    band.position.set(0, 0.152, 0.002);
    band.rotation.x = Math.PI * 0.46;
    const tail = new THREE.Mesh(
      trackGeo(geos, new THREE.BoxGeometry(0.055, 0.14, 0.016)),
      accentMat
    );
    tail.position.set(0, 0.09, -0.135);
    tail.rotation.x = 0.25;
    headGroup.add(cap, band, tail);
  } else if (build.hairStyle === 'spiky') {
    const baseCap = new THREE.Mesh(
      trackGeo(geos, new THREE.SphereGeometry(0.139, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.48)),
      hairMat
    );
    baseCap.position.set(0, 0.125, -0.012);
    headGroup.add(baseCap);
    const spikeGeo = trackGeo(geos, new THREE.ConeGeometry(0.036, 0.095, 5));
    for (let i = -2; i <= 2; i++) {
      const sp = new THREE.Mesh(spikeGeo, hairMat);
      sp.position.set(i * 0.032, 0.225 - Math.abs(i) * 0.012, 0.02 - Math.abs(i) * 0.015);
      sp.rotation.z = -i * 0.18;
      sp.rotation.x = 0.12;
      headGroup.add(sp);
    }
  } else if (build.hairStyle === 'mohawk') {
    const fin = new THREE.Mesh(
      trackGeo(geos, new THREE.BoxGeometry(0.042, 0.11, 0.21)),
      hairMat
    );
    fin.position.set(0, 0.23, -0.01);
    headGroup.add(fin);
  } else if (build.hairStyle === 'long' || build.hairStyle === 'ponytail') {
    const topHair = new THREE.Mesh(
      trackGeo(geos, new THREE.SphereGeometry(0.142, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55)),
      hairMat
    );
    topHair.position.set(0, 0.12, -0.015);
    topHair.rotation.x = -0.2;
    const backMane = new THREE.Mesh(
      trackGeo(
        geos,
        new THREE.CylinderGeometry(
          build.hairStyle === 'ponytail' ? 0.05 : 0.115,
          build.hairStyle === 'ponytail' ? 0.028 : 0.135,
          0.34,
          12
        )
      ),
      hairMat
    );
    backMane.position.set(0, -0.01, -0.115);
    backMane.rotation.x = 0.2;
    headGroup.add(topHair, backMane);
  }

  // Sculpted 3D Beard / Jawline mass for rugged bearded silhouettes
  if (build.hasBeard && build.hairStyle !== 'mask') {
    const beard = new THREE.Mesh(
      trackGeo(geos, new THREE.SphereGeometry(0.088, 12, 8)),
      hairMat
    );
    beard.position.set(0, 0.032, 0.068);
    beard.scale.set(1.05, 0.72, 0.85);
    headGroup.add(beard);
  }

  // 2b. Modular 3D Wrestler Accessories (Elbow Pads, Armbands, Knee Pads, Kickpads)
  if (!isRef) {
    const lb = build.limbBulk ?? 1;
    const padMat = trackMat(
      mats,
      new THREE.MeshPhysicalMaterial({
        color: '#151922',
        roughness: 0.42,
        metalness: 0.14,
        clearcoat: 0.2,
      })
    );

    if (build.hasElbowPads) {
      const elbowGeo = trackGeo(geos, new THREE.CylinderGeometry(0.067 * lb, 0.063 * lb, 0.115, 12));
      for (const bone of [skinnedBody.bones.LForearm, skinnedBody.bones.RForearm]) {
        const pad = new THREE.Mesh(elbowGeo, padMat);
        pad.position.set(0, -0.02, 0);
        pad.castShadow = true;
        bone.add(pad);
      }
    }

    if (build.hasArmbands) {
      const bandGeo = trackGeo(geos, new THREE.CylinderGeometry(0.083 * lb, 0.081 * lb, 0.045, 12));
      for (const bone of [skinnedBody.bones.LUpperArm, skinnedBody.bones.RUpperArm]) {
        const armBand = new THREE.Mesh(bandGeo, accentMat);
        armBand.position.set(0, -0.11, 0);
        bone.add(armBand);
      }
    }

    if (build.hasKneePads) {
      const kneeGeo = trackGeo(geos, new THREE.CylinderGeometry(0.087 * lb, 0.084 * lb, 0.135, 12));
      const stripeGeo = trackGeo(geos, new THREE.BoxGeometry(0.055 * lb, 0.055, 0.025));
      for (const bone of [skinnedBody.bones.LShin, skinnedBody.bones.RShin]) {
        const kPad = new THREE.Mesh(kneeGeo, padMat);
        kPad.position.set(0, -0.02, 0.008);
        kPad.castShadow = true;
        const emblem = new THREE.Mesh(stripeGeo, accentMat);
        emblem.position.set(0, 0, 0.082 * lb);
        kPad.add(emblem);
        bone.add(kPad);
      }
    }

    if (build.hasKickPads) {
      const kickGeo = trackGeo(geos, new THREE.CylinderGeometry(0.082 * lb, 0.068 * lb, 0.22, 12));
      for (const bone of [skinnedBody.bones.LShin, skinnedBody.bones.RShin]) {
        const kGuard = new THREE.Mesh(kickGeo, accentMat);
        kGuard.position.set(0, -0.23, 0.012);
        kGuard.scale.set(0.95, 1, 1.06);
        bone.add(kGuard);
      }
    }
  }

  // 3. Tailored Open-Front V-Taper Entrance Vest hugging bones.Chest (world Y = 1.29)
  const entranceGearGroup = new THREE.Group();
  if (!isRef) {
    const vestProfile = [
      new THREE.Vector2(0.175, -0.22),
      new THREE.Vector2(0.205, -0.08),
      new THREE.Vector2(0.246 * build.shoulderScale, 0.07),
      new THREE.Vector2(0.228 * build.shoulderScale, 0.2),
      new THREE.Vector2(0.135, 0.24),
    ];
    const vestShell = new THREE.Mesh(
      trackGeo(geos, new THREE.LatheGeometry(vestProfile, 18, Math.PI * 0.18, Math.PI * 1.64)),
      accentMat
    );
    vestShell.scale.set(1.02, 1, 0.72);
    vestShell.rotation.y = Math.PI;
    vestShell.castShadow = true;

    const collarRim = new THREE.Mesh(
      trackGeo(geos, new THREE.TorusGeometry(0.118, 0.026, 8, 14, Math.PI * 1.35)),
      bootMat
    );
    collarRim.position.set(0, 0.225, 0.005);
    collarRim.rotation.x = Math.PI * 0.52;
    collarRim.rotation.z = -Math.PI * 0.175;
    entranceGearGroup.add(vestShell, collarRim);
  }
  entranceGearGroup.visible = false;
  skinnedBody.bones.Chest.add(entranceGearGroup);

  // 4. Waist Championship Belt attached directly to bones.Hips (world Y = 0.94)
  const beltWaistProp = new THREE.Group();
  const strap = new THREE.Mesh(
    trackGeo(geos, new THREE.CylinderGeometry(0.198, 0.198, 0.085, 16)),
    bootMat
  );
  strap.scale.set(1.08, 1, 0.84);
  const centerPlate = new THREE.Mesh(
    trackGeo(geos, new THREE.BoxGeometry(0.19, 0.135, 0.04)),
    goldMat
  );
  centerPlate.position.z = 0.165;
  beltWaistProp.add(strap, centerPlate);
  beltWaistProp.position.y = 0.07;
  beltWaistProp.visible = false;
  skinnedBody.bones.Hips.add(beltWaistProp);

  // 5. Handheld Props glued directly to bones.RHand (fist center is local y=-0.04, z=0.015)
  const micProp = new THREE.Group();
  micProp.position.set(0, -0.04, 0.06);
  const micStem = new THREE.Mesh(
    trackGeo(geos, new THREE.CylinderGeometry(0.016, 0.013, 0.17, 8)),
    bootMat
  );
  micStem.rotation.x = Math.PI * 0.4;
  const micBall = new THREE.Mesh(
    trackGeo(geos, new THREE.SphereGeometry(0.032, 10, 8)),
    steelMat
  );
  micBall.position.set(0, 0.025, 0.085);
  micProp.add(micStem, micBall);
  micProp.visible = false;
  skinnedBody.bones.RHand.add(micProp);

  const briefcaseProp = new THREE.Group();
  briefcaseProp.position.set(0.04, -0.1, 0.02);
  const caseBody = new THREE.Mesh(
    trackGeo(geos, new THREE.BoxGeometry(0.09, 0.26, 0.36)),
    goldMat
  );
  const caseHandle = new THREE.Mesh(
    trackGeo(geos, new THREE.TorusGeometry(0.045, 0.01, 6, 12, Math.PI)),
    bootMat
  );
  caseHandle.rotation.y = Math.PI / 2;
  caseHandle.position.y = 0.13;
  briefcaseProp.add(caseBody, caseHandle);
  briefcaseProp.visible = false;
  skinnedBody.bones.RHand.add(briefcaseProp);

  const chairProp = new THREE.Group();
  chairProp.position.set(0, -0.05, 0.22);
  const chairSeat = new THREE.Mesh(
    trackGeo(geos, new THREE.BoxGeometry(0.42, 0.035, 0.42)),
    steelMat
  );
  const chairFrame = new THREE.Mesh(
    trackGeo(geos, new THREE.BoxGeometry(0.44, 0.46, 0.035)),
    steelMat
  );
  chairFrame.position.z = 0.2;
  chairFrame.position.y = 0.22;
  chairProp.add(chairSeat, chairFrame);
  chairProp.visible = false;
  skinnedBody.bones.RHand.add(chairProp);

  const beltRaisedProp = new THREE.Group();
  beltRaisedProp.position.set(0, -0.04, 0.05);
  const raisedStrap = new THREE.Mesh(
    trackGeo(geos, new THREE.BoxGeometry(0.06, 0.4, 0.12)),
    bootMat
  );
  const raisedPlate = new THREE.Mesh(
    trackGeo(geos, new THREE.BoxGeometry(0.075, 0.19, 0.15)),
    goldMat
  );
  beltRaisedProp.add(raisedStrap, raisedPlate);
  beltRaisedProp.visible = false;
  skinnedBody.bones.RHand.add(beltRaisedProp);

  // 6. Initialize THREE.AnimationMixer rooted on the SkinnedMesh
  const mixer = new THREE.AnimationMixer(skinnedBody.mesh);
  const clips = getWrestlingClips();
  const initialPose: WrestlerPoseId = isRef ? 'ref_patrol' : 'idle';
  const initAction = mixer.clipAction(clips[initialPose]);
  initAction.time = (build.seed % 11) * 0.11;
  initAction.play();
  mixer.update(0.001);

  return {
    wrestlerId: wrestler?.id ?? '__arena_referee__',
    isReferee: isRef,
    root,
    bodyPivot,
    skinnedMesh: skinnedBody.mesh,
    bones: skinnedBody.bones,
    skeleton: skinnedBody.skeleton,
    mixer,
    actions: { [initialPose]: initAction },
    activePose: initialPose,
    hasStartedClip: false,
    shadowMesh,
    shadowMat,
    headGroup,
    entranceGearGroup,
    micProp,
    briefcaseProp,
    chairProp,
    beltWaistProp,
    beltRaisedProp,
    build,
    disposables: { geometries: geos, materials: mats, textures: texs },
  };
}

function playPoseClip(rig: WrestlerRig, nextPose: WrestlerPoseId) {
  const clips = getWrestlingClips();
  const clip = clips[nextPose] ?? clips.idle;

  let nextAction = rig.actions[nextPose];
  if (!nextAction) {
    nextAction = rig.mixer.clipAction(clip);
    rig.actions[nextPose] = nextAction;
  }

  if (ONE_SHOT_POSES.has(nextPose)) {
    nextAction.setLoop(THREE.LoopOnce, 1);
    nextAction.clampWhenFinished = true;
  } else {
    nextAction.setLoop(THREE.LoopRepeat, Infinity);
    nextAction.clampWhenFinished = false;
  }

  if (!rig.hasStartedClip) {
    rig.hasStartedClip = true;
    if (rig.activePose !== nextPose) {
      const prevAction = rig.actions[rig.activePose];
      prevAction?.stop();
    }
    nextAction.reset();
    nextAction.enabled = true;
    nextAction.setEffectiveWeight(1);
    nextAction.setEffectiveTimeScale(1);
    nextAction.play();
    rig.activePose = nextPose;
    return;
  }

  if (rig.activePose === nextPose) return;

  const prevAction = rig.actions[rig.activePose];
  nextAction.reset();
  nextAction.enabled = true;
  nextAction.setEffectiveWeight(1);
  nextAction.setEffectiveTimeScale(1);
  nextAction.play();

  const fadeSec = SNAPPY_CROSSFADE_POSES.has(nextPose) ? 0.1 : 0.18;
  if (prevAction && prevAction !== nextAction) {
    prevAction.crossFadeTo(nextAction, fadeSec, true);
  }
  rig.activePose = nextPose;
}

function updateGroundedShadow(rig: WrestlerRig, currentMatSurfaceY: number = RING_MAT_Y) {
  const surfaceY = getArenaSurfaceY(
    rig.root.position.x,
    rig.root.position.z,
    currentMatSurfaceY
  );
  const clearance = Math.max(0, rig.root.position.y - surfaceY);
  rig.shadowMesh.position.y = surfaceY - rig.root.position.y + 0.012;
  const scale = Math.max(0.55, 1 - clearance * 0.16);
  rig.shadowMesh.scale.setScalar(scale);
  rig.shadowMat.opacity = Math.max(0.18, 0.72 - clearance * 0.2);
}

export function updateWrestlerRig(
  rig: WrestlerRig,
  target: ActorTargetState,
  _timeSec: number,
  dt: number,
  currentMatSurfaceY: number = RING_MAT_Y
) {
  const k = 11.5;
  const surfaceY = getArenaSurfaceY(target.position.x, target.position.z, currentMatSurfaceY);
  const lift = Math.max(0, target.position.y - RING_MAT_Y);
  const targetY =
    Math.abs(target.position.x) <= 3.025 && Math.abs(target.position.z) <= 3.025
      ? surfaceY + lift
      : Math.max(surfaceY, target.position.y);

  rig.root.position.x = THREE.MathUtils.damp(rig.root.position.x, target.position.x, k, dt);
  rig.root.position.y = THREE.MathUtils.damp(rig.root.position.y, targetY, k, dt);
  rig.root.position.z = THREE.MathUtils.damp(rig.root.position.z, target.position.z, k, dt);

  let dy = target.yaw - rig.root.rotation.y;
  while (dy > Math.PI) dy -= Math.PI * 2;
  while (dy < -Math.PI) dy += Math.PI * 2;
  rig.root.rotation.y += dy * (1 - Math.exp(-12 * dt));

  playPoseClip(rig, target.pose);
  rig.mixer.update(dt);
  updateGroundedShadow(rig, currentMatSurfaceY);

  rig.entranceGearGroup.visible = target.wearsEntranceGear;
  rig.micProp.visible = target.hasMic;
  rig.briefcaseProp.visible = target.hasBriefcase;
  rig.chairProp.visible = target.hasChair;
  const raisedBelt = target.hasTitleBelt && target.pose === 'victory_belt';
  rig.beltRaisedProp.visible = raisedBelt;
  rig.beltWaistProp.visible = target.hasTitleBelt && !raisedBelt;
}

export function updateRefereeRig(
  rig: WrestlerRig,
  target: RefereeTargetState,
  _timeSec: number,
  dt: number,
  currentMatSurfaceY: number = RING_MAT_Y
) {
  rig.root.visible = target.visible;
  if (!target.visible) return;

  const k = 10.5;
  const surfaceY = getArenaSurfaceY(target.position.x, target.position.z, currentMatSurfaceY);
  const targetY =
    Math.abs(target.position.x) <= 3.025 && Math.abs(target.position.z) <= 3.025
      ? surfaceY + Math.max(0, target.position.y - RING_MAT_Y)
      : Math.max(surfaceY, target.position.y);

  rig.root.position.x = THREE.MathUtils.damp(rig.root.position.x, target.position.x, k, dt);
  rig.root.position.y = THREE.MathUtils.damp(rig.root.position.y, targetY, k, dt);
  rig.root.position.z = THREE.MathUtils.damp(rig.root.position.z, target.position.z, k, dt);

  let dy = target.yaw - rig.root.rotation.y;
  while (dy > Math.PI) dy -= Math.PI * 2;
  while (dy < -Math.PI) dy += Math.PI * 2;
  rig.root.rotation.y += dy * (1 - Math.exp(-10.5 * dt));

  playPoseClip(rig, target.pose);
  rig.mixer.update(dt);
  updateGroundedShadow(rig, currentMatSurfaceY);
}

export function disposeWrestlerRig(rig: WrestlerRig) {
  rig.mixer.stopAllAction();
  rig.mixer.uncacheRoot(rig.skinnedMesh);
  rig.skeleton.dispose();
  for (const g of rig.disposables.geometries) g.dispose();
  for (const m of rig.disposables.materials) m.dispose();
  for (const t of rig.disposables.textures) t.dispose();
}
