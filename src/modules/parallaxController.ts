import { PARALLAX_CONFIG, REDUCED_MOTION_QUERY } from '../config/animation';

/**
 * Lightweight, GPU-composited background parallax controller.
 *
 * - Desktop: responds gently to cursor position (±12px X, ±8px Y),
 *   returning smoothly to center on leave/blur.
 * - Mobile: responds gently to horizontal touch drift (±6px X, 0px Y)
 *   using purely passive listeners so vertical scrolling and taps are untouched.
 * - Battery-safe: runs rAF strictly on demand and stops upon convergence or
 *   when the document is hidden.
 * - Accessible: disabled cleanly under prefers-reduced-motion.
 */
export class ParallaxController {
  private readonly stage: HTMLElement;
  private readonly reducedMotionQuery: MediaQueryList;

  private currentX = 0;
  private currentY = 0;
  private currentScrollY = 0;
  private targetX = 0;
  private targetY = 0;
  private targetScrollY = 0;

  private rafId: number | null = null;
  private lastTimestamp = 0;
  private touchStartX: number | null = null;
  private isEnabled = true;

  private readonly onPointerMove: (e: PointerEvent) => void;
  private readonly onPointerLeave: () => void;
  private readonly onScroll: () => void;
  private readonly onTouchStart: (e: TouchEvent) => void;
  private readonly onTouchMove: (e: TouchEvent) => void;
  private readonly onTouchEnd: () => void;
  private readonly onVisibilityChange: () => void;
  private readonly onReducedMotionChange: (e: MediaQueryListEvent) => void;

  constructor(stage: HTMLElement) {
    this.stage = stage;
    this.reducedMotionQuery = window.matchMedia(REDUCED_MOTION_QUERY);
    this.isEnabled = !this.reducedMotionQuery.matches;

    this.onPointerMove = (e: PointerEvent): void => {
      if (!this.isEnabled || document.hidden || e.pointerType === 'touch') {
        return;
      }

      const width = window.innerWidth || 1;
      const height = window.innerHeight || 1;
      const normX = (e.clientX / width) * 2 - 1;
      const normY = (e.clientY / height) * 2 - 1;

      // Subtle opposite-direction shift for serene painterly depth
      this.targetX = clamp(
        -normX * PARALLAX_CONFIG.desktopMaxX,
        -PARALLAX_CONFIG.desktopMaxX,
        PARALLAX_CONFIG.desktopMaxX,
      );
      this.targetY = clamp(
        -normY * PARALLAX_CONFIG.desktopMaxY,
        -PARALLAX_CONFIG.desktopMaxY,
        PARALLAX_CONFIG.desktopMaxY,
      );
      this.scheduleTick();
    };

    this.onPointerLeave = (): void => {
      this.resetTarget();
    };

    this.onScroll = (): void => {
      if (!this.isEnabled || document.hidden) {
        return;
      }
      this.updateScrollTarget();
      this.scheduleTick();
    };

    this.onTouchStart = (e: TouchEvent): void => {
      if (!this.isEnabled || document.hidden || e.touches.length !== 1) {
        return;
      }
      this.touchStartX = e.touches[0].clientX;
    };

    this.onTouchMove = (e: TouchEvent): void => {
      if (!this.isEnabled || document.hidden || this.touchStartX === null || e.touches.length !== 1) {
        return;
      }
      const deltaX = e.touches[0].clientX - this.touchStartX;
      this.targetX = clamp(
        deltaX * PARALLAX_CONFIG.mobileTouchSensitivity,
        -PARALLAX_CONFIG.mobileMaxX,
        PARALLAX_CONFIG.mobileMaxX,
      );
      this.targetY = PARALLAX_CONFIG.mobileMaxY;
      this.scheduleTick();
    };

    this.onTouchEnd = (): void => {
      this.touchStartX = null;
      this.resetTarget();
    };

    this.onVisibilityChange = (): void => {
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
        this.currentX = 0;
        this.currentY = 0;
        this.currentScrollY = 0;
        this.targetX = 0;
        this.targetY = 0;
        this.targetScrollY = 0;
        this.applyTransform(0, 0);
      } else {
        this.updateScrollTarget();
        this.scheduleTick();
      }
    };

    if (this.isEnabled) {
      this.updateScrollTarget();
      this.currentScrollY = this.targetScrollY;
      this.applyTransform(0, this.currentScrollY);
    }

    this.bindEvents();
  }

  private updateScrollTarget(): void {
    const maxScroll = Math.max(
      document.documentElement.scrollHeight - window.innerHeight,
      0,
    );
    const progress = maxScroll > 0 ? clamp(window.scrollY / maxScroll, 0, 1) : 0;
    const isDesktop = window.innerWidth >= 768;
    const maxShift = isDesktop
      ? PARALLAX_CONFIG.desktopScrollMaxY
      : PARALLAX_CONFIG.mobileScrollMaxY;
    this.targetScrollY = -progress * maxShift;
  }

  private bindEvents(): void {
    window.addEventListener('pointermove', this.onPointerMove, { passive: true });
    document.documentElement.addEventListener('pointerleave', this.onPointerLeave, {
      passive: true,
    });
    window.addEventListener('blur', this.onPointerLeave, { passive: true });
    window.addEventListener('scroll', this.onScroll, { passive: true });

    // Strictly passive touch handlers preserve normal vertical page scrolling and taps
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

  private resetTarget(): void {
    this.targetX = 0;
    this.targetY = 0;
    if (this.isEnabled) {
      this.scheduleTick();
    }
  }

  private needsUpdate(): boolean {
    return (
      Math.abs(this.targetX - this.currentX) > PARALLAX_CONFIG.epsilon ||
      Math.abs(this.targetY - this.currentY) > PARALLAX_CONFIG.epsilon ||
      Math.abs(this.targetScrollY - this.currentScrollY) > PARALLAX_CONFIG.epsilon
    );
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

    // Frame-rate independent exponential smoothing
    const alpha = 1 - Math.pow(1 - PARALLAX_CONFIG.damping, dt / 16.6667);

    this.currentX += (this.targetX - this.currentX) * alpha;
    this.currentY += (this.targetY - this.currentY) * alpha;
    this.currentScrollY += (this.targetScrollY - this.currentScrollY) * alpha;

    if (!this.needsUpdate()) {
      this.currentX = this.targetX;
      this.currentY = this.targetY;
      this.currentScrollY = this.targetScrollY;
      this.applyTransform(this.currentX, this.currentY + this.currentScrollY);
      return;
    }

    this.applyTransform(this.currentX, this.currentY + this.currentScrollY);
    this.rafId = window.requestAnimationFrame(this.tick);
  };

  private applyTransform(x: number, y: number): void {
    this.stage.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0)`;
  }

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
    window.removeEventListener('scroll', this.onScroll);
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
  }
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}
