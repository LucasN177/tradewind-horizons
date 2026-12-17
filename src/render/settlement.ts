import { decorationRandom, GROUND_Y, ISLAND_RADIUS, PORT_DISTANCE, type Vec2 } from './layout.ts';
import {
  beyondCanal,
  coastRadius,
  inCanal,
  islandAngle,
  MARKET_SPOT,
  PLATEAU,
  storageSpot,
  terrainHeight,
  terrainUp,
  type TerrainShape,
} from './terrain.ts';
import type { HouseVariant } from './villageHouses.ts';

/**
 * The island's settlement in local coordinates (harbour at +z): village houses, plots for the
 * production buildings and the paths between them. Pure and deterministic per island seed, so
 * the scene, the decoration and tests all agree; a plot never depends on later plots, so new
 * buildings get new plots while the existing ones stay where they are.
 */

export interface Spot {
  x: number;
  z: number;
  y: number;
}

export interface VillageHouse extends Spot {
  turn: number;
  variant: HouseVariant;
  wall: string;
  roof: string;
  scale: number;
}

/** Production buildings are drawn at this size (model footprint about 1.15 at scale 1). */
export const BUILDING_SCALE = 1.1;
/** Half the model footprint per unit of scale: two buildings overlap below the sum of these. */
export const FOOTPRINT_HALF = 0.575;
/** Room a building needs around its centre, yard included. */
export const BUILDING_RADIUS = 0.72;
/** Village houses are about this wide from their centre. */
const HOUSE_RADIUS = 0.55;
/** Width of the main road (harbour, storage, market) and of the paths to the buildings. */
export const ROAD_WIDTH = 0.42;
export const PATH_WIDTH = 0.26;

export interface Plot extends Spot {
  /** Rotation around the vertical axis: the building's front (+z) faces its path. */
  heading: number;
  /** Drawing scale: BUILDING_SCALE, a little less for late plots squeezed onto a full island. */
  scale: number;
  /** Where the path leaves the building. */
  door: Vec2;
  /** Path from the door to the network, door first. */
  path: Vec2[];
  /** Plot whose path this one joins; -1 for the main road. */
  parent: number;
}

export interface Settlement {
  /** Main roads: harbour → market, and the storage's branch. */
  roads: Vec2[][];
  plots: Plot[];
}

const WALLS = ['#efe4cc', '#e6d6b4', '#f3ede0', '#d9c39a', '#cfe0e6', '#f0d9a8'];
const ROOFS = ['#a6462f', '#8f3f2c', '#6f5a48', '#3f5f7a', '#b2573a'];

/** Ground the storage and the market square keep clear (at their largest). */
function reservedGround(shape: TerrainShape): Spot[] {
  const taken: Spot[] = [];
  const store = storageSpot(shape);
  for (let dx = -1.2; dx <= 1.2; dx += 0.4)
    for (const dz of [-0.8, -0.4, 0, 0.4, 0.8]) {
      const x = store.x + dx;
      const z = store.z + dz;
      taken.push({ x, z, y: terrainHeight(shape, x, z) });
    }
  for (let dx = -0.9; dx <= 0.9; dx += 0.3)
    for (let dz = -0.8; dz <= 0.8; dz += 0.4) {
      const x = MARKET_SPOT.x + dx;
      const z = MARKET_SPOT.z + dz;
      taken.push({ x, z, y: terrainHeight(shape, x, z) });
    }
  return taken;
}

/**
 * Village houses on both sides of the harbour, drawn from `random` (the decoration stream, which
 * they use first). Returns the houses and the ground they and the storage and market take.
 */
export function villagePlan(
  shape: TerrainShape,
  random: () => number,
): { houses: VillageHouse[]; taken: Spot[] } {
  const style = shape.style;
  const taken = reservedGround(shape);
  const houses: VillageHouse[] = [];
  const count = 3 + Math.floor(random() * 3);
  // A few tries per house: spots on slopes, by the pond or the store are skipped.
  for (let i = 0, built = 0; i < count * 4 && built < count; i++) {
    const side = i % 2 === 0 ? 1 : -1;
    const angle = side * (0.75 + random() * 0.75);
    const r = ISLAND_RADIUS * (0.45 + random() * 0.22);
    const x = Math.sin(angle) * r;
    const z = Math.cos(angle) * r;
    if (taken.some((s) => Math.hypot(s.x - x, s.z - z) < 0.95)) continue;
    if (inCanal(shape, x, 0.7) || beyondCanal(shape, x)) continue;
    if (shape.pond && Math.hypot(x - shape.pond.x, z - shape.pond.z) < shape.pond.radius + 0.6)
      continue;
    const y = terrainHeight(shape, x, z);
    if (terrainUp(shape, x, z) < 0.92) continue;
    taken.push({ x, z, y });
    built += 1;
    // Houses face mostly towards the harbour (and the camera); fishers' huts and barns by biome.
    const turn = Math.atan2(x, z) * 0.35 + (random() - 0.5) * 0.5;
    const pick = random();
    const variant: HouseVariant =
      pick < 0.3
        ? 'cottage'
        : pick < 0.5
          ? 'timbered'
          : pick < 0.68
            ? 'townhouse'
            : pick < 0.86
              ? style.biome === 'atoll' || style.biome === 'rocky'
                ? 'fisher'
                : 'barn'
              : 'fisher';
    const wall = WALLS[Math.floor(random() * WALLS.length)] ?? '#efe4cc';
    const roof = ROOFS[Math.floor(random() * ROOFS.length)] ?? '#a6462f';
    houses.push({ x, z, y, turn, variant, wall, roof, scale: 1.15 + random() * 0.15 });
  }
  return { houses, taken };
}

/** Where the walkway of the harbour meets the land. */
const HARBOUR_LANDING: Vec2 = { x: 0, z: PORT_DISTANCE - 1.45 };
/** Where the main road reaches the market square. */
const MARKET_ENTRY: Vec2 = { x: MARKET_SPOT.x, z: MARKET_SPOT.z + 1.05 };

/** The storage's footprint (at its largest, turned a little) as a circle. */
function storeCircle(shape: TerrainShape): { x: number; z: number; r: number } {
  const store = storageSpot(shape);
  return { x: store.x, z: store.z + 0.05, r: 1.1 };
}

function storeDoor(shape: TerrainShape): Vec2 {
  const store = storageSpot(shape);
  return { x: store.x + Math.sin(store.turn) * 1.05, z: store.z + Math.cos(store.turn) * 1.05 };
}

/**
 * A natural path from `a` to `b`: a cubic curve that leaves `a` along `dir`, bends sideways by
 * `bend` (fraction of the length) and wavers a little; sampled every ~0.2 scene units.
 */
export function curvedPath(a: Vec2, b: Vec2, dir: Vec2 | null, bend: number, phase: number) {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const length = Math.hypot(dx, dz);
  if (length < 1e-6) return [a, b];
  const ux = dx / length;
  const uz = dz / length;
  const nx = -uz;
  const nz = ux;
  const out = dir ?? { x: ux, z: uz };
  const c1 = { x: a.x + out.x * length * 0.4, z: a.z + out.z * length * 0.4 };
  const c2 = {
    x: b.x - dx * 0.35 + nx * bend * length,
    z: b.z - dz * 0.35 + nz * bend * length,
  };
  const steps = Math.max(2, Math.ceil(length / 0.2));
  const points: Vec2[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const s = 1 - t;
    const w0 = s * s * s;
    const w1 = 3 * s * s * t;
    const w2 = 3 * s * t * t;
    const w3 = t * t * t;
    // A gentle waver along the way, none at the ends.
    const waver = Math.sin(t * Math.PI * 2.2 + phase) * Math.sin(t * Math.PI) * 0.05 * length;
    points.push({
      x: w0 * a.x + w1 * c1.x + w2 * c2.x + w3 * b.x + nx * waver * 0.4,
      z: w0 * a.z + w1 * c1.z + w2 * c2.z + w3 * b.z + nz * waver * 0.4,
    });
  }
  // Exactly on the ends, so the path joins the network point it was drawn to.
  points[0] = { x: a.x, z: a.z };
  points[steps] = { x: b.x, z: b.z };
  return points;
}

/**
 * Placement rules from strict to loose: room around the building (share of BUILDING_RADIUS),
 * level ground only, how far the footprint must stay on the plateau, how much the ground may
 * rise under it and the gap kept to roads and paths.
 */
const TIERS = [
  { spacing: 1, level: true, reach: 1, rise: 0.12, road: 0.24, scale: BUILDING_SCALE },
  { spacing: 0.85, level: true, reach: 1, rise: 0.12, road: 0.24, scale: BUILDING_SCALE },
  { spacing: 0.7, level: false, reach: 0.9, rise: 0.22, road: 0.15, scale: BUILDING_SCALE },
  { spacing: 0.6, level: false, reach: 0.8, rise: 0.3, road: 0.06, scale: 1 },
  { spacing: 0.45, level: false, reach: 0.7, rise: 0.3, road: 0.02, scale: 0.85 },
] as const;

interface NetworkPoint extends Vec2 {
  /** -1 for the main roads, otherwise the plot whose path it belongs to. */
  owner: number;
}

function nearest(network: readonly NetworkPoint[], x: number, z: number) {
  let best: NetworkPoint = network[0] ?? { x: 0, z: 0, owner: -1 };
  let distance = Infinity;
  for (const p of network) {
    const d = Math.hypot(p.x - x, p.z - z);
    if (d < distance) {
      distance = d;
      best = p;
    }
  }
  return { point: best, distance };
}

/** Relative position on the island: 0 = centre, 1 = coast. */
function coastFraction(shape: TerrainShape, x: number, z: number): number {
  return Math.hypot(x, z) / coastRadius(shape.style, islandAngle(x, z));
}

class Planner {
  readonly houses: VillageHouse[];
  readonly store: { x: number; z: number; r: number };
  readonly network: NetworkPoint[] = [];
  readonly roads: Vec2[][] = [];
  readonly plots: Plot[] = [];
  readonly shape: TerrainShape;
  readonly seed: number;

  constructor(shape: TerrainShape, seed: number) {
    this.shape = shape;
    this.seed = seed;
    this.houses = villagePlan(shape, decorationRandom(seed)).houses;
    this.store = storeCircle(shape);
    this.layRoads();
  }

  /** How badly a path runs through things: houses, the store, the market, buildings, water. */
  private pathCost(points: readonly Vec2[], own: number, road: boolean): number {
    let cost = 0;
    const pond = this.shape.pond;
    for (let i = 1; i < points.length - 1; i++) {
      const p = points[i] as Vec2;
      for (const h of this.houses)
        if (Math.hypot(p.x - h.x, p.z - h.z) < HOUSE_RADIUS + 0.2) cost += 1;
      if (Math.hypot(p.x - this.store.x, p.z - this.store.z) < this.store.r) cost += 1;
      if (Math.hypot(p.x - MARKET_SPOT.x, p.z - MARKET_SPOT.z) < 0.9) cost += 1;
      if (pond && Math.hypot(p.x - pond.x, p.z - pond.z) < pond.radius * 1.3 + 0.15) cost += 2;
      for (let k = 0; k < this.plots.length; k++) {
        if (k === own) continue;
        const plot = this.plots[k] as Plot;
        if (Math.hypot(p.x - plot.x, p.z - plot.z) < BUILDING_RADIUS + 0.1) cost += 1.5;
      }
      if (!road && coastFraction(this.shape, p.x, p.z) > PLATEAU) cost += 2;
      if (inCanal(this.shape, p.x, 0.1)) cost += 3;
      if (terrainUp(this.shape, p.x, p.z) < 0.85) cost += 1;
    }
    return cost;
  }

  /** The least obstructed of a few bends; ties keep the earlier (calmer) one. */
  private bestPath(
    a: Vec2,
    b: Vec2,
    dir: Vec2 | null,
    random: () => number,
    own: number,
    road: boolean,
  ): Vec2[] {
    const sign = random() < 0.5 ? -1 : 1;
    const phase = random() * Math.PI * 2;
    const lean = 0.08 + random() * 0.12;
    let best: Vec2[] = [];
    let bestCost = Infinity;
    for (const bend of [lean, -lean, 0.3, -0.3, 0.5, -0.5]) {
      const points = curvedPath(a, b, dir, bend * sign, phase);
      const cost = this.pathCost(points, own, road);
      if (cost < bestCost - 1e-9) {
        best = points;
        bestCost = cost;
      }
    }
    return best;
  }

  private join(points: readonly Vec2[], owner: number): void {
    for (const p of points) this.network.push({ x: p.x, z: p.z, owner });
  }

  private layRoads(): void {
    const random = decorationRandom((this.seed ^ 0x7f4a7c15) >>> 0);
    const store = storageSpot(this.shape);
    // The main road swings away from the store on its way up from the harbour.
    const via: Vec2 = { x: -Math.sign(store.x || 1) * 0.35, z: (HARBOUR_LANDING.z + 1.4) / 2 };
    const lower = this.bestPath(HARBOUR_LANDING, via, { x: 0, z: -1 }, random, -1, true);
    const upper = this.bestPath(via, MARKET_ENTRY, null, random, -1, true);
    const main = [...lower, ...upper.slice(1)];
    this.roads.push(main);
    this.join(main, -1);
    const door = storeDoor(this.shape);
    const target = nearest(this.network, door.x, door.z).point;
    const branch = curvedPath(door, target, null, 0.15, random() * 6);
    this.roads.push(branch);
    this.join(branch, -1);
  }

  /** Lowest and highest ground under a footprint of `radius`; null where it reaches the beach. */
  private ground(x: number, z: number, radius: number): { low: number; high: number } | null {
    let low = Infinity;
    let high = -Infinity;
    for (let k = 0; k <= 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      const px = k === 8 ? x : x + Math.sin(a) * radius;
      const pz = k === 8 ? z : z + Math.cos(a) * radius;
      if (coastFraction(this.shape, px, pz) > PLATEAU - 0.02) return null;
      const h = terrainHeight(this.shape, px, pz);
      low = Math.min(low, h);
      high = Math.max(high, h);
    }
    return { low, high };
  }

  /** Free room around a spot: distance to the nearest building, house, store or market edge. */
  private room(x: number, z: number): number {
    let room = Infinity;
    for (const p of this.plots)
      room = Math.min(room, Math.hypot(x - p.x, z - p.z) - BUILDING_RADIUS);
    for (const h of this.houses) room = Math.min(room, Math.hypot(x - h.x, z - h.z) - HOUSE_RADIUS);
    room = Math.min(room, Math.hypot(x - this.store.x, z - this.store.z) - this.store.r);
    room = Math.min(room, Math.hypot(x - MARKET_SPOT.x, z - MARKET_SPOT.z) - 1.2);
    const pond = this.shape.pond;
    if (pond) room = Math.min(room, Math.hypot(x - pond.x, z - pond.z) - pond.radius * 1.3);
    return room;
  }

  /**
   * Can a building stand here? `relax` (0–3) loosens spacing and slope when the island fills up:
   * first plots get level ground with room around them, late ones squeeze in where they can.
   */
  private fits(x: number, z: number, relax: number): { y: number } | null {
    const shape = this.shape;
    const tier = TIERS[relax] ?? (TIERS[TIERS.length - 1] as (typeof TIERS)[number]);
    // Never closer than the model itself is wide.
    const radius = Math.max(BUILDING_RADIUS * tier.spacing, tier.scale * FOOTPRINT_HALF);
    // Cheap distance checks first: most spots fail them, and sampling the terrain is costly.
    if (Math.abs(x) < 1.3 && z > PORT_DISTANCE - 2.7) return null;
    if (inCanal(shape, x, radius + 0.15) || beyondCanal(shape, x)) return null;
    const pond = shape.pond;
    if (pond && Math.hypot(x - pond.x, z - pond.z) < pond.radius * 1.3 + radius) return null;
    for (const h of this.houses)
      if (Math.hypot(x - h.x, z - h.z) < HOUSE_RADIUS + radius) return null;
    if (Math.hypot(x - this.store.x, z - this.store.z) < this.store.r + radius) return null;
    if (Math.abs(x - MARKET_SPOT.x) < 0.95 + radius && Math.abs(z - MARKET_SPOT.z) < 0.95 + radius)
      return null;
    for (const p of this.plots) {
      const gap = Math.hypot(x - p.x, z - p.z);
      if (gap < BUILDING_RADIUS + radius + 0.12) return null;
      if (gap < (p.scale + tier.scale) * FOOTPRINT_HALF + 0.05) return null;
    }
    if (nearest(this.network, x, z).distance < radius + tier.road) return null;
    if (tier.level && terrainUp(shape, x, z) < 0.95) return null;
    const ground = this.ground(x, z, BUILDING_RADIUS * tier.reach);
    if (!ground) return null;
    // On the plateau's level, at most leaning into the foot of a hill.
    if (Math.abs(ground.low - GROUND_Y) > 0.05 || ground.high - ground.low > tier.rise) return null;
    return { y: ground.low };
  }

  /** Finds the next plot: a few free spots, the one closest to the paths wins (with chance). */
  addPlot(): void {
    const index = this.plots.length;
    const random = decorationRandom((this.seed ^ Math.imul(index + 1, 0x9e3779b1)) >>> 0);
    const sample = () => {
      const angle = random() * Math.PI * 2 - Math.PI;
      const r = coastRadius(this.shape.style, angle) * PLATEAU * Math.sqrt(random());
      return { x: Math.sin(angle) * r, z: Math.cos(angle) * r };
    };
    let chosen: { x: number; z: number; y: number; score: number; scale: number } | null = null;
    for (let relax = 0; relax < TIERS.length && !chosen; relax++) {
      let found = 0;
      for (let tries = 0; tries < 260 && found < 3; tries++) {
        const { x, z } = sample();
        const jitter = random();
        const spot = this.fits(x, z, relax);
        if (!spot) continue;
        found += 1;
        const score = nearest(this.network, x, z).distance * 0.35 + jitter * 2.4;
        const scale = TIERS[relax]?.scale ?? BUILDING_SCALE;
        if (!chosen || score < chosen.score) chosen = { x, z, y: spot.y, score, scale };
      }
    }
    if (!chosen) {
      // A packed island: the spot on land with the most room left.
      for (let tries = 0; tries < 400; tries++) {
        const { x, z } = sample();
        if (Math.abs(x) < 1.3 && z > PORT_DISTANCE - 2.7) continue;
        if (inCanal(this.shape, x, BUILDING_RADIUS * 0.8) || beyondCanal(this.shape, x)) continue;
        const ground = this.ground(x, z, BUILDING_RADIUS * 0.8);
        if (!ground || Math.abs(ground.low - GROUND_Y) > 0.05 || ground.high - ground.low > 0.3)
          continue;
        const score = -this.room(x, z);
        if (!chosen || score < chosen.score) chosen = { x, z, y: ground.low, score, scale: 0.8 };
      }
      chosen ??= { x: 0, z: -ISLAND_RADIUS * 0.45, y: GROUND_Y, score: 0, scale: 0.8 };
    }
    const { x, z, y, scale } = chosen;
    const toward = nearest(this.network, x, z).point;
    const heading = Math.atan2(toward.x - x, toward.z - z);
    const dir = { x: Math.sin(heading), z: Math.cos(heading) };
    const reach = BUILDING_RADIUS * 0.8 * (scale / BUILDING_SCALE);
    const door = { x: x + dir.x * reach, z: z + dir.z * reach };
    const end = nearest(this.network, door.x, door.z).point;
    const path = this.bestPath(door, end, dir, random, index, false);
    this.plots.push({ x, z, y, heading, scale, door, path, parent: end.owner });
    this.join(path.slice(1), index);
  }
}

/**
 * Plans the island's roads and the first `count` building plots. The plots for a count are the
 * start of the plots for any larger count.
 */
export function planSettlement(shape: TerrainShape, seed: number, count: number): Settlement {
  const planner = new Planner(shape, seed);
  for (let i = 0; i < count; i++) planner.addPlot();
  return { roads: planner.roads, plots: planner.plots };
}

/** Creation order of a building id (`building-12` → 12); unknown forms sort last. */
function creationNumber(id: string): number {
  const match = /(\d+)$/.exec(id);
  return match ? Number(match[1]) : Number.MAX_SAFE_INTEGER;
}

/**
 * Gives every building a plot index: buildings keep the plot they had (`previous`), new ones
 * take the lowest free plot, in the order they were built.
 */
export function assignPlots(
  ids: readonly string[],
  previous: ReadonlyMap<string, number> = new Map(),
): Map<string, number> {
  const ordered = [...ids].sort(
    (a, b) => creationNumber(a) - creationNumber(b) || a.localeCompare(b),
  );
  const result = new Map<string, number>();
  const used = new Set<number>();
  for (const id of ordered) {
    const kept = previous.get(id);
    if (kept !== undefined && !used.has(kept)) {
      result.set(id, kept);
      used.add(kept);
    }
  }
  let next = 0;
  for (const id of ordered) {
    if (result.has(id)) continue;
    while (used.has(next)) next += 1;
    result.set(id, next);
    used.add(next);
  }
  return result;
}

/** Paths to draw for the occupied plots: their own and the ones they join, on to the road. */
export function occupiedPaths(settlement: Settlement, occupied: Iterable<number>): Vec2[][] {
  const wanted = new Set<number>();
  for (const start of occupied) {
    let index = start;
    while (index >= 0 && !wanted.has(index)) {
      const plot = settlement.plots[index];
      if (!plot) break;
      wanted.add(index);
      index = plot.parent;
    }
  }
  return [...wanted].sort((a, b) => a - b).map((i) => settlement.plots[i]?.path ?? []);
}
