import type { RngState } from '../rng.ts';
import type { BuildingTypeId, GoodId, ScenarioId, ShipTypeId } from './definitions.ts';

/**
 * The complete, serializable game state (plain data only).
 * Everything needed to continue a game deterministically lives here.
 */

export type IslandId = string;
export type BuildingId = string;
export type ShipId = string;
export type RouteId = string;

export const SCHEMA_VERSION = 1;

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

export interface IslandState {
  id: IslandId;
  name: string;
  position: Position;
  buildSlots: number;
  storageCapacity: number;
  storage: Record<GoodId, number>;
  market: Record<GoodId, MarketGoodState>;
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
}

export type StopActionType = 'load' | 'unload' | 'sell';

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
}
