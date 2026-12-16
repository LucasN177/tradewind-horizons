import type { GraphicsSetting } from '../persistence/settings.ts';

export type QualityLevel = 'high' | 'medium' | 'low';

export interface QualityPreset {
  /**
   * Upper bound for the device pixel ratio. Below the screen's own ratio the picture is
   * scaled up and looks blurry (tablets and phones have 2–3), so only "low" gives it up.
   */
  maxDpr: number;
  antialias: boolean;
  shadows: boolean;
  /** Subdivisions of the water plane per side (wave detail). */
  waterSegments: number;
  /** Per-pixel water detail: ripples, sun glints, surf and crest foam. */
  waterDetail: boolean;
  rainDrops: number;
  trees: number;
  /** Segments around an island's terrain mesh. */
  terrainSegments: number;
  /** Gulls circling each island. */
  gulls: number;
}

export const QUALITY_PRESETS: Readonly<Record<QualityLevel, QualityPreset>> = {
  high: {
    maxDpr: 2,
    antialias: true,
    shadows: true,
    waterSegments: 160,
    waterDetail: true,
    rainDrops: 900,
    trees: 9,
    terrainSegments: 96,
    gulls: 4,
  },
  medium: {
    maxDpr: 2,
    antialias: true,
    shadows: false,
    waterSegments: 90,
    waterDetail: true,
    rainDrops: 400,
    trees: 6,
    terrainSegments: 72,
    gulls: 3,
  },
  low: {
    maxDpr: 1.5,
    antialias: false,
    shadows: false,
    waterSegments: 24,
    waterDetail: false,
    rainDrops: 120,
    trees: 3,
    terrainSegments: 44,
    gulls: 0,
  },
};

export const QUALITY_ORDER: readonly QualityLevel[] = ['high', 'medium', 'low'];

export interface DeviceHints {
  cores: number | undefined;
  memoryGb: number | undefined;
  mobile: boolean;
}

/** Starting point for "auto"; the performance monitor lowers it further if frames drop. */
export function detectQuality({ cores, memoryGb, mobile }: DeviceHints): QualityLevel {
  if ((memoryGb !== undefined && memoryGb <= 2) || (cores !== undefined && cores <= 2))
    return 'low';
  if (mobile) return 'medium';
  if ((cores ?? 4) >= 8 && (memoryGb ?? 8) >= 8) return 'high';
  return 'medium';
}

export function lowerQuality(level: QualityLevel): QualityLevel | null {
  const next = QUALITY_ORDER[QUALITY_ORDER.indexOf(level) + 1];
  return next ?? null;
}

/** One step up, but never above what the device was detected to handle. */
export function raiseQuality(level: QualityLevel, ceiling: QualityLevel): QualityLevel | null {
  const index = QUALITY_ORDER.indexOf(level);
  if (index <= QUALITY_ORDER.indexOf(ceiling)) return null;
  return QUALITY_ORDER[index - 1] ?? null;
}

export function initialQuality(
  setting: Exclude<GraphicsSetting, '2d'>,
  hints: DeviceHints,
): QualityLevel {
  return setting === 'auto' ? detectQuality(hints) : setting;
}

export function readDeviceHints(): DeviceHints {
  const nav = navigator as Navigator & { deviceMemory?: number };
  return {
    cores: nav.hardwareConcurrency,
    memoryGb: nav.deviceMemory,
    mobile: window.matchMedia('(pointer: coarse)').matches,
  };
}
