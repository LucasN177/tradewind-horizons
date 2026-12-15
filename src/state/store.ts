import { create } from 'zustand';
import type { GameEvent, GameState } from '../core/index.ts';
import type { SaveMeta } from '../persistence/db.ts';
import type { Speed } from '../worker/runner.ts';

export type Selection = { kind: 'island'; id: string } | { kind: 'ship'; id: string } | null;

export interface LogEntry {
  id: number;
  event: GameEvent;
}

export interface GameStoreState {
  phase: 'loading' | 'ready' | 'error';
  error: string | null;
  /** Latest snapshot from the simulation worker (read-only for the UI). */
  game: GameState | null;
  speed: Speed;
  log: LogEntry[];
  selection: Selection;
  saves: SaveMeta[];
  lastSavedAt: number | null;
  /** Whether the browser promised not to evict our storage; null = unknown. */
  persistentStorage: boolean | null;
  updateAvailable: boolean;
  notice: string | null;
}

export const LOG_LIMIT = 50;

export const useGameStore = create<GameStoreState>(() => ({
  phase: 'loading',
  error: null,
  game: null,
  speed: 1,
  log: [],
  selection: null,
  saves: [],
  lastSavedAt: null,
  persistentStorage: null,
  updateAvailable: false,
  notice: null,
}));
