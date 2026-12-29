export type LeafDepth = 'distant' | 'foreground';
export type LeafTone = 1 | 2 | 3 | 4 | 5;
export type LeafTumbleVariant = 'a' | 'b' | 'c';

export interface LeafSeed {
  id: string;
  shapeIndex: number;
  tone: LeafTone;
  depth: LeafDepth;
  /** Visible on mobile & desktop when false; desktop-only when true. */
  desktopOnly: boolean;
  /** Starting anchor in viewport percentages (aligned to painted side canopies). */
  originX: number;
  originY: number;
  sizePx: number;
  /** Full curved fall duration (12–22s) — chosen with incommensurate decimals. */
  fallDurationS: number;
  /** Negative delay distributes leaves organically mid-flight on initial load. */
  fallDelayS: number;
  /** Sway/tumble duration (incommensurate with fallDurationS so motion never loops stiffly). */
  swayDurationS: number;
  swayDelayS: number;
  tumbleVariant: LeafTumbleVariant;
  /** Curved horizontal breeze offsets (viewport width units). */
  driftMidX: string;
  driftEndX: string;
  /** Vertical fall distance (viewport height units). */
  fallDistanceY: string;
  /** Side-to-side flutter amplitude (px). */
  swayAmpPx: number;
  /** Base rotation offset (deg) and tumble spin delta (deg). */
  startRotDeg: number;
  spinMidDeg: number;
  spinEndDeg: number;
  maxOpacity: number;
}

/**
 * 8 handcrafted, non-synchronized leaf definitions:
 * - Mobile displays 4 leaves (2 distant + 2 foreground), calm center preserved.
 * - Desktop displays all 8 leaves (3 distant + 5 foreground).
 * Spawns align gently with the left & right painted tree canopies.
 */
export const LEAF_SEEDS: readonly LeafSeed[] = [
  // --- Mobile + Desktop (4 active on mobile) ---
  {
    id: 'leaf-m-left-fg',
    shapeIndex: 0,
    tone: 1,
    depth: 'foreground',
    desktopOnly: false,
    originX: 11,
    originY: 16,
    sizePx: 23,
    fallDurationS: 14.7,
    fallDelayS: -2.4,
    swayDurationS: 5.3,
    swayDelayS: -1.1,
    tumbleVariant: 'a',
    driftMidX: '14vw',
    driftEndX: '24vw',
    fallDistanceY: '96vh',
    swayAmpPx: 28,
    startRotDeg: -18,
    spinMidDeg: 118,
    spinEndDeg: 256,
    maxOpacity: 0.82,
  },
  {
    id: 'leaf-m-right-fg',
    shapeIndex: 2,
    tone: 3,
    depth: 'foreground',
    desktopOnly: false,
    originX: 89,
    originY: 36,
    sizePx: 20,
    fallDurationS: 13.4,
    fallDelayS: -8.9,
    swayDurationS: 4.9,
    swayDelayS: -2.7,
    tumbleVariant: 'b',
    driftMidX: '-12vw',
    driftEndX: '-21vw',
    fallDistanceY: '76vh',
    swayAmpPx: 24,
    startRotDeg: 24,
    spinMidDeg: -102,
    spinEndDeg: -228,
    maxOpacity: 0.78,
  },
  {
    id: 'leaf-m-left-dist',
    shapeIndex: 1,
    tone: 4,
    depth: 'distant',
    desktopOnly: false,
    originX: 20,
    originY: -4,
    sizePx: 14,
    fallDurationS: 20.3,
    fallDelayS: -13.1,
    swayDurationS: 7.1,
    swayDelayS: -3.4,
    tumbleVariant: 'c',
    driftMidX: '9vw',
    driftEndX: '18vw',
    fallDistanceY: '112vh',
    swayAmpPx: 18,
    startRotDeg: 10,
    spinMidDeg: 94,
    spinEndDeg: 196,
    maxOpacity: 0.50,
  },
  {
    id: 'leaf-m-right-dist',
    shapeIndex: 4,
    tone: 5,
    depth: 'distant',
    desktopOnly: false,
    originX: 81,
    originY: -5,
    sizePx: 13,
    fallDurationS: 19.1,
    fallDelayS: -5.6,
    swayDurationS: 6.7,
    swayDelayS: -0.9,
    tumbleVariant: 'a',
    driftMidX: '-10vw',
    driftEndX: '-17vw',
    fallDistanceY: '112vh',
    swayAmpPx: 16,
    startRotDeg: -32,
    spinMidDeg: -116,
    spinEndDeg: -214,
    maxOpacity: 0.46,
  },

  // --- Desktop-only (adds 4 leaves -> 8 total on desktop) ---
  {
    id: 'leaf-d-left-canopy-fg',
    shapeIndex: 3,
    tone: 2,
    depth: 'foreground',
    desktopOnly: true,
    originX: 7,
    originY: 22,
    sizePx: 22,
    fallDurationS: 15.9,
    fallDelayS: -10.8,
    swayDurationS: 5.9,
    swayDelayS: -2.2,
    tumbleVariant: 'c',
    driftMidX: '11vw',
    driftEndX: '20vw',
    fallDistanceY: '88vh',
    swayAmpPx: 26,
    startRotDeg: 14,
    spinMidDeg: 136,
    spinEndDeg: 284,
    maxOpacity: 0.76,
  },
  {
    id: 'leaf-d-right-canopy-fg',
    shapeIndex: 1,
    tone: 4,
    depth: 'foreground',
    desktopOnly: true,
    originX: 93,
    originY: 28,
    sizePx: 21,
    fallDurationS: 16.3,
    fallDelayS: -4.2,
    swayDurationS: 6.1,
    swayDelayS: -4.0,
    tumbleVariant: 'a',
    driftMidX: '-11vw',
    driftEndX: '-19vw',
    fallDistanceY: '84vh',
    swayAmpPx: 22,
    startRotDeg: -26,
    spinMidDeg: -124,
    spinEndDeg: -268,
    maxOpacity: 0.72,
  },
  {
    id: 'leaf-d-left-upper-fg',
    shapeIndex: 4,
    tone: 3,
    depth: 'foreground',
    desktopOnly: true,
    originX: 18,
    originY: 6,
    sizePx: 19,
    fallDurationS: 12.9,
    fallDelayS: -6.7,
    swayDurationS: 4.5,
    swayDelayS: -1.8,
    tumbleVariant: 'b',
    driftMidX: '8vw',
    driftEndX: '15vw',
    fallDistanceY: '104vh',
    swayAmpPx: 30,
    startRotDeg: 38,
    spinMidDeg: 148,
    spinEndDeg: 292,
    maxOpacity: 0.70,
  },
  {
    id: 'leaf-d-right-upper-dist',
    shapeIndex: 0,
    tone: 1,
    depth: 'distant',
    desktopOnly: true,
    originX: 77,
    originY: -4,
    sizePx: 15,
    fallDurationS: 21.4,
    fallDelayS: -16.3,
    swayDurationS: 7.7,
    swayDelayS: -3.1,
    tumbleVariant: 'b',
    driftMidX: '-7vw',
    driftEndX: '-13vw',
    fallDistanceY: '112vh',
    swayAmpPx: 15,
    startRotDeg: -12,
    spinMidDeg: -96,
    spinEndDeg: -188,
    maxOpacity: 0.44,
  },
];

export const BREEZE_CONFIG = {
  /** Subtle ambient global wind shift induced by pointer/touch horizontal motion. */
  desktopMaxWindX: 26,
  desktopVelocityScale: 0.75,
  mobileMaxWindX: 18,
  mobileTouchFactor: 0.09,
  /** Soft localized wake when desktop cursor passes near a foreground leaf. */
  proximityRadiusPx: 175,
  proximityMaxPushPx: 18,
  /** Natural gust decay & damping factors per 16.67ms frame. */
  gustDecay: 0.94,
  damping: 0.07,
  epsilon: 0.08,
} as const;
