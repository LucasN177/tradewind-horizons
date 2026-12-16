import { create } from 'zustand';
import type { GameEvent, GameState } from '../core/index.ts';
import type { SaveMeta } from '../persistence/db.ts';
import { DEFAULT_SETTINGS, type Settings } from '../persistence/settings.ts';
import type { OfflineSummary } from '../worker/offline.ts';
import type { Speed } from '../worker/runner.ts';

export type Selection = { kind: 'island'; id: string } | { kind: 'ship'; id: string } | null;

export interface LogEntry {
  id: number;
  event: GameEvent;
  /** Real time (ms) the entry arrived; used to fade it out again. */
  at: number;
}

export interface GameStoreState {
  phase: 'loading' | 'ready' | 'error';
  /** Main menu (game paused in the background) or the running game. */
  screen: 'menu' | 'game';
  /** Whether there is a game worth continuing (an autosave existed or a game was started). */
  hasSave: boolean;
  error: string | null;
  /** Latest snapshot from the simulation worker (read-only for the UI). */
  game: GameState | null;
  speed: Speed;
  log: LogEntry[];
  selection: Selection;
  /** Island the 3D camera is zoomed in on (port view); null = world view. */
  focusIslandId: string | null;
  /** The next tap on the map sets the selected ship's course (for touch screens). */
  plottingCourse: boolean;
  /** Building picker for the selected island (HUD hammer or a free slot in the island panel). */
  buildOpen: boolean;
  saves: SaveMeta[];
  lastSavedAt: number | null;
  /** Whether the browser promised not to evict our storage; null = unknown. */
  persistentStorage: boolean | null;
  updateAvailable: boolean;
  notice: string | null;
  settings: Settings;
  /** Shown once after the app was away for a while. */
  offlineSummary: OfflineSummary | null;
}

export const LOG_LIMIT = 50;

export const useGameStore = create<GameStoreState>(() => ({
  phase: 'loading',
  screen: 'menu',
  hasSave: false,
  error: null,
  game: null,
  speed: 1,
  log: [],
  selection: null,
  focusIslandId: null,
  plottingCourse: false,
  buildOpen: false,
  saves: [],
  lastSavedAt: null,
  persistentStorage: null,
  updateAvailable: false,
  notice: null,
  settings: DEFAULT_SETTINGS,
  offlineSummary: null,
}));
