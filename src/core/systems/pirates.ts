import { emit, nextId, sortedKeys, spendMoney, type SimContext } from '../context.ts';
import type { GameDefinitions } from '../model/definitions.ts';
import type { GameState, PirateZone, Position, ShipState } from '../model/state.ts';
import { nextFloat, nextInt } from '../rng.ts';
import { positionOf } from './fleet.ts';
import { changeStock } from './storage.ts';
import { TICKS_PER_DAY } from '../time.ts';

/**
 * Pirates: danger zones at sea that drift, grow while nobody fights them and raid ships sailing
 * through. Defence works through probabilities: a security team on board, patrol boats nearby,
 * coast guard posts that keep the waters around an island clear.
 *
 * Only in endless games, and only while the player has not switched pirates off
 * (world.pirates === false). Offline catch-up (safe mode) never raids.
 */

/** Zones the world aims for: one per this many islands, at least two. */
export const ISLANDS_PER_ZONE = 3;
export const MIN_ZONES = 2;
/** Strength 0–100; radius grows with it. */
export const ZONE_START_STRENGTH = 40;
export const ZONE_GROWTH_PER_DAY = 4;
export const ZONE_BASE_RADIUS = 90;
/** Distance a zone drifts per day. */
export const ZONE_DRIFT_PER_DAY = 45;
/** New zones keep this far from islands. */
export const ZONE_MIN_ISLAND_DISTANCE = 160;
/** Raid chance per hour in a zone, in per mille per strength point (50 strength → 2 %/h). */
export const RAID_PERMILLE_PER_STRENGTH = 0.4;
/** Share of each good lost in a raid; ships without cargo pay a ransom instead. */
export const RAID_LOSS_PERCENT = 30;
export const RANSOM_PERCENT_OF_SHIP = 3;
export const MIN_RANSOM = 500_00;
/** A raided ship is left alone for a day. */
export const RAID_COOLDOWN_TICKS = TICKS_PER_DAY;
/** Defence. */
export const SECURITY_TEAM_UPKEEP = 40_00;
export const SECURITY_TEAM_RISK_PERCENT = 35;
export const PATROL_RADIUS = 180;
export const PATROL_RISK_PERCENT = 25;
/** Strength a zone loses per hour while a patrol boat is inside or a coast guard covers it. */
export const PATROL_PRESSURE_PER_HOUR = 1;

export function piratesActive(state: Readonly<GameState>): boolean {
  return state.progress.mode === 'endless' && state.world.pirates !== false;
}

export function zoneRadius(zone: Readonly<PirateZone>): number {
  return ZONE_BASE_RADIUS + zone.strength;
}

const dist = (a: Position, b: Position): number => Math.hypot(a.x - b.x, a.y - b.y);

/** Coast guard posts: island position and the radius they keep clear. */
export function guardedAreas(
  state: Readonly<GameState>,
  defs: GameDefinitions,
): { position: Position; radius: number }[] {
  const areas: { position: Position; radius: number }[] = [];
  for (const id of sortedKeys(state.buildings)) {
    const building = state.buildings[id];
    const radius = building ? defs.buildings[building.type]?.guardRadius : undefined;
    const island = building ? state.islands[building.islandId] : undefined;
    if (radius && island) areas.push({ position: island.position, radius });
  }
  return areas;
}

export function isGuarded(state: Readonly<GameState>, defs: GameDefinitions, p: Position): boolean {
  return guardedAreas(state, defs).some((a) => dist(a.position, p) <= a.radius);
}

function patrolPositions(state: Readonly<GameState>, defs: GameDefinitions): Position[] {
  return sortedKeys(state.ships)
    .map((id) => state.ships[id])
    .filter((s): s is ShipState => s !== undefined && defs.ships[s.type]?.patrol === true)
    .map((s) => positionOf(state, s));
}

/** The zone a point lies in (the strongest, if several overlap), unless guarded. */
export function zoneAt(
  state: Readonly<GameState>,
  defs: GameDefinitions,
  p: Position,
): PirateZone | null {
  if (!piratesActive(state)) return null;
  if (isGuarded(state, defs, p)) return null;
  let best: PirateZone | null = null;
  for (const zone of state.world.pirateZones ?? []) {
    if (dist(zone.position, p) > zoneRadius(zone)) continue;
    if (!best || zone.strength > best.strength) best = zone;
  }
  return best;
}

/** Raid chance per hour for a ship at its current position, in per mille. */
export function raidChancePermille(
  state: Readonly<GameState>,
  defs: GameDefinitions,
  ship: Readonly<ShipState>,
): number {
  const def = defs.ships[ship.type];
  if (!def || def.patrol || ship.location.kind === 'docked') return 0;
  const p = positionOf(state, ship);
  const zone = zoneAt(state, defs, p);
  if (!zone) return 0;
  let chance = zone.strength * RAID_PERMILLE_PER_STRENGTH;
  if (ship.securityTeam) chance = (chance * SECURITY_TEAM_RISK_PERCENT) / 100;
  if (patrolPositions(state, defs).some((q) => dist(q, p) <= PATROL_RADIUS))
    chance = (chance * PATROL_RISK_PERCENT) / 100;
  return Math.round(chance);
}

function worldBox(state: Readonly<GameState>) {
  const xs = Object.values(state.islands).map((i) => i.position.x);
  const ys = Object.values(state.islands).map((i) => i.position.y);
  return {
    minX: Math.min(...xs) - 150,
    maxX: Math.max(...xs) + 150,
    minY: Math.min(...ys) - 150,
    maxY: Math.max(...ys) + 150,
  };
}

function randomSeaPoint(ctx: SimContext, avoidIslands: boolean): Position | null {
  const { state } = ctx;
  const box = worldBox(state);
  for (let attempt = 0; attempt < 12; attempt++) {
    let x: number;
    let y: number;
    [x, state.rng] = nextInt(state.rng, Math.floor(box.minX), Math.ceil(box.maxX));
    [y, state.rng] = nextInt(state.rng, Math.floor(box.minY), Math.ceil(box.maxY));
    const p = { x, y };
    if (!avoidIslands) return p;
    const nearIsland = Object.values(state.islands).some(
      (i) => dist(i.position, p) < ZONE_MIN_ISLAND_DISTANCE,
    );
    if (!nearIsland && !isGuarded(state, ctx.defs, p)) return p;
  }
  return null;
}

function targetZoneCount(state: Readonly<GameState>): number {
  return Math.max(MIN_ZONES, Math.floor(Object.keys(state.islands).length / ISLANDS_PER_ZONE));
}

function spawnZone(ctx: SimContext): void {
  const position = randomSeaPoint(ctx, true);
  const target = randomSeaPoint(ctx, false);
  if (!position || !target) return;
  const zone: PirateZone = {
    id: nextId(ctx.state, 'pirates'),
    position,
    target,
    strength: ZONE_START_STRENGTH,
  };
  (ctx.state.world.pirateZones ??= []).push(zone);
  emit(ctx, { type: 'pirateZoneAppeared', zoneId: zone.id, position });
}

/** Daily: zones drift and grow, cleared zones vanish, new ones appear now and then. */
export function updatePirateZones(ctx: SimContext): void {
  const { state } = ctx;
  if (!piratesActive(state)) return;
  const zones = (state.world.pirateZones ??= []);
  for (const zone of zones) {
    const d = dist(zone.position, zone.target);
    if (d <= ZONE_DRIFT_PER_DAY) {
      zone.position = { ...zone.target };
      zone.target = randomSeaPoint(ctx, false) ?? zone.target;
    } else {
      const k = ZONE_DRIFT_PER_DAY / d;
      zone.position = {
        x: Math.round(zone.position.x + (zone.target.x - zone.position.x) * k),
        y: Math.round(zone.position.y + (zone.target.y - zone.position.y) * k),
      };
    }
    zone.strength = Math.min(100, zone.strength + ZONE_GROWTH_PER_DAY);
  }
  if (zones.length < targetZoneCount(state)) {
    let roll: number;
    // The very first zones appear at once; later ones with a chance of 1 in 4 per day.
    [roll, state.rng] = nextInt(state.rng, 1, 4);
    if (state.world.pirateZonesSeeded !== true || roll === 1) {
      const missing = state.world.pirateZonesSeeded === true ? 1 : targetZoneCount(state);
      for (let i = 0; i < missing && zones.length < targetZoneCount(state); i++) spawnZone(ctx);
      state.world.pirateZonesSeeded = true;
    }
  }
}

function raid(ctx: SimContext, ship: ShipState): void {
  const { state, defs } = ctx;
  ship.lastRaidTick = state.tick;
  const lost: { good: string; amount: number }[] = [];
  for (const good of sortedKeys(ship.cargo)) {
    const amount = ship.cargo[good] ?? 0;
    const take = Math.ceil((amount * RAID_LOSS_PERCENT) / 100);
    if (take <= 0) continue;
    changeStock(ship.cargo, good, -take);
    lost.push({ good, amount: take });
  }
  if (lost.length > 0) {
    emit(ctx, { type: 'shipRaided', shipId: ship.id, lost, ransom: 0 });
    return;
  }
  const cost = defs.ships[ship.type]?.cost ?? 0;
  const ransom = Math.max(MIN_RANSOM, Math.round((cost * RANSOM_PERCENT_OF_SHIP) / 100));
  spendMoney(state, ransom, 'piracy', ship.id);
  emit(ctx, { type: 'shipRaided', shipId: ship.id, lost: [], ransom });
}

/** Hourly: patrols and coast guards push zones back, ships in zones may be raided. */
export function checkPirates(ctx: SimContext): void {
  const { state, defs } = ctx;
  if (!piratesActive(state)) return;
  const zones = state.world.pirateZones ?? [];
  const patrols = patrolPositions(state, defs);
  const guards = guardedAreas(state, defs);
  for (const zone of zones) {
    const radius = zoneRadius(zone);
    const pressure =
      patrols.filter((p) => dist(p, zone.position) <= radius).length +
      guards.filter((g) => dist(g.position, zone.position) <= g.radius + radius / 2).length;
    if (pressure > 0) zone.strength -= pressure * PATROL_PRESSURE_PER_HOUR;
  }
  const cleared = zones.filter((z) => z.strength <= 0);
  for (const zone of cleared) emit(ctx, { type: 'pirateZoneCleared', zoneId: zone.id });
  if (cleared.length > 0) state.world.pirateZones = zones.filter((z) => z.strength > 0);

  if (ctx.options.safeMode) return;
  for (const id of sortedKeys(state.ships)) {
    const ship = state.ships[id];
    if (!ship || ship.location.kind === 'docked') continue;
    if (ship.lastRaidTick !== undefined && state.tick - ship.lastRaidTick < RAID_COOLDOWN_TICKS)
      continue;
    const chance = raidChancePermille(state, defs, ship);
    if (chance <= 0) continue;
    let roll: number;
    [roll, state.rng] = nextFloat(state.rng);
    if (roll * 1000 < chance) raid(ctx, ship);
  }
}

/** Daily upkeep for security teams on board. */
export function securityUpkeep(ship: Readonly<ShipState>): number {
  return ship.securityTeam ? SECURITY_TEAM_UPKEEP : 0;
}
