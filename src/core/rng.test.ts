import { describe, expect, it } from 'vitest';
import { createRng, nextFloat, nextInt, type RngState } from './rng.ts';

function sequence(seed: number, count: number): number[] {
  let state: RngState = createRng(seed);
  const values: number[] = [];
  for (let i = 0; i < count; i++) {
    const [value, next] = nextFloat(state);
    values.push(value);
    state = next;
  }
  return values;
}

describe('rng', () => {
  it('is deterministic for the same seed', () => {
    expect(sequence(42, 100)).toEqual(sequence(42, 100));
  });

  it('differs for different seeds', () => {
    expect(sequence(1, 10)).not.toEqual(sequence(2, 10));
  });

  it('returns floats in [0, 1)', () => {
    for (const value of sequence(7, 10_000)) {
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
    }
  });

  it('returns integers within the inclusive range', () => {
    let state = createRng(123);
    const seen = new Set<number>();
    for (let i = 0; i < 1_000; i++) {
      const [value, next] = nextInt(state, 1, 6);
      expect(Number.isInteger(value)).toBe(true);
      expect(value).toBeGreaterThanOrEqual(1);
      expect(value).toBeLessThanOrEqual(6);
      seen.add(value);
      state = next;
    }
    expect(seen.size).toBe(6);
  });

  it('rejects invalid ranges', () => {
    expect(() => nextInt(createRng(1), 5, 1)).toThrow(RangeError);
  });

  it('does not mutate the given state', () => {
    const state = createRng(9);
    nextFloat(state);
    expect(state).toEqual(createRng(9));
  });
});
