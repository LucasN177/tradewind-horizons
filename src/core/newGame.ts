import { placeBuilding } from './commands.ts';
import { nextId } from './context.ts';
import type { GameDefinitions, ScenarioDef } from './model/definitions.ts';
import { SCHEMA_VERSION, type GameState, type MarketGoodState } from './model/state.ts';
import { createRng } from './rng.ts';
import { changeStock } from './systems/storage.ts';
import { validateDefinitions, validateScenario } from './validation.ts';

export function createNewGame(
  defs: GameDefinitions,
  scenario: ScenarioDef,
  seed: number,
): GameState {
  const errors = [...validateDefinitions(defs), ...validateScenario(defs, scenario)];
  if (errors.length > 0) throw new Error(`Invalid game data:\n${errors.join('\n')}`);

  const state: GameState = {
    schemaVersion: SCHEMA_VERSION,
    scenarioId: scenario.id,
    tick: 0,
    rng: createRng(seed),
    money: scenario.startMoney,
    finances: { income: 0, expenses: 0 },
    nextId: 1,
    islands: {},
    buildings: {},
    ships: {},
    routes: {},
  };

  for (const setup of scenario.islands) {
    const market: Record<string, MarketGoodState> = {};
    for (const m of setup.market) {
      market[m.good] = {
        basePrice: m.basePrice,
        targetStock: m.targetStock,
        stock: m.stock,
        supplyPerDay: m.supplyPerDay,
        demandPerDay: m.demandPerDay,
      };
    }
    const island = {
      id: setup.id,
      name: setup.name,
      position: { x: setup.position.x, y: setup.position.y },
      buildSlots: setup.buildSlots,
      storageCapacity: setup.storageCapacity,
      storage: {},
      market,
    };
    for (const item of setup.storage ?? []) changeStock(island.storage, item.good, item.amount);
    state.islands[setup.id] = island;
  }

  for (const setup of scenario.islands) {
    for (const type of setup.buildings ?? []) placeBuilding(state, setup.id, type);
  }

  for (const setup of scenario.ships) {
    const id = nextId(state, 'ship');
    state.ships[id] = {
      id,
      type: setup.type,
      name: setup.name,
      location: { kind: 'docked', islandId: setup.islandId },
      cargo: {},
      routeId: null,
      nextStopIndex: 0,
      waitedTicks: 0,
    };
  }

  return state;
}
