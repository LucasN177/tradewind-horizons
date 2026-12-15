import type { RngState } from '../rng.ts';
import type {
  BuildingTypeId,
  ContractTemplate,
  GoodId,
  ScenarioId,
  ShipTypeId,
} from './definitions.ts';

/**
 * The complete, serializable game state (plain data only).
 * Everything needed to continue a game deterministically lives here.
 */

export type IslandId = string;
export type BuildingId = string;
export type ShipId = string;
export type RouteId = string;

export type ContractId = string;
export type EffectId = string;

export const SCHEMA_VERSION = 2;

export interface Position {
  readonly x: number;
  readonly y: number;
}

export interface MarketGoodState {
  basePrice: number;
  targetStock: number;
  stock: number;
  supplyPerDay: number;
  demandPerDay: number;
}

export type WeatherKind = 'calm' | 'windy' | 'storm';

export interface WeatherState {
  current: WeatherKind;
  /** Upcoming weather periods, nearest first. */
  forecast: WeatherKind[];
  windRisk: number;
  stormRisk: number;
}

export interface IslandState {
  id: IslandId;
  name: string;
  position: Position;
  buildSlots: number;
  storageCapacity: number;
  storage: Record<GoodId, number>;
  market: Record<GoodId, MarketGoodState>;
  /** Index into GameDefinitions.ports. */
  portLevel: number;
  weather: WeatherState;
}

export type BuildingStatus = 'producing' | 'missing_input' | 'output_blocked' | 'paused';

export interface BuildingState {
  id: BuildingId;
  type: BuildingTypeId;
  islandId: IslandId;
  active: boolean;
  /** True while a cycle is in progress (inputs already consumed). */
  running: boolean;
  /** Ticks elapsed in the current cycle. */
  progress: number;
  status: BuildingStatus;
}

export type ShipLocation =
  | { kind: 'docked'; islandId: IslandId }
  | {
      kind: 'sailing';
      fromIslandId: IslandId;
      toIslandId: IslandId;
      elapsedTicks: number;
      totalTicks: number;
    };

/**
 * idle: not handling a route stop · queued: waiting for a free berth ·
 * berthed: being loaded/unloaded · stormbound: ready to leave but held by a storm
 */
export type PortStatus = 'idle' | 'queued' | 'berthed' | 'stormbound';

export interface ShipPortState {
  status: PortStatus;
  /** Tick the current status began (queue order). */
  since: number;
  /** Remaining handling time while berthed. */
  handlingTicks: number;
}

export interface ShipState {
  id: ShipId;
  type: ShipTypeId;
  name: string;
  location: ShipLocation;
  cargo: Record<GoodId, number>;
  routeId: RouteId | null;
  /** Index of the route stop the ship is heading to or handling. */
  nextStopIndex: number;
  /** Ticks spent waiting for a full load at the current stop. */
  waitedTicks: number;
  /** 0–100; low condition makes breakdowns likely. */
  condition: number;
  port: ShipPortState;
}

export type StopActionType = 'load' | 'unload' | 'sell' | 'deliver';

export interface StopAction {
  type: StopActionType;
  good: GoodId;
  /** Maximum units; 'all' means as many as possible. */
  amount: number | 'all';
}

export interface RouteStop {
  islandId: IslandId;
  actions: StopAction[];
  /** Stay (and keep loading) until the ship is full, at most one day. */
  waitUntilFull?: boolean;
}

export interface RouteState {
  id: RouteId;
  name: string;
  stops: RouteStop[];
}

export type ContractStatus = 'offered' | 'active';

export interface ContractState {
  id: ContractId;
  good: GoodId;
  /** Destination island. */
  islandId: IslandId;
  amount: number;
  delivered: number;
  reward: number;
  penalty: number;
  status: ContractStatus;
  /** Offer disappears if not accepted by then. */
  offerExpiresTick: number;
  /** Time to deliver once accepted. */
  durationTicks: number;
  /** Set when accepted. */
  deadlineTick: number;
}

export type EffectKind = 'demandBoom' | 'portStrike';

export interface EffectState {
  id: EffectId;
  kind: EffectKind;
  islandId: IslandId;
  good: GoodId | null;
  endTick: number;
}

export interface WorldState {
  fuelPrice: number;
  fuelBasePrice: number;
  eventChancePercent: number;
  contractTemplates: ContractTemplate[];
}

export interface Finances {
  /** Cumulative income in cents. */
  income: number;
  /** Cumulative expenses in cents. */
  expenses: number;
}

export interface GameState {
  schemaVersion: typeof SCHEMA_VERSION;
  scenarioId: ScenarioId;
  tick: number;
  rng: RngState;
  /** Cents; may become negative through upkeep. */
  money: number;
  finances: Finances;
  nextId: number;
  islands: Record<IslandId, IslandState>;
  buildings: Record<BuildingId, BuildingState>;
  ships: Record<ShipId, ShipState>;
  routes: Record<RouteId, RouteState>;
  contracts: Record<ContractId, ContractState>;
  effects: Record<EffectId, EffectState>;
  world: WorldState;
}
