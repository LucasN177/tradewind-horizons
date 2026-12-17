import { describe, expect, it } from 'vitest';
import type { GameDefinitions, ScenarioDef } from './model/definitions.ts';
import type { GameState, SeaFind } from './model/state.ts';
import { createNewGame } from './newGame.ts';
import { advance, step } from './simulation.ts';
import {
  cellKey,
  EXPLORE_CELL,
  fogActive,
  isDiscovered,
  SHIP_SIGHT,
  START_SIGHT,
  WRECK_SALVAGE_TICKS,
} from './systems/exploration.ts';
import { testDefs, testScenario } from './testing/fixtures.ts';
import { firstShip } from './testing/helpers.ts';
import { TICKS_PER_DAY, TICKS_PER_HOUR } from './time.ts';

/** Test content: a research ship, a salvage ship and steel for wreck cargo. */
const defs: GameDefinitions = {
  ...testDefs,
  goods: { ...testDefs.goods, steel: { id: 'steel', name: 'Stahl' } },
  ships: {
    ...testDefs.ships,
    scout: { ...testDefs.ships.boat!, id: 'scout', capacity: 0, noCargo: true, scoutRange: 600 },
    salvager: { ...testDefs.ships.boat!, id: 'salvager', salvage: true, capacity: 40 },
  },
};

/** A at (0,0) is home, B and three more nearby; C far away (1000,0) and developable for money. */
const scenario: ScenarioDef = {
  ...testScenario,
  islands: [
    ...testScenario.islands,
    // Three more close neighbours: together with B the four islands known from the start.
    ...[
      [-60, 0],
      [0, -60],
      [-60, -60],
    ].map(([x, y], i) => ({
      id: `n${i}`,
      name: `N${i}`,
      position: { x: x!, y: y! },
      buildSlots: 1,
      storageCapacity: 20,
      unlockCost: 100,
      market: [],
    })),
    {
      id: 'c',
      name: 'C',
      position: { x: 1000, y: 0 },
      buildSlots: 1,
      storageCapacity: 20,
      unlockCost: 100,
      market: [],
    },
  ],
};

const newGame = (): GameState => createNewGame(defs, scenario, 1);
const island = (game: GameState, id: string) => game.islands[id]!;

/** Parks the first ship at a point in open water (anchored), optionally as another type. */
function anchorAt(game: GameState, x: number, y: number, type?: string): GameState {
  const ship = firstShip(game);
  if (type) ship.type = type;
  ship.cargo = {};
  ship.location = { kind: 'anchored', position: { x, y } };
  return game;
}

describe('fog', () => {
  it('hides far islands in new endless games', () => {
    const game = newGame();
    expect(START_SIGHT).toBeLessThan(1000);
    expect(isDiscovered(game, island(game, 'b'))).toBe(true);
    expect(island(game, 'c').discovered).toBe(false);
    expect(isDiscovered(game, island(game, 'c'))).toBe(false);

    const campaign = createNewGame(
      defs,
      {
        ...scenario,
        mode: 'campaign',
        timeLimitDays: 30,
        goals: [{ id: 'g', kind: 'money', amount: 1 }],
      },
      1,
    );
    expect(island(campaign, 'c').discovered).toBeUndefined();
    expect(fogActive(campaign)).toBe(false);
  });

  it('keeps hidden islands from being developed', () => {
    const result = step(newGame(), defs, [{ type: 'unlockIsland', islandId: 'c' }]);
    expect(result.events).toContainEqual(
      expect.objectContaining({ type: 'commandRejected', reason: 'undiscovered' }),
    );
    expect(island(result.state, 'c').unlocked).toBe(false);
  });

  it('lifts when a ship comes within sight; a research ship sees further', () => {
    const near = anchorAt(newGame(), 1000 - SHIP_SIGHT + 10, 0);
    const found = advance(near, defs, TICKS_PER_HOUR);
    expect(island(found.state, 'c').discovered).toBe(true);
    expect(found.events).toContainEqual(
      expect.objectContaining({ type: 'islandDiscovered', islandId: 'c' }),
    );

    const far = advance(anchorAt(newGame(), 500, 0), defs, TICKS_PER_HOUR).state;
    expect(island(far, 'c').discovered).toBe(false);
    const scout = advance(anchorAt(newGame(), 500, 0, 'scout'), defs, TICKS_PER_HOUR).state;
    expect(island(scout, 'c').discovered).toBe(true);
  });

  it('always knows the four nearest islands', () => {
    const lonely = createNewGame(
      defs,
      { ...scenario, islands: scenario.islands.filter((i) => !i.id.startsWith('n')) },
      1,
    );
    expect(island(lonely, 'c').discovered).toBeUndefined();
  });

  it('remembers the sea a ship has seen, also after it sailed on', () => {
    const game = newGame();
    const cell = cellKey(Math.floor(700 / EXPLORE_CELL), 0);
    expect(game.world.explored).not.toContain(cell);
    const seen = advance(anchorAt(game, 700, 40), defs, TICKS_PER_HOUR).state;
    expect(seen.world.explored).toContain(cell);
    const later = advance(anchorAt(seen, -300, 0), defs, 3 * TICKS_PER_HOUR).state;
    expect(later.world.explored).toContain(cell);
  });

  it('can be switched off: every island is known again', () => {
    const off = step(newGame(), defs, [{ type: 'setFeature', feature: 'fog', enabled: false }]);
    expect(isDiscovered(off.state, island(off.state, 'c'))).toBe(true);
    const unlocked = step(off.state, defs, [{ type: 'unlockIsland', islandId: 'c' }]).state;
    expect(island(unlocked, 'c').unlocked).toBe(true);
  });
});

describe('wrecks and flotsam', () => {
  function withFind(game: GameState, kind: SeaFind['kind']): GameState {
    game.world.finds = [
      { id: 'f', kind, position: { x: 500, y: 500 }, expiresTick: game.tick + TICKS_PER_DAY },
    ];
    return game;
  }

  it('appear at sea from time to time, away from the islands, and drift off again', () => {
    const { state, events } = advance(newGame(), defs, 20 * TICKS_PER_DAY);
    expect(events.some((e) => e.type === 'findAppeared')).toBe(true);
    for (const find of state.world.finds ?? []) {
      expect(find.expiresTick).toBeGreaterThan(state.tick);
      for (const i of Object.values(state.islands))
        expect(
          Math.hypot(i.position.x - find.position.x, i.position.y - find.position.y),
        ).toBeGreaterThanOrEqual(110);
    }
  });

  it('flotsam is picked up by any ship passing by', () => {
    const game = withFind(anchorAt(newGame(), 510, 500), 'flotsam');
    const money = game.money;
    const { state, events } = advance(game, defs, TICKS_PER_HOUR);
    expect(state.world.finds).toEqual([]);
    const collected = events.find((e) => e.type === 'flotsamCollected');
    if (collected?.type !== 'flotsamCollected') throw new Error('nothing collected');
    expect(state.money).toBeGreaterThanOrEqual(money + collected.amount - 1_000);
    expect(collected.amount).toBeGreaterThanOrEqual(400_00);
  });

  it('a wreck needs a salvage ship anchored next to it for some hours', () => {
    const boat = advance(
      withFind(anchorAt(newGame(), 500, 500), 'wreck'),
      defs,
      12 * TICKS_PER_HOUR,
    );
    expect(boat.state.world.finds).toHaveLength(1);

    const game = withFind(anchorAt(newGame(), 500, 500, 'salvager'), 'wreck');
    const halfway = advance(game, defs, WRECK_SALVAGE_TICKS - TICKS_PER_HOUR).state;
    expect(halfway.world.finds?.[0]?.progress).toBe(WRECK_SALVAGE_TICKS - TICKS_PER_HOUR);
    const { state, events } = advance(halfway, defs, TICKS_PER_HOUR);
    expect(state.world.finds).toEqual([]);
    const salvaged = events.find((e) => e.type === 'wreckSalvaged');
    if (salvaged?.type !== 'wreckSalvaged') throw new Error('not salvaged');
    expect(salvaged.amount).toBeGreaterThanOrEqual(4_000_00);
    expect(salvaged.goods[0]?.good).toBe('steel');
    expect(firstShip(state).cargo.steel).toBe(salvaged.goods[0]?.amount);
  });

  it('can be switched off', () => {
    const game = withFind(anchorAt(newGame(), 510, 500), 'flotsam');
    game.world.wrecks = false;
    const { events } = advance(game, defs, 20 * TICKS_PER_DAY);
    expect(events.some((e) => e.type === 'flotsamCollected' || e.type === 'findAppeared')).toBe(
      false,
    );
  });
});
