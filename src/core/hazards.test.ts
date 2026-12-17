import { describe, expect, it } from 'vitest';
import type { GameDefinitions } from './model/definitions.ts';
import type { GameState, Hurricane } from './model/state.ts';
import { createNewGame } from './newGame.ts';
import { advance, step } from './simulation.ts';
import { isStormy, RESCUE_FEE, RESCUE_HOURS, slowedBy } from './systems/hazards.ts';
import { testDefs, testScenario } from './testing/fixtures.ts';
import { firstShip } from './testing/helpers.ts';
import { TICKS_PER_DAY, TICKS_PER_HOUR } from './time.ts';

const defs: GameDefinitions = {
  ...testDefs,
  ships: {
    ...testDefs.ships,
    scout: { ...testDefs.ships.boat!, id: 'scout', scoutRange: 400 },
    tug: { ...testDefs.ships.boat!, id: 'tug', tug: true },
  },
};

function newGame(): GameState {
  const game = createNewGame(defs, testScenario, 1);
  game.money = 1_000_000_00;
  game.world.seasons = false;
  return game;
}

/** A raging hurricane standing still over a point. */
function hurricane(x: number, y: number, activeFromTick = 0): Hurricane {
  return {
    id: 'h',
    position: { x, y },
    velocity: { x: 0, y: 0 },
    radius: 150,
    activeFromTick,
    expiresTick: 100 * TICKS_PER_DAY,
  };
}

/** Sends the first ship (optionally of another type) towards (400, 0): 400 ticks at full speed. */
function sailing(game: GameState, type?: string): GameState {
  const ship = firstShip(game);
  if (type) ship.type = type;
  return step(game, defs, [
    { type: 'moveShip', shipId: ship.id, target: { kind: 'point', position: { x: 400, y: 0 } } },
  ]).state;
}

function elapsed(game: GameState): number {
  const location = firstShip(game).location;
  return location.kind === 'voyage' ? location.elapsedTicks : -1;
}

describe('fog banks', () => {
  it('halve the speed of ships without radar', () => {
    const clear = advance(sailing(newGame()), defs, 100).state;
    const foggy = newGame();
    foggy.world.fogBanks = [{ id: 'f', position: { x: 100, y: 0 }, radius: 300, expiresTick: 1e9 }];
    const slow = advance(sailing(foggy), defs, 100).state;
    expect(slowedBy(slow, defs, firstShip(slow))).toBe('fog');
    expect(elapsed(slow)).toBeLessThan(elapsed(clear) * 0.6);

    const scout = advance(sailing(structuredClone(foggy), 'scout'), defs, 100).state;
    expect(elapsed(scout)).toBe(elapsed(clear));
  });

  it('come and go, and can be switched off', () => {
    const { state } = advance(newGame(), defs, 10 * TICKS_PER_DAY);
    expect(state.world.fogBanks?.length).toBeGreaterThan(0);
    const off = newGame();
    off.world.seaFog = false;
    expect(advance(off, defs, 10 * TICKS_PER_DAY).state.world.fogBanks ?? []).toEqual([]);
  });
});

describe('hurricanes', () => {
  it('bring storm to the islands below them once they rage', () => {
    const game = newGame();
    game.world.storms = [hurricane(0, 0, TICKS_PER_DAY)];
    const home = game.islands.a!;
    expect(isStormy(game, home)).toBe(false);
    game.tick = TICKS_PER_DAY;
    expect(isStormy(game, home)).toBe(true);
    const { events } = step(game, defs, [
      { type: 'moveShip', shipId: firstShip(game).id, target: { kind: 'island', islandId: 'b' } },
    ]);
    expect(events).toContainEqual(
      expect.objectContaining({ type: 'commandRejected', reason: 'storm' }),
    );
  });

  it('are announced ahead, move across the sea and can be switched off', () => {
    const { state, events } = advance(newGame(), defs, 80 * TICKS_PER_DAY);
    expect(events.some((e) => e.type === 'hurricaneForecast')).toBe(true);
    expect(state.world.storms?.length ?? 0).toBeLessThanOrEqual(1);

    const game = newGame();
    game.world.storms = [{ ...hurricane(0, 0), velocity: { x: 10, y: 0 } }];
    const moved = advance(game, defs, 3 * TICKS_PER_HOUR).state;
    expect(moved.world.storms?.[0]?.position.x).toBe(30);

    const off = newGame();
    off.world.hurricanes = false;
    const quiet = advance(off, defs, 80 * TICKS_PER_DAY).events;
    expect(quiet.some((e) => e.type === 'hurricaneForecast')).toBe(false);
  });
});

describe('havaries', () => {
  function stricken(): GameState {
    const game = newGame();
    firstShip(game).condition = 0;
    game.world.storms = [hurricane(200, 0)];
    let state = sailing(game);
    for (let hour = 0; hour < 48 && firstShip(state).disabledSinceTick === undefined; hour++)
      state = advance(state, defs, TICKS_PER_HOUR).state;
    expect(firstShip(state).disabledSinceTick).toBeDefined();
    return state;
  }

  it('leave a worn ship in a storm drifting at sea', () => {
    const state = stricken();
    const ship = firstShip(state);
    expect(ship.disabledSinceTick).toBeDefined();
    expect(ship.location.kind).toBe('anchored');
    const { events } = step(state, defs, [
      { type: 'moveShip', shipId: ship.id, target: { kind: 'island', islandId: 'a' } },
    ]);
    expect(events).toContainEqual(
      expect.objectContaining({ type: 'commandRejected', reason: 'disabled' }),
    );
  });

  it('a tug anchored next to the ship gets it going again', () => {
    const state = stricken();
    const ship = firstShip(state);
    if (ship.location.kind !== 'anchored') throw new Error('not anchored');
    state.ships.t = {
      ...structuredClone(ship),
      id: 't',
      type: 'tug',
      condition: 100,
      location: { kind: 'anchored', position: { ...ship.location.position } },
    };
    delete state.ships.t.disabledSinceTick;
    const { state: after, events } = advance(state, defs, TICKS_PER_HOUR);
    expect(events).toContainEqual(expect.objectContaining({ type: 'shipTowed', tugId: 't' }));
    expect(after.ships[ship.id]?.disabledSinceTick).toBeUndefined();
  });

  it('otherwise the sea rescue tows it to the nearest island for a fee', () => {
    const state = stricken();
    state.world.storms = [];
    const money = state.money;
    const { state: after, events } = advance(state, defs, (RESCUE_HOURS + 1) * TICKS_PER_HOUR);
    expect(events).toContainEqual(
      expect.objectContaining({ type: 'shipRescued', cost: RESCUE_FEE }),
    );
    expect(firstShip(after).location.kind).toBe('docked');
    expect(after.money).toBeLessThan(money - RESCUE_FEE + 1);
  });

  it('do not happen in safe mode or when switched off', () => {
    const game = newGame();
    firstShip(game).condition = 0;
    game.world.storms = [hurricane(200, 0)];
    const safe = advance(sailing(game), defs, 2 * TICKS_PER_DAY, [], { safeMode: true });
    expect(safe.events.some((e) => e.type === 'shipDisabled')).toBe(false);
    game.world.havaries = false;
    const off = advance(sailing(game), defs, 2 * TICKS_PER_DAY);
    expect(off.events.some((e) => e.type === 'shipDisabled')).toBe(false);
  });
});
