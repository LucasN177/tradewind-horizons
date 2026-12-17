import { describe, expect, it } from 'vitest';
import type { GameDefinitions, ScenarioDef } from './model/definitions.ts';
import type { GameState } from './model/state.ts';
import { createNewGame } from './newGame.ts';
import { advance, step } from './simulation.ts';
import { hasBlueprint, missingBlueprints } from './systems/blueprints.ts';
import { WRECK_SALVAGE_TICKS } from './systems/exploration.ts';
import { assistedPort } from './systems/fleet.ts';
import { testDefs, testScenario } from './testing/fixtures.ts';
import { firstShip } from './testing/helpers.ts';
import { TICKS_PER_DAY } from './time.ts';

/** Test content: a blueprint tug, a lighthouse and a heavy crane (both blueprint buildings). */
const defs: GameDefinitions = {
  ...testDefs,
  ships: {
    ...testDefs.ships,
    tug: { ...testDefs.ships.boat!, id: 'tug', capacity: 0, noCargo: true, blueprint: true },
    salvager: { ...testDefs.ships.boat!, id: 'salvager', salvage: true },
  },
  buildings: {
    ...testDefs.buildings,
    light: {
      id: 'light',
      name: 'Leuchtturm',
      cost: 100,
      upkeepPerDay: 0,
      cycleTicks: 10,
      inputs: [],
      outputs: [],
      stormHarbour: true,
      blueprint: true,
    },
    crane: {
      id: 'crane',
      name: 'Kran',
      cost: 100,
      upkeepPerDay: 0,
      cycleTicks: 10,
      inputs: [],
      outputs: [],
      craneUnitsPerHour: 240,
      blueprint: true,
    },
  },
};

const scenario: ScenarioDef = { ...testScenario, startMoney: 100_000 };
const newGame = (seed = 1): GameState => createNewGame(defs, scenario, seed);

function rejection(state: GameState, command: Parameters<typeof step>[2]) {
  return step(state, defs, command).events.find((e) => e.type === 'commandRejected');
}

describe('blueprints', () => {
  it('lock blueprint ships and buildings in endless games until found', () => {
    const game = newGame();
    expect(missingBlueprints(game, defs)).toEqual(['tug', 'crane', 'light']);
    expect(rejection(game, [{ type: 'buyShip', shipType: 'tug', name: 'T' }])).toMatchObject({
      reason: 'no_blueprint',
    });
    expect(
      rejection(game, [{ type: 'buildBuilding', islandId: 'a', buildingType: 'light' }]),
    ).toMatchObject({ reason: 'no_blueprint' });

    game.world.knownBlueprints = ['tug'];
    const bought = step(game, defs, [{ type: 'buyShip', shipType: 'tug', name: 'T' }]).state;
    expect(Object.values(bought.ships).some((s) => s.type === 'tug')).toBe(true);
  });

  it('are not needed when switched off, in campaigns, or for types already owned', () => {
    const off = step(newGame(), defs, [
      { type: 'setFeature', feature: 'blueprints', enabled: false },
      { type: 'buildBuilding', islandId: 'a', buildingType: 'light' },
    ]).state;
    expect(Object.values(off.buildings).some((b) => b.type === 'light')).toBe(true);

    const campaign = createNewGame(
      defs,
      {
        ...scenario,
        mode: 'campaign',
        timeLimitDays: 30,
        goals: [{ id: 'g', kind: 'money', amount: 1e9 }],
      },
      1,
    );
    expect(hasBlueprint(campaign, defs, 'tug')).toBe(true);

    const owner = newGame();
    firstShip(owner).type = 'tug';
    expect(hasBlueprint(owner, defs, 'tug')).toBe(true);
    expect(hasBlueprint(owner, defs, 'boat')).toBe(true);
  });

  it('a blueprint contract pays with the blueprint, or with money once it is known', () => {
    const contract = (game: GameState) => {
      game.islands.a!.storage.ore = 5;
      game.contracts['c-1'] = {
        id: 'c-1',
        good: 'ore',
        islandId: 'a',
        amount: 5,
        delivered: 0,
        reward: 2_000,
        penalty: 500,
        status: 'active',
        offerExpiresTick: 0,
        durationTicks: TICKS_PER_DAY,
        deadlineTick: TICKS_PER_DAY,
        blueprint: 'crane',
      };
      return game;
    };
    const game = contract(newGame());
    const money = game.money;
    const { state, events } = step(game, defs, [{ type: 'deliverContract', contractId: 'c-1' }]);
    expect(state.world.knownBlueprints).toEqual(['crane']);
    expect(events).toContainEqual(
      expect.objectContaining({ type: 'contractCompleted', reward: 0, blueprint: 'crane' }),
    );
    expect(events).toContainEqual(
      expect.objectContaining({ type: 'blueprintFound', blueprint: 'crane', source: 'contract' }),
    );
    expect(state.money).toBeLessThanOrEqual(money);

    const known = contract(newGame());
    known.world.knownBlueprints = ['crane'];
    const paid = step(known, defs, [{ type: 'deliverContract', contractId: 'c-1' }]);
    expect(paid.events).toContainEqual(
      expect.objectContaining({ type: 'contractCompleted', reward: 2_000 }),
    );
  });

  it('rare contract offers promise a missing blueprint, never the same one twice', () => {
    const game = newGame();
    game.world.contractTemplates = [
      {
        good: 'ore',
        islandId: 'b',
        minAmount: 5,
        maxAmount: 10,
        premiumPercent: 20,
        durationDays: 2,
      },
    ];
    game.progress.reputation = 80;
    let state = game;
    let seen = 0;
    for (let day = 0; day < 120; day++) {
      state = advance(state, defs, TICKS_PER_DAY).state;
      const promised = Object.values(state.contracts)
        .map((c) => c.blueprint)
        .filter((b) => b !== undefined);
      expect(new Set(promised).size).toBe(promised.length);
      seen += promised.length;
    }
    expect(seen).toBeGreaterThan(0);
  });

  it('raised wrecks sometimes hold a blueprint', () => {
    let found = 0;
    for (let seed = 1; seed <= 12; seed++) {
      const game = newGame(seed);
      const ship = firstShip(game);
      ship.type = 'salvager';
      ship.location = { kind: 'anchored', position: { x: 500, y: 500 } };
      game.world.finds = [
        {
          id: 'f',
          kind: 'wreck',
          position: { x: 500, y: 500 },
          expiresTick: TICKS_PER_DAY,
        },
      ];
      const { state, events } = advance(game, defs, WRECK_SALVAGE_TICKS);
      expect(events.some((e) => e.type === 'wreckSalvaged')).toBe(true);
      const event = events.find((e) => e.type === 'blueprintFound');
      if (event?.type === 'blueprintFound') {
        found += 1;
        expect(event.source).toBe('wreck');
        expect(state.world.knownBlueprints).toEqual([event.blueprint]);
      }
    }
    expect(found).toBeGreaterThan(0);
    expect(found).toBeLessThan(12);
  });

  it('milestones marked with a blueprint hand one out', () => {
    const game = createNewGame(
      defs,
      { ...scenario, goals: [{ id: 'rich', kind: 'money', amount: 1, blueprint: true }] },
      1,
    );
    const { state, events } = advance(game, defs, 60);
    expect(events).toContainEqual(
      expect.objectContaining({ type: 'blueprintFound', source: 'milestone' }),
    );
    expect(state.world.knownBlueprints).toHaveLength(1);
  });
});

describe('lighthouse and heavy crane', () => {
  it('ships leave an island with a lighthouse even in a storm', () => {
    const game = newGame();
    game.world.blueprints = false;
    game.islands.a!.weather.current = 'storm';
    const moveToB = [
      {
        type: 'moveShip' as const,
        shipId: firstShip(game).id,
        target: { kind: 'island' as const, islandId: 'b' },
      },
    ];
    expect(rejection(game, moveToB)).toMatchObject({ reason: 'storm' });

    const lit = step(game, defs, [
      { type: 'buildBuilding', islandId: 'a', buildingType: 'light' },
    ]).state;
    lit.islands.a!.weather.current = 'storm';
    expect(rejection(lit, moveToB)).toBeUndefined();
  });

  it('a heavy crane lifts the handling speed of a small port', () => {
    const game = newGame();
    game.world.blueprints = false;
    game.islands.a!.portLevel = 1;
    expect(assistedPort({ state: game, defs }, game.islands.a!).unitsPerHour).toBe(60);
    const built = step(game, defs, [
      { type: 'buildBuilding', islandId: 'a', buildingType: 'crane' },
    ]).state;
    expect(assistedPort({ state: built, defs }, built.islands.a!).unitsPerHour).toBe(240);
    expect(assistedPort({ state: built, defs }, built.islands.b!).unitsPerHour).toBe(0);
  });
});
