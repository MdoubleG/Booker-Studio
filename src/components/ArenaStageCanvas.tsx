import { useEffect, useRef } from 'react';
import { getWrestlerPortrait } from '../game/catalog';
import { ArenaSponsorDeal, BookedSegment, CommentaryBeat, PromotionId, Wrestler } from '../game/types';

interface ArenaStageCanvasProps {
  promotionId: PromotionId;
  segment: BookedSegment;
  participants: Wrestler[];
  activeBeat: CommentaryBeat | null;
  currentMinute: number;
  plannedTotal: number;
  liveHeat: number;
  isPlaying: boolean;
  audiblePaused: boolean;
  segFinished: boolean;
  managerName?: string;
  isTitleMatch: boolean;
  sponsorDeal?: ArenaSponsorDeal;
  titleName?: string;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
  kind: 'spark' | 'dust' | 'confetti' | 'paper';
}

interface CrowdMember {
  nx: number;
  ny: number;
  size: number;
  phase: number;
  hue: string;
  row: number;
}

interface CachedPortrait {
  url: string;
  status: 'loading' | 'ready' | 'error';
  img: HTMLImageElement;
}

const portraitCache = new Map<string, CachedPortrait>();

function loadPortrait(w: Wrestler): HTMLImageElement | null {
  const url = getWrestlerPortrait(w);
  if (!url) return null;
  const existing = portraitCache.get(w.id);
  if (existing && existing.url === url) {
    return existing.status === 'ready' ? existing.img : null;
  }

  const img = new Image();
  img.referrerPolicy = 'no-referrer';
  img.crossOrigin = 'anonymous';
  const entry: CachedPortrait = { url, status: 'loading', img };
  portraitCache.set(w.id, entry);

  img.onload = () => {
    entry.status = 'ready';
  };
  img.onerror = () => {
    // Retry once without crossOrigin header so visual display still works cleanly
    if (img.crossOrigin) {
      const retry = new Image();
      retry.referrerPolicy = 'no-referrer';
      entry.img = retry;
      retry.onload = () => {
        entry.status = 'ready';
      };
      retry.onerror = () => {
        entry.status = 'error';
      };
      retry.src = url;
    } else {
      entry.status = 'error';
    }
  };
  img.src = url;
  return null;
}

function getBrandTheme(promotionId: PromotionId) {
  if (promotionId === 'wwe_raw') {
    return {
      accent: '#D93B48',
      glow: 'rgba(217, 59, 72, 0.34)',
      ropeTop: '#D93B48',
      ropeMid: '#E6EBF3',
      ropeBot: '#D93B48',
      apron: '#1D0F14',
      apronTrim: '#D93B48',
      label: 'RAW',
    };
  }
  if (promotionId === 'wwe_sd') {
    return {
      accent: '#3B82F6',
      glow: 'rgba(59, 130, 246, 0.34)',
      ropeTop: '#3B82F6',
      ropeMid: '#E6EBF3',
      ropeBot: '#3B82F6',
      apron: '#0D1729',
      apronTrim: '#3B82F6',
      label: 'SMACKDOWN',
    };
  }
  return {
    accent: '#D4A43E',
      glow: 'rgba(212, 164, 62, 0.34)',
      ropeTop: '#D4A43E',
      ropeMid: '#1C222D',
      ropeBot: '#D4A43E',
      apron: '#14171F',
      apronTrim: '#D4A43E',
      label: 'AEW',
  };
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function drawPortraitCircle(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement | null,
  cx: number,
  cy: number,
  r: number,
  borderColor: string,
  fallbackText: string,
  skinColor = '#D9AE8E'
) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.closePath();
  ctx.fillStyle = '#0F1522';
  ctx.fill();
  ctx.clip();

  if (img && img.complete && img.naturalWidth > 0) {
    // Cover-crop slightly toward upper center where wrestler faces sit
    const aspect = img.naturalWidth / img.naturalHeight;
    let drawW = r * 2;
    let drawH = r * 2;
    if (aspect > 1) {
      drawW = drawH * aspect;
    } else {
      drawH = drawW / aspect;
    }
    const dx = cx - drawW / 2;
    const dy = cy - drawH * 0.42;
    ctx.drawImage(img, dx, dy, drawW, drawH);
  } else {
    ctx.fillStyle = skinColor;
    ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
    ctx.fillStyle = '#0B0E14';
    ctx.font = `800 ${Math.max(8, Math.round(r * 0.9))}px "Barlow Condensed", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(fallbackText, cx, cy + 0.5);
  }
  ctx.restore();

  ctx.save();
  ctx.strokeStyle = borderColor;
  ctx.lineWidth = Math.max(1.5, r * 0.16);
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawBeltGraphic(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  ctx.save();
  ctx.fillStyle = '#11161F';
  roundRect(ctx, x - w / 2, y - h / 2, w, h, 2);
  ctx.fill();
  ctx.fillStyle = '#E5B94C';
  ctx.beginPath();
  ctx.ellipse(x, y, w * 0.28, h * 0.85, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#FFF7D6';
  ctx.beginPath();
  ctx.arc(x, y, h * 0.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawWrestler(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  wrestler: Wrestler,
  opts: {
    pose: 'idle' | 'attack' | 'stagger' | 'down' | 'win' | 'promo' | 'sit' | 'dive' | 'briefcase';
    facing: 1 | -1;
    t: number;
    seed: number;
    hasMic?: boolean;
    isChampion?: boolean;
    raiseBelt?: boolean;
    holdBriefcase?: boolean;
    portraitImg?: HTMLImageElement | null;
  }
) {
  const {
    pose,
    facing,
    t,
    seed,
    hasMic,
    isChampion,
    raiseBelt,
    holdBriefcase,
    portraitImg,
  } = opts;
  const gearColor = wrestler.alignment === 'face' ? '#22A06B' : '#C84654';
  const accentColor = wrestler.alignment === 'face' ? '#6EE7B7' : '#F48B96';
  const skinColor = seed % 3 === 0 ? '#D9AE8E' : seed % 3 === 1 ? '#B87E5C' : '#E7C7AC';
  const bob =
    pose === 'idle'
      ? Math.sin(t * 5.2 + seed) * 2
      : pose === 'win'
      ? Math.abs(Math.sin(t * 6)) * -4
      : pose === 'dive'
      ? -28 + Math.sin(t * 8) * -6
      : 0;
  const lean =
    pose === 'attack' || pose === 'briefcase'
      ? facing * 0.24
      : pose === 'stagger'
      ? -facing * 0.26
      : pose === 'dive'
      ? facing * 0.72
      : 0;

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  // Ground shadow
  ctx.fillStyle = 'rgba(0,0,0,0.44)';
  ctx.beginPath();
  if (pose === 'down') {
    ctx.ellipse(0, 4, 30, 8, 0, 0, Math.PI * 2);
  } else {
    ctx.ellipse(0, 4, 20, 6.5, 0, 0, Math.PI * 2);
  }
  ctx.fill();

  if (pose === 'down') {
    ctx.translate(0, -4);
    ctx.rotate(facing === 1 ? 0.06 : -0.06);
    ctx.fillStyle = '#1B2230';
    roundRect(ctx, -28 * facing, -4, 20, 8, 3);
    ctx.fill();
    ctx.fillStyle = gearColor;
    ctx.fillRect(-31 * facing, -4, 7, 8);
    ctx.fillStyle = wrestler.gender === 'female' ? gearColor : skinColor;
    roundRect(ctx, -10, -8, 24, 12, 4);
    ctx.fill();
    ctx.fillStyle = gearColor;
    ctx.fillRect(-10, -8, 8, 12);
    drawPortraitCircle(ctx, portraitImg ?? null, 18 * facing, -4, 9.5, gearColor, wrestler.monogram, skinColor);
    ctx.restore();
    return;
  }

  ctx.translate(0, bob);
  ctx.rotate(lean);

  // Subtle alignment floor halo
  ctx.fillStyle = wrestler.alignment === 'face' ? 'rgba(34,160,107,0.22)' : 'rgba(200,70,84,0.22)';
  ctx.beginPath();
  ctx.ellipse(0, 4, 21, 7, 0, 0, Math.PI * 2);
  ctx.fill();

  const stride =
    pose === 'attack' || pose === 'briefcase'
      ? Math.sin(t * 14) * 5 + 4
      : pose === 'sit'
      ? 0
      : Math.sin(t * 4.5 + seed) * 2.2;

  if (pose === 'sit') {
    // Pipebomb ramp sit pose
    ctx.fillStyle = '#1E293B';
    roundRect(ctx, -14, -10, 28, 10, 4);
    ctx.fill();
    ctx.fillStyle = gearColor;
    roundRect(ctx, -10, -12, 20, 8, 3);
    ctx.fill();
  } else {
    // Muscular legs
    ctx.strokeStyle = skinColor;
    ctx.lineWidth = 7.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-5 * facing, -21);
    ctx.lineTo(-8 * facing - stride, -5);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(5 * facing, -21);
    ctx.lineTo(8 * facing + stride, -5);
    ctx.stroke();

    // Knee pads
    ctx.fillStyle = '#111827';
    ctx.fillRect(-10.5 * facing - stride * 0.55, -14, 7.5, 5);
    ctx.fillRect(3.5 * facing + stride * 0.55, -14, 7.5, 5);

    // Laced boots
    ctx.fillStyle = gearColor;
    roundRect(ctx, -12.5 * facing - stride, -7, 9.5, 8, 2);
    ctx.fill();
    roundRect(ctx, 3 * facing + stride, -7, 9.5, 8, 2);
    ctx.fill();
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(-12.5 * facing - stride, -1, 9.5, 2);
    ctx.fillRect(3 * facing + stride, -1, 9.5, 2);

    // Trunks
    ctx.fillStyle = gearColor;
    roundRect(ctx, -10.5, -26, 21, 9.5, 3);
    ctx.fill();
    ctx.fillStyle = accentColor;
    ctx.fillRect(-10.5, -26, 21, 2);
  }

  const torsoShiftY = pose === 'sit' ? 14 : 0;
  ctx.translate(0, torsoShiftY);

  // Torso
  const torsoW = wrestler.style === 'Powerhouse' ? 25 : 21;
  ctx.fillStyle = wrestler.gender === 'female' ? gearColor : skinColor;
  ctx.beginPath();
  ctx.moveTo(-torsoW / 2 - 2, -45);
  ctx.lineTo(torsoW / 2 + 2, -45);
  ctx.lineTo(torsoW / 2 - 1, -24);
  ctx.lineTo(-torsoW / 2 + 1, -24);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = wrestler.gender === 'female' ? accentColor : gearColor;
  ctx.lineWidth = wrestler.style === 'Powerhouse' ? 3 : 2.2;
  ctx.beginPath();
  ctx.moveTo(-torsoW / 2 + 1, -44);
  ctx.lineTo(torsoW / 2 - 2, -25);
  ctx.stroke();

  // Neck
  ctx.fillStyle = skinColor;
  ctx.fillRect(-3.5, -49, 7, 6);

  if (isChampion && !raiseBelt) {
    drawBeltGraphic(ctx, 0, -24.5, 23, 6.5);
  }

  // Arms
  ctx.strokeStyle = skinColor;
  ctx.lineWidth = 6.2;
  ctx.beginPath();
  if (pose === 'win') {
    ctx.moveTo(-torsoW / 2 - 1, -43);
    ctx.lineTo(-18, -64);
    ctx.moveTo(torsoW / 2 + 1, -43);
    ctx.lineTo(18, -64);
  } else if (pose === 'attack' || pose === 'briefcase') {
    ctx.moveTo(-torsoW / 2 - 1, -42);
    ctx.lineTo(-14 * facing, -31);
    ctx.moveTo(torsoW / 2 + 1, -42);
    ctx.lineTo(26 * facing, -44);
  } else if (pose === 'promo' || pose === 'sit') {
    ctx.moveTo(-torsoW / 2 - 1, -42);
    ctx.lineTo(-14 * facing, -29);
    ctx.moveTo(torsoW / 2 + 1, -42);
    ctx.lineTo(12 * facing, -50);
  } else {
    ctx.moveTo(-torsoW / 2 - 1, -42);
    ctx.lineTo(-14 * facing, -29 + Math.sin(t * 4 + seed) * 1.5);
    ctx.moveTo(torsoW / 2 + 1, -42);
    ctx.lineTo(14 * facing, -35 + Math.cos(t * 4 + seed) * 1.5);
  }
  ctx.stroke();

  // Raised Championship Belt overhead during victory!
  if (raiseBelt && pose === 'win') {
    drawBeltGraphic(ctx, 0, -76, 30, 8.5);
  }

  // Money in the Bank Briefcase prop in hand
  if (holdBriefcase) {
    ctx.save();
    ctx.translate(22 * facing, -42);
    ctx.fillStyle = '#E5B94C';
    roundRect(ctx, -9, -7, 18, 13, 2);
    ctx.fill();
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(-3.5, -9, 7, 3);
    ctx.restore();
  }

  // Real Face Portrait Head mounted cleanly with gear-rimmed medallion
  drawPortraitCircle(
    ctx,
    portraitImg ?? null,
    0,
    -58,
    12.5,
    wrestler.alignment === 'face' ? '#22A06B' : '#E04856',
    wrestler.monogram,
    skinColor
  );

  // Microphone + live broadcast pulse
  if (hasMic) {
    const mx = 14 * facing;
    const my = -52;
    ctx.fillStyle = '#0F141E';
    ctx.fillRect(mx - 2, my - 1, 4, 8);
    ctx.fillStyle = '#D4A43E';
    ctx.beginPath();
    ctx.arc(mx, my - 2, 3, 0, Math.PI * 2);
    ctx.fill();

    const pulse = (t * 2.2) % 1;
    ctx.strokeStyle = `rgba(212, 164, 62, ${(1 - pulse) * 0.65})`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(mx, my - 2, 6 + pulse * 18, -0.7, 0.7);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(mx, my - 2, 6 + pulse * 18, Math.PI - 0.7, Math.PI + 0.7);
    ctx.stroke();
  }

  ctx.restore();
}

function drawNameplate(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  wrestler: Wrestler,
  extraTag?: string
) {
  const gearColor = wrestler.alignment === 'face' ? '#22A06B' : '#C84654';
  const last = wrestler.name.split(' ').slice(-1)[0].toUpperCase();
  const text = extraTag ? `${last} · ${extraTag}` : last;
  ctx.save();
  ctx.font = '700 10px "Plus Jakarta Sans", system-ui, sans-serif';
  const tw = ctx.measureText(text).width + 16;
  const th = 17;
  ctx.fillStyle = 'rgba(9, 12, 17, 0.94)';
  roundRect(ctx, x - tw / 2, y, tw, th, 3);
  ctx.fill();
  ctx.strokeStyle = gearColor;
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.fillStyle = '#F2F5FA';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y + th / 2 + 0.5);
  ctx.restore();
}

function drawReferee(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  counting: boolean,
  countNum: number,
  isKickout: boolean,
  t: number
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  ctx.fillStyle = 'rgba(0,0,0,0.38)';
  ctx.beginPath();
  ctx.ellipse(0, 3, 13, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  const crouch = counting ? 10 : 0;
  ctx.translate(0, crouch);

  ctx.strokeStyle = '#11161F';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-3, -15);
  ctx.lineTo(-5, 0);
  ctx.moveTo(3, -15);
  ctx.lineTo(6, 0);
  ctx.stroke();

  ctx.fillStyle = '#E6EBF3';
  roundRect(ctx, -8, -35, 16, 21, 4);
  ctx.fill();
  ctx.fillStyle = '#11161F';
  ctx.fillRect(-5, -35, 2.2, 21);
  ctx.fillRect(0, -35, 2.2, 21);
  ctx.fillRect(5, -35, 2.2, 21);

  const slapY = counting ? -10 + Math.abs(Math.sin(t * 7)) * -18 : -24;
  ctx.strokeStyle = '#DDB89A';
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.moveTo(-8, -30);
  ctx.lineTo(-17, slapY);
  ctx.stroke();

  ctx.fillStyle = '#DDB89A';
  ctx.beginPath();
  ctx.arc(0, -42, 6.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();

  if (counting && (countNum > 0 || isKickout)) {
    ctx.save();
    ctx.font = '800 22px "Barlow Condensed", sans-serif';
    ctx.fillStyle = isKickout ? '#E04856' : countNum >= 3 ? '#D4A43E' : '#F2F5FA';
    ctx.textAlign = 'center';
    ctx.shadowColor = 'rgba(0,0,0,0.85)';
    ctx.shadowBlur = 8;
    ctx.fillText(isKickout ? '2.9! KICKOUT!' : `${countNum}!`, x, y - 56 * scale);
    ctx.restore();
  }
}

export function ArenaStageCanvas({
  promotionId,
  segment,
  participants,
  activeBeat,
  currentMinute,
  plannedTotal,
  liveHeat,
  isPlaying,
  audiblePaused,
  segFinished,
  managerName,
  isTitleMatch,
  sponsorDeal,
  titleName,
}: ArenaStageCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const propsRef = useRef({
    promotionId,
    segment,
    participants,
    activeBeat,
    currentMinute,
    plannedTotal,
    liveHeat,
    isPlaying,
    audiblePaused,
    segFinished,
    managerName,
    isTitleMatch,
    sponsorDeal,
    titleName,
  });
  propsRef.current = {
    promotionId,
    segment,
    participants,
    activeBeat,
    currentMinute,
    plannedTotal,
    liveHeat,
    isPlaying,
    audiblePaused,
    segFinished,
    managerName,
    isTitleMatch,
    sponsorDeal,
    titleName,
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const crowd: CrowdMember[] = [];
    for (let i = 0; i < 110; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const row = Math.floor(i / 22);
      const t = ((i * 73) % 100) / 100;
      crowd.push({
        nx: side === -1 ? 0.03 + t * 0.25 : 0.72 + t * 0.25,
        ny: 0.34 + row * 0.095 + ((i * 19) % 10) * 0.004,
        size: 5 + row * 1.6,
        phase: i * 0.77,
        hue: i % 5 === 0 ? '#D4A43E' : i % 4 === 0 ? '#32425E' : '#1E2738',
        row,
      });
    }
    for (let i = 0; i < 42; i++) {
      crowd.push({
        nx: 0.02 + (i / 41) * 0.96,
        ny: 0.89 + ((i * 17) % 10) * 0.009,
        size: 9 + ((i * 13) % 4),
        phase: i * 0.55,
        hue: i % 9 === 0 ? '#3F5272' : '#141B27',
        row: 5,
      });
    }

    const particles: Particle[] = [];
    let shakePower = 0;
    let zoomPunch = 0;
    let lastBeatKey = '';
    let lastSegId = '';
    let segElapsed = 0;
    let animTime = 0;
    let rafId = 0;
    let lastTs = performance.now();

    const spawnBurst = (cx: number, cy: number, color: string, count: number, kind: Particle['kind']) => {
      for (let i = 0; i < count; i++) {
        const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
        const spd = kind === 'dust' ? 35 + Math.random() * 55 : 80 + Math.random() * 140;
        particles.push({
          x: cx,
          y: cy,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - (kind === 'confetti' ? 90 : 30),
          life: 0,
          maxLife: kind === 'confetti' ? 1.9 : 0.7 + Math.random() * 0.4,
          color,
          size: kind === 'dust' ? 3.5 + Math.random() * 4 : 2.5 + Math.random() * 2.5,
          kind,
        });
      }
    };

    let viewW = 0;
    let viewH = 0;
    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      viewW = rect.width;
      viewH = rect.height;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(rect.width * dpr);
      canvas.height = Math.round(rect.height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    const frame = (ts: number) => {
      const dt = Math.min((ts - lastTs) / 1000, 0.05);
      lastTs = ts;

      const p = propsRef.current;
      const theme = getBrandTheme(p.promotionId);
      const w = viewW;
      const h = viewH;
      if (w <= 0 || h <= 0) {
        rafId = requestAnimationFrame(frame);
        return;
      }

      if (p.segment.id !== lastSegId) {
        lastSegId = p.segment.id;
        segElapsed = 0;
      }
      if (p.isPlaying && !p.audiblePaused) {
        animTime += dt;
        segElapsed += dt;
      } else {
        animTime += dt * 0.25;
        segElapsed += dt * 0.25;
      }

      // Trigger loading portraits for all visible participants
      const portraitImgs = new Map<string, HTMLImageElement | null>();
      for (const part of p.participants) {
        portraitImgs.set(part.id, loadPortrait(part));
      }

      const beatKey = `${p.segment.id}_${p.activeBeat?.minute ?? 0}_${p.activeBeat?.tag ?? ''}_${p.segFinished ? 'done' : 'live'}`;
      if (beatKey !== lastBeatKey) {
        lastBeatKey = beatKey;
        const tag = p.activeBeat?.tag;
        if (tag === 'nearfall' || tag === 'call') {
          shakePower = 6;
          zoomPunch = 0.032;
          spawnBurst(w * 0.5, h * 0.57, 'rgba(226, 232, 240, 0.65)', 12, 'dust');
        } else if (tag === 'finish' || p.segFinished) {
          shakePower = 10;
          zoomPunch = 0.05;
          spawnBurst(w * 0.28, h * 0.26, theme.accent, 22, 'spark');
          spawnBurst(w * 0.72, h * 0.26, theme.accent, 22, 'spark');
          if (p.segment.type === 'promo' && p.segment.promoType === 'contract_signing') {
            spawnBurst(w * 0.5, h * 0.54, '#F8FAFC', 14, 'paper');
          }
          if (p.isTitleMatch) {
            spawnBurst(w * 0.5, h * 0.22, '#E5B94C', 32, 'confetti');
          }
        } else if (tag === 'open') {
          spawnBurst(w * 0.34, h * 0.24, '#E5B94C', 14, 'spark');
          spawnBurst(w * 0.66, h * 0.24, '#E5B94C', 14, 'spark');
        }
      }

      shakePower = Math.max(0, shakePower - dt * 18);
      zoomPunch = Math.max(0, zoomPunch - dt * 0.09);

      const isBackstage =
        p.segment.type === 'promo' &&
        (p.segment.promoType === 'backstage_ambush' || p.segment.promoType === 'sit_down_interview');

      ctx.save();
      const sx = (Math.random() - 0.5) * shakePower * 2;
      const sy = (Math.random() - 0.5) * shakePower * 2;
      ctx.translate(w / 2 + sx, h / 2 + sy);
      ctx.scale(1 + zoomPunch, 1 + zoomPunch);
      ctx.translate(-w / 2, -h / 2);

      // 1. Backdrop
      const bgGrad = ctx.createLinearGradient(0, 0, 0, h);
      if (isBackstage) {
        bgGrad.addColorStop(0, '#090C11');
        bgGrad.addColorStop(0.55, '#141923');
        bgGrad.addColorStop(1, '#080A0F');
      } else {
        bgGrad.addColorStop(0, '#07090F');
        bgGrad.addColorStop(0.45, '#111624');
        bgGrad.addColorStop(1, '#06080D');
      }
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, w, h);

      if (isBackstage) {
        ctx.fillStyle = '#182030';
        ctx.fillRect(0, h * 0.66, w, h * 0.34);
        for (let i = 0; i < 6; i++) {
          const px = (i / 6) * w;
          ctx.fillStyle = i % 2 === 0 ? '#111722' : '#0E131D';
          ctx.fillRect(px + 4, h * 0.14, w / 6 - 8, h * 0.52);
          ctx.strokeStyle = '#232C3D';
          ctx.lineWidth = 1;
          ctx.strokeRect(px + 4, h * 0.14, w / 6 - 8, h * 0.52);
        }
        const spot = ctx.createRadialGradient(w * 0.5, h * 0.15, 10, w * 0.5, h * 0.5, w * 0.52);
        spot.addColorStop(0, theme.glow);
        spot.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = spot;
        ctx.fillRect(0, 0, w, h);

        // Ambush alarm pulse
        if (p.segment.promoType === 'backstage_ambush') {
          ctx.fillStyle = `rgba(217, 59, 72, ${0.08 + Math.abs(Math.sin(animTime * 5)) * 0.12})`;
          ctx.fillRect(0, 0, w, h);
        }

        // Backstage Graphic Monitor + Portraits
        ctx.fillStyle = '#0B0E14';
        roundRect(ctx, w * 0.25, h * 0.16, w * 0.5, h * 0.2, 6);
        ctx.fill();
        ctx.strokeStyle = theme.accent;
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = '#F2F5FA';
        ctx.font = '800 16px "Barlow Condensed", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(
          p.segment.promoType === 'backstage_ambush' ? 'BACKSTAGE AREA — AMBUSH!' : `${theme.label} EXCLUSIVE INTERVIEW`,
          w * 0.5,
          h * 0.24
        );
        if (p.participants[0]) {
          drawPortraitCircle(
            ctx,
            portraitImgs.get(p.participants[0].id) ?? null,
            w * 0.31,
            h * 0.26,
            19,
            theme.accent,
            p.participants[0].monogram
          );
        }
        if (p.participants[1]) {
          drawPortraitCircle(
            ctx,
            portraitImgs.get(p.participants[1].id) ?? null,
            w * 0.69,
            h * 0.26,
            19,
            '#D4A43E',
            p.participants[1].monogram
          );
        }
      } else {
        // 2. Sweeping Arena Spotlights
        const sweep = Math.sin(animTime * 0.75) * 0.12;
        for (let s = -1; s <= 1; s += 2) {
          ctx.save();
          ctx.beginPath();
          ctx.moveTo(w * (0.5 + s * 0.32), 0);
          ctx.lineTo(w * (0.5 + s * 0.08 + sweep), h * 0.78);
          ctx.lineTo(w * (0.5 + s * 0.26 + sweep), h * 0.78);
          ctx.closePath();
          const beam = ctx.createLinearGradient(0, 0, 0, h * 0.78);
          beam.addColorStop(0, theme.glow);
          beam.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = beam;
          ctx.fill();
          ctx.restore();
        }

        // 3. Upper Titantron Stage WITH Real Wrestler Portrait Cards
        const tronW = Math.min(w * 0.6, 500);
        const tronH = Math.max(60, h * 0.21);
        const tronX = (w - tronW) / 2;
        const tronY = h * 0.045;
        ctx.fillStyle = '#090C12';
        roundRect(ctx, tronX - 8, tronY - 6, tronW + 16, tronH + 12, 6);
        ctx.fill();
        ctx.strokeStyle = p.segment.isCashIn ? '#E5B94C' : '#2B364B';
        ctx.lineWidth = p.segment.isCashIn ? 2.5 : 2;
        ctx.stroke();

        const flash = p.activeBeat?.tag === 'nearfall' || p.activeBeat?.tag === 'finish';
        const tronGrad = ctx.createLinearGradient(tronX, tronY, tronX + tronW, tronY + tronH);
        tronGrad.addColorStop(0, flash ? theme.accent : '#161E2E');
        tronGrad.addColorStop(0.5, '#0F1522');
        tronGrad.addColorStop(1, flash ? '#D4A43E' : '#161E2E');
        ctx.fillStyle = tronGrad;
        roundRect(ctx, tronX, tronY, tronW, tronH, 4);
        ctx.fill();

        const leftW = p.participants[0];
        const rightW = p.participants.length >= 4 ? p.participants[2] : p.participants[1];
        const portraitR = Math.max(18, Math.min(27, tronH * 0.36));

        if (leftW) {
          drawPortraitCircle(
            ctx,
            portraitImgs.get(leftW.id) ?? null,
            tronX + portraitR + 12,
            tronY + tronH * 0.5,
            portraitR,
            leftW.alignment === 'face' ? '#22A06B' : '#E04856',
            leftW.monogram
          );
        }
        if (rightW) {
          drawPortraitCircle(
            ctx,
            portraitImgs.get(rightW.id) ?? null,
            tronX + tronW - portraitR - 12,
            tronY + tronH * 0.5,
            portraitR,
            rightW.alignment === 'face' ? '#22A06B' : '#E04856',
            rightW.monogram
          );
        }

        // Titantron center 3-line stack
        ctx.fillStyle = '#D4A43E';
        ctx.font = '700 9.5px "IBM Plex Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(
          p.segment.isCashIn
            ? `💼 MONEY IN THE BANK CASH-IN · ${theme.label}`
            : p.isTitleMatch
            ? `★ ${p.titleName?.toUpperCase() ?? 'CHAMPIONSHIP MATCH'} ★`
            : `LIVE · ${theme.label}`,
          w * 0.5,
          tronY + 14,
          tronW - portraitR * 4 - 36
        );
        ctx.fillStyle = '#F2F5FA';
        ctx.font = `800 ${Math.round(Math.max(16, tronH * 0.33))}px "Barlow Condensed", sans-serif`;
        const tronTitle =
          leftW && rightW
            ? `${leftW.name.split(' ').slice(-1)[0].toUpperCase()}  VS  ${rightW.name.split(' ').slice(-1)[0].toUpperCase()}`
            : (leftW?.name ?? p.segment.title).toUpperCase();
        ctx.fillText(tronTitle, w * 0.5, tronY + tronH * 0.58, tronW - portraitR * 4 - 34);
        ctx.fillStyle = theme.accent;
        ctx.fillRect(tronX + portraitR * 2 + 22, tronY + tronH - 16, tronW - portraitR * 4 - 44, 1.5);
        ctx.fillStyle = '#CBD5E1';
        ctx.font = '600 8px "IBM Plex Mono", monospace';
        ctx.fillText(
          (p.segment.title || '').toUpperCase(),
          w * 0.5,
          tronY + tronH - 5.5,
          tronW - portraitR * 4 - 36
        );

        // 4. Entrance Ramp
        ctx.fillStyle = '#151B28';
        ctx.beginPath();
        ctx.moveTo(w * 0.42, tronY + tronH + 6);
        ctx.lineTo(w * 0.58, tronY + tronH + 6);
        ctx.lineTo(w * 0.55, h * 0.46);
        ctx.lineTo(w * 0.45, h * 0.46);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = theme.accent;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(w * 0.42, tronY + tronH + 6);
        ctx.lineTo(w * 0.45, h * 0.46);
        ctx.moveTo(w * 0.58, tronY + tronH + 6);
        ctx.lineTo(w * 0.55, h * 0.46);
        ctx.stroke();

        // 5. Reacting Crowd Tiers
        const bounceAmp = 1 + (p.liveHeat / 100) * 3.8;
        for (const c of crowd) {
          if (c.row === 5) continue;
          const by = Math.sin(animTime * (3.2 + (p.liveHeat / 100) * 4) + c.phase) * bounceAmp;
          ctx.fillStyle = c.hue;
          ctx.beginPath();
          ctx.arc(c.nx * w, c.ny * h + by, c.size * 0.48, 0, Math.PI * 2);
          ctx.fill();
        }
        if (p.liveHeat >= 65) {
          const flashCount = p.liveHeat >= 85 ? 5 : 2;
          for (let f = 0; f < flashCount; f++) {
            const fx = ((Math.sin(animTime * 9 + f * 3.1) + 1) * 0.5) * w;
            const fy = h * (0.28 + ((Math.cos(animTime * 7 + f * 2.2) + 1) * 0.14));
            ctx.fillStyle = 'rgba(255,255,255,0.5)';
            ctx.beginPath();
            ctx.arc(fx, fy, 1.8, 0, Math.PI * 2);
            ctx.fill();
          }
        }

        // 6. 2.5D Oblique Wrestling Ring
        const ringCX = w * 0.5;
        const topY = h * 0.455;
        const botY = h * 0.725;
        const topHalfW = Math.min(w * 0.245, 225);
        const botHalfW = Math.min(w * 0.34, 310);
        const apronH = Math.max(26, h * 0.088);

        // Floor shadow
        ctx.fillStyle = 'rgba(0,0,0,0.55)';
        ctx.beginPath();
        ctx.moveTo(ringCX - botHalfW - 22, botY + apronH + 8);
        ctx.lineTo(ringCX + botHalfW + 22, botY + apronH + 8);
        ctx.lineTo(ringCX + topHalfW + 26, topY + apronH);
        ctx.lineTo(ringCX - topHalfW - 26, topY + apronH);
        ctx.closePath();
        ctx.fill();

        // Steel Ring Steps (bottom-right apron corner)
        ctx.fillStyle = '#475569';
        ctx.fillRect(ringCX + botHalfW + 4, botY - 8, 22, 10);
        ctx.fillStyle = '#64748B';
        ctx.fillRect(ringCX + botHalfW + 8, botY + 2, 24, 10);

        // Ringside Commentary Desk (lower-left foreground edge)
        ctx.fillStyle = '#1E293B';
        roundRect(ctx, Math.max(12, ringCX - botHalfW - 92), botY - 12, 74, 24, 3);
        ctx.fill();
        ctx.fillStyle = theme.accent;
        ctx.fillRect(Math.max(12, ringCX - botHalfW - 92), botY - 12, 74, 3);
        ctx.fillStyle = '#94A3B8';
        ctx.font = '700 8px "IBM Plex Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText('ANNOUNCE DESK', Math.max(12, ringCX - botHalfW - 92) + 37, botY + 3);

        // Canvas Mat
        const matGrad = ctx.createLinearGradient(0, topY, 0, botY);
        matGrad.addColorStop(0, '#CBD5E1');
        matGrad.addColorStop(0.55, '#E2E8F0');
        matGrad.addColorStop(1, '#B8C4D4');
        ctx.fillStyle = matGrad;
        ctx.beginPath();
        ctx.moveTo(ringCX - topHalfW, topY);
        ctx.lineTo(ringCX + topHalfW, topY);
        ctx.lineTo(ringCX + botHalfW, botY);
        ctx.lineTo(ringCX - botHalfW, botY);
        ctx.closePath();
        ctx.fill();

        // Center mat watermark
        ctx.save();
        ctx.translate(ringCX, (topY + botY) / 2);
        ctx.scale(1, 0.48);
        ctx.strokeStyle = 'rgba(15, 23, 42, 0.14)';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(0, 0, 56, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = 'rgba(15, 23, 42, 0.18)';
        ctx.font = '800 26px "Barlow Condensed", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(theme.label, 0, 0);
        ctx.restore();

        // Ring Apron + Arena Sponsor Branding
        ctx.fillStyle = theme.apron;
        ctx.fillRect(ringCX - botHalfW, botY, botHalfW * 2, apronH);
        ctx.fillStyle = p.sponsorDeal ? p.sponsorDeal.accentColor : theme.apronTrim;
        ctx.fillRect(ringCX - botHalfW, botY, botHalfW * 2, 4);
        ctx.fillStyle = '#F2F5FA';
        ctx.font = '800 12px "Barlow Condensed", sans-serif';
        ctx.textAlign = 'center';
        const apronLabel = p.sponsorDeal
          ? `${theme.label === 'RAW' ? 'MONDAY NIGHT RAW' : theme.label === 'SMACKDOWN' ? 'SMACKDOWN' : 'AEW DYNAMITE'}  ·  ${p.sponsorDeal.brandName}`
          : theme.label === 'RAW'
          ? 'MONDAY NIGHT RAW'
          : theme.label === 'SMACKDOWN'
          ? 'FRIDAY NIGHT SMACKDOWN'
          : 'AEW DYNAMITE';
        ctx.fillText(apronLabel, ringCX, botY + apronH * 0.62);

        const postH = 44;
        const postCoords = [
          [ringCX - topHalfW, topY],
          [ringCX + topHalfW, topY],
          [ringCX - botHalfW, botY],
          [ringCX + botHalfW, botY],
        ];
        const ropeJitter = Math.sin(animTime * 18) * (shakePower > 1 ? 3 : 0);
        const ropeColors = [theme.ropeBot, theme.ropeMid, theme.ropeTop];
        [14, 26, 38].forEach((offset, i) => {
          ctx.strokeStyle = ropeColors[i];
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.moveTo(ringCX - topHalfW, topY - offset);
          ctx.lineTo(ringCX + topHalfW, topY - offset + ropeJitter);
          ctx.stroke();
        });

        for (let i = 0; i < 2; i++) {
          const [px, py] = postCoords[i];
          ctx.fillStyle = '#334155';
          ctx.fillRect(px - 3.5, py - postH, 7, postH + 4);
          ctx.fillStyle = theme.accent;
          ctx.fillRect(px - 4.5, py - postH + 6, 9, 8);
        }

        // Match/Promo Props
        if (p.segment.type === 'match' && (p.segment.matchType === 'ladder' || p.segment.matchType === 'tlc')) {
          ctx.save();
          ctx.strokeStyle = '#94A3B8';
          ctx.lineWidth = 3;
          const lx = ringCX + topHalfW * 0.52;
          const ly = topY + 26;
          ctx.beginPath();
          ctx.moveTo(lx, ly);
          ctx.lineTo(lx + 14, ly - 52);
          ctx.moveTo(lx + 16, ly);
          ctx.lineTo(lx + 30, ly - 52);
          for (let r = 1; r <= 4; r++) {
            ctx.moveTo(lx + r * 2.8, ly - r * 11);
            ctx.lineTo(lx + 16 + r * 2.8, ly - r * 11);
          }
          ctx.stroke();
          ctx.restore();
        }
        if (p.segment.type === 'match' && p.segment.matchType === 'no_dq') {
          ctx.fillStyle = '#475569';
          ctx.fillRect(ringCX + 78, topY + 38, 18, 6);
          ctx.strokeStyle = '#64748B';
          ctx.lineWidth = 2;
          ctx.strokeRect(ringCX + 76, topY + 36, 20, 10);
        }
        if (p.segment.type === 'promo' && p.segment.promoType === 'contract_signing') {
          // Table stands neat at start, flips diagonally on finish!
          const tableFlipped = p.activeBeat?.tag === 'finish' || p.segFinished;
          ctx.save();
          ctx.translate(ringCX, (topY + botY) * 0.46 + 10);
          if (tableFlipped) ctx.rotate(0.42);
          ctx.fillStyle = '#1E293B';
          roundRect(ctx, -48, -10, 96, 24, 3);
          ctx.fill();
          ctx.fillStyle = '#7C2D12';
          ctx.fillRect(-50, -10, 100, 6);
          if (!tableFlipped) {
            ctx.fillStyle = '#F8FAFC';
            ctx.fillRect(-10, -9, 20, 8);
          }
          ctx.restore();
        }
        if (p.segment.type === 'promo' && p.segment.promoType === 'championship_ceremony') {
          // Red carpet + belt podium
          ctx.fillStyle = '#7F1D1D';
          ctx.fillRect(ringCX - 64, topY + 12, 128, botY - topY - 24);
          ctx.fillStyle = '#1E293B';
          ctx.fillRect(ringCX - 16, (topY + botY) * 0.44, 32, 22);
          drawBeltGraphic(ctx, ringCX, (topY + botY) * 0.44 - 3, 24, 7);
        }
      }

      // 7. Wrestlers, Referee, Entrances, Spot Choreography & Cash-In / Run-In Sprinters
      const centerX = w * 0.5;
      const ringY = isBackstage ? h * 0.72 : h * 0.595;
      const wScale = Math.max(0.84, Math.min(1.16, h / 335));
      const beatTag = p.activeBeat?.tag;
      const isPromo = p.segment.type === 'promo';
      const winners = p.segment.winnerIds;
      const shown = p.participants.slice(0, 4);
      const nameplates: Array<{ x: number; y: number; wrestler: Wrestler; tag?: string }> = [];

      // Entrance animation progress during minute 1 opening walkout
      const isEntranceWalk = !isBackstage && !p.segFinished && (beatTag === 'open' || p.currentMinute <= 1) && segElapsed < 2.2;
      const walkProgress = isEntranceWalk ? Math.min(1, segElapsed / 2.2) : 1;

      if (shown.length > 0) {
        if (isPromo) {
          const isPipebomb = p.segment.promoType === 'pipebomb' && !isBackstage;
          shown.forEach((wres, idx) => {
            const count = shown.length;
            const spread = count === 1 ? 0 : (idx - (count - 1) / 2) * (isBackstage ? 120 : 145);
            const facing: 1 | -1 = idx < count / 2 ? 1 : -1;
            const isSpeaker = idx === (p.currentMinute % count);
            const wx = isPipebomb && idx === 0 ? centerX : centerX + spread;
            const wy = isPipebomb && idx === 0 ? h * 0.45 : ringY + (idx % 2 === 0 ? 4 : -6);
            drawWrestler(ctx, wx, wy, wScale * (isPipebomb && idx === 0 ? 0.88 : 1), wres, {
              pose:
                isPipebomb && idx === 0
                  ? 'sit'
                  : p.segFinished && winners.includes(wres.id)
                  ? 'win'
                  : p.segment.promoType === 'backstage_ambush' && beatTag === 'finish' && !winners.includes(wres.id)
                  ? 'down'
                  : 'promo',
              facing,
              t: animTime,
              seed: idx * 7 + wres.name.length,
              hasMic: isSpeaker && p.segment.promoType !== 'backstage_ambush',
              isChampion: p.isTitleMatch && idx === 0,
              portraitImg: portraitImgs.get(wres.id) ?? null,
            });
            nameplates.push({ x: wx, y: wy + 12, wrestler: wres });
          });
        } else {
          // 4-Move Progressive Match Spot Cycle
          const spotPhase = Math.floor(animTime / 2.5) % 4; // 0: lockup, 1: lariat rush, 2: suplex lift, 3: high spot dive
          const spotLocal = (animTime % 2.5) / 2.5;
          const nearfall = beatTag === 'nearfall';
          const finishPose = beatTag === 'finish' || p.segFinished;
          const isTag = shown.length >= 4;

          if (isTag) {
            const activeA = shown[0];
            const activeB = shown[2];
            const allyA = shown[1];
            const allyB = shown[3];
            const clash = Math.sin(animTime * 2.2);
            const posAX = centerX - 48 + (finishPose ? 0 : clash * 18);
            const posBX = centerX + 48 + (finishPose ? 0 : -clash * 18);

            drawWrestler(ctx, centerX - 180, ringY - 26, wScale * 0.85, allyA, {
              pose: finishPose && winners.includes(allyA.id) ? 'win' : 'idle',
              facing: 1,
              t: animTime,
              seed: 11,
              portraitImg: portraitImgs.get(allyA.id) ?? null,
            });
            drawWrestler(ctx, centerX + 180, ringY - 26, wScale * 0.85, allyB, {
              pose: finishPose && winners.includes(allyB.id) ? 'win' : 'idle',
              facing: -1,
              t: animTime,
              seed: 23,
              portraitImg: portraitImgs.get(allyB.id) ?? null,
            });
            drawWrestler(ctx, posAX, ringY + 4, wScale, activeA, {
              pose: finishPose
                ? winners.includes(activeA.id) ? 'win' : 'down'
                : nearfall ? 'attack' : spotPhase === 3 && spotLocal > 0.45 ? 'dive' : clash > 0.25 ? 'attack' : 'idle',
              facing: 1,
              t: animTime,
              seed: 3,
              isChampion: p.isTitleMatch,
              raiseBelt: p.segFinished && p.isTitleMatch && winners.includes(activeA.id),
              portraitImg: portraitImgs.get(activeA.id) ?? null,
            });
            drawWrestler(ctx, posBX, ringY + 4, wScale, activeB, {
              pose: finishPose
                ? winners.includes(activeB.id) ? 'win' : 'down'
                : nearfall ? 'down' : clash < -0.25 ? 'attack' : 'stagger',
              facing: -1,
              t: animTime,
              seed: 9,
              raiseBelt: p.segFinished && p.isTitleMatch && winners.includes(activeB.id),
              portraitImg: portraitImgs.get(activeB.id) ?? null,
            });
            nameplates.push({ x: posAX, y: ringY + 16, wrestler: activeA });
            nameplates.push({ x: posBX, y: ringY + 16, wrestler: activeB });
          } else if (shown.length === 1) {
            drawWrestler(ctx, centerX, ringY, wScale, shown[0], {
              pose: 'win',
              facing: 1,
              t: animTime,
              seed: 1,
              raiseBelt: p.isTitleMatch,
              portraitImg: portraitImgs.get(shown[0].id) ?? null,
            });
            nameplates.push({ x: centerX, y: ringY + 12, wrestler: shown[0] });
          } else {
            const wA = shown[0];
            const wB = shown[1];
            const aWins = winners.includes(wA.id);

            let posAX = centerX - 64;
            let posBX = centerX + 64;
            let posAY = ringY + 2;
            let posBY = ringY + 2;
            let poseA: 'idle' | 'attack' | 'stagger' | 'down' | 'win' | 'dive' | 'briefcase' = 'idle';
            let poseB: 'idle' | 'attack' | 'stagger' | 'down' | 'win' | 'dive' | 'briefcase' = 'idle';

            if (isEntranceWalk) {
              // Walkout down ramp into ring corners
              posAY = h * 0.28 + (ringY + 2 - h * 0.28) * walkProgress;
              posBY = h * 0.34 + (ringY + 2 - h * 0.34) * walkProgress;
              posAX = centerX - 24 - 46 * walkProgress;
              posBX = centerX + 24 + 46 * walkProgress;
              poseA = 'attack';
              poseB = 'idle';
            } else if (finishPose) {
              posAX = aWins ? centerX - 28 : centerX - 56;
              posBX = !aWins ? centerX + 28 : centerX + 56;
              poseA = aWins ? 'win' : 'down';
              poseB = !aWins ? 'win' : 'down';
            } else if (nearfall) {
              posAX = centerX - 20;
              posBX = centerX + 12;
              poseA = 'attack';
              poseB = 'down';
            } else if (spotPhase === 0) {
              // Lockup
              posAX = centerX - 28 + Math.sin(animTime * 8) * 3;
              posBX = centerX + 28 + Math.sin(animTime * 8) * 3;
              poseA = 'attack';
              poseB = 'attack';
            } else if (spotPhase === 1) {
              // Whip & Clothesline takedown
              const dash = Math.sin(spotLocal * Math.PI);
              posAX = centerX - 88 + dash * 92;
              posBX = centerX + 38 + (spotLocal > 0.65 ? 18 : 0);
              poseA = 'attack';
              poseB = spotLocal > 0.58 ? 'down' : 'stagger';
            } else if (spotPhase === 2) {
              // Suplex lift & slam
              posAX = centerX - 20;
              posBX = centerX + 18;
              posBY = spotLocal < 0.55 ? ringY - 22 * Math.sin(spotLocal * Math.PI) : ringY + 4;
              poseA = 'attack';
              poseB = spotLocal > 0.6 ? 'down' : 'stagger';
            } else {
              // Top-rope dive / high spot
              posAX = centerX - 96 + spotLocal * 110;
              posAY = ringY - 38 * Math.sin(spotLocal * Math.PI);
              posBX = centerX + 28;
              poseA = spotLocal < 0.8 ? 'dive' : 'attack';
              poseB = spotLocal > 0.72 ? 'down' : 'stagger';
            }

            drawWrestler(ctx, posAX, posAY, wScale, wA, {
              pose: poseA,
              facing: 1,
              t: animTime,
              seed: wA.name.length,
              isChampion: p.isTitleMatch && p.segment.championshipId !== null,
              raiseBelt: p.segFinished && p.isTitleMatch && aWins,
              holdBriefcase: p.segment.isCashIn && wA.id === winners[0] && !p.segFinished,
              portraitImg: portraitImgs.get(wA.id) ?? null,
            });
            drawWrestler(ctx, posBX, posBY, wScale, wB, {
              pose: poseB,
              facing: -1,
              t: animTime,
              seed: wB.name.length + 5,
              isChampion: p.isTitleMatch && p.segment.championshipId !== null && !aWins,
              raiseBelt: p.segFinished && p.isTitleMatch && !aWins,
              holdBriefcase: p.segment.isCashIn && wB.id === winners[0] && !p.segFinished,
              portraitImg: portraitImgs.get(wB.id) ?? null,
            });
            nameplates.push({ x: posAX, y: ringY + 14, wrestler: wA });
            nameplates.push({ x: posBX, y: ringY + 14, wrestler: wB });
            if (shown[2]) {
              drawWrestler(ctx, centerX + 126, ringY - 12, wScale * 0.9, shown[2], {
                pose: finishPose ? 'stagger' : 'idle',
                facing: -1,
                t: animTime,
                seed: 19,
                portraitImg: portraitImgs.get(shown[2].id) ?? null,
              });
            }
          }

          // Run-in / Interference / Briefcase Cash-In Sprinter charging down ramp!
          const showRunIn =
            (p.segment.finish === 'interference' && (nearfall || beatTag === 'finish')) ||
            (p.segment.isCashIn && !p.segFinished && (beatTag === 'open' || beatTag === 'exchange'));
          if (showRunIn && !isBackstage) {
            const rushT = (animTime * 0.65) % 1;
            const runX = centerX - 18 + Math.sin(rushT * Math.PI) * 14;
            const runY = h * 0.3 + (ringY - 38 - h * 0.3) * rushT;
            const runW = shown[0];
            if (runW) {
              ctx.save();
              ctx.fillStyle = '#E5B94C';
              ctx.font = '800 10px "IBM Plex Mono", monospace';
              ctx.textAlign = 'center';
              ctx.fillText(p.segment.isCashIn ? '💼 CASH-IN SPRINT!' : '⚡ OUTSIDE INTERFERENCE!', runX, runY - 58);
              ctx.restore();
            }
          }

          // Sliding Referee + 1! 2! 2.9 Kickout! / 3! count
          const counting = nearfall || (finishPose && p.segment.finish !== 'dq' && p.segment.finish !== 'countout');
          const countNum = p.segFinished ? 3 : nearfall ? (Math.floor(animTime * 2) % 2) + 1 : 0;
          const isKickout = nearfall && (animTime % 2.4) > 1.75;
          const refX = counting ? centerX + 20 : centerX + 122 + Math.sin(animTime * 1.4) * 14;
          drawReferee(ctx, refX, ringY - 12, wScale * 0.88, counting, countNum, isKickout, animTime);
        }

        // Front Ropes & Posts (drawn OVER wrestlers for 2.5D depth)
        if (!isBackstage) {
          const ringCX = w * 0.5;
          const botY = h * 0.725;
          const topY = h * 0.455;
          const topHalfW = Math.min(w * 0.245, 225);
          const botHalfW = Math.min(w * 0.34, 310);
          const postH = 44;

          const ropeColors = [theme.ropeBot, theme.ropeMid, theme.ropeTop];
          [14, 26, 38].forEach((offset, i) => {
            ctx.strokeStyle = ropeColors[i];
            ctx.lineWidth = 2.6;
            ctx.beginPath();
            ctx.moveTo(ringCX - topHalfW, topY - offset);
            ctx.lineTo(ringCX - botHalfW, botY - offset);
            ctx.moveTo(ringCX + topHalfW, topY - offset);
            ctx.lineTo(ringCX + botHalfW, botY - offset);
            ctx.stroke();
            ctx.save();
            ctx.globalAlpha = 0.58;
            ctx.beginPath();
            ctx.moveTo(ringCX - botHalfW, botY - offset);
            ctx.lineTo(ringCX + botHalfW, botY - offset);
            ctx.stroke();
            ctx.restore();
          });

          [ringCX - botHalfW, ringCX + botHalfW].forEach((px) => {
            ctx.fillStyle = '#475569';
            ctx.fillRect(px - 4, botY - postH, 8, postH + 4);
            ctx.fillStyle = theme.accent;
            ctx.fillRect(px - 5.5, botY - postH + 6, 11, 9);
          });

          if (
            p.segment.type === 'match' &&
            (p.segment.matchType === 'steel_cage' || p.segment.matchType === 'elimination_chamber')
          ) {
            ctx.save();
            ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
            ctx.lineWidth = 1.4;
            const left = ringCX - botHalfW;
            const right = ringCX + botHalfW;
            const top = topY - 82;
            for (let x = left; x <= right; x += 22) {
              ctx.beginPath();
              ctx.moveTo(x, top);
              ctx.lineTo(x, botY);
              ctx.stroke();
            }
            for (let y = top; y <= botY; y += 22) {
              ctx.beginPath();
              ctx.moveTo(left, y);
              ctx.lineTo(right, y);
              ctx.stroke();
            }
            ctx.restore();
          }

          const fgBounce = 1 + (p.liveHeat / 100) * 3.2;
          for (const c of crowd) {
            if (c.row !== 5) continue;
            const cx = c.nx * w;
            const cy = Math.max(h * 0.915, c.ny * h) + Math.sin(animTime * (3.2 + (p.liveHeat / 100) * 3.5) + c.phase) * fgBounce;
            ctx.fillStyle = c.hue;
            ctx.beginPath();
            ctx.arc(cx, cy, c.size * 0.72, 0, Math.PI * 2);
            ctx.fill();
            ctx.beginPath();
            ctx.ellipse(cx, cy + c.size * 1.15, c.size * 1.35, c.size * 0.95, 0, Math.PI, 0);
            ctx.fill();
          }
        }

        const plateY = isBackstage ? h * 0.76 : h * 0.695;
        nameplates.forEach((np) => {
          drawNameplate(ctx, np.x, plateY, np.wrestler, np.tag);
        });
      }

      // 8. Particles
      for (let i = particles.length - 1; i >= 0; i--) {
        const pt = particles[i];
        pt.life += dt;
        if (pt.life >= pt.maxLife) {
          particles.splice(i, 1);
          continue;
        }
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.vy += (pt.kind === 'confetti' ? 140 : pt.kind === 'spark' ? 220 : 20) * dt;
        const alpha = 1 - pt.life / pt.maxLife;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = pt.color;
        if (pt.kind === 'confetti' || pt.kind === 'paper') {
          ctx.fillRect(pt.x, pt.y, pt.size * 1.8, pt.size);
        } else {
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      ctx.restore();

      // 9. Crisp TV Broadcast Overlay
      ctx.save();
      ctx.fillStyle = 'rgba(9, 12, 17, 0.84)';
      roundRect(ctx, 12, 12, 118, 24, 4);
      ctx.fill();
      ctx.fillStyle = p.audiblePaused ? '#D4A43E' : '#E04856';
      ctx.beginPath();
      ctx.arc(24, 24, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#F2F5FA';
      ctx.font = '700 11px "IBM Plex Mono", monospace';
      ctx.textBaseline = 'middle';
      ctx.fillText(
        p.audiblePaused ? 'AUDIBLE' : p.segFinished ? 'FINAL' : p.segment.isCashIn ? 'CASH-IN!' : `LIVE ${p.currentMinute}'`,
        34,
        24.5
      );

      if (p.managerName && !isBackstage) {
        ctx.fillStyle = 'rgba(9, 12, 17, 0.78)';
        const label = `RINGSIDE: ${p.managerName.toUpperCase()}`;
        ctx.font = '600 10px "IBM Plex Mono", monospace';
        const mw = ctx.measureText(label).width + 16;
        roundRect(ctx, w - mw - 12, 12, mw, 22, 4);
        ctx.fill();
        ctx.fillStyle = '#D4A43E';
        ctx.textAlign = 'right';
        ctx.fillText(label, w - 20, 23.5);
      }

      if (
        p.activeBeat &&
        (p.activeBeat.tag === 'nearfall' || p.activeBeat.tag === 'finish' || p.activeBeat.tag === 'call')
      ) {
        const bannerText =
          p.activeBeat.tag === 'nearfall'
            ? 'NEAR FALL · 2.9!'
            : p.activeBeat.tag === 'finish'
            ? p.segment.isCashIn
              ? 'BRIEFCASE CASH-IN DECISION!'
              : p.isTitleMatch
              ? 'FINISH · CHAMPIONSHIP DECISION'
              : 'THREE COUNT!'
            : 'AUDIBLE CALLED';
        ctx.font = '800 16px "Barlow Condensed", sans-serif';
        const bw = ctx.measureText(bannerText).width + 28;
        ctx.fillStyle = p.activeBeat.tag === 'finish' ? '#D4A43E' : theme.accent;
        roundRect(ctx, w / 2 - bw / 2, h - 38, bw, 26, 4);
        ctx.fill();
        ctx.fillStyle = p.activeBeat.tag === 'finish' ? '#0B0E14' : '#F2F5FA';
        ctx.textAlign = 'center';
        ctx.fillText(bannerText, w / 2, h - 24.5);
      }
      ctx.restore();

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, []);

  return (
    <div className="relative w-full h-[290px] sm:h-[330px] rounded-lg overflow-hidden border border-brand-line bg-brand-canvas">
      <canvas
        ref={canvasRef}
        className="w-full h-full block"
        aria-label={`2.5D Arena broadcast view for ${segment.title}`}
      />
    </div>
  );
}
