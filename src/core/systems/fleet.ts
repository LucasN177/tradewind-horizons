import { addMoney, emit, sortedKeys, type SimContext } from '../context.ts';
import type { ShipDef } from '../model/definitions.ts';
import type { IslandState, RouteStop, ShipState, StopAction } from '../model/state.ts';
import { TICKS_PER_DAY } from '../time.ts';
import { sellToMarket } from './market.ts';
import { cargoTotal, changeStock, freeStorage, stockOf } from './storage.ts';

/** A ship waiting for a full load leaves after this many ticks at the latest. */
export const MAX_WAIT_TICKS = TICKS_PER_DAY;

export function distanceBetween(a: IslandState, b: IslandState): number {
  const dx = a.position.x - b.position.x;
  const dy = a.position.y - b.position.y;
  // Math.sqrt is exactly specified by IEEE 754, so the result is identical on every device.
  return Math.sqrt(dx * dx + dy * dy);
}

export function travelTicks(a: IslandState, b: IslandState, ship: ShipDef): number {
  return Math.max(1, Math.ceil((distanceBetween(a, b) * TICKS_PER_DAY) / ship.speedPerDay));
}

function limit(amount: number | 'all', available: number): number {
  return amount === 'all' ? available : Math.min(amount, available);
}

function performAction(
  ctx: SimContext,
  ship: ShipState,
  shipDef: ShipDef,
  island: IslandState,
  action: StopAction,
): void {
  switch (action.type) {
    case 'unload': {
      const amount = limit(
        action.amount,
        Math.min(stockOf(ship.cargo, action.good), freeStorage(island, action.good)),
      );
      if (amount <= 0) return;
      changeStock(ship.cargo, action.good, -amount);
      changeStock(island.storage, action.good, amount);
      return;
    }
    case 'load': {
      const amount = limit(
        action.amount,
        Math.min(stockOf(island.storage, action.good), shipDef.capacity - cargoTotal(ship)),
      );
      if (amount <= 0) return;
      changeStock(island.storage, action.good, -amount);
      changeStock(ship.cargo, action.good, amount);
      return;
    }
    case 'sell': {
      const market = island.market[action.good];
      if (!market) return;
      const amount = limit(action.amount, stockOf(ship.cargo, action.good));
      if (amount <= 0) return;
      changeStock(ship.cargo, action.good, -amount);
      const revenue = sellToMarket(market, amount);
      addMoney(ctx.state, revenue);
      emit(ctx, { type: 'goodsSold', islandId: island.id, good: action.good, amount, revenue });
      return;
    }
  }
}

function depart(
  ctx: SimContext,
  ship: ShipState,
  shipDef: ShipDef,
  from: IslandState,
  to: IslandState,
): void {
  ship.location = {
    kind: 'sailing',
    fromIslandId: from.id,
    toIslandId: to.id,
    elapsedTicks: 0,
    totalTicks: travelTicks(from, to, shipDef),
  };
  emit(ctx, { type: 'shipDeparted', shipId: ship.id, fromIslandId: from.id, toIslandId: to.id });
}

function handleDocked(ctx: SimContext, ship: ShipState, shipDef: ShipDef, islandId: string): void {
  const { state } = ctx;
  if (ship.routeId === null) return;
  const route = state.routes[ship.routeId];
  if (!route || route.stops.length === 0) return;

  const here = state.islands[islandId];
  let stop: RouteStop | undefined = route.stops[ship.nextStopIndex % route.stops.length];
  if (!here || !stop) return;

  if (stop.islandId === islandId) {
    for (const action of stop.actions) performAction(ctx, ship, shipDef, here, action);
    const keepWaiting =
      stop.waitUntilFull === true &&
      cargoTotal(ship) < shipDef.capacity &&
      ship.waitedTicks < MAX_WAIT_TICKS;
    if (keepWaiting) {
      ship.waitedTicks += 1;
      return;
    }
    ship.waitedTicks = 0;
    ship.nextStopIndex = (ship.nextStopIndex + 1) % route.stops.length;
    stop = route.stops[ship.nextStopIndex];
    if (!stop) return;
  }

  const target = state.islands[stop.islandId];
  if (target && target.id !== here.id) depart(ctx, ship, shipDef, here, target);
}

export function runFleet(ctx: SimContext): void {
  const { state, defs } = ctx;
  for (const id of sortedKeys(state.ships)) {
    const ship = state.ships[id];
    if (!ship) continue;
    const shipDef = defs.ships[ship.type];
    if (!shipDef) throw new Error(`Ship ${id} has unknown type ${ship.type}`);

    const location = ship.location;
    if (location.kind === 'docked') {
      handleDocked(ctx, ship, shipDef, location.islandId);
      continue;
    }

    location.elapsedTicks += 1;
    if (location.elapsedTicks >= location.totalTicks) {
      ship.location = { kind: 'docked', islandId: location.toIslandId };
      emit(ctx, { type: 'shipArrived', shipId: ship.id, islandId: location.toIslandId });
    }
  }
}
