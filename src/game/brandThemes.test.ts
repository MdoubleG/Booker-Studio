import test from 'node:test';
import assert from 'node:assert/strict';
import { BRAND_THEMES, contrastRatio, getBrandTheme } from './brandThemes';
import { PromotionId } from './types';

const PROMOTIONS: PromotionId[] = ['wwe_raw', 'wwe_sd', 'aew'];

test('all three promotions have distinct brand themes and palettes', () => {
  const raw = getBrandTheme('wwe_raw');
  const sd = getBrandTheme('wwe_sd');
  const aew = getBrandTheme('aew');

  assert.notEqual(raw.colors.accent, sd.colors.accent);
  assert.notEqual(raw.colors.accent, aew.colors.accent);
  assert.notEqual(sd.colors.accent, aew.colors.accent);

  assert.notEqual(raw.colors.surface, sd.colors.surface);
  assert.notEqual(raw.colors.surface, aew.colors.surface);
  assert.equal(raw.emblemShape, 'slash');
  assert.equal(sd.emblemShape, 'chevron');
  assert.equal(aew.emblemShape, 'diamond');
});

test('all foreground ink and button labels meet WCAG AA 4.5:1 contrast', () => {
  for (const id of PROMOTIONS) {
    const theme = BRAND_THEMES[id];
    const {
      canvas,
      surface,
      raised,
      accent,
      accentHover,
      accentInk,
      accentText,
      ink,
      inkBody,
      inkMuted,
      inkDim,
    } = theme.colors;

    assert.ok(
      contrastRatio(accentInk, accent) >= 4.5,
      `${id} button ink on accent failed (${contrastRatio(accentInk, accent).toFixed(2)})`
    );
    assert.ok(
      contrastRatio(accentInk, accentHover) >= 4.5,
      `${id} button ink on hover accent failed (${contrastRatio(accentInk, accentHover).toFixed(2)})`
    );
    assert.ok(
      contrastRatio(accentText, surface) >= 4.5,
      `${id} accentText on surface failed (${contrastRatio(accentText, surface).toFixed(2)})`
    );
    assert.ok(
      contrastRatio(accentText, raised) >= 4.5,
      `${id} accentText on raised failed (${contrastRatio(accentText, raised).toFixed(2)})`
    );
    assert.ok(
      contrastRatio(ink, canvas) >= 10,
      `${id} primary ink on canvas failed`
    );
    assert.ok(
      contrastRatio(inkBody, surface) >= 8,
      `${id} body ink on surface failed`
    );
    assert.ok(
      contrastRatio(inkMuted, surface) >= 5.5,
      `${id} muted ink on surface failed (${contrastRatio(inkMuted, surface).toFixed(2)})`
    );
    assert.ok(
      contrastRatio(inkDim, surface) >= 4.5,
      `${id} dim ink on surface failed (${contrastRatio(inkDim, surface).toFixed(2)})`
    );
  }
});
