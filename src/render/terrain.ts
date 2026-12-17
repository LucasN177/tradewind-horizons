import { BufferAttribute, BufferGeometry, Color } from 'three';
import { CANAL_OFFSET, COAST_LIMIT } from '../core/index.ts';
import type { IslandStyle } from './islandStyle.ts';
import { decorationRandom, GROUND_Y, ISLAND_RADIUS, WORLD_SCALE } from './layout.ts';

/**
 * Island relief in local coordinates (harbour at +z): a flat plateau for the buildings and
 * the harbour, a beach, a sand shelf under the water and, at the back, hills or mountains.
 * Pure functions so decorations can stand on the ground and tests can check the layout.
 */

/** Plateau edge relative to the coast: buildings and the harbour stand inside it. */
export const PLATEAU = 0.74;
/** Height of the beach where the plateau slope ends. */
const BEACH_TOP = 0.38;
/** The sand shelf reaches this far (relative to the coast) and this deep. */
const SHELF = 1.5;
const SHELF_DEPTH = -1.1;
/** Outermost ring of the terrain mesh (relative to the coast), deep under the water. */
export const SKIRT = 2.4;
const SKIRT_DEPTH = -1.8;

/** The canal's centre line (local x, times the side), its water and the top of its banks. */
export const CANAL_X = CANAL_OFFSET * WORLD_SCALE;
export const CANAL_WATER = 0.55;
export const CANAL_BANK = 1.05;
const CANAL_FLOOR = -0.8;
/** Bank slope: from the canal floor up to the plateau over the bank, steeper cuts through hills. */
const CANAL_SLOPE = (GROUND_Y - CANAL_FLOOR) / (CANAL_BANK - CANAL_WATER);

/** Distance from the canal's centre line (Infinity on islands without a canal). */
export function canalDistance(style: IslandStyle, x: number): number {
  return style.canal === 0 ? Infinity : Math.abs(x - style.canal * CANAL_X);
}

/** Whether a point lies in the canal or on its banks, plus a margin. */
export function inCanal(shape: TerrainShape, x: number, margin = 0): boolean {
  return canalDistance(shape.style, x) < CANAL_BANK + margin;
}

/** Beyond the canal, seen from the town: no plots or paths there (there is no bridge). */
export function beyondCanal(shape: TerrainShape, x: number): boolean {
  return shape.style.canal !== 0 && x * shape.style.canal > CANAL_X;
}

export interface Bump {
  x: number;
  z: number;
  radius: number;
  height: number;
  /** Mountain peak (pointed, rugged) instead of a rounded hill. */
  sharp: boolean;
}

export interface Pond {
  x: number;
  z: number;
  radius: number;
}

export interface TerrainShape {
  style: IslandStyle;
  bumps: Bump[];
  pond: Pond | null;
  /** Noise offset so no two islands share the same ground pattern. */
  offset: number;
}

const smooth = (a: number, b: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Angle around the island: 0 = harbour (+z), ±π = back. */
export function islandAngle(x: number, z: number): number {
  return Math.atan2(x, z);
}

/** Shortest difference between two angles. */
function angleDelta(a: number, b: number): number {
  let d = (a - b) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

/** Smooth minimum: pulls long capes back inside the footprint without a visible kink. */
function softMin(a: number, b: number, k: number): number {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - (h * h * k) / 4;
}

/** Smooth maximum: keeps the coast clear of the building ring without a visible kink. */
function softMax(a: number, b: number, k: number): number {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.max(a, b) + (h * h * k) / 4;
}

/**
 * Coast distance from the centre in direction `angle`: lobes, peninsulas, bays and an
 * elongation; calm and round around the harbour, grown by the island's scale at the back.
 */
export function coastRadius(style: IslandStyle, angle: number): number {
  const [l0, l1, l2] = style.lobes;
  const [a0, a1, a2] = style.amplitudes;
  const p = style.phase;
  const wobble =
    a0 * Math.sin(angle * l0 + p) +
    a1 * Math.sin(angle * l1 + p * 2) +
    a2 * Math.sin(angle * l2 + p * 3) +
    0.018 * Math.sin(angle * 17 + p * 5) +
    0.012 * Math.sin(angle * 23 - p * 3);
  let shape = style.stretch * Math.cos(angle - style.stretchAxis) ** 2 - style.stretch * 0.35;
  for (const cape of style.capes) {
    const d = angleDelta(angle, cape.angle) / cape.width;
    shape += cape.amount * Math.exp(-d * d);
  }
  const front = smooth(0.35, 1.1, Math.abs(angle));
  const back = smooth(0.5, 1.7, Math.abs(angle));
  const factor = 1 + wobble * (0.25 + 0.75 * front) + shape * front;
  const grown = factor * (1 + (style.scale - 1) * back);
  // Never past the footprint ships sail round (core/systems/seaPaths.ts).
  const capped = softMin(grown, COAST_LIMIT * style.scale - 0.02, 0.12);
  return ISLAND_RADIUS * softMax(capped, 0.8, 0.12);
}

function hash(x: number, z: number): number {
  const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

/** Smooth value noise in [0, 1]. */
export function noise(x: number, z: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);
  const a = hash(ix, iz);
  const b = hash(ix + 1, iz);
  const c = hash(ix, iz + 1);
  const d = hash(ix + 1, iz + 1);
  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}

function fbm(x: number, z: number): number {
  return (
    noise(x, z) * 0.55 + noise(x * 2.1 + 5.2, z * 2.1 - 1.7) * 0.3 + noise(x * 4.3, z * 4.3) * 0.15
  );
}

/** Back-and-sides spot at `inner`–`outer` of the way to the coast, away from the harbour. */
function backSpot(
  style: IslandStyle,
  random: () => number,
  inner: number,
  outer: number,
  spread = 1.5,
) {
  const angle = Math.PI + (random() - 0.5) * 2 * spread;
  const r = coastRadius(style, angle) * (inner + random() * (outer - inner));
  return { x: Math.sin(angle) * r, z: Math.cos(angle) * r };
}

export function terrainShape(style: IslandStyle, seed: number): TerrainShape {
  const random = decorationRandom(seed ^ 0x2c1b3c6d);
  const bumps: Bump[] = [];
  const add = (
    count: number,
    inner: number,
    outer: number,
    size: [number, number],
    height: [number, number],
    sharp: boolean,
  ) => {
    for (let i = 0; i < count; i++) {
      const spot = backSpot(style, random, inner, outer);
      bumps.push({
        ...spot,
        radius: (size[0] + random() * (size[1] - size[0])) * Math.sqrt(style.scale),
        height: (height[0] + random() * (height[1] - height[0])) * (0.85 + 0.25 * style.scale),
        sharp,
      });
    }
  };
  switch (style.biome) {
    case 'rocky':
      add(
        2 + Math.floor(random() * 2) + (style.scale > 1.3 ? 1 : 0),
        0.62,
        0.82,
        [2.0, 2.8],
        [2.6, 4.2],
        true,
      );
      add(2, 0.5, 0.78, [1.6, 2.2], [0.6, 1.1], false);
      break;
    case 'forest':
      add(
        1 + Math.floor(random() * 2) + (style.scale > 1.3 ? 1 : 0),
        0.6,
        0.8,
        [2.4, 3.2],
        [1.2, 2.0],
        false,
      );
      add(1, 0.5, 0.72, [1.6, 2.2], [0.5, 0.9], false);
      break;
    case 'meadow':
      add(
        2 + Math.floor(random() * 2) + (style.scale > 1.3 ? 1 : 0),
        0.55,
        0.8,
        [1.8, 2.6],
        [0.45, 1.0],
        false,
      );
      break;
    case 'atoll':
      add(1 + Math.floor(random() * 2), 0.5, 0.7, [1.4, 2.0], [0.25, 0.5], false);
      break;
  }
  let pond: Pond | null = null;
  if (style.pond) {
    // Beside the village, clear of the building ring and on the plateau; away from a canal.
    const flip = random() < 0.5 ? -1 : 1;
    const side = style.canal !== 0 ? -style.canal : flip;
    const angle = side * (1.05 + random() * 0.15);
    const radius = 0.6 + random() * 0.2;
    const r = Math.min(ISLAND_RADIUS * 0.55, coastRadius(style, angle) * PLATEAU - radius * 1.3);
    pond = { x: Math.sin(angle) * r, z: Math.cos(angle) * r, radius };
  }
  return { style, bumps, pond, offset: random() * 100 };
}

/**
 * Where the island's storage stands: beside the way up from the harbour, on the side away from
 * the pond, on level ground. Turned a little towards the way.
 */
export function storageSpot(shape: TerrainShape): { x: number; z: number; turn: number } {
  const side = shape.pond && shape.pond.x < 0 ? 1 : -1;
  return { x: side * 1.2, z: 1.35, turn: -side * 0.3 };
}

/** The market square: in the middle of the island, where the way from the harbour ends. */
export const MARKET_SPOT = { x: 0, z: -0.3 } as const;

/** Relief on top of the plateau; zero around the buildings and the harbour. */
function relief(shape: TerrainShape, x: number, z: number, r: number, t: number): number {
  if (shape.bumps.length === 0) return 0;
  const mask =
    smooth(0.52 * ISLAND_RADIUS, 0.68 * ISLAND_RADIUS, r) *
    smooth(0.55, 1.25, Math.abs(islandAngle(x, z))) *
    (1 - smooth(0.9, 1.08, t));
  if (mask <= 0) return 0;
  let h = 0;
  for (const b of shape.bumps) {
    const d = Math.hypot(x - b.x, z - b.z) / b.radius;
    if (d >= 1) continue;
    if (b.sharp) {
      const rugged = 0.75 + 0.5 * fbm(x * 1.3 + shape.offset, z * 1.3);
      h = Math.max(h, b.height * Math.pow(1 - d, 1.5) * rugged);
    } else {
      const s = 1 - d * d;
      h += b.height * s * s;
    }
  }
  return h * mask;
}

/** Ground height at a local point. */
export function terrainHeight(shape: TerrainShape, x: number, z: number): number {
  const r = Math.hypot(x, z);
  const coast = coastRadius(shape.style, islandAngle(x, z));
  const t = r / coast;
  let h: number;
  if (t <= PLATEAU) h = GROUND_Y;
  else if (t <= 0.9) h = GROUND_Y + (BEACH_TOP - GROUND_Y) * smooth(PLATEAU, 0.9, t);
  else if (t <= 1) h = BEACH_TOP * (1 - (t - 0.9) / 0.1);
  else if (t <= SHELF) h = SHELF_DEPTH * smooth(1, SHELF, t);
  else h = SHELF_DEPTH + (SKIRT_DEPTH - SHELF_DEPTH) * smooth(SHELF, SKIRT, t);
  // Gentle ground waves on the beach and the shelf; the plateau stays level.
  if (t > PLATEAU)
    h += (fbm(x * 0.8 + shape.offset, z * 0.8) - 0.5) * 0.12 * smooth(PLATEAU, 0.95, t);
  h += relief(shape, x, z, r, t);
  if (shape.pond) {
    const d = Math.hypot(x - shape.pond.x, z - shape.pond.z) / shape.pond.radius;
    if (d < 1.3) h = Math.min(h, GROUND_Y - 0.28 * (1 - smooth(0.6, 1.3, d)));
  }
  // The canal: a straight cut with steep banks, through hills as well.
  const canal = canalDistance(shape.style, x);
  if (canal < 4) h = Math.min(h, CANAL_FLOOR + Math.max(0, canal - CANAL_WATER) * CANAL_SLOPE);
  return h;
}

/** Water surface of the pond (a little below the plateau). */
export const POND_LEVEL = GROUND_Y - 0.1;

export interface GroundPalette {
  sand: Color;
  wetSand: Color;
  seabed: Color;
  grass: Color;
  grassDark: Color;
  grassDry: Color;
  rock: Color;
  rockLight: Color;
  snow: Color;
}

export function groundPalette(style: IslandStyle, tint: (hex: string) => Color): GroundPalette {
  const grass = tint(style.grass);
  return {
    sand: tint(style.sand),
    wetSand: tint(style.sand).multiplyScalar(0.78),
    seabed: tint('#b9ab7f'),
    grass,
    grassDark: grass.clone().lerp(new Color('#2d5a2c'), style.biome === 'forest' ? 0.55 : 0.35),
    grassDry: grass.clone().lerp(new Color('#c9b762'), 0.35),
    rock: tint('#857d70'),
    rockLight: tint('#a8a091'),
    snow: tint('#eeede8'),
  };
}

const scratch = new Color();

/** Ground colour from height, slope (normal's y) and a little noise. */
export function groundColor(
  shape: TerrainShape,
  colors: GroundPalette,
  x: number,
  z: number,
  h: number,
  up: number,
  out: Color,
): Color {
  const r = Math.hypot(x, z);
  const t = r / coastRadius(shape.style, islandAngle(x, z));
  const n = fbm(x * 0.7 + shape.offset, z * 0.7 - shape.offset);
  const fine = noise(x * 3.1 - shape.offset, z * 3.1);

  // Grass with dark and dry patches.
  out.copy(colors.grass).lerp(colors.grassDark, smooth(0.45, 0.75, n) * 0.8);
  out.lerp(colors.grassDry, smooth(0.6, 0.9, fine) * 0.5);
  // Hills get darker (wooded) towards the top.
  out.lerp(colors.grassDark, smooth(GROUND_Y + 0.4, GROUND_Y + 1.6, h) * 0.5);

  // Bare rock on steep slopes and high up, light rock and snow on the summits.
  const rocky = shape.style.biome === 'rocky';
  const steep = 1 - smooth(0.62, 0.86, up);
  const high = rocky ? smooth(1.6, 2.4, h) : 0;
  scratch.copy(colors.rock).lerp(colors.rockLight, fine);
  out.lerp(scratch, Math.min(1, steep + high));
  if (rocky) out.lerp(colors.snow, smooth(3.0, 3.6, h + fine * 0.3));

  // Beach, wet sand at the water line, sea bed below.
  const beach = Math.max(
    smooth(shape.style.grassRatio + 0.02, shape.style.grassRatio + 0.1, t),
    1 - smooth(0.25, 0.42, h),
  );
  scratch.copy(colors.sand).lerp(colors.wetSand, 1 - smooth(-0.02, 0.12, h));
  out.lerp(scratch, beach * (1 - steep * 0.6));
  if (h < -0.05) out.copy(colors.wetSand).lerp(colors.seabed, smooth(-0.05, -0.8, h));

  // Pond bank.
  if (shape.pond) {
    const d = Math.hypot(x - shape.pond.x, z - shape.pond.z) / shape.pond.radius;
    out.lerp(colors.grassDark, 1 - smooth(0.9, 1.4, d));
  }
  return out;
}

/**
 * Polar terrain mesh: rings follow the coastline, so the beach and the water line are crisp;
 * smooth normals and vertex colours.
 */
export function terrainGeometry(
  shape: TerrainShape,
  colors: GroundPalette,
  segments: number,
): BufferGeometry {
  // Ring positions relative to the coast: coarse inland, fine around the beach. A canal needs a
  // finer mesh so its banks stay straight.
  const canal = shape.style.canal !== 0;
  if (canal) segments = Math.max(segments, 240);
  const rings: number[] = [];
  for (let t = 0.08; t < 0.7; t += canal ? 0.03 : 0.08) rings.push(t);
  for (let t = 0.7; t < 1.2; t += 0.035) rings.push(t);
  rings.push(1.28, 1.38, SHELF, 1.75, 2.05, SKIRT);

  const positions: number[] = [0, GROUND_Y, 0];
  for (const t of rings) {
    for (let s = 0; s < segments; s++) {
      const angle = (s / segments) * Math.PI * 2 - Math.PI;
      const r = coastRadius(shape.style, angle) * t;
      const x = Math.sin(angle) * r;
      const z = Math.cos(angle) * r;
      positions.push(x, terrainHeight(shape, x, z), z);
    }
  }
  // Floor ring well beyond the shallow water of even the biggest island.
  rings.push(0);
  const floor =
    Math.max(
      ...Array.from({ length: segments }, (_, s) =>
        coastRadius(shape.style, (s / segments) * Math.PI * 2 - Math.PI),
      ),
    ) *
      SKIRT +
    2;
  for (let s = 0; s < segments; s++) {
    const angle = (s / segments) * Math.PI * 2 - Math.PI;
    positions.push(Math.sin(angle) * floor, SKIRT_DEPTH - 0.3, Math.cos(angle) * floor);
  }
  const index: number[] = [];
  for (let s = 0; s < segments; s++) index.push(0, 1 + s, 1 + ((s + 1) % segments));
  for (let k = 0; k < rings.length - 1; k++) {
    const a = 1 + k * segments;
    const b = a + segments;
    for (let s = 0; s < segments; s++) {
      const s1 = (s + 1) % segments;
      index.push(a + s, b + s, b + s1, a + s, b + s1, a + s1);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();

  const normal = geometry.getAttribute('normal');
  const count = positions.length / 3;
  const colorArray = new Float32Array(count * 3);
  const color = new Color();
  for (let i = 0; i < count; i++) {
    groundColor(
      shape,
      colors,
      positions[i * 3] ?? 0,
      positions[i * 3 + 2] ?? 0,
      positions[i * 3 + 1] ?? 0,
      normal.getY(i),
      color,
    ).toArray(colorArray, i * 3);
  }
  geometry.setAttribute('color', new BufferAttribute(colorArray, 3));
  return geometry;
}

/** Slope at a point (1 = level): decorations avoid cliffs. */
export function terrainUp(shape: TerrainShape, x: number, z: number): number {
  const e = 0.15;
  const dx = terrainHeight(shape, x + e, z) - terrainHeight(shape, x - e, z);
  const dz = terrainHeight(shape, x, z + e) - terrainHeight(shape, x, z - e);
  return (2 * e) / Math.hypot(dx, 2 * e, dz);
}

/**
 * Strip along the water line for the surf: from the wet beach out onto the water.
 * `aEdge` runs from 0 (beach) to 1 (sea), `aAngle` around the island.
 */
export function surfGeometry(
  shape: TerrainShape,
  segments: number,
  waterLevel: number,
): BufferGeometry {
  const rings = [0.95, 0.985, 1.02, 1.07, 1.14];
  const positions: number[] = [];
  const edge: number[] = [];
  const angles: number[] = [];
  for (let k = 0; k < rings.length; k++) {
    const t = rings[k] ?? 1;
    for (let s = 0; s <= segments; s++) {
      const angle = (s / segments) * Math.PI * 2 - Math.PI;
      const r = coastRadius(shape.style, angle) * t;
      const x = Math.sin(angle) * r;
      const z = Math.cos(angle) * r;
      // No surf across the canal mouth: the strip dips under the water there.
      const ground = Math.max(terrainHeight(shape, x, z), waterLevel);
      positions.push(x, (inCanal(shape, x, 0.1) ? waterLevel - 0.4 : ground) + 0.015, z);
      edge.push(k / (rings.length - 1));
      angles.push(angle);
    }
  }
  const index: number[] = [];
  const row = segments + 1;
  for (let k = 0; k < rings.length - 1; k++) {
    for (let s = 0; s < segments; s++) {
      const a = k * row + s;
      const b = a + row;
      index.push(a, b, b + 1, a, b + 1, a + 1);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute('aEdge', new BufferAttribute(new Float32Array(edge), 1));
  geometry.setAttribute('aAngle', new BufferAttribute(new Float32Array(angles), 1));
  geometry.setIndex(index);
  return geometry;
}

/** Flat band following the coast between `inner` and `outer` (relative to the coast). */
export function outlineGeometry(
  shape: TerrainShape,
  segments: number,
  inner: number,
  outer: number,
  y: number,
): BufferGeometry {
  const positions: number[] = [];
  for (let s = 0; s <= segments; s++) {
    const angle = (s / segments) * Math.PI * 2 - Math.PI;
    const coast = coastRadius(shape.style, angle);
    for (const t of [inner, outer])
      positions.push(Math.sin(angle) * coast * t, y, Math.cos(angle) * coast * t);
  }
  const index: number[] = [];
  for (let s = 0; s < segments; s++) {
    const a = s * 2;
    index.push(a, a + 1, a + 3, a, a + 3, a + 2);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
  geometry.setIndex(index);
  return geometry;
}
