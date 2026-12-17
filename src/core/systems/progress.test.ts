import { describe, expect, it } from 'vitest';
import type { GameDefinitions, ScenarioDef } from '../model/definitions.ts';
import { createNewGame } from '../newGame.ts';
import { advance, step } from '../simulation.ts';
import { newTestGame, testDefs, testScenario } from '../testing/fixtures.ts';
import { firstShip, oreAtoB, withRoute } from '../testing/helpers.ts';
import { TICKS_PER_DAY, TICKS_PER_HOUR } from '../time.ts';
import { BANKRUPTCY_DAYS, cargoRefusal, goalProgress, REPUTATION_START } from './progress.ts';

const campaign: ScenarioDef = {
  ...testScenario,
  mode: 'campaign',
  timeLimitDays: 3,
  goals: [
    { id: 'rich', kind: 'money', amount: 12_000 },
    { id: 'two-mines', kind: 'building', buildingType: 'mine', count: 2 },
  ],
};

describe('goals and campaign', () => {
  it('measures goal progress', () => {
    const game = createNewGame(testDefs, campaign, 1);
    expect(goalProgress(game, campaign.goals[0]!)).toEqual({ current: 10_000, target: 12_000 });
    expect(goalProgress(game, campaign.goals[1]!)).toEqual({ current: 1, target: 2 });
  });

  it('is won once every goal is reached', () => {
    const game = createNewGame(testDefs, campaign, 1);
    game.money = 20_000;
    const { state, events } = advance(game, testDefs, TICKS_PER_HOUR, [
      { type: 'buildBuilding', islandId: 'a', buildingType: 'mine' },
    ]);
    expect(events.filter((e) => e.type === 'goalCompleted')).toHaveLength(2);
    expect(state.progress.status).toBe('won');
    // A finished game stands still and refuses commands …
    const frozen = step(state, testDefs, [{ type: 'upgradePort', islandId: 'a' }]);
    expect(frozen.state.tick).toBe(state.tick);
    expect(frozen.events[0]).toMatchObject({ reason: 'game_over' });
    // … until the player continues in endless mode.
    const continued = advance(state, testDefs, 10, [{ type: 'continueEndless' }]).state;
    expect(continued.progress).toMatchObject({
      mode: 'endless',
      status: 'running',
      timeLimitTick: null,
    });
    expect(continued.tick).toBe(state.tick + 10);
  });

  it('is lost when time runs out', () => {
    const result = advance(createNewGame(testDefs, campaign, 1), testDefs, 3 * TICKS_PER_DAY);
    expect(result.state.progress).toMatchObject({ status: 'lost', lossReason: 'time_up' });
    expect(result.events.some((e) => e.type === 'gameLost')).toBe(true);
  });

  it('only continues a won game', () => {
    const { events } = step(newTestGame(), testDefs, [{ type: 'continueEndless' }]);
    expect(events[0]).toMatchObject({ reason: 'not_won' });
  });
});

describe('bankruptcy', () => {
  it('warns every day in the red and ends the game after a week', () => {
    const game = newTestGame();
    game.money = -1;
    const result = advance(game, testDefs, BANKRUPTCY_DAYS * TICKS_PER_DAY);
    const warnings = result.events.filter((e) => e.type === 'bankruptcyWarning');
    expect(warnings.map((e) => (e.type === 'bankruptcyWarning' ? e.daysLeft : 0))).toEqual([
      6, 5, 4, 3, 2, 1,
    ]);
    expect(result.state.progress).toMatchObject({ status: 'lost', lossReason: 'bankrupt' });
  });

  it('resets the count once the balance is positive again', () => {
    const game = newTestGame();
    game.money = -1;
    const red = advance(game, testDefs, 3 * TICKS_PER_DAY).state;
    expect(red.progress.negativeDays).toBe(3);
    red.money = 50_000;
    expect(advance(red, testDefs, TICKS_PER_DAY).state.progress.negativeDays).toBe(0);
  });
});

describe('reputation', () => {
  it('rises with fulfilled and falls with missed contracts', () => {
    const game = newTestGame();
    const contract = {
      good: 'ore',
      islandId: 'b',
      amount: 5,
      delivered: 0,
      reward: 1000,
      penalty: 250,
      status: 'active' as const,
      offerExpiresTick: 0,
      durationTicks: 100,
      deadlineTick: 100,
    };
    game.contracts.c1 = { id: 'c1', ...contract };
    game.contracts.c2 = { id: 'c2', ...contract, good: 'metal' };
    game.islands.b!.storage.ore = 5;
    const result = advance(game, testDefs, 100, [{ type: 'deliverContract', contractId: 'c1' }]);
    expect(result.state.progress.reputation).toBe(REPUTATION_START + 5 - 10);
    expect(result.state.progress).toMatchObject({ contractsCompleted: 1, contractsFailed: 1 });
  });

  it('gates good offers behind reputation and locked islands', () => {
    const game = newTestGame();
    game.world.contractTemplates = [
      {
        good: 'ore',
        islandId: 'b',
        minAmount: 5,
        maxAmount: 5,
        premiumPercent: 10,
        durationDays: 2,
        minReputation: 80,
      },
    ];
    expect(Object.keys(advance(game, testDefs, 10 * TICKS_PER_DAY).state.contracts)).toHaveLength(
      0,
    );
    game.progress.reputation = 80;
    game.islands.b!.unlocked = false;
    expect(Object.keys(advance(game, testDefs, 10 * TICKS_PER_DAY).state.contracts)).toHaveLength(
      0,
    );
    game.islands.b!.unlocked = true;
    expect(
      Object.keys(advance(game, testDefs, 10 * TICKS_PER_DAY).state.contracts).length,
    ).toBeGreaterThan(0);
  });
});

const extendedDefs: GameDefinitions = {
  ...testDefs,
  goods: { ...testDefs.goods, fish: { id: 'fish', name: 'Fisch', refrigerated: true } },
  buildings: {
    ...testDefs.buildings,
    pond: {
      id: 'pond',
      name: 'Teich',
      cost: 100,
      upkeepPerDay: 0,
      cycleTicks: 10,
      inputs: [],
      outputs: [{ good: 'fish', amount: 1 }],
      requiresDeposit: true,
    },
  },
  ships: {
    ...testDefs.ships,
    cooler: { ...testDefs.ships.boat!, id: 'cooler', reefer: true },
    big: { ...testDefs.ships.boat!, id: 'big', requiresPortLevel: 1 },
    crane: { ...testDefs.ships.boat!, id: 'crane', ownGearUnitsPerHour: 600 },
  },
};

describe('islands and prerequisites', () => {
  it('develops locked islands for money', () => {
    const game = newTestGame();
    game.islands.b!.unlocked = false;
    game.islands.b!.unlockCost = 4000;
    const blocked = step(game, testDefs, [
      { type: 'createRoute', name: 'x', stops: oreAtoB },
      { type: 'sellGoods', islandId: 'b', good: 'ore', amount: 1 },
    ]);
    expect(blocked.events.map((e) => (e.type === 'commandRejected' ? e.reason : e.type))).toEqual([
      'island_locked',
      'island_locked',
    ]);
    const { state, events } = step(game, testDefs, [{ type: 'unlockIsland', islandId: 'b' }]);
    expect(state.islands.b!.unlocked).toBe(true);
    expect(state.money).toBe(6000);
    expect(events[0]).toMatchObject({ type: 'islandUnlocked', cost: 4000 });
  });

  it('builds deposit-bound buildings only where the deposit is', () => {
    const game = createNewGame(extendedDefs, testScenario, 1);
    const refused = step(game, extendedDefs, [
      { type: 'buildBuilding', islandId: 'a', buildingType: 'pond' },
    ]);
    expect(refused.events[0]).toMatchObject({ reason: 'no_deposit' });
    game.islands.a!.deposits = ['pond'];
    const built = step(game, extendedDefs, [
      { type: 'buildBuilding', islandId: 'a', buildingType: 'pond' },
    ]);
    expect(built.events[0]).toMatchObject({ type: 'buildingBuilt' });
  });

  it('needs big enough ports for big ships', () => {
    const game = createNewGame(extendedDefs, testScenario, 1);
    game.money = 100_000;
    const refused = step(game, extendedDefs, [{ type: 'buyShip', shipType: 'big', name: 'x' }]);
    expect(refused.events[0]).toMatchObject({ reason: 'port_too_small' });

    game.islands.a!.portLevel = 1;
    const state = advance(game, extendedDefs, 0, [
      { type: 'buyShip', shipType: 'big', name: 'Groß' },
      { type: 'createRoute', name: 'r', stops: oreAtoB },
    ]).state;
    const big = Object.values(state.ships).find((s) => s.type === 'big')!;
    const routeId = Object.keys(state.routes)[0]!;
    const assign = step(state, extendedDefs, [{ type: 'assignRoute', shipId: big.id, routeId }]);
    expect(assign.events[0]).toMatchObject({ reason: 'port_too_small' }); // island b is still a jetty
    state.islands.b!.portLevel = 1;
    expect(
      step(state, extendedDefs, [{ type: 'assignRoute', shipId: big.id, routeId }]).events[0],
    ).toMatchObject({
      type: 'routeAssigned',
    });
  });

  it('carries refrigerated goods only in reefers', () => {
    const game = createNewGame(extendedDefs, testScenario, 1);
    const stops = [
      { islandId: 'a', actions: [{ type: 'load' as const, good: 'fish', amount: 'all' as const }] },
      {
        islandId: 'b',
        actions: [{ type: 'unload' as const, good: 'fish', amount: 'all' as const }],
      },
    ];
    const withPlain = advance(game, extendedDefs, 0, [
      { type: 'createRoute', name: 'Fisch', stops },
    ]);
    const routeId = Object.keys(withPlain.state.routes)[0]!;
    const shipId = firstShip(withPlain.state).id;
    expect(
      step(withPlain.state, extendedDefs, [{ type: 'assignRoute', shipId, routeId }]).events[0],
    ).toMatchObject({
      reason: 'needs_reefer',
    });
    withPlain.state.ships[shipId]!.type = 'cooler';
    expect(
      step(withPlain.state, extendedDefs, [{ type: 'assignRoute', shipId, routeId }]).events[0],
    ).toMatchObject({
      type: 'routeAssigned',
    });
  });

  it('lets any hold carry refrigerated goods while spoilage is off', () => {
    const game = createNewGame(extendedDefs, testScenario, 1);
    const ship = firstShip(game);
    expect(cargoRefusal(game, extendedDefs, ship.type, 'fish')).toBe('needs_reefer');
    game.world.spoilage = false;
    expect(cargoRefusal(game, extendedDefs, ship.type, 'fish')).toBeNull();
  });

  it('handles cargo faster with own cranes', () => {
    const base = newTestGame();
    base.islands.a!.portLevel = 1; // Kai: 60 units/h, 30 ticks base
    base.islands.a!.storage.ore = 10;
    const plain = advance(withRoute(base, oreAtoB), testDefs, 1).state;
    expect(firstShip(plain).port.handlingTicks).toBe(40);

    const geared = createNewGame(extendedDefs, testScenario, 1);
    geared.islands.a!.portLevel = 1;
    geared.islands.a!.storage.ore = 10;
    geared.ships[firstShip(geared).id]!.type = 'crane';
    const fast = advance(
      withRoute(geared, oreAtoB, undefined, extendedDefs),
      extendedDefs,
      1,
    ).state;
    expect(firstShip(fast).port.handlingTicks).toBe(31); // 30 base + 10 units at 600/h
  });
});

describe('sell orders', () => {
  it('sells hourly from storage down to the minimum price', () => {
    const game = newTestGame();
    game.islands.b!.storage.ore = 20;
    const { state, events } = advance(game, testDefs, TICKS_PER_HOUR, [
      { type: 'setSellOrder', islandId: 'b', good: 'ore', minPrice: 180 },
    ]);
    const sold = events.find((e) => e.type === 'goodsSold');
    expect(sold).toBeDefined();
    const left = state.islands.b!.storage.ore ?? 0;
    expect(left).toBeGreaterThan(0); // stopped when the price fell below 180
    expect(left).toBeLessThan(20);
    expect(state.money).toBeGreaterThan(game.money);
  });

  it('keeps back what active contracts at the island still need', () => {
    const game = newTestGame();
    game.islands.b!.storage.ore = 20;
    game.contracts.c1 = {
      id: 'c1',
      good: 'ore',
      islandId: 'b',
      amount: 15,
      delivered: 3,
      reward: 1000,
      penalty: 250,
      status: 'active',
      offerExpiresTick: 0,
      durationTicks: 1000,
      deadlineTick: 1000,
    };
    const { state } = advance(game, testDefs, TICKS_PER_HOUR, [
      { type: 'setSellOrder', islandId: 'b', good: 'ore', minPrice: 1 },
    ]);
    expect(state.islands.b!.storage.ore).toBe(12);
  });

  it('can be removed and rejects bad prices', () => {
    const game = newTestGame();
    const set = step(game, testDefs, [
      { type: 'setSellOrder', islandId: 'b', good: 'ore', minPrice: 150 },
    ]).state;
    expect(set.islands.b!.sellOrders.ore).toBe(150);
    const cleared = step(set, testDefs, [
      { type: 'setSellOrder', islandId: 'b', good: 'ore', minPrice: null },
    ]).state;
    expect(cleared.islands.b!.sellOrders).toEqual({});
    const bad = step(game, testDefs, [
      { type: 'setSellOrder', islandId: 'a', good: 'metal', minPrice: 5 },
    ]);
    expect(bad.events[0]).toMatchObject({ reason: 'not_traded_here' });
  });
});
