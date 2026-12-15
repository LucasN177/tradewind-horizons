import { decorationRandom } from './layout.ts';

/** Landscape of an island: follows its deposits, otherwise its seed. */
export type IslandBiome = 'forest' | 'rocky' | 'atoll' | 'meadow';

export interface IslandStyle {
  biome: IslandBiome;
  /** Coast outline: two harmonics (lobes) with their strength and phase. */
  lobes: [number, number];
  amplitudes: [number, number];
  phase: number;
  /** Grass plateau radius relative to the sand (smaller = wider beach). */
  grassRatio: number;
  grass: string;
  sand: string;
  /** Trees relative to the quality preset's tree count. */
  treeFactor: number;
}

const MINES = new Set(['ironMine', 'coalMine', 'copperMine']);

export function islandBiome(deposits: readonly string[], seed: number): IslandBiome {
  if (deposits.some((d) => MINES.has(d))) return 'rocky';
  if (deposits.includes('forestry')) return 'forest';
  if (deposits.includes('fishery')) return 'atoll';
  return seed % 2 === 0 ? 'meadow' : 'atoll';
}

const LOOKS: Record<
  IslandBiome,
  Pick<IslandStyle, 'grassRatio' | 'grass' | 'sand' | 'treeFactor'>
> = {
  forest: { grassRatio: 0.84, grass: '#4f8a43', sand: '#d9c58e', treeFactor: 3 },
  rocky: { grassRatio: 0.82, grass: '#869358', sand: '#bfb39a', treeFactor: 0.6 },
  atoll: { grassRatio: 0.7, grass: '#8cc461', sand: '#f0dfad', treeFactor: 1.4 },
  meadow: { grassRatio: 0.8, grass: '#74ad55', sand: '#e3cf98', treeFactor: 1.5 },
};

export function islandStyle(deposits: readonly string[], seed: number): IslandStyle {
  const random = decorationRandom(seed ^ 0x5bd1e995);
  const biome = islandBiome(deposits, seed);
  return {
    biome,
    lobes: [2 + Math.floor(random() * 3), 5 + Math.floor(random() * 3)],
    amplitudes: [0.06 + random() * 0.08, 0.03 + random() * 0.04],
    phase: random() * Math.PI * 2,
    ...LOOKS[biome],
  };
}
