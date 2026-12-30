import { REDUCED_MOTION_QUERY, TRANSITION_CONFIG } from '../config/animation';
import type { Theme, TransitionDirection, ViewportVariant } from '../types/theme';

export interface CelestialTransitionElements {
  dayLayer: HTMLImageElement;
  nightLayer: HTMLImageElement;
  sunSprite: HTMLImageElement;
  moonSprite: HTMLImageElement;
  lightWash: HTMLElement;
  celestialSlot: HTMLElement;
}

interface SpriteTransform {
  x: number;
  y: number;
  scale: number;
  opacity: number;
}

const IDENTITY_TRANSFORM = 'translate3d(0px, 0px, 0px) scale(1)';

/**
 * Exact cubic-bezier(x1, y1, x2, y2) timing solver (zero dependencies).
 * Maps normalized linear time t ∈ [0, 1] → eased progress ∈ [0, 1].
 */
function createCubicBezier(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
): (t: number) => number {
  const sampleX = (u: number): number =>
    ((3 * x1 - 3 * x2 + 1) * u + (3 * x2 - 6 * x1)) * u * u + 3 * x1 * u;
  const sampleY = (u: number): number =>
    ((3 * y1 - 3 * y2 + 1) * u + (3 * y2 - 6 * y1)) * u * u + 3 * y1 * u;
  const sampleDX = (u: number): number =>
    (3 * (3 * x1 - 3 * x2 + 1) * u + 2 * (3 * x2 - 6 * x1)) * u + 3 * x1;

  return (t: number): number => {
    if (t <= 0) return 0;
    if (t >= 1) return 1;

    // Newton-Raphson refinement with bisection safety guard
    let lo = 0;
    let hi = 1;
    let u = t;
    for (let i = 0; i < 6; i++) {
      const err = sampleX(u) - t;
      if (Math.abs(err) < 1e-6) break;
      const dx = sampleDX(u);
      if (Math.abs(dx) < 1e-6) break;
      const next = u - err / dx;
      if (next > lo && next < hi) {
        u = next;
      } else {
        if (err > 0) hi = u;
        else lo = u;
        u = 0.5 * (lo + hi);
      }
    }
    return sampleY(u);
  };
}

function quadBezier(p0: number, pc: number, p1: number, s: number): number {
  const inv = 1 - s;
  return inv * inv * p0 + 2 * inv * s * pc + s * s * p1;
}

function readLiveSpriteState(el: HTMLElement): SpriteTransform {
  const style = window.getComputedStyle(el);
  const opacity = Number.isFinite(parseFloat(style.opacity)) ? parseFloat(style.opacity) : 0;
  let x = 0;
  let y = 0;
  let scale = 1;

  if (style.transform && style.transform !== 'none') {
    const matrix = new DOMMatrixReadOnly(style.transform);
    x = matrix.m41;
    y = matrix.m42;
    const sx = Math.hypot(matrix.m11, matrix.m12);
    scale = sx > 0.05 ? sx : 1;
  }
  return { x, y, scale, opacity };
}

/**
 * Coordinates the slow, cinematic 2800ms day↔night celestial transition on a
 * single synchronized compositor timeline (`document.timeline.currentTime`).
 *
 * Overlapping timeline:
 * - 0–1250ms:    Outgoing celestial body glides along a gentle curved arc behind the hills.
 * - 400–2250ms:  Incoming landscape crossfades over stationary outgoing (no exposure dip!).
 * - 900–1700ms:  Subtle atmospheric dusk/dawn light wash (12% peak, zero flash).
 * - 1150–2800ms: Incoming celestial body emerges on a curved arc and settles smoothly.
 *
 * Landscape plates stay completely stationary. Rapid repeated toggles sample
 * live pixel matrices and smoothly redirect without jumps or duplicate bodies.
 */
export class CelestialTransition {
  private readonly elements: CelestialTransitionElements;
  private readonly reducedMotionQuery: MediaQueryList;
  private readonly ease: (t: number) => number;
  private activeAnimations: Animation[] = [];
  private transitionSeq = 0;
  private isTransitioning = false;
  private currentCommittedTheme: Theme = 'day';
  private cachedSpriteSize = 0;
  private readonly onResize: () => void;

  constructor(elements: CelestialTransitionElements) {
    this.elements = elements;
    this.reducedMotionQuery = window.matchMedia(REDUCED_MOTION_QUERY);
    const [x1, y1, x2, y2] = TRANSITION_CONFIG.easingPoints;
    this.ease = createCubicBezier(x1, y1, x2, y2);
    this.elements.celestialSlot.dataset.celestialMode =
      TRANSITION_CONFIG.hasSeparatedCelestialAssets ? 'isolated-sprites' : 'baked-plates';

    this.onResize = (): void => {
      this.cachedSpriteSize = 0;
    };
    window.addEventListener('resize', this.onResize, { passive: true });
  }

  prefersReducedMotion(): boolean {
    return this.reducedMotionQuery.matches;
  }

  applyInstant(theme: Theme): void {
    this.transitionSeq += 1;
    this.cancelActiveAnimations();
    this.isTransitioning = false;
    this.currentCommittedTheme = theme;
    this.commitFinalState(theme);
  }

  async transitionTo(targetTheme: Theme, variant: ViewportVariant): Promise<boolean> {
    const seq = ++this.transitionSeq;
    const { dayLayer, nightLayer, sunSprite, moonSprite, lightWash } = this.elements;

    // Avoid forced synchronous style/layout on normal clicks — only read live
    // compositor matrices when reversing a transition mid-flight.
    let dayStartOpacity: number;
    let nightStartOpacity: number;
    let sunLive: SpriteTransform;
    let moonLive: SpriteTransform;

    if (this.isTransitioning) {
      dayStartOpacity = parseFloat(window.getComputedStyle(dayLayer).opacity) || 0;
      nightStartOpacity = parseFloat(window.getComputedStyle(nightLayer).opacity) || 0;
      sunLive = readLiveSpriteState(sunSprite);
      moonLive = readLiveSpriteState(moonSprite);
    } else {
      const wasDay = this.currentCommittedTheme === 'day';
      dayStartOpacity = wasDay ? 1 : 0;
      nightStartOpacity = wasDay ? 0 : 1;
      sunLive = { x: 0, y: 0, scale: 1, opacity: wasDay ? 1 : 0 };
      moonLive = { x: 0, y: 0, scale: 1, opacity: wasDay ? 0 : 1 };
    }

    this.cancelActiveAnimations();

    // Respect reduced-motion preference with a clean instant swap
    if (this.prefersReducedMotion() || typeof dayLayer.animate !== 'function') {
      this.isTransitioning = false;
      this.currentCommittedTheme = targetTheme;
      this.commitFinalState(targetTheme);
      return seq === this.transitionSeq;
    }

    const isToNight = targetTheme === 'night';
    const direction: TransitionDirection = isToNight ? 'day-to-night' : 'night-to-day';

    const incomingLayer = isToNight ? nightLayer : dayLayer;
    const outgoingLayer = isToNight ? dayLayer : nightLayer;
    const incomingStart = isToNight ? nightStartOpacity : dayStartOpacity;
    const outgoingStart = isToNight ? dayStartOpacity : nightStartOpacity;

    const outgoingSprite = isToNight ? sunSprite : moonSprite;
    const incomingSprite = isToNight ? moonSprite : sunSprite;
    const outgoingLive = isToNight ? sunLive : moonLive;
    const incomingLive = isToNight ? moonLive : sunLive;

    // Cache rendered sprite width so repeat clicks never trigger layout
    if (this.cachedSpriteSize === 0) {
      const measured = outgoingSprite.getBoundingClientRect().width;
      this.cachedSpriteSize = measured > 0 ? measured : 160;
    }
    const spriteSize = this.cachedSpriteSize;
    const arc = TRANSITION_CONFIG.celestialArc[variant];

    const descentEndX = arc.descentEndX * spriteSize;
    const descentEndY = arc.descentEndY * spriteSize;
    const descentCtrlX = arc.descentControlX * spriteSize;
    const descentCtrlY = arc.descentControlY * spriteSize;

    const ascentStartX = arc.ascentStartX * spriteSize;
    const ascentStartY = arc.ascentStartY * spriteSize;
    const ascentCtrlX = arc.ascentControlX * spriteSize;
    const ascentCtrlY = arc.ascentControlY * spriteSize;

    const {
      durationMs,
      easing,
      lightWashMaxOpacity,
      curveSamples,
      timeline,
    } = TRANSITION_CONFIG;

    const oDescentStart = timeline.outgoingDescentStartMs / durationMs;
    const oDescentEnd = timeline.outgoingDescentEndMs / durationMs;
    const crossStart = timeline.crossfadeStartMs / durationMs;
    const crossEnd = timeline.crossfadeEndMs / durationMs;
    const washStart = timeline.lightWashStartMs / durationMs;
    const washPeak = timeline.lightWashPeakMs / durationMs;
    const washEnd = timeline.lightWashEndMs / durationMs;
    const iAscentStart = timeline.incomingAscentStartMs / durationMs;
    const iAscentEnd = timeline.incomingAscentEndMs / durationMs;

    // Layer order: incoming fades smoothly ON TOP of stationary full-opacity outgoing
    // so mid-transition brightness interpolates cleanly with zero exposure dip.
    incomingLayer.style.zIndex = '2';
    outgoingLayer.style.zIndex = '1';
    incomingLayer.style.opacity = String(incomingStart);
    outgoingLayer.style.opacity = String(Math.max(outgoingStart, 1 - incomingStart));

    outgoingSprite.style.zIndex = '2';
    incomingSprite.style.zIndex = '1';
    lightWash.dataset.direction = direction;

    // 1. Outgoing celestial body curved descent (0–1250ms)
    const outgoingFrames: Keyframe[] = [];
    if (outgoingLive.opacity <= 0.01) {
      outgoingFrames.push(
        {
          transform: `translate3d(${descentEndX.toFixed(2)}px, ${descentEndY.toFixed(2)}px, 0px) scale(0.88)`,
          opacity: 0,
          offset: 0,
        },
        {
          transform: `translate3d(${descentEndX.toFixed(2)}px, ${descentEndY.toFixed(2)}px, 0px) scale(0.88)`,
          opacity: 0,
          offset: 1,
        },
      );
    } else {
      for (let i = 0; i <= curveSamples; i++) {
        const u = i / curveSamples;
        const s = this.ease(u);
        const x = quadBezier(outgoingLive.x, descentCtrlX, descentEndX, s);
        const y = quadBezier(outgoingLive.y, descentCtrlY, descentEndY, s);
        const scale = outgoingLive.scale + (0.88 - outgoingLive.scale) * s;
        // Fade softly into atmospheric horizon haze over the second half of descent
        const fade = u < 0.45 ? 1 : 1 - Math.pow((u - 0.45) / 0.55, 1.5);
        const opacity = outgoingLive.opacity * Math.max(0, fade);
        const offset = oDescentStart + (oDescentEnd - oDescentStart) * u;

        outgoingFrames.push({
          transform: `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0px) scale(${scale.toFixed(4)})`,
          opacity: Number(opacity.toFixed(4)),
          offset,
        });
      }
      outgoingFrames.push({
        transform: `translate3d(${descentEndX.toFixed(2)}px, ${descentEndY.toFixed(2)}px, 0px) scale(0.88)`,
        opacity: 0,
        offset: 1,
      });
    }

    // 2. Incoming celestial body curved ascent (1150–2800ms)
    //    If reversing mid-flight while visible, glide smoothly from its live coordinates.
    const isReversingMidAir = incomingLive.opacity > 0.04;
    const incomingFrames: Keyframe[] = [];

    if (isReversingMidAir) {
      const midCtrlX = incomingLive.x * 0.65 + ascentCtrlX * 0.15;
      const midCtrlY = incomingLive.y * 0.52;
      for (let i = 0; i <= curveSamples; i++) {
        const u = i / curveSamples;
        const s = this.ease(u);
        const x = quadBezier(incomingLive.x, midCtrlX, 0, s);
        const y = quadBezier(incomingLive.y, midCtrlY, 0, s);
        const scale = incomingLive.scale + (1 - incomingLive.scale) * s;
        const opacity = incomingLive.opacity + (1 - incomingLive.opacity) * Math.min(1, s * 1.15);

        incomingFrames.push({
          transform: `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0px) scale(${scale.toFixed(4)})`,
          opacity: Number(opacity.toFixed(4)),
          offset: u,
        });
      }
    } else {
      incomingFrames.push({
        transform: `translate3d(${ascentStartX.toFixed(2)}px, ${ascentStartY.toFixed(2)}px, 0px) scale(0.88)`,
        opacity: 0,
        offset: 0,
      });
      for (let i = 0; i <= curveSamples; i++) {
        const u = i / curveSamples;
        const s = this.ease(u);
        const x = quadBezier(ascentStartX, ascentCtrlX, 0, s);
        const y = quadBezier(ascentStartY, ascentCtrlY, 0, s);
        const scale = 0.88 + (1 - 0.88) * s;
        // Gradually brighten through the misty horizon as the body rises into clear sky
        const riseFade = Math.min(1, Math.pow(u / 0.52, 1.35));
        const offset = iAscentStart + (iAscentEnd - iAscentStart) * u;

        incomingFrames.push({
          transform: `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0px) scale(${scale.toFixed(4)})`,
          opacity: Number(riseFade.toFixed(4)),
          offset,
        });
      }
    }

    // 4. Subtle atmospheric light wash (900–1700ms, opacity-only cosine bell peaking at 12%)
    const washFrames: Keyframe[] = [{ opacity: 0, offset: 0 }];
    const washSteps = 12;
    const peakRatio = (washPeak - washStart) / (washEnd - washStart);
    for (let i = 0; i <= washSteps; i++) {
      const u = i / washSteps;
      const offset = washStart + (washEnd - washStart) * u;
      // Asymmetric smooth bell peaking smoothly near lightWashPeakMs (1300ms)
      const halfPhase = u <= peakRatio ? u / peakRatio : (1 - u) / (1 - peakRatio);
      const bell = 0.5 - 0.5 * Math.cos(Math.PI * Math.max(0, Math.min(1, halfPhase)));
      washFrames.push({
        opacity: Number((lightWashMaxOpacity * bell).toFixed(4)),
        offset,
      });
    }
    washFrames.push({ opacity: 0, offset: 1 });

    // Wait one rAF so html[data-theme] style recalc completes before frame 0 launches
    await new Promise<void>((resolve) => window.requestAnimationFrame(() => resolve()));
    if (seq !== this.transitionSeq) {
      return false;
    }

    // 3. Landscape crossfade (400–2250ms): incoming fades over full-opacity outgoing
    const incomingPlateAnim = incomingLayer.animate(
      [
        { opacity: incomingStart, offset: 0, easing: 'linear' },
        { opacity: incomingStart, offset: crossStart, easing },
        { opacity: 1, offset: crossEnd, easing: 'linear' },
        { opacity: 1, offset: 1 },
      ],
      { duration: durationMs, easing: 'linear', fill: 'forwards' },
    );

    // Keep outgoing steady underneath at opacity 1 (prevents dark fallback bleed-through)
    const outgoingPlateAnim = outgoingLayer.animate(
      [
        { opacity: Math.max(outgoingStart, 1 - incomingStart), offset: 0, easing: 'linear' },
        { opacity: 1, offset: crossStart, easing: 'linear' },
        { opacity: 1, offset: crossEnd, easing: 'linear' },
        { opacity: 0, offset: 1 },
      ],
      { duration: durationMs, easing: 'linear', fill: 'forwards' },
    );

    const outgoingCelestialAnim = outgoingSprite.animate(outgoingFrames, {
      duration: durationMs,
      easing: 'linear',
      fill: 'forwards',
    });

    const incomingCelestialAnim = incomingSprite.animate(incomingFrames, {
      duration: durationMs,
      easing: 'linear',
      fill: 'forwards',
    });

    const washAnim = lightWash.animate(washFrames, {
      duration: durationMs,
      easing: 'linear',
      fill: 'forwards',
    });

    this.activeAnimations = [
      outgoingCelestialAnim,
      incomingCelestialAnim,
      incomingPlateAnim,
      outgoingPlateAnim,
      washAnim,
    ];
    this.isTransitioning = true;

    // Lock all 5 tracks to the EXACT same compositor startTime
    const sharedStart = document.timeline.currentTime;
    if (sharedStart !== null) {
      for (const anim of this.activeAnimations) {
        anim.startTime = sharedStart;
      }
    }

    try {
      await Promise.all(this.activeAnimations.map((anim) => anim.finished));
    } catch {
      return false;
    }

    if (seq !== this.transitionSeq) {
      return false;
    }

    this.isTransitioning = false;
    this.currentCommittedTheme = targetTheme;
    this.commitFinalState(targetTheme);
    this.cancelActiveAnimations();
    return true;
  }

  private commitFinalState(theme: Theme): void {
    const { dayLayer, nightLayer, sunSprite, moonSprite, lightWash } = this.elements;
    const isNight = theme === 'night';

    dayLayer.classList.toggle('bg-scene__layer--active', !isNight);
    nightLayer.classList.toggle('bg-scene__layer--active', isNight);

    dayLayer.style.opacity = isNight ? '0' : '1';
    dayLayer.style.zIndex = isNight ? '1' : '2';

    nightLayer.style.opacity = isNight ? '1' : '0';
    nightLayer.style.zIndex = isNight ? '2' : '1';

    sunSprite.classList.toggle('bg-scene__celestial--active', !isNight);
    moonSprite.classList.toggle('bg-scene__celestial--active', isNight);

    sunSprite.style.opacity = isNight ? '0' : '1';
    sunSprite.style.transform = IDENTITY_TRANSFORM;
    sunSprite.style.zIndex = isNight ? '1' : '2';

    moonSprite.style.opacity = isNight ? '1' : '0';
    moonSprite.style.transform = IDENTITY_TRANSFORM;
    moonSprite.style.zIndex = isNight ? '2' : '1';

    lightWash.style.opacity = '0';
    lightWash.style.transform = IDENTITY_TRANSFORM;
  }

  private cancelActiveAnimations(): void {
    for (const anim of this.activeAnimations) {
      try {
        anim.cancel();
      } catch {
        /* Safe cleanup */
      }
    }
    this.activeAnimations = [];
  }

  destroy(): void {
    this.transitionSeq += 1;
    this.isTransitioning = false;
    window.removeEventListener('resize', this.onResize);
    this.cancelActiveAnimations();
  }
}
