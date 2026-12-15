import { describe, expect, it } from 'vitest';
import { midiToHz, SoundLimiter, soundsForEvents, volumeToGain } from './sounds.ts';

describe('sounds', () => {
  it('maps events to at most one sound per kind, most important first', () => {
    expect(
      soundsForEvents([
        { type: 'goodsSold', islandId: 'a', good: 'x', amount: 1, revenue: 1, tick: 0 },
        { type: 'goodsSold', islandId: 'a', good: 'x', amount: 1, revenue: 1, tick: 0 },
        { type: 'goalCompleted', goalId: 'g', tick: 0 },
        { type: 'upkeepPaid', amount: 5, tick: 0 },
      ] as never),
    ).toEqual(['success', 'coin']);
  });

  it('rate-limits each sound on its own', () => {
    const limiter = new SoundLimiter();
    expect(limiter.allow('coin', 0)).toBe(true);
    expect(limiter.allow('coin', 100)).toBe(false);
    expect(limiter.allow('build', 100)).toBe(true);
    expect(limiter.allow('coin', 700)).toBe(true);
  });

  it('converts volume and pitch', () => {
    expect(volumeToGain(0)).toBe(0);
    expect(volumeToGain(50)).toBe(0.25);
    expect(volumeToGain(150)).toBe(1);
    expect(midiToHz(69)).toBe(440);
    expect(midiToHz(81)).toBe(880);
  });
});
