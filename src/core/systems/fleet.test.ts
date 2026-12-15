import { describe, expect, it } from 'vitest';
import { advance } from '../simulation.ts';
import { newTestGame, testDefs } from '../testing/fixtures.ts';
import type { Command } from '../model/commands.ts';
import type { GameState, ShipState } from '../model/state.ts';
import { distanceBetween, travelTicks } from './fleet.ts';

function theShip(state: GameState): ShipState {
  const ship = Object.values(state.ships)[0];
  if (!ship) throw new Error('no ship');
  return ship;
}

const routeCommands = (state: GameState, routeId: string): Command[] => [
  {
    type: 'createRoute',
    name: 'A → B',
    stops: [
      { islandId: 'a', actions: [{ type: 'load', good: 'ore', amount: 'all' }] },
      { islandId: 'b', actions: [{ type: 'sell', good: 'ore', amount: 'all' }] },
    ],
  },
  { type: 'assignRoute', shipId: theShip(state).id, routeId },
];

describe('fleet', () => {
  it('computes distance and travel time', () => {
    const state = newTestGame();
    const [a, b] = [state.islands.a!, state.islands.b!];
    expect(distanceBetween(a, b)).toBe(50);
    expect(travelTicks(a, b, testDefs.ships.boat!)).toBe(50);
  });

  it('stays docked without a route', () => {
    const { state } = advance(newTestGame(), testDefs, 100);
    expect(theShip(state).location).toEqual({ kind: 'docked', islandId: 'a' });
  });

  it('runs a route: loads, sails, sells and returns', () => {
    let state = newTestGame();
    state.islands.a!.storage.ore = 8;
    const routeId = `route-${state.nextId}`;
    const result = advance(state, testDefs, 1, routeCommands(state, routeId));
    state = result.state;

    // Loaded everything at A and departed in the same tick.
    expect(theShip(state).cargo.ore).toBe(8);
    expect(theShip(state).location.kind).toBe('sailing');
    expect(result.events.map((e) => e.type)).toContain('shipDeparted');

    const moneyBefore = state.money;
    const trip = advance(state, testDefs, 51);
    state = trip.state;
    const sold = trip.events.find((e) => e.type === 'goodsSold');
    expect(sold).toMatchObject({ islandId: 'b', good: 'ore', amount: 8 });
    expect(state.money).toBeGreaterThan(moneyBefore);
    expect(theShip(state).cargo.ore).toBeUndefined();

    // After selling it heads back to A.
    const location = theShip(state).location;
    expect(location.kind === 'sailing' && location.toIslandId).toBe('a');
  });

  it('respects ship capacity and island storage when unloading', () => {
    let state = newTestGame();
    state.islands.a!.storage.ore = 20;
    state.islands.b!.storage.ore = 15; // only 5 free at B
    const routeId = `route-${state.nextId}`;
    state = advance(state, testDefs, 52, [
      {
        type: 'createRoute',
        name: 'Unload',
        stops: [
          { islandId: 'a', actions: [{ type: 'load', good: 'ore', amount: 'all' }] },
          { islandId: 'b', actions: [{ type: 'unload', good: 'ore', amount: 'all' }] },
        ],
      },
      { type: 'assignRoute', shipId: theShip(state).id, routeId },
    ]).state;

    expect(state.islands.b?.storage.ore).toBe(20);
    expect(theShip(state).cargo.ore).toBe(5); // capacity 10, only 5 fitted
  });
});
