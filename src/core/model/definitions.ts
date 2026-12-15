/**
 * Static game content (goods, buildings, ships, scenarios).
 * Definitions never change during a game and are not part of the save game.
 * All money values are integer cents, all quantities integer units.
 */

export type GoodId = string;
export type BuildingTypeId = string;
export type ShipTypeId = string;
export type ScenarioId = string;

export interface GoodAmount {
  readonly good: GoodId;
  readonly amount: number;
}

export interface GoodDef {
  readonly id: GoodId;
  readonly name: string;
}

export interface BuildingDef {
  readonly id: BuildingTypeId;
  readonly name: string;
  readonly cost: number;
  readonly upkeepPerDay: number;
  /** Ticks per production cycle. */
  readonly cycleTicks: number;
  /** Consumed when a cycle starts. */
  readonly inputs: readonly GoodAmount[];
  /** Delivered when a cycle ends. */
  readonly outputs: readonly GoodAmount[];
}

export interface ShipDef {
  readonly id: ShipTypeId;
  readonly name: string;
  readonly cost: number;
  readonly upkeepPerDay: number;
  /** Cargo capacity in units (all goods combined). */
  readonly capacity: number;
  /** Distance units per in-game day. */
  readonly speedPerDay: number;
  /** Fuel units burned per sailing day. */
  readonly fuelPerDay: number;
  /** Condition points (of 100) lost per sailing day. */
  readonly wearPerDay: number;
  /** Repair cost per missing condition point. */
  readonly repairCostPerPoint: number;
}

/** One stage of port development; islands start at a level and can be upgraded. */
export interface PortLevelDef {
  readonly name: string;
  /** Ships that can be handled at the same time. */
  readonly berths: number;
  /** Cargo units moved per hour; 0 means instant handling. */
  readonly unitsPerHour: number;
  /** Fixed time for mooring and paperwork per call. */
  readonly baseHandlingTicks: number;
  /** Charged per hour a ship waits for a free berth. */
  readonly demurragePerHour: number;
  /** Cost to upgrade TO this level. */
  readonly upgradeCost: number;
  readonly upkeepPerDay: number;
}

export interface ContractTemplate {
  readonly good: GoodId;
  /** Destination island. */
  readonly islandId: string;
  readonly minAmount: number;
  readonly maxAmount: number;
  /** Reward above the destination's base price (percent). */
  readonly premiumPercent: number;
  readonly durationDays: number;
}

export interface GameDefinitions {
  readonly goods: Readonly<Record<GoodId, GoodDef>>;
  readonly buildings: Readonly<Record<BuildingTypeId, BuildingDef>>;
  readonly ships: Readonly<Record<ShipTypeId, ShipDef>>;
  /** Port levels in upgrade order; index 0 is the most basic. */
  readonly ports: readonly PortLevelDef[];
}

export interface MarketGoodSetup {
  readonly good: GoodId;
  readonly basePrice: number;
  /** Stock at which the price equals the base price. */
  readonly targetStock: number;
  readonly stock: number;
  readonly supplyPerDay: number;
  readonly demandPerDay: number;
}

export interface IslandSetup {
  readonly id: string;
  readonly name: string;
  readonly position: { readonly x: number; readonly y: number };
  readonly buildSlots: number;
  /** Storage capacity per good. */
  readonly storageCapacity: number;
  readonly market: readonly MarketGoodSetup[];
  readonly storage?: readonly GoodAmount[];
  readonly buildings?: readonly BuildingTypeId[];
  /** Index into GameDefinitions.ports; default 0. */
  readonly portLevel?: number;
  /** Chance (percent) per weather period that calm turns windy; default 0. */
  readonly windRisk?: number;
  /** Chance (percent) per weather period of a storm; default 0. */
  readonly stormRisk?: number;
}

export interface ScenarioDef {
  readonly id: ScenarioId;
  readonly name: string;
  readonly startMoney: number;
  /** Fuel price in cents per unit at the start; prices drift around it. */
  readonly fuelBasePrice: number;
  /** Daily chance (percent) of a random world event. */
  readonly eventChancePercent: number;
  readonly contractTemplates: readonly ContractTemplate[];
  readonly islands: readonly IslandSetup[];
  readonly ships: readonly {
    readonly type: ShipTypeId;
    readonly name: string;
    readonly islandId: string;
  }[];
}
