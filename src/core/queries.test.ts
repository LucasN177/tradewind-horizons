import { describe, expect, it } from 'vitest';
import { advance } from './simulation.ts';
import { freeBuildSlots, shipPosition } from './queries.ts';
import { newTestGame, testDefs } from './testing/fixtures.ts';

describe('queries', () => {
  it('interpolates the ship position while sailing', () => {
    let state = newTestGame();
    state.islands.a!.storage.ore = 1;
    const ship = Object.values(state.ships)[0]!;
    state = advance(state, testDefs, 26, [
      {
        type: 'createRoute',
        name: 'r',
        stops: [
          { islandId: 'a', actions: [] },
          { islandId: 'b', actions: [] },
        ],
      },
      { type: 'assignRoute', shipId: ship.id, routeId: `route-${state.nextId}` },
    ]).state;
    // Departed in tick 1, 25 of 50 ticks sailed → halfway between (0,0) and (30,40).
    expect(shipPosition(state, state.ships[ship.id]!)).toEqual({ x: 15, y: 20 });
  });

  it('counts free build slots', () => {
    const state = newTestGame();
    expect(freeBuildSlots(state, state.islands.a!)).toBe(1);
    expect(freeBuildSlots(state, state.islands.b!)).toBe(1);
  });
});
