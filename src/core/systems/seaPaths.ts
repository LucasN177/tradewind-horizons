import type { ShipDef } from '../model/definitions.ts';
import type { GameState, IslandState, Position, ShipState } from '../model/state.ts';
import { TICKS_PER_DAY } from '../time.ts';

/**
 * Courses around the islands. Each island is a circle (its footprint) that ships keep clear of;
 * a course leaves an island in front of its harbour and takes the shortest way round the
 * footprints in between. The 3D coasts stay inside the footprint (render/terrain.ts), so what the
 * player sees matches the course and the travel time.
 *
 * Trade winds and currents (world.tradeWinds, endless games): a steady wind blows across the whole
 * map, and a few current bands run through the open water. Ships are faster with the wind and in a
 * current going their way, slower against them; courses take the fastest way, not the shortest.
 *
 * Canals (world.canals, endless games): a canal runs straight through its island, from beside the
 * harbour to the back. A course may take it as a shortcut; ships go a little slower in it (locks,
 * speed limit), hardly with pilots.
 */

/** Standard island radius in game units (render: ISLAND_RADIUS 5.5 at WORLD_SCALE 0.1). */
export const ISLAND_BASE_RADIUS = 55;
/** Largest growth of an island with plenty of open sea around it. */
export const MAX_ISLAND_GROWTH = 1.6;
/** The coast never reaches beyond this factor of the grown radius (render clamps it there). */
export const COAST_LIMIT = 1.4;
/** Ships keep this much water between them and a footprint. */
export const SEA_CLEARANCE = 14;
/** Open water kept between the footprints of two neighbours (beyond their clearance). */
const CHANNEL = 40;
/** The harbour lies this far from the island's centre (render: PORT_DISTANCE 6.1). */
export const HARBOUR_DISTANCE = 61;

/** Unit vectors of 16 directions, spelled out so every device gets the same course. */
const DIRECTIONS: readonly [number, number][] = [
  [1, 0],
  [0.9238795325112867, 0.3826834323650898],
  [0.7071067811865476, 0.7071067811865476],
  [0.3826834323650898, 0.9238795325112867],
  [0, 1],
  [-0.3826834323650898, 0.9238795325112867],
  [-0.7071067811865476, 0.7071067811865476],
  [-0.9238795325112867, 0.3826834323650898],
  [-1, 0],
  [-0.9238795325112867, -0.3826834323650898],
  [-0.7071067811865476, -0.7071067811865476],
  [-0.3826834323650898, -0.9238795325112867],
  [0, -1],
  [0.3826834323650898, -0.9238795325112867],
  [0.7071067811865476, -0.7071067811865476],
  [0.9238795325112867, -0.3826834323650898],
];
/** Waypoints sit this much further out than the clearance ring so the polygon's edges stay clear. */
const RING_FACTOR = 1 / 0.9807852804032304; // 1 / cos(11.25°)

function dist(a: Position, b: Position): number {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return Math.sqrt(dx * dx + dy * dy);
}

/**
 * How much an island grows at its back and sides: islands close to a neighbour keep the standard
 * size, lonely ones grow up to MAX_ISLAND_GROWTH (more for islands with a larger size from the
 * world settings), always leaving open water to the nearest neighbour.
 */
export function islandGrowth(state: Readonly<GameState>, id: string): number {
  const island = state.islands[id];
  if (!island) return 1;
  let nearest = Infinity;
  for (const other of Object.values(state.islands)) {
    if (other.id === id) continue;
    nearest = Math.min(nearest, dist(other.position, island.position));
  }
  const size = island.size ?? 1;
  const limit = 1 + (MAX_ISLAND_GROWTH - 1) * size ** 1.6;
  if (!Number.isFinite(nearest)) return limit;
  // In world units (a tenth of game units): 20 apart keeps the standard size.
  const grown = 1 + Math.min(limit - 1, Math.max(0, (nearest / 10 - 20) / 13));
  // Both neighbours' footprints plus a channel of open water must fit between them.
  const room = (nearest - 2 * SEA_CLEARANCE - CHANNEL) / (2 * ISLAND_BASE_RADIUS * COAST_LIMIT);
  return Math.max(1, Math.min(grown, room));
}

/** Radius of the island's footprint in game units: no coast reaches beyond it. */
export function footprintRadius(state: Readonly<GameState>, id: string): number {
  return Math.round(ISLAND_BASE_RADIUS * COAST_LIMIT * islandGrowth(state, id));
}

/** Middle of all islands: harbours face it. */
export function archipelagoCentre(state: Readonly<GameState>): Position {
  const islands = Object.values(state.islands);
  if (islands.length === 0) return { x: 0, y: 0 };
  let x = 0;
  let y = 0;
  for (const island of islands) {
    x += island.position.x;
    y += island.position.y;
  }
  return { x: x / islands.length, y: y / islands.length };
}

/** Unit vector from the island's centre towards its harbour. */
export function harbourDirection(
  state: Readonly<GameState>,
  island: Readonly<IslandState>,
): Position {
  const centre = archipelagoCentre(state);
  const dx = centre.x - island.position.x;
  const dy = centre.y - island.position.y;
  const length = Math.sqrt(dx * dx + dy * dy);
  return length < 1e-6 ? { x: 0, y: 1 } : { x: dx / length, y: dy / length };
}

/** Open water in front of the harbour, just outside the island's footprint. */
function harbourExit(state: Readonly<GameState>, island: Readonly<IslandState>): Position {
  const dir = harbourDirection(state, island);
  const reach = footprintRadius(state, island.id) + SEA_CLEARANCE;
  return { x: island.position.x + dir.x * reach, y: island.position.y + dir.y * reach };
}

// ── Canals ────────────────────────────────────────────────────────────────────────────────────

/** The canal runs from the harbour side to the back this far beside the centre, clear of the town. */
export const CANAL_OFFSET = 42;
/** Time per distance in a canal compared with open water: locks and a speed limit. */
export const CANAL_SLOWDOWN = 1.1;
/** The same with a pilot station on the island. */
export const PILOTED_CANAL_SLOWDOWN = 1.02;

export function canalsActive(state: Readonly<GameState>): boolean {
  return state.progress.mode === 'endless' && state.world.canals !== false;
}

/** A canal as a course sees it: two mouths in open water on either side of the island. */
export interface CanalPassage {
  readonly islandId: string;
  readonly a: Position;
  readonly b: Position;
  /** Time factor per distance between the mouths. */
  readonly slowdown: number;
}

/** Where a canal across the island would run (also before it is built: the build menu shows it). */
export function canalLine(
  state: Readonly<GameState>,
  island: Readonly<IslandState>,
): { a: Position; b: Position; length: number } {
  const h = harbourDirection(state, island);
  const ring = (footprintRadius(state, island.id) + SEA_CLEARANCE) * RING_FACTOR;
  const half = Math.sqrt(Math.max(0, ring * ring - CANAL_OFFSET * CANAL_OFFSET));
  const side = canalSide(island.id) * CANAL_OFFSET;
  // Beside the town, parallel to the way out of the harbour: a is in front, b at the back.
  const mid = { x: island.position.x + h.y * side, y: island.position.y - h.x * side };
  const a = { x: mid.x + h.x * half, y: mid.y + h.y * half };
  const b = { x: mid.x - h.x * half, y: mid.y - h.y * half };
  return { a, b, length: 2 * half };
}

/**
 * Which side of the town the canal passes: +1 or −1 (render: local +x or −x, seen from the
 * harbour). Fixed per island, so a rebuilt canal lies where the old one did.
 */
export function canalSide(islandId: string): 1 | -1 {
  let h = 0;
  for (let i = 0; i < islandId.length; i++) h = (h * 31 + islandId.charCodeAt(i)) | 0;
  return (h & 1) === 0 ? 1 : -1;
}

/** The canals ships may take (none while canals are switched off). */
export function canalPassages(state: Readonly<GameState>): CanalPassage[] {
  if (!canalsActive(state)) return [];
  const passages: CanalPassage[] = [];
  for (const id of Object.keys(state.islands).sort()) {
    const island = state.islands[id] as IslandState;
    if (!island.canal) continue;
    const { a, b } = canalLine(state, island);
    const slowdown = island.pilotStation ? PILOTED_CANAL_SLOWDOWN : CANAL_SLOWDOWN;
    passages.push({ islandId: id, a, b, slowdown });
  }
  return passages;
}

function canalKey(passages: readonly CanalPassage[]): string {
  return passages.map((p) => `${p.islandId}${p.slowdown}`).join(',');
}

/** Time factor of the leg p–q when it runs through a canal, otherwise null. */
function canalLeg(passages: readonly CanalPassage[], p: Position, q: Position): number | null {
  for (const c of passages) {
    const forward = c.a.x === p.x && c.a.y === p.y && c.b.x === q.x && c.b.y === q.y;
    const back = c.b.x === p.x && c.b.y === p.y && c.a.x === q.x && c.a.y === q.y;
    if (forward || back) return c.slowdown;
  }
  return null;
}

interface Circle {
  x: number;
  y: number;
  r: number;
}

/** Whether the segment a–b passes through the circle. */
function crosses(a: Position, b: Position, c: Circle): boolean {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lengthSq = dx * dx + dy * dy;
  let t = lengthSq > 0 ? ((c.x - a.x) * dx + (c.y - a.y) * dy) / lengthSq : 0;
  t = Math.max(0, Math.min(1, t));
  const px = a.x + dx * t - c.x;
  const py = a.y + dy * t - c.y;
  return px * px + py * py < c.r * c.r - 1e-6;
}

function clear(a: Position, b: Position, circles: readonly Circle[]): boolean {
  for (const c of circles) if (crosses(a, b, c)) return false;
  return true;
}

/**
 * Fastest way from a to b around the circles (A* over waypoints in rings round them, and along the
 * currents when there are any). Without wind and currents that is the shortest way.
 */
function around(
  a: Position,
  b: Position,
  circles: readonly Circle[],
  flow: Flow | null,
  canals: readonly CanalPassage[],
): Position[] {
  if (!flow && clear(a, b, circles)) return [a, b];
  const open = (p: Position) =>
    circles.every((o) => (p.x - o.x) ** 2 + (p.y - o.y) ** 2 >= o.r * o.r);
  const nodes: Position[] = [a, b];
  for (const c of circles) {
    const ring = (c.r + SEA_CLEARANCE) * RING_FACTOR;
    for (const [ux, uy] of DIRECTIONS) {
      const p = { x: c.x + ux * ring, y: c.y + uy * ring };
      if (open(p)) nodes.push(p);
    }
  }
  // Canal mouths, each linked to the other: the only way through a footprint.
  const partner = new Map<number, { other: number; slowdown: number }>();
  for (const canal of canals) {
    if (!open(canal.a) || !open(canal.b)) continue;
    const i = nodes.push(canal.a) - 1;
    const j = nodes.push(canal.b) - 1;
    partner.set(i, { other: j, slowdown: canal.slowdown });
    partner.set(j, { other: i, slowdown: canal.slowdown });
  }
  if (flow) {
    // Waypoints along each current, so a course can ride it.
    for (const current of flow.currents) {
      const steps = Math.max(1, Math.ceil(current.length / CURRENT_NODE_SPACING));
      for (let i = 0; i <= steps; i++) {
        const s = (current.length * i) / steps;
        const p = { x: current.from.x + current.dir.x * s, y: current.from.y + current.dir.y * s };
        if (open(p)) nodes.push(p);
      }
    }
  }
  const cost = (p: Position, q: Position) =>
    flow ? legTime(flow, p, q, PLAN_WINDAGE) : dist(p, q);
  // Never faster than with full tailwind where two currents push the same way.
  const fastest = flow ? (1 + PLAN_WINDAGE) * (1 + CURRENT_STRENGTH) ** 2 : 1;
  const n = nodes.length;
  const best = new Array<number>(n).fill(Infinity);
  const previous = new Array<number>(n).fill(-1);
  const done = new Array<boolean>(n).fill(false);
  best[0] = 0;
  const goal = nodes[1] as Position;
  for (;;) {
    let current = -1;
    let score = Infinity;
    for (let i = 0; i < n; i++) {
      if (done[i] || best[i] === Infinity) continue;
      const s = (best[i] as number) + dist(nodes[i] as Position, goal) / fastest;
      if (s < score) {
        score = s;
        current = i;
      }
    }
    if (current === -1) return [a, b]; // no way round: sail straight as before
    if (current === 1) break;
    done[current] = true;
    const from = nodes[current] as Position;
    const link = partner.get(current);
    if (link && !done[link.other]) {
      const through =
        (best[current] as number) + dist(from, nodes[link.other] as Position) * link.slowdown;
      if (through < (best[link.other] as number)) {
        best[link.other] = through;
        previous[link.other] = current;
      }
    }
    for (let i = 0; i < n; i++) {
      if (done[i] || i === current) continue;
      const to = nodes[i] as Position;
      const base = best[current] as number;
      if (base + dist(from, to) / fastest >= (best[i] as number)) continue;
      const total = base + cost(from, to);
      if (total >= (best[i] as number)) continue;
      if (!clear(from, to, circles)) continue;
      best[i] = total;
      previous[i] = current;
    }
  }
  const path: Position[] = [];
  for (let i = 1; i !== -1; i = previous[i] as number) path.push(nodes[i] as Position);
  return path.reverse();
}

const cache = new Map<string, Position[]>();
const CACHE_LIMIT = 4000;

function worldKey(state: Readonly<GameState>): string {
  let x = 0;
  let y = 0;
  let size = 0;
  const islands = Object.values(state.islands);
  for (const island of islands) {
    x += island.position.x;
    y += island.position.y;
    size += island.size ?? 1;
  }
  return `${islands.length}:${x}:${y}:${size}`;
}

/**
 * Course between two points, each optionally an island (then the course starts or ends at its
 * centre and passes in front of its harbour). The first and last points are `from` and `to`.
 */
export function seaPath(
  state: Readonly<GameState>,
  from: Position,
  to: Position,
  fromIslandId: string | null,
  toIslandId: string | null,
): Position[] {
  const flow = flowOf(state);
  const canals = canalPassages(state);
  const key = `${worldKey(state)}|${flow ? 'w' : '-'}|${canalKey(canals)}|${from.x},${from.y},${fromIslandId}|${to.x},${to.y},${toIslandId}`;
  const known = cache.get(key);
  if (known) return known;
  const fromIsland = fromIslandId ? state.islands[fromIslandId] : undefined;
  const toIsland = toIslandId ? state.islands[toIslandId] : undefined;
  const all: Circle[] = Object.values(state.islands).map((i) => ({
    x: i.position.x,
    y: i.position.y,
    r: footprintRadius(state, i.id),
  }));
  // Islands whose footprints touch (cramped test worlds) leave no water to go round: straight.
  const reachFrom = fromIsland ? footprintRadius(state, fromIsland.id) + SEA_CLEARANCE : 0;
  const reachTo = toIsland ? footprintRadius(state, toIsland.id) + SEA_CLEARANCE : 0;
  if (dist(from, to) < reachFrom + reachTo) return remember(key, [from, to]);
  // A point at sea inside a footprint (anchored close in) first heads straight out to open water.
  const start = fromIsland ? harbourExit(state, fromIsland) : outward(from, all);
  const end = toIsland ? harbourExit(state, toIsland) : outward(to, all);
  const circles = all.filter((c) => !inside(start, c) && !inside(end, c));
  const middle =
    fromIsland && toIsland && fromIsland.id === toIsland.id
      ? [start]
      : around(start, end, circles, flow, canals);
  const path = [from, ...middle, to].filter(
    (p, i, all) => i === 0 || dist(p, all[i - 1] as Position) > 1e-6,
  );
  return remember(key, path);
}

function remember(key: string, path: Position[]): Position[] {
  if (cache.size >= CACHE_LIMIT) cache.clear();
  cache.set(key, path);
  return path;
}

/** The point itself, or the nearest open water straight out from the footprint it lies in. */
function outward(p: Position, circles: readonly Circle[]): Position {
  const c = circles.find((o) => inside(p, o));
  if (!c) return p;
  const dx = p.x - c.x;
  const dy = p.y - c.y;
  const length = Math.sqrt(dx * dx + dy * dy);
  const reach = c.r + SEA_CLEARANCE;
  if (length < 1e-6) return { x: c.x, y: c.y + reach };
  return { x: c.x + (dx / length) * reach, y: c.y + (dy / length) * reach };
}

function inside(p: Position, c: Circle): boolean {
  return (p.x - c.x) ** 2 + (p.y - c.y) ** 2 < c.r * c.r;
}

export function pathLength(path: readonly Position[]): number {
  let total = 0;
  for (let i = 1; i < path.length; i++) total += dist(path[i - 1] as Position, path[i] as Position);
  return total;
}

/**
 * Point a fraction `t` (0–1) of the way along the path, with the index of its segment and how far
 * along that segment it is (0–1). `weights` (one per segment, e.g. sailing times) say how much of
 * `t` each segment takes; without them it goes by length.
 */
export function alongPath(
  path: readonly Position[],
  t: number,
  weights?: readonly number[],
): { position: Position; segment: number; k: number } {
  const first = path[0] ?? { x: 0, y: 0 };
  if (path.length < 2) return { position: first, segment: 0, k: 0 };
  const weightOf = (i: number) =>
    weights ? (weights[i - 1] ?? 0) : dist(path[i - 1] as Position, path[i] as Position);
  let total = 0;
  for (let i = 1; i < path.length; i++) total += weightOf(i);
  let left = total * Math.max(0, Math.min(1, t));
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1] as Position;
    const b = path[i] as Position;
    const d = weightOf(i);
    if (left <= d || i === path.length - 1) {
      const k = d > 0 ? Math.min(1, left / d) : 1;
      return {
        position: { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k },
        segment: i - 1,
        k,
      };
    }
    left -= d;
  }
  return { position: path[path.length - 1] as Position, segment: path.length - 2, k: 1 };
}

/** The island a position belongs to when it is exactly an island's centre (a course from port). */
function islandAt(state: Readonly<GameState>, p: Position): string | null {
  for (const island of Object.values(state.islands))
    if (island.position.x === p.x && island.position.y === p.y) return island.id;
  return null;
}

/** The course of a ship under way, or null when it is not under way. */
export function shipPath(state: Readonly<GameState>, ship: Readonly<ShipState>): Position[] | null {
  const location = ship.location;
  if (location.kind === 'sailing') {
    const a = state.islands[location.fromIslandId];
    const b = state.islands[location.toIslandId];
    if (!a || !b) return null;
    return seaPath(state, a.position, b.position, a.id, b.id);
  }
  if (location.kind === 'voyage') {
    return seaPath(
      state,
      location.from,
      location.to,
      islandAt(state, location.from),
      location.toIslandId,
    );
  }
  return null;
}

/** Length of the course between two islands. */
export function islandPathLength(
  state: Readonly<GameState>,
  a: Readonly<IslandState>,
  b: Readonly<IslandState>,
): number {
  return pathLength(seaPath(state, a.position, b.position, a.id, b.id));
}

/** Where a ship under way is on its course: the course, the segment and how far along it (0–1). */
export function courseProgress(
  state: Readonly<GameState>,
  ship: Readonly<ShipState>,
): { path: Position[]; position: Position; segment: number; k: number } | null {
  const location = ship.location;
  if (location.kind !== 'sailing' && location.kind !== 'voyage') return null;
  const path = shipPath(state, ship);
  if (!path) return null;
  const t = location.totalTicks > 0 ? location.elapsedTicks / location.totalTicks : 1;
  const flow = flowOf(state);
  const canals = canalPassages(state);
  // With wind and currents, and in canals, a ship spends longer on the slow stretches.
  const weights =
    flow || canals.length > 0
      ? path.slice(1).map((p, i) => legCost(flow, canals, path[i] as Position, p, PLAN_WINDAGE))
      : undefined;
  return { path, ...alongPath(path, t, weights) };
}

// ── Trade winds and currents ──────────────────────────────────────────────────────────────────

/** Speed share a typical ship gains with full tailwind (and loses against it); plans courses. */
export const PLAN_WINDAGE = 0.15;
/** Windage of ships without their own value (ShipDef.windagePercent). */
export const DEFAULT_WINDAGE_PERCENT = 12;
/** Speed share gained in a current going the ship's way (and lost against it). */
export const CURRENT_STRENGTH = 0.35;
/** Half the width of a current band in game units. */
export const CURRENT_HALF_WIDTH = 70;
/** Share of the push a ship loses going against wind or current. */
export const HEADWIND_SHARE = 0.5;
/** Waypoints along a current for course planning. */
const CURRENT_NODE_SPACING = 220;

export interface SeaCurrent {
  readonly from: Position;
  readonly to: Position;
  /** Unit vector from `from` to `to`: the way the water flows. */
  readonly dir: Position;
  readonly length: number;
  readonly halfWidth: number;
}

interface Flow {
  /** Unit vector the wind blows towards. */
  readonly wind: Position;
  readonly currents: readonly SeaCurrent[];
}

export function tradeWindsActive(state: Readonly<GameState>): boolean {
  return state.progress.mode === 'endless' && state.world.tradeWinds !== false;
}

/** A number that only depends on where the islands lie: the same world gives the same winds. */
function worldHash(state: Readonly<GameState>): number {
  let h = 2166136261;
  for (const id of Object.keys(state.islands).sort()) {
    const p = (state.islands[id] as IslandState).position;
    h = Math.imul(h ^ Math.round(p.x), 16777619);
    h = Math.imul(h ^ Math.round(p.y), 16777619);
  }
  return h >>> 0;
}

/**
 * Unit vector the trade wind blows towards (map coordinates, y points south). Like the real trade
 * winds it comes from somewhere between north-east and south-east and blows westwards.
 */
export function windDirection(state: Readonly<GameState>): Position {
  const [x, y] = DIRECTIONS[6 + (worldHash(state) % 5)] as [number, number];
  return { x, y };
}

const currentCache = new Map<string, SeaCurrent[]>();

/** The current bands of the world (empty while trade winds are off). */
export function seaCurrents(state: Readonly<GameState>): readonly SeaCurrent[] {
  if (!tradeWindsActive(state)) return [];
  const key = worldKey(state);
  const known = currentCache.get(key);
  if (known) return known;
  const currents = layCurrents(state);
  if (currentCache.size > 16) currentCache.clear();
  currentCache.set(key, currents);
  return currents;
}

/**
 * Three currents through the open water: one with the wind, a counter-current against it further
 * over, and one across. Each takes the line that touches the fewest islands.
 */
function layCurrents(state: Readonly<GameState>): SeaCurrent[] {
  const islands = Object.values(state.islands);
  if (islands.length < 2) return [];
  const centre = archipelagoCentre(state);
  const circles = islands.map((i) => ({
    x: i.position.x,
    y: i.position.y,
    r: footprintRadius(state, i.id) + SEA_CLEARANCE,
  }));
  let reach = 0;
  for (const c of circles) reach = Math.max(reach, dist(c, centre) + c.r);
  reach += 200;
  const wind = windDirection(state);
  const hash = worldHash(state);
  const across = (hash >>> 4) % 2 === 0 ? { x: -wind.y, y: wind.x } : { x: wind.y, y: -wind.x };
  const offsets = [-0.6, -0.45, -0.3, -0.15, 0, 0.15, 0.3, 0.45, 0.6].map((o) => o * reach);

  const lay = (dir: Position, offset: number): SeaCurrent => {
    const side = { x: -dir.y, y: dir.x };
    const mid = { x: centre.x + side.x * offset, y: centre.y + side.y * offset };
    const half = Math.sqrt(Math.max(0, reach * reach - offset * offset)) * 0.85;
    const from = { x: mid.x - dir.x * half, y: mid.y - dir.y * half };
    const to = { x: mid.x + dir.x * half, y: mid.y + dir.y * half };
    return { from, to, dir, length: 2 * half, halfWidth: CURRENT_HALF_WIDTH };
  };
  const touches = (current: SeaCurrent) =>
    circles.filter((c) => bandDistance(c, current) < c.r + current.halfWidth).length;
  const pick = (dir: Position, avoid: readonly number[]) => {
    let best = 0;
    let score = Infinity;
    for (const offset of offsets) {
      if (avoid.some((o) => Math.abs(o - offset) < reach * 0.3)) continue;
      const s = touches(lay(dir, offset)) * 10 + Math.abs(offset) / reach;
      if (s < score) {
        score = s;
        best = offset;
      }
    }
    return best;
  };
  const withWind = pick(wind, []);
  const counter = pick(wind, [withWind]);
  return [
    lay(wind, withWind),
    // The counter-current runs the other way, on the far side of the line it was picked on.
    lay({ x: -wind.x, y: -wind.y }, -counter),
    lay(across, pick(across, [])),
  ];
}

/** Distance from p to the centre line of the current (beyond its ends: to the nearest end). */
function bandDistance(p: Position, current: SeaCurrent): number {
  const s = Math.max(
    0,
    Math.min(
      current.length,
      (p.x - current.from.x) * current.dir.x + (p.y - current.from.y) * current.dir.y,
    ),
  );
  return dist(p, { x: current.from.x + current.dir.x * s, y: current.from.y + current.dir.y * s });
}

function flowOf(state: Readonly<GameState>): Flow | null {
  if (!tradeWindsActive(state)) return null;
  return { wind: windDirection(state), currents: seaCurrents(state) };
}

/**
 * Speed factor from wind or water of the given strength at cos(angle) to the ship's heading. Against
 * it a ship loses only half as much as it gains going with it (it tacks, or picks the calmer water),
 * so a round trip is never slower than in calm weather.
 */
function push(strength: number, along: number): number {
  return 1 + strength * (along >= 0 ? along : along * HEADWIND_SHARE);
}

/** Time of a leg in "distance at normal speed": canal, wind and currents, or plain length. */
function legCost(
  flow: Flow | null,
  canals: readonly CanalPassage[],
  a: Position,
  b: Position,
  windage: number,
): number {
  const slowdown = canalLeg(canals, a, b);
  if (slowdown !== null) return dist(a, b) * slowdown;
  return flow ? legTime(flow, a, b, windage) : dist(a, b);
}

/** Sailing time of a straight leg in "distance at normal speed" (length when there is no flow). */
function legTime(flow: Flow, a: Position, b: Position, windage: number): number {
  const length = dist(a, b);
  if (length <= 0) return 0;
  const ux = (b.x - a.x) / length;
  const uy = (b.y - a.y) / length;
  const wind = push(windage, ux * flow.wind.x + uy * flow.wind.y);
  if (flow.currents.length === 0) return length / wind;
  const pieces = Math.max(1, Math.min(24, Math.ceil(length / 60)));
  const piece = length / pieces;
  let time = 0;
  for (let i = 0; i < pieces; i++) {
    const s = piece * (i + 0.5);
    const p = { x: a.x + ux * s, y: a.y + uy * s };
    let water = 1;
    for (const current of flow.currents) {
      // Where two currents cross, both push.
      if (inCurrent(p, current))
        water *= push(CURRENT_STRENGTH, ux * current.dir.x + uy * current.dir.y);
    }
    time += piece / (wind * water);
  }
  return time;
}

function inCurrent(p: Position, current: SeaCurrent): boolean {
  const s = (p.x - current.from.x) * current.dir.x + (p.y - current.from.y) * current.dir.y;
  if (s < 0 || s > current.length) return false;
  const across = (p.x - current.from.x) * -current.dir.y + (p.y - current.from.y) * current.dir.x;
  return Math.abs(across) <= current.halfWidth;
}

/** How strongly the ship type feels the wind (0–1). */
export function windageOf(def: Readonly<ShipDef>): number {
  return (def.windagePercent ?? DEFAULT_WINDAGE_PERCENT) / 100;
}

/** Sailing time of the course for this ship type in ticks, with wind and currents. */
export function pathTicks(
  state: Readonly<GameState>,
  path: readonly Position[],
  def: Readonly<ShipDef>,
): number {
  const flow = flowOf(state);
  const canals = canalPassages(state);
  let distance = 0;
  for (let i = 1; i < path.length; i++)
    distance += legCost(flow, canals, path[i - 1] as Position, path[i] as Position, windageOf(def));
  return Math.max(1, Math.ceil((distance * TICKS_PER_DAY) / def.speedPerDay));
}

/** Speed factor of a ship on the given heading at a point (wind times current; 1 = calm sea). */
export function flowFactor(
  state: Readonly<GameState>,
  at: Position,
  heading: Position,
  windage = PLAN_WINDAGE,
): number {
  const flow = flowOf(state);
  if (!flow) return 1;
  let factor = push(windage, heading.x * flow.wind.x + heading.y * flow.wind.y);
  for (const current of flow.currents) {
    if (inCurrent(at, current))
      factor *= push(CURRENT_STRENGTH, heading.x * current.dir.x + heading.y * current.dir.y);
  }
  return factor;
}
