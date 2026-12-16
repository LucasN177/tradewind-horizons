import { describe, expect, it } from 'vitest';
import type { GameDefinitions } from '../model/definitions.ts';
import { advance, step } from '../simulation.ts';
import { newTestGame, testDefs } from '../testing/fixtures.ts';
import { firstShip, oreAtoB, withRoute } from '../testing/helpers.ts';
import { TICKS_PER_DAY } from '../time.ts';
import { breakdownChance } from './fleet.ts';

const fuelDefs: GameDefinitions = {
  ...testDefs,
  ships: { boat: { ...testDefs.ships.boat!, fuelPerDay: 1440, wearPerDay: 1440 } },
};

describe('fuel and condition', () => {
  it('charges fuel at departure and wears the ship', () => {
    const game = newTestGame();
    const before = game.money;
    const result = advance(withRoute(game, oreAtoB), fuelDefs, 1);
    // 50 ticks at 1440 units/day → 50 units × 100 cents
    expect(result.events.find((e) => e.type === 'shipDeparted')).toMatchObject({ fuelCost: 5000 });
    expect(result.state.money).toBe(before - 5000);
    expect(firstShip(result.state).condition).toBe(50);
  });

  it('makes breakdowns more likely the worse the condition', () => {
    expect(breakdownChance(100)).toBe(0);
    expect(breakdownChance(50)).toBe(0);
    expect(breakdownChance(20)).toBe(30);
    expect(breakdownChance(0)).toBe(50);
  });

  it('breaks down sometimes at zero condition, never in safe mode', () => {
    let breakdowns = 0;
    let safeBreakdowns = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const game = newTestGame(seed);
      game.ships[firstShip(game).id]!.condition = 0;
      const routed = withRoute(game, oreAtoB);
      if (advance(routed, testDefs, 1).events.some((e) => e.type === 'shipBrokeDown')) breakdowns++;
      if (
        advance(routed, testDefs, 1, [], { safeMode: true }).events.some(
          (e) => e.type === 'shipBrokeDown',
        )
      ) {
        safeBreakdowns++;
      }
    }
    expect(breakdowns).toBeGreaterThan(5);
    expect(safeBreakdowns).toBe(0);
  });

  it('repairs a docked ship for money', () => {
    const game = newTestGame();
    game.ships[firstShip(game).id]!.condition = 40;
    const { state, events } = step(game, testDefs, [
      { type: 'repairShip', shipId: firstShip(game).id },
    ]);
    expect(firstShip(state).condition).toBe(100);
    expect(events[0]).toMatchObject({ type: 'shipRepaired', cost: 600 });

    const again = step(state, testDefs, [{ type: 'repairShip', shipId: firstShip(state).id }]);
    expect(again.events[0]).toMatchObject({ reason: 'nothing_to_repair' });
  });

  it('auto-repairs a docked ship when the money suffices', () => {
    const game = newTestGame();
    const id = firstShip(game).id;
    game.ships[id]!.condition = 40;
    const off = step(game, testDefs, []).state;
    expect(firstShip(off).condition).toBe(40);

    const { state, events } = step(game, testDefs, [
      { type: 'setAutoRepair', shipId: id, enabled: true },
    ]);
    expect(firstShip(state).condition).toBe(100);
    expect(firstShip(state).autoRepair).toBe(true);
    expect(events).toContainEqual(
      expect.objectContaining({ type: 'shipRepaired', cost: 600, auto: true }),
    );

    const poor = structuredClone(game);
    poor.money = 100;
    poor.ships[id]!.autoRepair = true;
    const stillBroken = step(poor, testDefs, []).state;
    expect(firstShip(stillBroken).condition).toBe(40);
    expect(stillBroken.money).toBe(100);
  });

  it('lets the fuel price drift around its base price', () => {
    const state = advance(newTestGame(), testDefs, 30 * TICKS_PER_DAY).state;
    expect(state.world.fuelPrice).toBeGreaterThan(50);
    expect(state.world.fuelPrice).toBeLessThan(200);
  });
});
