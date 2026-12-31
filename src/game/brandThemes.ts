import { PromotionId } from './types';

export interface BrandTheme {
  id: PromotionId;
  shortBrand: string;
  showWordmark: string;
  networkTag: string;
  broadcastBug: string;
  arenaTagline: string;
  emblemShape: 'slash' | 'chevron' | 'diamond';
  colors: {
    canvas: string;
    sidebar: string;
    surface: string;
    raised: string;
    elevated: string;
    line: string;
    lineSubtle: string;
    track: string;
    accent: string;
    accentHover: string;
    accentInk: string;
    accentText: string;
    accentMuted: string;
    ink: string;
    inkBody: string;
    inkMuted: string;
    inkDim: string;
    sparkColor: string;
    heroGlow: string;
    stripeGradient: string;
  };
}

export const BRAND_THEMES: Record<PromotionId, BrandTheme> = {
  wwe_raw: {
    id: 'wwe_raw',
    shortBrand: 'WWE RAW',
    showWordmark: 'MONDAY NIGHT RAW',
    networkTag: 'MON 8/7C · RED BRAND FLAGSHIP',
    broadcastBug: 'RAW LIVE',
    arenaTagline: 'Crimson & Black · Heavyweight Spectacle & Blood Feuds',
    emblemShape: 'slash',
    colors: {
      canvas: '#080607',
      sidebar: '#0E070A',
      surface: '#140B0E',
      raised: '#1F1016',
      elevated: '#29151D',
      line: '#411C27',
      lineSubtle: '#2C131B',
      track: '#27131A',
      accent: '#D11932',
      accentHover: '#E0223C',
      accentInk: '#FFFFFF',
      accentText: '#FF6B7E',
      accentMuted: '#E5485E',
      ink: '#F6F2F3',
      inkBody: '#D8CDD0',
      inkMuted: '#B6A2A9',
      inkDim: '#9A828B',
      sparkColor: '#FF5C72',
      heroGlow: 'rgba(209, 25, 50, 0.26)',
      stripeGradient: 'linear-gradient(90deg, #D11932 0%, #FF4D64 48%, #7F1D2C 100%)',
    },
  },
  wwe_sd: {
    id: 'wwe_sd',
    shortBrand: 'SMACKDOWN',
    showWordmark: 'FRIDAY NIGHT SMACKDOWN',
    networkTag: 'FRI 8/7C · PRIME-TIME BLUE BRAND',
    broadcastBug: 'SMACKDOWN',
    arenaTagline: 'Electric Cobalt & Obsidian · Prime-Time Legacy Drama',
    emblemShape: 'chevron',
    colors: {
      canvas: '#060A13',
      sidebar: '#09101E',
      surface: '#0D1526',
      raised: '#14223D',
      elevated: '#1B2E52',
      line: '#223B68',
      lineSubtle: '#172847',
      track: '#18294A',
      accent: '#1E55D3',
      accentHover: '#2563EB',
      accentInk: '#FFFFFF',
      accentText: '#6BA8FF',
      accentMuted: '#4C8DF6',
      ink: '#F1F5FC',
      inkBody: '#CAD6EB',
      inkMuted: '#99ACC9',
      inkDim: '#7C93B8',
      sparkColor: '#5B9BFF',
      heroGlow: 'rgba(37, 99, 235, 0.26)',
      stripeGradient: 'linear-gradient(90deg, #1D4ED8 0%, #38BDF8 52%, #1E3A8A 100%)',
    },
  },
  aew: {
    id: 'aew',
    shortBrand: 'AEW',
    showWordmark: 'AEW DYNAMITE',
    networkTag: 'WED 8/7C · ALL ELITE WRESTLING',
    broadcastBug: 'AEW DYNAMITE',
    arenaTagline: 'Championship Gold & Carbon Black · Where the Best Wrestle',
    emblemShape: 'diamond',
    colors: {
      canvas: '#09090B',
      sidebar: '#0E0E12',
      surface: '#141418',
      raised: '#1D1D24',
      elevated: '#272730',
      line: '#3A3324',
      lineSubtle: '#28241B',
      track: '#25231D',
      accent: '#D4A43E',
      accentHover: '#E6B951',
      accentInk: '#09090B',
      accentText: '#E8BA54',
      accentMuted: '#C79B3B',
      ink: '#F5F4F0',
      inkBody: '#D5D1C8',
      inkMuted: '#ABA69B',
      inkDim: '#8F897D',
      sparkColor: '#E8BA54',
      heroGlow: 'rgba(212, 164, 62, 0.22)',
      stripeGradient: 'linear-gradient(90deg, #B38324 0%, #F2C96B 50%, #7C5C18 100%)',
    },
  },
};

export function getBrandTheme(promotionId: PromotionId): BrandTheme {
  return BRAND_THEMES[promotionId] ?? BRAND_THEMES.wwe_raw;
}

export function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '').trim();
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const num = parseInt(full, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

export function relativeLuminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastRatio(hexA: string, hexB: string): number {
  const l1 = relativeLuminance(hexA);
  const l2 = relativeLuminance(hexB);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

export function applyBrandToDocument(promotionId: PromotionId): void {
  if (typeof document === 'undefined') return;
  document.documentElement.dataset.brand = promotionId;
  document.body.dataset.brand = promotionId;
}
