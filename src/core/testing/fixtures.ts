import type { GameDefinitions, ScenarioDef } from '../model/definitions.ts';
import type { GameState } from '../model/state.ts';
import { createNewGame } from '../newGame.ts';

/** Small, stable test data – independent of the real game balance in src/data. */
export const testDefs: GameDefinitions = {
  goods: {
    ore: { id: 'ore', name: 'Erz' },
    metal: { id: 'metal', name: 'Metall' },
  },
  buildings: {
    mine: {
      id: 'mine',
      name: 'Mine',
      cost: 1000,
      upkeepPerDay: 100,
      cycleTicks: 10,
      inputs: [],
      outputs: [{ good: 'ore', amount: 1 }],
    },
    smelter: {
      id: 'smelter',
      name: 'Schmelze',
      cost: 2000,
      upkeepPerDay: 200,
      cycleTicks: 10,
      inputs: [{ good: 'ore', amount: 2 }],
      outputs: [{ good: 'metal', amount: 1 }],
    },
  },
  ships: {
    boat: {
      id: 'boat',
      name: 'Boot',
      cost: 5000,
      upkeepPerDay: 300,
      capacity: 10,
      speedPerDay: 1440,
      fuelPerDay: 0,
      wearPerDay: 0,
      repairCostPerPoint: 10,
    },
  },
  ports: [
    {
      name: 'Steg',
      berths: 2,
      unitsPerHour: 0,
      baseHandlingTicks: 0,
      demurragePerHour: 0,
      upgradeCost: 0,
      upkeepPerDay: 0,
    },
    {
      name: 'Kai',
      berths: 1,
      unitsPerHour: 60,
      baseHandlingTicks: 30,
      demurragePerHour: 600,
      upgradeCost: 1000,
      upkeepPerDay: 50,
    },
  ],
};

/** Island A at (0,0), island B at (30,40): distance 50 → 50 ticks for the test boat. */
export const testScenario: ScenarioDef = {
  id: 'test',
  name: 'Test',
  mode: 'endless',
  description: 'Testszenario',
  goals: [],
  startMoney: 10_000,
  fuelBasePrice: 100,
  eventChancePercent: 0,
  contractTemplates: [],
  islands: [
    {
      id: 'a',
      name: 'A',
      position: { x: 0, y: 0 },
      buildSlots: 2,
      storageCapacity: 20,
      buildings: ['mine'],
      market: [
        {
          good: 'ore',
          basePrice: 100,
          targetStock: 50,
          stock: 50,
          supplyPerDay: 0,
          demandPerDay: 0,
        },
      ],
    },
    {
      id: 'b',
      name: 'B',
      position: { x: 30, y: 40 },
      buildSlots: 1,
      storageCapacity: 20,
      market: [
        {
          good: 'ore',
          basePrice: 200,
          targetStock: 50,
          stock: 50,
          supplyPerDay: 100,
          demandPerDay: 100,
        },
        {
          good: 'metal',
          basePrice: 1000,
          targetStock: 10,
          stock: 10,
          supplyPerDay: 0,
          demandPerDay: 0,
        },
      ],
    },
  ],
  ships: [{ type: 'boat', name: 'Testboot', islandId: 'a' }],
};

/** Calm test world: trade winds would change every travel time (they have their own tests). */
export function newTestGame(seed = 1): GameState {
  const game = createNewGame(testDefs, testScenario, seed);
  game.world.tradeWinds = false;
  return game;
}
