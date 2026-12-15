import { describe, expect, it } from 'vitest';
import type { Command } from './model/commands.ts';
import type { GameState } from './model/state.ts';
import { advance, step } from './simulation.ts';
import { newTestGame, testDefs } from './testing/fixtures.ts';
import { TICKS_PER_DAY } from './time.ts';

function setupCommands(state: GameState): Command[] {
  const shipId = Object.keys(state.ships)[0]!;
  return [
    { type: 'buildBuilding', islandId: 'b', buildingType: 'smelter' },
    {
      type: 'createRoute',
      name: 'Erz',
      stops: [
        { islandId: 'a', actions: [{ type: 'load', good: 'ore', amount: 'all' }] },
        { islandId: 'b', actions: [{ type: 'unload', good: 'ore', amount: 'all' }] },
      ],
    },
    { type: 'assignRoute', shipId, routeId: `route-${state.nextId + 1}` },
  ];
}

function play(seed: number, days: number): GameState {
  const start = newTestGame(seed);
  return advance(start, testDefs, days * TICKS_PER_DAY, setupCommands(start)).state;
}

describe('simulation', () => {
  it('is deterministic: same seed and commands give the same state', () => {
    expect(play(7, 5)).toEqual(play(7, 5));
  });

  it('depends on the seed (market noise)', () => {
    expect(play(1, 5).islands.b?.market).not.toEqual(play(2, 5).islands.b?.market);
  });

  it('gives the same result when split and saved/loaded in between', () => {
    const start = newTestGame(3);
    const straight = advance(start, testDefs, 3 * TICKS_PER_DAY, setupCommands(start)).state;

    const first = advance(start, testDefs, 1234, setupCommands(start)).state;
    const reloaded = JSON.parse(JSON.stringify(first)) as GameState;
    const second = advance(reloaded, testDefs, 3 * TICKS_PER_DAY - 1234).state;

    expect(second).toEqual(straight);
  });

  it('does not modify the input state', () => {
    const start = newTestGame();
    const snapshot = structuredClone(start);
    advance(start, testDefs, 500, setupCommands(start));
    expect(start).toEqual(snapshot);
  });

  it('runs the whole chain: ore travels to B and is smelted there', () => {
    const state = play(1, 2);
    expect(state.islands.b?.storage.metal ?? 0).toBeGreaterThan(0);
  });

  it('pays upkeep at the start of each day', () => {
    const start = newTestGame();
    const before = advance(start, testDefs, TICKS_PER_DAY - 1);
    expect(before.events.some((e) => e.type === 'upkeepPaid')).toBe(false);

    const { state, events } = step(before.state, testDefs);
    // mine 100 + boat 300
    expect(events).toContainEqual({ type: 'upkeepPaid', amount: 400, tick: TICKS_PER_DAY });
    expect(state.money).toBe(start.money - 400);
  });

  it('applies commands even when advancing zero ticks', () => {
    const { state } = advance(newTestGame(), testDefs, 0, [
      { type: 'buildBuilding', islandId: 'b', buildingType: 'mine' },
    ]);
    expect(state.tick).toBe(0);
    expect(Object.keys(state.buildings)).toHaveLength(2);
  });
});
