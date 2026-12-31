import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { WrestlerAnimationController } from './wrestlerAnimationController';

function makeDummyClip(name: string, duration = 1.0): THREE.AnimationClip {
  const track = new THREE.VectorKeyframeTrack('hips.position', [0, duration], [0, 1, 0, 0, 1.05, 0]);
  return new THREE.AnimationClip(name, duration, [track]);
}

function makeControllerWithClips(): WrestlerAnimationController {
  const root = new THREE.Object3D();
  const hips = new THREE.Object3D();
  hips.name = 'hips';
  root.add(hips);
  const mixer = new THREE.AnimationMixer(root);
  const ctrl = new WrestlerAnimationController(mixer);

  ctrl.registerClip({ id: 'idle', state: 'idle', label: 'Idle', clip: makeDummyClip('idle', 2.0), loop: true });
  ctrl.registerClip({ id: 'stance', state: 'stance', label: 'Stance', clip: makeDummyClip('stance', 2.0), loop: true });
  ctrl.registerClip({ id: 'move', state: 'move', label: 'Shadow Move', clip: makeDummyClip('move', 1.5), loop: true });
  ctrl.registerClip({
    id: 'kick',
    state: 'strike',
    label: 'Front Kick',
    clip: makeDummyClip('kick', 0.8),
    loop: false,
    returnToState: 'stance',
  });
  ctrl.registerClip({
    id: 'roundhouse',
    state: 'strike',
    label: 'Roundhouse Kick',
    clip: makeDummyClip('roundhouse', 1.0),
    loop: false,
    returnToState: 'stance',
  });
  ctrl.registerClip({
    id: 'knockdown',
    state: 'knockdown',
    label: 'Knockdown',
    clip: makeDummyClip('knockdown', 1.2),
    loop: false,
    returnToState: 'recovery',
  });
  ctrl.registerClip({
    id: 'recovery',
    state: 'recovery',
    label: 'Recovery',
    clip: makeDummyClip('recovery', 0.9),
    loop: false,
    returnToState: 'stance',
  });
  return ctrl;
}

test('WrestlerAnimationController supports state transitions and variant selection', () => {
  const ctrl = makeControllerWithClips();
  assert.equal(ctrl.playState('stance'), true);
  assert.equal(ctrl.getSnapshot().activeState, 'stance');
  assert.equal(ctrl.getSnapshot().activeClipId, 'stance');

  assert.equal(ctrl.playState('strike', 1), true);
  assert.equal(ctrl.getSnapshot().activeState, 'strike');
  assert.equal(ctrl.getSnapshot().activeClipId, 'roundhouse');
  ctrl.dispose();
});

test('WrestlerAnimationController prevents >2 conflicting animations during rapid transitions', () => {
  const ctrl = makeControllerWithClips();
  ctrl.playState('idle');
  ctrl.playState('stance');
  ctrl.playState('move');
  ctrl.playState('strike', 0);

  // Only outgoing (move) and incoming (kick) should be active simultaneously
  assert.ok(ctrl.getActiveActionCount() <= 2, `Expected <=2 active actions, got ${ctrl.getActiveActionCount()}`);
  ctrl.update(0.5);
  assert.equal(ctrl.getActiveActionCount(), 1, 'After crossfade settles, only 1 action should remain active');
  ctrl.dispose();
});

test('WrestlerAnimationController auto-returns one-shot knockdown -> recovery -> stance', () => {
  const ctrl = makeControllerWithClips();
  ctrl.playState('knockdown', 0, { crossfadeSec: 0 });
  assert.equal(ctrl.getSnapshot().activeState, 'knockdown');

  ctrl.update(1.25);
  assert.equal(ctrl.getSnapshot().activeState, 'recovery', 'Knockdown should transition into recovery');

  ctrl.update(0.95);
  assert.equal(ctrl.getSnapshot().activeState, 'stance', 'Recovery should transition back to stance');
  ctrl.dispose();
});

test('WrestlerAnimationController seekTo isolates active clip at requested time', () => {
  const ctrl = makeControllerWithClips();
  ctrl.playState('move', 0, { crossfadeSec: 0 });
  ctrl.seekTo(0.75);
  const snap = ctrl.getSnapshot();
  assert.ok(Math.abs(snap.clipTime - 0.75) < 0.05, `Expected clipTime ~0.75, got ${snap.clipTime}`);
  assert.equal(ctrl.getActiveActionCount(), 1);
  ctrl.dispose();
});
