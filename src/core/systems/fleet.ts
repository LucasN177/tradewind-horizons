import { addMoney, emit, sortedKeys, spendMoney, type SimContext } from '../context.ts';
import type { ShipDef } from '../model/definitions.ts';
import type { IslandState, RouteStop, ShipState, StopAction } from '../model/state.ts';
import { nextInt } from '../rng.ts';
import { TICKS_PER_DAY } from '../time.ts';
import { activeContractsFor, deliverToContract } from './contracts.ts';
import { fuelUnitsFor } from './fuel.ts';
import { sellToMarket } from './market.ts';
import { canBerth, chargeDemurrage, handlingTicksFor, portLevelDef } from './ports.ts';
import { canCarry } from './progress.ts';
import { cargoTotal, changeStock, freeStorage, stockOf } from './storage.ts';

/** A ship waiting for a full load leaves after this many ticks at the latest. */
export const MAX_WAIT_TICKS = TICKS_PER_DAY;
/** Windy weather at either end of a leg makes it this much longer (percent). */
export const WIND_DELAY_PERCENT = 25;
/** Below this condition, breakdowns become possible; chance = threshold − condition (percent). */
export const BREAKDOWN_THRESHOLD = 50;

export function distanceBetween(a: IslandState, b: IslandState): number {
  const dx = a.position.x - b.position.x;
  const dy = a.position.y - b.position.y;
  // Math.sqrt is exactly specified by IEEE 754, so the result is identical on every device.
  return Math.sqrt(dx * dx + dy * dy);
}

/** Travel time in calm weather. */
export function travelTicks(a: IslandState, b: IslandState, ship: ShipDef): number {
  return Math.max(1, Math.ceil((distanceBetween(a, b) * TICKS_PER_DAY) / ship.speedPerDay));
}

export function breakdownChance(condition: number): number {
  return Math.max(0, BREAKDOWN_THRESHOLD - condition);
}

/** Cost in cents to bring the ship back to 100 % condition. */
export function repairCost(defs: SimContext['defs'], ship: ShipState): number {
  return (100 - ship.condition) * (defs.ships[ship.type]?.repairCostPerPoint ?? 0);
}

/** Repairs without checks; callers make sure the ship is docked and the money suffices. */
export function repairShip(ctx: SimContext, ship: ShipState, auto: boolean): void {
  const cost = repairCost(ctx.defs, ship);
  spendMoney(ctx.state, cost, 'repairs', ship.id);
  ship.condition = 100;
  emit(ctx, { type: 'shipRepaired', shipId: ship.id, cost, ...(auto ? { auto } : {}) });
}

/** Auto-repair: a docked ship is repaired before it handles cargo or leaves, if the money suffices. */
function autoRepair(ctx: SimContext, ship: ShipState): void {
  if (!ship.autoRepair || ship.condition >= 100) return;
  if (ctx.state.money < repairCost(ctx.defs, ship)) return;
  repairShip(ctx, ship, true);
}

function limit(amount: number | 'all', available: number): number {
  return amount === 'all' ? available : Math.min(amount, available);
}

/** Executes one stop action and returns how many units were moved. */
function performAction(
  ctx: SimContext,
  ship: ShipState,
  shipDef: ShipDef,
  island: IslandState,
  action: StopAction,
): number {
  switch (action.type) {
    case 'unload': {
      const amount = limit(
        action.amount,
        Math.min(stockOf(ship.cargo, action.good), freeStorage(island, action.good)),
      );
      if (amount <= 0) return 0;
      changeStock(ship.cargo, action.good, -amount);
      changeStock(island.storage, action.good, amount);
      return amount;
    }
    case 'load': {
      // Safety net: assignRoute already refuses such routes for ships without refrigeration.
      if (!canCarry(ctx.defs, ship.type, action.good)) return 0;
      const amount = limit(
        action.amount,
        Math.min(stockOf(island.storage, action.good), shipDef.capacity - cargoTotal(ship)),
      );
      if (amount <= 0) return 0;
      changeStock(island.storage, action.good, -amount);
      changeStock(ship.cargo, action.good, amount);
      return amount;
    }
    case 'sell': {
      const market = island.market[action.good];
      if (!market) return 0;
      const amount = limit(action.amount, stockOf(ship.cargo, action.good));
      if (amount <= 0) return 0;
      changeStock(ship.cargo, action.good, -amount);
      const revenue = sellToMarket(market, amount);
      addMoney(ctx.state, revenue, 'sales', ship.id);
      emit(ctx, { type: 'goodsSold', islandId: island.id, good: action.good, amount, revenue });
      return amount;
    }
    case 'deliver': {
      let available = limit(action.amount, stockOf(ship.cargo, action.good));
      let moved = 0;
      for (const contract of activeContractsFor(ctx, island.id, action.good)) {
        if (available <= 0) break;
        const taken = deliverToContract(ctx, contract, available);
        changeStock(ship.cargo, action.good, -taken);
        available -= taken;
        moved += taken;
      }
      return moved;
    }
  }
}

function performStop(
  ctx: SimContext,
  ship: ShipState,
  shipDef: ShipDef,
  island: IslandState,
  stop: RouteStop,
): number {
  let moved = 0;
  for (const action of stop.actions) moved += performAction(ctx, ship, shipDef, island, action);
  return moved;
}

function wantsToWait(ship: ShipState, shipDef: ShipDef, stop: RouteStop): boolean {
  return (
    stop.waitUntilFull === true &&
    cargoTotal(ship) < shipDef.capacity &&
    ship.waitedTicks < MAX_WAIT_TICKS
  );
}

function depart(
  ctx: SimContext,
  ship: ShipState,
  shipDef: ShipDef,
  from: IslandState,
  to: IslandState,
): void {
  const { state } = ctx;
  const windy = from.weather.current !== 'calm' || to.weather.current !== 'calm';
  let ticks = travelTicks(from, to, shipDef);
  if (windy) ticks = Math.ceil((ticks * (100 + WIND_DELAY_PERCENT)) / 100);

  const [roll, next] = nextInt(state.rng, 0, 99);
  state.rng = next;
  const brokeDown = !ctx.options.safeMode && roll < breakdownChance(ship.condition);
  if (brokeDown) ticks *= 2;

  const fuelCost = fuelUnitsFor(shipDef, ticks) * state.world.fuelPrice;
  if (fuelCost > 0) spendMoney(state, fuelCost, 'fuel', ship.id);
  if (shipDef.wearPerDay > 0) {
    const wear = Math.ceil((shipDef.wearPerDay * ticks) / TICKS_PER_DAY);
    ship.condition = Math.max(0, ship.condition - wear);
  }

  ship.port = { status: 'idle', since: state.tick, handlingTicks: 0 };
  ship.location = {
    kind: 'sailing',
    fromIslandId: from.id,
    toIslandId: to.id,
    elapsedTicks: 0,
    totalTicks: ticks,
  };
  emit(ctx, {
    type: 'shipDeparted',
    shipId: ship.id,
    fromIslandId: from.id,
    toIslandId: to.id,
    fuelCost,
    windy,
  });
  if (brokeDown) emit(ctx, { type: 'shipBrokeDown', shipId: ship.id });
}

/** Leaves for the target unless a storm holds the ship in port. */
function tryDepart(
  ctx: SimContext,
  ship: ShipState,
  shipDef: ShipDef,
  here: IslandState,
  targetId: string,
): void {
  const target = ctx.state.islands[targetId];
  if (!target || target.id === here.id) return;
  if (here.weather.current === 'storm') {
    if (ship.port.status !== 'stormbound') {
      ship.port = { status: 'stormbound', since: ctx.state.tick, handlingTicks: 0 };
      emit(ctx, { type: 'shipStormbound', shipId: ship.id, islandId: here.id });
    }
    return;
  }
  depart(ctx, ship, shipDef, here, target);
}

function handleDocked(ctx: SimContext, ship: ShipState, shipDef: ShipDef, here: IslandState): void {
  const { state } = ctx;
  const route = ship.routeId === null ? undefined : state.routes[ship.routeId];
  if (!route || route.stops.length === 0) {
    ship.port = { status: 'idle', since: state.tick, handlingTicks: 0 };
    return;
  }
  const stop = route.stops[ship.nextStopIndex % route.stops.length];
  if (!stop) return;

  if (stop.islandId !== here.id) {
    tryDepart(ctx, ship, shipDef, here, stop.islandId);
    return;
  }

  const port = portLevelDef(ctx.defs, here);
  if (ship.port.status === 'idle' || ship.port.status === 'stormbound') {
    ship.port = { status: 'queued', since: state.tick, handlingTicks: 0 };
  }

  if (ship.port.status === 'queued') {
    if (!canBerth(ctx, ship, here)) return;
    chargeDemurrage(ctx, ship, here);
    ship.waitedTicks = 0;
    const moved = performStop(ctx, ship, shipDef, here, stop);
    ship.port = {
      status: 'berthed',
      since: state.tick,
      handlingTicks:
        port.baseHandlingTicks + handlingTicksFor(port, moved, shipDef.ownGearUnitsPerHour ?? 0),
    };
  } else if (ship.port.handlingTicks > 0) {
    ship.port.handlingTicks -= 1;
  } else if (wantsToWait(ship, shipDef, stop)) {
    const moved = performStop(ctx, ship, shipDef, here, stop);
    ship.port.handlingTicks += handlingTicksFor(port, moved, shipDef.ownGearUnitsPerHour ?? 0);
    ship.waitedTicks += 1;
    return;
  }

  if (ship.port.handlingTicks > 0 || wantsToWait(ship, shipDef, stop)) return;

  // Done here: free the berth and head for the next stop.
  ship.waitedTicks = 0;
  ship.port = { status: 'idle', since: state.tick, handlingTicks: 0 };
  ship.nextStopIndex = (ship.nextStopIndex + 1) % route.stops.length;
  const nextStop = route.stops[ship.nextStopIndex];
  if (nextStop) tryDepart(ctx, ship, shipDef, here, nextStop.islandId);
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
      const here = state.islands[location.islandId];
      if (!here) continue;
      autoRepair(ctx, ship);
      handleDocked(ctx, ship, shipDef, here);
      continue;
    }

    location.elapsedTicks += 1;
    if (location.elapsedTicks >= location.totalTicks) {
      ship.location = { kind: 'docked', islandId: location.toIslandId };
      ship.port = { status: 'idle', since: state.tick, handlingTicks: 0 };
      emit(ctx, { type: 'shipArrived', shipId: ship.id, islandId: location.toIslandId });
    }
  }
}
