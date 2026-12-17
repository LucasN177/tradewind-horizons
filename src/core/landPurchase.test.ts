import { describe, expect, it } from 'vitest';
import type { GameState } from './model/state.ts';
import { createNewGame } from './newGame.ts';
import { step } from './simulation.ts';
import { buildSlotCost, LAND_SLOT_PRICES } from './systems/islandLife.ts';
import { testDefs as defs, testScenario } from './testing/fixtures.ts';

function newGame(): GameState {
  const game = createNewGame(defs, testScenario, 1);
  game.money = 1_000_000_00;
  return game;
}

describe('buying build slots', () => {
  it('adds up to two slots per island at rising prices', () => {
    let state = newGame();
    const id = state.world.homeIslandId;
    const slots = state.islands[id]!.buildSlots;
    for (const price of LAND_SLOT_PRICES) {
      const money = state.money;
      state = step(state, defs, [{ type: 'buyBuildSlot', islandId: id }]).state;
      expect(money - state.money).toBe(price);
    }
    expect(state.islands[id]!.buildSlots).toBe(slots + 2);
    expect(buildSlotCost(state, state.islands[id]!)).toBeNull();
    const third = step(state, defs, [{ type: 'buyBuildSlot', islandId: id }]);
    expect(third.events).toContainEqual(
      expect.objectContaining({ type: 'commandRejected', reason: 'max_level' }),
    );
  });

  it('can be switched off', () => {
    const game = newGame();
    const id = game.world.homeIslandId;
    const { state } = step(game, defs, [
      { type: 'setFeature', feature: 'landPurchase', enabled: false },
      { type: 'buyBuildSlot', islandId: id },
    ]);
    expect(state.islands[id]!.buildSlots).toBe(game.islands[id]!.buildSlots);
    expect(buildSlotCost(state, state.islands[id]!)).toBeNull();
  });
});
