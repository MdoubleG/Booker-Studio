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
