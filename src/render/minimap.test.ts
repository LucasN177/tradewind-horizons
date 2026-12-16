import { describe, expect, it } from 'vitest';
import { newTestGame } from '../core/testing/fixtures.ts';
import { footprintPoints, minimapBounds } from './minimap.ts';

describe('minimap', () => {
  it('frames all islands with some sea around them', () => {
    const game = newTestGame();
    const box = minimapBounds(game);
    for (const island of Object.values(game.islands)) {
      expect(island.position.x).toBeGreaterThan(box.x);
      expect(island.position.y).toBeGreaterThan(box.y);
      expect(island.position.x).toBeLessThan(box.x + box.width);
      expect(island.position.y).toBeLessThan(box.y + box.height);
    }
    expect(minimapBounds({ islands: {} })).toEqual({ x: -100, y: -100, width: 200, height: 200 });
  });

  it('turns world points back into game coordinates', () => {
    expect(
      footprintPoints(
        [
          { x: 1, z: 2 },
          { x: -0.55, z: 3 },
        ],
        0.1,
      ),
    ).toBe('10,20 -5,30');
  });
});
