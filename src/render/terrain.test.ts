import { describe, expect, it } from 'vitest';
import { islandBiome, islandStyle } from './islandStyle.ts';
import { buildingSlot, GROUND_Y, ISLAND_RADIUS, PORT_DISTANCE } from './layout.ts';
import { coastRadius, terrainHeight, terrainShape } from './terrain.ts';

const DEPOSITS = [[], ['ironMine'], ['forestry'], ['fishery']] as const;

describe('island terrain', () => {
  it('keeps the building slots and the harbour level', () => {
    for (const deposits of DEPOSITS) {
      for (let seed = 1; seed < 40; seed++) {
        const shape = terrainShape(islandStyle(deposits, seed), seed);
        for (const count of [2, 4, 6]) {
          for (let i = 0; i < count; i++) {
            const [x, z] = buildingSlot(i, count);
            expect(terrainHeight(shape, x, z)).toBeCloseTo(GROUND_Y, 5);
          }
        }
        // The way from the centre down to the quay has no hills.
        for (const z of [0, 1, 2, 3]) expect(terrainHeight(shape, 0, z)).toBeCloseTo(GROUND_Y, 5);
        // Out at the harbour front the ground lies below the sea.
        expect(terrainHeight(shape, 0, PORT_DISTANCE + 1)).toBeLessThan(0);
      }
    }
  });

  it('gives mountain islands peaks and lets the coast dip into the sea', () => {
    const seed = 7;
    const rocky = terrainShape(islandStyle(['ironMine'], seed), seed);
    expect(islandBiome(['ironMine'], seed)).toBe('rocky');
    const highest = Math.max(...rocky.bumps.map((b) => terrainHeight(rocky, b.x, b.z)));
    expect(highest).toBeGreaterThan(GROUND_Y + 1.5);
    for (let a = -Math.PI; a < Math.PI; a += 0.3) {
      const r = coastRadius(rocky.style, a) * 1.3;
      expect(terrainHeight(rocky, Math.sin(a) * r, Math.cos(a) * r)).toBeLessThan(0);
    }
  });

  it('is the same for the same island', () => {
    const a = terrainShape(islandStyle([], 5), 5);
    const b = terrainShape(islandStyle([], 5), 5);
    expect(terrainHeight(a, -2, -4)).toBe(terrainHeight(b, -2, -4));
    expect(ISLAND_RADIUS).toBeGreaterThan(4);
  });
});
