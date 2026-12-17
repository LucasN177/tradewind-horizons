import { mapScale } from '../worldGen.ts';
import { effectiveShipDef } from './crew.ts';
import { addMoney, emit, nextId, sortedKeys, type SimContext } from '../context.ts';
import { wreckBlueprint } from './blueprints.ts';
import type { GameDefinitions } from '../model/definitions.ts';
import type { GameState, IslandState, Position, SeaFind, ShipState } from '../model/state.ts';
import { nextInt } from '../rng.ts';
import { TICKS_PER_DAY, TICKS_PER_HOUR } from '../time.ts';
import { positionOf } from './fleet.ts';
import { cargoTotal } from './storage.ts';

/**
 * Discovery (endless games only, two switches):
 *
 * - Fog (world.fog): new endless games only know the islands near the main island. Every ship
 *   sees SHIP_SIGHT around itself, a research ship much further; islands it sees are
 *   discovered for good. Islands in the fog cannot be developed or sailed to.
 * - Wrecks and flotsam (world.wrecks): finds appear at sea for a few days. Any ship passing
 *   flotsam picks it up; a wreck needs a salvage ship anchored next to it for some hours and
 *   then pays well and brings rare goods.
 */

/** Islands within this distance of the main island are known from the start. */
/** Sight radii on a normal-sized map; they grow with the map size. */
export const START_SIGHT = 420;
export const SHIP_SIGHT = 220;
/** At least this many islands besides the home island are known from the start. */
export const START_KNOWN_ISLANDS = 4;

export const MAX_FINDS = 4;
export const FIND_CHANCE_PERCENT = 45;
export const WRECK_SHARE_PERCENT = 30;
export const FLOTSAM_DAYS = 3;
export const WRECK_DAYS = 6;
/** A ship this close to a find reaches it. */
export const FIND_RADIUS = 45;
/** Finds keep this far from islands. */
export const FIND_MIN_ISLAND_DISTANCE = 110;
export const WRECK_SALVAGE_TICKS = 8 * TICKS_PER_HOUR;
export const FLOTSAM_REWARD: readonly [number, number] = [400_00, 1_500_00];
export const WRECK_REWARD: readonly [number, number] = [4_000_00, 12_000_00];
export const WRECK_GOODS: readonly [number, number] = [10, 30];
/** Rare goods a wreck may carry (only those the game knows). */
const WRECK_CARGO = ['steel', 'copper', 'electronics', 'rum', 'coffee'];

const dist = (a: Position, b: Position): number => Math.hypot(a.x - b.x, a.y - b.y);

export function fogActive(state: Readonly<GameState>): boolean {
  return state.progress.mode === 'endless' && state.world.fog !== false;
}

export function findsActive(state: Readonly<GameState>): boolean {
  return state.progress.mode === 'endless' && state.world.wrecks !== false;
}

export function isDiscovered(state: Readonly<GameState>, island: Readonly<IslandState>): boolean {
  return !fogActive(state) || island.discovered !== false;
}

/** New endless games: islands far from the main island start in the fog. */
export function coverInFog(state: GameState): void {
  const home = state.islands[state.world.homeIslandId];
  if (!home) return;
  const sight = START_SIGHT * mapScale(state.world.generation);
  const nearest = new Set(
    sortedKeys(state.islands)
      .filter((id) => id !== home.id)
      .map((id) => ({ id, d: dist(state.islands[id]?.position ?? home.position, home.position) }))
      .sort((a, b) => a.d - b.d || a.id.localeCompare(b.id))
      .map((e) => e.id)
      .slice(0, START_KNOWN_ISLANDS),
  );
  for (const id of sortedKeys(state.islands)) {
    const island = state.islands[id];
    if (!island || island.unlocked || nearest.has(id)) continue;
    if (dist(island.position, home.position) > sight) island.discovered = false;
  }
  ensureExplored(state);
}

/** The uncovered sea is stored as a grid of cells this wide (sim units). */
export const EXPLORE_CELL = 80;

export function cellKey(cx: number, cy: number): string {
  return `${cx}:${cy}`;
}

/** Marks every cell whose centre lies within the radius as uncovered. */
function reveal(state: GameState, center: Position, radius: number): void {
  const explored = state.world.explored ?? [];
  state.world.explored = explored;
  const known = new Set(explored);
  const min = (v: number) => Math.floor((v - radius) / EXPLORE_CELL);
  const max = (v: number) => Math.floor((v + radius) / EXPLORE_CELL);
  for (let cy = min(center.y); cy <= max(center.y); cy++) {
    for (let cx = min(center.x); cx <= max(center.x); cx++) {
      const mid = { x: (cx + 0.5) * EXPLORE_CELL, y: (cy + 0.5) * EXPLORE_CELL };
      const key = cellKey(cx, cy);
      if (dist(mid, center) <= radius && !known.has(key)) {
        known.add(key);
        explored.push(key);
      }
    }
  }
}

/** Games from before the explored grid: uncover around the home and the known islands. */
function ensureExplored(state: GameState): void {
  if (state.world.explored) return;
  state.world.explored = [];
  const scale = mapScale(state.world.generation);
  const home = state.islands[state.world.homeIslandId];
  if (home) reveal(state, home.position, START_SIGHT * scale);
  for (const id of sortedKeys(state.islands)) {
    const island = state.islands[id];
    if (island && island.discovered !== false) reveal(state, island.position, SHIP_SIGHT * scale);
  }
}

export function sightOf(
  state: Readonly<GameState>,
  defs: GameDefinitions,
  ship: Readonly<ShipState>,
): number {
  const range = effectiveShipDef(state, defs, ship).scoutRange ?? SHIP_SIGHT;
  return Math.round(range * mapScale(state.world.generation));
}

/** Every hour: ships discover the islands in their sight. */
export function discoverIslands(ctx: SimContext): void {
  const { state, defs } = ctx;
  if (!fogActive(state)) return;
  const hidden = sortedKeys(state.islands)
    .map((id) => state.islands[id])
    .filter((i): i is IslandState => i?.discovered === false);
  if (hidden.length === 0) return;
  ensureExplored(state);
  for (const shipId of sortedKeys(state.ships)) {
    const ship = state.ships[shipId];
    if (!ship) continue;
    const at = positionOf(state, ship);
    const sight = sightOf(state, defs, ship);
    reveal(state, at, sight);
    for (const island of hidden) {
      if (island.discovered !== false || dist(at, island.position) > sight) continue;
      island.discovered = true;
      reveal(state, island.position, SHIP_SIGHT * mapScale(state.world.generation));
      emit(ctx, { type: 'islandDiscovered', islandId: island.id, shipId });
    }
  }
}

function roll(state: GameState, [min, max]: readonly [number, number]): number {
  const [value, next] = nextInt(state.rng, min, max);
  state.rng = next;
  return value;
}

export function seaBounds(state: Readonly<GameState>) {
  const islands = Object.values(state.islands);
  const xs = islands.map((i) => i.position.x);
  const ys = islands.map((i) => i.position.y);
  return {
    minX: Math.min(...xs),
    maxX: Math.max(...xs),
    minY: Math.min(...ys),
    maxY: Math.max(...ys),
  };
}

/** Start of day: old finds drift away, sometimes a new one appears. */
export function updateFinds(ctx: SimContext): void {
  const { state } = ctx;
  if (!findsActive(state)) return;
  const finds = (state.world.finds ?? []).filter((f) => f.expiresTick > state.tick);
  state.world.finds = finds;
  if (finds.length >= MAX_FINDS || Object.keys(state.islands).length === 0) return;
  if (roll(state, [0, 99]) >= FIND_CHANCE_PERCENT) return;
  const kind = roll(state, [0, 99]) < WRECK_SHARE_PERCENT ? 'wreck' : 'flotsam';
  const b = seaBounds(state);
  for (let attempt = 0; attempt < 10; attempt++) {
    const position = { x: roll(state, [b.minX, b.maxX]), y: roll(state, [b.minY, b.maxY]) };
    const nearIsland = Object.values(state.islands).some(
      (i) => dist(i.position, position) < FIND_MIN_ISLAND_DISTANCE,
    );
    if (nearIsland) continue;
    const id = nextId(state, 'find');
    const days = kind === 'wreck' ? WRECK_DAYS : FLOTSAM_DAYS;
    finds.push({ id, kind, position, expiresTick: state.tick + days * TICKS_PER_DAY });
    emit(ctx, { type: 'findAppeared', findId: id, kind });
    return;
  }
}

function atSea(ship: Readonly<ShipState>): boolean {
  return ship.location.kind !== 'docked';
}

/** Salvage ship anchored next to the wreck, if any (stable order). */
function salvagerAt(
  state: Readonly<GameState>,
  defs: GameDefinitions,
  find: Readonly<SeaFind>,
): ShipState | undefined {
  return sortedKeys(state.ships)
    .map((id) => state.ships[id])
    .find(
      (s): s is ShipState =>
        s !== undefined &&
        defs.ships[s.type]?.salvage === true &&
        s.location.kind === 'anchored' &&
        dist(s.location.position, find.position) <= FIND_RADIUS,
    );
}

/** Every hour: ships pick up flotsam, salvage ships work on wrecks. */
export function salvageFinds(ctx: SimContext): void {
  const { state, defs } = ctx;
  if (!findsActive(state)) return;
  const finds = state.world.finds ?? [];
  const taken = new Set<string>();
  for (const find of finds) {
    if (find.kind === 'flotsam') {
      const ship = sortedKeys(state.ships)
        .map((id) => state.ships[id])
        .find(
          (s): s is ShipState =>
            s !== undefined && atSea(s) && dist(positionOf(state, s), find.position) <= FIND_RADIUS,
        );
      if (!ship) continue;
      const amount = roll(state, FLOTSAM_REWARD);
      addMoney(state, amount, 'salvage', ship.id);
      emit(ctx, { type: 'flotsamCollected', shipId: ship.id, amount });
      taken.add(find.id);
      continue;
    }
    const ship = salvagerAt(state, defs, find);
    if (!ship) continue;
    find.progress = (find.progress ?? 0) + TICKS_PER_HOUR;
    if (find.progress < WRECK_SALVAGE_TICKS) continue;
    const amount = roll(state, WRECK_REWARD);
    addMoney(state, amount, 'salvage', ship.id);
    const cargo = WRECK_CARGO.filter((g) => defs.goods[g]);
    const goods: { good: string; amount: number }[] = [];
    const good = cargo.length > 0 ? cargo[roll(state, [0, cargo.length - 1])] : undefined;
    if (good) {
      const space = (defs.ships[ship.type]?.capacity ?? 0) - cargoTotal(ship);
      const units = Math.min(space, roll(state, WRECK_GOODS));
      if (units > 0) {
        ship.cargo[good] = (ship.cargo[good] ?? 0) + units;
        goods.push({ good, amount: units });
      }
    }
    emit(ctx, { type: 'wreckSalvaged', shipId: ship.id, amount, goods });
    wreckBlueprint(ctx);
    taken.add(find.id);
  }
  if (taken.size > 0) state.world.finds = finds.filter((f) => !taken.has(f.id));
}

/** Hours of salvage work left on a wreck. */
export function salvageHoursLeft(find: Readonly<SeaFind>): number {
  return Math.ceil((WRECK_SALVAGE_TICKS - (find.progress ?? 0)) / TICKS_PER_HOUR);
}
