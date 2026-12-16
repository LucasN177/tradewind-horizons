import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useState } from 'react';
import {
  BoxGeometry,
  BufferAttribute,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DodecahedronGeometry,
  Euler,
  ExtrudeGeometry,
  IcosahedronGeometry,
  Matrix4,
  MeshStandardMaterial,
  Quaternion,
  Shape,
  Vector3,
  type BufferGeometry,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { WeatherKind } from '../core/index.ts';
import { islandStyle, type IslandStyle } from './islandStyle.ts';
import { decorationRandom, GROUND_Y, ISLAND_RADIUS } from './layout.ts';
import { Surf } from './life.tsx';
import { MarketModel } from './MarketModel.tsx';
import { StorageModel } from './StorageModel.tsx';
import { villageHouse, type HouseVariant } from './villageHouses.ts';
import { palette } from './palette.ts';
import {
  coastRadius,
  groundPalette,
  islandAngle,
  POND_LEVEL,
  MARKET_SPOT,
  outlineGeometry,
  storageSpot,
  surfGeometry,
  terrainGeometry,
  terrainHeight,
  terrainShape,
  terrainUp,
  type TerrainShape,
} from './terrain.ts';

/** The storage is drawn a little larger than the houses, so it reads as the island's store. */
const STORE_SCALE = 1.3;
const MARKET_SCALE = 1.3;

/** Not yet developed islands: colours washed towards grey. */
const MUTED = new Color('#9a9c94');

function tint(hex: string, muted: boolean): Color {
  const color = new Color(hex);
  return muted ? color.lerp(MUTED, 0.45) : color;
}

type V3 = [number, number, number];

/**
 * One decoration part, moved into place and coloured, ready to be merged. `sway` makes the
 * part bend in the wind, the more the higher it reaches above `base`.
 */
function piece(
  source: BufferGeometry,
  color: Color,
  position: V3,
  rotation: V3 = [0, 0, 0],
  scale: V3 = [1, 1, 1],
  sway?: { base: number; amount: number },
): BufferGeometry {
  const geometry = source.index ? source.toNonIndexed() : source.clone();
  geometry.deleteAttribute('uv');
  geometry.clearGroups();
  geometry.applyMatrix4(
    new Matrix4().compose(
      new Vector3(...position),
      new Quaternion().setFromEuler(new Euler(...rotation)),
      new Vector3(...scale),
    ),
  );
  const pos = geometry.getAttribute('position');
  const count = pos.count;
  const colors = new Float32Array(count * 3);
  const bend = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    color.toArray(colors, i * 3);
    if (sway) bend[i] = Math.max(0, pos.getY(i) - sway.base) * sway.amount;
  }
  geometry.setAttribute('color', new BufferAttribute(colors, 3));
  geometry.setAttribute('aSway', new BufferAttribute(bend, 1));
  return geometry;
}

/** A ready-made vertex-coloured model, moved into place for merging (it does not sway). */
function placed(
  source: BufferGeometry,
  muted: boolean,
  position: V3,
  turn: number,
  scale: number,
): BufferGeometry {
  const geometry = source.clone();
  geometry.applyMatrix4(
    new Matrix4().compose(
      new Vector3(...position),
      new Quaternion().setFromEuler(new Euler(0, turn, 0)),
      new Vector3(scale, scale, scale),
    ),
  );
  const count = geometry.getAttribute('position').count;
  if (muted) {
    const colors = geometry.getAttribute('color');
    const c = new Color();
    for (let i = 0; i < count; i++) {
      c.fromBufferAttribute(colors, i).lerp(MUTED, 0.45);
      colors.setXYZ(i, c.r, c.g, c.b);
    }
  }
  geometry.setAttribute('aSway', new BufferAttribute(new Float32Array(count), 1));
  return geometry;
}

function gableRoof(): BufferGeometry {
  const shape = new Shape();
  shape.moveTo(-0.5, 0);
  shape.lineTo(0.5, 0);
  shape.lineTo(0, 0.55);
  shape.closePath();
  const geometry = new ExtrudeGeometry(shape, { depth: 1, bevelEnabled: false });
  geometry.translate(0, 0, -0.5);
  return geometry;
}

const SHAPES = {
  trunk: new CylinderGeometry(0.05, 0.07, 1, 5),
  cone: new ConeGeometry(0.32, 1, 7),
  crown: new IcosahedronGeometry(0.34, 1),
  blob: new IcosahedronGeometry(1, 0),
  frond: new ConeGeometry(0.1, 0.75, 3),
  rock: new DodecahedronGeometry(1, 0),
  box: new BoxGeometry(1, 1, 1),
  roof: gableRoof(),
  log: new CylinderGeometry(0.05, 0.05, 1, 6),
};

interface Spot {
  x: number;
  z: number;
  y: number;
}

/** Ground spots for decoration, kept off the harbour, the building ring, houses and the pond. */
function spots(shape: TerrainShape, random: () => number, taken: Spot[]) {
  const style = shape.style;
  return (
    count: number,
    accept: (s: { t: number; h: number; up: number; r: number }) => boolean,
    gap = 0.35,
  ): Spot[] => {
    const found: Spot[] = [];
    for (let tries = 0; tries < count * 12 && found.length < count; tries++) {
      const angle = random() * Math.PI * 2 - Math.PI;
      const r = coastRadius(style, angle) * 1.02 * Math.sqrt(random());
      const x = Math.sin(angle) * r;
      const z = Math.cos(angle) * r;
      // Harbour, quay and the way up to it.
      if (z > ISLAND_RADIUS * 0.2 && Math.abs(x) < 3.4) continue;
      // Building ring on the back half.
      if (Math.abs(angle) > 1.25 && r > ISLAND_RADIUS * 0.25 && r < ISLAND_RADIUS * 0.62) continue;
      if (shape.pond && Math.hypot(x - shape.pond.x, z - shape.pond.z) < shape.pond.radius + 0.25)
        continue;
      const t = r / coastRadius(style, islandAngle(x, z));
      const h = terrainHeight(shape, x, z);
      const up = terrainUp(shape, x, z);
      if (!accept({ t, h, up, r })) continue;
      if (taken.some((s) => Math.hypot(s.x - x, s.z - z) < gap)) continue;
      const spot = { x, z, y: h };
      taken.push(spot);
      found.push(spot);
    }
    return found;
  };
}

function decorations(
  shape: TerrainShape,
  seed: number,
  trees: number,
  muted: boolean,
  village: boolean,
): BufferGeometry | null {
  const style = shape.style;
  const random = decorationRandom(seed);
  const parts: BufferGeometry[] = [];
  const taken: Spot[] = [];
  const find = spots(shape, random, taken);
  const wood = tint(palette.trunk, muted);
  // The bigger islands carry more: the quality preset counts for the old, smaller ones.
  const amount = (trees / 9) * style.scale ** 1.5;
  const count = Math.max(2, Math.round(trees * style.treeFactor * 1.8 * style.scale ** 2));
  const grassy = (s: { t: number; up: number }) => s.t < style.grassRatio - 0.02 && s.up > 0.8;
  const shade = (hex: string, spread = 0.12) => {
    const c = tint(hex, muted);
    return c.multiplyScalar(1 - spread / 2 + random() * spread);
  };

  const conifer = ({ x, y, z }: Spot, h: number, green: Color) => {
    const base = y - 0.05;
    parts.push(piece(SHAPES.trunk, wood, [x, base + 0.15, z], [0, 0, 0], [1, 0.3, 1]));
    // Two stacked cones read as a fir, not as a pylon.
    const sway = { base, amount: 0.7 };
    const spin = random() * 3;
    parts.push(
      piece(
        SHAPES.cone,
        green,
        [x, base + 0.25 + h * 0.4, z],
        [0, spin, 0],
        [1.15, h * 0.8, 1.15],
        sway,
      ),
    );
    parts.push(
      piece(
        SHAPES.cone,
        green.clone().multiplyScalar(1.08),
        [x, base + 0.3 + h * 0.75, z],
        [0, spin + 1, 0],
        [0.8, h * 0.6, 0.8],
        sway,
      ),
    );
  };
  const leafy = ({ x, y, z }: Spot, h: number, green: Color) => {
    const base = y - 0.05;
    parts.push(piece(SHAPES.trunk, wood, [x, base + h * 0.3, z], [0, 0, 0], [1.2, h * 0.6, 1.2]));
    const s = 0.8 + random() * 0.6;
    const sway = { base, amount: 0.6 };
    parts.push(
      piece(
        SHAPES.crown,
        green,
        [x, base + h * 0.6 + 0.25, z],
        [random(), random(), 0],
        [s, s * 0.85, s],
        sway,
      ),
    );
    // A second, smaller clump makes the crown irregular.
    const ox = (random() - 0.5) * 0.3;
    const oz = (random() - 0.5) * 0.3;
    parts.push(
      piece(
        SHAPES.crown,
        green.clone().multiplyScalar(1.1),
        [x + ox, base + h * 0.6 + 0.45, z + oz],
        [random(), random(), 0],
        [s * 0.6, s * 0.55, s * 0.6],
        sway,
      ),
    );
  };
  const palm = ({ x, y, z }: Spot, h: number) => {
    const base = y - 0.05;
    const lean = 0.15 + random() * 0.3;
    const dir = random() * Math.PI * 2;
    const topX = x + Math.cos(dir) * Math.sin(lean) * h;
    const topZ = z + Math.sin(dir) * Math.sin(lean) * h;
    const sway = { base, amount: 0.8 };
    parts.push(
      piece(
        SHAPES.trunk,
        tint('#8a6a45', muted),
        [(x + topX) / 2, base + h / 2, (z + topZ) / 2],
        [Math.sin(dir) * lean, 0, -Math.cos(dir) * lean],
        [0.8, h, 0.8],
        sway,
      ),
    );
    const leaf = shade('#4f9a3c', 0.2);
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2 + random() * 0.4;
      parts.push(
        piece(
          SHAPES.frond,
          leaf,
          [topX + Math.cos(a) * 0.3, base + h + 0.02, topZ + Math.sin(a) * 0.3],
          [0, -a, Math.PI / 2 - 0.25 - random() * 0.25],
          [2, 1.1, 0.5],
          sway,
        ),
      );
    }
  };
  const bush = ({ x, y, z }: Spot, size: number, green: Color) => {
    parts.push(
      piece(
        SHAPES.blob,
        green,
        [x, y + size * 0.3, z],
        [random(), random() * 3, 0],
        [size, size * 0.7, size],
        { base: y, amount: 0.4 },
      ),
    );
  };
  const rock = ({ x, y, z }: Spot, size: number, height: number, hex: string) => {
    parts.push(
      piece(
        SHAPES.rock,
        shade(hex, 0.2),
        [x, y + height * 0.2, z],
        [random(), random() * 3, random()],
        [size, height, size * (0.8 + random() * 0.4)],
      ),
    );
  };
  const flower = ({ x, y, z }: Spot) => {
    const colors = ['#e8d34a', '#f2f0e6', '#d65a5a', '#b07ad6', '#f29a3c'];
    const color = tint(colors[Math.floor(random() * colors.length)] ?? '#ffffff', muted);
    for (let i = 0; i < 3; i++) {
      const fx = x + (random() - 0.5) * 0.35;
      const fz = z + (random() - 0.5) * 0.35;
      parts.push(
        piece(SHAPES.blob, color, [fx, y + 0.06, fz], [0, 0, 0], [0.05, 0.05, 0.05], {
          base: y,
          amount: 0.5,
        }),
      );
    }
  };
  const log = ({ x, y, z }: Spot, length: number, hex: string) => {
    parts.push(
      piece(
        SHAPES.log,
        tint(hex, muted),
        [x, y + 0.04, z],
        [Math.PI / 2, random() * 3, 0.1],
        [1.2, length, 1.2],
      ),
    );
  };

  // Village on developed islands: houses on both sides of the harbour.
  if (village) {
    // Keep the storage's ground clear (at its largest, so nothing moves when it grows).
    const store = storageSpot(shape);
    for (let dx = -1.2; dx <= 1.2; dx += 0.4)
      for (const dz of [-0.8, -0.4, 0, 0.4, 0.8]) {
        const x = store.x + dx;
        const z = store.z + dz;
        taken.push({ x, z, y: terrainHeight(shape, x, z) });
      }
    // And the market square.
    for (let dx = -0.9; dx <= 0.9; dx += 0.3)
      for (let dz = -0.8; dz <= 0.8; dz += 0.4) {
        const x = MARKET_SPOT.x + dx;
        const z = MARKET_SPOT.z + dz;
        taken.push({ x, z, y: terrainHeight(shape, x, z) });
      }
    const houses = 3 + Math.floor(random() * 3);
    const walls = ['#efe4cc', '#e6d6b4', '#f3ede0', '#d9c39a', '#cfe0e6', '#f0d9a8'];
    const roofs = ['#a6462f', '#8f3f2c', '#6f5a48', '#3f5f7a', '#b2573a'];
    // A few tries per house: spots on slopes, by the pond or the store are skipped.
    for (let i = 0, built = 0; i < houses * 4 && built < houses; i++) {
      const side = i % 2 === 0 ? 1 : -1;
      const angle = side * (0.75 + random() * 0.75);
      const r = ISLAND_RADIUS * (0.45 + random() * 0.22);
      const x = Math.sin(angle) * r;
      const z = Math.cos(angle) * r;
      if (taken.some((s) => Math.hypot(s.x - x, s.z - z) < 0.95)) continue;
      if (shape.pond && Math.hypot(x - shape.pond.x, z - shape.pond.z) < shape.pond.radius + 0.6)
        continue;
      const y = terrainHeight(shape, x, z);
      if (terrainUp(shape, x, z) < 0.92) continue;
      taken.push({ x, z, y });
      built += 1;
      // Houses face mostly towards the harbour (and the camera); the fishers' huts and barns mix in by biome.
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
      const wall = walls[Math.floor(random() * walls.length)] ?? palette.wall;
      const roof = roofs[Math.floor(random() * roofs.length)] ?? palette.roof;
      parts.push(
        placed(
          villageHouse(variant, wall, roof),
          muted,
          [x, y - 0.02, z],
          turn,
          1.15 + random() * 0.15,
        ),
      );
    }
  }

  switch (style.biome) {
    case 'forest': {
      const greens = ['#2f6b34', '#3f7a3c', '#356f3a', '#2b5f36'];
      for (const s of find(count, (p) => grassy(p) && p.r > ISLAND_RADIUS * 0.3, 0.32)) {
        if (random() < 0.7)
          conifer(s, 0.8 + random() * 0.9, shade(greens[Math.floor(random() * 4)] ?? '#2f6b34'));
        else leafy(s, 0.6 + random() * 0.4, shade('#4b8a3d'));
      }
      for (const s of find(Math.round(6 * amount), grassy)) log(s, 0.5 + random() * 0.4, '#5a3a1c');
      break;
    }
    case 'rocky': {
      for (const s of find(Math.round(10 * amount), (p) => p.t < 1 && p.h > 0.2, 0.5))
        rock(s, 0.18 + random() * 0.3, 0.2 + random() * 0.25, '#8a8172');
      for (const s of find(count, (p) => grassy(p) && p.h < 2.2, 0.32))
        conifer(s, 0.6 + random() * 0.6, shade('#46693a'));
      break;
    }
    case 'atoll': {
      // Palms line the beach, a few stand inland.
      for (const s of find(
        count,
        (p) => p.t > style.grassRatio - 0.12 && p.t < 0.93 && p.h > 0.15,
        0.45,
      ))
        palm(s, 0.9 + random() * 0.7);
      for (const s of find(Math.round(5 * amount), (p) => p.t > 0.88 && p.t < 0.98, 0.5))
        rock(s, 0.12 + random() * 0.12, 0.1 + random() * 0.1, '#9c9282');
      for (const s of find(Math.round(2 * amount), (p) => p.t > 0.85 && p.t < 0.95))
        log(s, 0.6, '#b9a587');
      break;
    }
    case 'meadow': {
      // Trees in small groves, flowers in the grass.
      const greens = ['#5d9b44', '#4b8a3d', '#7aa83f', '#6a9a3a'];
      const groves = find(
        Math.max(2, Math.round(count / 3)),
        (p) => grassy(p) && p.r > ISLAND_RADIUS * 0.35,
        1.2,
      );
      for (const g of groves) {
        leafy(g, 0.6 + random() * 0.5, shade(greens[Math.floor(random() * 4)] ?? '#5d9b44'));
        for (let i = 0; i < 2; i++) {
          const x = g.x + (random() - 0.5) * 1.2;
          const z = g.z + (random() - 0.5) * 1.2;
          const t = Math.hypot(x, z) / coastRadius(style, islandAngle(x, z));
          if (t > style.grassRatio - 0.04 || terrainUp(shape, x, z) < 0.8) continue;
          if (taken.some((s) => Math.hypot(s.x - x, s.z - z) < 0.3)) continue;
          const spot = { x, z, y: terrainHeight(shape, x, z) };
          taken.push(spot);
          leafy(spot, 0.5 + random() * 0.4, shade(greens[Math.floor(random() * 4)] ?? '#5d9b44'));
        }
      }
      for (const s of find(Math.round(18 * amount), grassy, 0.3)) flower(s);
      break;
    }
  }
  // Everywhere: bushes in the grass and a few stones on the beach.
  for (const s of find(Math.round(10 * amount * (style.biome === 'atoll' ? 1.4 : 1)), grassy, 0.3))
    bush(s, 0.14 + random() * 0.14, shade(style.biome === 'atoll' ? '#4f8f3a' : '#3f6f34', 0.25));
  for (const s of find(Math.round(4 * amount), (p) => p.t > 0.9 && p.t < 1.02, 0.6))
    rock(s, 0.1 + random() * 0.14, 0.08 + random() * 0.1, '#958b7c');

  return parts.length ? mergeGeometries(parts) : null;
}

/** Shared clock for every swaying island: one uniform, set from the frame time. */
const swayTime = { value: 0 };

function tickSway(time: number): void {
  swayTime.value = time;
}

function easeWind(wind: { value: number }, target: number, dt: number): void {
  wind.value += (target - wind.value) * Math.min(1, dt * 0.5);
}

/** Decoration material: trees and bushes bend in the wind (vertex shader). */
function swayMaterial(wind: { value: number }): MeshStandardMaterial {
  const material = new MeshStandardMaterial({
    vertexColors: true,
    flatShading: true,
    roughness: 0.9,
  });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = swayTime;
    shader.uniforms.uWind = wind;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nattribute float aSway;\nuniform float uTime;\nuniform float uWind;',
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vec4 swayWorld = modelMatrix * vec4(position, 1.0);
        float swayPhase = uTime * (1.1 + uWind * 0.5) + swayWorld.x * 0.45 + swayWorld.z * 0.3;
        float gust = 0.6 + 0.4 * sin(uTime * 0.37 + swayWorld.x * 0.05);
        transformed.x += sin(swayPhase) * aSway * uWind * gust * 0.07;
        transformed.z += cos(swayPhase * 0.8) * aSway * uWind * gust * 0.05;`,
      );
  };
  material.customProgramCacheKey = () => 'island-sway';
  return material;
}

/** Height of the sea surface (the water plane sits a little below zero). */
const WATER_LEVEL = -0.05;

const WIND: Record<WeatherKind, number> = { calm: 0.6, windy: 1.6, storm: 3 };

export function Terrain({
  seed,
  trees,
  deposits,
  muted = false,
  weather = 'calm',
  segments = 72,
  scale = 1,
  selected = false,
  storageCapacity = null,
  marketGoods = null,
}: {
  seed: number;
  trees: number;
  /** Decide the landscape: mines → mountains, forestry → forest, fishery → palm atoll. */
  deposits: readonly string[];
  /** Not yet developed: washed-out colours and no village. */
  muted?: boolean;
  weather?: WeatherKind;
  /** Terrain detail around the island. */
  segments?: number;
  /** Growth of back and sides (see islandScale). */
  scale?: number;
  /** Draw the selection outline along the coast. */
  selected?: boolean;
  /** Storage capacity per good on developed islands; null hides the store. */
  storageCapacity?: number | null;
  /** Goods traded here (one market stall each); null hides the market square. */
  marketGoods?: string | null;
}) {
  const depositKey = deposits.join(',');
  // Eased towards the weather's wind in the frame loop (a uniform, not React state).
  const [wind] = useState(() => ({ value: WIND[weather] }));
  const material = useMemo(() => swayMaterial(wind), [wind]);
  const { ground, surf, outline, decor, pond, store } = useMemo(() => {
    const style: IslandStyle = islandStyle(depositKey ? depositKey.split(',') : [], seed, scale);
    const shape = terrainShape(style, seed);
    return {
      ground: terrainGeometry(
        shape,
        groundPalette(style, (hex) => tint(hex, muted)),
        segments,
      ),
      surf: surfGeometry(shape, segments, WATER_LEVEL),
      outline: outlineGeometry(shape, segments, 1.22, 1.27, WATER_LEVEL + 0.03),
      decor: decorations(shape, seed, trees, muted, !muted),
      pond: shape.pond,
      store: {
        ...storageSpot(shape),
        y: terrainHeight(shape, storageSpot(shape).x, storageSpot(shape).z),
      },
    };
  }, [seed, trees, depositKey, muted, segments, scale]);

  useFrame(({ clock }, dt) => {
    tickSway(clock.elapsedTime);
    easeWind(wind, WIND[weather], dt);
  });

  useEffect(
    () => () => {
      ground.dispose();
      surf.dispose();
      outline.dispose();
      decor?.dispose();
    },
    [ground, surf, outline, decor],
  );
  useEffect(() => () => material.dispose(), [material]);

  return (
    <group>
      <mesh geometry={ground} castShadow receiveShadow>
        <meshStandardMaterial vertexColors roughness={0.95} />
      </mesh>
      {selected ? (
        <mesh geometry={outline} renderOrder={2}>
          <meshBasicMaterial color={palette.selected} depthWrite={false} />
        </mesh>
      ) : null}
      <Surf geometry={surf} strength={WIND[weather] > 2 ? 1.25 : 1} />
      {marketGoods !== null ? (
        <group position={[MARKET_SPOT.x, GROUND_Y, MARKET_SPOT.z]} scale={MARKET_SCALE}>
          <MarketModel goods={marketGoods ? marketGoods.split(',') : []} />
        </group>
      ) : null}
      {storageCapacity !== null ? (
        <group
          position={[store.x, store.y, store.z]}
          rotation={[0, store.turn, 0]}
          scale={STORE_SCALE}
        >
          <StorageModel capacity={storageCapacity} />
        </group>
      ) : null}
      {pond ? (
        <mesh position={[pond.x, POND_LEVEL, pond.z]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <circleGeometry args={[pond.radius * 1.15, 24]} />
          <meshStandardMaterial
            color={muted ? '#7c9aa0' : '#3c8ea6'}
            roughness={0.15}
            metalness={0.1}
          />
        </mesh>
      ) : null}
      {decor ? <mesh geometry={decor} material={material} castShadow receiveShadow /> : null}
    </group>
  );
}
