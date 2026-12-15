import type { GameDefinitions } from './model/definitions.ts';
import type { GameEvent, GameEventInput } from './model/events.ts';
import type { GameState } from './model/state.ts';

export interface SimOptions {
  /**
   * No harmful random outcomes (breakdowns, strikes). Used for offline catch-up, so players
   * never lose something they could not react to.
   */
  readonly safeMode: boolean;
  /** Only buildings produce; the clock, ships, markets and contracts stand still. */
  readonly productionOnly: boolean;
}

export const DEFAULT_OPTIONS: SimOptions = { safeMode: false, productionOnly: false };

/** Mutable working context for one simulation run. Only used inside the core. */
export interface SimContext {
  readonly state: GameState;
  readonly defs: GameDefinitions;
  readonly events: GameEvent[];
  readonly options: SimOptions;
}

export function emit(ctx: SimContext, event: GameEventInput): void {
  ctx.events.push({ ...event, tick: ctx.state.tick } as GameEvent);
}

/** Keys in a stable order, so iteration never depends on insertion history. */
export function sortedKeys(record: object): string[] {
  return Object.keys(record).sort();
}

export function nextId(state: GameState, prefix: string): string {
  const id = `${prefix}-${state.nextId}`;
  state.nextId += 1;
  return id;
}

export function addMoney(state: GameState, amount: number): void {
  state.money += amount;
  state.finances.income += amount;
}

export function spendMoney(state: GameState, amount: number): void {
  state.money -= amount;
  state.finances.expenses += amount;
}

/** Removes an entry from a keyed record (state collections are plain objects). */
export function removeKey(record: Record<string, unknown>, key: string): void {
  // eslint-disable-next-line @typescript-eslint/no-dynamic-delete
  delete record[key];
}
