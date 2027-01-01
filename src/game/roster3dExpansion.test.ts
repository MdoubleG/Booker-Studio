import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { createInitialState } from './engine';
import { deserializeGameState, serializeGameState } from './storage';
import {
  CC0_WRESTLING_PACK_URL,
  DEFAULT_MIXAMO_CLIP_SET,
  getWrestlerModelSpec,
  listRegisteredWrestlerModels,
} from './wrestlerModelRegistry';
import { adaptMixamoClip } from './mixamoClipAdapter';
import { WrestlerAnimationController } from './wrestlerAnimationController';
import { evaluatePairedSequence, PairedInteractionKind } from './pairedInteractions';
import { WRESTLER_ARCHETYPES } from './wrestlerArchetypes';
import { RING_MAT_Y } from './arena3dDirector';

// Minimal Node/Bun shims for Three.js GLTFLoader embedded image parsing
if (typeof (globalThis as any).self === 'undefined') {
  (globalThis as any).self = globalThis;
}
if (typeof (globalThis as any).createImageBitmap === 'undefined') {
  (globalThis as any).createImageBitmap = async () => ({
    width: 64,
    height: 64,
    close: () => {},
  });
}

const ALL_RIGGED_GLB_CHARACTERS = [
  // 5 Original Custom Wrestlers
  { id: 'orig_titan_korrigan', name: 'Titan Korrigan', heightM: 1.95, kind: 'original', maxTris: 36_000 },
  { id: 'orig_cole_mercer', name: 'Cole Mercer', heightM: 1.85, kind: 'original', maxTris: 36_000 },
  { id: 'orig_kairo_vex', name: 'Kairo Vex', heightM: 1.78, kind: 'original', maxTris: 36_000 },
  { id: 'orig_viktor_kowalski', name: 'Viktor Kowalski', heightM: 1.83, kind: 'original', maxTris: 36_000 },
  { id: 'orig_brokk_stonewall', name: 'Brokk Stonewall', heightM: 2.05, kind: 'original', maxTris: 36_000 },
  // 5 Previous Private Development WWE Prototypes
  { id: 'raw_seth', name: 'Seth Rollins', heightM: 1.86, kind: 'wwe', maxTris: 36_000 },
  { id: 'sd_cody', name: 'Cody Rhodes', heightM: 1.88, kind: 'wwe', maxTris: 36_000 },
  { id: 'sd_roman', name: 'Roman Reigns', heightM: 1.91, kind: 'wwe', maxTris: 36_000 },
  { id: 'raw_punk', name: 'CM Punk', heightM: 1.87, kind: 'wwe', maxTris: 36_000 },
  { id: 'sd_orton', name: 'Randy Orton', heightM: 1.96, kind: 'wwe', maxTris: 36_000 },
  // 10 New Private Development WWE Prototypes
  { id: 'raw_drew', name: 'Drew McIntyre', heightM: 1.96, kind: 'wwe', maxTris: 36_000 },
  { id: 'raw_gunther', name: 'Gunther', heightM: 1.93, kind: 'wwe', maxTris: 36_000 },
  { id: 'raw_sami', name: 'Sami Zayn', heightM: 1.85, kind: 'wwe', maxTris: 36_000 },
  { id: 'raw_rhea', name: 'Rhea Ripley', heightM: 1.73, kind: 'wwe', maxTris: 36_000 },
  { id: 'raw_liv', name: 'Liv Morgan', heightM: 1.63, kind: 'wwe', maxTris: 36_000 },
  { id: 'raw_sheamus', name: 'Sheamus', heightM: 1.93, kind: 'wwe', maxTris: 36_000 },
  { id: 'raw_bron', name: 'Bron Breakker', heightM: 1.84, kind: 'wwe', maxTris: 36_000 },
  { id: 'raw_finn', name: 'Finn Balor', heightM: 1.80, kind: 'wwe', maxTris: 36_000 },
  { id: 'raw_iyo', name: 'Iyo Sky', heightM: 1.58, kind: 'wwe', maxTris: 36_000 },
  { id: 'raw_jey', name: 'Jey Uso', heightM: 1.88, kind: 'wwe', maxTris: 36_000 },
  // Remaining 13 RAW Superstars (Completing 26/26 RAW 3D Roster)
  { id: 'raw_jd', name: 'JD McDonagh', heightM: 1.78, kind: 'wwe', maxTris: 36_000 },
  { id: 'raw_dom', name: 'Dominik Mysterio', heightM: 1.85, kind: 'wwe', maxTris: 36_000 },
  { id: 'raw_priest', name: 'Damian Priest', heightM: 1.96, kind: 'wwe', maxTris: 36_000 },
  { id: 'raw_bronson', name: 'Bronson Reed', heightM: 1.83, kind: 'wwe', maxTris: 36_000 },
  { id: 'raw_kaiser', name: 'Ludwig Kaiser', heightM: 1.91, kind: 'wwe', maxTris: 36_000 },
  { id: 'raw_gable', name: 'Chad Gable', heightM: 1.73, kind: 'wwe', maxTris: 36_000 },
  { id: 'raw_penta', name: 'Penta', heightM: 1.80, kind: 'wwe', maxTris: 36_000 },
  { id: 'raw_ilja', name: 'Ilja Dragunov', heightM: 1.78, kind: 'wwe', maxTris: 36_000 },
  { id: 'raw_becky', name: 'Becky Lynch', heightM: 1.68, kind: 'wwe', maxTris: 36_000 },
  { id: 'raw_lyra', name: 'Lyra Valkyria', heightM: 1.60, kind: 'wwe', maxTris: 36_000 },
  { id: 'raw_raquel', name: 'Raquel Rodriguez', heightM: 1.83, kind: 'wwe', maxTris: 36_000 },
  { id: 'raw_shayna', name: 'Shayna Baszler', heightM: 1.70, kind: 'wwe', maxTris: 36_000 },
  { id: 'raw_zoey', name: 'Zoey Stark', heightM: 1.70, kind: 'wwe', maxTris: 36_000 },
  // Upgraded PBR-Textured John Cena (65-bone preserved Mixamo rig)
  { id: 'raw_cena', name: 'John Cena', heightM: 1.94, kind: 'wwe', maxTris: 45_000 },
] as const;

const REQUIRED_MIXAMO_BONES = [
  'mixamorigHips',
  'mixamorigSpine',
  'mixamorigSpine1',
  'mixamorigSpine2',
  'mixamorigNeck',
  'mixamorigHead',
  'mixamorigLeftArm',
  'mixamorigLeftForeArm',
  'mixamorigLeftHand',
  'mixamorigRightArm',
  'mixamorigRightForeArm',
  'mixamorigRightHand',
  'mixamorigLeftUpLeg',
  'mixamorigLeftLeg',
  'mixamorigLeftFoot',
  'mixamorigRightUpLeg',
  'mixamorigRightLeg',
  'mixamorigRightFoot',
];

async function parseGlbFromDisk(absPath: string): Promise<any> {
  const loader = new GLTFLoader();
  const buf = readFileSync(absPath);
  const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
  return await new Promise((res, rej) => loader.parse(ab, '', res, rej));
}

test('all 34 rigged 3D wrestlers are registered (including 100% of RAW 26/26), linked to playable Booker roster/free-agent IDs, and preserve save compatibility', () => {
  const raw = createInitialState('wwe_raw');
  const sd = createInitialState('wwe_sd');
  const aew = createInitialState('aew');

  const registered = listRegisteredWrestlerModels();
  assert.ok(registered.length >= 35, `Expected >= 35 registered models (34 wrestlers + demo alias), got ${registered.length}`);

  // Verify 100% (26/26) of the RAW roster is 3D rigged
  const rawUnrigged = raw.roster.filter((w) => !getWrestlerModelSpec(w.id));
  assert.equal(rawUnrigged.length, 0, `Expected 100% RAW 3D coverage, missing: ${rawUnrigged.map((w) => w.id).join(', ')}`);
  assert.equal(raw.roster.length, 26, `Expected 26 RAW superstars, got ${raw.roster.length}`);

  for (const ch of ALL_RIGGED_GLB_CHARACTERS) {
    const spec = getWrestlerModelSpec(ch.id);
    assert.ok(spec, `Missing WrestlerModelRegistry entry for ${ch.id}`);
    assert.equal(spec.format, 'glb');
    assert.equal(spec.hipsBoneName, 'mixamorigHips');
    assert.ok(Math.abs(spec.targetHeightMeters - ch.heightM) < 0.01, `Height mismatch for ${ch.id}`);

    if (ch.kind === 'original') {
      assert.ok(raw.freeAgents.some((w) => w.id === ch.id), `${ch.id} should be available in RAW free agents`);
      assert.ok(sd.freeAgents.some((w) => w.id === ch.id), `${ch.id} should be available in SD free agents`);
      assert.ok(aew.freeAgents.some((w) => w.id === ch.id), `${ch.id} should be available in AEW free agents`);
    } else if (ch.id.startsWith('raw_')) {
      assert.ok(raw.roster.some((w) => w.id === ch.id), `${ch.id} must exist on RAW roster`);
    } else if (ch.id.startsWith('sd_')) {
      assert.ok(sd.roster.some((w) => w.id === ch.id), `${ch.id} must exist on SmackDown roster`);
    }
  }

  // Verify older saves missing the 5 original free agents hydrate cleanly without breaking SAVE_VERSION or duplicating
  const legacySaveObj = {
    ...raw,
    freeAgents: raw.freeAgents.filter((w) => !w.id.startsWith('orig_')),
  };
  const restored = deserializeGameState(serializeGameState(legacySaveObj));
  if (!restored) {
    assert.fail('Older save without orig_* free agents must still deserialize');
  }
  for (const ch of ALL_RIGGED_GLB_CHARACTERS.filter((c) => c.kind === 'original')) {
    const count: number = restored.freeAgents.filter((w) => w.id === ch.id).length;
    assert.equal(count, 1, `Hydrated save must include ${ch.id} exactly once`);
  }

  // Procedural fallback still intact for unregistered SmackDown / AEW wrestlers
  assert.equal(getWrestlerModelSpec('sd_ko'), null);
  assert.equal(getWrestlerModelSpec('aew_ospreay'), null);
});

test('all 34 GLB character files pass Three.js skeleton, skin weights, texture, height, triangle budget, and CC0 animation playback gates', async () => {
  const publicDir = resolve(process.cwd(), 'public');
  const cc0Path = resolve(publicDir, CC0_WRESTLING_PACK_URL.replace(/^\/+/, ''));
  assert.ok(existsSync(cc0Path), 'Missing CC0 wrestling animation pack GLB');
  const cc0Gltf = await parseGlbFromDisk(cc0Path);
  const cc0Clips: THREE.AnimationClip[] = cc0Gltf.animations ?? [];
  assert.equal(cc0Clips.length, 28, `Expected 28 retargeted CC0 animations in pack, got ${cc0Clips.length}`);

  // Verify every CC0 clipName referenced in DEFAULT_MIXAMO_CLIP_SET exists inside the CC0 pack
  const cc0Names = new Set(cc0Clips.map((c) => c.name));
  for (const spec of DEFAULT_MIXAMO_CLIP_SET) {
    if (spec.clipName && spec.sourceUrl === CC0_WRESTLING_PACK_URL) {
      assert.ok(cc0Names.has(spec.clipName), `Clip "${spec.clipName}" referenced by "${spec.id}" missing from CC0 pack`);
    }
  }

  const probeClips = [
    cc0Clips.find((c) => c.name === 'cc0_walk')!,
    cc0Clips.find((c) => c.name === 'cc0_sprint')!,
    cc0Clips.find((c) => c.name === 'cc0_punch_cross')!,
    cc0Clips.find((c) => c.name === 'cc0_collar_lockup')!,
    cc0Clips.find((c) => c.name === 'cc0_knockdown_fall')!,
    cc0Clips.find((c) => c.name === 'cc0_getup_recovery')!,
    cc0Clips.find((c) => c.name === 'cc0_victory_chant')!,
  ];

  for (const ch of ALL_RIGGED_GLB_CHARACTERS) {
    const spec = getWrestlerModelSpec(ch.id)!;
    const absPath = resolve(publicDir, spec.modelUrl.replace(/^\/+/, ''));
    assert.ok(existsSync(absPath), `Missing character GLB: ${absPath}`);
    const fileSize = statSync(absPath).size;
    assert.ok(fileSize > 500_000 && fileSize < 6_000_000, `${ch.id} GLB size out of mobile-safe range: ${fileSize}B`);

    const gltf = await parseGlbFromDisk(absPath);
    const root: THREE.Group = gltf.scene;
    root.updateMatrixWorld(true);

    let skinnedMeshCount = 0;
    let totalTris = 0;
    let texturedMaterials = 0;
    const bones = new Set<string>();

    root.traverse((obj) => {
      const sm = obj as THREE.SkinnedMesh;
      if (sm.isSkinnedMesh) {
        skinnedMeshCount++;
        assert.ok(sm.skeleton && sm.skeleton.bones.length >= 50, `${ch.id} mesh ${sm.name} missing full Mixamo skeleton`);
        for (const b of sm.skeleton.bones) bones.add(b.name);

        const geo = sm.geometry;
        const skinWeight = geo.getAttribute('skinWeight');
        const skinIndex = geo.getAttribute('skinIndex');
        assert.ok(skinWeight && skinIndex, `${ch.id} mesh ${sm.name} missing skin weights`);
        // Verify weights are finite and non-zero
        let weightSumSample = 0;
        for (let i = 0; i < Math.min(20, skinWeight.count); i++) {
          weightSumSample +=
            skinWeight.getX(i) + skinWeight.getY(i) + skinWeight.getZ(i) + skinWeight.getW(i);
        }
        assert.ok(weightSumSample > 0.5, `${ch.id} mesh ${sm.name} has zero skin weights`);

        totalTris += geo.index ? geo.index.count / 3 : (geo.getAttribute('position')?.count ?? 0) / 3;

        const mats = Array.isArray(sm.material) ? sm.material : [sm.material];
        for (const m of mats) {
          if (m && 'map' in m && (m as THREE.MeshStandardMaterial).map) {
            texturedMaterials++;
          }
        }
      }
    });

    assert.ok(skinnedMeshCount >= 5, `${ch.id} expected >= 5 SkinnedMeshes, got ${skinnedMeshCount}`);
    assert.ok(bones.size >= 52, `${ch.id} expected >= 52 Mixamo bones, got ${bones.size}`);
    for (const reqBone of REQUIRED_MIXAMO_BONES) {
      assert.ok(bones.has(reqBone), `${ch.id} missing required Mixamo bone ${reqBone}`);
    }
    assert.ok(texturedMaterials >= 3, `${ch.id} expected embedded PBR textures, got ${texturedMaterials}`);
    assert.ok(totalTris >= 5_000 && totalTris <= ch.maxTris, `${ch.id} triangle count ${Math.round(totalTris)} out of 5k..${ch.maxTris} budget`);

    // Height & floor grounding gate
    const box = new THREE.Box3().setFromObject(root);
    const height = box.max.y - box.min.y;
    assert.ok(Math.abs(height - ch.heightM) < 0.08, `${ch.id} height ${height.toFixed(3)}m drifted from target ${ch.heightM}m`);
    assert.ok(Math.abs(box.min.y) < 0.04, `${ch.id} feet not grounded (minY=${box.min.y.toFixed(3)})`);

    // Bind and step real WrestlerAnimationController across key CC0 clips and verify bone motion!
    const mixer = new THREE.AnimationMixer(root);
    const ctrl = new WrestlerAnimationController(mixer);
    for (const clip of probeClips) {
      const adapted = adaptMixamoClip(clip, {
        characterHeight: height,
        animationRigHeight: 1.91,
        hipsBoneName: 'mixamorigHips',
        rootMotionMode: 'in_place',
      });
      ctrl.registerClip({
        id: clip.name,
        state: clip.name.includes('knockdown')
          ? 'knockdown'
          : clip.name.includes('recovery')
            ? 'recovery'
            : clip.name.includes('victory')
              ? 'victory'
              : clip.name.includes('punch')
                ? 'strike'
                : clip.name.includes('lockup')
                  ? 'grapple'
                  : 'move',
        label: clip.name,
        clip: adapted.clip,
        loop: true,
      });
    }

    const rArm = root.getObjectByName('mixamorigRightArm')!;
    const qBefore = rArm.quaternion.clone();
    ctrl.playClip('cc0_punch_cross', { crossfadeSec: 0, forceRestart: true });
    ctrl.update(0.35);
    const qAfterStrike = rArm.quaternion.clone();
    assert.ok(qBefore.angleTo(qAfterStrike) > 0.15, `${ch.id} RightArm did not animate during strike clip`);

    // Verify knockdown -> recovery -> victory transition works cleanly
    ctrl.playClip('cc0_knockdown_fall', { crossfadeSec: 0.1, forceRestart: true });
    ctrl.update(0.5);
    ctrl.playClip('cc0_getup_recovery', { crossfadeSec: 0.1, forceRestart: true });
    ctrl.update(0.5);
    ctrl.playClip('cc0_victory_chant', { crossfadeSec: 0.1, forceRestart: true });
    ctrl.update(0.4);
    assert.equal(ctrl.getSnapshot().activeClipId, 'cc0_victory_chant');
    ctrl.dispose();
  }
});

test('all 7 paired wrestling sequences and archetype movement tempos behave distinctly and stay ring-safe', () => {
  const allKinds: PairedInteractionKind[] = [
    'collar_tie_reversal',
    'ddt_pin_drama',
    'strike_block_counter',
    'submission_rope_escape',
    'bodyslam_grounded_assault',
    'irish_whip_shoulder_tackle',
    'finisher_nearfall_drama',
  ];

  for (const kind of allKinds) {
    let sawImpact = false;
    for (let i = 0; i <= 24; i++) {
      const res = evaluatePairedSequence({
        kind,
        loop01: i / 24,
        beatId: 5,
        attackerStyle: 'Powerhouse',
        defenderStyle: 'High Flyer',
      });
      assert.ok(Math.abs(res.attackerPos.x) <= 2.5, `${kind} attacker X out of bounds`);
      assert.ok(Math.abs(res.defenderPos.x) <= 2.5, `${kind} defender X out of bounds`);
      assert.ok(res.attackerPos.y >= RING_MAT_Y - 0.01);
      assert.ok(res.defenderPos.y >= RING_MAT_Y - 0.01);
      if (res.phase === 'impact') sawImpact = true;
    }
    if (kind !== 'submission_rope_escape') {
      assert.ok(sawImpact, `Expected ${kind} to include a synchronized impact phase`);
    }
  }

  // Heavyweights & Giants must move slower than High-Flyers & Cruiserweights
  assert.ok(WRESTLER_ARCHETYPES.giant.movementTempoScale < WRESTLER_ARCHETYPES.heavyweight_powerhouse.movementTempoScale);
  assert.ok(WRESTLER_ARCHETYPES.heavyweight_powerhouse.movementTempoScale < WRESTLER_ARCHETYPES.technical_wrestler.movementTempoScale);
  assert.ok(WRESTLER_ARCHETYPES.technical_wrestler.movementTempoScale < WRESTLER_ARCHETYPES.high_flyer.movementTempoScale);
});
