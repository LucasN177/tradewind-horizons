import { describe, expect, it } from 'vitest';
import type { Command } from './model/commands.ts';
import type { GameDefinitions } from './model/definitions.ts';
import type { GameEvent } from './model/events.ts';
import type { GameState } from './model/state.ts';
import { advance, step } from './simulation.ts';
import { constructionCost, prosperityLevel, shipyardIslands } from './systems/islandLife.ts';
import { newTestGame, testDefs } from './testing/fixtures.ts';

/** Test content: a house that eats ore, a market hall, a shipping office and a design office. */
const defs: GameDefinitions = {
  ...testDefs,
  buildings: {
    ...testDefs.buildings,
    house: {
      id: 'house',
      name: 'Haus',
      cost: 1000,
      upkeepPerDay: 0,
      cycleTicks: 10,
      inputs: [{ good: 'ore', amount: 1 }],
      outputs: [],
      incomePerCycle: 500,
      growthPerCycle: 60,
    },
    hall: {
      id: 'hall',
      name: 'Halle',
      cost: 1000,
      upkeepPerDay: 0,
      cycleTicks: 10,
      inputs: [],
      outputs: [],
      maxPerIsland: 1,
      marketBonusPercent: 10,
      demandBonusPercent: 20,
    },
    office: {
      id: 'office',
      name: 'Kontor',
      cost: 1000,
      upkeepPerDay: 0,
      cycleTicks: 10,
      inputs: [],
      outputs: [],
      headquarters: true,
    },
    drafting: {
      id: 'drafting',
      name: 'Büro',
      cost: 1000,
      upkeepPerDay: 0,
      cycleTicks: 10,
      inputs: [],
      outputs: [],
      costDiscountPercent: 50,
    },
  },
};

function richGame(): GameState {
  const game = newTestGame();
  game.money = 1_000_000;
  // Free the slots on A (the mine) and B.
  game.buildings = {};
  game.islands.a!.buildSlots = 3;
  game.islands.b!.buildSlots = 3;
  return game;
}

function run(game: GameState, commands: Command[]): { state: GameState; events: GameEvent[] } {
  const result = step(game, defs, commands);
  return { state: result.state, events: [...result.events] };
}

function rejection(events: readonly GameEvent[]): string | undefined {
  const e = events.find((x) => x.type === 'commandRejected');
  return e?.type === 'commandRejected' ? e.reason : undefined;
}

describe('island life', () => {
  it('housing eats goods, pays rent and lets the island grow', () => {
    let { state } = run(richGame(), [
      { type: 'buildBuilding', islandId: 'a', buildingType: 'house' },
    ]);
    state.islands.a!.storage.ore = 5;
    const money = state.money;
    const basePrice = state.islands.a!.market.ore!.basePrice;

    const result = advance(state, defs, 21);
    state = result.state;
    // Two finished cycles: two ore eaten, two rents, 120 prosperity → level 1.
    expect(state.islands.a!.storage.ore).toBe(2);
    expect(state.money).toBeGreaterThanOrEqual(money + 1000 - 100);
    expect(prosperityLevel(state.islands.a!)).toBe(1);
    expect(state.islands.a!.buildSlots).toBe(4);
    expect(result.events).toContainEqual(
      expect.objectContaining({ type: 'islandGrew', islandId: 'a', level: 1 }),
    );
    expect(state.islands.a!.market.ore!.basePrice).toBe(Math.round(basePrice * 1.05));
    expect(state.finances.days.at(-1)?.amounts.rent).toBe(1000);
  });

  it('pays nothing while the residents have nothing to eat', () => {
    let { state } = run(richGame(), [
      { type: 'buildBuilding', islandId: 'a', buildingType: 'house' },
    ]);
    state.islands.a!.storage.ore = 0;
    state = advance(state, defs, 30).state;
    expect(state.islands.a!.prosperity ?? 0).toBe(0);
    expect(Object.values(state.buildings)[0]?.status).toBe('missing_input');
  });

  it('a market hall raises prices and demand until it is sold, one per island', () => {
    const before = richGame().islands.b!.market.ore!;
    let { state, events } = run(richGame(), [
      { type: 'buildBuilding', islandId: 'b', buildingType: 'hall' },
    ]);
    expect(rejection(events)).toBeUndefined();
    expect(state.islands.b!.market.ore!.basePrice).toBe(220);
    expect(state.islands.b!.market.ore!.demandPerDay).toBe(120);
    expect(state.islands.b!.market.ore!.listPrice).toBe(before.basePrice);

    ({ events } = run(state, [{ type: 'buildBuilding', islandId: 'b', buildingType: 'hall' }]));
    expect(rejection(events)).toBe('limit_reached');

    const hallId = Object.keys(state.buildings)[0]!;
    ({ state } = run(state, [{ type: 'sellBuilding', buildingId: hallId }]));
    expect(state.islands.b!.market.ore!.basePrice).toBe(200);
    expect(state.islands.b!.market.ore!.demandPerDay).toBe(100);
  });

  it('a shipping office is a second shipyard', () => {
    const buy: Command = { type: 'buyShip', shipType: 'boat', name: 'Neu', islandId: 'b' };
    let { state, events } = run(richGame(), [buy]);
    expect(rejection(events)).toBe('not_a_shipyard');

    ({ state } = run(state, [{ type: 'buildBuilding', islandId: 'b', buildingType: 'office' }]));
    expect(shipyardIslands(state, defs)).toEqual(['a', 'b']);
    ({ state, events } = run(state, [buy]));
    expect(rejection(events)).toBeUndefined();
    const ship = Object.values(state.ships).find((s) => s.name === 'Neu');
    expect(ship?.location).toEqual({ kind: 'docked', islandId: 'b' });
  });

  it('a design office makes buildings and port upgrades cheaper', () => {
    let { state } = run(richGame(), [
      { type: 'buildBuilding', islandId: 'a', buildingType: 'drafting' },
    ]);
    expect(constructionCost(state, defs, 2000)).toBe(1000);
    const money = state.money;
    ({ state } = run(state, [{ type: 'buildBuilding', islandId: 'a', buildingType: 'smelter' }]));
    expect(money - state.money).toBe(1000);
    // A second office does not stack.
    ({ state } = run(state, [{ type: 'buildBuilding', islandId: 'b', buildingType: 'drafting' }]));
    expect(constructionCost(state, defs, 2000)).toBe(1000);
  });
});
