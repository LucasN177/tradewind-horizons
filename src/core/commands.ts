import { addMoney, emit, nextId, spendMoney, type SimContext } from './context.ts';
import type { Command, RejectionReason } from './model/commands.ts';
import type { BuildingTypeId } from './model/definitions.ts';
import type { BuildingId, GameState, IslandId, RouteStop } from './model/state.ts';
import { buyFromMarket, quoteBuy, sellToMarket } from './systems/market.ts';
import { changeStock, freeStorage, stockOf } from './systems/storage.ts';

type Result = RejectionReason | null;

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
): BuildingId {
  const id = nextId(state, 'building');
  state.buildings[id] = {
    id,
    type: buildingType,
    islandId,
    active: true,
    running: false,
    progress: 0,
    status: 'missing_input',
  };
  return id;
}

export function validateRouteStops(state: GameState, stops: readonly RouteStop[]): Result {
  if (stops.length < 2) return 'invalid_route';
  for (let i = 0; i < stops.length; i++) {
    const stop = stops[i];
    const following = stops[(i + 1) % stops.length];
    if (!stop || !following) return 'invalid_route';
    if (!state.islands[stop.islandId]) return 'unknown_island';
    if (stop.islandId === following.islandId) return 'invalid_route';
    for (const action of stop.actions) {
      if (action.amount !== 'all' && !isPositiveInt(action.amount)) return 'invalid_amount';
    }
  }
  return null;
}

function apply(ctx: SimContext, command: Command): Result {
  const { state, defs } = ctx;

  switch (command.type) {
    case 'buildBuilding': {
      const island = state.islands[command.islandId];
      if (!island) return 'unknown_island';
      const def = defs.buildings[command.buildingType];
      if (!def) return 'unknown_building_type';
      if (buildingsOnIsland(state, island.id) >= island.buildSlots) return 'no_free_slot';
      if (state.money < def.cost) return 'insufficient_funds';
      spendMoney(state, def.cost);
      const buildingId = placeBuilding(state, island.id, def.id);
      emit(ctx, { type: 'buildingBuilt', buildingId, buildingType: def.id, cost: def.cost });
      return null;
    }

    case 'setBuildingActive': {
      const building = state.buildings[command.buildingId];
      if (!building) return 'unknown_building';
      building.active = command.active;
      return null;
    }

    case 'buyShip': {
      if (!state.islands[command.islandId]) return 'unknown_island';
      const def = defs.ships[command.shipType];
      if (!def) return 'unknown_ship_type';
      if (state.money < def.cost) return 'insufficient_funds';
      spendMoney(state, def.cost);
      const shipId = nextId(state, 'ship');
      state.ships[shipId] = {
        id: shipId,
        type: def.id,
        name: command.name,
        location: { kind: 'docked', islandId: command.islandId },
        cargo: {},
        routeId: null,
        nextStopIndex: 0,
        waitedTicks: 0,
      };
      emit(ctx, { type: 'shipBought', shipId, cost: def.cost });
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
      if (command.routeId !== null && !state.routes[command.routeId]) return 'unknown_route';
      ship.routeId = command.routeId;
      ship.nextStopIndex = 0;
      ship.waitedTicks = 0;
      emit(ctx, { type: 'routeAssigned', shipId: ship.id, routeId: command.routeId });
      return null;
    }

    case 'sellGoods': {
      const island = state.islands[command.islandId];
      if (!island) return 'unknown_island';
      if (!isPositiveInt(command.amount)) return 'invalid_amount';
      const market = island.market[command.good];
      if (!market) return 'not_traded_here';
      if (stockOf(island.storage, command.good) < command.amount) return 'insufficient_goods';
      changeStock(island.storage, command.good, -command.amount);
      const revenue = sellToMarket(market, command.amount);
      addMoney(state, revenue);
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
      if (!isPositiveInt(command.amount)) return 'invalid_amount';
      const market = island.market[command.good];
      if (!market) return 'not_traded_here';
      if (market.stock < command.amount) return 'insufficient_goods';
      if (freeStorage(island, command.good) < command.amount) return 'insufficient_storage';
      const cost = quoteBuy(market, command.amount);
      if (state.money < cost) return 'insufficient_funds';
      buyFromMarket(market, command.amount);
      spendMoney(state, cost);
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
  }
}

/** Applies commands in order; invalid ones are skipped and reported as events. */
export function applyCommands(ctx: SimContext, commands: readonly Command[]): void {
  for (const command of commands) {
    const reason = apply(ctx, command);
    if (reason) emit(ctx, { type: 'commandRejected', command, reason });
  }
}
