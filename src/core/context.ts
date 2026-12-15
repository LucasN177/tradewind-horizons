import type { GameDefinitions } from './model/definitions.ts';
import type { GameEvent, GameEventInput } from './model/events.ts';
import type { GameState } from './model/state.ts';

/** Mutable working context for one simulation run. Only used inside the core. */
export interface SimContext {
  readonly state: GameState;
  readonly defs: GameDefinitions;
  readonly events: GameEvent[];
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
