import { describe, expect, it } from 'vitest';
import { advance } from '../simulation.ts';
import { newTestGame, testDefs } from '../testing/fixtures.ts';
import { TICKS_PER_DAY } from '../time.ts';

describe('world events', () => {
  it('starts and ends events when enabled', () => {
    const game = newTestGame();
    game.world.eventChancePercent = 100;
    const { events } = advance(game, testDefs, 20 * TICKS_PER_DAY);
    expect(events.some((e) => e.type === 'effectStarted')).toBe(true);
    expect(events.some((e) => e.type === 'effectEnded')).toBe(true);
  });

  it('never starts strikes in safe mode', () => {
    const game = newTestGame();
    game.world.eventChancePercent = 100;
    const { events } = advance(game, testDefs, 30 * TICKS_PER_DAY, [], { safeMode: true });
    const kinds = events.flatMap((e) => (e.type === 'effectStarted' ? [e.kind] : []));
    expect(kinds.length).toBeGreaterThan(0);
    expect(kinds).not.toContain('portStrike');
  });

  it('a demand boom drains the market faster', () => {
    const game = newTestGame();
    game.effects['effect-x'] = {
      id: 'effect-x',
      kind: 'demandBoom',
      islandId: 'b',
      good: 'ore',
      endTick: 10 * TICKS_PER_DAY,
    };
    const boom = advance(game, testDefs, TICKS_PER_DAY).state.islands.b!.market.ore!.stock;
    const normal = advance(newTestGame(), testDefs, TICKS_PER_DAY).state.islands.b!.market.ore!
      .stock;
    expect(boom).toBeLessThan(normal);
  });
});

describe('production only', () => {
  it('runs buildings but keeps the clock and ships still', () => {
    const state = advance(newTestGame(), testDefs, 100, [], { productionOnly: true }).state;
    expect(state.tick).toBe(0);
    expect(state.islands.a!.storage.ore).toBe(10);
    expect(state.money).toBe(newTestGame().money);
  });
});
