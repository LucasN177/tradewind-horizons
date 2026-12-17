import { isDiscovered } from '../core/index.ts';
import type { GameState, IslandState, Position, ShipState } from '../core/index.ts';

/** Simulation units → scene units (1 sim unit = 0.1 m in the scene, roughly). */
export const WORLD_SCALE = 0.1;
export const ISLAND_RADIUS = 5.5;
/** Distance from the island centre to the harbour front. */
export const PORT_DISTANCE = ISLAND_RADIUS + 0.6;
/** Spacing between berths along the quay. */
export const BERTH_SPACING = 1.6;
/** How far out ships wait at anchor. */
export const ANCHORAGE_DISTANCE = 4.5;

export interface Vec2 {
  x: number;
  z: number;
}

export interface Placement extends Vec2 {
  /** Rotation around the vertical axis; 0 = bow towards +z. */
  heading: number;
}

export function toWorld(p: Position): Vec2 {
  return { x: p.x * WORLD_SCALE, z: p.y * WORLD_SCALE };
}

/** FNV-1a: stable per-island randomness for decoration (not part of the simulation). */
export function hashString(text: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

/** Small deterministic generator for decoration layouts. */
export function decorationRandom(seed: number): () => number {
  let s = seed || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return (s >>> 0) / 0x1_0000_0000;
  };
}

export function centroid(game: GameState): Vec2 {
  const islands = Object.values(game.islands);
  if (islands.length === 0) return { x: 0, z: 0 };
  let x = 0;
  let z = 0;
  for (const island of islands) {
    const w = toWorld(island.position);
    x += w.x;
    z += w.z;
  }
  return { x: x / islands.length, z: z / islands.length };
}

/** Middle and size of the known islands (fog of war): what the overview camera frames. */
export function knownView(game: GameState): { center: Vec2; extent: number } {
  const points = Object.values(game.islands)
    .filter((i) => isDiscovered(game, i))
    .map((i) => toWorld(i.position));
  if (points.length === 0) return { center: centroid(game), extent: worldExtent(game) };
  const xs = points.map((p) => p.x);
  const zs = points.map((p) => p.z);
  return {
    center: {
      x: (Math.max(...xs) + Math.min(...xs)) / 2,
      z: (Math.max(...zs) + Math.min(...zs)) / 2,
    },
    extent: Math.max(
      Math.max(...xs) - Math.min(...xs),
      Math.max(...zs) - Math.min(...zs),
      2 * ISLAND_RADIUS,
    ),
  };
}

/** Bounding size of all islands in scene units (at least one island diameter). */
export function worldExtent(game: GameState): number {
  const points = Object.values(game.islands).map((i) => toWorld(i.position));
  if (points.length === 0) return 2 * ISLAND_RADIUS;
  const xs = points.map((p) => p.x);
  const zs = points.map((p) => p.z);
  return Math.max(
    Math.max(...xs) - Math.min(...xs),
    Math.max(...zs) - Math.min(...zs),
    2 * ISLAND_RADIUS,
  );
}

/** Largest growth of an island with plenty of open sea around it. */
export const MAX_ISLAND_SCALE = 1.6;

/**
 * How much an island grows at its back and sides: islands close to a neighbour keep the
 * standard size, lonely ones grow up to MAX_ISLAND_SCALE (more for islands with a larger
 * size from the world settings). Decoration only.
 */
export function islandScale(game: GameState, id: string): number {
  const island = game.islands[id];
  if (!island) return 1;
  const here = toWorld(island.position);
  let nearest = Infinity;
  for (const other of Object.values(game.islands)) {
    if (other.id === id) continue;
    const p = toWorld(other.position);
    nearest = Math.min(nearest, Math.hypot(p.x - here.x, p.z - here.z));
  }
  // Bigger islands (world settings) may grow further, smaller ones less.
  const size = island.size ?? 1;
  const limit = 1 + (MAX_ISLAND_SCALE - 1) * size ** 1.6;
  if (!Number.isFinite(nearest)) return limit;
  // Grown back and sides of both neighbours must still leave open water between them.
  return 1 + Math.min(limit - 1, Math.max(0, (nearest - 20) / 13));
}

/** The harbour faces the centre of the archipelago (towards the other islands). */
export function portAngle(island: IslandState, center: Vec2): number {
  const p = toWorld(island.position);
  const dx = center.x - p.x;
  const dz = center.z - p.z;
  if (Math.abs(dx) < 1e-6 && Math.abs(dz) < 1e-6) return 0;
  return Math.atan2(dx, dz);
}

function along(origin: Vec2, angle: number, distance: number, sideways = 0): Vec2 {
  // forward = (sin, cos); right = (cos, -sin)
  return {
    x: origin.x + Math.sin(angle) * distance + Math.cos(angle) * sideways,
    z: origin.z + Math.cos(angle) * distance - Math.sin(angle) * sideways,
  };
}

export function portPoint(island: IslandState, center: Vec2): Vec2 {
  return along(toWorld(island.position), portAngle(island, center), PORT_DISTANCE);
}

/** Sideways offset of berth `index` so that `count` berths are centred on the harbour. */
export function berthOffset(index: number, count: number): number {
  return (index - (count - 1) / 2) * BERTH_SPACING;
}

/** Ships lie alongside the quay, parallel to it. */
export function berthPlacement(
  island: IslandState,
  center: Vec2,
  index: number,
  count: number,
): Placement {
  const angle = portAngle(island, center);
  const p = along(toWorld(island.position), angle, PORT_DISTANCE + 0.55, berthOffset(index, count));
  return { ...p, heading: angle + Math.PI / 2 };
}

/** Waiting ships anchor in a row further out, bow to the harbour. */
export function anchoragePlacement(island: IslandState, center: Vec2, index: number): Placement {
  const angle = portAngle(island, center);
  const row = Math.floor(index / 4);
  const col = index % 4;
  const p = along(
    toWorld(island.position),
    angle,
    PORT_DISTANCE + ANCHORAGE_DISTANCE + row * 1.8,
    (col - 1.5) * 1.8,
  );
  return { ...p, heading: angle + Math.PI };
}

/** A course starting at an island leaves from its harbour front, not its centre. */
function seaPoint(game: GameState, p: Position, center: Vec2): Vec2 {
  const island = Object.values(game.islands).find(
    (i) => i.position.x === p.x && i.position.y === p.y,
  );
  return island ? portPoint(island, center) : toWorld(p);
}

function headingBetween(a: Vec2, b: Vec2): number {
  return Math.atan2(b.x - a.x, b.z - a.z);
}

/**
 * Where a ship should be drawn. Berthed ships get a berth slot (ordered by arrival),
 * every other docked ship waits at the anchorage; sailing ships move between harbour fronts.
 */
export function shipPlacement(
  game: GameState,
  ship: ShipState,
  center: Vec2,
  berths: number,
): Placement {
  const location = ship.location;
  if (location.kind === 'sailing') {
    const from = game.islands[location.fromIslandId];
    const to = game.islands[location.toIslandId];
    if (!from || !to) return { x: 0, z: 0, heading: 0 };
    const a = portPoint(from, center);
    const b = portPoint(to, center);
    const t =
      location.totalTicks > 0 ? Math.min(1, location.elapsedTicks / location.totalTicks) : 1;
    return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, heading: headingBetween(a, b) };
  }

  if (location.kind === 'voyage') {
    const a = seaPoint(game, location.from, center);
    const b = location.toIslandId
      ? (() => {
          const to = game.islands[location.toIslandId];
          return to ? portPoint(to, center) : toWorld(location.to);
        })()
      : toWorld(location.to);
    const t =
      location.totalTicks > 0 ? Math.min(1, location.elapsedTicks / location.totalTicks) : 1;
    return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, heading: headingBetween(a, b) };
  }
  if (location.kind === 'anchored') {
    const p = toWorld(location.position);
    // Bow into the wind of the archipelago: towards its centre, so anchored ships look settled.
    return { ...p, heading: headingBetween(p, center) };
  }

  const island = game.islands[location.islandId];
  if (!island) return { x: 0, z: 0, heading: 0 };
  const here = Object.values(game.ships)
    .filter((s) => s.location.kind === 'docked' && s.location.islandId === island.id)
    .sort((a, b) => a.port.since - b.port.since || a.id.localeCompare(b.id));
  const berthed = here.filter((s) => s.port.status === 'berthed');
  const berthIndex = berthed.findIndex((s) => s.id === ship.id);
  if (berthIndex >= 0)
    return berthPlacement(island, center, berthIndex, Math.max(berths, berthed.length));
  const waiting = here.filter((s) => s.port.status !== 'berthed');
  return anchoragePlacement(
    island,
    center,
    Math.max(
      0,
      waiting.findIndex((s) => s.id === ship.id),
    ),
  );
}

/** Shortest-path angle interpolation. */
export function lerpAngle(from: number, to: number, t: number): number {
  let delta = (to - from) % (2 * Math.PI);
  if (delta > Math.PI) delta -= 2 * Math.PI;
  if (delta < -Math.PI) delta += 2 * Math.PI;
  return from + delta * t;
}

/** Frame-rate independent smoothing factor. */
export function damp(lambda: number, dt: number): number {
  return 1 - Math.exp(-lambda * dt);
}

/** Top of an island's grass plateau: buildings and trees stand here. */
export const GROUND_Y = 0.75;

/** Building slots on the back half of the island (the harbour is at local +z). */
export function buildingSlot(index: number, count: number): [number, number] {
  const angle = Math.PI / 2 + (Math.PI * (index + 0.5)) / Math.max(1, count);
  const radius = ISLAND_RADIUS * 0.45;
  return [Math.sin(angle) * radius, Math.cos(angle) * radius];
}

/** Footprint of a building model at scale 1 (scene units, across). */
const BUILDING_FOOTPRINT = 1.15;

/** Buildings are drawn as large as their slots allow, up to 1.3 times the model size. */
export function buildingScale(count: number): number {
  const spacing = (Math.PI * ISLAND_RADIUS * 0.45) / Math.max(1, count);
  return Math.min(1.3, Math.max(0.8, spacing / BUILDING_FOOTPRINT));
}

/**
 * Camera distance at which a square area of `size` scene units fits on screen,
 * for a vertical field of view in degrees and the viewport's aspect ratio (width / height).
 */
export function fitDistance(size: number, fovDeg: number, aspect: number): number {
  const halfV = Math.tan((fovDeg * Math.PI) / 360);
  const halfH = halfV * aspect;
  return size / 2 / Math.min(halfV, halfH);
}
