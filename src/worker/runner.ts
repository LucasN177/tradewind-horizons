import {
  advance,
  type Command,
  type GameDefinitions,
  type GameEvent,
  type GameState,
} from '../core/index.ts';

export const SPEEDS = [0, 1, 2, 5] as const;
export type Speed = (typeof SPEEDS)[number];

/**
 * At 1× one in-game hour passes every 3 real seconds (20 ticks/s), so a day takes 72 s.
 * (Until 0.6.0 it was 24 s per day, which playtesting found far too hectic.)
 */
export const TICKS_PER_SECOND_AT_1X = 20;
/**
 * Upper bound per update, so a long pause of the timer (background tab, sleeping device)
 * does not freeze the page. Real offline catch-up comes in milestone 3.
 */
export const MAX_TICKS_PER_UPDATE = 30 * TICKS_PER_SECOND_AT_1X;

export interface Snapshot {
  readonly state: GameState;
  readonly events: readonly GameEvent[];
  readonly speed: Speed;
}

/** Drives the pure core in real time: speed, fractional ticks and the command queue. */
export class SimulationRunner {
  private state: GameState;
  private speed: Speed = 1;
  private carry = 0;
  private queue: Command[] = [];
  private events: GameEvent[] = [];
  private dirty = true;

  private readonly defs: GameDefinitions;

  constructor(defs: GameDefinitions, state: GameState) {
    this.defs = defs;
    this.state = state;
  }

  get current(): GameState {
    return this.state;
  }

  get currentSpeed(): Speed {
    return this.speed;
  }

  replaceState(state: GameState): void {
    this.state = state;
    this.queue = [];
    this.events = [];
    this.carry = 0;
    this.dirty = true;
  }

  enqueue(commands: readonly Command[]): void {
    this.queue.push(...commands);
  }

  setSpeed(speed: Speed): void {
    this.speed = speed;
    this.carry = 0;
    this.dirty = true;
  }

  /** Replaces the state with a caught-up one and reports its events with the next snapshot. */
  applyCatchUp(state: GameState, events: readonly GameEvent[]): void {
    this.state = state;
    this.events.push(...events);
    this.carry = 0;
    this.dirty = true;
  }

  /** Advances by the real time that has passed. */
  update(elapsedMs: number): void {
    const exact =
      this.carry + (Math.max(0, elapsedMs) / 1000) * this.speed * TICKS_PER_SECOND_AT_1X;
    let ticks = Math.floor(exact + 1e-9); // tolerate float drift (10 × 0.6 = 5.999…)
    if (ticks < 0) ticks = 0;
    this.carry = Math.max(0, exact - ticks);
    if (ticks > MAX_TICKS_PER_UPDATE) {
      ticks = MAX_TICKS_PER_UPDATE;
      this.carry = 0;
    }
    if (ticks === 0 && this.queue.length === 0) return;

    const commands = this.queue;
    this.queue = [];
    const result = advance(this.state, this.defs, ticks, commands);
    this.state = result.state;
    this.events.push(...result.events);
    this.dirty = true;
  }

  /** Returns a snapshot if something changed since the last one, and clears pending events. */
  takeSnapshot(): Snapshot | null {
    if (!this.dirty) return null;
    this.dirty = false;
    const events = this.events;
    this.events = [];
    return { state: this.state, events, speed: this.speed };
  }
}
