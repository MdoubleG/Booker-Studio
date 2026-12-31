import * as THREE from 'three';

export type WrestlerAnimState =
  | 'idle'
  | 'stance'
  | 'move'
  | 'strike'
  | 'grapple'
  | 'block'
  | 'react'
  | 'knockdown'
  | 'grounded'
  | 'recovery'
  | 'exhausted'
  | 'taunt'
  | 'defeat'
  | 'victory';

export interface RegisteredAnimClip {
  id: string;
  state: WrestlerAnimState;
  label: string;
  clip: THREE.AnimationClip;
  loop?: boolean;
  fadeInSec?: number;
  returnToState?: WrestlerAnimState;
}

export interface WrestlerAnimTransitionOptions {
  crossfadeSec?: number;
  loop?: boolean;
  timeScale?: number;
  forceRestart?: boolean;
}

export interface WrestlerAnimControllerSnapshot {
  activeState: WrestlerAnimState | null;
  activeClipId: string | null;
  activeLabel: string | null;
  clipTime: number;
  clipDuration: number;
  isLooping: boolean;
  transitionCount: number;
  exhaustion: number;
  registeredClipIds: string[];
}

const DEFAULT_FADE_BY_STATE: Record<WrestlerAnimState, number> = {
  idle: 0.35,
  stance: 0.28,
  move: 0.24,
  strike: 0.14,
  grapple: 0.18,
  block: 0.14,
  react: 0.12,
  knockdown: 0.18,
  grounded: 0.24,
  recovery: 0.28,
  exhausted: 0.38,
  taunt: 0.26,
  defeat: 0.26,
  victory: 0.32,
};

const DEFAULT_LOOP_BY_STATE: Record<WrestlerAnimState, boolean> = {
  idle: true,
  stance: true,
  move: true,
  strike: false,
  grapple: true,
  block: false,
  react: false,
  knockdown: false,
  grounded: true,
  recovery: false,
  exhausted: true,
  taunt: false,
  defeat: false,
  victory: true,
};

/**
 * Reusable, character-agnostic Three.js animation state controller for rigged wrestlers.
 * Supports multiple clip variants per semantic wrestling state, smooth crossfades,
 * conflict prevention (stops stale overlapping actions), exhaustion tempo modulation,
 * knockdown-to-recovery protection, and automatic return from one-shot actions.
 */
export class WrestlerAnimationController {
  private readonly mixer: THREE.AnimationMixer;
  private readonly registry = new Map<string, RegisteredAnimClip>();
  private readonly actions = new Map<string, THREE.AnimationAction>();
  private readonly stateVariants = new Map<WrestlerAnimState, string[]>();

  private activeEntry: RegisteredAnimClip | null = null;
  private activeAction: THREE.AnimationAction | null = null;
  private fadingOutAction: THREE.AnimationAction | null = null;
  private activeLooping = true;
  private timeScale = 1.0;
  private exhaustion = 0;
  private transitionCount = 0;
  private stateElapsedSec = 0;
  private pendingAutoReturnState: WrestlerAnimState | null = null;

  constructor(mixer: THREE.AnimationMixer) {
    this.mixer = mixer;
  }

  public registerClip(entry: RegisteredAnimClip): void {
    this.registry.set(entry.id, entry);
    const list = this.stateVariants.get(entry.state) ?? [];
    if (!list.includes(entry.id)) {
      list.push(entry.id);
      this.stateVariants.set(entry.state, list);
    }
    const action = this.mixer.clipAction(entry.clip);
    action.enabled = false;
    action.setEffectiveWeight(0);
    this.actions.set(entry.id, action);
  }

  public getRegisteredClips(): RegisteredAnimClip[] {
    return Array.from(this.registry.values());
  }

  public getClipsForState(state: WrestlerAnimState): RegisteredAnimClip[] {
    const ids = this.stateVariants.get(state) ?? [];
    return ids
      .map((id) => this.registry.get(id))
      .filter((e): e is RegisteredAnimClip => Boolean(e));
  }

  public setTimeScale(scale: number): void {
    this.timeScale = Math.max(0.05, Math.min(4.0, scale));
    this.applyEffectiveTimeScale();
  }

  /**
   * Modulates animation pacing based on match stamina/exhaustion (0 = fresh, 1 = exhausted).
   */
  public setExhaustion(fatigue01: number): void {
    this.exhaustion = Math.max(0, Math.min(1, fatigue01));
    this.applyEffectiveTimeScale();
  }

  private applyEffectiveTimeScale(): void {
    if (!this.activeAction) return;
    const fatigueFactor = 1 - this.exhaustion * 0.22;
    this.activeAction.setEffectiveTimeScale(this.timeScale * fatigueFactor);
  }

  /**
   * Transitions to the first (or indexed) clip registered for a semantic state.
   */
  public playState(
    state: WrestlerAnimState,
    variantIndex = 0,
    options?: WrestlerAnimTransitionOptions
  ): boolean {
    const ids = this.stateVariants.get(state);
    if (!ids || ids.length === 0) return false;
    const pickedId = ids[((variantIndex % ids.length) + ids.length) % ids.length];
    return this.playClip(pickedId, options);
  }

  /**
   * Transitions cleanly to a specific registered clip id, preventing conflicting
   * overlapping animations from piling up on the same AnimationMixer.
   */
  public playClip(clipId: string, options?: WrestlerAnimTransitionOptions): boolean {
    const entry = this.registry.get(clipId);
    const nextAction = this.actions.get(clipId);
    if (!entry || !nextAction) return false;

    const isSameClip = this.activeEntry?.id === clipId && this.activeAction === nextAction;
    if (isSameClip && !options?.forceRestart) {
      if (options?.timeScale !== undefined) {
        this.setTimeScale(options.timeScale);
      }
      if (options?.loop !== undefined) {
        this.activeLooping = options.loop;
        nextAction.loop = options.loop ? THREE.LoopRepeat : THREE.LoopOnce;
        nextAction.clampWhenFinished = !options.loop;
      }
      return true;
    }

    // Context guard: a knocked-down or grounded wrestler must recover before snapping to standing idle/stance/move
    if (
      !options?.forceRestart &&
      (this.activeEntry?.state === 'knockdown' || this.activeEntry?.state === 'grounded') &&
      (entry.state === 'idle' || entry.state === 'stance' || entry.state === 'move' || entry.state === 'exhausted')
    ) {
      const recoveryIds = this.stateVariants.get('recovery');
      if (recoveryIds && recoveryIds.length > 0 && clipId !== recoveryIds[0]) {
        return this.playClip(recoveryIds[0], { ...options, forceRestart: true });
      }
    }

    const fadeSec =
      options?.crossfadeSec ??
      entry.fadeInSec ??
      (this.activeAction ? DEFAULT_FADE_BY_STATE[entry.state] : 0);
    const loop = options?.loop ?? entry.loop ?? DEFAULT_LOOP_BY_STATE[entry.state];
    const nextScale = options?.timeScale ?? this.timeScale;

    // Conflict prevention: ensure at most ONE outgoing action is fading out at any time
    if (this.fadingOutAction && this.fadingOutAction !== nextAction && this.fadingOutAction !== this.activeAction) {
      this.fadingOutAction.stop();
      this.fadingOutAction.enabled = false;
      this.fadingOutAction.setEffectiveWeight(0);
      this.fadingOutAction = null;
    }

    const prevAction = this.activeAction;
    if (!prevAction || fadeSec <= 0 || isSameClip) {
      // Hard cut / restart: stop every other action cleanly
      for (const [id, act] of this.actions.entries()) {
        if (id !== clipId) {
          act.stop();
          act.enabled = false;
          act.setEffectiveWeight(0);
        }
      }
      this.fadingOutAction = null;
    } else {
      // Stop any unrelated third action so only prev -> next blend
      for (const act of this.actions.values()) {
        if (act !== prevAction && act !== nextAction) {
          act.stop();
          act.enabled = false;
          act.setEffectiveWeight(0);
        }
      }
      this.fadingOutAction = prevAction;
    }

    const fatigueFactor = 1 - this.exhaustion * 0.22;
    nextAction.reset();
    nextAction.enabled = true;
    nextAction.loop = loop ? THREE.LoopRepeat : THREE.LoopOnce;
    nextAction.clampWhenFinished = !loop;
    nextAction.setEffectiveTimeScale(nextScale * fatigueFactor);
    nextAction.setEffectiveWeight(1);
    nextAction.play();

    if (prevAction && prevAction !== nextAction && fadeSec > 0) {
      prevAction.crossFadeTo(nextAction, fadeSec, false);
    }

    this.activeEntry = entry;
    this.activeAction = nextAction;
    this.activeLooping = loop;
    this.timeScale = nextScale;
    this.stateElapsedSec = 0;
    this.transitionCount += 1;
    this.pendingAutoReturnState = !loop ? (entry.returnToState ?? null) : null;
    return true;
  }

  public seekTo(timeSec: number): void {
    if (!this.activeAction || !this.activeEntry) return;
    const clamped = Math.max(0, Math.min(timeSec, this.activeEntry.clip.duration));
    for (const act of this.actions.values()) {
      if (act !== this.activeAction) {
        act.stop();
        act.enabled = false;
        act.setEffectiveWeight(0);
      }
    }
    this.fadingOutAction = null;
    this.activeAction.reset();
    this.activeAction.enabled = true;
    this.activeAction.loop = this.activeLooping ? THREE.LoopRepeat : THREE.LoopOnce;
    this.activeAction.clampWhenFinished = !this.activeLooping;
    this.activeAction.setEffectiveTimeScale(this.timeScale * (1 - this.exhaustion * 0.22));
    this.activeAction.setEffectiveWeight(1);
    this.activeAction.play();
    this.activeAction.time = clamped;
    this.mixer.update(0);
  }

  public update(dtSec: number): void {
    const safeDt = Math.max(0, dtSec);
    if (safeDt > 0) {
      this.stateElapsedSec += safeDt;
      this.mixer.update(safeDt);
    }

    // Release finished fading-out action reference once its weight settles to zero
    if (this.fadingOutAction && this.fadingOutAction.getEffectiveWeight() <= 0.001) {
      this.fadingOutAction.stop();
      this.fadingOutAction.enabled = false;
      this.fadingOutAction = null;
    }

    // Auto-return from one-shot clips (e.g. strike / react / knockdown / recovery)
    if (
      this.activeAction &&
      this.activeEntry &&
      !this.activeLooping &&
      this.pendingAutoReturnState
    ) {
      const dur = this.activeEntry.clip.duration;
      if (dur > 0 && this.activeAction.time >= dur - 0.02) {
        const nextState = this.pendingAutoReturnState;
        this.pendingAutoReturnState = null;
        this.playState(nextState, 0, { forceRestart: true });
      }
    }
  }

  public getStateElapsedSec(): number {
    return this.stateElapsedSec;
  }

  public getSnapshot(): WrestlerAnimControllerSnapshot {
    return {
      activeState: this.activeEntry?.state ?? null,
      activeClipId: this.activeEntry?.id ?? null,
      activeLabel: this.activeEntry?.label ?? null,
      clipTime: this.activeAction ? this.activeAction.time : 0,
      clipDuration: this.activeEntry ? this.activeEntry.clip.duration : 0,
      isLooping: this.activeLooping,
      transitionCount: this.transitionCount,
      exhaustion: this.exhaustion,
      registeredClipIds: Array.from(this.registry.keys()),
    };
  }

  public getActiveActionCount(): number {
    let count = 0;
    for (const act of this.actions.values()) {
      if (act.enabled && act.isRunning()) {
        count += 1;
      }
    }
    return count;
  }

  public dispose(): void {
    this.mixer.stopAllAction();
    this.actions.clear();
    this.registry.clear();
    this.stateVariants.clear();
    this.activeEntry = null;
    this.activeAction = null;
    this.fadingOutAction = null;
    this.pendingAutoReturnState = null;
  }
}
