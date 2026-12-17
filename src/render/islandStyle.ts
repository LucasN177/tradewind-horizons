import { decorationRandom } from './layout.ts';

/** Landscape of an island: follows its deposits, otherwise its seed. */
export type IslandBiome = 'forest' | 'rocky' | 'atoll' | 'meadow';

export interface IslandStyle {
  biome: IslandBiome;
  /** Coast outline: three harmonics (lobes) with their strength and a shared phase. */
  lobes: [number, number, number];
  amplitudes: [number, number, number];
  phase: number;
  /** Where the beach starts, relative to the coast (smaller = wider beach). */
  grassRatio: number;
  grass: string;
  sand: string;
  /** Trees relative to the quality preset's tree count. */
  treeFactor: number;
  /** Meadows sometimes have a small pond behind the buildings. */
  pond: boolean;
  /** Growth of the back and sides (1 = standard size); islands with room around them grow. */
  scale: number;
  /** Elongation along `stretchAxis` (0 = round). */
  stretch: number;
  stretchAxis: number;
  /** Peninsulas (positive) and bays (negative) on the back and sides. */
  capes: { angle: number; width: number; amount: number }[];
  /** Canal through the island: on its +x (1) or −x (−1) side, 0 = none (core canalSide). */
  canal: -1 | 0 | 1;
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
  forest: { grassRatio: 0.86, grass: '#5b8f45', sand: '#d8c690', treeFactor: 3 },
  rocky: { grassRatio: 0.86, grass: '#7f9255', sand: '#c4b79c', treeFactor: 0.9 },
  atoll: { grassRatio: 0.72, grass: '#86b95a', sand: '#efe0b2', treeFactor: 1.5 },
  meadow: { grassRatio: 0.82, grass: '#79aa52', sand: '#e4d29e', treeFactor: 1.6 },
};

export function islandStyle(
  deposits: readonly string[],
  seed: number,
  scale = 1,
  canal: -1 | 0 | 1 = 0,
): IslandStyle {
  const random = decorationRandom(seed ^ 0x5bd1e995);
  const biome = islandBiome(deposits, seed);
  const side = () => (random() < 0.5 ? -1 : 1);
  const capes: IslandStyle['capes'] = [];
  const peninsulas = 1 + Math.floor(random() * 2);
  for (let i = 0; i < peninsulas; i++)
    capes.push({
      angle: side() * (1.3 + random() * 1.6),
      width: 0.22 + random() * 0.25,
      amount: 0.25 + random() * 0.35,
    });
  const bays = Math.floor(random() * 3);
  for (let i = 0; i < bays; i++)
    capes.push({
      angle: side() * (1.1 + random() * 1.9),
      width: 0.18 + random() * 0.15,
      amount: -(0.12 + random() * 0.12),
    });
  return {
    scale,
    canal,
    stretch: 0.1 + random() * 0.35,
    stretchAxis: random() * Math.PI,
    capes,
    biome,
    lobes: [
      2 + Math.floor(random() * 3),
      5 + Math.floor(random() * 3),
      9 + Math.floor(random() * 4),
    ],
    amplitudes: [0.06 + random() * 0.08, 0.03 + random() * 0.04, 0.015 + random() * 0.015],
    phase: random() * Math.PI * 2,
    pond: biome === 'meadow' && random() < 0.6,
    ...LOOKS[biome],
  };
}
