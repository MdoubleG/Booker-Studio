import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeCardPacing,
  analyzeSegmentChemistryAndFatigue,
  estimateWrestlerFatigue,
  evaluateStyleMatchup,
} from './chemistry';
import { createInitialState } from './engine';
import { BookedSegment, Wrestler } from './types';

function makeWrestler(overrides: Partial<Wrestler>): Wrestler {
  const base = createInitialState('wwe_raw').roster[0];
  return {
    ...base,
    id: overrides.id ?? 'w_test',
    name: overrides.name ?? 'Test Star',
    style: overrides.style ?? 'Technician',
    alignment: overrides.alignment ?? 'face',
    condition: overrides.condition ?? 92,
    injury: overrides.injury ?? null,
    lastAppearanceWeek: overrides.lastAppearanceWeek ?? 1,
    attributes: { ...base.attributes, ...(overrides.attributes ?? {}) },
  };
}

test('evaluateStyleMatchup rewards complementary styles and penalizes slow double-powerhouse logjam', () => {
  const flyer = makeWrestler({ id: 'a', style: 'High Flyer' });
  const powerhouse = makeWrestler({ id: 'b', style: 'Powerhouse' });
  const powerhouse2 = makeWrestler({ id: 'c', style: 'Powerhouse' });

  const davidGoliath = evaluateStyleMatchup([flyer, powerhouse]);
  const hossLogjam = evaluateStyleMatchup([powerhouse, powerhouse2]);

  assert.ok(davidGoliath && davidGoliath.bonus > 3.0);
  assert.equal(davidGoliath.label, 'David vs. Goliath');
  assert.ok(hossLogjam && hossLogjam.bonus < 0);
});

test('estimateWrestlerFatigue flags stamina overextension, double-duty, and ring rust', () => {
  const fatigued = makeWrestler({
    id: 'w1',
    name: 'Tired Veteran',
    condition: 68,
    lastAppearanceWeek: 1,
    attributes: {
      psychology: 85,
      technical: 82,
      brawling: 74,
      highFlying: 60,
      micSkills: 80,
      charisma: 82,
      stamina: 50,
      safety: 80,
    },
  });

  const longMatch: BookedSegment = {
    id: 'seg_long',
    type: 'match',
    title: 'Long War',
    participantIds: ['w1', 'w2'],
    matchType: 'tlc',
    championshipId: null,
    storylineId: null,
    winnerIds: ['w1'],
    finish: 'clean_pin',
    roadAgentFocus: 'workrate',
    plannedMinutes: 28,
    isMainEvent: true,
  };

  const report = estimateWrestlerFatigue(fatigued, longMatch, 6, [], 2);
  assert.equal(report.status, 'critical');
  assert.ok(report.projectedDrain >= 18);
  assert.ok(report.warnings.some((w) => w.includes('stamina window')));
  assert.ok(report.warnings.some((w) => w.includes('double-duty')));
  assert.ok(report.warnings.some((w) => w.includes('Ring rust')));
});

test('analyzeSegmentChemistryAndFatigue produces high grade for electric face vs heel contrast', () => {
  const face = makeWrestler({ id: 'f1', style: 'High Flyer', alignment: 'face', condition: 95 });
  const heel = makeWrestler({ id: 'h1', style: 'Technician', alignment: 'heel', condition: 94 });
  const seg: BookedSegment = {
    id: 'seg_chem',
    type: 'match',
    title: 'Dream Singles',
    participantIds: ['f1', 'h1'],
    matchType: 'singles',
    championshipId: null,
    storylineId: null,
    winnerIds: ['f1'],
    finish: 'clean_pin',
    roadAgentFocus: 'balanced',
    plannedMinutes: 14,
    isMainEvent: true,
  };

  const rep = analyzeSegmentChemistryAndFatigue(seg, [face, heel], null, [], [seg], {
    currentWeek: 2,
  });

  assert.equal(rep.alignmentDynamic, 'contrast');
  assert.ok(rep.score >= 70);
  assert.ok(rep.grade === 'Electric' || rep.grade === 'Strong');
  assert.equal(rep.fatigueWarningCount, 0);
});

test('analyzeCardPacing detects consecutive burnout risk and weak main event', () => {
  const state = createInitialState('wwe_raw');
  const card: BookedSegment[] = [
    { ...state.currentCard[0], id: 'c1', type: 'match', plannedMinutes: 15 },
    { ...state.currentCard[0], id: 'c2', type: 'match', plannedMinutes: 16 },
    { ...state.currentCard[0], id: 'c3', type: 'match', plannedMinutes: 18 },
    { ...state.currentCard[0], id: 'c4', type: 'match', plannedMinutes: 10 },
  ];
  const previews = [
    { stars: 4.1, crowdHeat: 84 },
    { stars: 4.3, crowdHeat: 88 },
    { stars: 4.5, crowdHeat: 92 },
    { stars: 2.8, crowdHeat: 58 },
  ];

  const pacing = analyzeCardPacing(card, previews, state.roster);
  assert.equal(pacing.crowdBurnoutRisk, true);
  assert.equal(pacing.weakMainEvent, true);
  assert.equal(pacing.peakIndex, 2);
  assert.ok(pacing.pacingScore < 65);
});
