import { describe, expect, it } from 'vitest';
import { advance } from '../simulation.ts';
import { newTestGame, testDefs } from '../testing/fixtures.ts';
import type { GameState } from '../model/state.ts';

function onlyBuilding(state: GameState) {
  const building = Object.values(state.buildings)[0];
  if (!building) throw new Error('no building');
  return building;
}

describe('production', () => {
  it('delivers outputs once per cycle', () => {
    const start = newTestGame();
    expect(advance(start, testDefs, 9).state.islands.a?.storage.ore).toBeUndefined();
    expect(advance(start, testDefs, 10).state.islands.a?.storage.ore).toBe(1);
    expect(advance(start, testDefs, 35).state.islands.a?.storage.ore).toBe(3);
  });

  it('waits for inputs', () => {
    const { state } = advance(newTestGame(), testDefs, 1, [
      { type: 'buildBuilding', islandId: 'a', buildingType: 'smelter' },
    ]);
    const smelter = Object.values(state.buildings).find((b) => b.type === 'smelter');
    expect(smelter?.status).toBe('missing_input');

    // Mine produces 1 ore per 10 ticks; the smelter starts once 2 ore are in storage.
    const later = advance(state, testDefs, 40).state;
    expect(later.islands.a?.storage.metal).toBe(1);
  });

  it('blocks when storage is full and resumes when there is room', () => {
    let state = newTestGame();
    state.islands.a!.storage.ore = 20; // capacity 20
    state = advance(state, testDefs, 10).state;
    expect(onlyBuilding(state).status).toBe('output_blocked');
    expect(state.islands.a?.storage.ore).toBe(20);

    state = advance(state, testDefs, 1, [
      { type: 'sellGoods', islandId: 'a', good: 'ore', amount: 5 },
    ]).state;
    expect(state.islands.a?.storage.ore).toBe(16);
    expect(onlyBuilding(state).status).toBe('producing');
  });

  it('does nothing while paused', () => {
    const start = newTestGame();
    const id = onlyBuilding(start).id;
    const { state } = advance(start, testDefs, 50, [
      { type: 'setBuildingActive', buildingId: id, active: false },
    ]);
    expect(onlyBuilding(state).status).toBe('paused');
    expect(state.islands.a?.storage.ore).toBeUndefined();
  });
});
