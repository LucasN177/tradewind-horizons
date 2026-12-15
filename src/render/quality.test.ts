import { describe, expect, it } from 'vitest';
import {
  detectQuality,
  initialQuality,
  lowerQuality,
  QUALITY_PRESETS,
  raiseQuality,
} from './quality.ts';

describe('graphics quality', () => {
  it('picks a starting level from device hints', () => {
    expect(detectQuality({ cores: 16, memoryGb: 16, mobile: false })).toBe('high');
    expect(detectQuality({ cores: 6, memoryGb: 4, mobile: true })).toBe('medium');
    expect(detectQuality({ cores: 2, memoryGb: undefined, mobile: true })).toBe('low');
    expect(detectQuality({ cores: undefined, memoryGb: undefined, mobile: false })).toBe('medium');
  });

  it('honours a fixed choice and steps down on demand', () => {
    expect(initialQuality('low', { cores: 16, memoryGb: 16, mobile: false })).toBe('low');
    expect(lowerQuality('high')).toBe('medium');
    expect(lowerQuality('low')).toBeNull();
    expect(raiseQuality('low', 'high')).toBe('medium');
    expect(raiseQuality('medium', 'medium')).toBeNull();
  });

  it('scales the expensive parts with the level', () => {
    expect(QUALITY_PRESETS.low.waterSegments).toBeLessThan(QUALITY_PRESETS.high.waterSegments);
    expect(QUALITY_PRESETS.low.rainDrops).toBeLessThan(QUALITY_PRESETS.high.rainDrops);
    expect(QUALITY_PRESETS.low.waterDetail).toBe(false);
    // Tablets have a pixel ratio of 2: "medium" must render at full sharpness there.
    expect(QUALITY_PRESETS.medium.maxDpr).toBe(2);
  });
});
