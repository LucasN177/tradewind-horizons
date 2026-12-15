import { describe, expect, it } from 'vitest';
import {
  advance,
  createNewGame,
  TICKS_PER_DAY,
  validateDefinitions,
  validateScenario,
  type Command,
  type GameState,
} from '../../core/index.ts';
import { definitions, starterScenario } from '../index.ts';

function openingMoves(state: GameState): Command[] {
  const shipId = Object.keys(state.ships)[0]!;
  return [
    { type: 'buildBuilding', islandId: 'west-bay', buildingType: 'farm' },
    { type: 'buildBuilding', islandId: 'west-bay', buildingType: 'mill' },
    { type: 'buildBuilding', islandId: 'east-cape', buildingType: 'bakery' },
    {
      type: 'createRoute',
      name: 'Mehl nach Ostkap',
      stops: [
        { islandId: 'west-bay', actions: [{ type: 'load', good: 'flour', amount: 'all' }] },
        {
          islandId: 'east-cape',
          actions: [{ type: 'unload', good: 'flour', amount: 'all' }],
        },
      ],
    },
    { type: 'assignRoute', shipId, routeId: `route-${state.nextId + 3}` },
  ];
}

describe('starter scenario', () => {
  it('has valid data', () => {
    expect(validateDefinitions(definitions)).toEqual([]);
    expect(validateScenario(definitions, starterScenario)).toEqual([]);
  });

  it('can be played into profit with the intended chain', () => {
    const start = createNewGame(definitions, starterScenario, 2026);
    const setup = advance(start, definitions, 5 * TICKS_PER_DAY, openingMoves(start));
    expect(setup.events.filter((e) => e.type === 'commandRejected')).toEqual([]);

    // From day 5 on: sell the bread at East Cape once per day.
    let state = setup.state;
    const moneyAfterSetup = state.money;
    for (let day = 0; day < 10; day++) {
      const bread = state.islands['east-cape']?.storage.bread ?? 0;
      const commands: Command[] =
        bread > 0
          ? [{ type: 'sellGoods', islandId: 'east-cape', good: 'bread', amount: bread }]
          : [];
      state = advance(state, definitions, TICKS_PER_DAY, commands).state;
    }

    expect(state.money).toBeGreaterThan(moneyAfterSetup);
  });
});
