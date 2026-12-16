import { describe, expect, it } from 'vitest';
import { quoteMaterials } from './commands.ts';
import type { Command, RejectionReason } from './model/commands.ts';
import type { GameDefinitions } from './model/definitions.ts';
import type { GameState } from './model/state.ts';
import { step } from './simulation.ts';
import { newTestGame, testDefs } from './testing/fixtures.ts';

/** Test content where the smelter, the quay and the boat need ore as building material. */
const defs: GameDefinitions = {
  ...testDefs,
  buildings: {
    ...testDefs.buildings,
    smelter: { ...testDefs.buildings.smelter!, materials: [{ good: 'ore', amount: 5 }] },
  },
  ships: { boat: { ...testDefs.ships.boat!, materials: [{ good: 'ore', amount: 4 }] } },
  ports: [
    testDefs.ports[0]!,
    { ...testDefs.ports[1]!, upgradeMaterials: [{ good: 'ore', amount: 3 }] },
  ],
};

function run(state: GameState, commands: Command[]) {
  const result = step(state, defs, commands);
  const rejected = result.events.find((e) => e.type === 'commandRejected');
  const reason: RejectionReason | undefined =
    rejected?.type === 'commandRejected' ? rejected.reason : undefined;
  return { state: result.state, reason };
}

function gameWithOre(island: 'a' | 'b', ore: number): GameState {
  const game = newTestGame();
  game.money = 100_000;
  game.islands[island]!.storage = ore > 0 ? { ore } : {};
  return game;
}

describe('building materials', () => {
  it('refuses to build without the materials in the island storage', () => {
    const { reason } = run(gameWithOre('a', 4), [
      { type: 'buildBuilding', islandId: 'a', buildingType: 'smelter' },
    ]);
    expect(reason).toBe('missing_materials');
  });

  it('takes the materials from the storage when building', () => {
    const { state, reason } = run(gameWithOre('a', 7), [
      { type: 'buildBuilding', islandId: 'a', buildingType: 'smelter' },
    ]);
    expect(reason).toBeUndefined();
    expect(state.islands.a!.storage.ore ?? 0).toBeLessThanOrEqual(2);
    expect(Object.values(state.buildings).some((b) => b.type === 'smelter')).toBe(true);
  });

  it('needs materials for port upgrades and ships too', () => {
    expect(run(gameWithOre('a', 2), [{ type: 'upgradePort', islandId: 'a' }]).reason).toBe(
      'missing_materials',
    );
    const upgraded = run(gameWithOre('a', 3), [{ type: 'upgradePort', islandId: 'a' }]);
    expect(upgraded.reason).toBeUndefined();
    expect(upgraded.state.islands.a!.portLevel).toBe(1);

    expect(
      run(gameWithOre('a', 3), [{ type: 'buyShip', shipType: 'boat', name: 'Neu' }]).reason,
    ).toBe('missing_materials');
    const bought = run(gameWithOre('a', 4), [{ type: 'buyShip', shipType: 'boat', name: 'Neu' }]);
    expect(bought.reason).toBeUndefined();
    expect(Object.keys(bought.state.ships)).toHaveLength(2);
  });

  it('quotes the missing units and buys them at the local market before building', () => {
    const game = gameWithOre('a', 2);
    const quote = quoteMaterials(game.islands.a!, defs.buildings.smelter!.materials);
    expect(quote.missing).toEqual([{ good: 'ore', amount: 3 }]);
    expect(quote.purchase).toEqual([{ type: 'buyGoods', islandId: 'a', good: 'ore', amount: 3 }]);
    expect(quote.purchaseCost).toBeGreaterThan(0);

    const { state, reason } = run(game, [
      ...quote.purchase!,
      { type: 'buildBuilding', islandId: 'a', buildingType: 'smelter' },
    ]);
    expect(reason).toBeUndefined();
    expect(Object.values(state.buildings).some((b) => b.type === 'smelter')).toBe(true);
  });

  it('cannot buy materials an island market does not trade', () => {
    const quote = quoteMaterials(newTestGame().islands.a!, [{ good: 'metal', amount: 1 }]);
    expect(quote.purchase).toBeNull();
    expect(quoteMaterials(newTestGame().islands.a!, undefined).missing).toEqual([]);
  });
});
