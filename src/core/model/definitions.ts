/**
 * Static game content (goods, buildings, ships, scenarios).
 * Definitions never change during a game and are not part of the save game.
 * All money values are integer cents, all quantities integer units.
 */

export type GoodId = string;
export type BuildingTypeId = string;
export type ShipTypeId = string;
export type ScenarioId = string;

/** Seasons of the year (endless games with seasons switched on). */
export type Season = 'spring' | 'summer' | 'autumn' | 'winter';

/** A value per season in percent of the normal value (100 = unchanged). */
export type SeasonTable = Readonly<Record<Season, number>>;

export interface GoodAmount {
  readonly good: GoodId;
  readonly amount: number;
}

export interface GoodDef {
  readonly id: GoodId;
  readonly name: string;
  /** Can only be loaded onto ships with refrigeration (reefer). */
  readonly refrigerated?: boolean;
  /** Loose bulk cargo (grain, ore, coal …): the only cargo bulk carriers take. */
  readonly bulk?: boolean;
  /** Share of the island stock that spoils per day without a cold store (percent). */
  readonly spoilPercentPerDay?: number;
  /** Market demand per season (percent of normal); averages 100 over the year. */
  readonly seasonalDemand?: SeasonTable;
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
  /** Needs a matching deposit on the island (mines, forests, fishing grounds). */
  readonly requiresDeposit?: boolean;
  /** Building materials taken from the island's storage when it is built. */
  readonly materials?: readonly GoodAmount[];
  /** Company rank (index into GameDefinitions.ranks) needed to build it. */
  readonly requiresRank?: number;
  /** Short text for the build menu, for buildings whose use is not a recipe. */
  readonly description?: string;
  /** At most this many per island. */
  readonly maxPerIsland?: number;
  /** Money paid (rent, guests) each time a cycle finishes. */
  readonly incomePerCycle?: number;
  /** Prosperity points for the island each time a cycle finishes. */
  readonly growthPerCycle?: number;
  /** Raises the island's market prices (percent) while it stands. */
  readonly marketBonusPercent?: number;
  /** Raises the island's market demand (percent) while it stands. */
  readonly demandBonusPercent?: number;
  /** Second headquarters: ships can be bought here, contracts to the island bring more reputation. */
  readonly headquarters?: boolean;
  /** Lowers building and port upgrade prices company-wide (percent; offices do not stack). */
  readonly costDiscountPercent?: number;
  /** Coast guard: no pirate raids within this distance of the island. */
  readonly guardRadius?: number;
  /** Cold store: refrigerated goods in the island's storage do not spoil. */
  readonly coldStorage?: boolean;
  /** Harvest per season (percent of the outputs); 0 = no harvest, the building waits. */
  readonly seasonalOutput?: SeasonTable;
  /** Lighthouse: ships leave and enter this island's port even in a storm. */
  readonly stormHarbour?: boolean;
  /** Shipyard: ships can be bought and refitted here, repairs cost less. */
  readonly shipyard?: boolean;
  /** Dry dock: ships docked here can get a general overhaul. */
  readonly dryDock?: boolean;
  /** Heavy crane: the island's port handles at least this many units per hour. */
  readonly craneUnitsPerHour?: number;
  /** Canal across the island: courses take the shortcut, foreign ships pay toll. */
  readonly canal?: boolean;
  /** Pilot station: quicker mooring, half the demurrage, faster through the island's canal. */
  readonly pilotStation?: boolean;
  /** Needs a blueprint (endless games with blueprints switched on). */
  readonly blueprint?: boolean;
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
  /**
   * Trade winds: percent of its speed the ship gains with full tailwind and loses against the wind
   * (sails and high sides feel it more; default DEFAULT_WINDAGE_PERCENT).
   */
  readonly windagePercent?: number;
  /** Fuel units burned per sailing day. */
  readonly fuelPerDay: number;
  /** Condition points (of 100) lost per sailing day. */
  readonly wearPerDay: number;
  /** Repair cost per missing condition point. */
  readonly repairCostPerPoint: number;
  /** Progression tier (1 = wooden cutter … 5 = special ships), for display and sorting. */
  readonly tier?: number;
  readonly description?: string;
  /** Every port on its route (and where it is bought) needs at least this level. */
  readonly requiresPortLevel?: number;
  /** Refrigerated holds: may carry refrigerated goods. */
  readonly reefer?: boolean;
  /** Own cranes: handles at least this many units per hour, even at a simple jetty. */
  readonly ownGearUnitsPerHour?: number;
  /** Materials taken from the home island's storage when the ship is bought. */
  readonly materials?: readonly GoodAmount[];
  /** Company rank (index into GameDefinitions.ranks) needed to buy it. */
  readonly requiresRank?: number;
  /** Holds only take bulk goods (see GoodDef.bulk). */
  readonly bulkOnly?: boolean;
  /** Carries no cargo at all (tugs); capacity is 0. */
  readonly noCargo?: boolean;
  /** Tug: while docked at an island, ships there are handled faster. */
  readonly tug?: boolean;
  /** Ferry: passenger places; each arrival between two inhabited islands pays fares. */
  readonly passengers?: number;
  /** Patrol boat: protects ships nearby and pushes pirate zones back. */
  readonly patrol?: boolean;
  /** Icebreaker: sails through ice and keeps a frozen port open while docked there. */
  readonly icebreaker?: boolean;
  /** Sight radius for discovering islands in the fog (default SHIP_SIGHT). */
  readonly scoutRange?: number;
  /** Salvage ship: raises wrecks while anchored next to them. */
  readonly salvage?: boolean;
  /** Needs a blueprint (endless games with blueprints switched on). */
  readonly blueprint?: boolean;
  /** May leave port in a storm (captain trait or stabilisers; not set on ship classes). */
  readonly stormproof?: boolean;
}

export type RefitId = string;

/** Equipment fitted to a single ship at a shipyard; each takes one of the ship's slots. */
export interface RefitDef {
  readonly id: RefitId;
  readonly name: string;
  readonly description: string;
  readonly cost: number;
  /** Needs a blueprint (endless games with blueprints switched on). */
  readonly blueprint?: boolean;
  /** Changes in percent of the ship class's value. */
  readonly speedPercent?: number;
  readonly fuelPercent?: number;
  readonly wearPercent?: number;
  /** Own cranes: at least this many units per hour (the better of class and refit counts). */
  readonly ownGearUnitsPerHour?: number;
  /** Extra sight for discovering islands in the fog. */
  readonly sightBonus?: number;
  /** May leave port in a storm. */
  readonly stormproof?: boolean;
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
  /** Materials taken from the island's storage for the upgrade TO this level. */
  readonly upgradeMaterials?: readonly GoodAmount[];
  /** Company rank (index into GameDefinitions.ranks) needed for the upgrade TO this level. */
  readonly requiresRank?: number;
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
  /** Only offered once the player's reputation reaches this value (0–100). */
  readonly minReputation?: number;
}

export type GameMode = 'endless' | 'campaign';

/** Milestones (endless) or objectives that must all be met in time (campaign). */
export type GoalDef = {
  /** Endless milestones: reaching it hands out a blueprint (blueprints switched on). */
  readonly blueprint?: boolean;
} & (
  | { readonly id: string; readonly kind: 'money'; readonly amount: number }
  | { readonly id: string; readonly kind: 'portLevel'; readonly level: number }
  | { readonly id: string; readonly kind: 'ownShip'; readonly shipType: ShipTypeId }
  | { readonly id: string; readonly kind: 'contracts'; readonly count: number }
  | { readonly id: string; readonly kind: 'islands'; readonly count: number }
  | {
      readonly id: string;
      readonly kind: 'building';
      readonly buildingType: BuildingTypeId;
      readonly count: number;
    }
);

/** A named stage of the company's standing, reached with the best reputation so far. */
export interface RankDef {
  readonly name: string;
  readonly icon: string;
  /** Best reputation (0–100) needed to reach this rank. */
  readonly minReputation: number;
}

export interface GameDefinitions {
  readonly goods: Readonly<Record<GoodId, GoodDef>>;
  readonly buildings: Readonly<Record<BuildingTypeId, BuildingDef>>;
  readonly ships: Readonly<Record<ShipTypeId, ShipDef>>;
  /** Port levels in upgrade order; index 0 is the most basic. */
  readonly ports: readonly PortLevelDef[];
  /** Company ranks from lowest to highest; without ranks nothing is locked by rank. */
  readonly ranks?: readonly RankDef[];
  /** Ship refits; without them ships cannot be refitted. */
  readonly refits?: Readonly<Record<RefitId, RefitDef>>;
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
  /** Building types that need a deposit and may be built here. */
  readonly deposits?: readonly BuildingTypeId[];
  /** Price to develop the island; 0 or missing = available from the start. */
  readonly unlockCost?: number;
  /** Short description for the island panel. */
  readonly description?: string;
  /** Chance (percent) per weather period that calm turns windy; default 0. */
  readonly windRisk?: number;
  /** Chance (percent) per weather period of a storm; default 0. */
  readonly stormRisk?: number;
  /** Land area for drawing (1 = standard; larger islands spread out where there is room). */
  readonly size?: number;
}

export interface ScenarioDef {
  readonly id: ScenarioId;
  readonly name: string;
  readonly mode: GameMode;
  readonly description: string;
  readonly goals: readonly GoalDef[];
  /** Campaign only: all goals must be reached within this many days. */
  readonly timeLimitDays?: number;
  /** Shows the "first steps" guide. */
  readonly tutorial?: boolean;
  readonly startMoney: number;
  /** Reputation at the start (default REPUTATION_START); an established company starts higher. */
  readonly startReputation?: number;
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
