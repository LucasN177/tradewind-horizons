import { emit, nextId, sortedKeys, spendMoney, type SimContext } from '../context.ts';
import type { GameDefinitions } from '../model/definitions.ts';
import type {
  FogBank,
  GameState,
  Hurricane,
  IslandState,
  Position,
  ShipState,
  WeatherKind,
} from '../model/state.ts';
import { nextInt } from '../rng.ts';
import { TICKS_PER_HOUR } from '../time.ts';
import { effectiveShipDef } from './crew.ts';
import { FIND_RADIUS, seaBounds } from './exploration.ts';
import { positionOf } from './fleet.ts';
import { currentSeason, seasonsActive } from './seasons.ts';

/**
 * Hazards at sea (endless games only, three switches):
 *
 * - Fog banks (world.seaFog): appear at sea for a day or so. Ships inside sail at half speed,
 *   unless they can see through (research ship, radar refit).
 * - Hurricanes (world.hurricanes): in autumn (all year, rarely, without seasons) a hurricane
 *   is announced half a day ahead and then crosses the sea in a few days. Islands inside count
 *   as stormy (no departures without storm protection); ships inside sail at half speed.
 * - Havaries (world.havaries): a ship in poor condition can break down for good in a storm at
 *   sea. It drifts at anchor until a tug anchors next to it, or after a day and a half the sea
 *   rescue tows it to the nearest island for a fee. Not in safe mode.
 */

export const FOG_CHANCE_PERCENT = 35;
export const MAX_FOG_BANKS = 3;
export const FOG_RADIUS: readonly [number, number] = [110, 190];
export const FOG_HOURS: readonly [number, number] = [12, 36];

/** Daily chance of a new hurricane in autumn; without seasons every day at this lower chance. */
export const HURRICANE_AUTUMN_PERCENT = 35;
export const HURRICANE_NO_SEASONS_PERCENT = 6;
export const HURRICANE_WARNING_HOURS = 12;
export const HURRICANE_RADIUS = 170;
/** Distance per hour. */
export const HURRICANE_SPEED = 15;
export const HURRICANE_MAX_DAYS = 4;

/** Below this condition a ship in a storm at sea risks a havarie. */
export const HAVARIE_CONDITION = 40;
/** How far a stormy island's storm reaches out to sea. */
export const STORM_REACH = 250;
export const RESCUE_HOURS = 36;
export const RESCUE_FEE = 3_000_00;

export function seaFogActive(state: Readonly<GameState>): boolean {
  return state.progress.mode === 'endless' && state.world.seaFog !== false;
}
export function hurricanesActive(state: Readonly<GameState>): boolean {
  return state.progress.mode === 'endless' && state.world.hurricanes !== false;
}
export function havariesActive(state: Readonly<GameState>): boolean {
  return state.progress.mode === 'endless' && state.world.havaries !== false;
}

const dist = (a: Position, b: Position) => Math.hypot(a.x - b.x, a.y - b.y);

function roll(state: GameState, [min, max]: readonly [number, number]): number {
  const [value, next] = nextInt(state.rng, min, max);
  state.rng = next;
  return value;
}

export function fogBankAt(state: Readonly<GameState>, p: Position): FogBank | undefined {
  if (!seaFogActive(state)) return undefined;
  return (state.world.fogBanks ?? []).find((f) => dist(f.position, p) <= f.radius);
}

/** Hurricanes that are already raging (announced ones excluded). */
export function activeHurricanes(state: Readonly<GameState>): Hurricane[] {
  if (!hurricanesActive(state)) return [];
  return (state.world.storms ?? []).filter((h) => h.activeFromTick <= state.tick);
}

export function hurricaneAt(state: Readonly<GameState>, p: Position): Hurricane | undefined {
  return activeHurricanes(state).find((h) => dist(h.position, p) <= h.radius);
}

/** Storm at the island: its own weather or a hurricane over it. */
export function isStormy(state: Readonly<GameState>, island: Readonly<IslandState>): boolean {
  return island.weather.current === 'storm' || hurricaneAt(state, island.position) !== undefined;
}

/** The weather to show for an island: a hurricane over it counts as storm. */
export function weatherAt(state: Readonly<GameState>, island: Readonly<IslandState>): WeatherKind {
  return hurricaneAt(state, island.position) ? 'storm' : island.weather.current;
}

/** Whether the ship sees through fog (research ship, radar). */
export function seesThroughFog(
  state: Readonly<GameState>,
  defs: GameDefinitions,
  ship: Readonly<ShipState>,
): boolean {
  return effectiveShipDef(state, defs, ship).scoutRange !== undefined;
}

/** Why a ship at sea only makes half speed right now; null if it sails normally. */
export function slowedBy(
  state: Readonly<GameState>,
  defs: GameDefinitions,
  ship: Readonly<ShipState>,
): 'fog' | 'hurricane' | null {
  if (ship.location.kind !== 'sailing' && ship.location.kind !== 'voyage') return null;
  const at = positionOf(state, ship);
  if (hurricaneAt(state, at)) return 'hurricane';
  if (fogBankAt(state, at) && !seesThroughFog(state, defs, ship)) return 'fog';
  return null;
}

/** Hours until the sea rescue tows a disabled ship; null if it is not disabled. */
export function rescueHoursLeft(
  state: Readonly<GameState>,
  ship: Readonly<ShipState>,
): number | null {
  if (ship.disabledSinceTick === undefined) return null;
  const due = ship.disabledSinceTick + RESCUE_HOURS * TICKS_PER_HOUR;
  return Math.max(0, Math.ceil((due - state.tick) / TICKS_PER_HOUR));
}

/** Daily: fog banks come and go. */
export function updateFogBanks(ctx: SimContext): void {
  const { state } = ctx;
  if (!seaFogActive(state)) {
    if (state.world.fogBanks?.length) state.world.fogBanks = [];
    return;
  }
  const banks = (state.world.fogBanks ?? []).filter((f) => f.expiresTick > state.tick);
  state.world.fogBanks = banks;
  if (banks.length >= MAX_FOG_BANKS || Object.keys(state.islands).length === 0) return;
  if (roll(state, [0, 99]) >= FOG_CHANCE_PERCENT) return;
  const b = seaBounds(state);
  banks.push({
    id: nextId(state, 'fog'),
    position: { x: roll(state, [b.minX, b.maxX]), y: roll(state, [b.minY, b.maxY]) },
    radius: roll(state, FOG_RADIUS),
    expiresTick: state.tick + roll(state, FOG_HOURS) * TICKS_PER_HOUR,
  });
}

/** Daily: hurricanes are announced and old ones die out. */
export function updateHurricanes(ctx: SimContext): void {
  const { state } = ctx;
  if (!hurricanesActive(state)) {
    if (state.world.storms?.length) state.world.storms = [];
    return;
  }
  const storms = (state.world.storms ?? []).filter((h) => h.expiresTick > state.tick);
  state.world.storms = storms;
  if (storms.length > 0 || Object.keys(state.islands).length === 0) return;
  const chance = seasonsActive(state)
    ? currentSeason(state) === 'autumn'
      ? HURRICANE_AUTUMN_PERCENT
      : 0
    : HURRICANE_NO_SEASONS_PERCENT;
  if (roll(state, [0, 99]) >= chance) return;
  const b = seaBounds(state);
  // Comes in from the east or the west and crosses to the other side, drifting north or south.
  const fromWest = roll(state, [0, 1]) === 0;
  const startX = fromWest ? b.minX - HURRICANE_RADIUS : b.maxX + HURRICANE_RADIUS;
  const startY = roll(state, [b.minY, b.maxY]);
  const targetY = roll(state, [b.minY, b.maxY]);
  const dx = (fromWest ? b.maxX + HURRICANE_RADIUS : b.minX - HURRICANE_RADIUS) - startX;
  const dy = targetY - startY;
  const length = Math.hypot(dx, dy) || 1;
  const hours = Math.min(HURRICANE_MAX_DAYS * 24, Math.ceil(length / HURRICANE_SPEED));
  const activeFromTick = state.tick + HURRICANE_WARNING_HOURS * TICKS_PER_HOUR;
  storms.push({
    id: nextId(state, 'hurricane'),
    position: { x: startX, y: startY },
    velocity: {
      x: Math.round((dx / length) * HURRICANE_SPEED * 100) / 100,
      y: Math.round((dy / length) * HURRICANE_SPEED * 100) / 100,
    },
    radius: HURRICANE_RADIUS,
    activeFromTick,
    expiresTick: activeFromTick + hours * TICKS_PER_HOUR,
  });
  emit(ctx, { type: 'hurricaneForecast', hours: HURRICANE_WARNING_HOURS });
}

/** Hourly: raging hurricanes move on; islands they reach get a warning. */
export function moveHurricanes(ctx: SimContext): void {
  const { state } = ctx;
  for (const h of activeHurricanes(state)) {
    const before = new Set(
      Object.values(state.islands)
        .filter((i) => dist(i.position, h.position) <= h.radius)
        .map((i) => i.id),
    );
    if (h.activeFromTick < state.tick) {
      h.position = {
        x: Math.round((h.position.x + h.velocity.x) * 100) / 100,
        y: Math.round((h.position.y + h.velocity.y) * 100) / 100,
      };
    }
    const reached = sortedKeys(state.islands).filter((id) => {
      const island = state.islands[id];
      return island?.unlocked && !before.has(id) && dist(island.position, h.position) <= h.radius;
    });
    if (reached.length > 0) emit(ctx, { type: 'hurricaneArrived', islandIds: reached });
  }
}

/** Storm around a point at sea: a hurricane, or a stormy island close by. */
function stormAt(state: Readonly<GameState>, p: Position): boolean {
  if (hurricaneAt(state, p)) return true;
  return Object.values(state.islands).some(
    (i) => i.weather.current === 'storm' && dist(i.position, p) <= STORM_REACH,
  );
}

function nearestIsland(state: Readonly<GameState>, p: Position): IslandState | undefined {
  let best: IslandState | undefined;
  for (const id of sortedKeys(state.islands)) {
    const island = state.islands[id];
    if (!island?.unlocked) continue;
    if (!best || dist(island.position, p) < dist(best.position, p)) best = island;
  }
  return best;
}

/** Hourly: worn ships break down in storms; disabled ships are towed or rescued. */
export function checkHavaries(ctx: SimContext): void {
  const { state, defs } = ctx;
  if (!havariesActive(state)) {
    for (const id of sortedKeys(state.ships)) delete state.ships[id]?.disabledSinceTick;
    return;
  }
  for (const id of sortedKeys(state.ships)) {
    const ship = state.ships[id];
    if (!ship) continue;

    if (ship.disabledSinceTick !== undefined) {
      const at = positionOf(state, ship);
      const tug = sortedKeys(state.ships)
        .map((t) => state.ships[t])
        .find(
          (t) =>
            t !== undefined &&
            t.id !== ship.id &&
            t.disabledSinceTick === undefined &&
            defs.ships[t.type]?.tug === true &&
            t.location.kind === 'anchored' &&
            dist(t.location.position, at) <= FIND_RADIUS,
        );
      if (tug) {
        delete ship.disabledSinceTick;
        emit(ctx, { type: 'shipTowed', shipId: ship.id, tugId: tug.id });
        continue;
      }
      if ((rescueHoursLeft(state, ship) ?? 1) > 0) continue;
      const island = nearestIsland(state, at);
      if (!island) continue;
      delete ship.disabledSinceTick;
      spendMoney(state, RESCUE_FEE, 'rescue', ship.id);
      ship.location = { kind: 'docked', islandId: island.id };
      ship.port = { status: 'idle', since: state.tick, handlingTicks: 0 };
      emit(ctx, { type: 'shipRescued', shipId: ship.id, islandId: island.id, cost: RESCUE_FEE });
      continue;
    }

    if (ctx.options.safeMode) continue;
    if (ship.location.kind !== 'sailing' && ship.location.kind !== 'voyage') continue;
    if (ship.condition >= HAVARIE_CONDITION) continue;
    const at = positionOf(state, ship);
    if (!stormAt(state, at)) continue;
    // 1 % per hour just below the threshold, up to 9 % for a wreck of a ship.
    const chance = 1 + Math.floor((HAVARIE_CONDITION - ship.condition) / 5);
    if (roll(state, [0, 99]) >= chance) continue;
    ship.location = { kind: 'anchored', position: at };
    ship.port = { status: 'idle', since: state.tick, handlingTicks: 0 };
    ship.disabledSinceTick = state.tick;
    emit(ctx, { type: 'shipDisabled', shipId: ship.id });
  }
}
