import type { GameEvent } from '../core/index.ts';

/** Effect sounds the game knows; all are synthesised in engine.ts, no audio files. */
export type SoundName =
  'click' | 'coin' | 'horn' | 'build' | 'warning' | 'success' | 'fanfare' | 'defeat' | 'thunder';

/** Which sound a simulation event makes (null = silent). */
export function soundForEvent(event: GameEvent): SoundName | null {
  switch (event.type) {
    case 'goodsSold':
    case 'faresCollected':
    case 'contractCompleted':
      return 'coin';
    case 'shipDeparted':
    case 'shipCourseSet':
      return 'horn';
    case 'buildingBuilt':
    case 'shipBought':
    case 'portUpgraded':
    case 'islandUnlocked':
      return 'build';
    case 'commandRejected':
    case 'contractFailed':
    case 'bankruptcyWarning':
    case 'shipBrokeDown':
    case 'shipRaided':
    case 'pirateZoneAppeared':
    case 'goodsSpoiled':
    case 'iceWarning':
    case 'hurricaneForecast':
    case 'shipDisabled':
      return 'warning';
    case 'islandDiscovered':
    case 'wreckSalvaged':
    case 'blueprintFound':
    case 'captainPromoted':
    case 'shipOverhauled':
    case 'goalCompleted':
    case 'rankReached':
    case 'islandGrew':
      return 'success';
    case 'gameWon':
      return 'fanfare';
    case 'gameLost':
      return 'defeat';
    case 'stormStarted':
      return 'thunder';
    default:
      return null;
  }
}

/** Minimum gap per sound (ms), so 5× speed does not turn into noise. */
export const SOUND_GAP_MS: Record<SoundName, number> = {
  click: 40,
  coin: 600,
  horn: 12_000,
  build: 300,
  warning: 800,
  success: 1_500,
  fanfare: 5_000,
  defeat: 5_000,
  thunder: 15_000,
};

/** Lets a sound through only if its gap since the last one has passed. */
export class SoundLimiter {
  private readonly last = new Map<SoundName, number>();

  allow(name: SoundName, now: number): boolean {
    const previous = this.last.get(name);
    if (previous !== undefined && now - previous < SOUND_GAP_MS[name]) return false;
    this.last.set(name, now);
    return true;
  }
}

/** Picks at most one sound per kind from a batch of events, in a fixed priority. */
export function soundsForEvents(events: readonly GameEvent[]): SoundName[] {
  const priority: SoundName[] = [
    'fanfare',
    'defeat',
    'success',
    'warning',
    'build',
    'coin',
    'thunder',
    'horn',
  ];
  const found = new Set<SoundName>();
  for (const event of events) {
    const sound = soundForEvent(event);
    if (sound) found.add(sound);
  }
  return priority.filter((s) => found.has(s));
}

/** Volume setting (0–100) to gain, on a curve that sounds even to the ear. */
export function volumeToGain(volume: number): number {
  const v = Math.min(100, Math.max(0, volume)) / 100;
  return v * v;
}

/** D major pentatonic over two octaves (MIDI note numbers) for the generative music. */
export const MUSIC_SCALE = [62, 64, 66, 69, 71, 74, 76, 78, 81, 83] as const;
/** Chord roots (MIDI) of the slow progression D – Bm – G – A. */
export const MUSIC_CHORDS = [
  [50, 57, 62, 66],
  [47, 54, 59, 62],
  [43, 50, 55, 59],
  [45, 52, 57, 61],
] as const;

export function midiToHz(note: number): number {
  return 440 * 2 ** ((note - 69) / 12);
}
