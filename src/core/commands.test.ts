import { describe, expect, it } from 'vitest';
import type { Command, RejectionReason } from './model/commands.ts';
import { step } from './simulation.ts';
import { newTestGame, testDefs } from './testing/fixtures.ts';
import type { GameState } from './model/state.ts';

function rejection(state: GameState, command: Command): RejectionReason | undefined {
  const event = step(state, testDefs, [command]).events.find((e) => e.type === 'commandRejected');
  return event?.type === 'commandRejected' ? event.reason : undefined;
}

describe('commands', () => {
  it('renames islands with a trimmed, unique name', () => {
    const { state } = step(newTestGame(), testDefs, [
      { type: 'renameIsland', islandId: 'a', name: '  Neue   Heimat ' },
    ]);
    expect(state.islands.a?.name).toBe('Neue Heimat');
    const game = newTestGame();
    expect(rejection(game, { type: 'renameIsland', islandId: 'a', name: '   ' })).toBe(
      'invalid_name',
    );
    expect(rejection(game, { type: 'renameIsland', islandId: 'a', name: 'x'.repeat(25) })).toBe(
      'invalid_name',
    );
    expect(rejection(game, { type: 'renameIsland', islandId: 'a', name: 'b' })).toBe('name_taken');
    expect(rejection(game, { type: 'renameIsland', islandId: 'a', name: 'a' })).toBeUndefined();
    expect(rejection(game, { type: 'renameIsland', islandId: 'x', name: 'Y' })).toBe(
      'unknown_island',
    );
  });

  it('renames ships with a trimmed, unique name', () => {
    const game = newTestGame();
    const shipId = Object.keys(game.ships)[0]!;
    const { state } = step(game, testDefs, [
      { type: 'renameShip', shipId, name: '  Möwe   Eins ' },
    ]);
    expect(state.ships[shipId]?.name).toBe('Möwe Eins');
    const two = step(game, testDefs, [{ type: 'buyShip', shipType: 'boat', name: 'Zwei' }]).state;
    expect(rejection(two, { type: 'renameShip', shipId, name: 'zwei' })).toBe('name_taken');
    expect(rejection(two, { type: 'renameShip', shipId, name: ' ' })).toBe('invalid_name');
    expect(rejection(two, { type: 'renameShip', shipId: 'nope', name: 'X' })).toBe('unknown_ship');
  });

  it('builds a building and charges its cost', () => {
    const { state, events } = step(newTestGame(), testDefs, [
      { type: 'buildBuilding', islandId: 'a', buildingType: 'smelter' },
    ]);
    expect(state.money).toBe(10_000 - 2000);
    expect(state.finances.expenses).toBe(2000);
    expect(Object.values(state.buildings).map((b) => b.type)).toEqual(['mine', 'smelter']);
    expect(events[0]).toMatchObject({ type: 'buildingBuilt', buildingType: 'smelter', tick: 0 });
  });

  it('rejects invalid builds', () => {
    const game = newTestGame();
    expect(rejection(game, { type: 'buildBuilding', islandId: 'x', buildingType: 'mine' })).toBe(
      'unknown_island',
    );
    expect(rejection(game, { type: 'buildBuilding', islandId: 'a', buildingType: 'x' })).toBe(
      'unknown_building_type',
    );
    // Island A has 2 slots and already 1 building.
    const full = step(game, testDefs, [
      { type: 'buildBuilding', islandId: 'a', buildingType: 'mine' },
    ]).state;
    expect(rejection(full, { type: 'buildBuilding', islandId: 'a', buildingType: 'mine' })).toBe(
      'no_free_slot',
    );
    const poor = { ...game, money: 10 };
    expect(rejection(poor, { type: 'buildBuilding', islandId: 'b', buildingType: 'mine' })).toBe(
      'insufficient_funds',
    );
  });

  it('buys a ship', () => {
    const { state } = step(newTestGame(), testDefs, [
      { type: 'buyShip', shipType: 'boat', name: 'Zwei' },
    ]);
    expect(state.money).toBe(5000);
    expect(Object.values(state.ships).map((s) => s.name)).toEqual(['Testboot', 'Zwei']);
  });

  it('launches bought ships at the main island', () => {
    const game = newTestGame();
    expect(game.world.homeIslandId).toBe('a'); // island of the scenario's first ship
    game.world.homeIslandId = 'b';
    const { state } = step(game, testDefs, [{ type: 'buyShip', shipType: 'boat', name: 'Zwei' }]);
    const bought = Object.values(state.ships).find((s) => s.name === 'Zwei');
    expect(bought?.location).toEqual({ kind: 'docked', islandId: 'b' });
  });

  it('moves the main island to a developed island', () => {
    const { state, events } = step(newTestGame(), testDefs, [
      { type: 'setHomeIsland', islandId: 'b' },
    ]);
    expect(state.world.homeIslandId).toBe('b');
    expect(events[0]).toMatchObject({ type: 'homeIslandChanged', islandId: 'b' });

    const locked = newTestGame();
    locked.islands.b!.unlocked = false;
    expect(rejection(locked, { type: 'setHomeIsland', islandId: 'b' })).toBe('island_locked');
    expect(rejection(locked, { type: 'setHomeIsland', islandId: 'x' })).toBe('unknown_island');
  });

  it('validates routes', () => {
    const game = newTestGame();
    expect(
      rejection(game, { type: 'createRoute', name: 'x', stops: [{ islandId: 'a', actions: [] }] }),
    ).toBe('invalid_route');
    expect(
      rejection(game, {
        type: 'createRoute',
        name: 'x',
        stops: [
          { islandId: 'a', actions: [] },
          { islandId: 'a', actions: [] },
        ],
      }),
    ).toBe('invalid_route');
    expect(
      rejection(game, {
        type: 'createRoute',
        name: 'x',
        stops: [
          { islandId: 'a', actions: [{ type: 'load', good: 'gold', amount: 1 }] },
          { islandId: 'b', actions: [] },
        ],
      }),
    ).toBe('unknown_good');
    expect(
      rejection(game, {
        type: 'createRoute',
        name: 'x',
        stops: [
          { islandId: 'a', actions: [{ type: 'load', good: 'ore', amount: 0 }] },
          { islandId: 'b', actions: [] },
        ],
      }),
    ).toBe('invalid_amount');
  });

  it('rejects assigning unknown ships or routes', () => {
    const game = newTestGame();
    expect(rejection(game, { type: 'assignRoute', shipId: 'nope', routeId: null })).toBe(
      'unknown_ship',
    );
    const shipId = Object.keys(game.ships)[0]!;
    expect(rejection(game, { type: 'assignRoute', shipId, routeId: 'nope' })).toBe('unknown_route');
  });

  it('sells and buys goods on the island market', () => {
    const game = newTestGame();
    game.islands.a!.storage.ore = 10;

    const sold = step(game, testDefs, [
      { type: 'sellGoods', islandId: 'a', good: 'ore', amount: 10 },
    ]);
    expect(sold.state.islands.a?.storage.ore).toBeUndefined();
    expect(sold.state.money).toBeGreaterThan(game.money);

    const bought = step(game, testDefs, [
      { type: 'buyGoods', islandId: 'a', good: 'ore', amount: 5 },
    ]);
    expect(bought.state.islands.a?.storage.ore).toBe(15);
    expect(bought.state.islands.a?.market.ore?.stock).toBe(45);
    expect(bought.state.money).toBeLessThan(game.money);
  });

  it('rejects invalid trades', () => {
    const game = newTestGame();
    expect(rejection(game, { type: 'sellGoods', islandId: 'a', good: 'ore', amount: 1 })).toBe(
      'insufficient_goods',
    );
    expect(rejection(game, { type: 'sellGoods', islandId: 'a', good: 'metal', amount: 1 })).toBe(
      'not_traded_here',
    );
    expect(rejection(game, { type: 'sellGoods', islandId: 'a', good: 'ore', amount: 1.5 })).toBe(
      'invalid_amount',
    );
    expect(rejection(game, { type: 'buyGoods', islandId: 'a', good: 'ore', amount: 21 })).toBe(
      'insufficient_storage',
    );
    expect(rejection(game, { type: 'buyGoods', islandId: 'a', good: 'ore', amount: 51 })).toBe(
      'insufficient_goods',
    );
    expect(
      rejection({ ...game, money: 0 }, { type: 'buyGoods', islandId: 'a', good: 'ore', amount: 1 }),
    ).toBe('insufficient_funds');
  });

  it('applies the rest of a batch when one command is rejected', () => {
    const { state, events } = step(newTestGame(), testDefs, [
      { type: 'buildBuilding', islandId: 'x', buildingType: 'mine' },
      { type: 'buildBuilding', islandId: 'b', buildingType: 'mine' },
    ]);
    expect(events.filter((e) => e.type === 'commandRejected')).toHaveLength(1);
    expect(Object.values(state.buildings).filter((b) => b.islandId === 'b')).toHaveLength(1);
  });
});
