import { describe, expect, it } from 'vitest';
import { islandBiome, islandStyle } from './islandStyle.ts';

describe('island style', () => {
  it('follows the deposits', () => {
    expect(islandBiome(['ironMine'], 1)).toBe('rocky');
    expect(islandBiome(['forestry'], 1)).toBe('forest');
    expect(islandBiome(['fishery'], 1)).toBe('atoll');
    expect(new Set([islandBiome([], 2), islandBiome([], 3)])).toEqual(new Set(['meadow', 'atoll']));
  });

  it('gives every island its own, stable outline that keeps room for the buildings', () => {
    const a = islandStyle([], 11);
    expect(islandStyle([], 11)).toEqual(a);
    expect(islandStyle([], 12).phase).not.toBe(a.phase);
    for (let seed = 0; seed < 50; seed++) {
      const s = islandStyle([], seed);
      // Narrowest coast point stays outside the building ring (0.45 × radius).
      expect(1 - s.amplitudes[0] - s.amplitudes[1] - s.amplitudes[2]).toBeGreaterThan(0.75);
    }
  });
});
