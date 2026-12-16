import { describe, expect, it } from 'vitest';
import {
  advance,
  createNewGame,
  hasRank,
  quoteMaterials,
  TICKS_PER_DAY,
  type Command,
  type GameEvent,
  type GameState,
  type GoodAmount,
  type RouteStop,
  type ScenarioDef,
} from '../core/index.ts';
import {
  archipelagoScenario,
  containerAgeScenario,
  definitions,
  starterScenario,
  timberNorthScenario,
} from './index.ts';

/**
 * Balancing bots: simple, scripted players that show each campaign can be won in time
 * (and the endless start is profitable). They play without timing skill, so a real player
 * should finish clearly faster. Results are printed to help tune src/data.
 */
type Policy = (state: GameState, day: number) => Command[];

interface PlayResult {
  trace: string[];
  state: GameState;
  wonOnDay: number | null;
  rejected: string[];
}

function play(scenario: ScenarioDef, policy: Policy, days: number, seed = 1): PlayResult {
  let state = createNewGame(definitions, scenario, seed);
  const rejected: string[] = [];
  const trace: string[] = [];
  for (let day = 0; day < days; day++) {
    const result = advance(state, definitions, TICKS_PER_DAY, policy(state, day));
    state = result.state;
    if (day % 10 === 9) trace.push(`d${day + 1}:${Math.round(state.money / 100)}`);
    for (const e of result.events as GameEvent[]) {
      if (e.type === 'commandRejected')
        rejected.push(`day ${day}: ${e.command.type} → ${e.reason}`);
    }
    if (state.progress.status === 'won') return { state, wonOnDay: day + 1, rejected, trace };
    if (state.progress.status === 'lost') break;
  }
  return { state, wonOnDay: null, rejected, trace };
}

/** Buys missing building materials at the island's market first; nothing if that (or the rank) isn't there yet. */
function withMaterials(
  state: GameState,
  islandId: string,
  materials: readonly GoodAmount[] | undefined,
  price: number,
  command: Command,
): Command[] {
  const required =
    command.type === 'buildBuilding'
      ? definitions.buildings[command.buildingType]?.requiresRank
      : command.type === 'buyShip'
        ? definitions.ships[command.shipType]?.requiresRank
        : command.type === 'upgradePort'
          ? definitions.ports[state.islands[islandId]!.portLevel + 1]?.requiresRank
          : undefined;
  if (!hasRank(state, definitions, required)) return [];
  const quote = quoteMaterials(state.islands[islandId]!, materials);
  if (!quote.purchase || state.money < price + quote.purchaseCost) return [];
  return [...quote.purchase, command];
}

function route(name: string, stops: RouteStop[]): Command {
  return { type: 'createRoute', name, stops };
}

function shipsOfType(state: GameState, type: string): string[] {
  return Object.values(state.ships)
    .filter((s) => s.type === type)
    .map((s) => s.id)
    .sort();
}

/** Accepts offers for goods we make, and delivers from storage whatever is there. */
function handleContracts(state: GameState, goods: readonly string[]): Command[] {
  const commands: Command[] = [];
  const busy = new Set(
    Object.values(state.contracts)
      .filter((c) => c.status === 'active')
      .map((c) => c.good),
  );
  for (const c of Object.values(state.contracts)) {
    // One running contract per good at a time: a cautious player, not a greedy one.
    if (c.status === 'offered' && goods.includes(c.good) && !busy.has(c.good)) {
      busy.add(c.good);
      commands.push({ type: 'acceptContract', contractId: c.id });
    }
    if (c.status === 'active' && (state.islands[c.islandId]?.storage[c.good] ?? 0) > 0) {
      commands.push({ type: 'deliverContract', contractId: c.id });
    }
  }
  return commands;
}

function summary(name: string, r: PlayResult): string {
  const p = r.state.progress;
  return `${name}: ${r.wonOnDay ? `won on day ${r.wonOnDay}` : `${p.status} (${p.lossReason ?? '-'})`}, money ${Math.round(r.state.money / 100)} €, goals ${p.completedGoals.join(',')}, contracts ${p.contractsCompleted}/${p.contractsFailed}, rep ${p.reputation} | ${r.trace.join(' ')}`;
}

const starterBot: Policy = (state, day) => {
  const commands: Command[] = [];
  if (day === 0) {
    const shipId = Object.keys(state.ships)[0]!;
    commands.push(
      route('Mehl nach Ostkap', [
        { islandId: 'west-bay', actions: [{ type: 'load', good: 'flour', amount: 'all' }] },
        { islandId: 'east-cape', actions: [{ type: 'unload', good: 'flour', amount: 'all' }] },
      ]),
      { type: 'assignRoute', shipId, routeId: `route-${state.nextId}` },
      { type: 'buildBuilding', islandId: 'west-bay', buildingType: 'mill' },
      { type: 'buildBuilding', islandId: 'east-cape', buildingType: 'bakery' },
      { type: 'setSellOrder', islandId: 'east-cape', good: 'bread', minPrice: 16_00 },
    );
  }
  return [...commands, ...handleContracts(state, ['bread', 'flour'])];
};

const timberBot: Policy = (state, day) => {
  const commands: Command[] = [];
  const planksRoute: RouteStop[] = [
    { islandId: 'woodend', actions: [{ type: 'load', good: 'planks', amount: 'all' }] },
    { islandId: 'north-haven', actions: [{ type: 'unload', good: 'planks', amount: 'all' }] },
  ];
  if (day === 0) {
    commands.push(
      route('Bretter', planksRoute),
      {
        type: 'assignRoute',
        shipId: Object.keys(state.ships)[0]!,
        routeId: `route-${state.nextId}`,
      },
      { type: 'buildBuilding', islandId: 'woodend', buildingType: 'sawmill' },
      { type: 'setSellOrder', islandId: 'north-haven', good: 'planks', minPrice: 14_00 },
    );
  }
  const woodend = state.islands.woodend!;
  if (woodend.portLevel === 0 && state.money > 9_000_00) {
    const quay = definitions.ports[1]!;
    commands.push(
      ...withMaterials(state, 'woodend', quay.upgradeMaterials, quay.upgradeCost, {
        type: 'upgradePort',
        islandId: 'woodend',
      }),
    );
  }
  const coasters = shipsOfType(state, 'coaster');
  if (coasters.length === 0 && woodend.portLevel > 0 && state.money > 18_500_00) {
    const coaster = definitions.ships.coaster!;
    commands.push(
      ...withMaterials(state, 'woodend', coaster.materials, coaster.cost, {
        type: 'buyShip',
        shipType: 'coaster',
        name: 'Stahlmöwe',
      }),
    );
  }
  const routeId = Object.keys(state.routes)[0];
  for (const id of coasters) {
    if (routeId && state.ships[id]?.routeId === null)
      commands.push({ type: 'assignRoute', shipId: id, routeId });
  }
  return [...commands, ...handleContracts(state, ['planks', 'logs'])];
};

const containerBot: Policy = (state, day) => {
  const commands: Command[] = [];
  const steelRoute: RouteStop[] = [
    { islandId: 'ironrock', actions: [{ type: 'load', good: 'steel', amount: 'all' }] },
    { islandId: 'grand-port', actions: [{ type: 'unload', good: 'steel', amount: 'all' }] },
  ];
  const [coaster] = shipsOfType(state, 'coaster');
  if (day === 0) {
    commands.push(
      route('Stahl', steelRoute),
      { type: 'assignRoute', shipId: coaster!, routeId: `route-${state.nextId}` },
      ...withMaterials(state, 'ironrock', definitions.buildings.steelworks!.materials, 0, {
        type: 'buildBuilding',
        islandId: 'ironrock',
        buildingType: 'steelworks',
      }),
      { type: 'setSellOrder', islandId: 'grand-port', good: 'steel', minPrice: 30_00 },
      { type: 'setSellOrder', islandId: 'grand-port', good: 'electronics', minPrice: 80_00 },
    );
  }
  const cove = state.islands['copper-cove']!;
  const has = (type: string) => Object.values(state.buildings).some((b) => b.type === type);
  if (!cove.unlocked && state.money > 22_000_00)
    commands.push({ type: 'unlockIsland', islandId: 'copper-cove' });
  if (cove.unlocked && !has('copperMine') && state.money > 10_000_00) {
    commands.push(
      ...withMaterials(state, 'copper-cove', definitions.buildings.copperMine!.materials, 0, {
        type: 'buildBuilding',
        islandId: 'copper-cove',
        buildingType: 'copperMine',
      }),
    );
  }
  // Once the copper mine runs, a cutter brings steel to Kupferbucht: material for the factory
  // (which needs the top rank) and later its input; electronics go on to the big port.
  const ring = Object.values(state.routes).some((r) => r.name === 'Kupferbucht-Ring');
  if (has('copperMine') && !ring) {
    commands.push(
      route('Kupferbucht-Ring', [
        { islandId: 'ironrock', actions: [{ type: 'load', good: 'steel', amount: 40 }] },
        {
          islandId: 'copper-cove',
          actions: [
            { type: 'unload', good: 'steel', amount: 'all' },
            { type: 'load', good: 'electronics', amount: 'all' },
          ],
        },
        {
          islandId: 'grand-port',
          actions: [{ type: 'unload', good: 'electronics', amount: 'all' }],
        },
      ]),
      {
        type: 'assignRoute',
        shipId: shipsOfType(state, 'wooden-cutter')[0]!,
        routeId: `route-${state.nextId}`,
      },
    );
  }
  const factory = definitions.buildings.electronicsFactory!;
  if (has('copperMine') && !has('electronicsFactory') && state.money > 32_000_00) {
    commands.push(
      ...withMaterials(state, 'copper-cove', factory.materials, factory.cost, {
        type: 'buildBuilding',
        islandId: 'copper-cove',
        buildingType: 'electronicsFactory',
      }),
    );
  }
  const ironrock = state.islands.ironrock!;
  if (has('electronicsFactory') && ironrock.portLevel < 3) {
    const next = definitions.ports[ironrock.portLevel + 1]!;
    if (state.money > next.upgradeCost + 5_000_00)
      commands.push(
        ...withMaterials(state, 'ironrock', next.upgradeMaterials, next.upgradeCost, {
          type: 'upgradePort',
          islandId: 'ironrock',
        }),
      );
  }
  const feeders = shipsOfType(state, 'feeder');
  if (ironrock.portLevel === 3 && feeders.length === 0 && state.money > 82_000_00) {
    const feeder = definitions.ships.feeder!;
    commands.push(
      ...withMaterials(state, 'ironrock', feeder.materials, feeder.cost, {
        type: 'buyShip',
        shipType: 'feeder',
        name: 'Neue Zeit',
      }),
    );
  }
  for (const id of feeders) {
    if (state.ships[id]?.routeId === null)
      commands.push({ type: 'assignRoute', shipId: id, routeId: Object.keys(state.routes)[0]! });
  }
  // Electronics contracts only once the factory runs; missed ones would cost reputation.
  const goods = has('electronicsFactory') ? ['steel', 'electronics'] : ['steel'];
  return [...commands, ...handleContracts(state, goods)];
};

const endlessBot: Policy = (state, day) => [
  ...(day === 0 ? starterBot(state, 0).filter((c) => c.type !== 'setSellOrder') : []),
  ...(day === 0
    ? [{ type: 'setSellOrder', islandId: 'east-cape', good: 'bread', minPrice: 16_00 } as Command]
    : []),
  ...handleContracts(state, ['bread']),
];

describe('balancing', () => {
  it('campaign 1 "Zwei Inseln" can be won in time', () => {
    for (const seed of [1, 2, 3]) {
      const result = play(starterScenario, starterBot, starterScenario.timeLimitDays!, seed);
      console.log(summary(`${'Zwei Inseln'} #${seed}`, result));
      expect(result.rejected).toEqual([]);
      expect(result.wonOnDay).not.toBeNull();
    }
  });

  it('campaign 2 "Holz für den Norden" can be won in time', () => {
    for (const seed of [1, 2, 3]) {
      const result = play(timberNorthScenario, timberBot, timberNorthScenario.timeLimitDays!, seed);
      console.log(summary(`${'Holz für den Norden'} #${seed}`, result));
      expect(result.rejected).toEqual([]);
      expect(result.wonOnDay).not.toBeNull();
    }
  });

  it('campaign 3 "Das Containerzeitalter" can be won in time', () => {
    for (const seed of [1, 2, 3]) {
      const result = play(
        containerAgeScenario,
        containerBot,
        containerAgeScenario.timeLimitDays!,
        seed,
      );
      console.log(summary(`${'Containerzeitalter'} #${seed}`, result));
      expect(result.rejected).toEqual([]);
      expect(result.wonOnDay).not.toBeNull();
    }
  });

  it('the endless start is profitable and survives', () => {
    const result = play(archipelagoScenario, endlessBot, 60);
    console.log(summary('Smaragd-Archipel (60 Tage)', result));
    expect(result.state.progress.status).toBe('running');
    expect(result.state.money).toBeGreaterThan(archipelagoScenario.startMoney);
  });
});
