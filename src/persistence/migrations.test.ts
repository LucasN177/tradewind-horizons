import { describe, expect, it } from 'vitest';
import { gzipSync, strToU8 } from 'fflate';
import { advance, createNewGame, SCHEMA_VERSION, TICKS_PER_DAY } from '../core/index.ts';
import { archipelagoScenario, definitions, starterScenario } from '../data/index.ts';
import { decodeSave, SAVE_FORMAT } from './saveFormat.ts';

function encode(schemaVersion: number, state: unknown): Uint8Array {
  return gzipSync(
    strToU8(JSON.stringify({ format: SAVE_FORMAT, schemaVersion, savedAt: 1, state })),
  );
}

/** A state shaped like a milestone-3 (schema 2) save: no modes, goals, unlocks or sell orders. */
function v2State() {
  const v3 = createNewGame(definitions, starterScenario, 7);
  const islands = Object.fromEntries(
    Object.entries(v3.islands).map(([id, island]) => {
      const { unlocked: _u, unlockCost: _c, deposits: _d, sellOrders: _s, ...rest } = island;
      return [id, rest];
    }),
  );
  const { progress: _p, ...rest } = v3;
  return { ...rest, schemaVersion: 2, islands, finances: { income: 0, expenses: 0 } };
}

/** Builds a state shaped like a milestone-2 (schema 1) save. */
function v1Save(): Uint8Array {
  const v2 = v2State();
  const islands = Object.fromEntries(
    Object.entries(v2.islands).map(([id, island]) => {
      const { portLevel: _portLevel, weather: _weather, ...rest } = island;
      return [id, rest];
    }),
  );
  const ships = Object.fromEntries(
    Object.entries(v2.ships).map(([id, ship]) => {
      const { condition: _condition, port: _port, ...rest } = ship;
      return [id, rest];
    }),
  );
  const { contracts: _c, effects: _e, world: _w, ...rest } = v2;
  return encode(1, { ...rest, schemaVersion: 1, islands, ships });
}

describe('save migrations', () => {
  it('upgrades a milestone-2 save to the current schema', () => {
    const { state } = decodeSave(v1Save());
    expect(state.schemaVersion).toBe(SCHEMA_VERSION);
    expect(state.islands['east-cape']?.weather.stormRisk).toBe(6);
    expect(state.islands['west-bay']?.portLevel).toBe(0);
    expect(Object.values(state.ships)[0]).toMatchObject({
      condition: 100,
      port: { status: 'idle' },
    });
    expect(state.world.fuelBasePrice).toBe(starterScenario.fuelBasePrice);
    expect(state.world.contractTemplates).toHaveLength(starterScenario.contractTemplates.length);
  });

  it('produces a state the simulation can continue', () => {
    const { state } = decodeSave(v1Save());
    const later = advance(state, definitions, 3 * TICKS_PER_DAY).state;
    expect(later.tick).toBe(3 * TICKS_PER_DAY);
  });

  it('turns a milestone-3 game into an endless game with everything unlocked', () => {
    const { state } = decodeSave(encode(2, v2State()));
    expect(state.schemaVersion).toBe(SCHEMA_VERSION);
    expect(state.progress).toMatchObject({
      mode: 'endless',
      status: 'running',
      goals: [],
      timeLimitTick: null,
    });
    expect(
      Object.values(state.islands).every((i) => i.unlocked && i.deposits && i.sellOrders),
    ).toBe(true);
    expect(advance(state, definitions, TICKS_PER_DAY).state.progress.status).toBe('running');
  });

  it('adds an empty finance history to milestone-5 games', () => {
    const v4 = createNewGame(definitions, starterScenario, 3);
    const v3 = { ...v4, schemaVersion: 3, finances: { income: 500, expenses: 200 } };
    const { state } = decodeSave(encode(3, v3));
    expect(state.finances).toEqual({ income: 500, expenses: 200, days: [], ships: {}, routes: {} });
  });

  it('brings crab grounds, smoked fish markets and their contracts into 0.20 archipelago games', () => {
    const game = createNewGame(definitions, archipelagoScenario, 9);
    const holm = game.islands['fisher-holm']!;
    const { crabs: _c, ...holmMarket } = holm.market;
    const haven = game.islands['new-haven']!;
    const { smokedFish: _s, ...havenMarket } = haven.market;
    const islands = {
      ...game.islands,
      'fisher-holm': { ...holm, deposits: ['fishery', 'cottonFarm'], market: holmMarket },
      'new-haven': { ...haven, market: havenMarket },
    };
    const contractTemplates = game.world.contractTemplates.filter(
      (t) => t.good !== 'crabs' && t.good !== 'smokedFish',
    );
    const world = { ...game.world, contractTemplates };
    const { state } = decodeSave(encode(13, { ...game, schemaVersion: 13, islands, world }));
    expect(state.islands['fisher-holm']!.deposits).toEqual(['fishery', 'cottonFarm', 'crabCutter']);
    expect(state.islands['fisher-holm']!.market.crabs).toBeDefined();
    expect(state.islands['new-haven']!.market.smokedFish).toBeDefined();
    const goods = state.world.contractTemplates.map((t) => t.good);
    expect(goods.filter((g) => g === 'crabs' || g === 'smokedFish')).toHaveLength(2);
  });

  it('brings the sand pit, glass and window markets into 0.29 archipelago games', () => {
    const game = createNewGame(definitions, archipelagoScenario, 9);
    const wood = game.islands.woodend!;
    const { sand: _s, ...woodMarket } = wood.market;
    const haven = game.islands['new-haven']!;
    const { glass: _g, windows: _w, ...havenMarket } = haven.market;
    const islands = {
      ...game.islands,
      woodend: { ...wood, deposits: ['forestry'], market: woodMarket },
      'new-haven': { ...haven, market: havenMarket },
    };
    const contractTemplates = game.world.contractTemplates.filter((t) => t.good !== 'windows');
    const world = { ...game.world, contractTemplates };
    const { state } = decodeSave(encode(14, { ...game, schemaVersion: 14, islands, world }));
    expect(state.islands.woodend!.deposits).toEqual(['forestry', 'sandPit']);
    expect(state.islands.woodend!.market.sand).toBeDefined();
    expect(state.islands['new-haven']!.market.windows).toBeDefined();
    expect(state.world.contractTemplates.filter((t) => t.good === 'windows')).toHaveLength(1);
  });

  it('brings the orchard, fruit markets and their contracts into 0.15 archipelago games', () => {
    const game = createNewGame(definitions, archipelagoScenario, 8);
    const east = game.islands['east-cape']!;
    const { fruit: _f, ...eastMarket } = east.market;
    const islands = {
      ...game.islands,
      'east-cape': { ...east, deposits: ['quarry'], market: eastMarket },
    };
    const contractTemplates = game.world.contractTemplates.filter(
      (t) => t.good !== 'juice' && t.good !== 'jam',
    );
    const world = { ...game.world, contractTemplates };
    const { state } = decodeSave(encode(12, { ...game, schemaVersion: 12, islands, world }));
    expect(state.islands['east-cape']!.deposits).toEqual(['quarry', 'orchard']);
    expect(state.islands['east-cape']!.market.fruit).toBeDefined();
    const goods = state.world.contractTemplates.map((t) => t.good);
    expect(goods.filter((g) => g === 'juice' || g === 'jam')).toHaveLength(2);
  });

  it('brings coffee, cocoa and their contracts into 0.14 archipelago games', () => {
    const game = createNewGame(definitions, archipelagoScenario, 7);
    const reef = game.islands['storm-reef']!;
    const cove = game.islands['copper-cove']!;
    const { cocoa: _c, ...reefMarket } = reef.market;
    const { coffeeBeans: _b, sugar: _s, ...coveMarket } = cove.market;
    const islands = {
      ...game.islands,
      'storm-reef': { ...reef, deposits: ['fishery', 'sugarPlantation'], market: reefMarket },
      'copper-cove': { ...cove, deposits: ['copperMine'], market: coveMarket },
    };
    const contractTemplates = game.world.contractTemplates.filter(
      (t) => t.good !== 'coffee' && t.good !== 'chocolate',
    );
    const world = { ...game.world, contractTemplates };
    const { state } = decodeSave(encode(11, { ...game, schemaVersion: 11, islands, world }));
    expect(state.islands['storm-reef']!.deposits).toEqual([
      'fishery',
      'sugarPlantation',
      'cocoaPlantation',
    ]);
    expect(state.islands['copper-cove']!.deposits).toEqual(['copperMine', 'coffeePlantation']);
    expect(state.islands['storm-reef']!.market.cocoa).toBeDefined();
    expect(state.islands['copper-cove']!.market.coffeeBeans).toBeDefined();
    const goods = state.world.contractTemplates.map((t) => t.good);
    expect(goods.filter((g) => g === 'coffee' || g === 'chocolate')).toHaveLength(2);
  });

  it('brings sugar cane, rum markets and the rum contract into 0.13 archipelago games', () => {
    const game = createNewGame(definitions, archipelagoScenario, 6);
    const reef = game.islands['storm-reef']!;
    const { sugarcane: _s, rum: _r, ...reefMarket } = reef.market;
    const islands = {
      ...game.islands,
      'storm-reef': { ...reef, deposits: ['fishery'], market: reefMarket },
    };
    const contractTemplates = game.world.contractTemplates.filter((t) => t.good !== 'rum');
    const world = { ...game.world, contractTemplates };
    const { state } = decodeSave(encode(10, { ...game, schemaVersion: 10, islands, world }));
    expect(state.islands['storm-reef']!.deposits).toEqual([
      'fishery',
      'sugarPlantation',
      'cocoaPlantation',
    ]);
    expect(state.islands['storm-reef']!.market.sugarcane).toBeDefined();
    expect(state.islands['storm-reef']!.market.rum).toBeDefined();
    expect(state.world.contractTemplates.filter((t) => t.good === 'rum')).toHaveLength(1);
  });

  it('brings cotton, textile markets and the clothing contract into 0.12 archipelago games', () => {
    const game = createNewGame(definitions, archipelagoScenario, 5);
    const holm = game.islands['fisher-holm']!;
    const { cotton: _c, ...holmMarket } = holm.market;
    const islands = {
      ...game.islands,
      'fisher-holm': { ...holm, deposits: ['fishery'], market: holmMarket },
    };
    const contractTemplates = game.world.contractTemplates.filter((t) => t.good !== 'clothing');
    const world = { ...game.world, contractTemplates };
    const { state } = decodeSave(encode(9, { ...game, schemaVersion: 9, islands, world }));
    expect(state.islands['fisher-holm']!.deposits).toEqual(['fishery', 'cottonFarm', 'crabCutter']);
    expect(state.islands['fisher-holm']!.market.cotton).toBeDefined();
    expect(state.world.contractTemplates.filter((t) => t.good === 'clothing')).toHaveLength(1);
    expect(state.world.contractTemplates).toHaveLength(
      archipelagoScenario.contractTemplates.length,
    );
  });

  it('brings the quarry and the new cement markets into 0.11 archipelago games', () => {
    const game = createNewGame(definitions, archipelagoScenario, 4);
    const east = game.islands['east-cape']!;
    const haven = game.islands['new-haven']!;
    const { limestone: _l, ...eastMarket } = east.market;
    const { cement: _c, coal: _k, ...havenMarket } = haven.market;
    havenMarket.bread = { ...havenMarket.bread!, stock: 7 };
    const islands = {
      ...game.islands,
      'east-cape': { ...east, deposits: [], market: eastMarket },
      'new-haven': { ...haven, market: havenMarket },
    };
    const { state } = decodeSave(encode(8, { ...game, schemaVersion: 8, islands }));
    expect(state.islands['east-cape']!.deposits).toEqual(['quarry', 'orchard']);
    expect(state.islands['east-cape']!.market.limestone).toBeDefined();
    expect(state.islands['new-haven']!.market.cement).toBeDefined();
    // What an island already had stays as it was.
    expect(state.islands['new-haven']!.market.bread!.stock).toBe(7);
  });

  it('takes the current reputation as the best so far for 0.10 games', () => {
    const game = createNewGame(definitions, starterScenario, 3);
    const { bestReputation: _b, ...progress } = { ...game.progress, reputation: 70 };
    const { state } = decodeSave(encode(7, { ...game, schemaVersion: 7, progress }));
    expect(state.progress.bestReputation).toBe(70);
  });

  it('makes the first ship island of the scenario the main island of 0.6.4 games', () => {
    const v7 = createNewGame(definitions, starterScenario, 3);
    const { homeIslandId: _h, ...world } = v7.world;
    const { state } = decodeSave(encode(6, { ...v7, schemaVersion: 6, world }));
    expect(state.world.homeIslandId).toBe(starterScenario.ships[0]!.islandId);
  });

  it('gives 0.6.3 games normal contract deadlines', () => {
    const v6 = createNewGame(definitions, starterScenario, 3);
    const { contractDeadlinePercent: _d, ...world } = v6.world;
    const { state } = decodeSave(encode(5, { ...v6, schemaVersion: 5, world }));
    expect(state.world.contractDeadlinePercent).toBe(100);
  });

  it('turns auto-repair off for ships from 0.6 games', () => {
    const v5 = createNewGame(definitions, starterScenario, 3);
    const ships = Object.fromEntries(
      Object.entries(v5.ships).map(([id, ship]) => {
        const { autoRepair: _a, ...rest } = ship;
        return [id, rest];
      }),
    );
    const { state } = decodeSave(encode(4, { ...v5, schemaVersion: 4, ships }));
    expect(Object.values(state.ships).every((s) => s.autoRepair === false)).toBe(true);
  });
});
