/// <reference lib="webworker" />
import * as Comlink from 'comlink';
import type { Command, GameState } from '../core/index.ts';
import { definitions } from '../data/index.ts';
import type { Settings } from '../persistence/settings.ts';
import { catchUp, type OfflineSummary } from './offline.ts';
import { SimulationRunner, type Snapshot, type Speed } from './runner.ts';

const UPDATE_INTERVAL_MS = 100;

let runner: SimulationRunner | null = null;
let listener: ((snapshot: Snapshot) => void) | null = null;
let timer: ReturnType<typeof setInterval> | null = null;
let last = performance.now();
let suspended = false;

function loop(): void {
  if (!runner || suspended) return;
  const now = performance.now();
  runner.update(now - last);
  last = now;
  const snapshot = runner.takeSnapshot();
  if (snapshot && listener) listener(snapshot);
}

function requireRunner(): SimulationRunner {
  if (!runner) throw new Error('Simulation not started');
  return runner;
}

const api = {
  start(state: GameState, onSnapshot: (snapshot: Snapshot) => void): void {
    listener = onSnapshot;
    if (runner) {
      runner.replaceState(state);
    } else {
      runner = new SimulationRunner(definitions, state);
    }
    last = performance.now();
    timer ??= setInterval(loop, UPDATE_INTERVAL_MS);
    loop();
  },

  load(state: GameState): void {
    requireRunner().replaceState(state);
    last = performance.now();
    loop();
  },

  send(commands: Command[]): void {
    requireRunner().enqueue(commands);
    loop();
  },

  setSpeed(speed: Speed): void {
    const r = requireRunner();
    r.update(performance.now() - last);
    last = performance.now();
    r.setSpeed(speed);
    loop();
  },

  /** Stops the clock while the app is in the background (time is caught up on resume). */
  suspend(): void {
    if (!runner || suspended) return;
    runner.update(performance.now() - last);
    suspended = true;
  },

  /** Simulates time the app was away, then continues in real time. */
  resume(elapsedMs: number, settings: Settings): OfflineSummary | null {
    const r = requireRunner();
    const result = catchUp(r.current, definitions, elapsedMs, settings);
    if (result.state !== r.current) r.applyCatchUp(result.state, result.events);
    suspended = false;
    last = performance.now();
    loop();
    return result.summary;
  },

  /** Latest state including all commands sent so far (used for saving). */
  getState(): GameState {
    const r = requireRunner();
    r.update(0);
    return r.current;
  },
};

export type SimWorkerApi = typeof api;

Comlink.expose(api);
