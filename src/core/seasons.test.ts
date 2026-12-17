import { describe, expect, it } from 'vitest';
import type { GameDefinitions, ScenarioDef } from './model/definitions.ts';
import type { GameState } from './model/state.ts';
import { createNewGame } from './newGame.ts';
import { advance, step } from './simulation.ts';
import {
  currentSeason,
  DAYS_PER_SEASON,
  daysLeftInSeason,
  seasonOfDay,
  seasonsActive,
  spoilageActive,
  spoilPercent,
} from './systems/seasons.ts';
import { testDefs, testScenario } from './testing/fixtures.ts';
import { TICKS_PER_DAY } from './time.ts';

/** Test content: a spoiling good, an orchard that only harvests in summer, a cold store. */
const defs: GameDefinitions = {
  ...testDefs,
  goods: {
    ...testDefs.goods,
    fish: { id: 'fish', name: 'Fisch', refrigerated: true, spoilPercentPerDay: 10 },
    fruit: { id: 'fruit', name: 'Obst' },
    coal: {
      id: 'coal',
      name: 'Kohle',
      seasonalDemand: { spring: 100, summer: 100, autumn: 100, winter: 300 },
    },
  },
  buildings: {
    ...testDefs.buildings,
    orchard: {
      id: 'orchard',
      name: 'Obstplantage',
      cost: 0,
      upkeepPerDay: 0,
      cycleTicks: 10,
      inputs: [],
      outputs: [{ good: 'fruit', amount: 2 }],
      seasonalOutput: { spring: 0, summer: 200, autumn: 100, winter: 0 },
    },
    cold: {
      id: 'cold',
      name: 'Kühlhaus',
      cost: 0,
      upkeepPerDay: 0,
      cycleTicks: 10,
      inputs: [],
      outputs: [],
      coldStorage: true,
    },
  },
};

const coalMarket = {
  good: 'coal',
  basePrice: 100,
  targetStock: 1000,
  stock: 1000,
  supplyPerDay: 0,
  demandPerDay: 100,
};

const scenario: ScenarioDef = {
  ...testScenario,
  islands: testScenario.islands.map((island) =>
    island.id === 'a'
      ? { ...island, buildings: ['orchard'], storageCapacity: 1000 }
      : { ...island, buildings: ['cold'], market: [...island.market, coalMarket] },
  ),
};

function newGame(): GameState {
  return createNewGame(defs, scenario, 1);
}

/** Moves the clock to the last tick before the given day starts. */
function beforeDay(game: GameState, day: number): GameState {
  game.tick = day * TICKS_PER_DAY - 1;
  return game;
}

const island = (game: GameState, id: string) => game.islands[id]!;
const orchardOf = (game: GameState) =>
  Object.values(game.buildings).find((b) => b.type === 'orchard')!;

describe('seasons', () => {
  it('run through the year in steps of ten days', () => {
    expect(DAYS_PER_SEASON).toBe(10);
    expect([0, 9, 10, 20, 30, 40].map(seasonOfDay)).toEqual([
      'spring',
      'spring',
      'summer',
      'autumn',
      'winter',
      'spring',
    ]);
    expect(daysLeftInSeason(0)).toBe(10);
    expect(daysLeftInSeason(9 * TICKS_PER_DAY)).toBe(1);

    const { state, events } = step(beforeDay(newGame(), 10), defs);
    expect(currentSeason(state)).toBe('summer');
    expect(events).toContainEqual(
      expect.objectContaining({ type: 'seasonChanged', season: 'summer' }),
    );
  });

  it('only exist in endless games, and the player can switch them off', () => {
    const game = newGame();
    expect(seasonsActive(game)).toBe(true);
    const off = step(game, defs, [
      { type: 'setFeature', feature: 'seasons', enabled: false },
    ]).state;
    expect(off.world.seasons).toBe(false);
    expect(seasonsActive(off)).toBe(false);
    expect(currentSeason(off)).toBeNull();

    const campaign = newGame();
    campaign.progress.mode = 'campaign';
    expect(seasonsActive(campaign)).toBe(false);
  });

  it('let orchards wait outside the harvest and yield more in high season', () => {
    const spring = advance(newGame(), defs, 50).state;
    expect(orchardOf(spring).status).toBe('off_season');
    expect(island(spring, 'a').storage.fruit).toBeUndefined();

    // Summer: 200 % → 4 fruit per cycle instead of 2.
    const summer = advance(beforeDay(newGame(), 10), defs, 12).state;
    expect(island(summer, 'a').storage.fruit).toBe(4);

    // Seasons off: the normal recipe all year.
    const off = newGame();
    off.world.seasons = false;
    expect(island(advance(off, defs, 12).state, 'a').storage.fruit).toBe(2);
  });

  it('shift market demand with the season', () => {
    const winter = advance(beforeDay(newGame(), 30), defs, 1).state;
    const spring = advance(beforeDay(newGame(), 40), defs, 1).state;
    const sold = (game: GameState) => 1000 - island(game, 'b').market.coal!.stock;
    // Demand 100 a day (±10 % noise), three times as much in winter.
    expect(sold(spring)).toBeGreaterThanOrEqual(90);
    expect(sold(spring)).toBeLessThanOrEqual(110);
    expect(sold(winter)).toBeGreaterThanOrEqual(270);
  });
});

describe('spoilage', () => {
  function fishGame(): GameState {
    const game = beforeDay(newGame(), 1);
    island(game, 'a').storage.fish = 20;
    island(game, 'b').storage.fish = 20;
    Object.values(game.ships)[0]!.cargo = { fish: 10 };
    return game;
  }

  it('eats refrigerated goods in storage, unless the island has a cold store', () => {
    const { state, events } = step(fishGame(), defs);
    expect(island(state, 'a').storage.fish).toBe(18);
    expect(island(state, 'b').storage.fish).toBe(20);
    // Reefers keep their cargo fresh.
    expect(Object.values(state.ships)[0]!.cargo.fish).toBe(10);
    expect(events).toContainEqual(
      expect.objectContaining({
        type: 'goodsSpoiled',
        islandId: 'a',
        lost: [{ good: 'fish', amount: 2 }],
      }),
    );
    expect(spoilPercent(state, defs, island(state, 'a'), 'fish')).toBe(10);
    expect(spoilPercent(state, defs, island(state, 'b'), 'fish')).toBe(0);
    expect(spoilPercent(state, defs, island(state, 'a'), 'ore')).toBe(0);
  });

  it('goes faster in summer and slower in winter; small stocks spoil completely', () => {
    const summer = beforeDay(fishGame(), 11);
    expect(island(step(summer, defs).state, 'a').storage.fish).toBe(17);
    const winter = beforeDay(fishGame(), 31);
    expect(island(step(winter, defs).state, 'a').storage.fish).toBe(19);
    const one = fishGame();
    island(one, 'a').storage.fish = 1;
    expect(island(step(one, defs).state, 'a').storage.fish).toBeUndefined();
  });

  it('can be switched off, and never happens in campaigns or offline catch-up', () => {
    const off = step(fishGame(), defs, [
      { type: 'setFeature', feature: 'spoilage', enabled: false },
    ]).state;
    expect(spoilageActive(off)).toBe(false);
    expect(island(off, 'a').storage.fish).toBe(20);

    const campaign = fishGame();
    campaign.progress.mode = 'campaign';
    expect(island(step(campaign, defs).state, 'a').storage.fish).toBe(20);

    const away = advance(fishGame(), defs, 1, [], { safeMode: true }).state;
    expect(island(away, 'a').storage.fish).toBe(20);
  });
});
