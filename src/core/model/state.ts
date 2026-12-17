import type { RngState } from '../rng.ts';
import type { WorldSettings } from '../worldGen.ts';
import type {
  BuildingTypeId,
  ContractTemplate,
  GameMode,
  GoalDef,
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

export const SCHEMA_VERSION = 15;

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
  /** Price and demand before island bonuses (prosperity, market hall); set on first bonus. */
  listPrice?: number;
  listDemand?: number;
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
  /** Locked islands can be seen but not used until developed. */
  unlocked: boolean;
  unlockCost: number;
  /** Deposit-bound building types that may be built here. */
  deposits: BuildingTypeId[];
  /** Standing sell orders: good → minimum price per unit (cents). Checked every hour. */
  sellOrders: Record<GoodId, number>;
  /** Points from housing and hotels; missing means 0 (games from before 0.15). */
  prosperity?: number;
  /** Index into PROSPERITY_LEVELS; each level added a build slot. */
  prosperityLevel?: number;
  /** Build slots bought with money (already counted in buildSlots). */
  boughtSlots?: number;
  /** Land area for drawing (1 or missing = standard). */
  size?: number;
  /** Short description (generated islands; scenario islands take theirs from the scenario). */
  description?: string;
  /** False while the island lies in the fog (endless games); missing = known. */
  discovered?: boolean;
  /** A canal runs across the island (kept in step with its buildings). */
  canal?: boolean;
  /** A pilot station stands on the island (kept in step with its buildings). */
  pilotStation?: boolean;
}

export type BuildingStatus =
  | 'producing'
  | 'missing_input'
  | 'output_blocked'
  | 'paused'
  /** Harvest building outside its harvest season (seasons switched on). */
  | 'off_season';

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
    }
  /** Manual course set by the player: from where the ship was to an island or open water. */
  | {
      kind: 'voyage';
      from: Position;
      to: Position;
      /** Island to dock at on arrival; null = anchor at sea. */
      toIslandId: IslandId | null;
      elapsedTicks: number;
      totalTicks: number;
    }
  /** Lying at anchor in open water after a manual course. */
  | { kind: 'anchored'; position: Position };

/**
 * idle: not handling a route stop · queued: waiting for a free berth ·
 * berthed: being loaded/unloaded · stormbound: ready to leave but held by a storm ·
 * icebound: ready to leave but the port here or at the destination is frozen
 */
export type PortStatus = 'idle' | 'queued' | 'berthed' | 'stormbound' | 'icebound';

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
  /** Repair automatically while docked, as long as the money suffices. */
  autoRepair: boolean;
  /** Armed security team on board: lower raid risk, costs upkeep. Missing = none. */
  securityTeam?: boolean;
  /** Tick of the last pirate raid; raided ships are left alone for a day. */
  lastRaidTick?: number;
  /** Disabled at sea since this tick (havarie); waits for a tug or the sea rescue. */
  disabledSinceTick?: number;
  /** In the dry dock until this tick (general overhaul); the ship stays put meanwhile. */
  overhaulUntilTick?: number;
  /** Freshly overhauled: less wear until this tick. */
  overhauledUntilTick?: number;
  /** Hired captain; missing = none. */
  captain?: CaptainState;
  /** Installed refits (ids into GameDefinitions.refits). */
  refits?: string[];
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
  /** Set when accepted, at 100 % duration; see contractDeadline() for the effective deadline. */
  deadlineTick: number;
  /** Pays with this blueprint instead of the reward (the reward if it is known by then). */
  blueprint?: string;
}

export type EffectKind = 'demandBoom' | 'portStrike';

export interface EffectState {
  id: EffectId;
  kind: EffectKind;
  islandId: IslandId;
  good: GoodId | null;
  endTick: number;
}

export type CaptainTrait = 'thrifty' | 'swift' | 'careful' | 'stormproof' | 'quickhands';

export interface CaptainState {
  name: string;
  /** Distance sailed under this captain; sets the level. */
  experience: number;
  traits: CaptainTrait[];
}

/** Something to salvage at sea: flotsam any ship picks up, wrecks need a salvage ship. */
export interface SeaFind {
  id: string;
  kind: 'wreck' | 'flotsam';
  position: Position;
  /** Gone at this tick if nobody salvaged it. */
  expiresTick: number;
  /** Wrecks: ticks a salvage ship has worked on it. */
  progress?: number;
}

/** A pirate hunting ground: drifts towards `target`, radius grows with strength (0–100). */
export interface PirateZone {
  id: string;
  position: Position;
  target: Position;
  strength: number;
}

/** A fog bank at sea: ships without radar sail at half speed inside it. */
export interface FogBank {
  id: string;
  position: Position;
  radius: number;
  expiresTick: number;
}

/** A hurricane moving across the sea; announced before it becomes active. */
export interface Hurricane {
  id: string;
  position: Position;
  /** Movement per hour. */
  velocity: Position;
  radius: number;
  activeFromTick: number;
  expiresTick: number;
}

export interface WorldState {
  fuelPrice: number;
  fuelBasePrice: number;
  eventChancePercent: number;
  contractTemplates: ContractTemplate[];
  /**
   * Player option: delivery deadlines in percent of the contract's duration (100 = normal);
   * null = no deadlines, contracts never fail. Also applies to contracts already running.
   */
  contractDeadlinePercent: number | null;
  /** Main island: the shipyard, where every bought ship is launched. */
  homeIslandId: IslandId;
  /** Player option: false switches pirates off (endless games only have pirates). */
  pirates?: boolean;
  pirateZones?: PirateZone[];
  /** Set once the first zones were placed; later ones appear one at a time. */
  pirateZonesSeeded?: boolean;
  /** Player option: false switches seasons off (harvests, demand and storms by season). */
  seasons?: boolean;
  /** Player option: false switches spoilage of refrigerated goods in storage off. */
  spoilage?: boolean;
  /** Player option: false keeps the northern ports open in winter. */
  ice?: boolean;
  /** Player option: false lifts the fog; every island is known. */
  fog?: boolean;
  /** Player option: false stops wrecks and flotsam from appearing. */
  wrecks?: boolean;
  /** Player option: false makes blueprint ships and buildings available without blueprint. */
  blueprints?: boolean;
  /** Blueprints the company found (ship and building type ids). */
  knownBlueprints?: string[];
  /** Wrecks and flotsam at sea. */
  finds?: SeaFind[];
  /** Uncovered sea in the fog: grid cells ("x:y", EXPLORE_CELL wide) seen by a ship once. */
  explored?: string[];
  /** Player option: false sends the captains ashore (no bonuses, no wages). */
  captains?: boolean;
  /** Player option: false switches refits and blueprints off. */
  refits?: boolean;
  /** Player option: speed of all ships in percent of their class values (missing = 100). */
  shipSpeed?: number;
  /** Player option: false clears the fog banks at sea. */
  seaFog?: boolean;
  /** Player option: false stops hurricanes. */
  hurricanes?: boolean;
  /** Player option: false means ships never break down for good at sea. */
  havaries?: boolean;
  /** Player option: false means no build slots can be bought. */
  landPurchase?: boolean;
  /** Player option: false calms the trade winds and stops the sea currents. */
  tradeWinds?: boolean;
  /** Player option: false closes the canals and sends the pilots home. */
  canals?: boolean;
  fogBanks?: FogBank[];
  storms?: Hurricane[];
  /** Options the world was generated with (endless games started with world settings). */
  generation?: WorldSettings;
}

/** What money was earned or spent on. sales and contracts are income, the rest expenses. */
export type FinanceCategory =
  | 'sales'
  | 'contracts'
  | 'purchases'
  | 'investments'
  | 'upkeep'
  | 'fuel'
  | 'port'
  | 'repairs'
  | 'penalties'
  /** Ransom paid to pirates. */
  | 'piracy'
  /** Proceeds from selling ships and buildings (counted against investments). */
  | 'assetSales'
  /** Rent from housing and money from hotel guests. */
  | 'rent'
  /** Fares paid by ferry passengers. */
  | 'fares'
  /** Money from flotsam and raised wrecks. */
  | 'salvage'
  /** Captains' hiring fees and wages. */
  | 'crew'
  /** Refits fitted at a shipyard. */
  | 'refits'
  /** Sea rescue towing a disabled ship. */
  | 'rescue'
  /** General overhauls in the dry dock. */
  | 'overhaul'
  /** Tolls foreign ships pay for the player's canals. */
  | 'tolls';

export interface FinanceTotals {
  income: number;
  expenses: number;
}

/** Money booked on one game day, by category (positive cents). */
export interface DayLedger {
  day: number;
  amounts: Partial<Record<FinanceCategory, number>>;
}

export interface Finances {
  /** Cumulative income in cents. */
  income: number;
  /** Cumulative expenses in cents. */
  expenses: number;
  /** The last FINANCE_HISTORY_DAYS game days, oldest first; the last entry is today. */
  days: DayLedger[];
  /** Operating income and costs per ship (sales from the hold, fuel, upkeep, port fees, repairs). */
  ships: Record<ShipId, FinanceTotals>;
  /** The same, booked to the route the ship was sailing at the time. */
  routes: Record<RouteId, FinanceTotals>;
}

export type GameStatus = 'running' | 'won' | 'lost';
export type LossReason = 'bankrupt' | 'time_up';

export interface ProgressState {
  mode: GameMode;
  status: GameStatus;
  lossReason: LossReason | null;
  /** 0–100; rises with fulfilled contracts, falls with missed ones; unlocks better offers. */
  reputation: number;
  /** Highest reputation reached so far; sets the company rank, which never drops again. */
  bestReputation: number;
  /** Consecutive days that started with a negative balance. */
  negativeDays: number;
  contractsCompleted: number;
  contractsFailed: number;
  goals: GoalDef[];
  completedGoals: string[];
  /** Campaign deadline; null = no time limit. */
  timeLimitTick: number | null;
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
  progress: ProgressState;
}
