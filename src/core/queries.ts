import type { GameDefinitions } from './model/definitions.ts';
import type { GameState, IslandState, Position, ShipState } from './model/state.ts';
import { buildingsOnIsland } from './commands.ts';
import { nearbyIsland, positionOf } from './systems/fleet.ts';
import { cargoTotal } from './systems/storage.ts';

/** Read-only helpers for UI and rendering. They never change the state. */

/** Current map position of a ship, interpolated while sailing. */
export function shipPosition(state: Readonly<GameState>, ship: Readonly<ShipState>): Position {
  return positionOf(state, ship);
}

/** Island whose storage the ship can reach right now (docked there or anchored close by). */
export function shipNearbyIsland(
  state: Readonly<GameState>,
  ship: Readonly<ShipState>,
): IslandState | null {
  return nearbyIsland(state, ship);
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
