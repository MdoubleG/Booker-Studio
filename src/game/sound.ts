// Synthesized Web Audio sound effects (zero external assets, safely respects mute & browser policies)

let sharedCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtor) return null;
  if (!sharedCtx) {
    sharedCtx = new AudioCtor();
  }
  if (sharedCtx.state === 'suspended') {
    sharedCtx.resume().catch(() => {});
  }
  return sharedCtx;
}

function strikeBell(ctx: AudioContext, startTime: number, volume = 0.08): void {
  const freqs = [1180, 2360, 3140];
  freqs.forEach((f, idx) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = idx === 0 ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(f, startTime);
    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.exponentialRampToValueAtTime(volume / (idx + 1), startTime + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + (idx === 0 ? 0.52 : 0.28));
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(startTime);
    osc.stop(startTime + 0.56);
  });
}

export function playBellDing(enabled: boolean, strikes = 1): void {
  if (!enabled) return;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const count = Math.max(1, Math.min(3, strikes));
    for (let i = 0; i < count; i++) {
      strikeBell(ctx, now + i * 0.19, 0.075);
    }
  } catch {
    // ignore audio failures
  }
}

export function playCrowdPop(enabled: boolean, intensity: 'soft' | 'big' | 'huge' = 'soft'): void {
  if (!enabled) return;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const duration = intensity === 'huge' ? 1.15 : intensity === 'big' ? 0.72 : 0.42;
    const peakGain = intensity === 'huge' ? 0.085 : intensity === 'big' ? 0.055 : 0.032;

    const sampleCount = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < sampleCount; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.055 * white) / 1.055; // soft pink-ish rumble
      data[i] = last * 3.1;
    }

    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(intensity === 'huge' ? 780 : 620, now);
    filter.frequency.linearRampToValueAtTime(intensity === 'huge' ? 1150 : 880, now + duration * 0.35);
    filter.Q.setValueAtTime(0.9, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(peakGain, now + 0.09);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
    src.stop(now + duration + 0.02);
  } catch {
    // ignore audio failures
  }
}

export function playAudibleChirp(enabled: boolean): void {
  if (!enabled) return;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(840, now);
    osc.frequency.exponentialRampToValueAtTime(1180, now + 0.09);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.04, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.16);
  } catch {
    // ignore audio failures
  }
}

export function playPyroBoom(enabled: boolean): void {
  if (!enabled) return;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Deep concussive stage mortar thump
    const sub = ctx.createOscillator();
    const subGain = ctx.createGain();
    sub.type = 'triangle';
    sub.frequency.setValueAtTime(145, now);
    sub.frequency.exponentialRampToValueAtTime(34, now + 0.34);
    subGain.gain.setValueAtTime(0.0001, now);
    subGain.gain.exponentialRampToValueAtTime(0.14, now + 0.012);
    subGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.42);
    sub.connect(subGain);
    subGain.connect(ctx.destination);
    sub.start(now);
    sub.stop(now + 0.44);

    // Filtered crackle burst
    const duration = 0.55;
    const sampleCount = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      const env = Math.pow(1 - i / sampleCount, 1.8);
      data[i] = (Math.random() * 2 - 1) * env;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const hp = ctx.createBiquadFilter();
    hp.type = 'bandpass';
    hp.frequency.setValueAtTime(1100, now);
    hp.Q.setValueAtTime(0.65, now);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.085, now);
    nGain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    noise.connect(hp);
    hp.connect(nGain);
    nGain.connect(ctx.destination);
    noise.start(now);
    noise.stop(now + duration + 0.02);
  } catch {
    // ignore audio failures
  }
}

export function playFinisherImpact(enabled: boolean): void {
  if (!enabled) return;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Ring canvas mat slam
    const body = ctx.createOscillator();
    const bGain = ctx.createGain();
    body.type = 'sine';
    body.frequency.setValueAtTime(175, now);
    body.frequency.exponentialRampToValueAtTime(38, now + 0.24);
    bGain.gain.setValueAtTime(0.0001, now);
    bGain.gain.exponentialRampToValueAtTime(0.16, now + 0.008);
    bGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);
    body.connect(bGain);
    bGain.connect(ctx.destination);
    body.start(now);
    body.stop(now + 0.3);

    // Metallic ring spring slap
    const slap = ctx.createOscillator();
    const sGain = ctx.createGain();
    slap.type = 'square';
    slap.frequency.setValueAtTime(520, now);
    slap.frequency.exponentialRampToValueAtTime(140, now + 0.06);
    sGain.gain.setValueAtTime(0.04, now);
    sGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.07);
    slap.connect(sGain);
    sGain.connect(ctx.destination);
    slap.start(now);
    slap.stop(now + 0.08);
  } catch {
    // ignore audio failures
  }
}
