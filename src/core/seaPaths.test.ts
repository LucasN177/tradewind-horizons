import { describe, expect, it } from 'vitest';
import type { GameState, Position } from './model/state.ts';
import { createNewGame } from './newGame.ts';
import { step } from './simulation.ts';
import {
  flowFactor,
  footprintRadius,
  pathLength,
  pathTicks,
  seaCurrents,
  seaPath,
  windDirection,
} from './systems/seaPaths.ts';
import { testDefs, testScenario } from './testing/fixtures.ts';

/** Three islands in a row: a, the obstacle c in the middle, b. */
function row(): GameState {
  const game = createNewGame(testDefs, testScenario, 1);
  const a = game.islands.a!;
  game.islands.a = { ...a, position: { x: 0, y: 0 } };
  game.islands.b = { ...game.islands.b!, position: { x: 1200, y: 0 } };
  game.islands.c = { ...a, id: 'c', name: 'Mitte', position: { x: 600, y: 0 } };
  game.world.tradeWinds = false;
  return game;
}

function minDistanceTo(path: readonly Position[], c: Position): number {
  let best = Infinity;
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1]!;
    const b = path[i]!;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const t = Math.max(0, Math.min(1, ((c.x - a.x) * dx + (c.y - a.y) * dy) / (dx * dx + dy * dy)));
    best = Math.min(best, Math.hypot(a.x + dx * t - c.x, a.y + dy * t - c.y));
  }
  return best;
}

describe('sea paths', () => {
  it('sail round an island in the way instead of through it', () => {
    const game = row();
    const { a, b, c } = game.islands as Record<string, NonNullable<GameState['islands'][string]>>;
    const path = seaPath(game, a!.position, b!.position, 'a', 'b');
    expect(path[0]).toEqual(a!.position);
    expect(path.at(-1)).toEqual(b!.position);
    expect(path.length).toBeGreaterThan(4);
    expect(minDistanceTo(path, c!.position)).toBeGreaterThanOrEqual(footprintRadius(game, 'c'));
    // Longer than straight across, but not by much.
    expect(pathLength(path)).toBeGreaterThan(1200);
    expect(pathLength(path)).toBeLessThan(1500);
  });

  it('go straight when nothing is in the way', () => {
    const game = row();
    delete game.islands.c;
    const path = seaPath(game, game.islands.a!.position, game.islands.b!.position, 'a', 'b');
    expect(path).toHaveLength(4);
    expect(pathLength(path)).toBe(1200);
  });

  it('leave a manual course round the own island when the target lies behind it', () => {
    const game = row();
    // Harbours face the middle (east of a); the target lies far west, behind a.
    const target = { x: -900, y: 0 };
    const path = seaPath(game, game.islands.a!.position, target, 'a', null);
    const inner = path.slice(2, -1);
    expect(inner.length).toBeGreaterThan(0);
    expect(minDistanceTo(path.slice(1), game.islands.a!.position)).toBeGreaterThanOrEqual(
      footprintRadius(game, 'a'),
    );
  });

  it('take the time for the detour', () => {
    const totalTicks = (game: GameState) => {
      const ship = Object.values(game.ships)[0]!;
      game.ships[ship.id] = { ...ship, location: { kind: 'docked', islandId: 'a' } };
      const { state } = step(game, testDefs, [
        { type: 'moveShip', shipId: ship.id, target: { kind: 'island', islandId: 'b' } },
      ]);
      const location = state.ships[ship.id]!.location;
      return location.kind === 'voyage' ? location.totalTicks : 0;
    };
    const straight = row();
    delete straight.islands.c;
    expect(totalTicks(straight)).toBeGreaterThan(0);
    expect(totalTicks(row())).toBeGreaterThan(totalTicks(straight));
  });
});

describe('trade winds and currents', () => {
  /** A wider world with room for currents. */
  function windy(): GameState {
    const game = row();
    game.islands.d = { ...game.islands.a!, id: 'd', name: 'Nord', position: { x: 300, y: -900 } };
    game.islands.e = { ...game.islands.a!, id: 'e', name: 'Süd', position: { x: 900, y: 900 } };
    game.world.tradeWinds = true;
    return game;
  }
  const boat = testDefs.ships.boat!;
  const far = { x: 100_000, y: 100_000 };

  it('blow westwards, faster with the wind than against it', () => {
    const game = windy();
    expect(windDirection(game).x).toBeLessThan(0);
    const west = flowFactor(game, far, { x: -1, y: 0 });
    const east = flowFactor(game, far, { x: 1, y: 0 });
    expect(west).toBeGreaterThan(1);
    expect(east).toBeLessThan(1);
  });

  it('lay currents that speed ships going their way', () => {
    const game = windy();
    const currents = seaCurrents(game);
    expect(currents.length).toBe(3);
    for (const current of currents) {
      const middle = {
        x: (current.from.x + current.to.x) / 2,
        y: (current.from.y + current.to.y) / 2,
      };
      expect(flowFactor(game, middle, current.dir)).toBeGreaterThan(
        flowFactor(game, far, current.dir),
      );
    }
  });

  it('take the fastest course, never slower than the shortest one', () => {
    const game = windy();
    for (const [from, to] of [
      ['a', 'b'],
      ['b', 'a'],
      ['d', 'e'],
      ['e', 'd'],
    ] as const) {
      const a = game.islands[from]!;
      const b = game.islands[to]!;
      const fastest = pathTicks(game, seaPath(game, a.position, b.position, a.id, b.id), boat);
      game.world.tradeWinds = false;
      const shortest = seaPath(game, a.position, b.position, a.id, b.id);
      game.world.tradeWinds = true;
      expect(fastest).toBeLessThanOrEqual(pathTicks(game, shortest, boat));
    }
  });

  it('change nothing while switched off', () => {
    const game = windy();
    game.world.tradeWinds = false;
    expect(seaCurrents(game)).toEqual([]);
    expect(flowFactor(game, far, { x: 1, y: 0 })).toBe(1);
    const path = seaPath(game, { x: 0, y: 3000 }, { x: 1440, y: 3000 }, null, null);
    expect(pathTicks(game, path, boat)).toBe(Math.ceil((1440 * 1440) / boat.speedPerDay));
  });
});
