/**
 * Seeded pseudo random number generator (mulberry32).
 *
 * The state is a plain number so it can live inside the serializable GameState:
 * same seed + same calls => same results on every device.
 */
export interface RngState {
  readonly seed: number;
}

export function createRng(seed: number): RngState {
  return { seed: seed >>> 0 };
}

/** Returns a float in [0, 1) and the next state. */
export function nextFloat(state: RngState): [value: number, next: RngState] {
  let t = (state.seed + 0x6d2b79f5) >>> 0;
  const nextSeed = t;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  const value = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  return [value, { seed: nextSeed }];
}

/** Returns an integer in [min, max] (inclusive) and the next state. */
export function nextInt(
  state: RngState,
  min: number,
  max: number,
): [value: number, next: RngState] {
  if (!Number.isInteger(min) || !Number.isInteger(max) || max < min) {
    throw new RangeError(`Invalid integer range [${min}, ${max}]`);
  }
  const [f, next] = nextFloat(state);
  return [min + Math.floor(f * (max - min + 1)), next];
}
