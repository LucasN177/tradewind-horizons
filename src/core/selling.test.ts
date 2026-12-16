import { describe, expect, it } from 'vitest';
import {
  buildingResaleValue,
  shipResaleValue,
  STORAGE_MAX_CAPACITY,
  storageUpgradeCost,
} from './commands.ts';
import type { Command, RejectionReason } from './model/commands.ts';
import type { GameState } from './model/state.ts';
import { advance, step } from './simulation.ts';
import { newTestGame, testDefs } from './testing/fixtures.ts';
import { firstShip, oreAtoB, withRoute } from './testing/helpers.ts';

function rejection(state: GameState, command: Command): RejectionReason | undefined {
  const event = step(state, testDefs, [command]).events.find((e) => e.type === 'commandRejected');
  return event?.type === 'commandRejected' ? event.reason : undefined;
}

describe('selling and deleting', () => {
  it('prices used ships by condition and buildings at a fixed share', () => {
    expect(shipResaleValue(10_000, 100)).toBe(5000);
    expect(shipResaleValue(10_000, 0)).toBe(2000);
    expect(shipResaleValue(10_000, 50)).toBe(3500);
    expect(buildingResaleValue(2000)).toBe(800);
  });

  it('sells a docked ship and keeps its cargo on the island', () => {
    const game = newTestGame();
    const ship = firstShip(game);
    ship.cargo = { ore: 7 };
    const islandId = ship.location.kind === 'docked' ? ship.location.islandId : '';
    const before = game.islands[islandId]?.storage.ore ?? 0;
    const { state, events } = step(game, testDefs, [{ type: 'sellShip', shipId: ship.id }]);
    expect(state.ships[ship.id]).toBeUndefined();
    expect(state.money).toBe(game.money + shipResaleValue(5000, ship.condition));
    expect(state.islands[islandId]?.storage.ore).toBe(before + 7);
    expect(events).toContainEqual(
      expect.objectContaining({ type: 'shipSold', name: ship.name, lostCargo: 0 }),
    );
    expect(state.finances.days.at(-1)?.amounts.assetSales).toBe(
      shipResaleValue(5000, ship.condition),
    );
  });

  it('does not sell ships at sea or unknown ships', () => {
    const sailing = advance(withRoute(newTestGame(), oreAtoB), testDefs, 3).state;
    const ship = firstShip(sailing);
    expect(ship.location.kind).toBe('sailing');
    expect(rejection(sailing, { type: 'sellShip', shipId: ship.id })).toBe('not_docked');
    expect(rejection(newTestGame(), { type: 'sellShip', shipId: 'nope' })).toBe('unknown_ship');
  });

  it('sells a building and frees its slot', () => {
    const game = newTestGame();
    const building = Object.values(game.buildings)[0]!;
    const { state, events } = step(game, testDefs, [
      { type: 'sellBuilding', buildingId: building.id },
    ]);
    expect(state.buildings[building.id]).toBeUndefined();
    expect(state.money).toBe(game.money + buildingResaleValue(1000));
    expect(events).toContainEqual(
      expect.objectContaining({ type: 'buildingSold', buildingType: building.type }),
    );
    expect(rejection(game, { type: 'sellBuilding', buildingId: 'nope' })).toBe('unknown_building');
  });

  it('deletes a route and releases its ships', () => {
    const game = withRoute(newTestGame(), oreAtoB);
    const routeId = Object.keys(game.routes)[0]!;
    const { state, events } = step(game, testDefs, [{ type: 'deleteRoute', routeId }]);
    expect(state.routes[routeId]).toBeUndefined();
    expect(firstShip(state).routeId).toBeNull();
    expect(events).toContainEqual(expect.objectContaining({ type: 'routeDeleted', ships: 1 }));
    expect(rejection(state, { type: 'deleteRoute', routeId })).toBe('unknown_route');
    // Released ships stay put afterwards.
    const later = advance(state, testDefs, 200).state;
    expect(firstShip(later).routeId).toBeNull();
  });

  it('extends an island storage for a rising price', () => {
    const game = newTestGame();
    game.money = 1_000_000_00;
    const capacity = game.islands.a!.storageCapacity;
    const cost = storageUpgradeCost(capacity)!;
    const { state, events } = step(game, testDefs, [{ type: 'upgradeStorage', islandId: 'a' }]);
    expect(state.islands.a?.storageCapacity).toBe(capacity + 100);
    expect(state.money).toBe(game.money - cost);
    expect(events).toContainEqual(expect.objectContaining({ type: 'storageUpgraded', cost }));
    expect(storageUpgradeCost(capacity + 100)!).toBeGreaterThanOrEqual(cost);
    expect(storageUpgradeCost(STORAGE_MAX_CAPACITY)).toBeNull();
    const full = newTestGame();
    full.money = 1_000_000_00;
    full.islands.a!.storageCapacity = STORAGE_MAX_CAPACITY;
    expect(rejection(full, { type: 'upgradeStorage', islandId: 'a' })).toBe('max_level');
    const poor = newTestGame();
    poor.money = 0;
    expect(rejection(poor, { type: 'upgradeStorage', islandId: 'a' })).toBe('insufficient_funds');
    expect(rejection(newTestGame(), { type: 'upgradeStorage', islandId: 'x' })).toBe(
      'unknown_island',
    );
  });
});
