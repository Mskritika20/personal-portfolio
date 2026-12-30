import { REDUCED_MOTION_QUERY } from '../config/animation';

const WHEEL_RESPONSE_RATE = 11.5;
const ANCHOR_DURATION_MS = 620;
const SNAP_EPSILON_PX = 0.4;

/**
 * Zero-dependency buttery smooth scroll controller:
 * - Activates inertial wheel scrolling strictly on fine-pointer desktop devices
 *   when prefers-reduced-motion is off, keeping mobile touch momentum 100% native.
 * - Preserves pinch-to-zoom, horizontal inner scrollers (e.g. GitHub heatmap),
 *   and vertical scrollable containers.
 * - Immediately yields to native scrollbar dragging, keyboard scrolling, or jumps.
 * - Provides a silky 620ms quartic ease-out programmatic glide for dock/anchor links.
 */
export class SmoothScrollController {
  private readonly reducedMotionQuery: MediaQueryList;
  private readonly finePointerQuery: MediaQueryList;

  private isWheelActive = false;
  private lastWrittenY = 0;
  private prevWrittenY = 0;
  private internalUntil = 0;

  private currentY = 0;
  private targetY = 0;
  private rafId: number | null = null;
  private lastTimestamp = 0;

  // Programmatic anchor glide state
  private glideStartY = 0;
  private glideTargetY = 0;
  private glideStartTime = 0;
  private isGliding = false;

  private readonly onWheel: (e: WheelEvent) => void;
  private readonly onNativeScroll: () => void;
  private readonly onResize: () => void;
  private readonly onVisibilityChange: () => void;
  private readonly onMediaChange: () => void;

  constructor() {
    this.reducedMotionQuery = window.matchMedia(REDUCED_MOTION_QUERY);
    this.finePointerQuery = window.matchMedia('(pointer: fine)');

    this.currentY = window.scrollY;
    this.targetY = window.scrollY;
    this.lastWrittenY = this.currentY;
    this.prevWrittenY = this.currentY;

    this.onWheel = (e: WheelEvent): void => {
      if (!this.isWheelActive || e.ctrlKey || e.metaKey || e.defaultPrevented) {
        return;
      }

      if (this.shouldYieldToNestedScroller(e)) {
        return;
      }

      const deltaY = normalizeWheelDeltaY(e);
      if (deltaY === 0) {
        return;
      }

      e.preventDefault();

      if (this.isGliding) {
        this.isGliding = false;
        this.currentY = window.scrollY;
        this.targetY = this.currentY;
      }

      const maxScroll = getMaxScrollY();
      this.targetY = clamp(this.targetY + deltaY, 0, maxScroll);
      this.scheduleTick();
    };

    this.onNativeScroll = (): void => {
      const y = window.scrollY;
      if (performance.now() < this.internalUntil) {
        const minExpected = Math.min(this.prevWrittenY, this.lastWrittenY) - 2;
        const maxExpected = Math.max(this.prevWrittenY, this.lastWrittenY) + 2;
        if (y >= minExpected && y <= maxExpected) {
          return;
        }
      }
      // Yield cleanly to scrollbar drags, Space/PageDown, Find-in-page, or anchor jumps
      this.stopLoop();
      this.isGliding = false;
      this.currentY = y;
      this.targetY = y;
    };

    this.onResize = (): void => {
      const maxScroll = getMaxScrollY();
      this.targetY = clamp(this.targetY, 0, maxScroll);
      this.currentY = clamp(this.currentY, 0, maxScroll);
    };

    this.onVisibilityChange = (): void => {
      if (document.hidden) {
        this.stopLoop();
        this.isGliding = false;
        this.currentY = window.scrollY;
        this.targetY = window.scrollY;
      }
    };

    this.onMediaChange = (): void => {
      this.syncActiveMode();
    };

    this.syncActiveMode();
    this.bindEvents();
  }

  scrollToTop(): void {
    this.scrollToY(0);
  }

  scrollToElement(el: HTMLElement): void {
    const rect = el.getBoundingClientRect();
    const scrollMarginTop = parseFloat(window.getComputedStyle(el).scrollMarginTop) || 0;
    const dest = rect.top + window.scrollY - scrollMarginTop;
    this.scrollToY(dest);
  }

  private scrollToY(destinationY: number): void {
    const maxScroll = getMaxScrollY();
    const clampedDest = clamp(destinationY, 0, maxScroll);

    if (this.reducedMotionQuery.matches) {
      this.stopLoop();
      this.isGliding = false;
      this.performScroll(clampedDest);
      this.currentY = clampedDest;
      this.targetY = clampedDest;
      return;
    }

    this.glideStartY = window.scrollY;
    this.glideTargetY = clampedDest;
    this.glideStartTime = performance.now();
    this.currentY = this.glideStartY;
    this.targetY = clampedDest;

    if (Math.abs(this.glideTargetY - this.glideStartY) < SNAP_EPSILON_PX) {
      return;
    }

    this.isGliding = true;
    this.scheduleTick();
  }

  private syncActiveMode(): void {
    const shouldEnable =
      !this.reducedMotionQuery.matches && this.finePointerQuery.matches;

    this.isWheelActive = shouldEnable;
    document.documentElement.classList.toggle('has-smooth-scroll', shouldEnable);

    if (!shouldEnable) {
      this.stopLoop();
      this.isGliding = false;
      this.currentY = window.scrollY;
      this.targetY = window.scrollY;
    }
  }

  private shouldYieldToNestedScroller(event: WheelEvent): boolean {
    const preferHorizontal = Math.abs(event.deltaX) > Math.abs(event.deltaY);
    let node = event.target instanceof HTMLElement ? event.target : null;

    while (node && node !== document.body && node !== document.documentElement) {
      const style = window.getComputedStyle(node);

      if (preferHorizontal) {
        const canScrollX =
          (style.overflowX === 'auto' || style.overflowX === 'scroll') &&
          node.scrollWidth > node.clientWidth + 1;
        if (canScrollX) {
          return true;
        }
      } else {
        const canScrollY =
          (style.overflowY === 'auto' || style.overflowY === 'scroll') &&
          node.scrollHeight > node.clientHeight + 1;
        if (canScrollY) {
          const atTop = node.scrollTop <= 0;
          const atBottom = node.scrollTop + node.clientHeight >= node.scrollHeight - 1;
          if ((event.deltaY < 0 && !atTop) || (event.deltaY > 0 && !atBottom)) {
            return true;
          }
        }
      }

      node = node.parentElement;
    }

    return false;
  }

  private scheduleTick(): void {
    if (this.rafId !== null || document.hidden) {
      return;
    }
    this.lastTimestamp = performance.now();
    this.rafId = window.requestAnimationFrame(this.tick);
  }

  private readonly tick = (timestamp: number): void => {
    this.rafId = null;
    if (document.hidden) {
      return;
    }

    if (this.isGliding) {
      const elapsed = Math.max(timestamp - this.glideStartTime, 0);
      const t = clamp(elapsed / ANCHOR_DURATION_MS, 0, 1);
      const eased = 1 - Math.pow(1 - t, 4);
      const nextY = this.glideStartY + (this.glideTargetY - this.glideStartY) * eased;

      this.currentY = nextY;
      this.performScroll(nextY);

      if (t >= 1) {
        this.isGliding = false;
        this.currentY = this.glideTargetY;
        this.targetY = this.glideTargetY;
        return;
      }

      this.rafId = window.requestAnimationFrame(this.tick);
      return;
    }

    const dtSeconds = clamp((timestamp - this.lastTimestamp) / 1000, 0, 0.064);
    this.lastTimestamp = timestamp;

    const alpha = 1 - Math.exp(-WHEEL_RESPONSE_RATE * dtSeconds);
    this.currentY += (this.targetY - this.currentY) * alpha;

    if (Math.abs(this.targetY - this.currentY) < SNAP_EPSILON_PX) {
      this.currentY = this.targetY;
      this.performScroll(this.targetY);
      return;
    }

    this.performScroll(this.currentY);
    this.rafId = window.requestAnimationFrame(this.tick);
  };

  private performScroll(y: number): void {
    this.prevWrittenY = this.lastWrittenY;
    this.lastWrittenY = y;
    this.internalUntil = performance.now() + 140;
    window.scrollTo(0, y);
  }

  private stopLoop(): void {
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  private bindEvents(): void {
    window.addEventListener('wheel', this.onWheel, { passive: false });
    window.addEventListener('scroll', this.onNativeScroll, { passive: true });
    window.addEventListener('resize', this.onResize, { passive: true });
    document.addEventListener('visibilitychange', this.onVisibilityChange);

    if (typeof this.reducedMotionQuery.addEventListener === 'function') {
      this.reducedMotionQuery.addEventListener('change', this.onMediaChange);
    } else {
      this.reducedMotionQuery.addListener(this.onMediaChange);
    }

    if (typeof this.finePointerQuery.addEventListener === 'function') {
      this.finePointerQuery.addEventListener('change', this.onMediaChange);
    } else {
      this.finePointerQuery.addListener(this.onMediaChange);
    }
  }

  destroy(): void {
    this.stopLoop();
    this.isGliding = false;
    document.documentElement.classList.remove('has-smooth-scroll');
    window.removeEventListener('wheel', this.onWheel);
    window.removeEventListener('scroll', this.onNativeScroll);
    window.removeEventListener('resize', this.onResize);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);

    if (typeof this.reducedMotionQuery.removeEventListener === 'function') {
      this.reducedMotionQuery.removeEventListener('change', this.onMediaChange);
    } else {
      this.reducedMotionQuery.removeListener(this.onMediaChange);
    }

    if (typeof this.finePointerQuery.removeEventListener === 'function') {
      this.finePointerQuery.removeEventListener('change', this.onMediaChange);
    } else {
      this.finePointerQuery.removeListener(this.onMediaChange);
    }
  }
}

function getMaxScrollY(): number {
  return Math.max(document.documentElement.scrollHeight - window.innerHeight, 0);
}

function normalizeWheelDeltaY(event: WheelEvent): number {
  if (event.deltaMode === WheelEvent.DOM_DELTA_LINE) {
    return event.deltaY * 32;
  }
  if (event.deltaMode === WheelEvent.DOM_DELTA_PAGE) {
    return event.deltaY * window.innerHeight * 0.85;
  }
  return event.deltaY;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}
