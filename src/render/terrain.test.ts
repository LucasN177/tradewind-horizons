import { describe, expect, it } from 'vitest';
import { islandBiome, islandStyle } from './islandStyle.ts';
import { buildingSlot, GROUND_Y, ISLAND_RADIUS, PORT_DISTANCE } from './layout.ts';
import { coastRadius, MARKET_SPOT, storageSpot, terrainHeight, terrainShape } from './terrain.ts';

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
        // The storage's whole yard (at its largest) is level too.
        const store = storageSpot(shape);
        for (let dx = -1.35; dx <= 1.35; dx += 0.45)
          for (let dz = -0.85; dz <= 0.85; dz += 0.425)
            // The far corners may touch the foot of a hill by a hair (< 0.005).
            expect(terrainHeight(shape, store.x + dx, store.z + dz)).toBeCloseTo(GROUND_Y, 2);
        // And so is the market square.
        for (let dx = -0.95; dx <= 0.95; dx += 0.475)
          for (let dz = -0.8; dz <= 0.8; dz += 0.4)
            expect(terrainHeight(shape, MARKET_SPOT.x + dx, MARKET_SPOT.z + dz)).toBeCloseTo(
              GROUND_Y,
              5,
            );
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
