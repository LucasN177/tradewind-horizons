import { syncWaterways } from './systems/canals.ts';
import { canalsActive } from './systems/seaPaths.ts';
import { buildSlotCost, landPurchaseActive } from './systems/islandLife.ts';
import { hasDryDock } from './systems/islandLife.ts';
import { OVERHAUL_TICKS, overhaulCost } from './systems/fleet.ts';
import { SHIP_SPEED_PERCENT } from './worldGen.ts';
import { isStormy } from './systems/hazards.ts';
import { hasBlueprint } from './systems/blueprints.ts';
import {
  CAPTAIN_HIRE_COST,
  captainsActive,
  effectiveShipDef,
  newCaptain,
  refitSlots,
  refitsActive,
} from './systems/crew.ts';
import { isDiscovered } from './systems/exploration.ts';
import { iceBlocking } from './systems/ice.ts';
import {
  addMoney,
  emit,
  nextId,
  removeKey,
  sortedKeys,
  spendMoney,
  type SimContext,
} from './context.ts';
import { CONTRACT_DEADLINE_OPTIONS, deliverToContract, remaining } from './systems/contracts.ts';
import type { Command, RejectionReason } from './model/commands.ts';
import type { BuildingTypeId, GoodAmount } from './model/definitions.ts';
import type { BuildingId, GameState, IslandId, IslandState, RouteStop } from './model/state.ts';
import { buyFromMarket, quoteBuy, sellToMarket } from './systems/market.ts';
import {
  hasStormHarbour,
  nearbyIsland,
  repairCost,
  repairShip,
  setCourse,
  withinSea,
} from './systems/fleet.ts';
import {
  affectsMarket,
  applyIslandBonus,
  constructionCost,
  countOnIsland,
  shipyardIslands,
} from './systems/islandLife.ts';
import { cargoRefusal, hasRank } from './systems/progress.ts';
import { cargoTotal, changeStock, freeStorage, stockOf } from './systems/storage.ts';

type Result = RejectionReason | null;

export interface MaterialsQuote {
  /** Units still missing from the island's storage. */
  readonly missing: readonly GoodAmount[];
  /** buyGoods commands that fill the gap at the island's market; null if the market can't. */
  readonly purchase: readonly Command[] | null;
  /** Price of those purchases in cents (0 when nothing is missing). */
  readonly purchaseCost: number;
}

/** What an island still lacks of some building materials, and whether its market can supply it. */
export function quoteMaterials(
  island: Readonly<IslandState>,
  materials: readonly GoodAmount[] = [],
): MaterialsQuote {
  const missing: GoodAmount[] = [];
  for (const m of materials) {
    const have = stockOf(island.storage, m.good);
    if (have < m.amount) missing.push({ good: m.good, amount: m.amount - have });
  }
  let purchaseCost = 0;
  const purchase: Command[] = [];
  for (const m of missing) {
    const market = island.market[m.good];
    if (!market || market.stock < m.amount || freeStorage(island as IslandState, m.good) < m.amount)
      return { missing, purchase: null, purchaseCost: 0 };
    purchaseCost += quoteBuy(market, m.amount);
    purchase.push({ type: 'buyGoods', islandId: island.id, good: m.good, amount: m.amount });
  }
  return { missing, purchase, purchaseCost };
}

function hasMaterials(island: IslandState, materials: readonly GoodAmount[] = []): boolean {
  return materials.every((m) => stockOf(island.storage, m.good) >= m.amount);
}

function consumeMaterials(island: IslandState, materials: readonly GoodAmount[] = []): void {
  for (const m of materials) changeStock(island.storage, m.good, -m.amount);
}

export const MAX_NAME_LENGTH = 24;

/** Share of the price paid back when selling a building. */
export const BUILDING_RESALE_PERCENT = 40;

/** A used ship fetches half its price, less for a worn one (20 % of the price at condition 0). */
export function shipResaleValue(cost: number, condition: number): number {
  const share = 0.2 + 0.3 * (Math.max(0, Math.min(100, condition)) / 100);
  return Math.round(cost * share);
}

/** Units of capacity per good that one storage upgrade adds. */
export const STORAGE_UPGRADE_STEP = 100;
export const STORAGE_MAX_CAPACITY = 1000;

/**
 * Price of the next storage upgrade in cents: 25 € per unit of capacity the island already has,
 * so each extension costs more. null when the store is at its maximum.
 */
export function storageUpgradeCost(capacity: number): number | null {
  if (capacity >= STORAGE_MAX_CAPACITY) return null;
  return Math.max(2000_00, capacity * 25_00);
}

export function buildingResaleValue(cost: number): number {
  return Math.round((cost * BUILDING_RESALE_PERCENT) / 100);
}

/** Trims and collapses whitespace; null if the name is empty or too long. */
function cleanName(raw: string): string | null {
  const name = raw.trim().replace(/\s+/g, ' ');
  return name.length === 0 || name.length > MAX_NAME_LENGTH ? null : name;
}

function nameTaken(
  others: readonly { id: string; name: string }[],
  id: string,
  name: string,
): boolean {
  const lower = name.toLocaleLowerCase('de');
  return others.some((o) => o.id !== id && o.name.toLocaleLowerCase('de') === lower);
}

function isPositiveInt(value: number): boolean {
  return Number.isInteger(value) && value > 0;
}

export function buildingsOnIsland(state: GameState, islandId: IslandId): number {
  let count = 0;
  for (const building of Object.values(state.buildings)) {
    if (building.islandId === islandId) count += 1;
  }
  return count;
}

/** Places a building without charging for it (also used for scenario setup). */
export function placeBuilding(
  state: GameState,
  islandId: IslandId,
  buildingType: BuildingTypeId,
  /** Buildings without inputs (farms, mines) start out as producing. */
  needsInputs = true,
): BuildingId {
  const id = nextId(state, 'building');
  state.buildings[id] = {
    id,
    type: buildingType,
    islandId,
    active: true,
    running: false,
    progress: 0,
    status: needsInputs ? 'missing_input' : 'producing',
  };
  return id;
}

export function validateRouteStops(state: GameState, stops: readonly RouteStop[]): Result {
  if (stops.length < 2) return 'invalid_route';
  for (let i = 0; i < stops.length; i++) {
    const stop = stops[i];
    const following = stops[(i + 1) % stops.length];
    if (!stop || !following) return 'invalid_route';
    const island = state.islands[stop.islandId];
    if (!island) return 'unknown_island';
    if (!island.unlocked) return 'island_locked';
    if (stop.islandId === following.islandId) return 'invalid_route';
    for (const action of stop.actions) {
      if (action.amount !== 'all' && !isPositiveInt(action.amount)) return 'invalid_amount';
    }
  }
  return null;
}

/** Whether a ship type may serve a route (port size and refrigeration). */
export function routeFitsShip(
  ctx: Pick<SimContext, 'state' | 'defs'>,
  shipType: string,
  stops: readonly RouteStop[],
): Result {
  const def = ctx.defs.ships[shipType];
  if (!def) return 'unknown_ship_type';
  for (const stop of stops) {
    const island = ctx.state.islands[stop.islandId];
    if (!island) return 'unknown_island';
    if (island.portLevel < (def.requiresPortLevel ?? 0)) return 'port_too_small';
    for (const action of stop.actions) {
      if (action.type !== 'load') continue;
      const refusal = cargoRefusal(ctx.state, ctx.defs, shipType, action.good);
      if (refusal) return refusal;
    }
  }
  return null;
}

function apply(ctx: SimContext, command: Command): Result {
  const { state, defs } = ctx;
  // Renaming is allowed after the game ended too: it changes nothing in the simulation.
  if (
    state.progress.status !== 'running' &&
    command.type !== 'continueEndless' &&
    command.type !== 'renameIsland' &&
    command.type !== 'renameShip' &&
    command.type !== 'setAutoRepair'
  )
    return 'game_over';

  switch (command.type) {
    case 'buildBuilding': {
      const island = state.islands[command.islandId];
      if (!island) return 'unknown_island';
      if (!island.unlocked) return 'island_locked';
      const def = defs.buildings[command.buildingType];
      if (!def) return 'unknown_building_type';
      if (def.requiresDeposit && !island.deposits.includes(def.id)) return 'no_deposit';
      if (!hasRank(state, defs, def.requiresRank)) return 'rank_too_low';
      if (!hasBlueprint(state, defs, def.id)) return 'no_blueprint';
      if ((def.canal || def.pilotStation) && !canalsActive(state)) return 'feature_off';
      if (
        def.maxPerIsland !== undefined &&
        countOnIsland(state, island.id, def.id) >= def.maxPerIsland
      )
        return 'limit_reached';
      if (buildingsOnIsland(state, island.id) >= island.buildSlots) return 'no_free_slot';
      const cost = constructionCost(state, defs, def.cost);
      if (state.money < cost) return 'insufficient_funds';
      if (!hasMaterials(island, def.materials)) return 'missing_materials';
      spendMoney(state, cost, 'investments');
      consumeMaterials(island, def.materials);
      const buildingId = placeBuilding(state, island.id, def.id, def.inputs.length > 0);
      if (affectsMarket(def)) applyIslandBonus(state, defs, island);
      syncWaterways(state, defs, island.id);
      emit(ctx, { type: 'buildingBuilt', buildingId, buildingType: def.id, cost });
      return null;
    }

    case 'setBuildingActive': {
      const building = state.buildings[command.buildingId];
      if (!building) return 'unknown_building';
      building.active = command.active;
      return null;
    }

    case 'buyShip': {
      const islandId = command.islandId ?? state.world.homeIslandId;
      const island = state.islands[islandId];
      if (!island) return 'unknown_island';
      if (!shipyardIslands(state, defs).includes(islandId)) return 'not_a_shipyard';
      const def = defs.ships[command.shipType];
      if (!def) return 'unknown_ship_type';
      if (!hasRank(state, defs, def.requiresRank)) return 'rank_too_low';
      if (!hasBlueprint(state, defs, def.id)) return 'no_blueprint';
      if (island.portLevel < (def.requiresPortLevel ?? 0)) return 'port_too_small';
      if (state.money < def.cost) return 'insufficient_funds';
      if (!hasMaterials(island, def.materials)) return 'missing_materials';
      spendMoney(state, def.cost, 'investments');
      consumeMaterials(island, def.materials);
      const shipId = nextId(state, 'ship');
      state.ships[shipId] = {
        id: shipId,
        type: def.id,
        name: command.name,
        location: { kind: 'docked', islandId: island.id },
        cargo: {},
        routeId: null,
        nextStopIndex: 0,
        waitedTicks: 0,
        condition: 100,
        autoRepair: false,
        port: { status: 'idle', since: state.tick, handlingTicks: 0 },
      };
      emit(ctx, { type: 'shipBought', shipId, cost: def.cost });
      return null;
    }

    case 'sellShip': {
      const ship = state.ships[command.shipId];
      if (!ship) return 'unknown_ship';
      if (ship.location.kind !== 'docked') return 'not_docked';
      const def = defs.ships[ship.type];
      if (!def) return 'unknown_ship_type';
      const island = state.islands[ship.location.islandId];
      let lostCargo = 0;
      for (const good of sortedKeys(ship.cargo)) {
        const amount = ship.cargo[good] ?? 0;
        const kept = island?.unlocked ? Math.min(amount, freeStorage(island, good)) : 0;
        if (island && kept > 0) changeStock(island.storage, good, kept);
        lostCargo += amount - kept;
      }
      const price = shipResaleValue(def.cost, ship.condition);
      addMoney(state, price, 'assetSales');
      removeKey(state.ships, ship.id);
      removeKey(state.finances.ships, ship.id);
      emit(ctx, { type: 'shipSold', shipId: ship.id, name: ship.name, price, lostCargo });
      return null;
    }

    case 'sellBuilding': {
      const building = state.buildings[command.buildingId];
      if (!building) return 'unknown_building';
      const def = defs.buildings[building.type];
      if (!def) return 'unknown_building_type';
      const price = buildingResaleValue(def.cost);
      addMoney(state, price, 'assetSales');
      removeKey(state.buildings, building.id);
      const soldFrom = state.islands[building.islandId];
      if (soldFrom && affectsMarket(def)) applyIslandBonus(state, defs, soldFrom);
      syncWaterways(state, defs, building.islandId);
      emit(ctx, {
        type: 'buildingSold',
        buildingId: building.id,
        buildingType: building.type,
        islandId: building.islandId,
        price,
      });
      return null;
    }

    case 'deleteRoute': {
      const route = state.routes[command.routeId];
      if (!route) return 'unknown_route';
      let ships = 0;
      for (const id of sortedKeys(state.ships)) {
        const ship = state.ships[id];
        if (ship?.routeId !== route.id) continue;
        ships += 1;
        ship.routeId = null;
        ship.nextStopIndex = 0;
        ship.waitedTicks = 0;
        if (ship.port.status !== 'idle')
          ship.port = { status: 'idle', since: state.tick, handlingTicks: 0 };
      }
      removeKey(state.routes, route.id);
      removeKey(state.finances.routes, route.id);
      emit(ctx, { type: 'routeDeleted', routeId: route.id, name: route.name, ships });
      return null;
    }

    case 'createRoute': {
      const invalid = validateRouteStops(state, command.stops);
      if (invalid) return invalid;
      for (const stop of command.stops) {
        for (const action of stop.actions) if (!defs.goods[action.good]) return 'unknown_good';
      }
      const routeId = nextId(state, 'route');
      state.routes[routeId] = {
        id: routeId,
        name: command.name,
        stops: structuredClone(command.stops),
      };
      emit(ctx, { type: 'routeCreated', routeId });
      return null;
    }

    case 'assignRoute': {
      const ship = state.ships[command.shipId];
      if (!ship) return 'unknown_ship';
      if (command.routeId !== null) {
        const route = state.routes[command.routeId];
        if (!route) return 'unknown_route';
        const unfit = routeFitsShip(ctx, ship.type, route.stops);
        if (unfit) return unfit;
      }
      ship.routeId = command.routeId;
      if (ship.port.status !== 'idle') {
        ship.port = { status: 'idle', since: state.tick, handlingTicks: 0 };
      }
      ship.nextStopIndex = 0;
      ship.waitedTicks = 0;
      emit(ctx, { type: 'routeAssigned', shipId: ship.id, routeId: command.routeId });
      return null;
    }

    case 'moveShip': {
      const ship = state.ships[command.shipId];
      if (!ship) return 'unknown_ship';
      if (!defs.ships[ship.type]) return 'unknown_ship_type';
      if (ship.disabledSinceTick !== undefined) return 'disabled';
      if (ship.overhaulUntilTick !== undefined) return 'in_dry_dock';
      const def = effectiveShipDef(state, defs, ship);
      const target = command.target;
      if (target.kind === 'island') {
        const island = state.islands[target.islandId];
        if (!island) return 'unknown_island';
        if (!island.unlocked) return 'island_locked';
        if (ship.location.kind === 'docked' && ship.location.islandId === island.id)
          return 'invalid_target';
      } else if (!withinSea(state, target.position)) {
        return 'invalid_target';
      }
      const here = ship.location.kind === 'docked' ? state.islands[ship.location.islandId] : null;
      if (
        here &&
        isStormy(state, here) &&
        !def.stormproof &&
        !hasStormHarbour(state, defs, here.id)
      )
        return 'storm';
      const destination = target.kind === 'island' ? state.islands[target.islandId] : null;
      if (iceBlocking(state, defs, def, here ?? null, destination ?? null)) return 'frozen';
      setCourse(ctx, ship, def, target);
      return null;
    }

    case 'transferCargo': {
      const ship = state.ships[command.shipId];
      if (!ship) return 'unknown_ship';
      const def = defs.ships[ship.type];
      if (!def) return 'unknown_ship_type';
      if (!defs.goods[command.good]) return 'unknown_good';
      if (!isPositiveInt(command.amount)) return 'invalid_amount';
      const island = nearbyIsland(state, ship);
      if (!island) return ship.location.kind === 'anchored' ? 'not_near_port' : 'not_docked';
      if (!island.unlocked) return 'island_locked';
      const good = command.good;
      let amount: number;
      if (command.direction === 'load') {
        const refusal = cargoRefusal(state, defs, ship.type, good);
        if (refusal) return refusal;
        const available = stockOf(island.storage, good);
        if (available <= 0) return 'insufficient_goods';
        const space = def.capacity - cargoTotal(ship);
        if (space <= 0) return 'insufficient_storage';
        amount = Math.min(command.amount, available, space);
        changeStock(island.storage, good, -amount);
        changeStock(ship.cargo, good, amount);
      } else {
        const aboard = stockOf(ship.cargo, good);
        if (aboard <= 0) return 'insufficient_goods';
        const space = freeStorage(island, good);
        if (space <= 0) return 'insufficient_storage';
        amount = Math.min(command.amount, aboard, space);
        changeStock(ship.cargo, good, -amount);
        changeStock(island.storage, good, amount);
      }
      emit(ctx, {
        type: 'cargoTransferred',
        shipId: ship.id,
        islandId: island.id,
        good,
        amount,
        direction: command.direction,
      });
      return null;
    }

    case 'sellGoods': {
      const island = state.islands[command.islandId];
      if (!island) return 'unknown_island';
      if (!island.unlocked) return 'island_locked';
      if (!isPositiveInt(command.amount)) return 'invalid_amount';
      const market = island.market[command.good];
      if (!market) return 'not_traded_here';
      if (stockOf(island.storage, command.good) < command.amount) return 'insufficient_goods';
      changeStock(island.storage, command.good, -command.amount);
      const revenue = sellToMarket(market, command.amount);
      addMoney(state, revenue, 'sales');
      emit(ctx, {
        type: 'goodsSold',
        islandId: island.id,
        good: command.good,
        amount: command.amount,
        revenue,
      });
      return null;
    }

    case 'buyGoods': {
      const island = state.islands[command.islandId];
      if (!island) return 'unknown_island';
      if (!island.unlocked) return 'island_locked';
      if (!isPositiveInt(command.amount)) return 'invalid_amount';
      const market = island.market[command.good];
      if (!market) return 'not_traded_here';
      if (market.stock < command.amount) return 'insufficient_goods';
      if (freeStorage(island, command.good) < command.amount) return 'insufficient_storage';
      const cost = quoteBuy(market, command.amount);
      if (state.money < cost) return 'insufficient_funds';
      buyFromMarket(market, command.amount);
      spendMoney(state, cost, 'purchases');
      changeStock(island.storage, command.good, command.amount);
      emit(ctx, {
        type: 'goodsBought',
        islandId: island.id,
        good: command.good,
        amount: command.amount,
        cost,
      });
      return null;
    }

    case 'upgradePort': {
      const island = state.islands[command.islandId];
      if (!island) return 'unknown_island';
      if (!island.unlocked) return 'island_locked';
      const level = island.portLevel + 1;
      const def = defs.ports[level];
      if (!def) return 'max_level';
      if (!hasRank(state, defs, def.requiresRank)) return 'rank_too_low';
      const cost = constructionCost(state, defs, def.upgradeCost);
      if (state.money < cost) return 'insufficient_funds';
      if (!hasMaterials(island, def.upgradeMaterials)) return 'missing_materials';
      spendMoney(state, cost, 'investments');
      consumeMaterials(island, def.upgradeMaterials);
      island.portLevel = level;
      emit(ctx, { type: 'portUpgraded', islandId: island.id, level, cost });
      return null;
    }

    case 'upgradeStorage': {
      const island = state.islands[command.islandId];
      if (!island) return 'unknown_island';
      if (!island.unlocked) return 'island_locked';
      const cost = storageUpgradeCost(island.storageCapacity);
      if (cost === null) return 'max_level';
      if (state.money < cost) return 'insufficient_funds';
      spendMoney(state, cost, 'investments');
      island.storageCapacity = Math.min(
        STORAGE_MAX_CAPACITY,
        island.storageCapacity + STORAGE_UPGRADE_STEP,
      );
      emit(ctx, {
        type: 'storageUpgraded',
        islandId: island.id,
        capacity: island.storageCapacity,
        cost,
      });
      return null;
    }

    case 'buyBuildSlot': {
      const island = state.islands[command.islandId];
      if (!island) return 'unknown_island';
      if (!island.unlocked) return 'island_locked';
      if (!landPurchaseActive(state)) return 'feature_off';
      const cost = buildSlotCost(state, island);
      if (cost === null) return 'max_level';
      if (state.money < cost) return 'insufficient_funds';
      spendMoney(state, cost, 'investments');
      island.boughtSlots = (island.boughtSlots ?? 0) + 1;
      island.buildSlots += 1;
      emit(ctx, { type: 'buildSlotBought', islandId: island.id, slots: island.buildSlots, cost });
      return null;
    }

    case 'overhaulShip': {
      const ship = state.ships[command.shipId];
      if (!ship) return 'unknown_ship';
      if (ship.location.kind !== 'docked') return 'not_docked';
      if (ship.overhaulUntilTick !== undefined) return 'in_dry_dock';
      const islandId = ship.location.islandId;
      if (!hasDryDock(state, defs, islandId)) return 'no_dry_dock';
      const cost = overhaulCost(defs, ship);
      if (state.money < cost) return 'insufficient_funds';
      spendMoney(state, cost, 'overhaul', ship.id);
      ship.overhaulUntilTick = state.tick + OVERHAUL_TICKS;
      ship.waitedTicks = 0;
      emit(ctx, { type: 'overhaulStarted', shipId: ship.id, islandId, cost });
      return null;
    }

    case 'repairShip': {
      const ship = state.ships[command.shipId];
      if (!ship) return 'unknown_ship';
      if (ship.location.kind !== 'docked') return 'not_docked';
      if (ship.condition >= 100) return 'nothing_to_repair';
      if (ship.overhaulUntilTick !== undefined) return 'in_dry_dock';
      if (state.money < repairCost(state, defs, ship)) return 'insufficient_funds';
      repairShip(ctx, ship, false);
      return null;
    }

    case 'setSecurityTeam': {
      const ship = state.ships[command.shipId];
      if (!ship) return 'unknown_ship';
      ship.securityTeam = command.enabled;
      return null;
    }

    case 'setPirates': {
      state.world.pirates = command.enabled;
      return null;
    }

    case 'hireCaptain': {
      const ship = state.ships[command.shipId];
      if (!ship) return 'unknown_ship';
      if (!captainsActive(state)) return 'feature_off';
      if (ship.location.kind !== 'docked') return 'not_docked';
      if (state.money < CAPTAIN_HIRE_COST) return 'insufficient_funds';
      spendMoney(state, CAPTAIN_HIRE_COST, 'crew', ship.id);
      ship.captain = newCaptain(state);
      emit(ctx, {
        type: 'captainHired',
        shipId: ship.id,
        name: ship.captain.name,
        cost: CAPTAIN_HIRE_COST,
      });
      return null;
    }

    case 'installRefit': {
      const ship = state.ships[command.shipId];
      if (!ship) return 'unknown_ship';
      const def = defs.ships[ship.type];
      if (!def) return 'unknown_ship_type';
      if (!refitsActive(state)) return 'feature_off';
      const refit = defs.refits?.[command.refit];
      if (!refit) return 'unknown_refit';
      if (!hasBlueprint(state, defs, refit.id)) return 'no_blueprint';
      const fitted = ship.refits ?? [];
      if (fitted.includes(refit.id)) return 'already_fitted';
      if (fitted.length >= refitSlots(def)) return 'no_refit_slot';
      if (ship.location.kind !== 'docked') return 'not_docked';
      if (!shipyardIslands(state, defs).includes(ship.location.islandId)) return 'not_a_shipyard';
      if (state.money < refit.cost) return 'insufficient_funds';
      spendMoney(state, refit.cost, 'refits', ship.id);
      ship.refits = [...fitted, refit.id];
      emit(ctx, { type: 'refitInstalled', shipId: ship.id, refit: refit.id, cost: refit.cost });
      return null;
    }

    case 'removeRefit': {
      const ship = state.ships[command.shipId];
      if (!ship) return 'unknown_ship';
      if (!(ship.refits ?? []).includes(command.refit)) return 'not_fitted';
      ship.refits = (ship.refits ?? []).filter((r) => r !== command.refit);
      return null;
    }

    case 'setShipSpeed': {
      if (!Object.values(SHIP_SPEED_PERCENT).includes(command.percent)) return 'invalid_amount';
      state.world.shipSpeed = command.percent;
      return null;
    }

    case 'setFeature': {
      state.world[command.feature] = command.enabled;
      return null;
    }

    case 'setAutoRepair': {
      const ship = state.ships[command.shipId];
      if (!ship) return 'unknown_ship';
      ship.autoRepair = command.enabled;
      return null;
    }

    case 'renameShip': {
      const ship = state.ships[command.shipId];
      if (!ship) return 'unknown_ship';
      const name = cleanName(command.name);
      if (!name) return 'invalid_name';
      if (nameTaken(Object.values(state.ships), ship.id, name)) return 'name_taken';
      ship.name = name;
      return null;
    }

    case 'acceptContract': {
      const contract = state.contracts[command.contractId];
      if (!contract) return 'unknown_contract';
      if (contract.status !== 'offered') return 'contract_not_offered';
      contract.status = 'active';
      contract.deadlineTick = state.tick + contract.durationTicks;
      emit(ctx, { type: 'contractAccepted', contractId: contract.id });
      return null;
    }

    case 'deliverContract': {
      const contract = state.contracts[command.contractId];
      if (!contract) return 'unknown_contract';
      if (contract.status !== 'active') return 'contract_not_active';
      const island = state.islands[contract.islandId];
      if (!island) return 'unknown_island';
      const amount = Math.min(stockOf(island.storage, contract.good), remaining(contract));
      if (amount <= 0) return 'insufficient_goods';
      changeStock(island.storage, contract.good, -amount);
      deliverToContract(ctx, contract, amount);
      return null;
    }

    case 'unlockIsland': {
      const island = state.islands[command.islandId];
      if (!island) return 'unknown_island';
      if (island.unlocked) return 'already_unlocked';
      if (!isDiscovered(state, island)) return 'undiscovered';
      if (state.money < island.unlockCost) return 'insufficient_funds';
      spendMoney(state, island.unlockCost, 'investments');
      island.unlocked = true;
      emit(ctx, { type: 'islandUnlocked', islandId: island.id, cost: island.unlockCost });
      return null;
    }

    case 'renameIsland': {
      const island = state.islands[command.islandId];
      if (!island) return 'unknown_island';
      const name = cleanName(command.name);
      if (!name) return 'invalid_name';
      if (nameTaken(Object.values(state.islands), island.id, name)) return 'name_taken';
      island.name = name;
      return null;
    }

    case 'setSellOrder': {
      const island = state.islands[command.islandId];
      if (!island) return 'unknown_island';
      if (!island.unlocked) return 'island_locked';
      if (!island.market[command.good]) return 'not_traded_here';
      if (command.minPrice === null) {
        removeKey(island.sellOrders, command.good);
        return null;
      }
      if (!isPositiveInt(command.minPrice)) return 'invalid_amount';
      island.sellOrders[command.good] = command.minPrice;
      return null;
    }

    case 'setHomeIsland': {
      const island = state.islands[command.islandId];
      if (!island) return 'unknown_island';
      if (!island.unlocked) return 'island_locked';
      if (state.world.homeIslandId === island.id) return null;
      state.world.homeIslandId = island.id;
      emit(ctx, { type: 'homeIslandChanged', islandId: island.id });
      return null;
    }

    case 'setContractDeadlines': {
      if (!CONTRACT_DEADLINE_OPTIONS.includes(command.percent)) return 'invalid_amount';
      state.world.contractDeadlinePercent = command.percent;
      return null;
    }

    case 'continueEndless': {
      const progress = state.progress;
      if (progress.status !== 'won') return 'not_won';
      progress.mode = 'endless';
      progress.status = 'running';
      progress.timeLimitTick = null;
      emit(ctx, { type: 'continuedEndless' });
      return null;
    }
  }
}

/** Applies commands in order; invalid ones are skipped and reported as events. */
export function applyCommands(ctx: SimContext, commands: readonly Command[]): void {
  for (const command of commands) {
    const reason = apply(ctx, command);
    if (reason) emit(ctx, { type: 'commandRejected', command, reason });
  }
}
