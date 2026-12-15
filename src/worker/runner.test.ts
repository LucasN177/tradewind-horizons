import { describe, expect, it } from 'vitest';
import { newTestGame, testDefs } from '../core/testing/fixtures.ts';
import { MAX_TICKS_PER_UPDATE, SimulationRunner, TICKS_PER_SECOND_AT_1X } from './runner.ts';

describe('SimulationRunner', () => {
  it('advances 20 ticks (one game hour every 3 s) per real second at 1x', () => {
    const runner = new SimulationRunner(testDefs, newTestGame());
    runner.update(1000);
    expect(runner.current.tick).toBe(TICKS_PER_SECOND_AT_1X);
  });

  it('scales with speed and stops when paused', () => {
    const runner = new SimulationRunner(testDefs, newTestGame());
    runner.setSpeed(5);
    runner.update(1000);
    expect(runner.current.tick).toBe(5 * TICKS_PER_SECOND_AT_1X);
    runner.setSpeed(0);
    runner.update(10_000);
    expect(runner.current.tick).toBe(5 * TICKS_PER_SECOND_AT_1X);
  });

  it('keeps fractional ticks between updates', () => {
    const runner = new SimulationRunner(testDefs, newTestGame());
    for (let i = 0; i < 10; i++) runner.update(30); // 0.6 ticks each
    expect(runner.current.tick).toBe(6);
  });

  it('caps very long gaps', () => {
    const runner = new SimulationRunner(testDefs, newTestGame());
    runner.update(60 * 60 * 1000);
    expect(runner.current.tick).toBe(MAX_TICKS_PER_UPDATE);
  });

  it('applies commands even while paused', () => {
    const runner = new SimulationRunner(testDefs, newTestGame());
    runner.setSpeed(0);
    runner.enqueue([{ type: 'buildBuilding', islandId: 'b', buildingType: 'mine' }]);
    runner.update(100);
    expect(Object.keys(runner.current.buildings)).toHaveLength(2);
    expect(runner.current.tick).toBe(0);
  });

  it('only reports snapshots when something changed and drains events', () => {
    const runner = new SimulationRunner(testDefs, newTestGame());
    expect(runner.takeSnapshot()).not.toBeNull();
    expect(runner.takeSnapshot()).toBeNull();

    runner.enqueue([{ type: 'buildBuilding', islandId: 'x', buildingType: 'mine' }]);
    runner.update(0);
    const snapshot = runner.takeSnapshot();
    expect(snapshot?.events.map((e) => e.type)).toEqual(['commandRejected']);
    runner.update(0);
    expect(runner.takeSnapshot()).toBeNull();
  });
});
