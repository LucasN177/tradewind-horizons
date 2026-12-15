import * as Comlink from 'comlink';
import type { Command, GameState } from '../core/index.ts';
import type { Snapshot, Speed } from './runner.ts';
import type { SimWorkerApi } from './sim.worker.ts';

/** Main-thread handle to the simulation worker. */
export interface SimulationClient {
  start(state: GameState, onSnapshot: (snapshot: Snapshot) => void): Promise<void>;
  load(state: GameState): Promise<void>;
  send(commands: Command[]): Promise<void>;
  setSpeed(speed: Speed): Promise<void>;
  getState(): Promise<GameState>;
}

export function createSimulationClient(): SimulationClient {
  const worker = new Worker(new URL('./sim.worker.ts', import.meta.url), { type: 'module' });
  const remote = Comlink.wrap<SimWorkerApi>(worker);
  return {
    start: (state, onSnapshot) => remote.start(state, Comlink.proxy(onSnapshot)),
    load: (state) => remote.load(state),
    send: (commands) => remote.send(commands),
    setSpeed: (speed) => remote.setSpeed(speed),
    getState: () => remote.getState(),
  };
}
