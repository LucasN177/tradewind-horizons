import { newMapScale, SHIP_SPEED_PERCENT } from './worldGen.ts';
import { placeBuilding } from './commands.ts';
import { nextId } from './context.ts';
import type { GameDefinitions, ScenarioDef } from './model/definitions.ts';
import {
  SCHEMA_VERSION,
  type GameState,
  type IslandId,
  type MarketGoodState,
} from './model/state.ts';
import { createRng } from './rng.ts';
import { coverInFog } from './systems/exploration.ts';
import { changeStock } from './systems/storage.ts';
import { createWeather } from './systems/weather.ts';
import { REPUTATION_START, timeLimitTick } from './systems/progress.ts';
import { validateDefinitions, validateScenario } from './validation.ts';
import { generateWorld, type WorldSettings } from './worldGen.ts';

/** The island of the scenario's first ship; new ships are launched there. */
export function homeIslandOf(scenario: ScenarioDef): IslandId {
  const id =
    scenario.ships[0]?.islandId ?? scenario.islands.find((i) => (i.unlockCost ?? 0) === 0)?.id;
  if (!id) throw new Error(`Scenario ${scenario.id} has no starting island`);
  return id;
}

export function createNewGame(
  defs: GameDefinitions,
  template: ScenarioDef,
  seed: number,
  /** Endless games: world generation options; the scenario is the template. */
  worldSettings?: WorldSettings,
): GameState {
  const scenario = worldSettings ? generateWorld(defs, template, worldSettings) : template;
  const errors = [...validateDefinitions(defs), ...validateScenario(defs, scenario)];
  if (errors.length > 0) throw new Error(`Invalid game data:\n${errors.join('\n')}`);

  const state: GameState = {
    schemaVersion: SCHEMA_VERSION,
    scenarioId: scenario.id,
    tick: 0,
    rng: createRng(seed),
    money: scenario.startMoney,
    finances: { income: 0, expenses: 0, days: [], ships: {}, routes: {} },
    nextId: 1,
    islands: {},
    buildings: {},
    ships: {},
    routes: {},
    contracts: {},
    effects: {},
    world: {
      fuelPrice: scenario.fuelBasePrice,
      fuelBasePrice: scenario.fuelBasePrice,
      eventChancePercent: scenario.eventChancePercent,
      contractTemplates: structuredClone([...scenario.contractTemplates]),
      contractDeadlinePercent: 100,
      homeIslandId: homeIslandOf(scenario),
      ...(worldSettings
        ? { generation: { ...worldSettings, scale: newMapScale(worldSettings.mapSize) } }
        : {}),
      ...(worldSettings?.shipSpeed && worldSettings.shipSpeed !== 'normal'
        ? { shipSpeed: SHIP_SPEED_PERCENT[worldSettings.shipSpeed] }
        : {}),
    },
    progress: {
      mode: scenario.mode,
      status: 'running',
      lossReason: null,
      reputation: scenario.startReputation ?? REPUTATION_START,
      bestReputation: scenario.startReputation ?? REPUTATION_START,
      negativeDays: 0,
      contractsCompleted: 0,
      contractsFailed: 0,
      goals: structuredClone([...scenario.goals]),
      completedGoals: [],
      timeLimitTick: scenario.mode === 'campaign' ? timeLimitTick(scenario.timeLimitDays) : null,
    },
  };

  const templateIds = Object.fromEntries(template.islands.map((i) => [i.id, true]));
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
    const [weather, rng] = createWeather(setup.windRisk ?? 0, setup.stormRisk ?? 0, state.rng);
    state.rng = rng;
    const island = {
      portLevel: setup.portLevel ?? 0,
      weather,
      unlocked: (setup.unlockCost ?? 0) === 0,
      unlockCost: setup.unlockCost ?? 0,
      deposits: [...(setup.deposits ?? [])],
      sellOrders: {},
      id: setup.id,
      name: setup.name,
      position: { x: setup.position.x, y: setup.position.y },
      buildSlots: setup.buildSlots,
      storageCapacity: setup.storageCapacity,
      storage: {},
      market,
      ...(setup.size === undefined ? {} : { size: setup.size }),
      ...(setup.description === undefined || setup.id in templateIds
        ? {}
        : { description: setup.description }),
    };
    for (const item of setup.storage ?? []) changeStock(island.storage, item.good, item.amount);
    state.islands[setup.id] = island;
  }

  for (const setup of scenario.islands) {
    for (const type of setup.buildings ?? []) {
      placeBuilding(state, setup.id, type, (defs.buildings[type]?.inputs.length ?? 0) > 0);
    }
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
      condition: 100,
      autoRepair: false,
      port: { status: 'idle', since: 0, handlingTicks: 0 },
    };
  }

  if (scenario.mode === 'endless') coverInFog(state);
  return state;
}
