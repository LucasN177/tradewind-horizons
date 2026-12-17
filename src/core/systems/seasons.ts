import { emit, sortedKeys, type SimContext } from '../context.ts';
import type { GameDefinitions, Season, SeasonTable } from '../model/definitions.ts';
import type { GameState, IslandState } from '../model/state.ts';
import { dayOf } from '../time.ts';
import { changeStock } from './storage.ts';

/**
 * Seasons and the cold chain (endless games only, each switchable per game):
 *
 * - Seasons (world.seasons): a year of four seasons. Harvest buildings yield by season
 *   (orchards only in summer and autumn), market demand for some goods follows the season and
 *   storms are more common in autumn and winter.
 * - Spoilage (world.spoilage): refrigerated goods in an island's storage lose a share every day,
 *   unless the island has a cold store. Reefers keep cargo fresh at sea. With seasons on, goods
 *   spoil faster in summer and slower in winter.
 *
 * Offline catch-up (safe mode) never spoils anything.
 */

export const SEASONS: readonly Season[] = ['spring', 'summer', 'autumn', 'winter'];
export const DAYS_PER_SEASON = 10;
export const DAYS_PER_YEAR = DAYS_PER_SEASON * SEASONS.length;

/** Storm chance per season (percent of the island's normal storm risk). */
export const STORM_BY_SEASON: SeasonTable = { spring: 80, summer: 60, autumn: 130, winter: 130 };
/** Spoilage speed per season (percent), with seasons on. */
export const SPOILAGE_BY_SEASON: SeasonTable = {
  spring: 100,
  summer: 150,
  autumn: 100,
  winter: 50,
};

export function seasonsActive(state: Readonly<GameState>): boolean {
  return state.progress.mode === 'endless' && state.world.seasons !== false;
}

export function spoilageActive(state: Readonly<GameState>): boolean {
  return state.progress.mode === 'endless' && state.world.spoilage !== false;
}

export function seasonOfDay(day: number): Season {
  return SEASONS[Math.floor(day / DAYS_PER_SEASON) % SEASONS.length] ?? 'spring';
}

/** The current season, or null while seasons are off. */
export function currentSeason(state: Readonly<GameState>): Season | null {
  return seasonsActive(state) ? seasonOfDay(dayOf(state.tick)) : null;
}

/** Days until the next season starts (1 = it starts tomorrow). */
export function daysLeftInSeason(tick: number): number {
  return DAYS_PER_SEASON - (dayOf(tick) % DAYS_PER_SEASON);
}

/** The season's value from a table in percent; 100 without table or with seasons off. */
export function seasonalPercent(
  state: Readonly<GameState>,
  table: SeasonTable | undefined,
): number {
  const season = currentSeason(state);
  return season && table ? table[season] : 100;
}

export function hasColdStore(
  state: Readonly<GameState>,
  defs: GameDefinitions,
  island: Readonly<IslandState>,
): boolean {
  return Object.values(state.buildings).some(
    (b) => b.islandId === island.id && defs.buildings[b.type]?.coldStorage === true,
  );
}

/** Today's spoilage rate of a good in the island's storage (percent; 0 = keeps). */
export function spoilPercent(
  state: Readonly<GameState>,
  defs: GameDefinitions,
  island: Readonly<IslandState>,
  good: string,
): number {
  const base = defs.goods[good]?.spoilPercentPerDay ?? 0;
  if (base <= 0 || !spoilageActive(state) || hasColdStore(state, defs, island)) return 0;
  return Math.max(1, Math.round((base * seasonalPercent(state, SPOILAGE_BY_SEASON)) / 100));
}

/** Start of day: announce a new season. */
export function announceSeason(ctx: SimContext): void {
  const { state } = ctx;
  if (!seasonsActive(state)) return;
  const day = dayOf(state.tick);
  if (day % DAYS_PER_SEASON === 0) emit(ctx, { type: 'seasonChanged', season: seasonOfDay(day) });
}

/** Start of day: refrigerated goods spoil in storage without a cold store. */
export function spoilGoods(ctx: SimContext): void {
  const { state, defs } = ctx;
  if (ctx.options.safeMode || !spoilageActive(state)) return;
  for (const id of sortedKeys(state.islands)) {
    const island = state.islands[id];
    if (!island) continue;
    const lost: { good: string; amount: number }[] = [];
    for (const good of sortedKeys(island.storage)) {
      const percent = spoilPercent(state, defs, island, good);
      const stock = island.storage[good] ?? 0;
      if (percent <= 0 || stock <= 0) continue;
      const amount = Math.min(stock, Math.ceil((stock * percent) / 100));
      changeStock(island.storage, good, -amount);
      lost.push({ good, amount });
    }
    if (lost.length > 0) emit(ctx, { type: 'goodsSpoiled', islandId: island.id, lost });
  }
}
