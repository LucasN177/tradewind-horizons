import { addMoney, sortedKeys, type SimContext } from '../context.ts';
import type { GameDefinitions } from '../model/definitions.ts';
import type { GameState, IslandState } from '../model/state.ts';
import { canalLine, canalsActive } from './seaPaths.ts';

/**
 * Canals and pilots (world.canals, endless games). A canal is a big building project: it cuts
 * through its island from the harbour side to the back, beside the town, so courses to islands
 * behind it no longer sail round the whole island (seaPaths.ts), and foreign ships pay toll for it
 * every day: the longer the canal, the more. A pilot station makes mooring quicker, halves the demurrage
 * while ships wait for a berth and brings ships through the island's canal faster.
 */

/** Toll per day for every distance unit of canal (cents). */
export const TOLL_PER_CANAL_UNIT = 60;
/** Pilots bring ships through faster, so more of them come: toll in percent. */
export const PILOTED_TOLL_PERCENT = 125;
/** Share of the queue's demurrage charged at an island with pilots (percent). */
export const PILOTED_DEMURRAGE_PERCENT = 50;

/** Keeps island.canal and island.pilotStation in step with the island's buildings. */
export function syncWaterways(state: GameState, defs: GameDefinitions, islandId: string): void {
  const island = state.islands[islandId];
  if (!island) return;
  let canal = false;
  let pilots = false;
  for (const building of Object.values(state.buildings)) {
    if (building.islandId !== islandId) continue;
    const def = defs.buildings[building.type];
    if (def?.canal) canal = true;
    if (def?.pilotStation) pilots = true;
  }
  if (canal) island.canal = true;
  else delete island.canal;
  if (pilots) island.pilotStation = true;
  else delete island.pilotStation;
}

/** Pilots on duty at the island (canals and pilots switched on). */
export function pilotsAt(state: Readonly<GameState>, island: Readonly<IslandState>): boolean {
  return canalsActive(state) && island.pilotStation === true;
}

/** Toll a canal on the island earns per day, with or without pilots (cents). */
export function canalToll(
  state: Readonly<GameState>,
  island: Readonly<IslandState>,
  piloted = island.pilotStation === true,
): number {
  const toll = Math.round(canalLine(state, island).length) * TOLL_PER_CANAL_UNIT;
  return piloted ? Math.round((toll * PILOTED_TOLL_PERCENT) / 100) : toll;
}

/** Books the day's tolls of all canals. */
export function collectTolls(ctx: SimContext): void {
  const { state } = ctx;
  if (!canalsActive(state)) return;
  for (const id of sortedKeys(state.islands)) {
    const island = state.islands[id];
    if (!island?.canal) continue;
    const toll = canalToll(state, island);
    if (toll > 0) addMoney(state, toll, 'tolls');
  }
}
