import type { GameDefinitions } from './model/definitions.ts';
import type { GameEvent, GameEventInput } from './model/events.ts';
import type { DayLedger, FinanceCategory, FinanceTotals, GameState } from './model/state.ts';
import { dayOf } from './time.ts';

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

/** Game days kept in the finance history. */
export const FINANCE_HISTORY_DAYS = 14;

const INCOME_CATEGORIES: readonly FinanceCategory[] = [
  'sales',
  'contracts',
  'assetSales',
  'rent',
  'fares',
  'salvage',
  'tolls',
];

export function isIncomeCategory(category: FinanceCategory): boolean {
  return INCOME_CATEGORIES.includes(category);
}

function todayLedger(state: GameState): DayLedger {
  const day = dayOf(state.tick);
  const days = state.finances.days;
  const last = days[days.length - 1];
  if (last?.day === day) return last;
  const ledger: DayLedger = { day, amounts: {} };
  days.push(ledger);
  if (days.length > FINANCE_HISTORY_DAYS) days.splice(0, days.length - FINANCE_HISTORY_DAYS);
  return ledger;
}

function addTotals(
  record: Record<string, FinanceTotals>,
  key: string,
  income: number,
  expenses: number,
): void {
  const totals = (record[key] ??= { income: 0, expenses: 0 });
  totals.income += income;
  totals.expenses += expenses;
}

/** Books money to the day, and to a ship and its current route when given. */
function book(state: GameState, category: FinanceCategory, amount: number, shipId?: string): void {
  const ledger = todayLedger(state);
  ledger.amounts[category] = (ledger.amounts[category] ?? 0) + amount;
  if (category === 'investments' || shipId === undefined) return;
  const income = isIncomeCategory(category) ? amount : 0;
  const expenses = income ? 0 : amount;
  addTotals(state.finances.ships, shipId, income, expenses);
  const routeId = state.ships[shipId]?.routeId;
  if (routeId) addTotals(state.finances.routes, routeId, income, expenses);
}

export function addMoney(
  state: GameState,
  amount: number,
  category: FinanceCategory,
  shipId?: string,
): void {
  state.money += amount;
  state.finances.income += amount;
  book(state, category, amount, shipId);
}

export function spendMoney(
  state: GameState,
  amount: number,
  category: FinanceCategory,
  shipId?: string,
): void {
  state.money -= amount;
  state.finances.expenses += amount;
  book(state, category, amount, shipId);
}

/** Removes an entry from a keyed record (state collections are plain objects). */
export function removeKey(record: Record<string, unknown>, key: string): void {
  // eslint-disable-next-line @typescript-eslint/no-dynamic-delete
  delete record[key];
}
