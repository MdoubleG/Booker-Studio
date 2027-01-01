import * as THREE from 'three';
import { getWrestlerPortrait } from '../../game/catalog';
import { BrandArenaPalette, ChoreographyFrame } from '../../game/arena3dDirector';
import { ArenaSponsorDeal, Wrestler } from '../../game/types';

interface SafePortraitEntry {
  url: string;
  status: 'loading' | 'ready' | 'error';
  img: HTMLImageElement;
}

const safePortraitCache = new Map<string, SafePortraitEntry>();

/**
 * Loads portrait strictly with crossOrigin='anonymous' so CanvasTexture never taints WebGL.
 * If external host blocks CORS headers, status becomes 'error' and Titantron draws stylized crest instead.
 */
function getCorsSafePortrait(wrestler: Wrestler): HTMLImageElement | null {
  const url = getWrestlerPortrait(wrestler);
  if (!url) return null;
  const cached = safePortraitCache.get(wrestler.id);
  if (cached && cached.url === url) {
    return cached.status === 'ready' ? cached.img : null;
  }

  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.referrerPolicy = 'no-referrer';
  const entry: SafePortraitEntry = { url, status: 'loading', img };
  safePortraitCache.set(wrestler.id, entry);

  img.onload = () => {
    entry.status = 'ready';
  };
  img.onerror = () => {
    entry.status = 'error';
  };
  img.src = url;
  return null;
}

export function createLightBeamTexture(): THREE.CanvasTexture {
  const w = 128;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const vert = ctx.createLinearGradient(0, 0, 0, h);
  vert.addColorStop(0, 'rgba(255,255,255,0.65)');
  vert.addColorStop(0.25, 'rgba(255,255,255,0.34)');
  vert.addColorStop(0.7, 'rgba(255,255,255,0.1)');
  vert.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = vert;
  ctx.fillRect(0, 0, w, h);

  // Feathered horizontal vignette so cone edges stay silky
  ctx.globalCompositeOperation = 'destination-in';
  const horiz = ctx.createLinearGradient(0, 0, w, 0);
  horiz.addColorStop(0, 'rgba(255,255,255,0)');
  horiz.addColorStop(0.3, 'rgba(255,255,255,0.85)');
  horiz.addColorStop(0.5, 'rgba(255,255,255,1)');
  horiz.addColorStop(0.7, 'rgba(255,255,255,0.85)');
  horiz.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = horiz;
  ctx.fillRect(0, 0, w, h);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createRingMatTexture(
  palette: BrandArenaPalette,
  maxAnisotropy: number,
  sponsorDeal?: ArenaSponsorDeal
): THREE.CanvasTexture {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = palette.matHex;
  ctx.fillRect(0, 0, size, size);

  // Subtle woven canvas texture streaks for natural matte contrast
  ctx.fillStyle =
    palette.promotionId === 'aew' ? 'rgba(255,255,255,0.036)' : 'rgba(15,23,42,0.055)';
  for (let i = 0; i < size; i += 8) {
    ctx.fillRect(0, i, size, 2);
    ctx.fillRect(i, 0, 2, size);
  }

  // Soft perimeter mat shading near turnbuckles (prevents spotlight blowout)
  const rad = ctx.createRadialGradient(size / 2, size / 2, size * 0.14, size / 2, size / 2, size * 0.72);
  rad.addColorStop(0, 'rgba(255,255,255,0.02)');
  rad.addColorStop(0.65, 'rgba(15,23,42,0.08)');
  rad.addColorStop(1, 'rgba(0,0,0,0.36)');
  ctx.fillStyle = rad;
  ctx.fillRect(0, 0, size, size);

  // Apron edge seam & brand stripe
  ctx.strokeStyle = palette.primaryHex;
  ctx.lineWidth = 18;
  ctx.strokeRect(48, 48, size - 96, size - 96);

  ctx.strokeStyle = palette.promotionId === 'aew' ? 'rgba(212,164,62,0.38)' : 'rgba(15,23,42,0.22)';
  ctx.lineWidth = 4;
  ctx.strokeRect(72, 72, size - 144, size - 144);

  // Corner turnbuckle pad shadows
  for (const [cx, cy] of [
    [90, 90],
    [size - 90, 90],
    [90, size - 90],
    [size - 90, size - 90],
  ]) {
    ctx.beginPath();
    ctx.arc(cx, cy, 42, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fill();
  }

  // Center ring branding medallion
  ctx.save();
  ctx.translate(size / 2, size / 2);
  ctx.beginPath();
  ctx.arc(0, 0, 178, 0, Math.PI * 2);
  ctx.fillStyle = palette.promotionId === 'aew' ? 'rgba(12,15,22,0.9)' : 'rgba(15,20,30,0.16)';
  ctx.fill();
  ctx.lineWidth = 9;
  ctx.strokeStyle = palette.primaryHex;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(0, 0, 158, 0, Math.PI * 2);
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#D4A43E';
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = palette.promotionId === 'aew' ? '#D4A43E' : palette.primaryHex;
  ctx.font = '800 72px "Barlow Condensed", sans-serif';
  const badgeWord =
    palette.promotionId === 'wwe_raw'
      ? 'RAW'
      : palette.promotionId === 'wwe_sd'
        ? 'SMACKDOWN'
        : 'AEW';
  ctx.fillText(badgeWord, 0, sponsorDeal ? -24 : 0);

  if (sponsorDeal) {
    ctx.fillStyle = palette.promotionId === 'aew' ? '#E6EBF3' : '#1E293B';
    ctx.font = '700 28px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(sponsorDeal.brandName.toUpperCase(), 0, 38);
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createWoodTableTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const w = 512;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#5B3A24';
  ctx.fillRect(0, 0, w, h);

  // Subtle wood grain & plank seams so tables read as physical props rather than flat brown blocks
  for (let y = 0; y < h; y += 4) {
    const tone = ((y * 13) % 18) - 9;
    ctx.fillStyle = `rgb(${88 + tone}, ${56 + Math.round(tone * 0.7)}, ${34 + Math.round(tone * 0.5)})`;
    ctx.fillRect(0, y, w, 3);
  }
  ctx.strokeStyle = 'rgba(20, 12, 8, 0.45)';
  ctx.lineWidth = 3;
  for (let p = 64; p < h; p += 64) {
    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(w, p);
    ctx.stroke();
  }
  // Steel edge trim border
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, w - 10, h - 10);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createMatBumpTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y += 4) {
    for (let x = 0; x < size; x += 4) {
      const n = ((x * 31 + y * 17) % 36) - 18;
      const v = Math.max(0, Math.min(255, 128 + n));
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(x, y, 3, 3);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 8);
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createApronTexture(
  palette: BrandArenaPalette,
  maxAnisotropy: number,
  isTitleMatch: boolean
): THREE.CanvasTexture {
  const w = 1024;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, w, 0);
  grad.addColorStop(0, palette.apronHex);
  grad.addColorStop(0.5, '#111622');
  grad.addColorStop(1, palette.apronHex);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // LED border strips
  ctx.fillStyle = isTitleMatch ? '#D4A43E' : palette.primaryHex;
  ctx.fillRect(0, 0, w, 16);
  ctx.fillRect(0, h - 16, w, 16);

  // Diagonal broadcast pattern
  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  for (let x = -200; x < w + 200; x += 72) {
    ctx.beginPath();
    ctx.moveTo(x, 16);
    ctx.lineTo(x + 28, 16);
    ctx.lineTo(x - 42, h - 16);
    ctx.lineTo(x - 70, h - 16);
    ctx.closePath();
    ctx.fill();
  }

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#F2F5FA';
  ctx.font = '800 96px "Barlow Condensed", sans-serif';
  ctx.fillText(isTitleMatch ? 'CHAMPIONSHIP BOUT' : palette.label, w / 2, h / 2 + 4);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createCageWireTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  ctx.strokeStyle = '#B8C4D6';
  ctx.lineWidth = 6;
  const step = 32;
  for (let i = -size; i < size * 2; i += step) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + size, size);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(i, size);
    ctx.lineTo(i + size, 0);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 4);
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 6, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(0,0,0,0.65)');
  grad.addColorStop(0.55, 'rgba(0,0,0,0.26)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export class TitantronRenderer {
  readonly canvas: HTMLCanvasElement;
  readonly ctx: CanvasRenderingContext2D;
  readonly texture: THREE.CanvasTexture;
  private lastSignature = '';

  constructor(maxAnisotropy: number) {
    this.canvas = document.createElement('canvas');
    this.canvas.width = 1024;
    this.canvas.height = 512;
    this.ctx = this.canvas.getContext('2d')!;
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.anisotropy = maxAnisotropy;
  }

  update(
    palette: BrandArenaPalette,
    participants: Wrestler[],
    choreography: ChoreographyFrame,
    liveHeat: number,
    phaseTick: number,
    titleName?: string
  ) {
    const pLeft = participants[choreography.lowerThirdActorIndex] ?? participants[0];
    const pRight =
      participants.length > 1
        ? participants[(choreography.lowerThirdActorIndex + 1) % participants.length]
        : undefined;

    const imgLeft = pLeft ? getCorsSafePortrait(pLeft) : null;
    const imgRight = pRight ? getCorsSafePortrait(pRight) : null;

    const sig = `${palette.promotionId}|${pLeft?.id ?? ''}|${pRight?.id ?? ''}|${choreography.spotLabel}|${liveHeat}|${phaseTick}|${imgLeft ? 1 : 0}|${imgRight ? 1 : 0}|${titleName ?? ''}`;
    if (sig === this.lastSignature) return;
    this.lastSignature = sig;

    const { ctx, canvas } = this;
    const W = canvas.width;
    const H = canvas.height;

    const bgGrad = ctx.createLinearGradient(0, 0, W, H);
    bgGrad.addColorStop(0, '#07090E');
    bgGrad.addColorStop(0.5, palette.apronHex);
    bgGrad.addColorStop(1, '#07090E');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    // Animated stage equalizer columns reacting to liveHeat
    const bars = 24;
    const barW = W / bars;
    for (let i = 0; i < bars; i++) {
      const wave = 0.3 + 0.7 * Math.abs(Math.sin(phaseTick * 0.45 + i * 0.55));
      const bh = (H * 0.42 * (liveHeat / 100)) * wave;
      ctx.fillStyle = i % 2 === 0 ? `${palette.primaryHex}33` : 'rgba(212,164,62,0.18)';
      ctx.fillRect(i * barW + 4, H - bh, barW - 8, bh);
    }

    // Center Titantron header & spot headline
    ctx.textAlign = 'center';
    ctx.fillStyle = '#D4A43E';
    ctx.font = '700 28px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(titleName ? titleName.toUpperCase() : palette.label, W / 2, 74);

    ctx.fillStyle = '#F2F5FA';
    ctx.font = '800 54px "Barlow Condensed", sans-serif';
    ctx.fillText(choreography.spotLabel.slice(0, 32), W / 2, 134);

    // Left superstar panel
    if (pLeft) {
      this.drawTronCard(pLeft, imgLeft, 64, 175, 250, 270, palette.primaryHex);
    }
    // Right superstar panel
    if (pRight) {
      this.drawTronCard(pRight, imgRight, W - 314, 175, 250, 270, '#3B82F6');
    }

    // Center heat bar gauge
    ctx.fillStyle = 'rgba(12, 16, 24, 0.88)';
    ctx.fillRect(W / 2 - 150, 250, 300, 118);
    ctx.strokeStyle = palette.primaryHex;
    ctx.lineWidth = 3;
    ctx.strokeRect(W / 2 - 150, 250, 300, 118);

    ctx.fillStyle = '#8C99AD';
    ctx.font = '700 22px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('CROWD HEAT', W / 2, 286);

    ctx.fillStyle = '#D4A43E';
    ctx.font = '800 58px "IBM Plex Mono", monospace';
    ctx.fillText(`${Math.round(liveHeat)}`, W / 2, 338);

    this.texture.needsUpdate = true;
  }

  private drawTronCard(
    wrestler: Wrestler,
    img: HTMLImageElement | null,
    x: number,
    y: number,
    w: number,
    h: number,
    accent: string
  ) {
    const { ctx } = this;
    ctx.fillStyle = 'rgba(11, 14, 20, 0.85)';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 4;
    ctx.strokeRect(x, y, w, h);

    if (img) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(x + 12, y + 12, w - 24, h - 74);
      ctx.clip();
      const aspect = img.naturalWidth / Math.max(1, img.naturalHeight);
      const boxW = w - 24;
      const boxH = h - 74;
      let drawW = boxW;
      let drawH = boxW / Math.max(0.5, aspect);
      if (drawH < boxH) {
        drawH = boxH;
        drawW = boxH * aspect;
      }
      ctx.drawImage(img, x + 12 + (boxW - drawW) / 2, y + 12, drawW, drawH);
      ctx.restore();
    } else {
      ctx.fillStyle = '#182030';
      ctx.fillRect(x + 12, y + 12, w - 24, h - 74);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#D4A43E';
      ctx.font = '800 84px "Barlow Condensed", sans-serif';
      ctx.fillText(wrestler.monogram, x + w / 2, y + (h - 62) / 2);
    }

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#F2F5FA';
    ctx.font = '800 30px "Barlow Condensed", sans-serif';
    ctx.fillText(wrestler.name.toUpperCase().slice(0, 18), x + w / 2, y + h - 30);
  }

  dispose() {
    this.texture.dispose();
  }
}

export class ArenaRibbonRenderer {
  readonly canvas: HTMLCanvasElement;
  readonly ctx: CanvasRenderingContext2D;
  readonly texture: THREE.CanvasTexture;
  private lastSig = '';

  constructor(maxAnisotropy: number) {
    this.canvas = document.createElement('canvas');
    this.canvas.width = 1024;
    this.canvas.height = 128;
    this.ctx = this.canvas.getContext('2d')!;
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.wrapS = THREE.RepeatWrapping;
    this.texture.wrapT = THREE.ClampToEdgeWrapping;
    this.texture.repeat.set(4, 1);
    this.texture.anisotropy = maxAnisotropy;
  }

  update(palette: BrandArenaPalette, liveHeat: number, isTitleMatch: boolean) {
    const heatBucket = Math.round(liveHeat / 10);
    const sig = `${palette.promotionId}|${heatBucket}|${isTitleMatch ? 1 : 0}`;
    if (sig === this.lastSig) return;
    this.lastSig = sig;

    const { ctx, canvas } = this;
    const W = canvas.width;
    const H = canvas.height;

    const bg = ctx.createLinearGradient(0, 0, W, 0);
    bg.addColorStop(0, '#090D16');
    bg.addColorStop(0.5, palette.apronHex);
    bg.addColorStop(1, '#090D16');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Top and bottom emissive trim lines
    ctx.fillStyle = isTitleMatch ? '#D4A43E' : palette.primaryHex;
    ctx.fillRect(0, 0, W, 10);
    ctx.fillRect(0, H - 10, W, 10);

    // Equalizer ticks reacting to crowd heat
    const ticks = 32;
    const tw = W / ticks;
    for (let i = 0; i < ticks; i++) {
      const hFrac = 0.25 + 0.55 * Math.abs(Math.sin(i * 0.7)) * (0.4 + (liveHeat / 100) * 0.6);
      const th = (H - 28) * hFrac;
      ctx.fillStyle = i % 2 === 0 ? `${palette.primaryHex}44` : 'rgba(212,164,62,0.22)';
      ctx.fillRect(i * tw + 4, H - 12 - th, tw - 8, th);
    }

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#F2F5FA';
    ctx.font = '800 44px "Barlow Condensed", sans-serif';
    const text = isTitleMatch ? `${palette.label} · CHAMPIONSHIP EDITION` : `${palette.label} · ${palette.tagline}`;
    ctx.fillText(text, W * 0.5, H * 0.52);

    this.texture.needsUpdate = true;
  }

  dispose() {
    this.texture.dispose();
  }
}

