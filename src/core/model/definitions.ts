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
}

export interface GameDefinitions {
  readonly goods: Readonly<Record<GoodId, GoodDef>>;
  readonly buildings: Readonly<Record<BuildingTypeId, BuildingDef>>;
  readonly ships: Readonly<Record<ShipTypeId, ShipDef>>;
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
}

export interface ScenarioDef {
  readonly id: ScenarioId;
  readonly name: string;
  readonly startMoney: number;
  readonly islands: readonly IslandSetup[];
  readonly ships: readonly {
    readonly type: ShipTypeId;
    readonly name: string;
    readonly islandId: string;
  }[];
}
