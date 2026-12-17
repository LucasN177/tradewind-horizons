import type { BuildingTypeId, GoodId, ShipTypeId } from './definitions.ts';
import type {
  BuildingId,
  ContractId,
  IslandId,
  Position,
  RouteId,
  RouteStop,
  ShipId,
} from './state.ts';

/** Where a manual course leads: an island's harbour or a point in open water. */
export type ShipTarget =
  { kind: 'island'; islandId: IslandId } | { kind: 'point'; position: Position };

/** Content that can be switched on and off per game (a flag in WorldState; missing = on). */
export type GameFeature =
  | 'pirates'
  | 'seasons'
  | 'spoilage'
  | 'ice'
  | 'fog'
  | 'wrecks'
  | 'blueprints'
  | 'captains'
  | 'refits'
  | 'seaFog'
  | 'hurricanes'
  | 'havaries'
  | 'landPurchase'
  | 'tradeWinds'
  | 'canals';

/** Player actions. The core validates them and applies them at the start of the next tick. */
export type Command =
  | { type: 'buildBuilding'; islandId: IslandId; buildingType: BuildingTypeId }
  | { type: 'setBuildingActive'; buildingId: BuildingId; active: boolean }
  /** The ship is launched at the main island (world.homeIslandId). */
  /** Bought at the main island, or at an island with a shipping office. */
  | { type: 'buyShip'; shipType: ShipTypeId; name: string; islandId?: IslandId }
  /** Sells a docked ship; its cargo goes into the island's storage as far as it fits. */
  | { type: 'sellShip'; shipId: ShipId }
  /** Sells (demolishes) a building and frees its slot. */
  | { type: 'sellBuilding'; buildingId: BuildingId }
  | { type: 'createRoute'; name: string; stops: RouteStop[] }
  /** Ships on the route finish their current leg and wait for new orders. */
  | { type: 'deleteRoute'; routeId: RouteId }
  | { type: 'assignRoute'; shipId: ShipId; routeId: RouteId | null }
  /** Manual course: the ship leaves its route, docks at an island or anchors at a point. */
  | { type: 'moveShip'; shipId: ShipId; target: ShipTarget }
  /** Moves cargo between a ship and the storage of the island it lies at (docked or anchored near it). */
  | {
      type: 'transferCargo';
      shipId: ShipId;
      good: GoodId;
      amount: number;
      direction: 'load' | 'unload';
    }
  | { type: 'sellGoods'; islandId: IslandId; good: GoodId; amount: number }
  | { type: 'buyGoods'; islandId: IslandId; good: GoodId; amount: number }
  | { type: 'upgradePort'; islandId: IslandId }
  /** Adds STORAGE_UPGRADE_STEP units of capacity per good, up to STORAGE_MAX_CAPACITY. */
  | { type: 'upgradeStorage'; islandId: IslandId }
  /** Clears land on the island for one more build slot (bought slots are limited). */
  | { type: 'buyBuildSlot'; islandId: IslandId }
  | { type: 'repairShip'; shipId: ShipId }
  | { type: 'setAutoRepair'; shipId: ShipId; enabled: boolean }
  /** Armed security team on board (raid risk down, upkeep up). */
  | { type: 'setSecurityTeam'; shipId: ShipId; enabled: boolean }
  /** Player option: pirates on or off in this game. */
  | { type: 'setPirates'; enabled: boolean }
  /** Player option: switch a content feature on or off in this game. */
  | { type: 'setFeature'; feature: GameFeature; enabled: boolean }
  /** Speed of all ships in percent (one of SHIP_SPEED_PERCENT's values). */
  | { type: 'setShipSpeed'; percent: number }
  /** Puts a docked ship into the island's dry dock for a general overhaul. */
  | { type: 'overhaulShip'; shipId: ShipId }
  /** Hires a new captain for a docked ship (replaces the old one). */
  | { type: 'hireCaptain'; shipId: ShipId }
  /** Fits a refit at a shipyard; needs a free slot and, for some, a blueprint. */
  | { type: 'installRefit'; shipId: ShipId; refit: string }
  /** Takes a refit out again (no money back). */
  | { type: 'removeRefit'; shipId: ShipId; refit: string }
  /** Name is trimmed; 1–MAX_NAME_LENGTH characters, unique among ships. */
  | { type: 'renameShip'; shipId: ShipId; name: string }
  | { type: 'acceptContract'; contractId: ContractId }
  /** Delivers from the destination island's storage. */
  | { type: 'deliverContract'; contractId: ContractId }
  | { type: 'unlockIsland'; islandId: IslandId }
  /** Name is trimmed; 1–MAX_NAME_LENGTH characters, unique among islands. */
  | { type: 'renameIsland'; islandId: IslandId; name: string }
  /** minPrice in cents per unit; null removes the order. */
  | { type: 'setSellOrder'; islandId: IslandId; good: GoodId; minPrice: number | null }
  /** Moves the shipyard: new ships are launched at this (developed) island from now on. */
  | { type: 'setHomeIsland'; islandId: IslandId }
  /** Deadline option for delivery contracts; one of CONTRACT_DEADLINE_OPTIONS. */
  | { type: 'setContractDeadlines'; percent: number | null }
  /** After winning a campaign: keep playing without goals or time limit. */
  | { type: 'continueEndless' };

export type RejectionReason =
  | 'unknown_island'
  | 'unknown_building'
  | 'unknown_building_type'
  | 'unknown_ship'
  | 'unknown_ship_type'
  | 'unknown_route'
  | 'unknown_good'
  | 'not_traded_here'
  | 'invalid_amount'
  | 'insufficient_funds'
  | 'missing_materials'
  | 'rank_too_low'
  | 'limit_reached'
  | 'not_a_shipyard'
  | 'insufficient_goods'
  | 'insufficient_storage'
  | 'no_free_slot'
  | 'invalid_route'
  | 'max_level'
  | 'not_docked'
  | 'nothing_to_repair'
  | 'no_dry_dock'
  | 'in_dry_dock'
  | 'unknown_contract'
  | 'contract_not_offered'
  | 'contract_not_active'
  | 'island_locked'
  | 'already_unlocked'
  | 'no_deposit'
  | 'port_too_small'
  | 'needs_reefer'
  | 'bulk_only'
  | 'no_cargo'
  | 'game_over'
  | 'not_won'
  | 'invalid_name'
  | 'name_taken'
  | 'invalid_target'
  | 'storm'
  /** The port the ship lies at or heads for is frozen. */
  | 'frozen'
  /** The island still lies in the fog. */
  | 'undiscovered'
  /** Needs a blueprint the company does not have. */
  | 'no_blueprint'
  /** The content is switched off in this game. */
  | 'feature_off'
  | 'unknown_refit'
  | 'no_refit_slot'
  | 'already_fitted'
  | 'not_fitted'
  /** The ship lies disabled at sea and waits for help. */
  | 'disabled'
  | 'not_near_port';
