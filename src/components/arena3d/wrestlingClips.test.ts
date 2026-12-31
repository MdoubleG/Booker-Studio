import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { WrestlerPoseId } from '../../game/arena3dDirector';
import { getWrestlingClips } from './wrestlingClips';

const EXPECTED_POSES: WrestlerPoseId[] = [
  'idle',
  'ready_stance',
  'walk_ramp',
  'taunt',
  'lockup',
  'strike_windup',
  'strike_hit',
  'stagger_hit',
  'irish_whip_run',
  'clothesline',
  'spear_lunge',
  'superkick',
  'suplex_lift',
  'suplex_slam',
  'powerbomb_lift',
  'powerbomb_slam',
  'lifted_victim',
  'springboard',
  'mat_sell',
  'kickout',
  'pin_cover',
  'submission_hold',
  'mic_talk',
  'table_flip',
  'cage_climb',
  'ladder_climb',
  'chair_swing',
  'cash_in_sprint',
  'victory_belt',
  'turn_betrayal',
  'ref_patrol',
  'ref_count',
  'ref_signal_win',
];

function createHeadlessSkeletonRoot() {
  const names = [
    'Hips',
    'Spine',
    'Chest',
    'Neck',
    'Head',
    'LShoulder',
    'LUpperArm',
    'LForearm',
    'LHand',
    'RShoulder',
    'RUpperArm',
    'RForearm',
    'RHand',
    'LHip',
    'LShin',
    'LFoot',
    'RHip',
    'RShin',
    'RFoot',
  ] as const;
  const root = new THREE.Group();
  const bones: Record<string, THREE.Bone> = {};
  for (const name of names) {
    const b = new THREE.Bone();
    b.name = name;
    bones[name] = b;
  }
  root.add(bones.Hips);
  bones.Hips.add(bones.Spine);
  bones.Spine.add(bones.Chest);
  bones.Chest.add(bones.Neck);
  bones.Neck.add(bones.Head);
  bones.Chest.add(bones.LShoulder);
  bones.LShoulder.add(bones.LUpperArm);
  bones.LUpperArm.add(bones.LForearm);
  bones.LForearm.add(bones.LHand);
  bones.Chest.add(bones.RShoulder);
  bones.RShoulder.add(bones.RUpperArm);
  bones.RUpperArm.add(bones.RForearm);
  bones.RForearm.add(bones.RHand);
  bones.Hips.add(bones.LHip);
  bones.LHip.add(bones.LShin);
  bones.LShin.add(bones.LFoot);
  bones.Hips.add(bones.RHip);
  bones.RHip.add(bones.RShin);
  bones.RShin.add(bones.RFoot);
  return { root, bones };
}

test('all 33 wrestling poses have valid canonical AnimationClips without NaN values', () => {
  const clips = getWrestlingClips();
  for (const pose of EXPECTED_POSES) {
    const clip = clips[pose];
    assert.ok(clip, `Missing clip for ${pose}`);
    assert.ok(clip.duration > 0, `Invalid duration for ${pose}`);
    assert.equal(clip.tracks.length, 20, `Expected 20 bone tracks for ${pose}`);
    for (const track of clip.tracks) {
      for (const v of track.values) {
        assert.ok(Number.isFinite(v), `Non-finite keyframe value in ${pose} track ${track.name}`);
      }
    }
  }
});

test('AnimationMixer drives skeleton bones and cross-fades cleanly between clips', () => {
  const clips = getWrestlingClips();
  const { root, bones } = createHeadlessSkeletonRoot();
  const mixer = new THREE.AnimationMixer(root);

  const walkAction = mixer.clipAction(clips.walk_ramp);
  walkAction.play();
  mixer.update(0.25);
  assert.ok(Math.abs(bones.LHip.quaternion.x) > 0.01 || Math.abs(bones.RHip.quaternion.x) > 0.01);

  const spearAction = mixer.clipAction(clips.spear_lunge);
  spearAction.reset();
  spearAction.play();
  walkAction.crossFadeTo(spearAction, 0.15, true);
  mixer.update(0.2);

  assert.ok(bones.Hips.position.y < 0.8, 'Spear lunge lowers Hips into tackle height');
  assert.ok(bones.Hips.quaternion.x > 0.35, 'Spear lunge pitches Hips forward (+X)');
  assert.ok(Number.isFinite(bones.RHand.quaternion.w));
});
