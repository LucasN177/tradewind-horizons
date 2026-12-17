import { describe, expect, it } from 'vitest';
import type { GameState, Position } from './model/state.ts';
import { createNewGame } from './newGame.ts';
import { step } from './simulation.ts';
import { footprintRadius, pathLength, seaPath } from './systems/seaPaths.ts';
import { testDefs, testScenario } from './testing/fixtures.ts';

/** Three islands in a row: a, the obstacle c in the middle, b. */
function row(): GameState {
  const game = createNewGame(testDefs, testScenario, 1);
  const a = game.islands.a!;
  game.islands.a = { ...a, position: { x: 0, y: 0 } };
  game.islands.b = { ...game.islands.b!, position: { x: 1200, y: 0 } };
  game.islands.c = { ...a, id: 'c', name: 'Mitte', position: { x: 600, y: 0 } };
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
