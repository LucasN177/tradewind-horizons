import { describe, expect, it } from 'vitest';
import type { GameState } from '../model/state.ts';
import { advance, step } from '../simulation.ts';
import { newTestGame, testDefs } from '../testing/fixtures.ts';
import { firstShip, withRoute } from '../testing/helpers.ts';
import { TICKS_PER_DAY } from '../time.ts';
import { MAX_OPEN_OFFERS } from './contracts.ts';

function withContract(status: 'offered' | 'active'): GameState {
  const game = newTestGame();
  game.contracts['contract-x'] = {
    id: 'contract-x',
    good: 'ore',
    islandId: 'b',
    amount: 8,
    delivered: 0,
    reward: 5000,
    penalty: 1250,
    status,
    offerExpiresTick: 2 * TICKS_PER_DAY,
    durationTicks: TICKS_PER_DAY,
    deadlineTick: status === 'active' ? TICKS_PER_DAY : 0,
  };
  return game;
}

describe('contracts', () => {
  it('generates offers from templates, at most a few at a time', () => {
    const game = newTestGame();
    game.world.contractTemplates = [
      {
        good: 'ore',
        islandId: 'b',
        minAmount: 5,
        maxAmount: 10,
        premiumPercent: 50,
        durationDays: 3,
      },
    ];
    const state = advance(game, testDefs, 10 * TICKS_PER_DAY).state;
    const offers = Object.values(state.contracts);
    expect(offers.length).toBeGreaterThan(0);
    expect(offers.length).toBeLessThanOrEqual(MAX_OPEN_OFFERS);
    for (const c of offers) {
      expect(c.amount).toBeGreaterThanOrEqual(5);
      expect(c.amount).toBeLessThanOrEqual(10);
      expect(c.reward).toBe(Math.floor((c.amount * 200 * 150) / 100)); // base price 200 at B, +50 %
    }
  });

  it('lets offers expire when not accepted', () => {
    const result = advance(withContract('offered'), testDefs, 2 * TICKS_PER_DAY);
    expect(result.state.contracts).toEqual({});
    expect(result.events.some((e) => e.type === 'contractOfferExpired')).toBe(true);
  });

  it('starts the deadline when accepted', () => {
    const { state } = advance(withContract('offered'), testDefs, 100, [
      { type: 'acceptContract', contractId: 'contract-x' },
    ]);
    expect(state.contracts['contract-x']).toMatchObject({
      status: 'active',
      deadlineTick: TICKS_PER_DAY,
    });
  });

  it('stretches deadlines of running contracts with the deadline option', () => {
    const game = withContract('active');
    const longer = advance(game, testDefs, TICKS_PER_DAY, [
      { type: 'setContractDeadlines', percent: 200 },
    ]);
    expect(longer.state.contracts['contract-x']?.status).toBe('active');
    const failed = advance(longer.state, testDefs, TICKS_PER_DAY);
    expect(failed.state.contracts).toEqual({});
    expect(failed.events.some((e) => e.type === 'contractFailed')).toBe(true);
  });

  it('never fails contracts without deadlines', () => {
    const { state, events } = advance(withContract('active'), testDefs, 10 * TICKS_PER_DAY, [
      { type: 'setContractDeadlines', percent: null },
    ]);
    expect(state.contracts['contract-x']?.status).toBe('active');
    expect(state.world.contractDeadlinePercent).toBeNull();
    expect(events.some((e) => e.type === 'contractFailed')).toBe(false);
  });

  it('only accepts the offered deadline options', () => {
    const { events } = step(withContract('active'), testDefs, [
      { type: 'setContractDeadlines', percent: 120 },
    ]);
    expect(events[0]).toMatchObject({ type: 'commandRejected', reason: 'invalid_amount' });
  });

  it('pays the reward when delivered from storage', () => {
    const game = withContract('active');
    game.islands.b!.storage.ore = 20;
    const { state, events } = step(game, testDefs, [
      { type: 'deliverContract', contractId: 'contract-x' },
    ]);
    expect(state.contracts).toEqual({});
    expect(state.islands.b!.storage.ore).toBe(12);
    expect(state.money).toBe(game.money + 5000);
    expect(events.map((e) => e.type)).toContain('contractCompleted');
  });

  it('accepts partial deliveries by ship', () => {
    const game = withContract('active');
    game.islands.a!.storage.ore = 5;
    let state = withRoute(game, [
      { islandId: 'a', actions: [{ type: 'load', good: 'ore', amount: 'all' }] },
      { islandId: 'b', actions: [{ type: 'deliver', good: 'ore', amount: 'all' }] },
    ]);
    state = advance(state, testDefs, 53).state;
    expect(state.contracts['contract-x']?.delivered).toBeGreaterThanOrEqual(5);
    expect(firstShip(state).cargo.ore).toBeUndefined();
  });

  it('charges the penalty when the deadline passes', () => {
    const result = advance(withContract('active'), testDefs, TICKS_PER_DAY);
    expect(result.state.contracts).toEqual({});
    expect(result.events.find((e) => e.type === 'contractFailed')).toMatchObject({ penalty: 1250 });
  });
});
