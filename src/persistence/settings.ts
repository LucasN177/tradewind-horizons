/** Player preferences (not part of the save game). */

/**
 * full: the world keeps running (ships, markets, contracts), harmful random events off ·
 * production: only buildings produce · off: the game pauses while closed
 */
export type OfflineMode = 'full' | 'production' | 'off';
export const OFFLINE_CAPS = [8, 24] as const;
export type OfflineCapHours = (typeof OFFLINE_CAPS)[number];

/** auto: chosen from the device and lowered when frames drop · 2d: the simple map, no WebGL */
export type GraphicsSetting = 'auto' | 'high' | 'medium' | 'low' | '2d';
export const GRAPHICS_SETTINGS: readonly GraphicsSetting[] = [
  'auto',
  'high',
  'medium',
  'low',
  '2d',
];

export interface Settings {
  offlineMode: OfflineMode;
  offlineCapHours: OfflineCapHours;
  graphics: GraphicsSetting;
  /** Show the "first steps" card in tutorial scenarios. */
  showTutorial: boolean;
  /** 0–100 */
  musicVolume: number;
  /** Sea, harbour and effect sounds, 0–100. */
  effectsVolume: number;
  /** Touch screens: turn the map with two fingers (off: two fingers only zoom and move). */
  touchRotate: boolean;
  /** Game version whose "what's new" the player has seen; null = first start. */
  lastSeenVersion: string | null;
}

export const DEFAULT_SETTINGS: Settings = {
  offlineMode: 'full',
  offlineCapHours: 8,
  graphics: 'auto',
  showTutorial: true,
  musicVolume: 40,
  effectsVolume: 70,
  touchRotate: false,
  lastSeenVersion: null,
};

function volume(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.round(Math.min(100, Math.max(0, value)))
    : fallback;
}

/** Accepts stored data of any shape and falls back to defaults for unknown values. */
export function normalizeSettings(value: unknown): Settings {
  const raw = typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : {};
  const mode = raw.offlineMode;
  const cap = raw.offlineCapHours;
  const graphics = raw.graphics;
  return {
    offlineMode:
      mode === 'full' || mode === 'production' || mode === 'off'
        ? mode
        : DEFAULT_SETTINGS.offlineMode,
    offlineCapHours: OFFLINE_CAPS.includes(cap as OfflineCapHours)
      ? (cap as OfflineCapHours)
      : DEFAULT_SETTINGS.offlineCapHours,
    graphics: GRAPHICS_SETTINGS.includes(graphics as GraphicsSetting)
      ? (graphics as GraphicsSetting)
      : DEFAULT_SETTINGS.graphics,
    showTutorial:
      typeof raw.showTutorial === 'boolean' ? raw.showTutorial : DEFAULT_SETTINGS.showTutorial,
    musicVolume: volume(raw.musicVolume, DEFAULT_SETTINGS.musicVolume),
    effectsVolume: volume(raw.effectsVolume, DEFAULT_SETTINGS.effectsVolume),
    touchRotate: raw.touchRotate === true,
    lastSeenVersion: typeof raw.lastSeenVersion === 'string' ? raw.lastSeenVersion : null,
  };
}
