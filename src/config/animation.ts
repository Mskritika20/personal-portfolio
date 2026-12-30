/**
 * Centralized Phase 1 configuration for theming, responsive breakpoints,
 * coordinated 2800ms curved celestial arc choreography, parallax, and preloading.
 */

export const THEME_CONFIG = {
  storageKey: 'kritika-portfolio-theme',
  dayStartHour: 6,
  nightStartHour: 19,
  themeColors: {
    day: '#f5e5d8',
    night: '#1b213d',
  },
} as const;

/**
 * Aspect-ratio driven selection keeps side foliage visible on portrait phones
 * AND portrait tablets (e.g. 768x1024), while using 16:9 art on landscape viewports.
 */
export const MOBILE_MEDIA_QUERY = '(max-aspect-ratio: 1/1)';

export const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

export interface ArcCurveConfig {
  /** Control point multiplier (in sprite widths) for outgoing descent bow. */
  descentControlX: number;
  descentControlY: number;
  /** End point multiplier (in sprite widths) behind the distant ridge. */
  descentEndX: number;
  descentEndY: number;
  /** Horizon emergence start multiplier (in sprite widths) behind the ridge. */
  ascentStartX: number;
  ascentStartY: number;
  /** Control point multiplier (in sprite widths) for incoming gentle rising arc. */
  ascentControlX: number;
  ascentControlY: number;
}

export const TRANSITION_CONFIG = {
  /** Slow, cinematic total transition duration (~2.8s). */
  durationMs: 2800,
  /** Smooth editorial cubic-bezier easing curve (acceleration & gradual settle). */
  easing: 'cubic-bezier(0.45, 0, 0.25, 1)',
  easingPoints: [0.45, 0, 0.25, 1] as const,
  /** Subtle atmospheric light-wash peak opacity (strictly within 8–15%). */
  lightWashMaxOpacity: 0.12,
  /** Exact overlapping millisecond schedule within [0, 2800]. */
  timeline: {
    outgoingDescentStartMs: 0,
    outgoingDescentEndMs: 1250,
    crossfadeStartMs: 400,
    crossfadeEndMs: 2250,
    lightWashStartMs: 900,
    lightWashPeakMs: 1300,
    lightWashEndMs: 1700,
    incomingAscentStartMs: 1150,
    incomingAscentEndMs: 2800,
  },
  /** Keyframe sample count along the quadratic Bezier curve for silky motion. */
  curveSamples: 22,
  /** Subtle curved arc geometry scaled by each sprite's rendered width. */
  celestialArc: {
    desktop: {
      descentControlX: -0.36,
      descentControlY: 1.05,
      descentEndX: -0.18,
      descentEndY: 2.55,
      ascentStartX: 0.18,
      ascentStartY: 2.55,
      ascentControlX: 0.32,
      ascentControlY: 1.0,
    },
    mobile: {
      descentControlX: -0.32,
      descentControlY: 1.75,
      descentEndX: -0.16,
      descentEndY: 4.1,
      ascentStartX: 0.16,
      ascentStartY: 4.1,
      ascentControlX: 0.28,
      ascentControlY: 1.65,
    },
  } satisfies Record<'desktop' | 'mobile', ArcCurveConfig>,
  /** Isolated clean sky plates + transparent painted sun/moon sprites are active. */
  hasSeparatedCelestialAssets: true,
} as const;

export const PARALLAX_CONFIG = {
  desktopMaxX: 12,
  desktopMaxY: 8,
  mobileMaxX: 6,
  mobileMaxY: 0,
  desktopScrollMaxY: 12,
  mobileScrollMaxY: 8,
  /** Exponential damping factor per 16.67ms frame. */
  damping: 0.085,
  /** Horizontal pixel delta sensitivity for passive mobile touch drift. */
  mobileTouchSensitivity: 0.045,
  /** Convergence threshold (px) below which the rAF loop stops cleanly. */
  epsilon: 0.05,
} as const;

export const PRELOAD_CONFIG = {
  /** Wait past initial critical paint/TTI window before quietly fetching alternate theme. */
  settleDelayMs: 900,
  idleTimeoutMs: 1200,
  fallbackDelayMs: 500,
} as const;
