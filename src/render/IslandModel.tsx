import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import {
  BufferAttribute,
  Color,
  ConeGeometry,
  CylinderGeometry,
  Euler,
  IcosahedronGeometry,
  Matrix4,
  Quaternion,
  Vector3,
  type BufferGeometry,
  type Group,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { BuildingStatus } from '../core/index.ts';
import { islandStyle, type IslandStyle } from './islandStyle.ts';
import { decorationRandom, GROUND_Y, ISLAND_RADIUS } from './layout.ts';
import { palette } from './palette.ts';

/** Not yet developed islands: colours washed towards grey. */
const MUTED = new Color('#9a9c94');

function tint(hex: string, muted: boolean): Color {
  const color = new Color(hex);
  return muted ? color.lerp(MUTED, 0.45) : color;
}

/** Cylinder with the island's own coastline. */
function coastCylinder(
  style: IslandStyle,
  shift: number,
  top: number,
  bottom: number,
  height: number,
  segments: number,
): BufferGeometry {
  const geometry = new CylinderGeometry(top, bottom, height, segments, 1);
  const position = geometry.getAttribute('position');
  const phase = style.phase + shift;
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    const z = position.getZ(i);
    const angle = Math.atan2(z, x);
    const wobble =
      1 +
      style.amplitudes[0] * Math.sin(angle * style.lobes[0] + phase) +
      style.amplitudes[1] * Math.sin(angle * style.lobes[1] + phase * 2);
    position.setX(i, x * wobble);
    position.setZ(i, z * wobble);
  }
  geometry.computeVertexNormals();
  return geometry;
}

type V3 = [number, number, number];

/** One decoration part, moved into place and coloured, ready to be merged. */
function piece(
  source: BufferGeometry,
  color: Color,
  position: V3,
  rotation: V3 = [0, 0, 0],
  scale: V3 = [1, 1, 1],
): BufferGeometry {
  const geometry = source.index ? source.toNonIndexed() : source.clone();
  geometry.deleteAttribute('uv');
  geometry.applyMatrix4(
    new Matrix4().compose(
      new Vector3(...position),
      new Quaternion().setFromEuler(new Euler(...rotation)),
      new Vector3(...scale),
    ),
  );
  const count = geometry.getAttribute('position').count;
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) color.toArray(colors, i * 3);
  geometry.setAttribute('color', new BufferAttribute(colors, 3));
  return geometry;
}

const SHAPES = {
  trunk: new CylinderGeometry(0.05, 0.07, 1, 5),
  cone: new ConeGeometry(0.32, 1, 6),
  crown: new IcosahedronGeometry(0.34, 0),
  frond: new ConeGeometry(0.1, 0.75, 3),
  rock: new IcosahedronGeometry(1, 0),
  hill: new IcosahedronGeometry(1, 1),
  peak: new ConeGeometry(1, 1, 7),
};

/**
 * Spots for trees and rocks on the island's sides and back: away from the harbour (+z)
 * and outside the building ring.
 */
function spot(random: () => number, inner = 0.6, outer = 0.8): [number, number] {
  const angle = (random() - 0.5) * Math.PI * 1.5 + Math.PI; // back and sides
  const radius = ISLAND_RADIUS * (inner + random() * (outer - inner));
  return [Math.sin(angle) * radius, Math.cos(angle) * radius];
}

function decorations(
  style: IslandStyle,
  seed: number,
  trees: number,
  muted: boolean,
): BufferGeometry | null {
  const random = decorationRandom(seed);
  const parts: BufferGeometry[] = [];
  const y = GROUND_Y;
  const wood = tint(palette.trunk, muted);
  const count = Math.max(1, Math.round(trees * style.treeFactor));

  const conifer = (x: number, z: number, h: number, green: Color) => {
    parts.push(piece(SHAPES.trunk, wood, [x, y + 0.15, z], [0, 0, 0], [1, 0.3, 1]));
    parts.push(piece(SHAPES.cone, green, [x, y + 0.3 + h / 2, z], [0, random() * 3, 0], [1, h, 1]));
  };
  const leafy = (x: number, z: number, h: number, green: Color) => {
    parts.push(piece(SHAPES.trunk, wood, [x, y + h * 0.3, z], [0, 0, 0], [1.2, h * 0.6, 1.2]));
    const s = 0.8 + random() * 0.5;
    parts.push(
      piece(
        SHAPES.crown,
        green,
        [x, y + h * 0.6 + 0.25, z],
        [random(), random(), 0],
        [s, s * 0.85, s],
      ),
    );
  };
  const palm = (x: number, z: number, h: number) => {
    const lean = (random() - 0.5) * 0.5;
    const dir = random() * Math.PI * 2;
    const topX = x + Math.cos(dir) * Math.sin(lean) * h;
    const topZ = z + Math.sin(dir) * Math.sin(lean) * h;
    parts.push(
      piece(
        SHAPES.trunk,
        tint('#8a6a45', muted),
        [(x + topX) / 2, y + h / 2, (z + topZ) / 2],
        [Math.sin(dir) * lean, 0, -Math.cos(dir) * lean],
        [0.8, h, 0.8],
      ),
    );
    const leaf = tint('#4f9a3c', muted);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + random() * 0.4;
      parts.push(
        piece(
          SHAPES.frond,
          leaf,
          [topX + Math.cos(a) * 0.3, y + h + 0.02, topZ + Math.sin(a) * 0.3],
          [0, -a, Math.PI / 2 - 0.35],
          [2, 1.1, 0.5],
        ),
      );
    }
  };
  const rock = (x: number, z: number, size: number, height: number, shade: string) => {
    parts.push(
      piece(
        SHAPES.rock,
        tint(shade, muted),
        [x, y + height * 0.35, z],
        [random(), random() * 3, random()],
        [size, height, size * (0.8 + random() * 0.4)],
      ),
    );
  };

  // Low, rounded mound half sunk into the plateau.
  const hill = (x: number, z: number, size: number, height: number, shade: string) => {
    parts.push(
      piece(
        SHAPES.hill,
        tint(shade, muted),
        [x, y - height * 0.25, z],
        [0, random() * 3, 0],
        [size, height, size * (0.8 + random() * 0.3)],
      ),
    );
  };

  switch (style.biome) {
    case 'forest': {
      const greens = ['#2f6b34', '#3f7a3c', '#356f3a'].map((c) => tint(c, muted));
      // Wooded hill at the back.
      hill(0, -ISLAND_RADIUS * 0.55, 1.6, 0.9, '#3d7339');
      for (let i = 0; i < count; i++) {
        const [x, z] = spot(random, 0.55, 0.85);
        conifer(x, z, 0.8 + random() * 0.8, greens[i % greens.length] ?? wood);
      }
      break;
    }
    case 'rocky': {
      // A mountain ridge at the back with a lighter peak, plus loose rocks.
      const peaks = 2 + Math.floor(random() * 2);
      for (let i = 0; i < peaks; i++) {
        const a = Math.PI + (i - (peaks - 1) / 2) * 0.7 + (random() - 0.5) * 0.3;
        const r = ISLAND_RADIUS * (0.6 + random() * 0.15);
        const h = 1.6 + random() * 1.4;
        const px = Math.sin(a) * r;
        const pz = Math.cos(a) * r;
        const width = 1.1 + random() * 0.4;
        const tilt: V3 = [(random() - 0.5) * 0.15, random() * 3, (random() - 0.5) * 0.15];
        const stone = tint(i % 2 ? '#a39a8a' : '#b3aa98', muted);
        parts.push(piece(SHAPES.peak, stone, [px, y + h / 2 - 0.1, pz], tilt, [width, h, width]));
        // Light rock at the summit.
        const top = tint('#e4e0d6', muted);
        const capScale: V3 = [width * 0.32, h * 0.32, width * 0.32];
        parts.push(piece(SHAPES.peak, top, [px, y + h * 0.84 - 0.1, pz], tilt, capScale));
      }
      for (let i = 0; i < 5; i++) {
        const [x, z] = spot(random, 0.7, 0.9);
        rock(x, z, 0.2 + random() * 0.25, 0.25 + random() * 0.2, '#8a8172');
      }
      const green = tint('#4a6e3a', muted);
      for (let i = 0; i < count; i++) {
        const [x, z] = spot(random, 0.6, 0.8);
        conifer(x, z, 0.6 + random() * 0.5, green);
      }
      break;
    }
    case 'atoll': {
      for (let i = 0; i < count; i++) {
        const [x, z] = spot(random, 0.55, 0.78);
        palm(x, z, 0.9 + random() * 0.6);
      }
      break;
    }
    case 'meadow': {
      // Soft rolling hills and round broadleaf trees in a few shades.
      const hills = 1 + Math.floor(random() * 2);
      for (let i = 0; i < hills; i++) {
        const [x, z] = spot(random, 0.5, 0.65);
        hill(x, z, 1.3 + random() * 0.5, 0.5 + random() * 0.3, '#689f4c');
      }
      const greens = ['#5d9b44', '#4b8a3d', '#7aa83f'].map((c) => tint(c, muted));
      for (let i = 0; i < count; i++) {
        const [x, z] = spot(random, 0.6, 0.85);
        leafy(x, z, 0.6 + random() * 0.4, greens[i % greens.length] ?? wood);
      }
      break;
    }
  }
  return parts.length ? mergeGeometries(parts) : null;
}

export function Terrain({
  seed,
  trees,
  deposits,
  muted = false,
}: {
  seed: number;
  trees: number;
  /** Decide the landscape: mines → mountains, forestry → forest, fishery → palm atoll. */
  deposits: readonly string[];
  /** Not yet developed: washed-out colours. */
  muted?: boolean;
}) {
  const depositKey = deposits.join(',');
  const { sand, grass, decor, colors } = useMemo(() => {
    const style = islandStyle(depositKey ? depositKey.split(',') : [], seed);
    return {
      sand: coastCylinder(style, 0, ISLAND_RADIUS * 0.98, ISLAND_RADIUS * 1.1, 0.9, 28),
      grass: coastCylinder(
        style,
        0.4,
        ISLAND_RADIUS * style.grassRatio * 0.92,
        ISLAND_RADIUS * style.grassRatio,
        0.35,
        24,
      ),
      decor: decorations(style, seed, trees, muted),
      colors: { sand: tint(style.sand, muted), grass: tint(style.grass, muted) },
    };
  }, [seed, trees, depositKey, muted]);

  useEffect(
    () => () => {
      sand.dispose();
      grass.dispose();
      decor?.dispose();
    },
    [sand, grass, decor],
  );

  return (
    <group>
      <mesh geometry={sand} position={[0, 0, 0]} castShadow receiveShadow>
        <meshStandardMaterial color={colors.sand} flatShading />
      </mesh>
      <mesh geometry={grass} position={[0, 0.58, 0]} castShadow receiveShadow>
        <meshStandardMaterial color={colors.grass} flatShading />
      </mesh>
      {decor ? (
        <mesh geometry={decor} castShadow receiveShadow>
          <meshStandardMaterial vertexColors flatShading />
        </mesh>
      ) : null}
    </group>
  );
}

function Farm() {
  return (
    <group>
      <mesh position={[0, 0.04, 0]} receiveShadow>
        <boxGeometry args={[1.2, 0.08, 0.9]} />
        <meshStandardMaterial color={palette.field} flatShading />
      </mesh>
      {[-0.3, 0, 0.3].map((z) => (
        <mesh key={z} position={[0, 0.1, z]}>
          <boxGeometry args={[1.1, 0.05, 0.08]} />
          <meshStandardMaterial color="#b8962f" flatShading />
        </mesh>
      ))}
      <mesh position={[0.5, 0.2, -0.35]} castShadow>
        <boxGeometry args={[0.3, 0.3, 0.3]} />
        <meshStandardMaterial color={palette.roof} flatShading />
      </mesh>
    </group>
  );
}

function Mill({ turning }: { turning: boolean }) {
  const blades = useRef<Group>(null);
  useFrame((_, dt) => {
    if (turning && blades.current) blades.current.rotation.z += dt * 1.6;
  });
  return (
    <group>
      <mesh position={[0, 0.55, 0]} castShadow>
        <cylinderGeometry args={[0.22, 0.32, 1.1, 8]} />
        <meshStandardMaterial color={palette.wall} flatShading />
      </mesh>
      <mesh position={[0, 1.25, 0]} castShadow>
        <coneGeometry args={[0.3, 0.35, 8]} />
        <meshStandardMaterial color={palette.roof} flatShading />
      </mesh>
      <group ref={blades} position={[0, 1.05, 0.3]}>
        {[0, 1, 2, 3].map((i) => (
          <mesh key={i} rotation={[0, 0, (i * Math.PI) / 2]} position={[0, 0, 0]}>
            <boxGeometry args={[0.12, 1.3, 0.02]} />
            <meshStandardMaterial color={palette.plank} flatShading />
          </mesh>
        ))}
      </group>
    </group>
  );
}

function Bakery() {
  return (
    <group>
      <mesh position={[0, 0.25, 0]} castShadow>
        <boxGeometry args={[0.7, 0.5, 0.6]} />
        <meshStandardMaterial color={palette.wall} flatShading />
      </mesh>
      <mesh position={[0, 0.68, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
        <coneGeometry args={[0.55, 0.38, 4]} />
        <meshStandardMaterial color={palette.roof} flatShading />
      </mesh>
      <mesh position={[0.2, 0.75, -0.12]} castShadow>
        <boxGeometry args={[0.1, 0.35, 0.1]} />
        <meshStandardMaterial color={palette.rock} flatShading />
      </mesh>
    </group>
  );
}

function Box({
  size,
  position,
  color,
}: {
  size: [number, number, number];
  position: [number, number, number];
  color: string;
}) {
  return (
    <mesh position={position} castShadow>
      <boxGeometry args={size} />
      <meshStandardMaterial color={color} flatShading />
    </mesh>
  );
}

function Chimney({ x, z, height }: { x: number; z: number; height: number }) {
  return (
    <mesh position={[x, height / 2, z]} castShadow>
      <cylinderGeometry args={[0.06, 0.08, height, 6]} />
      <meshStandardMaterial color={palette.rock} flatShading />
    </mesh>
  );
}

function Heap({ color, x, z }: { color: string; x: number; z: number }) {
  return (
    <mesh position={[x, 0.12, z]} castShadow>
      <coneGeometry args={[0.28, 0.25, 6]} />
      <meshStandardMaterial color={color} flatShading />
    </mesh>
  );
}

/** Hut with a jetty and drying racks. */
function Fishery() {
  return (
    <group>
      <Box size={[0.5, 0.35, 0.4]} position={[0, 0.18, 0]} color={palette.wood} />
      <Box size={[0.56, 0.06, 0.46]} position={[0, 0.39, 0]} color={palette.roof} />
      <Box size={[0.15, 0.04, 0.7]} position={[0.35, 0.05, 0.3]} color={palette.plank} />
      <Box size={[0.03, 0.3, 0.5]} position={[-0.38, 0.15, 0]} color={palette.woodDark} />
    </group>
  );
}

/** Factory hall with saw-tooth roof and chimney. */
function Hall({ color, chimney = true }: { color: string; chimney?: boolean }) {
  return (
    <group>
      <Box size={[0.9, 0.42, 0.6]} position={[0, 0.21, 0]} color={color} />
      {[-0.3, 0, 0.3].map((x) => (
        <mesh key={x} position={[x, 0.5, 0]} rotation={[0, 0, Math.PI / 4]} castShadow>
          <boxGeometry args={[0.18, 0.18, 0.6]} />
          <meshStandardMaterial color={palette.concrete} flatShading />
        </mesh>
      ))}
      {chimney ? <Chimney x={0.35} z={-0.2} height={1} /> : null}
    </group>
  );
}

function Forestry() {
  return (
    <group>
      <Box size={[0.4, 0.3, 0.35]} position={[-0.2, 0.15, 0]} color={palette.wood} />
      {[0, 1, 2].map((i) => (
        <mesh
          key={i}
          position={[0.3, 0.07 + i * 0.1, -0.15 + (i % 2) * 0.05]}
          rotation={[0, 0, Math.PI / 2]}
          castShadow
        >
          <cylinderGeometry args={[0.05, 0.05, 0.6, 6]} />
          <meshStandardMaterial color={palette.trunk} flatShading />
        </mesh>
      ))}
    </group>
  );
}

function Mine({ heap }: { heap: string }) {
  return (
    <group>
      <mesh position={[0, 0.25, 0]} castShadow>
        <dodecahedronGeometry args={[0.45, 0]} />
        <meshStandardMaterial color={palette.rock} flatShading />
      </mesh>
      <Box size={[0.25, 0.25, 0.1]} position={[0, 0.13, 0.38]} color={palette.coal} />
      <Box size={[0.05, 0.9, 0.05]} position={[-0.35, 0.45, 0.2]} color={palette.woodDark} />
      <Heap color={heap} x={0.4} z={0.3} />
    </group>
  );
}

function Steelworks({ glowing }: { glowing: boolean }) {
  return (
    <group>
      <Box size={[1, 0.6, 0.7]} position={[0, 0.3, 0]} color={palette.hullSteel} />
      <Chimney x={-0.3} z={-0.2} height={1.5} />
      <Chimney x={0.05} z={-0.2} height={1.5} />
      <mesh position={[0.32, 0.5, 0.36]}>
        <boxGeometry args={[0.2, 0.15, 0.02]} />
        <meshBasicMaterial color={glowing ? '#ff8a2a' : '#4a3a30'} />
      </mesh>
    </group>
  );
}

function ElectronicsFactory() {
  return (
    <group>
      <Box size={[0.95, 0.4, 0.65]} position={[0, 0.2, 0]} color={palette.hullWhite} />
      <Box size={[0.96, 0.1, 0.66]} position={[0, 0.3, 0]} color={palette.glass} />
      <Box size={[0.3, 0.12, 0.3]} position={[0.2, 0.46, -0.1]} color={palette.concrete} />
    </group>
  );
}

export function BuildingModel({ type, status }: { type: string; status: BuildingStatus }) {
  switch (type) {
    case 'farm':
      return <Farm />;
    case 'mill':
      return <Mill turning={status === 'producing'} />;
    case 'bakery':
      return <Bakery />;
    case 'fishery':
      return <Fishery />;
    case 'cannery':
      return <Hall color={palette.wall} />;
    case 'forestry':
      return <Forestry />;
    case 'sawmill':
      return <Hall color={palette.wood} chimney={false} />;
    case 'ironMine':
      return <Mine heap={palette.ore} />;
    case 'coalMine':
      return <Mine heap={palette.coal} />;
    case 'copperMine':
      return <Mine heap={palette.copper} />;
    case 'steelworks':
      return <Steelworks glowing={status === 'producing'} />;
    case 'electronicsFactory':
      return <ElectronicsFactory />;
    default:
      return (
        <mesh position={[0, 0.3, 0]} castShadow>
          <boxGeometry args={[0.6, 0.6, 0.6]} />
          <meshStandardMaterial color={palette.wall} flatShading />
        </mesh>
      );
  }
}
