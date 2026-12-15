import type { Command } from '../model/commands.ts';
import type { GameState, RouteStop, ShipState } from '../model/state.ts';
import { advance } from '../simulation.ts';
import { testDefs } from './fixtures.ts';

export function firstShip(state: GameState): ShipState {
  const ship = Object.values(state.ships).sort((a, b) => a.id.localeCompare(b.id))[0];
  if (!ship) throw new Error('no ship');
  return ship;
}

/** Creates a route and assigns it to the given ships (default: first ship), applied in one tick-0 batch. */
export function withRoute(state: GameState, stops: RouteStop[], shipIds?: string[]): GameState {
  const routeId = `route-${state.nextId}`;
  const ids = shipIds ?? [firstShip(state).id];
  const commands: Command[] = [
    { type: 'createRoute', name: 'Test', stops },
    ...ids.map((shipId): Command => ({ type: 'assignRoute', shipId, routeId })),
  ];
  return advance(state, testDefs, 0, commands).state;
}

export const oreAtoB: RouteStop[] = [
  { islandId: 'a', actions: [{ type: 'load', good: 'ore', amount: 'all' }] },
  { islandId: 'b', actions: [{ type: 'unload', good: 'ore', amount: 'all' }] },
];
