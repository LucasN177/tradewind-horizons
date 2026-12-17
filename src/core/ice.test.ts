import { describe, expect, it } from 'vitest';
import type { GameDefinitions, ScenarioDef } from './model/definitions.ts';
import type { GameState, RouteStop } from './model/state.ts';
import { createNewGame } from './newGame.ts';
import { advance, step } from './simulation.ts';
import { iceActive, icyIslands, isFrozen, isNorthern } from './systems/ice.ts';
import { testDefs, testScenario } from './testing/fixtures.ts';
import { firstShip, withRoute } from './testing/helpers.ts';
import { TICKS_PER_DAY } from './time.ts';

/** Test content: an icebreaker. */
const defs: GameDefinitions = {
  ...testDefs,
  ships: {
    ...testDefs.ships,
    breaker: {
      ...testDefs.ships.boat!,
      id: 'breaker',
      capacity: 0,
      noCargo: true,
      icebreaker: true,
    },
  },
};

/** A, the main island, at (0,0); B at (30,40); C far in the north at (0,-200). */
const scenario: ScenarioDef = {
  ...testScenario,
  islands: [
    ...testScenario.islands,
    {
      id: 'c',
      name: 'C',
      position: { x: 0, y: -200 },
      buildSlots: 1,
      storageCapacity: 20,
      market: [],
    },
  ],
};

/** A game at the given day, one tick after the day started. */
function gameOnDay(day: number): GameState {
  const game = createNewGame(defs, scenario, 1);
  game.tick = day * TICKS_PER_DAY + 1;
  return game;
}

const WINTER = 30;
const AUTUMN = 20;
const toC: RouteStop[] = [
  { islandId: 'a', actions: [] },
  { islandId: 'c', actions: [] },
];
const island = (game: GameState, id: string) => game.islands[id]!;

function addIcebreaker(game: GameState, islandId: string): void {
  game.ships.breaker = {
    ...structuredClone(firstShip(game)),
    id: 'breaker',
    type: 'breaker',
    name: 'Eisbär',
    cargo: {},
    routeId: null,
    location: { kind: 'docked', islandId },
  };
}

describe('ice', () => {
  it('freezes only the northern ports, never the main island', () => {
    const game = gameOnDay(WINTER);
    expect(isNorthern(game, island(game, 'c'))).toBe(true);
    expect(isNorthern(game, island(game, 'b'))).toBe(false);
    expect(isNorthern(game, island(game, 'a'))).toBe(false);
    expect(icyIslands(game).map((i) => i.id)).toEqual(['c']);
    expect(isFrozen(game, defs, island(game, 'c'))).toBe(true);
    expect(isFrozen(gameOnDay(AUTUMN), defs, island(game, 'c'))).toBe(false);
  });

  it('can be switched off, needs seasons and stays out of campaigns', () => {
    const off = step(gameOnDay(WINTER), defs, [
      { type: 'setFeature', feature: 'ice', enabled: false },
    ]).state;
    expect(iceActive(off)).toBe(false);
    expect(isFrozen(off, defs, island(off, 'c'))).toBe(false);

    const noSeasons = gameOnDay(WINTER);
    noSeasons.world.seasons = false;
    expect(iceActive(noSeasons)).toBe(false);

    const campaign = gameOnDay(WINTER);
    campaign.progress.mode = 'campaign';
    expect(iceActive(campaign)).toBe(false);
  });

  it('keeps ships on a route in port while the destination is frozen', () => {
    const result = advance(withRoute(gameOnDay(WINTER), toC, undefined, defs), defs, 30);
    const ship = firstShip(result.state);
    expect(ship.location).toEqual({ kind: 'docked', islandId: 'a' });
    expect(ship.port.status).toBe('icebound');
    expect(result.events.filter((e) => e.type === 'shipIcebound')).toHaveLength(1);

    // In autumn the same route sails.
    const autumn = advance(withRoute(gameOnDay(AUTUMN), toC, undefined, defs), defs, 30);
    expect(firstShip(autumn.state).location.kind).toBe('sailing');
  });

  it('refuses manual courses to or from a frozen port', () => {
    const game = gameOnDay(WINTER);
    const result = step(game, defs, [
      { type: 'moveShip', shipId: firstShip(game).id, target: { kind: 'island', islandId: 'c' } },
    ]);
    expect(result.events).toContainEqual(
      expect.objectContaining({ type: 'commandRejected', reason: 'frozen' }),
    );
  });

  it('stays open while an icebreaker lies there, and icebreakers sail through the ice', () => {
    const game = gameOnDay(WINTER);
    addIcebreaker(game, 'c');
    expect(isFrozen(game, defs, island(game, 'c'))).toBe(false);
    const result = advance(withRoute(game, toC, [firstShip(game).id], defs), defs, 30);
    expect(firstShip(result.state).location.kind).toBe('sailing');

    const free = gameOnDay(WINTER);
    addIcebreaker(free, 'a');
    const sailed = step(free, defs, [
      { type: 'moveShip', shipId: 'breaker', target: { kind: 'island', islandId: 'c' } },
    ]);
    expect(sailed.events.some((e) => e.type === 'commandRejected')).toBe(false);
    expect(sailed.state.ships.breaker!.location.kind).toBe('voyage');
  });

  it('warns three days before winter and reports frozen and thawed ports', () => {
    const at = (day: number) => {
      const game = createNewGame(defs, scenario, 1);
      game.tick = day * TICKS_PER_DAY - 1;
      return step(game, defs).events.map((e) => e.type);
    };
    expect(at(27)).toContain('iceWarning');
    expect(at(30)).toContain('portsFrozen');
    expect(at(40)).toContain('portsThawed');
    expect(at(35)).not.toContain('portsFrozen');
  });
});
