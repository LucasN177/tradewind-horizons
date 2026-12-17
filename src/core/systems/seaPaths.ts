import type { GameState, IslandState, Position, ShipState } from '../model/state.ts';

/**
 * Courses around the islands. Each island is a circle (its footprint) that ships keep clear of;
 * a course leaves an island in front of its harbour and takes the shortest way round the
 * footprints in between. The 3D coasts stay inside the footprint (render/terrain.ts), so what the
 * player sees matches the course and the travel time.
 */

/** Standard island radius in game units (render: ISLAND_RADIUS 5.5 at WORLD_SCALE 0.1). */
export const ISLAND_BASE_RADIUS = 55;
/** Largest growth of an island with plenty of open sea around it. */
export const MAX_ISLAND_GROWTH = 1.6;
/** The coast never reaches beyond this factor of the grown radius (render clamps it there). */
export const COAST_LIMIT = 1.4;
/** Ships keep this much water between them and a footprint. */
export const SEA_CLEARANCE = 14;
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
  return 1 + Math.min(limit - 1, Math.max(0, (nearest / 10 - 20) / 13));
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

/** Shortest way from a to b around the circles (A* over waypoints in rings round them). */
function around(a: Position, b: Position, circles: readonly Circle[]): Position[] {
  if (clear(a, b, circles)) return [a, b];
  const nodes: Position[] = [a, b];
  for (const c of circles) {
    const ring = (c.r + SEA_CLEARANCE) * RING_FACTOR;
    for (const [ux, uy] of DIRECTIONS) {
      const p = { x: c.x + ux * ring, y: c.y + uy * ring };
      if (circles.every((o) => (p.x - o.x) ** 2 + (p.y - o.y) ** 2 >= o.r * o.r)) nodes.push(p);
    }
  }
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
      const s = (best[i] as number) + dist(nodes[i] as Position, goal);
      if (s < score) {
        score = s;
        current = i;
      }
    }
    if (current === -1) return [a, b]; // no way round: sail straight as before
    if (current === 1) break;
    done[current] = true;
    const from = nodes[current] as Position;
    for (let i = 0; i < n; i++) {
      if (done[i] || i === current) continue;
      const to = nodes[i] as Position;
      const cost = (best[current] as number) + dist(from, to);
      if (cost >= (best[i] as number)) continue;
      if (!clear(from, to, circles)) continue;
      best[i] = cost;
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
  const key = `${worldKey(state)}|${from.x},${from.y},${fromIslandId}|${to.x},${to.y},${toIslandId}`;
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
    fromIsland && toIsland && fromIsland.id === toIsland.id ? [start] : around(start, end, circles);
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

/** Point a fraction `t` (0–1) of the way along the path, with the index of its segment. */
export function alongPath(
  path: readonly Position[],
  t: number,
): { position: Position; segment: number } {
  const first = path[0] ?? { x: 0, y: 0 };
  if (path.length < 2) return { position: first, segment: 0 };
  let left = pathLength(path) * Math.max(0, Math.min(1, t));
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1] as Position;
    const b = path[i] as Position;
    const d = dist(a, b);
    if (left <= d || i === path.length - 1) {
      const k = d > 0 ? Math.min(1, left / d) : 1;
      return { position: { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k }, segment: i - 1 };
    }
    left -= d;
  }
  return { position: path[path.length - 1] as Position, segment: path.length - 2 };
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
