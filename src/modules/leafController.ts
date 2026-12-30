import { REDUCED_MOTION_QUERY } from '../config/animation';
import { BREEZE_CONFIG, LEAF_SEEDS, type LeafSeed } from '../config/leaves';
import { createLeafSvg } from './leafShapes';

interface LeafRuntime {
  seed: LeafSeed;
  windEl: HTMLElement;
  fallEl: HTMLElement;
  currentX: number;
  currentY: number;
  targetX: number;
  targetY: number;
  depthFactor: number;
}

/**
 * Lightweight ambient falling-leaf controller.
 *
 * - Mounts reusable SVG leaf nodes once (no continuous DOM creation/deletion).
 * - Continuous curved fall/sway/tumble runs purely on CSS compositor animations.
 * - Theme changes smoothly transition SVG fill/stroke via CSS custom properties
 *   without restarting animations or moving leaf positions.
 * - Minimal on-demand rAF loop handles subtle interactive wind gusts and
 *   gentle nearby cursor air-wake, stopping automatically once settled.
 */
export class LeafController {
  private readonly stage: HTMLElement;
  private readonly reducedMotionQuery: MediaQueryList;
  private readonly leaves: LeafRuntime[] = [];

  private globalWindX = 0;
  private targetWindX = 0;
  private lastPointerX: number | null = null;
  private lastTouchX: number | null = null;
  private pointerX = 0;
  private pointerY = 0;
  private hasPointer = false;
  private lastWakeSampleMs = 0;

  private rafId: number | null = null;
  private lastTimestamp = 0;
  private isEnabled = true;

  private readonly onPointerMove: (e: PointerEvent) => void;
  private readonly onPointerLeave: () => void;
  private readonly onTouchStart: (e: TouchEvent) => void;
  private readonly onTouchMove: (e: TouchEvent) => void;
  private readonly onTouchEnd: () => void;
  private readonly onVisibilityChange: () => void;
  private readonly onReducedMotionChange: (e: MediaQueryListEvent) => void;

  constructor(stage: HTMLElement) {
    this.stage = stage;
    this.reducedMotionQuery = window.matchMedia(REDUCED_MOTION_QUERY);
    this.isEnabled = !this.reducedMotionQuery.matches;

    this.mountLeaves();

    this.onPointerMove = (e: PointerEvent): void => {
      if (!this.isEnabled || document.hidden || e.pointerType === 'touch') {
        return;
      }

      if (this.lastPointerX !== null) {
        const dx = e.clientX - this.lastPointerX;
        this.targetWindX = clamp(
          this.targetWindX + dx * BREEZE_CONFIG.desktopVelocityScale * 0.22,
          -BREEZE_CONFIG.desktopMaxWindX,
          BREEZE_CONFIG.desktopMaxWindX,
        );
      }
      this.lastPointerX = e.clientX;
      this.pointerX = e.clientX;
      this.pointerY = e.clientY;
      this.hasPointer = true;
      this.scheduleTick();
    };

    this.onPointerLeave = (): void => {
      this.lastPointerX = null;
      this.hasPointer = false;
      this.clearTargets();
    };

    this.onTouchStart = (e: TouchEvent): void => {
      if (!this.isEnabled || document.hidden || e.touches.length !== 1) {
        return;
      }
      this.lastTouchX = e.touches[0].clientX;
    };

    this.onTouchMove = (e: TouchEvent): void => {
      if (!this.isEnabled || document.hidden || this.lastTouchX === null || e.touches.length !== 1) {
        return;
      }
      const dx = e.touches[0].clientX - this.lastTouchX;
      this.lastTouchX = e.touches[0].clientX;
      this.targetWindX = clamp(
        this.targetWindX + dx * BREEZE_CONFIG.mobileTouchFactor * 2.2,
        -BREEZE_CONFIG.mobileMaxWindX,
        BREEZE_CONFIG.mobileMaxWindX,
      );
      this.scheduleTick();
    };

    this.onTouchEnd = (): void => {
      this.lastTouchX = null;
    };

    this.onVisibilityChange = (): void => {
      this.stage.classList.toggle('leaf-stage--paused', document.hidden);
      if (document.hidden) {
        this.stopLoop();
      } else if (this.isEnabled && this.needsUpdate()) {
        this.scheduleTick();
      }
    };

    this.onReducedMotionChange = (e: MediaQueryListEvent): void => {
      this.isEnabled = !e.matches;
      if (!this.isEnabled) {
        this.stopLoop();
        this.globalWindX = 0;
        this.targetWindX = 0;
        for (const leaf of this.leaves) {
          leaf.currentX = 0;
          leaf.currentY = 0;
          leaf.targetX = 0;
          leaf.targetY = 0;
          leaf.windEl.style.transform = 'translate3d(0px, 0px, 0px)';
        }
      }
    };

    if (document.hidden) {
      this.stage.classList.add('leaf-stage--paused');
    }

    this.bindEvents();
  }

  private mountLeaves(): void {
    const distantLayer = document.createElement('div');
    distantLayer.className = 'leaf-layer leaf-layer--distant';

    const foregroundLayer = document.createElement('div');
    foregroundLayer.className = 'leaf-layer leaf-layer--foreground';

    for (const seed of LEAF_SEEDS) {
      const windEl = document.createElement('div');
      windEl.className = `leaf__wind leaf--${seed.depth}${seed.desktopOnly ? ' leaf--desktop-only' : ''}`;
      windEl.dataset.leafId = seed.id;
      windEl.dataset.leafTone = String(seed.tone);
      windEl.style.setProperty('--origin-x', `${seed.originX}%`);
      windEl.style.setProperty('--origin-y', `${seed.originY}%`);
      windEl.style.setProperty('--leaf-size', `${seed.sizePx}px`);
      windEl.style.setProperty('--fall-duration', `${seed.fallDurationS}s`);
      windEl.style.setProperty('--fall-delay', `${seed.fallDelayS}s`);
      windEl.style.setProperty('--sway-duration', `${seed.swayDurationS}s`);
      windEl.style.setProperty('--sway-delay', `${seed.swayDelayS}s`);
      windEl.style.setProperty('--drift-mid-x', seed.driftMidX);
      windEl.style.setProperty('--drift-end-x', seed.driftEndX);
      windEl.style.setProperty('--fall-distance-y', seed.fallDistanceY);
      windEl.style.setProperty('--sway-amp', `${seed.swayAmpPx}px`);
      windEl.style.setProperty('--start-rot', `${seed.startRotDeg}deg`);
      windEl.style.setProperty('--spin-mid', `${seed.spinMidDeg}deg`);
      windEl.style.setProperty('--spin-end', `${seed.spinEndDeg}deg`);
      windEl.style.setProperty('--leaf-opacity', String(seed.maxOpacity));

      const fallEl = document.createElement('div');
      fallEl.className = 'leaf__fall';

      const swayEl = document.createElement('div');
      swayEl.className = `leaf__sway leaf__sway--${seed.tumbleVariant}`;
      swayEl.appendChild(createLeafSvg(seed.shapeIndex));

      fallEl.appendChild(swayEl);
      windEl.appendChild(fallEl);

      if (seed.depth === 'distant') {
        distantLayer.appendChild(windEl);
      } else {
        foregroundLayer.appendChild(windEl);
      }

      this.leaves.push({
        seed,
        windEl,
        fallEl,
        currentX: 0,
        currentY: 0,
        targetX: 0,
        targetY: 0,
        depthFactor: seed.depth === 'distant' ? 0.55 : 1.0,
      });
    }

    this.stage.appendChild(distantLayer);
    this.stage.appendChild(foregroundLayer);
  }

  private applyCursorWake(pointerX: number, pointerY: number): void {
    const radius = BREEZE_CONFIG.proximityRadiusPx;
    const maxPush = BREEZE_CONFIG.proximityMaxPushPx;

    for (const leaf of this.leaves) {
      if (leaf.seed.depth !== 'foreground') {
        continue;
      }
      const rect = leaf.fallEl.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) {
        continue;
      }
      const cx = rect.left + rect.width * 0.5;
      const cy = rect.top + rect.height * 0.5;
      const dx = cx - pointerX;
      const dy = cy - pointerY;
      const dist = Math.hypot(dx, dy);

      if (dist > 1 && dist < radius) {
        const strength = Math.pow(1 - dist / radius, 1.6) * maxPush;
        leaf.targetX = (dx / dist) * strength;
        leaf.targetY = (dy / dist) * strength * 0.45;
      } else {
        leaf.targetX = 0;
        leaf.targetY = 0;
      }
    }
  }

  private clearTargets(): void {
    for (const leaf of this.leaves) {
      leaf.targetX = 0;
      leaf.targetY = 0;
    }
    if (this.isEnabled) {
      this.scheduleTick();
    }
  }

  private bindEvents(): void {
    window.addEventListener('pointermove', this.onPointerMove, { passive: true });
    document.documentElement.addEventListener('pointerleave', this.onPointerLeave, {
      passive: true,
    });
    window.addEventListener('blur', this.onPointerLeave, { passive: true });

    // Strictly passive touch listeners preserve native vertical scroll and taps
    window.addEventListener('touchstart', this.onTouchStart, { passive: true });
    window.addEventListener('touchmove', this.onTouchMove, { passive: true });
    window.addEventListener('touchend', this.onTouchEnd, { passive: true });
    window.addEventListener('touchcancel', this.onTouchEnd, { passive: true });

    document.addEventListener('visibilitychange', this.onVisibilityChange);

    if (typeof this.reducedMotionQuery.addEventListener === 'function') {
      this.reducedMotionQuery.addEventListener('change', this.onReducedMotionChange);
    } else {
      this.reducedMotionQuery.addListener(this.onReducedMotionChange);
    }
  }

  private needsUpdate(): boolean {
    if (
      Math.abs(this.targetWindX) > BREEZE_CONFIG.epsilon ||
      Math.abs(this.globalWindX) > BREEZE_CONFIG.epsilon
    ) {
      return true;
    }
    for (const leaf of this.leaves) {
      if (
        Math.abs(leaf.targetX - leaf.currentX) > BREEZE_CONFIG.epsilon ||
        Math.abs(leaf.targetY - leaf.currentY) > BREEZE_CONFIG.epsilon ||
        Math.abs(leaf.currentX) > BREEZE_CONFIG.epsilon ||
        Math.abs(leaf.currentY) > BREEZE_CONFIG.epsilon
      ) {
        return true;
      }
    }
    return false;
  }

  private scheduleTick(): void {
    if (this.rafId !== null || document.hidden || !this.isEnabled) {
      return;
    }
    this.lastTimestamp = performance.now();
    this.rafId = window.requestAnimationFrame(this.tick);
  }

  private readonly tick = (timestamp: number): void => {
    this.rafId = null;
    if (document.hidden || !this.isEnabled) {
      return;
    }

    const dt = Math.min(Math.max(timestamp - this.lastTimestamp, 0), 64);
    this.lastTimestamp = timestamp;
    const frameScale = dt / 16.6667;

    // Sample nearby cursor wake at most ~20 Hz inside rAF (never inside raw pointermove)
    if (this.hasPointer && timestamp - this.lastWakeSampleMs >= 48) {
      this.lastWakeSampleMs = timestamp;
      this.applyCursorWake(this.pointerX, this.pointerY);
    }

    // Gentle passing-gust decay back to natural ambient breeze
    this.targetWindX *= Math.pow(BREEZE_CONFIG.gustDecay, frameScale);
    if (Math.abs(this.targetWindX) < BREEZE_CONFIG.epsilon) {
      this.targetWindX = 0;
    }

    const alpha = 1 - Math.pow(1 - BREEZE_CONFIG.damping, frameScale);
    this.globalWindX += (this.targetWindX - this.globalWindX) * alpha;
    if (Math.abs(this.globalWindX) < BREEZE_CONFIG.epsilon && this.targetWindX === 0) {
      this.globalWindX = 0;
    }

    let stillMoving = this.globalWindX !== 0 || this.targetWindX !== 0;

    for (const leaf of this.leaves) {
      // Gradually relax localized wake when cursor pauses
      leaf.targetX *= Math.pow(0.92, frameScale);
      leaf.targetY *= Math.pow(0.92, frameScale);
      if (Math.abs(leaf.targetX) < BREEZE_CONFIG.epsilon) leaf.targetX = 0;
      if (Math.abs(leaf.targetY) < BREEZE_CONFIG.epsilon) leaf.targetY = 0;

      leaf.currentX += (leaf.targetX - leaf.currentX) * alpha;
      leaf.currentY += (leaf.targetY - leaf.currentY) * alpha;

      const totalX = this.globalWindX * leaf.depthFactor + leaf.currentX;
      const totalY = leaf.currentY;
      const tilt = clamp(totalX * 0.25, -8, 8);

      if (
        Math.abs(totalX) < BREEZE_CONFIG.epsilon &&
        Math.abs(totalY) < BREEZE_CONFIG.epsilon &&
        leaf.targetX === 0 &&
        leaf.targetY === 0
      ) {
        leaf.currentX = 0;
        leaf.currentY = 0;
        leaf.windEl.style.transform = 'translate3d(0px, 0px, 0px)';
      } else {
        leaf.windEl.style.transform = `translate3d(${totalX.toFixed(2)}px, ${totalY.toFixed(2)}px, 0px) rotate(${tilt.toFixed(2)}deg)`;
        stillMoving = true;
      }
    }

    if (stillMoving) {
      this.rafId = window.requestAnimationFrame(this.tick);
    }
  };

  private stopLoop(): void {
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  destroy(): void {
    this.stopLoop();
    window.removeEventListener('pointermove', this.onPointerMove);
    document.documentElement.removeEventListener('pointerleave', this.onPointerLeave);
    window.removeEventListener('blur', this.onPointerLeave);
    window.removeEventListener('touchstart', this.onTouchStart);
    window.removeEventListener('touchmove', this.onTouchMove);
    window.removeEventListener('touchend', this.onTouchEnd);
    window.removeEventListener('touchcancel', this.onTouchEnd);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);

    if (typeof this.reducedMotionQuery.removeEventListener === 'function') {
      this.reducedMotionQuery.removeEventListener('change', this.onReducedMotionChange);
    } else {
      this.reducedMotionQuery.removeListener(this.onReducedMotionChange);
    }

    this.stage.textContent = '';
    this.leaves.length = 0;
  }
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}
