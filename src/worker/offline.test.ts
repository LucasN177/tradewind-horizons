import { describe, expect, it } from 'vitest';
import { newTestGame, testDefs } from '../core/testing/fixtures.ts';
import { TICKS_PER_DAY } from '../core/index.ts';
import { catchUp, offlineTicks } from './offline.ts';

const HOUR = 60 * 60 * 1000;

describe('offline catch-up', () => {
  it('converts one real hour into one game day and respects the cap', () => {
    expect(
      offlineTicks(HOUR, {
        offlineMode: 'full',
        offlineCapHours: 8,
        graphics: 'auto',
        showTutorial: true,
        musicVolume: 40,
        effectsVolume: 70,
        touchRotate: false,
        lastSeenVersion: null,
      }),
    ).toEqual({
      ticks: TICKS_PER_DAY,
      countedMs: HOUR,
      capped: false,
    });
    expect(
      offlineTicks(30 * HOUR, {
        offlineMode: 'full',
        offlineCapHours: 24,
        graphics: 'auto',
        showTutorial: true,
        musicVolume: 40,
        effectsVolume: 70,
        touchRotate: false,
        lastSeenVersion: null,
      }),
    ).toMatchObject({
      ticks: 24 * TICKS_PER_DAY,
      capped: true,
    });
    expect(
      offlineTicks(5 * HOUR, {
        offlineMode: 'off',
        offlineCapHours: 8,
        graphics: 'auto',
        showTutorial: true,
        musicVolume: 40,
        effectsVolume: 70,
        touchRotate: false,
        lastSeenVersion: null,
      }).ticks,
    ).toBe(0);
  });

  it('runs the whole world in full mode and summarizes it', () => {
    const game = newTestGame();
    const result = catchUp(game, testDefs, 2 * HOUR, {
      offlineMode: 'full',
      offlineCapHours: 8,
      graphics: 'auto',
      showTutorial: true,
      musicVolume: 40,
      effectsVolume: 70,
      touchRotate: false,
      lastSeenVersion: null,
    });
    expect(result.state.tick).toBe(2 * TICKS_PER_DAY);
    expect(result.summary).toMatchObject({ mode: 'full', ticks: 2 * TICKS_PER_DAY, capped: false });
    expect(result.summary?.moneyDelta).toBe(-800); // two days of upkeep, nothing sold
  });

  it('only produces in production mode', () => {
    const game = newTestGame();
    const result = catchUp(game, testDefs, HOUR / 4, {
      offlineMode: 'production',
      offlineCapHours: 8,
      graphics: 'auto',
      showTutorial: true,
      musicVolume: 40,
      effectsVolume: 70,
      touchRotate: false,
      lastSeenVersion: null,
    });
    expect(result.state.tick).toBe(0);
    expect(result.summary?.produced).toBe(20); // capacity reached (20)
    expect(result.summary?.moneyDelta).toBe(0);
  });

  it('does nothing when switched off', () => {
    const game = newTestGame();
    const result = catchUp(game, testDefs, 5 * HOUR, {
      offlineMode: 'off',
      offlineCapHours: 8,
      graphics: 'auto',
      showTutorial: true,
      musicVolume: 40,
      effectsVolume: 70,
      touchRotate: false,
      lastSeenVersion: null,
    });
    expect(result.state).toBe(game);
    expect(result.summary).toBeNull();
  });
});
