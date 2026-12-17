import { emit, sortedKeys, type SimContext } from '../context.ts';
import type { BuildingDef, GameDefinitions } from '../model/definitions.ts';
import type { BuildingState, GameState, IslandId, IslandState } from '../model/state.ts';

/**
 * Island life: residents, hotels and services.
 *
 * Housing and hotels are ordinary production buildings that consume goods from the island's
 * storage; each finished cycle pays rent and adds prosperity. Prosperity levels give the island
 * an extra build slot and better prices. Market halls add to the prices too, the shipping office
 * is a second shipyard and the design office lowers construction costs.
 *
 * All new island fields are optional, so older games need no migration: missing means zero.
 */

/** Prosperity points needed for each level (index = level). */
export const PROSPERITY_LEVELS: readonly number[] = [0, 100, 300, 700];
/** Per prosperity level: market prices and demand on the island rise by this much (percent). */
export const PRICE_BONUS_PER_LEVEL = 5;
export const DEMAND_BONUS_PER_LEVEL = 10;
/** Extra reputation for a fulfilled contract to an island with a shipping office. */
export const HEADQUARTERS_REPUTATION_BONUS = 2;

export function prosperityLevel(island: Readonly<IslandState>): number {
  return island.prosperityLevel ?? 0;
}

/** Progress towards the next level: points so far, points needed; null at the top level. */
export function prosperityProgress(
  island: Readonly<IslandState>,
): { current: number; next: number } | null {
  const next = PROSPERITY_LEVELS[prosperityLevel(island) + 1];
  return next === undefined ? null : { current: island.prosperity ?? 0, next };
}

function buildingsOn(state: Readonly<GameState>, islandId: IslandId): BuildingState[] {
  return sortedKeys(state.buildings)
    .map((id) => state.buildings[id])
    .filter((b): b is BuildingState => b?.islandId === islandId);
}

export function countOnIsland(
  state: Readonly<GameState>,
  islandId: IslandId,
  type: string,
): number {
  return buildingsOn(state, islandId).filter((b) => b.type === type).length;
}

/** Price and demand bonus of an island in percent: prosperity plus market halls and the like. */
export function islandBonus(
  state: Readonly<GameState>,
  defs: GameDefinitions,
  island: Readonly<IslandState>,
): { price: number; demand: number } {
  const level = prosperityLevel(island);
  let price = level * PRICE_BONUS_PER_LEVEL;
  let demand = level * DEMAND_BONUS_PER_LEVEL;
  for (const building of buildingsOn(state, island.id)) {
    const def = defs.buildings[building.type];
    price += def?.marketBonusPercent ?? 0;
    demand += def?.demandBonusPercent ?? 0;
  }
  return { price, demand };
}

/**
 * Recomputes the island's market prices and demand from their list values and the bonus.
 * List values are taken from the market the first time a bonus is applied.
 */
export function applyIslandBonus(
  state: GameState,
  defs: GameDefinitions,
  island: IslandState,
): void {
  const bonus = islandBonus(state, defs, island);
  for (const good of sortedKeys(island.market)) {
    const market = island.market[good];
    if (!market) continue;
    market.listPrice ??= market.basePrice;
    market.listDemand ??= market.demandPerDay;
    market.basePrice = Math.round((market.listPrice * (100 + bonus.price)) / 100);
    market.demandPerDay = Math.round((market.listDemand * (100 + bonus.demand)) / 100);
  }
}

/** Whether building or selling this building changes the island's market. */
export function affectsMarket(def: BuildingDef): boolean {
  return Boolean(def.marketBonusPercent ?? def.demandBonusPercent);
}

/** Prices of the build slots that can be bought on one island, in order. */
export const LAND_SLOT_PRICES: readonly number[] = [8_000_00, 20_000_00];

export function landPurchaseActive(state: Readonly<GameState>): boolean {
  return state.progress.mode === 'endless' && state.world.landPurchase !== false;
}

/** Price of the next build slot on the island; null when none can be bought there (any more). */
export function buildSlotCost(
  state: Readonly<GameState>,
  island: Readonly<IslandState>,
): number | null {
  if (!landPurchaseActive(state) || !island.unlocked) return null;
  return LAND_SLOT_PRICES[island.boughtSlots ?? 0] ?? null;
}

/** Adds prosperity; each new level brings a build slot and better prices. */
export function addProsperity(ctx: SimContext, island: IslandState, points: number): void {
  island.prosperity = (island.prosperity ?? 0) + points;
  let level = prosperityLevel(island);
  const before = level;
  while (
    level + 1 < PROSPERITY_LEVELS.length &&
    island.prosperity >= (PROSPERITY_LEVELS[level + 1] ?? Infinity)
  ) {
    level += 1;
    island.buildSlots += 1;
    emit(ctx, { type: 'islandGrew', islandId: island.id, level });
  }
  if (level === before) return;
  island.prosperityLevel = level;
  applyIslandBonus(ctx.state, ctx.defs, island);
}

/** Construction discount (percent) from the company's design offices; they do not stack. */
export function constructionDiscount(state: Readonly<GameState>, defs: GameDefinitions): number {
  let best = 0;
  for (const id of sortedKeys(state.buildings)) {
    const building = state.buildings[id];
    if (!building?.active) continue;
    best = Math.max(best, defs.buildings[building.type]?.costDiscountPercent ?? 0);
  }
  return best;
}

/** Price of a building or port upgrade after the design office discount. */
export function constructionCost(
  state: Readonly<GameState>,
  defs: GameDefinitions,
  cost: number,
): number {
  return Math.round((cost * (100 - constructionDiscount(state, defs))) / 100);
}

export function hasHeadquarters(
  state: Readonly<GameState>,
  defs: GameDefinitions,
  islandId: IslandId,
): boolean {
  return buildingsOn(state, islandId).some((b) => defs.buildings[b.type]?.headquarters);
}

/** Whether a shipyard building stands on the island (cheaper repairs). */
export function hasShipyard(
  state: Readonly<GameState>,
  defs: GameDefinitions,
  islandId: IslandId,
): boolean {
  return buildingsOn(state, islandId).some((b) => defs.buildings[b.type]?.shipyard);
}

/** Whether a dry dock stands on the island. */
export function hasDryDock(
  state: Readonly<GameState>,
  defs: GameDefinitions,
  islandId: IslandId,
): boolean {
  return buildingsOn(state, islandId).some((b) => defs.buildings[b.type]?.dryDock);
}

/**
 * Islands where ships can be bought and refitted: the main island first, then those with a
 * shipping office or a shipyard.
 */
export function shipyardIslands(state: Readonly<GameState>, defs: GameDefinitions): IslandId[] {
  const home = state.world.homeIslandId;
  const offices = sortedKeys(state.islands).filter(
    (id) => id !== home && (hasHeadquarters(state, defs, id) || hasShipyard(state, defs, id)),
  );
  return [home, ...offices];
}
