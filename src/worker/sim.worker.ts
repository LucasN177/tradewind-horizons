/// <reference lib="webworker" />
import * as Comlink from 'comlink';
import type { Command, GameState } from '../core/index.ts';
import { definitions } from '../data/index.ts';
import { SimulationRunner, type Snapshot, type Speed } from './runner.ts';

const UPDATE_INTERVAL_MS = 100;

let runner: SimulationRunner | null = null;
let listener: ((snapshot: Snapshot) => void) | null = null;
let timer: ReturnType<typeof setInterval> | null = null;
let last = performance.now();

function loop(): void {
  if (!runner) return;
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

  /** Latest state including all commands sent so far (used for saving). */
  getState(): GameState {
    const r = requireRunner();
    r.update(0);
    return r.current;
  },
};

export type SimWorkerApi = typeof api;

Comlink.expose(api);
