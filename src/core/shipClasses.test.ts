import { describe, expect, it } from 'vitest';
import type { Command } from './model/commands.ts';
import type { GameDefinitions } from './model/definitions.ts';
import type { GameEvent } from './model/events.ts';
import type { GameState } from './model/state.ts';
import { step } from './simulation.ts';
import { assistedPort, ferryTrip, travellers } from './systems/fleet.ts';
import { cargoRefusal } from './systems/progress.ts';
import { newTestGame, testDefs } from './testing/fixtures.ts';

/** Test content: ore is bulk; a bulk carrier, a tug, a ferry and a house for travellers. */
const defs: GameDefinitions = {
  ...testDefs,
  goods: { ...testDefs.goods, ore: { ...testDefs.goods.ore!, bulk: true } },
  buildings: {
    ...testDefs.buildings,
    house: {
      id: 'house',
      name: 'Haus',
      cost: 0,
      upkeepPerDay: 0,
      cycleTicks: 10,
      inputs: [{ good: 'metal', amount: 1 }],
      outputs: [],
      growthPerCycle: 1,
    },
  },
  ships: {
    ...testDefs.ships,
    bulker: { ...testDefs.ships.boat!, id: 'bulker', bulkOnly: true, capacity: 50 },
    tug: { ...testDefs.ships.boat!, id: 'tug', capacity: 0, noCargo: true, tug: true },
    ferry: { ...testDefs.ships.boat!, id: 'ferry', passengers: 100 },
  },
};

function gameWith(shipType: string): GameState {
  const game = newTestGame();
  game.money = 1_000_000;
  const id = 'ship-x';
  game.ships[id] = {
    ...Object.values(game.ships)[0]!,
    id,
    type: shipType,
    name: shipType,
    location: { kind: 'docked', islandId: 'a' },
    cargo: {},
  };
  return game;
}

function run(game: GameState, commands: Command[] = []): { state: GameState; events: GameEvent[] } {
  const result = step(game, defs, commands);
  return { state: result.state, events: [...result.events] };
}

function rejection(events: readonly GameEvent[]): string | undefined {
  const e = events.find((x) => x.type === 'commandRejected');
  return e?.type === 'commandRejected' ? e.reason : undefined;
}

describe('ship classes', () => {
  it('bulk carriers only take bulk goods, tugs take nothing', () => {
    const world = gameWith('bulker');
    expect(cargoRefusal(world, defs, 'bulker', 'ore')).toBeNull();
    expect(cargoRefusal(world, defs, 'bulker', 'metal')).toBe('bulk_only');
    expect(cargoRefusal(world, defs, 'tug', 'ore')).toBe('no_cargo');
    expect(cargoRefusal(world, defs, 'boat', 'metal')).toBeNull();

    const game = gameWith('bulker');
    game.islands.a!.storage = { ore: 10, metal: 10 };
    const load = (good: string): Command => ({
      type: 'transferCargo',
      shipId: 'ship-x',
      good,
      amount: 5,
      direction: 'load',
    });
    expect(rejection(run(game, [load('metal')]).events)).toBe('bulk_only');
    const { state, events } = run(game, [load('ore')]);
    expect(rejection(events)).toBeUndefined();
    expect(state.ships['ship-x']!.cargo.ore).toBe(5);
  });

  it('a docked tug speeds up mooring and cargo handling', () => {
    const game = newTestGame();
    game.islands.a!.portLevel = 1;
    const base = assistedPort({ state: game, defs }, game.islands.a!);
    expect(base.baseHandlingTicks).toBe(30);
    expect(base.unitsPerHour).toBe(60);

    const withTug = gameWith('tug');
    withTug.islands.a!.portLevel = 1;
    const helped = assistedPort({ state: withTug, defs }, withTug.islands.a!);
    expect(helped.baseHandlingTicks).toBe(15);
    expect(helped.unitsPerHour).toBe(90);
    // Only where the tug lies.
    expect(assistedPort({ state: withTug, defs }, withTug.islands.b!).unitsPerHour).toBe(
      defs.ports[0]!.unitsPerHour,
    );
  });

  it('ferries collect fares between inhabited islands', () => {
    const game = gameWith('ferry');
    const ferryDef = defs.ships.ferry!;
    expect(travellers(game, defs, game.islands.a!)).toBe(0);
    expect(ferryTrip(game, defs, ferryDef, game.islands.a!, game.islands.b!).amount).toBe(0);

    for (const islandId of ['a', 'b'])
      game.buildings[`house-${islandId}`] = {
        id: `house-${islandId}`,
        type: 'house',
        islandId,
        active: true,
        running: false,
        progress: 0,
        status: 'missing_input',
      };
    expect(travellers(game, defs, game.islands.a!)).toBe(60);
    // Distance 50: fare 2,00 € + 50 × 0,5 ct = 2,25 €; 60 travellers.
    const trip = ferryTrip(game, defs, ferryDef, game.islands.a!, game.islands.b!);
    expect(trip).toEqual({ passengers: 60, amount: 60 * 225 });

    game.ships['ship-x']!.location = {
      kind: 'sailing',
      fromIslandId: 'a',
      toIslandId: 'b',
      elapsedTicks: 49,
      totalTicks: 50,
    };
    const money = game.money;
    const { state, events } = run(game);
    expect(events).toContainEqual(
      expect.objectContaining({ type: 'faresCollected', passengers: 60, amount: 13_500 }),
    );
    expect(state.money).toBeGreaterThanOrEqual(money + 13_500 - 1_000);
    expect(state.finances.days.at(-1)?.amounts.fares).toBe(13_500);
  });
});
