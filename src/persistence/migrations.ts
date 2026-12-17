import { FORECAST_PERIODS, REPUTATION_START } from '../core/index.ts';
import { scenarios } from '../data/index.ts';

/**
 * Save game migrations: entry N turns a schema-N state into schema N+1.
 * They work on plain JSON objects, because old states do not match today's types.
 */
type Json = Record<string, unknown>;
export type Migration = (state: Json) => Json;

const asRecord = (value: unknown): Record<string, Json> =>
  typeof value === 'object' && value !== null ? (value as Record<string, Json>) : {};

/** v1 (milestone 2) → v2 (milestone 3): ports, weather, ship condition, contracts, effects, fuel. */
function v1ToV2(state: Json): Json {
  const scenario = scenarios[String(state.scenarioId)];
  const tick = typeof state.tick === 'number' ? state.tick : 0;

  const islands = asRecord(state.islands);
  for (const [id, island] of Object.entries(islands)) {
    const setup = scenario?.islands.find((i) => i.id === id);
    island.portLevel = setup?.portLevel ?? 0;
    island.weather = {
      current: 'calm',
      forecast: Array.from({ length: FORECAST_PERIODS }, () => 'calm'),
      windRisk: setup?.windRisk ?? 0,
      stormRisk: setup?.stormRisk ?? 0,
    };
  }

  for (const ship of Object.values(asRecord(state.ships))) {
    ship.condition = 100;
    ship.port = { status: 'idle', since: tick, handlingTicks: 0 };
  }

  return {
    ...state,
    schemaVersion: 2,
    rng: state.rng ?? { seed: 1 },
    contracts: {},
    effects: {},
    world: {
      fuelPrice: scenario?.fuelBasePrice ?? 150,
      fuelBasePrice: scenario?.fuelBasePrice ?? 150,
      eventChancePercent: scenario?.eventChancePercent ?? 0,
      contractTemplates: structuredClone([...(scenario?.contractTemplates ?? [])]),
    },
  };
}

/**
 * v2 (milestone 3) → v3 (milestone 5): game modes, goals, reputation, island development and sell orders.
 * Existing games continue as endless games without goals, so nobody suddenly plays against a deadline.
 */
function v2ToV3(state: Json): Json {
  const scenario = scenarios[String(state.scenarioId)];
  for (const [id, island] of Object.entries(asRecord(state.islands))) {
    const setup = scenario?.islands.find((i) => i.id === id);
    island.unlocked = true;
    island.unlockCost = 0;
    island.deposits = [...(setup?.deposits ?? [])];
    island.sellOrders = {};
  }
  return {
    ...state,
    schemaVersion: 3,
    progress: {
      mode: 'endless',
      status: 'running',
      lossReason: null,
      reputation: REPUTATION_START,
      negativeDays: 0,
      contractsCompleted: 0,
      contractsFailed: 0,
      goals: [],
      completedGoals: [],
      timeLimitTick: null,
    },
  };
}

/** v3 (milestone 5) → v4 (milestone 6): finance history by day, ship and route starts empty. */
function v3ToV4(state: Json): Json {
  const finances = asRecord({ finances: state.finances }).finances ?? {};
  return {
    ...state,
    schemaVersion: 4,
    finances: { ...finances, days: [], ships: {}, routes: {} },
  };
}

/** v4 (0.6.2) → v5 (0.6.3): ships get the auto-repair switch, off by default. */
function v4ToV5(state: Json): Json {
  for (const ship of Object.values(asRecord(state.ships))) ship.autoRepair = false;
  return { ...state, schemaVersion: 5 };
}

/** v5 (0.6.3) → v6 (0.6.4): contract deadline option, normal deadlines. */
function v5ToV6(state: Json): Json {
  const world = asRecord({ world: state.world }).world ?? {};
  return { ...state, schemaVersion: 6, world: { ...world, contractDeadlinePercent: 100 } };
}

/** v6 (0.6.4) → v7 (0.6.5): main island for the shipyard, from the scenario's first ship. */
function v6ToV7(state: Json): Json {
  const scenario = scenarios[String(state.scenarioId)];
  const islands = asRecord(state.islands);
  const fromScenario = scenario?.ships[0]?.islandId;
  const homeIslandId =
    fromScenario && islands[fromScenario] ? fromScenario : (Object.keys(islands).sort()[0] ?? '');
  const world = asRecord({ world: state.world }).world ?? {};
  return { ...state, schemaVersion: 7, world: { ...world, homeIslandId } };
}

/** v7 (0.10.0) → v8 (0.11.0): best reputation so far, for company ranks. */
function v7ToV8(state: Json): Json {
  const progress = asRecord({ progress: state.progress }).progress ?? {};
  const reputation = typeof progress.reputation === 'number' ? progress.reputation : 50;
  return { ...state, schemaVersion: 8, progress: { ...progress, bestReputation: reputation } };
}

/**
 * New deposits and market goods of the scenario reach running games; what an island already has
 * stays untouched. Used by v8 → v9 (0.12.0, cement), v9 → v10 (0.13.0, textiles), v10 → v11
 * (0.14.0, sugar and rum), v11 → v12 (0.15.0, coffee and cocoa), v12 → v13 (0.18.0, fruit) and
 * v13 → v14 (0.21.0, fish farming) and v14 → v15 (0.30.0, glass and windows).
 */
function addScenarioContent(state: Json, schemaVersion: number): Json {
  const scenario = scenarios[String(state.scenarioId)];
  const islands = asRecord(state.islands);
  const next: Record<string, Json> = { ...islands };
  for (const setup of scenario?.islands ?? []) {
    const island = islands[setup.id];
    if (!island) continue;
    const deposits = Array.isArray(island.deposits) ? (island.deposits as string[]) : [];
    const market = asRecord(island.market);
    const added: Record<string, Json> = {};
    for (const m of setup.market) {
      if (market[m.good]) continue;
      added[m.good] = {
        basePrice: m.basePrice,
        targetStock: m.targetStock,
        stock: m.stock,
        supplyPerDay: m.supplyPerDay,
        demandPerDay: m.demandPerDay,
      };
    }
    next[setup.id] = {
      ...island,
      deposits: [...deposits, ...(setup.deposits ?? []).filter((d) => !deposits.includes(d))],
      market: { ...market, ...added },
    };
  }
  // Contract templates the game does not know yet (same good and island), e.g. clothing.
  const world = asRecord({ world: state.world }).world ?? {};
  const known = Array.isArray(world.contractTemplates)
    ? (world.contractTemplates as { good: string; islandId: string }[])
    : null;
  const contractTemplates = known
    ? [
        ...known,
        ...(scenario?.contractTemplates ?? [])
          .filter((t) => !known.some((k) => k.good === t.good && k.islandId === t.islandId))
          .map((t) => ({ ...t })),
      ]
    : world.contractTemplates;
  return { ...state, schemaVersion, islands: next, world: { ...world, contractTemplates } };
}

const v8ToV9 = (state: Json): Json => addScenarioContent(state, 9);
const v9ToV10 = (state: Json): Json => addScenarioContent(state, 10);
const v10ToV11 = (state: Json): Json => addScenarioContent(state, 11);
const v11ToV12 = (state: Json): Json => addScenarioContent(state, 12);
const v12ToV13 = (state: Json): Json => addScenarioContent(state, 13);
const v13ToV14 = (state: Json): Json => addScenarioContent(state, 14);
const v14ToV15 = (state: Json): Json => addScenarioContent(state, 15);

export const migrations: Readonly<Record<number, Migration>> = {
  1: v1ToV2,
  2: v2ToV3,
  3: v3ToV4,
  4: v4ToV5,
  5: v5ToV6,
  6: v6ToV7,
  7: v7ToV8,
  8: v8ToV9,
  9: v9ToV10,
  10: v10ToV11,
  11: v11ToV12,
  12: v12ToV13,
  13: v13ToV14,
  14: v14ToV15,
};
