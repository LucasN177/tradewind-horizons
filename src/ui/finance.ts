import {
  isIncomeCategory,
  type DayLedger,
  type FinanceCategory,
  type FinanceTotals,
  type GameState,
} from '../core/index.ts';

export const categoryText: Record<FinanceCategory, string> = {
  sales: 'Warenverkauf',
  rent: 'Mieten und Gäste',
  fares: 'Fahrgeld',
  salvage: 'Bergung und Treibgut',
  contracts: 'Verträge',
  purchases: 'Wareneinkauf',
  investments: 'Investitionen',
  upkeep: 'Unterhalt',
  fuel: 'Treibstoff',
  port: 'Liegegeld',
  repairs: 'Reparaturen',
  penalties: 'Vertragsstrafen',
  piracy: 'Lösegeld an Piraten',
  assetSales: 'Verkauf von Schiffen und Gebäuden',
  crew: 'Kapitäne',
  refits: 'Nachrüstungen',
  rescue: 'Seenotrettung',
  overhaul: 'Generalüberholungen',
  tolls: 'Kanalmaut',
};

export const categoryIcon: Record<FinanceCategory, string> = {
  sales: '💰',
  rent: '🏘️',
  fares: '🎟️',
  salvage: '⚓',
  contracts: '📜',
  purchases: '🛒',
  investments: '🏗️',
  upkeep: '🧾',
  fuel: '⛽',
  port: '⚓',
  repairs: '🔧',
  penalties: '⚖️',
  piracy: '☠️',
  assetSales: '🏷️',
  crew: '🧑‍✈️',
  refits: '🛠️',
  rescue: '🆘',
  overhaul: '🛠️',
  tolls: '🚧',
};

/** Display order: income first, then running costs, then investments. */
export const CATEGORY_ORDER: readonly FinanceCategory[] = [
  'sales',
  'contracts',
  'rent',
  'fares',
  'salvage',
  'tolls',
  'upkeep',
  'fuel',
  'port',
  'repairs',
  'overhaul',
  'rescue',
  'crew',
  'purchases',
  'penalties',
  'piracy',
  'investments',
  'refits',
  'assetSales',
];

export interface DayResult {
  day: number;
  income: number;
  /** Running costs without investments. */
  expenses: number;
  investments: number;
  /** income − running costs. */
  result: number;
}

export function dayResult(ledger: DayLedger): DayResult {
  let income = 0;
  let expenses = 0;
  for (const [category, amount] of Object.entries(ledger.amounts) as [FinanceCategory, number][]) {
    // Selling ships and buildings is no operating income: it reduces the day's investments.
    if (category === 'assetSales' || category === 'investments') continue;
    if (isIncomeCategory(category)) income += amount;
    else expenses += amount;
  }
  const investments = (ledger.amounts.investments ?? 0) - (ledger.amounts.assetSales ?? 0);
  return { day: ledger.day, income, expenses, investments, result: income - expenses };
}

/** Sums of the given days by category. */
export function sumCategories(
  days: readonly DayLedger[],
): Partial<Record<FinanceCategory, number>> {
  const sums: Partial<Record<FinanceCategory, number>> = {};
  for (const day of days) {
    for (const [category, amount] of Object.entries(day.amounts) as [FinanceCategory, number][]) {
      sums[category] = (sums[category] ?? 0) + amount;
    }
  }
  return sums;
}

export interface EntityRow {
  id: string;
  name: string;
  detail: string;
  totals: FinanceTotals;
  result: number;
}

const result = (t: FinanceTotals) => t.income - t.expenses;

/** Ships (still in the fleet) by operating result, best first. */
export function shipRows(game: GameState, typeName: (type: string) => string): EntityRow[] {
  return Object.values(game.ships)
    .map((ship) => {
      const totals = game.finances.ships[ship.id] ?? { income: 0, expenses: 0 };
      const route = ship.routeId ? game.routes[ship.routeId]?.name : undefined;
      return {
        id: ship.id,
        name: ship.name,
        detail: `${typeName(ship.type)}${route ? ` · ${route}` : ' · ohne Route'}`,
        totals,
        result: result(totals),
      };
    })
    .sort((a, b) => b.result - a.result);
}

export function routeRows(game: GameState): EntityRow[] {
  return Object.values(game.routes)
    .map((route) => {
      const totals = game.finances.routes[route.id] ?? { income: 0, expenses: 0 };
      const ships = Object.values(game.ships).filter((s) => s.routeId === route.id).length;
      return {
        id: route.id,
        name: route.name,
        detail: `${ships} ${ships === 1 ? 'Schiff' : 'Schiffe'}`,
        totals,
        result: result(totals),
      };
    })
    .sort((a, b) => b.result - a.result);
}
