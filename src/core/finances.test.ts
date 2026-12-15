import { describe, expect, it } from 'vitest';
import { FINANCE_HISTORY_DAYS } from './context.ts';
import { advance, step } from './simulation.ts';
import { newTestGame, testDefs } from './testing/fixtures.ts';
import { firstShip, oreAtoB, withRoute } from './testing/helpers.ts';
import { TICKS_PER_DAY } from './time.ts';

describe('finances', () => {
  it('books money by day and category', () => {
    const game = newTestGame();
    game.islands.b!.storage.ore = 5;
    const { state } = step(game, testDefs, [
      { type: 'sellGoods', islandId: 'b', good: 'ore', amount: 5 },
      { type: 'buildBuilding', islandId: 'a', buildingType: 'mine' },
    ]);
    const today = state.finances.days.at(-1)!;
    expect(today.day).toBe(0);
    expect(today.amounts.sales).toBeGreaterThan(0);
    expect(today.amounts.investments).toBe(1000);
    expect(state.finances.ships).toEqual({}); // nothing a ship did
  });

  it('books a ship’s fuel, upkeep and sales to the ship and its route', () => {
    const game = newTestGame();
    game.islands.a!.storage.ore = 10;
    const stops = [
      oreAtoB[0]!,
      { islandId: 'b', actions: [{ type: 'sell' as const, good: 'ore', amount: 'all' as const }] },
    ];
    const state = advance(withRoute(game, stops), testDefs, 2 * TICKS_PER_DAY).state;
    const shipId = firstShip(state).id;
    const routeId = firstShip(state).routeId!;
    const ship = state.finances.ships[shipId]!;
    expect(ship.income).toBeGreaterThan(0);
    expect(ship.expenses).toBeGreaterThan(0); // upkeep (and fuel, if any)
    expect(state.finances.routes[routeId]).toEqual(ship);
    const booked = state.finances.days.reduce((sum, d) => sum + (d.amounts.upkeep ?? 0), 0);
    expect(booked).toBeGreaterThan(0);
  });

  it(`keeps only the last ${FINANCE_HISTORY_DAYS} days`, () => {
    const state = advance(newTestGame(), testDefs, 20 * TICKS_PER_DAY).state;
    expect(state.finances.days).toHaveLength(FINANCE_HISTORY_DAYS);
    expect(state.finances.days.at(-1)!.day).toBe(20); // day 20 has just begun (upkeep)
  });
});
