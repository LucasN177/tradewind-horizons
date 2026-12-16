import { describe, expect, it } from 'vitest';
import type { Command, RejectionReason } from './model/commands.ts';
import type { GameState } from './model/state.ts';
import { advance, step } from './simulation.ts';
import { newTestGame, testDefs } from './testing/fixtures.ts';
import { firstShip, oreAtoB, withRoute } from './testing/helpers.ts';
import { TICKS_PER_DAY } from './time.ts';

function rejection(state: GameState, command: Command): RejectionReason | undefined {
  const event = step(state, testDefs, [command]).events.find((e) => e.type === 'commandRejected');
  return event?.type === 'commandRejected' ? event.reason : undefined;
}

/** Runs until the first ship is no longer under way (at most two days). */
function untilStopped(state: GameState): GameState {
  let current = state;
  for (let i = 0; i < 2 * TICKS_PER_DAY; i++) {
    const kind = firstShip(current).location.kind;
    if (kind !== 'voyage' && kind !== 'sailing') return current;
    current = step(current, testDefs, []).state;
  }
  return current;
}

describe('manual ship control', () => {
  it('sails to an island on a manual course, leaving the route, and docks there', () => {
    const game = withRoute(newTestGame(), oreAtoB);
    const ship = firstShip(game);
    const { state, events } = step(game, testDefs, [
      { type: 'moveShip', shipId: ship.id, target: { kind: 'island', islandId: 'b' } },
    ]);
    const moved = firstShip(state);
    expect(moved.routeId).toBeNull();
    expect(moved.location).toMatchObject({ kind: 'voyage', toIslandId: 'b' });
    expect(events).toContainEqual(
      expect.objectContaining({ type: 'shipCourseSet', toIslandId: 'b' }),
    );

    const arrived = untilStopped(state);
    expect(firstShip(arrived).location).toEqual({ kind: 'docked', islandId: 'b' });
  });

  it('anchors at a point in open water', () => {
    const game = newTestGame();
    const ship = firstShip(game);
    const target = { x: 120, y: -60 };
    const { state } = step(game, testDefs, [
      { type: 'moveShip', shipId: ship.id, target: { kind: 'point', position: target } },
    ]);
    const anchored = untilStopped(state);
    expect(firstShip(anchored).location).toEqual({ kind: 'anchored', position: target });
  });

  it('turns around mid-voyage from where the ship is', () => {
    const game = newTestGame();
    const ship = firstShip(game);
    let state = step(game, testDefs, [
      { type: 'moveShip', shipId: ship.id, target: { kind: 'point', position: { x: 300, y: 0 } } },
    ]).state;
    state = advance(state, testDefs, 3).state;
    state = step(state, testDefs, [
      { type: 'moveShip', shipId: ship.id, target: { kind: 'island', islandId: 'a' } },
    ]).state;
    const location = firstShip(state).location;
    expect(location.kind).toBe('voyage');
    if (location.kind === 'voyage') expect(location.from.x).toBeGreaterThan(0);
    expect(firstShip(untilStopped(state)).location).toEqual({ kind: 'docked', islandId: 'a' });
  });

  it('refuses impossible courses', () => {
    const game = newTestGame();
    const shipId = firstShip(game).id;
    const move = (target: Extract<Command, { type: 'moveShip' }>['target']): Command => ({
      type: 'moveShip',
      shipId,
      target,
    });
    expect(rejection(game, move({ kind: 'island', islandId: 'a' }))).toBe('invalid_target');
    expect(rejection(game, move({ kind: 'point', position: { x: 5000, y: 0 } }))).toBe(
      'invalid_target',
    );
    expect(rejection(game, move({ kind: 'island', islandId: 'nope' }))).toBe('unknown_island');
    expect(
      rejection(game, {
        type: 'moveShip',
        shipId: 'x',
        target: { kind: 'island', islandId: 'b' },
      }),
    ).toBe('unknown_ship');
    const stormy = structuredClone(game);
    stormy.islands.a!.weather.current = 'storm';
    expect(rejection(stormy, move({ kind: 'island', islandId: 'b' }))).toBe('storm');
  });

  it('resumes a route given while at anchor', () => {
    const game = newTestGame();
    const ship = firstShip(game);
    let state = step(game, testDefs, [
      { type: 'moveShip', shipId: ship.id, target: { kind: 'point', position: { x: 100, y: 0 } } },
    ]).state;
    state = untilStopped(state);
    state = withRoute(state, oreAtoB);
    state = step(state, testDefs, []).state;
    expect(firstShip(state).location).toMatchObject({ kind: 'voyage', toIslandId: 'a' });
    expect(firstShip(state).routeId).not.toBeNull();
  });
});

describe('manual loading and unloading', () => {
  it('loads from and unloads into the storage of the island the ship lies at', () => {
    const game = newTestGame();
    const ship = firstShip(game);
    game.islands.a!.storage.ore = 10;
    const first = step(game, testDefs, [
      { type: 'transferCargo', shipId: ship.id, good: 'ore', amount: 6, direction: 'load' },
    ]);
    let state = first.state;
    const events = first.events;
    expect(firstShip(state).cargo.ore).toBe(6);
    expect(state.islands.a?.storage.ore).toBe(4);
    expect(events).toContainEqual(
      expect.objectContaining({ type: 'cargoTransferred', amount: 6, direction: 'load' }),
    );

    ({ state } = step(state, testDefs, [
      { type: 'transferCargo', shipId: ship.id, good: 'ore', amount: 100, direction: 'unload' },
    ]));
    expect(firstShip(state).cargo.ore ?? 0).toBe(0);
    expect(state.islands.a?.storage.ore).toBe(10);
  });

  it('works at anchor close to a harbour, not far out or under way', () => {
    const game = newTestGame();
    const ship = firstShip(game);
    game.islands.b!.storage.ore = 5;
    const load: Command = {
      type: 'transferCargo',
      shipId: ship.id,
      good: 'ore',
      amount: 5,
      direction: 'load',
    };

    const near = structuredClone(game);
    firstShip(near).location = { kind: 'anchored', position: { x: 60, y: 60 } };
    const loaded = step(near, testDefs, [load]).state;
    expect(firstShip(loaded).cargo.ore).toBe(5);
    expect(loaded.islands.b?.storage.ore ?? 0).toBe(0);

    const far = structuredClone(game);
    firstShip(far).location = { kind: 'anchored', position: { x: 380, y: 380 } };
    expect(rejection(far, load)).toBe('not_near_port');

    const underWay = step(game, testDefs, [
      { type: 'moveShip', shipId: ship.id, target: { kind: 'island', islandId: 'b' } },
    ]).state;
    expect(rejection(underWay, load)).toBe('not_docked');
  });

  it('refuses empty storage, empty holds and bad amounts', () => {
    const game = newTestGame();
    const shipId = firstShip(game).id;
    const transfer = (direction: 'load' | 'unload', amount = 1): Command => ({
      type: 'transferCargo',
      shipId,
      good: 'ore',
      amount,
      direction,
    });
    game.islands.a!.storage.ore = 0;
    expect(rejection(game, transfer('load'))).toBe('insufficient_goods');
    expect(rejection(game, transfer('unload'))).toBe('insufficient_goods');
    expect(rejection(game, transfer('load', 0))).toBe('invalid_amount');
    expect(rejection(game, { ...transfer('load'), good: 'gold' } as Command)).toBe('unknown_good');
  });
});
