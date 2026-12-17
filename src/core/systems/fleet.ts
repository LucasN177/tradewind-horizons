import { hasShipyard } from './islandLife.ts';
import { isStormy, slowedBy } from './hazards.ts';
import { effectiveShipDef, gainExperience } from './crew.ts';
import { addMoney, emit, sortedKeys, spendMoney, type SimContext } from '../context.ts';
import { iceBlocking } from './ice.ts';
import type { GameDefinitions, PortLevelDef, ShipDef } from '../model/definitions.ts';
import type { ShipTarget } from '../model/commands.ts';
import type {
  GameState,
  IslandState,
  Position,
  RouteStop,
  ShipState,
  StopAction,
} from '../model/state.ts';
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
/** An anchored ship this close to an island (game units) can load and unload there. */
export const NEAR_PORT_DISTANCE = 150;
/** Manual courses may lead this far beyond the outermost islands (game units). */
export const COURSE_MARGIN = 400;

function distance(a: Position, b: Position): number {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return Math.sqrt(dx * dx + dy * dy);
}

/** Current map position of a ship, interpolated while under way. */
export function positionOf(state: Readonly<GameState>, ship: Readonly<ShipState>): Position {
  const location = ship.location;
  switch (location.kind) {
    case 'docked':
      return state.islands[location.islandId]?.position ?? { x: 0, y: 0 };
    case 'anchored':
      return location.position;
    case 'voyage': {
      const t = location.totalTicks > 0 ? location.elapsedTicks / location.totalTicks : 1;
      return {
        x: location.from.x + (location.to.x - location.from.x) * t,
        y: location.from.y + (location.to.y - location.from.y) * t,
      };
    }
    case 'sailing': {
      const from = state.islands[location.fromIslandId]?.position ?? { x: 0, y: 0 };
      const to = state.islands[location.toIslandId]?.position ?? from;
      const t = location.totalTicks > 0 ? location.elapsedTicks / location.totalTicks : 1;
      return { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t };
    }
  }
}

/** The island whose storage a ship can reach: where it is docked, or the nearest one it anchors by. */
export function nearbyIsland(
  state: Readonly<GameState>,
  ship: Readonly<ShipState>,
): IslandState | null {
  const location = ship.location;
  if (location.kind === 'docked') return state.islands[location.islandId] ?? null;
  if (location.kind !== 'anchored') return null;
  let best: IslandState | null = null;
  let bestDistance = NEAR_PORT_DISTANCE;
  for (const id of sortedKeys(state.islands)) {
    const island = state.islands[id];
    if (!island) continue;
    const d = distance(island.position, location.position);
    if (d <= bestDistance) {
      best = island;
      bestDistance = d;
    }
  }
  return best;
}

/** Whether a point lies within the sailing area: around the islands plus COURSE_MARGIN. */
export function withinSea(state: Readonly<GameState>, p: Position): boolean {
  const islands = Object.values(state.islands);
  if (islands.length === 0) return false;
  const xs = islands.map((i) => i.position.x);
  const ys = islands.map((i) => i.position.y);
  return (
    Number.isFinite(p.x) &&
    Number.isFinite(p.y) &&
    p.x >= Math.min(...xs) - COURSE_MARGIN &&
    p.x <= Math.max(...xs) + COURSE_MARGIN &&
    p.y >= Math.min(...ys) - COURSE_MARGIN &&
    p.y <= Math.max(...ys) + COURSE_MARGIN
  );
}

/** Length of a leg (route leg between islands or manual voyage). */
function legDistance(
  state: Readonly<GameState>,
  location: Extract<ShipState['location'], { kind: 'sailing' | 'voyage' }>,
): number {
  if (location.kind === 'voyage') return distance(location.from, location.to);
  const a = state.islands[location.fromIslandId];
  const b = state.islands[location.toIslandId];
  return a && b ? distanceBetween(a, b) : 0;
}

/** A general overhaul: one day in the dry dock, then condition 100 and less wear for a while. */
export const OVERHAUL_TICKS = TICKS_PER_DAY;
export const OVERHAUL_FRESH_TICKS = 30 * TICKS_PER_DAY;
/** Wear while freshly overhauled (percent change). */
export const OVERHAUL_WEAR_PERCENT = -50;
/** An overhaul costs a full repair (no shipyard discount) plus this percent of the ship's price. */
export const OVERHAUL_COST_PERCENT = 8;

export function overhaulCost(defs: SimContext['defs'], ship: Readonly<ShipState>): number {
  const def = defs.ships[ship.type];
  if (!def) return 0;
  const repair = (100 - ship.condition) * def.repairCostPerPoint;
  return repair + Math.round((def.cost * OVERHAUL_COST_PERCENT) / 100);
}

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

/** Repairs at an island with a shipyard cost this much less (percent). */
export const SHIPYARD_REPAIR_DISCOUNT_PERCENT = 30;

/** Cost in cents to bring the ship back to 100 % condition; less at a shipyard. */
export function repairCost(
  state: Readonly<GameState>,
  defs: SimContext['defs'],
  ship: Readonly<ShipState>,
): number {
  const full = (100 - ship.condition) * (defs.ships[ship.type]?.repairCostPerPoint ?? 0);
  const yard = ship.location.kind === 'docked' && hasShipyard(state, defs, ship.location.islandId);
  return yard ? Math.round((full * (100 - SHIPYARD_REPAIR_DISCOUNT_PERCENT)) / 100) : full;
}

/** Repairs without checks; callers make sure the ship is docked and the money suffices. */
export function repairShip(ctx: SimContext, ship: ShipState, auto: boolean): void {
  const cost = repairCost(ctx.state, ctx.defs, ship);
  spendMoney(ctx.state, cost, 'repairs', ship.id);
  ship.condition = 100;
  emit(ctx, { type: 'shipRepaired', shipId: ship.id, cost, ...(auto ? { auto } : {}) });
}

/** Auto-repair: a docked ship is repaired before it handles cargo or leaves, if the money suffices. */
function autoRepair(ctx: SimContext, ship: ShipState): void {
  if (!ship.autoRepair || ship.condition >= 100) return;
  if (ctx.state.money < repairCost(ctx.state, ctx.defs, ship)) return;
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

/** Wind, breakdown roll, fuel and wear for a leg of `calmTicks`; returns its real length. */
function startLeg(
  ctx: SimContext,
  ship: ShipState,
  shipDef: ShipDef,
  calmTicks: number,
  windy: boolean,
): { ticks: number; fuelCost: number; brokeDown: boolean } {
  const { state } = ctx;
  let ticks = calmTicks;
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
  return { ticks, fuelCost, brokeDown };
}

/**
 * Sets a manual course from wherever the ship is. Callers check the target; the ship keeps its
 * route only when `keepRoute` is set (an anchored ship heading back to its route).
 */
export function setCourse(
  ctx: SimContext,
  ship: ShipState,
  shipDef: ShipDef,
  target: ShipTarget,
  keepRoute = false,
): void {
  const { state } = ctx;
  const from = positionOf(state, ship);
  const toIsland = target.kind === 'island' ? state.islands[target.islandId] : undefined;
  const to = toIsland ? toIsland.position : target.kind === 'point' ? target.position : from;
  const here = ship.location.kind === 'docked' ? state.islands[ship.location.islandId] : undefined;
  const windy =
    (here !== undefined && here.weather.current !== 'calm') ||
    (toIsland !== undefined && toIsland.weather.current !== 'calm');
  const calmTicks = Math.max(
    1,
    Math.ceil((distance(from, to) * TICKS_PER_DAY) / shipDef.speedPerDay),
  );
  const { ticks, fuelCost, brokeDown } = startLeg(ctx, ship, shipDef, calmTicks, windy);

  if (!keepRoute) ship.routeId = null;
  ship.waitedTicks = 0;
  ship.port = { status: 'idle', since: state.tick, handlingTicks: 0 };
  ship.location = {
    kind: 'voyage',
    from,
    to,
    toIslandId: toIsland ? toIsland.id : null,
    elapsedTicks: 0,
    totalTicks: ticks,
  };
  emit(ctx, {
    type: 'shipCourseSet',
    shipId: ship.id,
    toIslandId: toIsland ? toIsland.id : null,
    fuelCost,
    windy,
  });
  if (brokeDown) emit(ctx, { type: 'shipBrokeDown', shipId: ship.id });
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
  const { ticks, fuelCost, brokeDown } = startLeg(
    ctx,
    ship,
    shipDef,
    travelTicks(from, to, shipDef),
    windy,
  );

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

/** Leaves for the target unless a storm or ice holds the ship in port. */
function tryDepart(
  ctx: SimContext,
  ship: ShipState,
  shipDef: ShipDef,
  here: IslandState,
  targetId: string,
): void {
  const target = ctx.state.islands[targetId];
  if (!target || target.id === here.id) return;
  if (
    isStormy(ctx.state, here) &&
    !shipDef.stormproof &&
    !hasStormHarbour(ctx.state, ctx.defs, here.id)
  ) {
    if (ship.port.status !== 'stormbound') {
      ship.port = { status: 'stormbound', since: ctx.state.tick, handlingTicks: 0 };
      emit(ctx, { type: 'shipStormbound', shipId: ship.id, islandId: here.id });
    }
    return;
  }
  const frozen = iceBlocking(ctx.state, ctx.defs, shipDef, here, target);
  if (frozen) {
    if (ship.port.status !== 'icebound') {
      ship.port = { status: 'icebound', since: ctx.state.tick, handlingTicks: 0 };
      emit(ctx, { type: 'shipIcebound', shipId: ship.id, islandId: frozen.id });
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

  const port = assistedPort(ctx, here);
  if (
    ship.port.status === 'idle' ||
    ship.port.status === 'stormbound' ||
    ship.port.status === 'icebound'
  ) {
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

/** Tugs make mooring quicker: half the fixed time, half again as many units per hour. */
export const TUG_HANDLING_PERCENT = 150;

export function hasTug(
  state: Readonly<GameState>,
  defs: GameDefinitions,
  islandId: string,
): boolean {
  return Object.values(state.ships).some(
    (s) =>
      defs.ships[s.type]?.tug === true &&
      s.location.kind === 'docked' &&
      s.location.islandId === islandId,
  );
}

/** A lighthouse on the island: ships leave its port even in a storm. */
export function hasStormHarbour(
  state: Readonly<GameState>,
  defs: GameDefinitions,
  islandId: string,
): boolean {
  return Object.values(state.buildings).some(
    (b) => b.islandId === islandId && defs.buildings[b.type]?.stormHarbour === true,
  );
}

/** Units per hour a heavy crane on the island handles at least (0 without one). */
export function craneUnitsPerHour(
  state: Readonly<GameState>,
  defs: GameDefinitions,
  islandId: string,
): number {
  let best = 0;
  for (const b of Object.values(state.buildings)) {
    if (b.islandId !== islandId) continue;
    best = Math.max(best, defs.buildings[b.type]?.craneUnitsPerHour ?? 0);
  }
  return best;
}

/** The island's port level, improved by a heavy crane and while a tug lies there. */
export function assistedPort(
  ctx: Pick<SimContext, 'state' | 'defs'>,
  island: IslandState,
): PortLevelDef {
  const base = portLevelDef(ctx.defs, island);
  const crane = craneUnitsPerHour(ctx.state, ctx.defs, island.id);
  const port =
    crane > base.unitsPerHour && base.unitsPerHour > 0 ? { ...base, unitsPerHour: crane } : base;
  if (!hasTug(ctx.state, ctx.defs, island.id)) return port;
  return {
    ...port,
    baseHandlingTicks: Math.floor(port.baseHandlingTicks / 2),
    unitsPerHour: Math.round((port.unitsPerHour * TUG_HANDLING_PERCENT) / 100),
  };
}

/** Travellers per weight point of housing and hotels (growthPerCycle) on an island. */
export const RESIDENTS_PER_HOME = 60;
/** Fare per passenger: a base price plus a share per distance unit (cents). */
export const FARE_BASE = 2_00;
export const FARE_PER_DISTANCE = 0.5;

/** People who might take the ferry from or to this island. */
export function travellers(
  state: Readonly<GameState>,
  defs: GameDefinitions,
  island: IslandState,
): number {
  let weight = 0;
  for (const building of Object.values(state.buildings)) {
    if (building.islandId !== island.id) continue;
    weight += defs.buildings[building.type]?.growthPerCycle ?? 0;
  }
  if (weight === 0) return 0;
  return weight * RESIDENTS_PER_HOME + (island.prosperityLevel ?? 0) * 30;
}

/** Fares a ferry earns between two islands (both need residents or hotel guests). */
export function ferryTrip(
  state: Readonly<GameState>,
  defs: GameDefinitions,
  shipDef: ShipDef,
  a: IslandState,
  b: IslandState,
): { passengers: number; amount: number } {
  const seats = shipDef.passengers ?? 0;
  const passengers = Math.min(seats, travellers(state, defs, a), travellers(state, defs, b));
  const fare = Math.round(FARE_BASE + distanceBetween(a, b) * FARE_PER_DISTANCE);
  return { passengers, amount: passengers * fare };
}

function collectFares(
  ctx: SimContext,
  ship: ShipState,
  shipDef: ShipDef,
  fromId: string,
  toId: string,
): void {
  if (!shipDef.passengers || fromId === toId) return;
  const from = ctx.state.islands[fromId];
  const to = ctx.state.islands[toId];
  if (!from || !to) return;
  const { passengers, amount } = ferryTrip(ctx.state, ctx.defs, shipDef, from, to);
  if (amount <= 0) return;
  addMoney(ctx.state, amount, 'fares', ship.id);
  emit(ctx, { type: 'faresCollected', shipId: ship.id, islandId: toId, passengers, amount });
}

export function runFleet(ctx: SimContext): void {
  const { state, defs } = ctx;
  for (const id of sortedKeys(state.ships)) {
    const ship = state.ships[id];
    if (!ship) continue;
    const shipDef = effectiveShipDef(state, defs, ship);

    const location = ship.location;
    if (location.kind === 'docked') {
      const here = state.islands[location.islandId];
      if (!here) continue;
      if (ship.overhaulUntilTick !== undefined) {
        if (state.tick + 1 < ship.overhaulUntilTick) continue;
        delete ship.overhaulUntilTick;
        ship.condition = 100;
        ship.overhauledUntilTick = state.tick + 1 + OVERHAUL_FRESH_TICKS;
        ship.port = { status: 'idle', since: state.tick, handlingTicks: 0 };
        emit(ctx, { type: 'shipOverhauled', shipId: ship.id });
        continue;
      }
      autoRepair(ctx, ship);
      handleDocked(ctx, ship, shipDef, here);
      continue;
    }

    if (location.kind === 'anchored') {
      if (ship.disabledSinceTick !== undefined) continue;
      // Given a route while at anchor: sail to its next stop.
      const route = ship.routeId === null ? undefined : state.routes[ship.routeId];
      const stop = route?.stops[ship.nextStopIndex % route.stops.length];
      if (stop && state.islands[stop.islandId])
        setCourse(ctx, ship, shipDef, { kind: 'island', islandId: stop.islandId }, true);
      continue;
    }

    // Fog without radar or a hurricane: only every other minute counts.
    if (state.tick % 2 === 1 && slowedBy(state, defs, ship)) continue;
    location.elapsedTicks += 1;
    if (location.elapsedTicks < location.totalTicks) continue;
    const arrivedAt = location.toIslandId;
    gainExperience(ctx, ship, legDistance(state, location));
    ship.port = { status: 'idle', since: state.tick, handlingTicks: 0 };
    if (arrivedAt === null) {
      ship.location = {
        kind: 'anchored',
        position: location.kind === 'voyage' ? location.to : positionOf(state, ship),
      };
      emit(ctx, { type: 'shipAnchored', shipId: ship.id });
    } else {
      const from = location.kind === 'sailing' ? location.fromIslandId : null;
      ship.location = { kind: 'docked', islandId: arrivedAt };
      emit(ctx, { type: 'shipArrived', shipId: ship.id, islandId: arrivedAt });
      if (from) collectFares(ctx, ship, shipDef, from, arrivedAt);
    }
  }
}
