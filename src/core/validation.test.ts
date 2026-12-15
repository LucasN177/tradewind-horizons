import { describe, expect, it } from 'vitest';
import type { GameDefinitions, ScenarioDef } from './model/definitions.ts';
import { createNewGame } from './newGame.ts';
import { testDefs, testScenario } from './testing/fixtures.ts';
import { validateDefinitions, validateScenario } from './validation.ts';

describe('validation', () => {
  it('accepts the test data', () => {
    expect(validateDefinitions(testDefs)).toEqual([]);
    expect(validateScenario(testDefs, testScenario)).toEqual([]);
  });

  it('reports unknown goods and non-integer values', () => {
    const defs: GameDefinitions = {
      ...testDefs,
      buildings: {
        bad: {
          id: 'bad',
          name: 'Bad',
          cost: 1.5,
          upkeepPerDay: 0,
          cycleTicks: 0,
          inputs: [{ good: 'gold', amount: 1 }],
          outputs: [],
        },
      },
    };
    const errors = validateDefinitions(defs);
    expect(errors).toEqual(
      expect.arrayContaining([
        expect.stringContaining('cost/upkeep'),
        expect.stringContaining('cycleTicks'),
        expect.stringContaining('at least one output'),
        expect.stringContaining('unknown good "gold"'),
      ]),
    );
  });

  it('reports broken scenario references', () => {
    const scenario: ScenarioDef = {
      ...testScenario,
      ships: [{ type: 'galleon', name: 'X', islandId: 'nowhere' }],
    };
    expect(validateScenario(testDefs, scenario)).toHaveLength(2);
    expect(() => createNewGame(testDefs, scenario, 1)).toThrow(/Invalid game data/);
  });
});
