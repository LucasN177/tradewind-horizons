import { describe, expect, it } from 'vitest';
import { advance, createNewGame } from '../core/index.ts';
import { definitions, starterScenario } from '../data/index.ts';
import { currentTutorialStep, TUTORIAL_STEPS } from './tutorial.ts';

describe('tutorial', () => {
  it('walks through the first steps in order', () => {
    let state = createNewGame(definitions, starterScenario, 1);
    expect(currentTutorialStep(state)).toBe(0);
    const shipId = Object.keys(state.ships)[0]!;
    state = advance(state, definitions, 0, [
      { type: 'buildBuilding', islandId: 'west-bay', buildingType: 'mill' },
      {
        type: 'createRoute',
        name: 'Mehl',
        stops: [
          { islandId: 'west-bay', actions: [{ type: 'load', good: 'flour', amount: 'all' }] },
          { islandId: 'east-cape', actions: [{ type: 'unload', good: 'flour', amount: 'all' }] },
        ],
      },
    ]).state;
    expect(TUTORIAL_STEPS[currentTutorialStep(state)!]?.id).toBe('assign');
    state = advance(state, definitions, 0, [
      { type: 'assignRoute', shipId, routeId: Object.keys(state.routes)[0]! },
      { type: 'buildBuilding', islandId: 'east-cape', buildingType: 'bakery' },
      { type: 'setSellOrder', islandId: 'east-cape', good: 'bread', minPrice: 1500 },
    ]).state;
    expect(TUTORIAL_STEPS[currentTutorialStep(state)!]?.id).toBe('contract');
  });
});
