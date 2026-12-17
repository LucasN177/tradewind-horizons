import { pilotsAt, PILOTED_DEMURRAGE_PERCENT } from './canals.ts';
import { emit, spendMoney, type SimContext } from '../context.ts';
import type { GameDefinitions, PortLevelDef } from '../model/definitions.ts';
import type { GameState, IslandState, ShipState } from '../model/state.ts';
import { TICKS_PER_HOUR } from '../time.ts';

export function portLevelDef(defs: GameDefinitions, island: Readonly<IslandState>): PortLevelDef {
  const def = defs.ports[island.portLevel] ?? defs.ports[0];
  if (!def) throw new Error('No port levels defined');
  return def;
}

export function isStrikeActive(state: Readonly<GameState>, islandId: string): boolean {
  return Object.values(state.effects).some(
    (e) => e.kind === 'portStrike' && e.islandId === islandId,
  );
}

/** Berths usable right now (0 during a strike). */
export function availableBerths(
  state: Readonly<GameState>,
  defs: GameDefinitions,
  island: Readonly<IslandState>,
): number {
  return isStrikeActive(state, island.id) ? 0 : portLevelDef(defs, island).berths;
}

function shipsAt(state: Readonly<GameState>, islandId: string): ShipState[] {
  return Object.values(state.ships).filter(
    (s) => s.location.kind === 'docked' && s.location.islandId === islandId,
  );
}

/** Queue order: first come, first served; ties broken by id. */
function queueOrder(a: ShipState, b: ShipState): number {
  return a.port.since - b.port.since || a.id.localeCompare(b.id);
}

export function portQueue(state: Readonly<GameState>, islandId: string): ShipState[] {
  return shipsAt(state, islandId)
    .filter((s) => s.port.status === 'queued')
    .sort(queueOrder);
}

export function berthedShips(state: Readonly<GameState>, islandId: string): ShipState[] {
  return shipsAt(state, islandId).filter((s) => s.port.status === 'berthed');
}

/** True if `ship` is next in line and a berth is free. */
export function canBerth(ctx: SimContext, ship: ShipState, island: IslandState): boolean {
  const { state, defs } = ctx;
  const free = availableBerths(state, defs, island) - berthedShips(state, island.id).length;
  if (free <= 0) return false;
  const position = portQueue(state, island.id).findIndex((s) => s.id === ship.id);
  return position >= 0 && position < free;
}

/** Ships with their own cranes handle at least `ownGear` units per hour, even at a simple jetty. */
export function handlingTicksFor(port: PortLevelDef, units: number, ownGear = 0): number {
  if (port.unitsPerHour === 0 || units === 0) return 0;
  return Math.ceil((units * TICKS_PER_HOUR) / Math.max(port.unitsPerHour, ownGear));
}

/** Charges the waiting time in the queue when the ship finally gets a berth. */
export function chargeDemurrage(ctx: SimContext, ship: ShipState, island: IslandState): void {
  const waited = ctx.state.tick - ship.port.since;
  // Pilots bring waiting ships in at once when a berth frees up: half the demurrage.
  const share = pilotsAt(ctx.state, island) ? PILOTED_DEMURRAGE_PERCENT : 100;
  const amount = Math.floor(
    (waited * portLevelDef(ctx.defs, island).demurragePerHour * share) / (TICKS_PER_HOUR * 100),
  );
  if (amount <= 0) return;
  spendMoney(ctx.state, amount, 'port', ship.id);
  emit(ctx, { type: 'demurragePaid', shipId: ship.id, islandId: island.id, amount });
}

export function portUpkeep(defs: GameDefinitions, state: Readonly<GameState>): number {
  let total = 0;
  for (const island of Object.values(state.islands))
    total += portLevelDef(defs, island).upkeepPerDay;
  return total;
}
