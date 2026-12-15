import type { GameDefinitions } from './model/definitions.ts';
import type { GameState, IslandState, Position, ShipState } from './model/state.ts';
import { buildingsOnIsland } from './commands.ts';
import { cargoTotal } from './systems/storage.ts';

/** Read-only helpers for UI and rendering. They never change the state. */

/** Current map position of a ship, interpolated while sailing. */
export function shipPosition(state: Readonly<GameState>, ship: Readonly<ShipState>): Position {
  const location = ship.location;
  if (location.kind === 'docked') {
    return state.islands[location.islandId]?.position ?? { x: 0, y: 0 };
  }
  const from = state.islands[location.fromIslandId]?.position ?? { x: 0, y: 0 };
  const to = state.islands[location.toIslandId]?.position ?? from;
  const t = location.totalTicks > 0 ? location.elapsedTicks / location.totalTicks : 1;
  return { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t };
}

export function freeBuildSlots(state: Readonly<GameState>, island: Readonly<IslandState>): number {
  return Math.max(0, island.buildSlots - buildingsOnIsland(state as GameState, island.id));
}

export function shipCargoTotal(ship: Readonly<ShipState>): number {
  return cargoTotal(ship as ShipState);
}

export function shipCapacity(defs: GameDefinitions, ship: Readonly<ShipState>): number {
  return defs.ships[ship.type]?.capacity ?? 0;
}
