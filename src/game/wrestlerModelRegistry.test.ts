import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_MIXAMO_CLIP_SET,
  getWrestlerModelSpec,
  listRegisteredWrestlerModels,
  registerWrestlerModel,
  resetWrestlerModelRegistryForTest,
  resolveWrestlerClips,
  unregisterWrestlerModel,
} from './wrestlerModelRegistry';

test('wrestlerModelRegistry registers, resolves, and falls back cleanly without hardcoding renderer', () => {
  const initialCount = listRegisteredWrestlerModels().length;
  assert.ok(initialCount >= 1);
  assert.equal(getWrestlerModelSpec('nonexistent_wrestler_id'), null);

  registerWrestlerModel({
    wrestlerId: 'test_star',
    displayName: 'Test Star',
    modelUrl: '/models/characters/test_star.glb',
    format: 'glb',
    targetHeightMeters: 1.88,
  });

  const spec = getWrestlerModelSpec('test_star');
  assert.ok(spec);
  assert.equal(spec.format, 'glb');
  assert.equal(spec.targetHeightMeters, 1.88);
  assert.equal(resolveWrestlerClips(spec).length, DEFAULT_MIXAMO_CLIP_SET.length);

  assert.equal(unregisterWrestlerModel('test_star'), true);
  assert.equal(getWrestlerModelSpec('test_star'), null);
});

test('wrestlerModelRegistry supports custom clip sets and test reset', () => {
  const saved = listRegisteredWrestlerModels();
  resetWrestlerModelRegistryForTest();
  assert.equal(listRegisteredWrestlerModels().length, 0);

  registerWrestlerModel({
    wrestlerId: 'custom_clip_star',
    displayName: 'Custom Clip Star',
    modelUrl: '/models/characters/custom.glb',
    format: 'glb',
    targetHeightMeters: 1.9,
    clips: [
      { id: 'c_idle', state: 'idle', label: 'Idle', sourceUrl: '/models/animations/FightingIdle_mixamo.fbx' },
    ],
  });
  const spec = getWrestlerModelSpec('custom_clip_star')!;
  assert.equal(resolveWrestlerClips(spec).length, 1);
  assert.equal(resolveWrestlerClips(spec)[0].id, 'c_idle');

  // Restore original entries so other tests are unaffected
  resetWrestlerModelRegistryForTest();
  for (const s of saved) registerWrestlerModel(s);
});

test('raw_cena is seeded in RAW, registered to the Mixamo rigged FBX, and all 7 animation files exist on disk', async () => {
  const { existsSync, statSync } = await import('node:fs');
  const { resolve } = await import('node:path');
  const { createInitialState } = await import('./engine');

  const rawState = createInitialState('wwe_raw');
  const cena = rawState.roster.find((w) => w.id === 'raw_cena');
  assert.ok(cena, 'John Cena (raw_cena) must exist on the default RAW roster');
  assert.equal(cena.name, 'John Cena');

  const cenaSpec = getWrestlerModelSpec('raw_cena');
  assert.ok(cenaSpec, 'raw_cena must be registered in wrestlerModelRegistry');
  assert.equal(cenaSpec.modelUrl, '/models/characters/john_cena.glb');
  assert.equal(cenaSpec.format, 'glb');
  assert.equal(cenaSpec.hipsBoneName, 'mixamorigHips');

  // Unregistered wrestlers (e.g. non-RAW procedural stars) must fall back to procedural rigs cleanly
  assert.equal(getWrestlerModelSpec('sd_ko'), null);
  assert.equal(getWrestlerModelSpec('aew_ospreay'), null);

  // Verify upgraded textured GLB, original FBX backup, and every referenced animation clip file exist
  const publicDir = resolve(process.cwd(), 'public');
  const modelPath = resolve(publicDir, cenaSpec.modelUrl.replace(/^\/+/, ''));
  assert.ok(existsSync(modelPath), `Missing model file: ${modelPath}`);
  assert.ok(statSync(modelPath).size > 500_000, 'Upgraded textured Cena GLB should be non-trivial binary');
  assert.ok(
    existsSync(resolve(publicDir, 'models/characters/john_cena_mixamo_rigged.fbx')),
    'Original john_cena_mixamo_rigged.fbx must remain preserved on disk'
  );

  const clips = resolveWrestlerClips(cenaSpec);
  const clipIds = new Set(clips.map((c) => c.id));
  for (const expectedId of [
    'idle',
    'stance',
    'move',
    'strike_boxing',
    'strike_front_kick',
    'strike_roundhouse',
    'react',
    'knockdown',
    'recovery',
    'victory',
    'gts_attacker',
    'gts_defender',
    'attitude_adjustment_attacker',
    'attitude_adjustment_defender',
    'german_suplex_attacker',
    'german_suplex_defender',
  ]) {
    assert.ok(clipIds.has(expectedId), `Missing expected clip id: ${expectedId}`);
  }

  const uniqueUrls = new Set(clips.map((c) => c.sourceUrl));
  assert.equal(
    uniqueUrls.size,
    9,
    'All 7 Mixamo FBX files plus the CC0 wrestling pack and Booker paired moves pack should be wired'
  );
  for (const url of uniqueUrls) {
    const abs = resolve(publicDir, url.replace(/^\/+/, ''));
    assert.ok(existsSync(abs), `Missing animation file: ${abs}`);
    assert.ok(statSync(abs).size > 100_000, `Animation file appears truncated: ${abs}`);
  }
});
