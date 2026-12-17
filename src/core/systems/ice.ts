import { emit, sortedKeys, type SimContext } from '../context.ts';
import type { GameDefinitions, ShipDef } from '../model/definitions.ts';
import type { GameState, IslandState } from '../model/state.ts';
import { dayOf } from '../time.ts';
import { currentSeason, DAYS_PER_SEASON, seasonOfDay, seasonsActive } from './seasons.ts';

/**
 * Ice in winter (endless games with seasons on; switchable on its own via world.ice):
 * the ports of the northern islands freeze over for the whole winter. Ships can neither leave
 * nor head for a frozen port and wait ("icebound"); ships already at sea still get in.
 * An icebreaker lying at the island keeps its port open, and icebreakers themselves sail
 * through the ice. The main island always stays open (its harbour is kept clear).
 */

/** Islands in this northern share of the map (percent of the north–south extent) freeze. */
export const ICE_NORTH_SHARE_PERCENT = 30;
/** The warning before winter comes this many days ahead. */
export const ICE_WARNING_DAYS = 3;

export function iceActive(state: Readonly<GameState>): boolean {
  return seasonsActive(state) && state.world.ice !== false;
}

/** Whether the island lies in the icy north (the main island never counts). */
export function isNorthern(state: Readonly<GameState>, island: Readonly<IslandState>): boolean {
  if (island.id === state.world.homeIslandId) return false;
  const ys = Object.values(state.islands).map((i) => i.position.y);
  const north = Math.min(...ys);
  const range = Math.max(...ys) - north;
  if (range <= 0) return false;
  return island.position.y <= north + (range * ICE_NORTH_SHARE_PERCENT) / 100;
}

/** Islands whose ports freeze in winter (empty while ice is off). */
export function icyIslands(state: Readonly<GameState>): IslandState[] {
  if (!iceActive(state)) return [];
  return sortedKeys(state.islands)
    .map((id) => state.islands[id])
    .filter((i): i is IslandState => i !== undefined && isNorthern(state, i));
}

export function hasIcebreaker(
  state: Readonly<GameState>,
  defs: GameDefinitions,
  islandId: string,
): boolean {
  return Object.values(state.ships).some(
    (s) =>
      defs.ships[s.type]?.icebreaker === true &&
      s.location.kind === 'docked' &&
      s.location.islandId === islandId,
  );
}

/** Whether the port is iced over right now (northern island, winter, no icebreaker there). */
export function isFrozen(
  state: Readonly<GameState>,
  defs: GameDefinitions,
  island: Readonly<IslandState>,
): boolean {
  return (
    iceActive(state) &&
    currentSeason(state) === 'winter' &&
    isNorthern(state, island) &&
    !hasIcebreaker(state, defs, island.id)
  );
}

/** The frozen port that keeps this ship from sailing between the two islands, if any. */
export function iceBlocking(
  state: Readonly<GameState>,
  defs: GameDefinitions,
  shipDef: ShipDef,
  from: Readonly<IslandState> | null,
  to: Readonly<IslandState> | null,
): IslandState | null {
  if (shipDef.icebreaker) return null;
  if (from && isFrozen(state, defs, from)) return from;
  if (to && isFrozen(state, defs, to)) return to;
  return null;
}

/** Start of day: warn before winter, report frozen and thawed ports. */
export function announceIce(ctx: SimContext): void {
  const { state } = ctx;
  const islands = icyIslands(state).map((i) => i.id);
  if (islands.length === 0) return;
  const day = dayOf(state.tick);
  const season = seasonOfDay(day);
  const dayInSeason = day % DAYS_PER_SEASON;
  if (season === 'autumn' && dayInSeason === DAYS_PER_SEASON - ICE_WARNING_DAYS) {
    emit(ctx, { type: 'iceWarning', islandIds: islands, days: ICE_WARNING_DAYS });
  } else if (season === 'winter' && dayInSeason === 0) {
    emit(ctx, { type: 'portsFrozen', islandIds: islands });
  } else if (season === 'spring' && dayInSeason === 0) {
    emit(ctx, { type: 'portsThawed', islandIds: islands });
  }
}
