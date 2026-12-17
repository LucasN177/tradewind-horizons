/** Public API of the headless simulation core. */
export type * from './model/definitions.ts';
export type * from './model/state.ts';
export type * from './model/commands.ts';
export type * from './model/events.ts';
export { SCHEMA_VERSION } from './model/state.ts';
export { advance, step, type StepResult } from './simulation.ts';
export { createNewGame } from './newGame.ts';
export {
  CLASSIC_WORLD_SETTINGS,
  DEFAULT_WORLD_SETTINGS,
  generateWorld,
  SHIP_SPEED_PERCENT,
  type ShipSpeed,
  mapScale,
  parseWorldSeed,
  type WorldOptionKey,
  type WorldSettings,
} from './worldGen.ts';
export { validateDefinitions, validateScenario } from './validation.ts';
export { buyPrice, sellPrice } from './systems/market.ts';
export {
  guardedAreas,
  PATROL_RADIUS,
  piratesActive,
  raidChancePermille,
  SECURITY_TEAM_RISK_PERCENT,
  SECURITY_TEAM_UPKEEP,
  zoneAt,
  zoneRadius,
} from './systems/pirates.ts';
export {
  currentSeason,
  DAYS_PER_SEASON,
  daysLeftInSeason,
  hasColdStore,
  seasonalPercent,
  seasonOfDay,
  SEASONS,
  seasonsActive,
  spoilageActive,
  spoilPercent,
} from './systems/seasons.ts';
export {
  hasIcebreaker,
  ICE_WARNING_DAYS,
  iceActive,
  icyIslands,
  isFrozen,
  isNorthern,
} from './systems/ice.ts';
export {
  CAPTAIN_HIRE_COST,
  CAPTAIN_LEVELS,
  CAPTAIN_WAGE_PER_LEVEL,
  captainLevel,
  captainsActive,
  captainWage,
  effectiveShipDef,
  experienceToNextLevel,
  refitSlots,
  refitsActive,
  SECOND_TRAIT_LEVEL,
  TRAIT_EFFECTS,
} from './systems/crew.ts';
export {
  activeHurricanes,
  fogBankAt,
  HAVARIE_CONDITION,
  havariesActive,
  hurricaneAt,
  hurricanesActive,
  isStormy,
  RESCUE_FEE,
  rescueHoursLeft,
  seaFogActive,
  seesThroughFog,
  slowedBy,
  weatherAt,
} from './systems/hazards.ts';
export {
  cellKey,
  EXPLORE_CELL,
  FIND_RADIUS,
  findsActive,
  fogActive,
  isDiscovered,
  salvageHoursLeft,
  SHIP_SIGHT,
  sightOf,
} from './systems/exploration.ts';
export {
  BLUEPRINT_CONTRACT_PERCENT,
  BLUEPRINT_CONTRACT_REPUTATION,
  blueprintIds,
  blueprintsActive,
  hasBlueprint,
  missingBlueprints,
  WRECK_BLUEPRINT_PERCENT,
} from './systems/blueprints.ts';
export {
  assistedPort,
  craneUnitsPerHour,
  distanceBetween,
  ferryTrip,
  hasStormHarbour,
  hasTug,
  travelTicks,
  travellers,
  TUG_HANDLING_PERCENT,
} from './systems/fleet.ts';
export { TICKS_PER_DAY, TICKS_PER_HOUR, dayOf } from './time.ts';
export {
  alongPath,
  COAST_LIMIT,
  courseProgress,
  CURRENT_STRENGTH,
  flowFactor,
  footprintRadius,
  seaCurrents,
  tradeWindsActive,
  windageOf,
  windDirection,
  type SeaCurrent,
  islandGrowth,
  MAX_ISLAND_GROWTH,
  seaPath,
  shipPath,
  CANAL_OFFSET,
  CANAL_SLOWDOWN,
  PILOTED_CANAL_SLOWDOWN,
  canalLine,
  canalPassages,
  canalsActive,
  canalSide,
  type CanalPassage,
} from './systems/seaPaths.ts';
export {
  canalToll,
  pilotsAt,
  PILOTED_DEMURRAGE_PERCENT,
  PILOTED_TOLL_PERCENT,
} from './systems/canals.ts';
export { MAX_WAIT_TICKS } from './systems/fleet.ts';
export {
  freeBuildSlots,
  shipCapacity,
  shipCargoTotal,
  shipNearbyIsland,
  shipPosition,
} from './queries.ts';
export { NEAR_PORT_DISTANCE, withinSea } from './systems/fleet.ts';
export type { SimOptions } from './context.ts';
export { FINANCE_HISTORY_DAYS, isIncomeCategory } from './context.ts';
export {
  breakdownChance,
  OVERHAUL_FRESH_TICKS,
  OVERHAUL_TICKS,
  OVERHAUL_WEAR_PERCENT,
  overhaulCost,
  repairCost,
  SHIPYARD_REPAIR_DISCOUNT_PERCENT,
  WIND_DELAY_PERCENT,
} from './systems/fleet.ts';
export { fuelUnitsFor } from './systems/fuel.ts';
export {
  availableBerths,
  berthedShips,
  isStrikeActive,
  portLevelDef,
  portQueue,
} from './systems/ports.ts';
export { FORECAST_PERIODS, WEATHER_PERIOD_TICKS } from './systems/weather.ts';
export {
  CONTRACT_DEADLINE_OPTIONS,
  contractDeadline,
  contractDuration,
  remaining as contractRemaining,
  MAX_OPEN_OFFERS,
} from './systems/contracts.ts';
export {
  BANKRUPTCY_DAYS,
  canCarry,
  cargoRefusal,
  goalProgress,
  isGoalReached,
  REPUTATION_PER_CONTRACT,
  REPUTATION_PER_FAILURE,
  REPUTATION_START,
  companyRank,
  hasRank,
  rankOf,
} from './systems/progress.ts';
export {
  applyIslandBonus,
  constructionCost,
  constructionDiscount,
  countOnIsland,
  DEMAND_BONUS_PER_LEVEL,
  HEADQUARTERS_REPUTATION_BONUS,
  buildSlotCost,
  LAND_SLOT_PRICES,
  landPurchaseActive,
  hasDryDock,
  hasHeadquarters,
  hasShipyard,
  islandBonus,
  PRICE_BONUS_PER_LEVEL,
  PROSPERITY_LEVELS,
  prosperityLevel,
  prosperityProgress,
  shipyardIslands,
} from './systems/islandLife.ts';
export {
  BUILDING_RESALE_PERCENT,
  buildingResaleValue,
  MAX_NAME_LENGTH,
  quoteMaterials,
  type MaterialsQuote,
  routeFitsShip,
  shipResaleValue,
  STORAGE_MAX_CAPACITY,
  STORAGE_UPGRADE_STEP,
  storageUpgradeCost,
} from './commands.ts';
