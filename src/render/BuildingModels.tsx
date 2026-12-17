import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import type { BufferGeometry, Group } from 'three';
import type { BuildingStatus } from '../core/index.ts';
import { Builder, cachedGeometry, type V3 } from './builder.ts';
import { Smoke } from './life.tsx';
import { palette } from './palette.ts';

/*
 * Production buildings, local coordinates: ground at y = 0, the front (+z) faces the island
 * centre, footprint about 1.1 × 1.0. Each building is one merged, vertex-coloured mesh; parts
 * that move (mill sails, winding wheel, saw blade) are separate and turn while producing.
 */

const C = {
  wall: '#efe6d2',
  plaster: '#f1e8d4',
  timber: '#5a3a22',
  roof: '#a5432c',
  roofDark: '#5d4a3e',
  slate: '#56626b',
  stone: '#9a948a',
  stoneLight: '#b9b3a6',
  brick: '#9c4a36',
  brickDark: '#7d3a2b',
  wood: '#8b5a2b',
  woodLight: '#b48a5a',
  woodDark: '#4a2f1d',
  window: '#26323d',
  glass: '#6fa3c4',
  steel: '#6b7680',
  steelDark: '#3e454d',
  concrete: '#bdb8ad',
  grass: '#5f8f40',
  hay: '#d8b84e',
  wheat: '#d9b64a',
  soil: '#7a5a38',
};

class Yard extends Builder {
  /** Walls with a gable roof (ridge along x), door and windows on the front. */
  gable(
    at: V3,
    size: V3,
    look: { wall: string; roof: string; roofHeight?: number; door?: boolean; windows?: number },
  ): this {
    const [x, y, z] = at;
    const [w, h, d] = size;
    const rh = look.roofHeight ?? d * 0.55;
    this.add('box', look.wall, [x, y + h / 2, z], [w, h, d]);
    this.add('roof', look.roof, [x, y + h, z], [w + 0.08, rh, d + 0.1]);
    // Gable ends in wall colour under the roof overhang read as a proper house.
    if (look.door !== false)
      this.add(
        'box',
        C.woodDark,
        [x, y + Math.min(0.11, h * 0.36), z + d / 2 + 0.003],
        [0.09, Math.min(0.2, h * 0.68), 0.01],
      );
    const n = look.windows ?? 2;
    for (let i = 0; i < n; i++) {
      const wx =
        x + ((i + 0.5) / n - 0.5) * w * 0.8 + (n % 2 === 1 && i === (n - 1) / 2 ? 0.12 : 0);
      if (Math.abs(wx - x) < 0.07 && look.door !== false) continue;
      this.window([wx, y + h * 0.6, z + d / 2], 'z');
    }
    return this;
  }

  /** Window with a light frame, on a wall facing +z (`z`) or +x (`x`). */
  window(at: V3, facing: 'z' | 'x', size = 0.075): this {
    const [x, y, z] = at;
    const frame: V3 =
      facing === 'z' ? [size + 0.02, size + 0.02, 0.008] : [0.008, size + 0.02, size + 0.02];
    const pane: V3 = facing === 'z' ? [size, size, 0.012] : [0.012, size, size];
    this.add('box', '#f4f1ea', [x, y, z], frame);
    this.add('box', C.window, [x, y, z], pane);
    return this;
  }

  /** Brick or steel chimney with light bands. */
  chimney(at: V3, height: number, radius: number, color: string, band = '#e9e4dc'): this {
    const [x, y, z] = at;
    this.add('cylinder', color, [x, y + height / 2, z], [radius * 2, height, radius * 2]);
    for (const f of [0.72, 0.88])
      this.add(
        'cylinder',
        band,
        [x, y + height * f, z],
        [radius * 2.06, height * 0.05, radius * 2.06],
      );
    this.add('cylinder', '#2a2a2a', [x, y + height + 0.005, z], [radius * 2.1, 0.02, radius * 2.1]);
    return this;
  }

  barrel(at: V3, color = C.wood): this {
    const [x, y, z] = at;
    this.add('cylinder', color, [x, y + 0.05, z], [0.08, 0.1, 0.08]);
    this.add('cylinder', '#3a3a3a', [x, y + 0.075, z], [0.083, 0.01, 0.083]);
    this.add('cylinder', '#3a3a3a', [x, y + 0.025, z], [0.083, 0.01, 0.083]);
    return this;
  }

  /** Stack of logs along x. */
  logs(at: V3, length: number, rows: number, color = '#8a5a33'): this {
    const [x, y, z] = at;
    for (let r = 0; r < rows; r++) {
      const count = rows - r + 1;
      for (let i = 0; i < count; i++) {
        const lz = z + (i - (count - 1) / 2) * 0.07;
        this.add(
          'cylinder',
          color,
          [x, y + 0.035 + r * 0.06, lz],
          [0.07, length, 0.07],
          [0, 0, Math.PI / 2],
        );
      }
    }
    return this;
  }

  /** Small conifer sapling or bush. */
  tree(at: V3, height: number, color = '#3f7a3c'): this {
    const [x, y, z] = at;
    this.add('cylinder', C.timber, [x, y + height * 0.12, z], [0.03, height * 0.25, 0.03]);
    this.add(
      'cone',
      color,
      [x, y + height * 0.55, z],
      [height * 0.45, height * 0.8, height * 0.45],
    );
    return this;
  }

  /** Posts and a rail along a line. */
  fence(from: [number, number], to: [number, number], color = C.woodLight): this {
    const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
    const n = Math.max(2, Math.round(length / 0.14));
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      this.add(
        'box',
        color,
        [from[0] + (to[0] - from[0]) * t, 0.04, from[1] + (to[1] - from[1]) * t],
        [0.018, 0.08, 0.018],
      );
    }
    this.beam(color, [from[0], 0.065, from[1]], [to[0], 0.065, to[1]], 0.012);
    return this;
  }
}

/** A part that sways back and forth around y, like a flag in the wind. */
function Waving({ geometry, position }: { geometry: BufferGeometry; position: V3 }) {
  const sway = useRef<Group>(null);
  useFrame(({ clock }) => {
    if (sway.current) sway.current.rotation.y = Math.sin(clock.elapsedTime * 2.2) * 0.35 - 0.2;
  });
  return (
    <group position={position}>
      <group ref={sway}>
        <mesh geometry={geometry} castShadow>
          <meshStandardMaterial vertexColors flatShading roughness={0.85} />
        </mesh>
      </group>
    </group>
  );
}

function Model({ geometry }: { geometry: BufferGeometry }) {
  return (
    <mesh geometry={geometry} castShadow receiveShadow>
      <meshStandardMaterial vertexColors flatShading roughness={0.85} />
    </mesh>
  );
}

/** A part that turns around its local axis while `active`. */
function Spinner({
  geometry,
  position,
  rotation = [0, 0, 0],
  axis,
  speed,
  active,
}: {
  geometry: BufferGeometry;
  position: V3;
  rotation?: V3;
  axis: 'x' | 'y' | 'z';
  speed: number;
  active: boolean;
}) {
  const spin = useRef<Group>(null);
  useFrame((_, dt) => {
    if (active && spin.current) spin.current.rotation[axis] += dt * speed;
  });
  return (
    <group position={position} rotation={rotation}>
      <group ref={spin}>
        <mesh geometry={geometry} castShadow>
          <meshStandardMaterial vertexColors flatShading roughness={0.85} />
        </mesh>
      </group>
    </group>
  );
}

// ---------------------------------------------------------------------------------------------

function farm(): BufferGeometry {
  const b = new Yard();
  // Field with ripe rows and a green strip.
  b.add('box', C.soil, [-0.25, 0.015, 0.02], [0.62, 0.03, 0.9]);
  for (let i = 0; i < 6; i++) {
    const shade = i % 2 ? C.wheat : '#e2c25a';
    b.add('box', shade, [-0.25, 0.06, -0.37 + i * 0.13], [0.58, 0.07, 0.08]);
  }
  b.add('box', '#7aa84a', [-0.25, 0.04, 0.45], [0.58, 0.04, 0.06]);
  // Red barn with white trim and a hayloft door.
  b.gable([0.3, 0, -0.18], [0.4, 0.3, 0.36], {
    wall: '#a33b2a',
    roof: '#4d3a30',
    windows: 0,
    door: false,
  });
  b.add('box', C.wall, [0.3, 0.12, 0.003], [0.2, 0.22, 0.01]);
  b.add('box', '#7a2a1e', [0.3, 0.12, 0.006], [0.16, 0.19, 0.01]);
  b.beam(C.wall, [0.22, 0.03, 0.01], [0.38, 0.21, 0.01], 0.015);
  b.beam(C.wall, [0.38, 0.03, 0.01], [0.22, 0.21, 0.01], 0.015);
  b.add('box', C.wall, [0.3, 0.36, 0.003], [0.09, 0.08, 0.01]);
  // Silo with a dome.
  b.add('cylinder16', '#cfd3d6', [0.47, 0.26, 0.2], [0.17, 0.52, 0.17]);
  b.add('ball', '#9aa3aa', [0.47, 0.52, 0.2], [0.17, 0.12, 0.17]);
  for (const y of [0.12, 0.26, 0.4])
    b.add('cylinder16', '#aeb5bb', [0.47, y, 0.2], [0.175, 0.012, 0.175]);
  // Haystacks and a fence along the field.
  b.add('ball', C.hay, [0.18, 0.06, 0.32], [0.17, 0.13, 0.17]);
  b.add('ball', '#cfae46', [0.3, 0.05, 0.4], [0.12, 0.1, 0.12]);
  b.fence([-0.56, 0.5], [0.06, 0.5]);
  b.fence([-0.56, -0.45], [-0.56, 0.5]);
  return b.build();
}

function mill(): BufferGeometry {
  const b = new Yard();
  b.add('cylinder', C.stone, [0, 0.06, 0], [0.66, 0.12, 0.66]);
  b.add('taper', C.wall, [0, 0.55, 0], [0.56, 0.9, 0.56]);
  b.add('cone', C.roofDark, [0, 1.15, 0], [0.48, 0.32, 0.48]);
  b.add('ball', C.roofDark, [0, 1.32, 0], [0.06, 0.06, 0.06]);
  // Gallery around the tower.
  b.add('cylinder16', C.woodDark, [0, 0.5, 0], [0.7, 0.025, 0.7]);
  b.add('ring', C.woodLight, [0, 0.58, 0], [0.68, 0.68, 0.68], [Math.PI / 2, 0, 0]);
  // Door, windows and flour sacks.
  b.add('box', C.woodDark, [0, 0.13, 0.27], [0.12, 0.2, 0.02]);
  b.window([0, 0.75, 0.215], 'z', 0.06);
  b.window([0.2, 0.36, 0.18], 'z', 0.05);
  for (const [x, z] of [
    [0.22, 0.32],
    [0.3, 0.25],
    [0.26, 0.4],
  ] as const)
    b.add('ball', '#e8dcc0', [x, 0.05, z], [0.09, 0.1, 0.07]);
  b.add('box', C.woodLight, [-0.3, 0.05, 0.3], [0.18, 0.1, 0.12]);
  return b.build();
}

function millSails(): BufferGeometry {
  const b = new Yard();
  b.add('cylinder', C.woodDark, [0, 0, 0], [0.08, 0.08, 0.08], [Math.PI / 2, 0, 0]);
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    const dir = (r: number): V3 => [Math.sin(a) * r, Math.cos(a) * r, 0];
    b.beam(C.woodDark, dir(0), dir(0.7), 0.03);
    // Lattice sail on one side of the spar.
    const side: V3 = [Math.cos(a) * 0.08, -Math.sin(a) * 0.08, 0];
    const mid = dir(0.43);
    b.add(
      'box',
      '#efe6d2',
      [mid[0] + side[0], mid[1] + side[1], 0.005],
      [0.13, 0.5, 0.01],
      [0, 0, -a],
    );
    for (const r of [0.2, 0.33, 0.46, 0.6]) {
      const p = dir(r);
      b.add(
        'box',
        C.timber,
        [p[0] + side[0], p[1] + side[1], 0.012],
        [0.15, 0.012, 0.012],
        [0, 0, -a],
      );
    }
  }
  return b.build();
}

function bakery(): BufferGeometry {
  const b = new Yard();
  const w = 0.62;
  const d = 0.46;
  const h = 0.36;
  b.add('box', C.stone, [0, 0.025, 0], [w + 0.02, 0.05, d + 0.02]);
  b.gable([0, 0.04, 0], [w, h, d], { wall: C.plaster, roof: C.roof, roofHeight: 0.28, windows: 2 });
  // Half-timbering on the front and back.
  for (const z of [d / 2 + 0.004, -d / 2 - 0.004]) {
    for (const y of [0.05, 0.22, 0.39]) b.add('box', C.timber, [0, y, z], [w, 0.022, 0.008]);
    for (const x of [-w / 2 + 0.01, -0.1, 0.1, w / 2 - 0.01])
      b.add('box', C.timber, [x, 0.22, z], [0.022, h, 0.008]);
    b.beam(C.timber, [-w / 2 + 0.02, 0.06, z], [-0.1, 0.21, z], 0.018);
    b.beam(C.timber, [w / 2 - 0.02, 0.06, z], [0.1, 0.21, z], 0.018);
  }
  // Chimney (the smoke rises from its top), awning, oven, sign and goods.
  b.add('box', C.brick, [0.18, 0.56, -0.1], [0.09, 0.32, 0.09]);
  b.add('box', '#3a3a3a', [0.18, 0.725, -0.1], [0.1, 0.02, 0.1]);
  b.add('box', '#c8553d', [0, 0.26, d / 2 + 0.06], [0.24, 0.015, 0.12], [0.35, 0, 0]);
  b.add('box', '#f2e6cf', [0.02, 0.262, d / 2 + 0.06], [0.06, 0.016, 0.121], [0.35, 0, 0]);
  b.add('ball', C.stoneLight, [-0.42, 0.08, 0.05], [0.24, 0.18, 0.24]);
  b.add('box', '#2a2a2a', [-0.42, 0.05, 0.16], [0.07, 0.06, 0.02]);
  b.add('box', C.timber, [0.36, 0.2, 0.28], [0.015, 0.4, 0.015]);
  b.add('ball', '#d9a441', [0.36, 0.36, 0.3], [0.1, 0.07, 0.03]);
  b.barrel([0.42, 0, 0.12]);
  b.add('box', C.woodLight, [-0.32, 0.04, 0.32], [0.14, 0.08, 0.1]);
  b.add('ball', '#c98b3f', [-0.32, 0.1, 0.32], [0.08, 0.04, 0.05]);
  return b.build();
}

function fishery(): BufferGeometry {
  const b = new Yard();
  // Hut on stilts with a slate roof.
  for (const [x, z] of [
    [-0.32, -0.25],
    [0.12, -0.25],
    [-0.32, 0.12],
    [0.12, 0.12],
  ] as const)
    b.add('cylinder', C.woodDark, [x, 0.06, z], [0.04, 0.12, 0.04]);
  b.add('box', C.woodLight, [-0.1, 0.13, -0.06], [0.52, 0.03, 0.46]);
  b.gable([-0.1, 0.145, -0.1], [0.42, 0.26, 0.34], { wall: '#7a5a3a', roof: C.slate, windows: 1 });
  for (const y of [0.2, 0.26, 0.32])
    b.add('box', '#6a4d31', [-0.1, y, 0.072], [0.42, 0.008, 0.006]);
  // Drying rack with fish.
  for (const x of [0.22, 0.5]) b.add('box', C.timber, [x, 0.16, -0.2], [0.025, 0.32, 0.025]);
  b.add('box', C.timber, [0.36, 0.3, -0.2], [0.32, 0.02, 0.02]);
  for (let i = 0; i < 5; i++)
    b.add('ball', '#9fb2bf', [0.24 + i * 0.06, 0.24, -0.2], [0.035, 0.1, 0.02]);
  // Net on two poles, barrels, crates and a dinghy pulled up.
  for (const z of [0.15, 0.42]) b.add('box', C.timber, [0.48, 0.13, z], [0.02, 0.26, 0.02]);
  b.add('box', '#4f5a4a', [0.48, 0.15, 0.285], [0.01, 0.2, 0.26]);
  b.barrel([0.18, 0, 0.3], '#6b4a2b');
  b.barrel([0.26, 0, 0.36], '#7a5532');
  b.add('box', C.woodLight, [-0.36, 0.04, 0.38], [0.12, 0.08, 0.1]);
  b.add('ball', '#3f6f8a', [-0.12, 0.05, 0.4], [0.38, 0.1, 0.15], [0, 0.2, 0]);
  b.add('ball', '#e8e2d0', [-0.12, 0.07, 0.4], [0.32, 0.06, 0.11], [0, 0.2, 0]);
  return b.build();
}

function cannery(): BufferGeometry {
  const b = new Yard();
  const w = 0.92;
  const d = 0.6;
  b.add('box', C.concrete, [0, 0.03, 0], [w + 0.04, 0.06, d + 0.04]);
  b.add('box', C.brick, [0, 0.24, 0], [w, 0.38, d]);
  // Saw-tooth roof with north lights.
  for (let i = 0; i < 3; i++) {
    const x = -w / 2 + (i + 0.5) * (w / 3);
    b.add('box', '#7a8288', [x - 0.02, 0.5, 0], [w / 3, 0.02, d], [0, 0, -0.35]);
    b.add('box', '#9fc6dc', [x + w / 6 - 0.03, 0.49, 0], [0.015, 0.1, d - 0.04]);
  }
  // Windows in arches, loading door, ramp, pallets of cans.
  for (const x of [-0.33, -0.15, 0.15, 0.33]) b.window([x, 0.28, d / 2], 'z', 0.07);
  b.add('box', '#5c6268', [0, 0.14, d / 2 + 0.004], [0.16, 0.22, 0.01]);
  b.add('box', C.concrete, [0, 0.04, d / 2 + 0.08], [0.2, 0.04, 0.14]);
  b.chimney([0.38, 0.05, -0.22], 0.95, 0.05, C.brickDark);
  for (const [x, z] of [
    [-0.34, 0.42],
    [0.32, 0.44],
  ] as const) {
    b.add('box', C.woodLight, [x, 0.02, z], [0.16, 0.03, 0.12]);
    for (let i = 0; i < 4; i++)
      b.add(
        'cylinder',
        '#c0c6cc',
        [x - 0.04 + (i % 2) * 0.08, 0.06, z - 0.025 + Math.floor(i / 2) * 0.05],
        [0.045, 0.06, 0.045],
      );
    b.add('box', '#c0392b', [x, 0.065, z], [0.13, 0.015, 0.095]);
  }
  return b.build();
}

function forestry(): BufferGeometry {
  const b = new Yard();
  // Log cabin.
  b.add('box', '#7a5230', [-0.18, 0.16, -0.1], [0.46, 0.32, 0.36]);
  for (let i = 0; i < 5; i++) {
    const y = 0.03 + i * 0.065;
    b.add('cylinder', '#8a5f38', [-0.18, y, 0.085], [0.05, 0.5, 0.05], [0, 0, Math.PI / 2]);
    b.add('cylinder', '#8a5f38', [-0.18, y, -0.285], [0.05, 0.5, 0.05], [0, 0, Math.PI / 2]);
  }
  b.add('roof', '#4f5d35', [-0.18, 0.32, -0.1], [0.56, 0.22, 0.46]);
  b.add('box', C.stone, [-0.36, 0.45, -0.18], [0.08, 0.2, 0.08]);
  b.add('box', C.woodDark, [-0.12, 0.11, 0.115], [0.09, 0.2, 0.01]);
  b.window([-0.3, 0.2, 0.115], 'z', 0.06);
  // Log pile, chopping block with axe, saplings.
  b.logs([0.3, 0, -0.18], 0.4, 3);
  b.add('cylinder', '#9a6b3f', [0.2, 0.05, 0.25], [0.12, 0.1, 0.12]);
  b.add('box', C.timber, [0.2, 0.15, 0.27], [0.012, 0.12, 0.012], [0.4, 0, 0]);
  b.add('box', '#9aa3aa', [0.2, 0.2, 0.29], [0.05, 0.03, 0.01]);
  b.tree([0.45, 0, 0.3], 0.3);
  b.tree([0.38, 0, 0.42], 0.22, '#4b8a3d');
  b.tree([-0.45, 0, 0.32], 0.26);
  return b.build();
}

function sawmill(): BufferGeometry {
  const b = new Yard();
  // Open shed on posts.
  for (const [x, z] of [
    [-0.42, -0.26],
    [0.12, -0.26],
    [-0.42, 0.22],
    [0.12, 0.22],
  ] as const)
    b.add('box', C.woodDark, [x, 0.17, z], [0.04, 0.34, 0.04]);
  b.add('roof', C.roofDark, [-0.15, 0.34, -0.02], [0.66, 0.2, 0.62]);
  b.add('box', C.woodLight, [-0.15, 0.015, -0.02], [0.56, 0.03, 0.5]);
  // Saw bench and a log on it (the blade turns separately).
  b.add('box', C.wood, [-0.15, 0.08, -0.02], [0.5, 0.1, 0.12]);
  b.add('cylinder', '#8a5a33', [-0.32, 0.17, -0.02], [0.08, 0.2, 0.08], [0, 0, Math.PI / 2]);
  // Planks, a log pile and a sawdust heap.
  for (let i = 0; i < 5; i++)
    b.add('box', i % 2 ? '#d1a46b' : '#c99a5f', [0.36, 0.02 + i * 0.03, 0.12], [0.36, 0.025, 0.2]);
  for (let i = 0; i < 4; i++)
    b.add(
      'box',
      '#c99a5f',
      [0.36, 0.02 + i * 0.03, -0.2],
      [0.36, 0.025, 0.16],
      [0, 0.05 * (i % 2), 0],
    );
  b.logs([-0.2, 0, 0.4], 0.5, 2);
  b.add('ball', '#e2c48f', [0.08, 0.03, 0.36], [0.16, 0.07, 0.14]);
  return b.build();
}

function sawBlade(): BufferGeometry {
  const b = new Yard();
  b.add('cylinder16', '#c9ced3', [0, 0, 0], [0.16, 0.01, 0.16], [Math.PI / 2, 0, 0]);
  b.add('cylinder', '#555c63', [0, 0, 0], [0.03, 0.02, 0.03], [Math.PI / 2, 0, 0]);
  return b.build();
}

function mine(heap: string): BufferGeometry {
  const b = new Yard();
  // Rock outcrop at the back with the tunnel mouth in front.
  const rocks: [number, number, number, number, string][] = [
    [-0.15, -0.25, 0.62, 0.48, '#857d70'],
    [0.2, -0.3, 0.5, 0.36, '#958d80'],
    [-0.42, -0.1, 0.34, 0.28, '#7b7468'],
    [0.05, -0.05, 0.36, 0.22, '#8f8779'],
  ];
  for (const [x, z, s, h, color] of rocks)
    b.add('rock', color, [x, h * 0.35, z], [s, h, s * 0.9], [0.3, x * 4, 0]);
  b.add('box', '#151515', [-0.1, 0.1, 0.08], [0.16, 0.2, 0.06]);
  b.add('box', C.timber, [-0.19, 0.11, 0.11], [0.03, 0.22, 0.03]);
  b.add('box', C.timber, [-0.01, 0.11, 0.11], [0.03, 0.22, 0.03]);
  b.add('box', C.timber, [-0.1, 0.225, 0.11], [0.22, 0.035, 0.035]);
  // Rails out of the tunnel, a cart and the heap.
  for (const x of [-0.14, -0.06]) b.add('box', '#5b5f63', [x, 0.012, 0.3], [0.012, 0.012, 0.42]);
  for (let i = 0; i < 6; i++)
    b.add('box', C.woodDark, [-0.1, 0.006, 0.12 + i * 0.07], [0.14, 0.012, 0.025]);
  b.add('box', '#5a5f66', [-0.1, 0.06, 0.3], [0.12, 0.07, 0.16]);
  b.add('ball', heap, [-0.1, 0.1, 0.3], [0.1, 0.05, 0.13]);
  for (const z of [0.25, 0.35])
    for (const x of [-0.165, -0.035])
      b.add('cylinder', '#2a2a2a', [x, 0.03, z], [0.035, 0.012, 0.035], [0, 0, Math.PI / 2]);
  b.add('cone', heap, [0.3, 0.1, 0.3], [0.32, 0.2, 0.3]);
  // Headframe (the winding wheel turns separately).
  const hx = 0.3;
  const hz = -0.02;
  for (const [dx, dz] of [
    [-0.08, -0.08],
    [0.08, -0.08],
    [-0.04, 0.06],
    [0.04, 0.06],
  ] as const)
    b.beam(
      C.steelDark,
      [hx + dx * 1.4, 0, hz + dz * 1.4],
      [hx + dx * 0.6, 0.62, hz + dz * 0.3],
      0.025,
    );
  for (const y of [0.2, 0.4]) b.add('box', C.steelDark, [hx, y, hz], [0.2, 0.02, 0.16]);
  b.add('box', C.steelDark, [hx, 0.63, hz - 0.01], [0.14, 0.03, 0.1]);
  return b.build();
}

function windingWheel(): BufferGeometry {
  const b = new Yard();
  b.add('ring', '#b8433a', [0, 0, 0], [0.2, 0.2, 0.25]);
  for (let i = 0; i < 4; i++)
    b.add('box', '#b8433a', [0, 0, 0], [0.012, 0.19, 0.012], [0, 0, (i * Math.PI) / 4]);
  return b.build();
}

function steelworks(): BufferGeometry {
  const b = new Yard();
  b.add('box', C.concrete, [0, 0.03, 0], [1.06, 0.06, 0.8]);
  // Main hall with a monitor roof.
  b.add('box', '#55606b', [0.15, 0.27, 0.02], [0.66, 0.46, 0.56]);
  b.add('box', '#47515b', [0.15, 0.52, 0.02], [0.68, 0.04, 0.58]);
  b.add('box', '#5f6b76', [0.15, 0.58, 0.02], [0.66, 0.08, 0.2]);
  b.add('box', '#9fc6dc', [0.15, 0.58, 0.02], [0.62, 0.04, 0.205]);
  for (const x of [-0.08, 0.15, 0.38])
    b.add('box', '#3a434c', [x, 0.27, 0.3], [0.012, 0.46, 0.012]);
  // Blast furnace with skip incline, chimneys with warning bands.
  b.add('cylinder16', C.steelDark, [-0.32, 0.36, 0.2], [0.24, 0.72, 0.24]);
  b.add('cone', '#30363c', [-0.32, 0.8, 0.2], [0.24, 0.16, 0.24]);
  b.add('cylinder', '#30363c', [-0.32, 0.95, 0.2], [0.06, 0.18, 0.06]);
  b.beam('#6b7680', [-0.32, 0.88, 0.2], [-0.05, 0.4, 0.2], 0.03);
  b.beam('#8a6a40', [-0.48, 0.02, 0.38], [-0.36, 0.78, 0.22], 0.035);
  b.chimney([-0.3, 0.02, -0.2], 1.48, 0.06, '#b8433a', '#f2f0ea');
  b.chimney([0.05, 0.02, -0.2], 1.48, 0.06, '#b8433a', '#f2f0ea');
  // Hot slag heap, ingots on the yard.
  b.add('cone', '#3a3330', [0.42, 0.08, -0.3], [0.28, 0.16, 0.22]);
  for (let i = 0; i < 3; i++)
    b.add('box', '#7d8690', [0.4, 0.04 + i * 0.035, 0.38], [0.24, 0.03, 0.1]);
  return b.build();
}

function electronics(): BufferGeometry {
  const b = new Yard();
  b.add('box', '#7aa84a', [0, 0.01, 0.32], [1.0, 0.02, 0.22]);
  b.add('box', '#eef1f3', [0, 0.17, -0.06], [0.9, 0.3, 0.56]);
  // Glass ribbon windows all round, an upper storey, an entrance canopy.
  b.add('box', C.glass, [0, 0.2, -0.06], [0.905, 0.08, 0.565]);
  b.add('box', '#e3e7ea', [-0.12, 0.38, -0.1], [0.5, 0.14, 0.4]);
  b.add('box', C.glass, [-0.12, 0.39, -0.1], [0.505, 0.06, 0.405]);
  b.add('box', '#2f9e8f', [0.3, 0.27, 0.223], [0.22, 0.04, 0.01]);
  b.add('box', '#d8dde0', [0.05, 0.13, 0.28], [0.22, 0.015, 0.14]);
  for (const x of [-0.04, 0.14]) b.add('box', '#b9c0c5', [x, 0.065, 0.34], [0.015, 0.13, 0.015]);
  b.add('box', '#24313b', [0.05, 0.07, 0.225], [0.12, 0.14, 0.01]);
  // Rooftop: air conditioning units and solar panels.
  for (const x of [-0.3, -0.05]) {
    b.add('box', '#aab2b8', [x, 0.48, -0.1], [0.1, 0.06, 0.08]);
    b.add('cylinder', '#7d868d', [x, 0.515, -0.1], [0.06, 0.01, 0.06]);
  }
  for (let i = 0; i < 3; i++)
    b.add('box', '#26466b', [0.3, 0.35, -0.25 + i * 0.13], [0.26, 0.012, 0.11], [0.35, 0, 0]);
  // Trees on the lawn.
  b.tree([-0.38, 0, 0.36], 0.28, '#4b8a3d');
  b.tree([0.42, 0, 0.36], 0.24, '#4b8a3d');
  return b.build();
}

/** Limestone quarry: terraced cliff, cut blocks, a derrick, rubble and a dumper. */
function quarry(): BufferGeometry {
  const b = new Yard();
  const lime = ['#ddd7c7', '#d0c9b7', '#c6bfac'] as const;
  // Terraces cut into the cliff, highest at the back.
  lime.forEach((color, i) =>
    b.add(
      'box',
      color,
      [0, 0.07 + i * 0.13, -0.18 - i * 0.07],
      [0.96 - i * 0.12, 0.14, 0.38 - i * 0.08],
    ),
  );
  for (const [x, s] of [
    [-0.32, 0.22],
    [0.05, 0.28],
    [0.33, 0.2],
  ] as const)
    b.add('rock', '#cfc8b5', [x, 0.42, -0.36], [s, s * 0.6, s * 0.7]);
  b.add('ball', '#6f9a48', [-0.2, 0.47, -0.38], [0.18, 0.06, 0.12]);
  b.add('ball', '#6f9a48', [0.24, 0.46, -0.4], [0.14, 0.05, 0.1]);
  // Cut blocks and a rubble heap on the floor of the pit.
  for (const [x, z, r] of [
    [0.18, 0.18, 0.2],
    [0.3, 0.26, -0.3],
    [0.24, 0.34, 0.6],
  ] as const)
    b.add('box', '#e6e1d3', [x, 0.05, z], [0.12, 0.1, 0.1], [0, r, 0]);
  b.add('box', '#e6e1d3', [0.24, 0.13, 0.24], [0.1, 0.07, 0.09], [0, 0.4, 0]);
  b.add('cone', '#d4cdbb', [-0.05, 0.08, 0.2], [0.3, 0.16, 0.26]);
  // Derrick: mast, guy beam and boom with a hanging block.
  b.add('cylinder', C.woodDark, [-0.38, 0.32, 0.1], [0.035, 0.64, 0.035]);
  b.beam(C.woodDark, [-0.38, 0.6, 0.1], [-0.05, 0.5, 0.12], 0.025);
  b.beam('#5c6268', [-0.05, 0.5, 0.12], [-0.05, 0.28, 0.12], 0.008);
  b.add('box', '#e6e1d3', [-0.05, 0.24, 0.12], [0.09, 0.07, 0.08]);
  // Small dumper truck.
  b.add('box', '#e0a526', [0.36, 0.06, 0.02], [0.2, 0.07, 0.12]);
  b.add('box', '#e0a526', [0.25, 0.1, 0.02], [0.07, 0.12, 0.11]);
  b.add('box', C.glass, [0.215, 0.12, 0.02], [0.005, 0.05, 0.09]);
  b.add('box', '#c9c2af', [0.39, 0.11, 0.02], [0.13, 0.04, 0.1]);
  for (const x of [0.27, 0.42])
    for (const z of [-0.045, 0.085])
      b.add('cylinder', '#2b2b2b', [x, 0.03, z], [0.06, 0.02, 0.06], [Math.PI / 2, 0, 0]);
  // Site hut.
  b.gable([-0.3, 0, 0.36], [0.24, 0.16, 0.16], { wall: C.plaster, roof: C.slate, windows: 1 });
  return b.build();
}

/** Cement works: preheater tower, inclined rotary kiln, silos, chimney and bagged cement. */
function cementWorks(): BufferGeometry {
  const b = new Yard();
  b.add('box', C.concrete, [0, 0.03, 0], [1.06, 0.06, 0.82]);
  // Preheater tower with platforms.
  b.add('box', '#9aa1a6', [-0.32, 0.46, -0.18], [0.22, 0.86, 0.22]);
  for (let i = 0; i < 4; i++)
    b.add('box', '#6b7680', [-0.32, 0.2 + i * 0.2, -0.18], [0.26, 0.02, 0.26]);
  b.add('cylinder', '#7d868d', [-0.32, 0.93, -0.18], [0.1, 0.08, 0.1]);
  // Rotary kiln on piers, falling gently towards the cooler.
  b.add('cylinder16', '#8a6a52', [0.05, 0.2, 0.1], [0.13, 0.78, 0.13], [0, 0, Math.PI / 2 - 0.08]);
  for (const x of [-0.2, 0.05, 0.3])
    b.add('box', C.concrete, [x, 0.1, 0.1], [0.05, 0.14 + (0.05 - x) * 0.08, 0.14]);
  b.add('ring', '#5c6268', [-0.1, 0.21, 0.1], [0.16, 0.16, 0.16], [0, Math.PI / 2, 0]);
  b.add('ring', '#5c6268', [0.2, 0.19, 0.1], [0.16, 0.16, 0.16], [0, Math.PI / 2, 0]);
  b.add('box', '#7d868d', [0.42, 0.12, 0.1], [0.1, 0.18, 0.16]);
  // Silos with a conveyor from the kiln end.
  for (const [x, z] of [
    [0.2, -0.24],
    [0.4, -0.24],
  ] as const) {
    b.add('cylinder16', '#e3e1da', [x, 0.38, z], [0.18, 0.7, 0.18]);
    b.add('cone', '#c9c6bd', [x, 0.78, z], [0.18, 0.1, 0.18]);
  }
  b.beam('#5c6268', [0.42, 0.2, 0.05], [0.3, 0.8, -0.24], 0.03);
  // Chimney and pallets of cement bags.
  b.chimney([-0.44, 0.02, 0.2], 1.25, 0.05, '#bdb8ad', '#c0392b');
  for (const [x, z] of [
    [-0.18, 0.34],
    [0.06, 0.34],
  ] as const) {
    b.add('box', C.woodLight, [x, 0.07, z], [0.16, 0.025, 0.12]);
    for (let i = 0; i < 2; i++)
      b.add('box', '#cfc6ae', [x, 0.1 + i * 0.04, z], [0.14, 0.035, 0.1], [0, i * 0.08, 0]);
  }
  return b.build();
}

/** Cotton field: rows of bushes with white bolls, a planter's house, bales and a cart. */
function cottonFarm(): BufferGeometry {
  const b = new Yard();
  b.add('box', '#8a6a44', [-0.2, 0.015, 0.02], [0.66, 0.03, 0.9]);
  for (let row = 0; row < 5; row++) {
    const z = -0.36 + row * 0.18;
    for (let i = 0; i < 5; i++) {
      const x = -0.46 + i * 0.13;
      b.add('ball', '#4f7f3a', [x, 0.06, z], [0.1, 0.08, 0.1]);
      b.add('ball', '#f6f4ee', [x + 0.02, 0.1, z - 0.01], [0.04, 0.035, 0.04]);
      b.add('ball', '#f6f4ee', [x - 0.025, 0.09, z + 0.02], [0.035, 0.03, 0.035]);
    }
  }
  // Planter's house with a veranda.
  b.gable([0.32, 0, -0.22], [0.36, 0.24, 0.28], { wall: '#f2e9d6', roof: '#6b8a9a', windows: 2 });
  b.add('box', C.woodLight, [0.32, 0.12, -0.05], [0.38, 0.01, 0.08]);
  for (const x of [0.15, 0.32, 0.49]) b.add('box', C.wall, [x, 0.06, -0.015], [0.015, 0.12, 0.015]);
  // Cotton bales wrapped in jute and a hand cart.
  for (const [x, z] of [
    [0.24, 0.22],
    [0.36, 0.24],
    [0.3, 0.34],
  ] as const) {
    b.add('box', '#efe9da', [x, 0.06, z], [0.1, 0.12, 0.09]);
    b.add('box', '#b08a55', [x, 0.06, z], [0.105, 0.015, 0.095]);
  }
  b.add('box', C.wood, [0.47, 0.08, 0.32], [0.14, 0.04, 0.1]);
  b.add('ball', '#f6f4ee', [0.47, 0.12, 0.32], [0.12, 0.06, 0.08]);
  for (const z of [0.26, 0.38])
    b.add('cylinder', C.woodDark, [0.47, 0.04, z], [0.07, 0.015, 0.07], [Math.PI / 2, 0, 0]);
  return b.build();
}

/** Spinning mill: tall brick mill with rows of windows, a stair tower, water tank and chimney. */
function spinningMill(): BufferGeometry {
  const b = new Yard();
  b.add('box', C.concrete, [0, 0.02, 0], [1.0, 0.04, 0.7]);
  b.add('box', C.brick, [-0.05, 0.3, -0.06], [0.78, 0.56, 0.4]);
  b.add('box', '#5a4a42', [-0.05, 0.6, -0.06], [0.82, 0.04, 0.44]);
  for (let floor = 0; floor < 3; floor++)
    for (let i = 0; i < 6; i++) b.window([-0.38 + i * 0.13, 0.12 + floor * 0.16, 0.14], 'z', 0.06);
  b.add('box', C.brickDark, [-0.05, 0.2, 0.142], [0.8, 0.015, 0.01]);
  b.add('box', C.brickDark, [-0.05, 0.36, 0.142], [0.8, 0.015, 0.01]);
  // Stair tower with a pyramid roof and a clock.
  b.add('box', C.brickDark, [0.38, 0.38, -0.06], [0.16, 0.76, 0.16]);
  b.add('pyramid', C.slate, [0.38, 0.84, -0.06], [0.2, 0.16, 0.2]);
  b.add('cylinder16', '#f4f1ea', [0.38, 0.62, 0.021], [0.08, 0.01, 0.08], [Math.PI / 2, 0, 0]);
  // Water tank on the roof, chimney, bales by the door.
  b.add('cylinder', C.wood, [-0.3, 0.7, -0.1], [0.12, 0.12, 0.12]);
  b.add('cone', C.woodDark, [-0.3, 0.8, -0.1], [0.14, 0.08, 0.14]);
  b.chimney([-0.44, 0.02, -0.28], 1.05, 0.05, C.brickDark);
  b.add('box', '#5c4636', [0.12, 0.09, 0.145], [0.1, 0.16, 0.01]);
  for (const x of [0.25, 0.35]) b.add('box', '#efe9da', [x, 0.07, 0.26], [0.08, 0.1, 0.08]);
  b.add('box', '#d9c27a', [-0.3, 0.05, 0.26], [0.12, 0.06, 0.08]);
  b.add('box', '#c75b5b', [-0.16, 0.05, 0.26], [0.12, 0.06, 0.08]);
  return b.build();
}

/** Weaving mill: long single-storey shed with saw-tooth roof lights and bolts of cloth outside. */
function weavingMill(): BufferGeometry {
  const b = new Yard();
  const w = 0.96;
  const d = 0.56;
  b.add('box', C.concrete, [0, 0.02, 0], [w + 0.06, 0.04, d + 0.2]);
  b.add('box', '#c9b79a', [0, 0.17, -0.06], [w, 0.3, d]);
  for (let i = 0; i < 4; i++) {
    const x = -w / 2 + (i + 0.5) * (w / 4);
    b.add('box', '#7a8288', [x - 0.02, 0.36, -0.06], [w / 4, 0.02, d], [0, 0, -0.4]);
    b.add('box', '#9fc6dc', [x + w / 8 - 0.03, 0.35, -0.06], [0.015, 0.1, d - 0.04]);
  }
  for (const x of [-0.36, -0.2, 0.2, 0.36]) b.window([x, 0.18, d / 2 - 0.06], 'z', 0.07);
  b.add('box', '#3e454d', [0, 0.12, d / 2 - 0.055], [0.18, 0.2, 0.01]);
  // Bolts of cloth on a rack and a delivery handcart.
  const colors = ['#4a6fa5', '#c0392b', '#2e8b57', '#e0a526', '#8e44ad'];
  b.add('box', C.woodLight, [-0.2, 0.03, 0.34], [0.5, 0.02, 0.12]);
  colors.forEach((c, i) =>
    b.add('cylinder', c, [-0.4 + i * 0.1, 0.08, 0.34], [0.07, 0.11, 0.07], [Math.PI / 2, 0, 0]),
  );
  colors
    .slice(0, 3)
    .forEach((c, i) =>
      b.add('cylinder', c, [-0.35 + i * 0.1, 0.15, 0.34], [0.07, 0.11, 0.07], [Math.PI / 2, 0, 0]),
    );
  b.add('box', '#5c6268', [0.34, 0.06, 0.34], [0.16, 0.03, 0.1]);
  b.add('box', '#d9c27a', [0.34, 0.1, 0.34], [0.12, 0.05, 0.08]);
  return b.build();
}

/** Clothing factory: modern hall with a showroom, sign band, rooftop vents and a delivery van. */
function clothingFactory(): BufferGeometry {
  const b = new Yard();
  b.add('box', C.concrete, [0, 0.02, 0], [1.02, 0.04, 0.78]);
  b.add('box', '#f2eee6', [-0.08, 0.22, -0.1], [0.78, 0.4, 0.48]);
  b.add('box', '#d9d4ca', [-0.08, 0.43, -0.1], [0.8, 0.03, 0.5]);
  // Showroom with big windows and a striped awning.
  b.add('box', C.glass, [-0.24, 0.16, 0.145], [0.4, 0.22, 0.01]);
  for (const x of [-0.37, -0.24, -0.11])
    b.add('box', '#e3e7ea', [x, 0.16, 0.152], [0.012, 0.22, 0.01]);
  for (let i = 0; i < 5; i++)
    b.add(
      'box',
      i % 2 ? '#f4efe4' : '#8e44ad',
      [-0.4 + i * 0.08, 0.31, 0.2],
      [0.08, 0.015, 0.11],
      [0.35, 0, 0],
    );
  b.add('box', '#2e8b57', [0.15, 0.36, 0.143], [0.3, 0.06, 0.01]);
  b.add('box', '#3e454d', [0.18, 0.13, 0.146], [0.16, 0.2, 0.01]);
  // Clothes rack in the window.
  b.add('box', '#9aa3aa', [-0.24, 0.2, 0.12], [0.3, 0.008, 0.008]);
  ['#c0392b', '#4a6fa5', '#e0a526', '#2e8b57'].forEach((c, i) =>
    b.add('box', c, [-0.34 + i * 0.07, 0.14, 0.12], [0.05, 0.11, 0.02]),
  );
  // Rooftop vents and a delivery van in front.
  for (const x of [-0.3, 0.05, 0.25]) b.add('box', '#aab2b8', [x, 0.48, -0.2], [0.09, 0.06, 0.09]);
  b.add('box', '#f4f1ea', [0.32, 0.09, 0.3], [0.26, 0.13, 0.13]);
  b.add('box', '#8e44ad', [0.32, 0.09, 0.367], [0.24, 0.03, 0.005]);
  b.add('box', '#f4f1ea', [0.16, 0.07, 0.3], [0.08, 0.1, 0.12]);
  b.add('box', C.glass, [0.12, 0.09, 0.3], [0.005, 0.05, 0.1]);
  for (const x of [0.17, 0.4])
    for (const z of [0.235, 0.365])
      b.add('cylinder', '#2b2b2b', [x, 0.03, z], [0.06, 0.02, 0.06], [Math.PI / 2, 0, 0]);
  return b.build();
}

/** Sugar cane field: tall green stalks in rows, a field shelter, cut bundles and an ox cart. */
function sugarPlantation(): BufferGeometry {
  const b = new Yard();
  b.add('box', '#7a5a38', [-0.18, 0.015, 0.02], [0.7, 0.03, 0.9]);
  for (let row = 0; row < 5; row++)
    for (let i = 0; i < 6; i++) {
      const x = -0.48 + i * 0.12 + (row % 2) * 0.04;
      const z = -0.36 + row * 0.18;
      const h = 0.24 + ((i * 7 + row * 3) % 5) * 0.025;
      b.add('cylinder', '#8fbf4f', [x, h / 2, z], [0.025, h, 0.025]);
      b.add('cone', '#5f9a3a', [x, h + 0.02, z], [0.09, 0.1, 0.09]);
    }
  // Open shelter with a thatched roof.
  for (const [x, z] of [
    [0.24, -0.34],
    [0.48, -0.34],
    [0.24, -0.1],
    [0.48, -0.1],
  ] as const)
    b.add('box', C.woodDark, [x, 0.11, z], [0.025, 0.22, 0.025]);
  b.add('roof', '#c9a85a', [0.36, 0.22, -0.22], [0.34, 0.12, 0.34]);
  // Bundles of cut cane and a cart.
  for (const z of [0.18, 0.26])
    b.add('cylinder', '#a6c867', [0.3, 0.04, z], [0.07, 0.3, 0.07], [0, 0, Math.PI / 2]);
  b.add('box', C.wood, [0.42, 0.09, 0.36], [0.2, 0.04, 0.12]);
  b.add('cylinder', '#a6c867', [0.42, 0.14, 0.36], [0.08, 0.2, 0.08], [0, 0, Math.PI / 2]);
  for (const z of [0.29, 0.43])
    b.add('cylinder', C.woodDark, [0.42, 0.05, z], [0.09, 0.015, 0.09], [Math.PI / 2, 0, 0]);
  return b.build();
}

/** Sugar mill: stone boiling house with a tall chimney, crushing rollers and sacks of sugar. */
function sugarMill(): BufferGeometry {
  const b = new Yard();
  b.add('box', C.concrete, [0, 0.02, 0], [1.0, 0.04, 0.72]);
  b.gable([-0.1, 0.04, -0.12], [0.62, 0.3, 0.36], { wall: C.stoneLight, roof: C.roof, windows: 3 });
  b.chimney([0.32, 0.04, -0.24], 1.15, 0.06, C.brick);
  // Crushing mill: three rollers under a small roof, a cane heap beside it.
  for (let i = 0; i < 3; i++)
    b.add(
      'cylinder16',
      '#5c6268',
      [0.32 + (i - 1) * 0.06, 0.12 + (i === 1 ? 0.05 : 0), 0.16],
      [0.07, 0.18, 0.07],
      [Math.PI / 2, 0, 0],
    );
  b.add('box', C.woodDark, [0.32, 0.27, 0.16], [0.24, 0.02, 0.24]);
  for (const x of [0.21, 0.43]) b.add('box', C.woodDark, [x, 0.14, 0.16], [0.02, 0.26, 0.02]);
  b.add('cone', '#a6c867', [0.42, 0.07, 0.36], [0.22, 0.12, 0.16]);
  // Sacks of sugar on pallets.
  for (const [x, z] of [
    [-0.3, 0.28],
    [-0.1, 0.3],
  ] as const) {
    b.add('box', C.woodLight, [x, 0.05, z], [0.16, 0.02, 0.12]);
    for (let i = 0; i < 3; i++)
      b.add(
        'ball',
        '#f2ede1',
        [x - 0.04 + (i % 2) * 0.08, 0.09 + Math.floor(i / 2) * 0.05, z],
        [0.08, 0.06, 0.1],
      );
  }
  return b.build();
}

/** Cooperage: timber workshop with a barrel stack, staves and a hoop fire. */
function cooperage(): BufferGeometry {
  const b = new Yard();
  b.gable([-0.18, 0, -0.14], [0.5, 0.26, 0.34], { wall: '#a87a4a', roof: C.roofDark, windows: 2 });
  b.add('box', C.woodDark, [-0.18, 0.03, -0.14], [0.52, 0.06, 0.36]);
  // Pyramid of barrels and a few standing ones.
  for (let i = 0; i < 3; i++) b.barrel([0.22 + i * 0.1, 0, -0.2], i % 2 ? '#7a5532' : '#6b4a2b');
  for (let i = 0; i < 2; i++)
    b.add(
      'cylinder',
      '#7a5532',
      [0.27 + i * 0.1, 0.13, -0.2],
      [0.09, 0.12, 0.09],
      [Math.PI / 2, 0, 0],
    );
  for (const [x, z] of [
    [0.4, 0.2],
    [0.3, 0.3],
    [-0.36, 0.3],
  ] as const)
    b.barrel([x, 0, z], '#7a5532');
  // Staves leaning on a rack, hoops, workbench and a small fire.
  b.add('box', C.woodDark, [0.05, 0.1, 0.12], [0.3, 0.02, 0.02]);
  for (let i = 0; i < 6; i++)
    b.add('box', C.woodLight, [-0.07 + i * 0.05, 0.08, 0.14], [0.03, 0.16, 0.008], [-0.2, 0, 0]);
  b.add('ring', '#3e454d', [-0.12, 0.1, 0.3], [0.12, 0.12, 0.12], [Math.PI / 2, 0, 0]);
  b.add('ring', '#3e454d', [-0.12, 0.12, 0.3], [0.1, 0.1, 0.1], [Math.PI / 2, 0, 0]);
  b.add('cone', '#e07a2a', [0.14, 0.05, 0.36], [0.07, 0.08, 0.07]);
  b.add('cylinder', C.stone, [0.14, 0.015, 0.36], [0.12, 0.03, 0.12]);
  return b.build();
}

/** Rum distillery: brick still house with copper pot stills, a cask warehouse and a sign. */
function distillery(): BufferGeometry {
  const b = new Yard();
  const copper = '#c07a45';
  b.add('box', C.concrete, [0, 0.02, 0], [1.02, 0.04, 0.76]);
  // Still house with tall windows and an open front showing the stills.
  b.add('box', C.brick, [-0.18, 0.22, -0.12], [0.56, 0.4, 0.4]);
  b.add('roof', C.slate, [-0.18, 0.42, -0.12], [0.62, 0.2, 0.46]);
  b.add('box', '#3a2a22', [-0.18, 0.18, 0.082], [0.42, 0.28, 0.01]);
  for (const x of [-0.32, -0.04]) {
    b.add('ball', copper, [x, 0.14, 0.16], [0.16, 0.18, 0.16]);
    b.add('cone', copper, [x, 0.27, 0.16], [0.07, 0.12, 0.07]);
    b.beam(copper, [x, 0.33, 0.16], [x + 0.12, 0.24, 0.24], 0.015);
  }
  b.chimney([-0.4, 0.04, -0.26], 0.95, 0.045, C.brickDark);
  // Cask warehouse with barrels in racks.
  b.gable([0.32, 0.04, -0.14], [0.3, 0.26, 0.36], { wall: C.wall, roof: C.roofDark, windows: 1 });
  for (let row = 0; row < 2; row++)
    for (let i = 0; i < 3; i++)
      b.add(
        'cylinder',
        '#7a5532',
        [0.22 + i * 0.1, 0.07 + row * 0.08, 0.16],
        [0.08, 0.11, 0.08],
        [Math.PI / 2, 0, 0],
      );
  b.add('box', C.woodDark, [0.32, 0.03, 0.16], [0.32, 0.02, 0.12]);
  // Hanging sign with a bottle.
  b.add('box', C.woodDark, [0.08, 0.3, 0.3], [0.015, 0.3, 0.015]);
  b.add('box', '#2b1d14', [0.13, 0.4, 0.3], [0.1, 0.07, 0.01]);
  b.add('cylinder', '#8a4a1f', [0.13, 0.4, 0.307], [0.025, 0.05, 0.01]);
  return b.build();
}

/** Coffee plantation: terraced slope with shrubs full of red cherries, shade trees and a drying patio. */
function coffeePlantation(): BufferGeometry {
  const b = new Yard();
  const leaf = ['#2f6a35', '#3a7a3c', '#2a5e30'] as const;
  // Three terraces climbing towards the back, each with a low stone edge and a row of shrubs.
  for (let t = 0; t < 3; t++) {
    const z = 0.02 - t * 0.17;
    const y = t * 0.07;
    b.add(
      'box',
      t ? '#6e5233' : '#7a5a38',
      [-0.14, (y + 0.07) / 2, z - 0.06],
      [0.78, y + 0.07, 0.22],
    );
    b.add('box', C.stone, [-0.14, y + 0.04, z + 0.05], [0.8, 0.08, 0.03]);
    for (let i = 0; i < 6; i++) {
      const x = -0.48 + i * 0.13 + (t % 2) * 0.04;
      const s = 0.1 + ((i + t) % 3) * 0.012;
      b.add('ball', leaf[(i + t) % 3] ?? C.grass, [x, y + 0.1 + s / 2, z - 0.04], [s, s * 1.2, s]);
      for (const [dx, dy] of [
        [0.03, 0.02],
        [-0.028, 0.045],
        [0.01, 0.07],
      ] as const)
        b.add('ball', '#b8322a', [x + dx, y + 0.1 + dy, z + 0.01], [0.022, 0.022, 0.022]);
    }
  }
  // Tall shade trees with broad crowns at the top of the slope.
  for (const [x, z] of [
    [-0.44, -0.42],
    [0.1, -0.44],
  ] as const) {
    b.add('cylinder', C.timber, [x, 0.38, z], [0.035, 0.5, 0.035]);
    b.add('ball', '#4f8a3e', [x, 0.66, z], [0.3, 0.12, 0.26]);
    b.add('ball', '#5f9a48', [x + 0.05, 0.7, z + 0.03], [0.18, 0.08, 0.16]);
  }
  // Planter's house with a green tin roof and a veranda.
  b.gable([0.38, 0, -0.26], [0.3, 0.22, 0.26], { wall: '#f4ecd8', roof: '#4f7a5a', windows: 1 });
  b.add('box', C.woodLight, [0.38, 0.11, -0.1], [0.32, 0.01, 0.07]);
  for (const x of [0.24, 0.52]) b.add('box', C.wall, [x, 0.055, -0.07], [0.015, 0.11, 0.015]);
  // Drying patio: beans spread out in two shades, a rake and jute sacks.
  b.add('box', C.concrete, [0.33, 0.012, 0.24], [0.4, 0.024, 0.34]);
  b.add('box', '#a0522d', [0.27, 0.027, 0.22], [0.2, 0.008, 0.24]);
  b.add('box', '#6b3a1f', [0.43, 0.027, 0.22], [0.12, 0.008, 0.24]);
  b.beam(C.woodLight, [0.18, 0.03, 0.4], [0.3, 0.16, 0.38], 0.012);
  for (const [x, z] of [
    [0.48, 0.42],
    [0.42, 0.44],
  ] as const) {
    b.add('box', '#b08a55', [x, 0.06, z], [0.07, 0.11, 0.06]);
    b.add('box', '#8a6a3e', [x, 0.115, z], [0.05, 0.02, 0.04]);
  }
  return b.build();
}

/** Coffee roastery: plastered town house with an awning, a big drum roaster, chimney and sacks. */
function roastery(): BufferGeometry {
  const b = new Yard();
  b.add('box', C.concrete, [0, 0.02, 0], [1.0, 0.04, 0.74]);
  // Two-storey roast house with a shop front.
  b.gable([-0.16, 0.04, -0.14], [0.58, 0.42, 0.36], {
    wall: '#e8d6b8',
    roof: C.roof,
    door: false,
    windows: 0,
  });
  for (let i = 0; i < 4; i++) b.window([-0.38 + i * 0.145, 0.36, 0.04], 'z', 0.065);
  b.add('box', C.glass, [-0.28, 0.17, 0.042], [0.22, 0.16, 0.01]);
  b.add('box', '#f4f1ea', [-0.28, 0.17, 0.045], [0.012, 0.16, 0.01]);
  b.add('box', '#4a2c1a', [0.0, 0.15, 0.042], [0.09, 0.18, 0.01]);
  // Striped awning and a sign with a cup.
  for (let i = 0; i < 6; i++)
    b.add(
      'box',
      i % 2 ? '#f4efe4' : '#7a3b22',
      [-0.4 + i * 0.07, 0.27, 0.09],
      [0.07, 0.012, 0.1],
      [0.4, 0, 0],
    );
  b.add('box', '#3a2418', [-0.16, 0.425, 0.043], [0.26, 0.05, 0.01]);
  b.add('cylinder', '#f4f1ea', [-0.16, 0.425, 0.05], [0.03, 0.03, 0.01], [Math.PI / 2, 0, 0]);
  // Roasting shed: open front with a drum roaster on legs and a cooling tray.
  b.add('box', '#9c8a76', [0.32, 0.2, -0.16], [0.34, 0.32, 0.3]);
  b.add('box', '#5d4a3e', [0.32, 0.37, -0.1], [0.38, 0.025, 0.42], [-0.12, 0, 0]);
  b.add('box', '#2a221c', [0.32, 0.16, -0.005], [0.26, 0.24, 0.01]);
  for (const x of [0.24, 0.4]) b.add('box', '#2b2b2b', [x, 0.07, 0.07], [0.02, 0.1, 0.02]);
  b.add('box', '#3e454d', [0.32, 0.1, 0.07], [0.18, 0.04, 0.1]);
  b.add('cone', '#6b7680', [0.28, 0.31, 0.07], [0.08, 0.1, 0.08], [0, 0, Math.PI]);
  b.add('cylinder16', '#6b7680', [0.38, 0.06, 0.2], [0.16, 0.025, 0.16]);
  b.add('cylinder16', '#4a2c1a', [0.38, 0.075, 0.2], [0.14, 0.01, 0.14]);
  b.chimney([0.44, 0.04, -0.26], 0.9, 0.04, '#7a7f84', '#c9c2b4');
  // Jute sacks of green beans on a pallet and a hand truck.
  b.add('box', C.woodLight, [-0.24, 0.05, 0.28], [0.26, 0.02, 0.14]);
  for (let i = 0; i < 5; i++)
    b.add(
      'ball',
      '#b08a55',
      [-0.33 + (i % 3) * 0.09, 0.09 + Math.floor(i / 3) * 0.05, 0.28],
      [0.09, 0.06, 0.11],
    );
  b.add('box', '#3e454d', [0.08, 0.08, 0.3], [0.015, 0.14, 0.015], [0.25, 0, 0]);
  b.add('ball', '#6b4226', [0.08, 0.06, 0.33], [0.08, 0.07, 0.08]);
  return b.build();
}

/** Drum of the roaster, turning while producing (axis along x). */
function roasterDrum(): BufferGeometry {
  const b = new Yard();
  b.add('cylinder16', '#b07a45', [0, 0, 0], [0.13, 0.15, 0.13], [0, 0, Math.PI / 2]);
  for (const x of [-0.05, 0.05])
    b.add('ring', '#3e454d', [x, 0, 0], [0.14, 0.14, 0.14], [0, Math.PI / 2, 0]);
  b.add('box', '#3e454d', [0.08, 0, 0], [0.01, 0.12, 0.02]);
  return b.build();
}

/** Cocoa plantation: cocoa trees with pods on the trunks, banana plants, fermenting boxes. */
function cocoaPlantation(): BufferGeometry {
  const b = new Yard();
  b.add('box', '#5e4a30', [-0.16, 0.012, 0.0], [0.74, 0.024, 0.92]);
  b.add('box', '#7a6a3a', [-0.16, 0.026, 0.0], [0.7, 0.006, 0.88]);
  const pods = ['#e0a526', '#d0702a', '#b5452a', '#c8a832'] as const;
  for (let row = 0; row < 3; row++)
    for (let i = 0; i < 3; i++) {
      const x = -0.42 + i * 0.2 + (row % 2) * 0.08;
      const z = -0.32 + row * 0.26;
      const h = 0.3 + ((i + row) % 3) * 0.03;
      b.add('cylinder', '#6b4a2b', [x, h / 2, z], [0.03, h, 0.03]);
      b.add('ball', '#2f6a35', [x, h + 0.04, z], [0.2, 0.12, 0.18]);
      b.add('ball', '#3d7f3e', [x + 0.04, h + 0.08, z - 0.02], [0.12, 0.08, 0.12]);
      for (let p = 0; p < 4; p++) {
        const a = p * 1.7 + i;
        b.add(
          'ball',
          pods[(p + i + row) % 4] ?? '#d0702a',
          [x + Math.cos(a) * 0.022, 0.1 + p * 0.045, z + Math.sin(a) * 0.022],
          [0.024, 0.04, 0.024],
        );
      }
    }
  // Banana plants giving shade along the edge.
  for (const [x, z] of [
    [-0.5, 0.4],
    [-0.2, 0.42],
  ] as const) {
    b.add('cylinder', '#8aa04a', [x, 0.12, z], [0.04, 0.24, 0.04]);
    for (let k = 0; k < 5; k++)
      b.add(
        'box',
        '#5fa040',
        [x + Math.cos(k * 1.26) * 0.06, 0.25, z + Math.sin(k * 1.26) * 0.06],
        [0.14, 0.006, 0.05],
        [0, -k * 1.26, 0.5],
        'YXZ',
      );
  }
  // Drying rack under a thatched roof, beans spread out in the sun.
  for (const [x, z] of [
    [0.24, -0.38],
    [0.5, -0.38],
    [0.24, -0.08],
    [0.5, -0.08],
  ] as const)
    b.add('box', C.woodDark, [x, 0.1, z], [0.022, 0.2, 0.022]);
  b.add('box', C.woodLight, [0.37, 0.08, -0.23], [0.3, 0.015, 0.3]);
  b.add('box', '#8a4a24', [0.37, 0.09, -0.23], [0.26, 0.008, 0.26]);
  b.add('roof', '#c9a85a', [0.37, 0.2, -0.23], [0.36, 0.12, 0.36]);
  // Fermenting boxes covered with banana leaves, a pod heap and baskets.
  for (let i = 0; i < 3; i++) {
    const x = 0.2 + i * 0.12;
    b.add('box', C.wood, [x, 0.05, 0.12], [0.1, 0.1, 0.1]);
    b.add('box', '#5fa040', [x, 0.103, 0.12], [0.1, 0.008, 0.1]);
  }
  b.add('cone', '#d0702a', [0.3, 0.05, 0.32], [0.18, 0.1, 0.14]);
  for (const [x, z] of [
    [0.46, 0.3],
    [0.48, 0.42],
  ] as const) {
    b.add('cylinder', '#b48a5a', [x, 0.035, z], [0.08, 0.07, 0.08]);
    b.add('ball', '#e0a526', [x, 0.075, z], [0.06, 0.03, 0.06]);
  }
  return b.build();
}

/** Chocolate factory: brick hall with cocoa silos, conveyor bridge, chimney, dock and a van. */
function chocolateFactory(): BufferGeometry {
  const b = new Yard();
  const brown = '#5a3420';
  b.add('box', C.concrete, [0, 0.02, 0], [1.04, 0.04, 0.8]);
  // Main hall: brick with tall arched-looking windows and a cream cornice.
  b.add('box', C.brick, [-0.12, 0.24, -0.08], [0.66, 0.4, 0.44]);
  b.add('box', '#efe3c8', [-0.12, 0.45, -0.08], [0.7, 0.03, 0.48]);
  b.add('roof', C.slate, [-0.12, 0.46, -0.08], [0.68, 0.14, 0.46]);
  for (let i = 0; i < 5; i++) {
    const x = -0.38 + i * 0.13;
    b.window([x, 0.3, 0.14], 'z', 0.06);
    b.window([x, 0.14, 0.14], 'z', 0.06);
  }
  b.add('box', '#efe3c8', [-0.12, 0.225, 0.142], [0.68, 0.012, 0.01]);
  // Sign band with a chocolate bar.
  b.add('box', brown, [-0.12, 0.4, 0.145], [0.36, 0.05, 0.01]);
  for (let i = 0; i < 4; i++)
    b.add('box', '#7a4a2e', [-0.22 + i * 0.065, 0.4, 0.151], [0.05, 0.03, 0.006]);
  // Two cocoa silos behind, joined to the hall by a conveyor bridge.
  for (const [x, z] of [
    [0.3, -0.26],
    [0.44, -0.26],
  ] as const) {
    b.add('cylinder16', '#d9cfc0', [x, 0.36, z], [0.13, 0.62, 0.13]);
    b.add('cone', '#b9ad9c', [x, 0.71, z], [0.13, 0.08, 0.13]);
    b.add('ring', '#8a7a6a', [x, 0.45, z], [0.135, 0.135, 0.135], [Math.PI / 2, 0, 0]);
  }
  b.add('box', '#8a8f94', [0.24, 0.6, -0.2], [0.24, 0.05, 0.05], [0, 0, 0.35]);
  b.chimney([-0.42, 0.04, -0.26], 1.0, 0.045, C.brickDark);
  // Loading dock with a roller door and a stack of crates.
  b.add('box', '#c9c2b4', [0.33, 0.13, 0.06], [0.3, 0.22, 0.2]);
  b.add('box', '#8a8f94', [0.33, 0.11, 0.162], [0.18, 0.16, 0.01]);
  for (let i = 0; i < 4; i++)
    b.add('box', '#6b7076', [0.33, 0.05 + i * 0.04, 0.168], [0.18, 0.006, 0.004]);
  b.add('box', '#d9d4ca', [0.33, 0.06, 0.2], [0.3, 0.04, 0.08]);
  for (const [x, y] of [
    [-0.4, 0],
    [-0.3, 0],
    [-0.35, 0.07],
  ] as const) {
    b.add('box', C.woodLight, [x, 0.075 + y, 0.28], [0.08, 0.07, 0.08]);
    b.add('box', brown, [x, 0.075 + y, 0.321], [0.05, 0.03, 0.004]);
  }
  // Delivery van in chocolate livery.
  b.add('box', '#f4efe4', [0.1, 0.09, 0.34], [0.26, 0.13, 0.13]);
  b.add('box', brown, [0.1, 0.09, 0.407], [0.24, 0.035, 0.005]);
  b.add('box', '#f4efe4', [-0.06, 0.07, 0.34], [0.08, 0.1, 0.12]);
  b.add('box', C.glass, [-0.1, 0.09, 0.34], [0.005, 0.05, 0.1]);
  for (const x of [-0.05, 0.18])
    for (const z of [0.275, 0.405])
      b.add('cylinder', '#2b2b2b', [x, 0.03, z], [0.06, 0.02, 0.06], [Math.PI / 2, 0, 0]);
  return b.build();
}

// --- Island life: housing, town, market hall, hotel, shipping office, design office ---------

/** Cobbled path or plaza. */
function paving(b: Yard, at: V3, size: [number, number], color = '#cfc5ae'): void {
  b.add('box', color, [at[0], at[1] + 0.008, at[2]], [size[0], 0.016, size[1]]);
  for (let i = 0; i < Math.floor(size[0] / 0.12); i++)
    b.add(
      'box',
      '#bdb29a',
      [at[0] - size[0] / 2 + 0.06 + i * 0.12, at[1] + 0.017, at[2]],
      [0.004, 0.002, size[1]],
    );
}

/** Leafy deciduous tree with a two-tone crown. */
function leafyTree(b: Yard, at: V3, height: number, color = '#4f8a3c'): void {
  const [x, y, z] = at;
  b.add('cylinder', C.timber, [x, y + height * 0.25, z], [0.035, height * 0.5, 0.035]);
  b.add('ball', color, [x, y + height * 0.62, z], [height * 0.5, height * 0.45, height * 0.5]);
  b.add(
    'ball',
    '#6aa84a',
    [x + height * 0.1, y + height * 0.78, z + height * 0.06],
    [height * 0.32, height * 0.3, height * 0.32],
  );
}

/** Street lamp with a warm glass lantern. */
function lamp(b: Yard, at: V3, height = 0.26): void {
  const [x, y, z] = at;
  b.add('cylinder', '#2f3338', [x, y + height / 2, z], [0.014, height, 0.014]);
  b.add('box', '#2f3338', [x, y + height + 0.01, z], [0.045, 0.012, 0.045]);
  b.add('box', '#ffe3a0', [x, y + height - 0.015, z], [0.032, 0.04, 0.032]);
  b.add('pyramid', '#2f3338', [x, y + height + 0.03, z], [0.05, 0.03, 0.05]);
}

/** Flower box: a little planter with coloured blossoms. */
function flowers(b: Yard, at: V3, width: number): void {
  const [x, y, z] = at;
  b.add('box', C.woodDark, [x, y, z], [width, 0.02, 0.025]);
  const colors = ['#e2574c', '#f2c94c', '#d46aa8', '#f4f1ea'];
  const n = Math.max(2, Math.round(width / 0.025));
  for (let i = 0; i < n; i++)
    b.add(
      'ball',
      colors[i % colors.length] ?? '#e2574c',
      [x - width / 2 + (i + 0.5) * (width / n), y + 0.016, z],
      [0.022, 0.02, 0.022],
    );
}

/** Palm tree with a gently curved trunk. */
function palm(b: Yard, at: V3, height: number, lean = 1): void {
  const [x, y, z] = at;
  const segments = 5;
  let top: V3 = [x, y, z];
  for (let i = 0; i < segments; i++) {
    const t = (i + 0.5) / segments;
    const px = x + lean * 0.06 * t * t;
    b.add(
      'cylinder',
      i % 2 ? '#8a6a45' : '#9b7a52',
      [px, y + height * t, z],
      [0.04 - i * 0.004, height / segments + 0.01, 0.04 - i * 0.004],
    );
    top = [px, y + height, z];
  }
  for (let k = 0; k < 7; k++) {
    const a = (k / 7) * Math.PI * 2;
    b.add(
      'box',
      k % 2 ? '#4f9a3a' : '#3f8a34',
      [top[0] + Math.cos(a) * 0.09, top[1] - 0.02, top[2] - Math.sin(a) * 0.09],
      [0.2, 0.008, 0.055],
      [0, a, -0.45],
    );
  }
  b.add('ball', '#6b4a2b', [top[0], top[1] - 0.02, top[2]], [0.05, 0.04, 0.05]);
}

/** Wohnviertel: three colourful row houses with gardens, a well and washing on the line. */
function housing(): BufferGeometry {
  const b = new Yard();
  b.add('box', C.grass, [0, 0.008, 0.25], [1.06, 0.016, 0.5]);
  paving(b, [0, 0.008, 0.06], [1.04, 0.12]);
  const houses: { x: number; w: number; h: number; wall: string; roof: string }[] = [
    { x: -0.34, w: 0.32, h: 0.28, wall: '#e9c98f', roof: C.roof },
    { x: 0.0, w: 0.3, h: 0.36, wall: '#a8c6d6', roof: '#7a4a3a' },
    { x: 0.33, w: 0.32, h: 0.27, wall: '#e8a48a', roof: C.slate },
  ];
  for (const h of houses) {
    b.gable([h.x, 0, -0.2], [h.w, h.h, 0.3], { wall: h.wall, roof: h.roof, windows: 2 });
    b.add('box', '#f4f1ea', [h.x, 0.012, -0.2], [h.w + 0.01, 0.024, 0.31]);
    flowers(b, [h.x - h.w * 0.25, h.h * 0.6 - 0.06, -0.04], 0.08);
    flowers(b, [h.x + h.w * 0.25, h.h * 0.6 - 0.06, -0.04], 0.08);
    b.chimney([h.x + h.w * 0.28, h.h, -0.26], 0.2, 0.025, C.brick);
    // Door step and a little porch light.
    b.add('box', C.stoneLight, [h.x, 0.012, -0.035], [0.12, 0.024, 0.04]);
  }
  // Dormer on the tall middle house.
  b.gable([0, 0.4, -0.12], [0.1, 0.08, 0.08], {
    wall: '#a8c6d6',
    roof: '#7a4a3a',
    door: false,
    windows: 1,
  });
  // Front gardens with fences and vegetable beds.
  b.fence([-0.52, 0.48], [-0.08, 0.48]);
  b.fence([-0.52, 0.16], [-0.52, 0.48]);
  for (let i = 0; i < 3; i++) {
    b.add('box', C.soil, [-0.4 + i * 0.12, 0.022, 0.32], [0.09, 0.02, 0.2]);
    for (let j = 0; j < 3; j++)
      b.add(
        'ball',
        j % 2 ? '#7ab04a' : '#5f9a3a',
        [-0.4 + i * 0.12, 0.045, 0.25 + j * 0.07],
        [0.05, 0.04, 0.05],
      );
  }
  // Well with a little roof.
  b.add('cylinder16', C.stone, [0.04, 0.05, 0.32], [0.14, 0.1, 0.14]);
  b.add('cylinder16', '#2c5d73', [0.04, 0.1, 0.32], [0.11, 0.005, 0.11]);
  for (const dx of [-0.06, 0.06])
    b.add('box', C.woodDark, [0.04 + dx, 0.15, 0.32], [0.015, 0.2, 0.015]);
  b.add('roof', C.roof, [0.04, 0.24, 0.32], [0.18, 0.07, 0.16]);
  // Washing line between two posts.
  for (const x of [0.22, 0.5]) b.add('cylinder', C.woodDark, [x, 0.1, 0.38], [0.015, 0.2, 0.015]);
  b.beam('#f4f1ea', [0.22, 0.19, 0.38], [0.5, 0.19, 0.38], 0.004);
  ['#f4f1ea', '#d9534f', '#5b8fc7', '#f2c94c', '#f4f1ea'].forEach((color, i) =>
    b.add('box', color, [0.26 + i * 0.05, 0.155, 0.38], [0.035, 0.06 + (i % 2) * 0.02, 0.006]),
  );
  leafyTree(b, [0.46, 0, 0.18], 0.36);
  leafyTree(b, [-0.5, 0, -0.42], 0.28, '#5a9a44');
  // A cart by the road.
  b.add('box', C.wood, [-0.02, 0.06, 0.08], [0.12, 0.04, 0.07]);
  for (const z of [0.04, 0.12])
    b.add('cylinder', C.woodDark, [-0.02, 0.04, z], [0.07, 0.012, 0.07], [Math.PI / 2, 0, 0]);
  b.add('ball', C.hay, [-0.02, 0.09, 0.08], [0.09, 0.05, 0.06]);
  return b.build();
}

/** Stadtviertel: tall merchant houses with balconies, shop awnings and a lamplit plaza. */
function townhouses(): BufferGeometry {
  const b = new Yard();
  paving(b, [0, 0, 0.22], [1.08, 0.56], '#d4cbb6');
  const fronts: { x: number; w: number; h: number; wall: string; awning: string }[] = [
    { x: -0.35, w: 0.3, h: 0.62, wall: '#ead8b0', awning: '#c94a3a' },
    { x: -0.02, w: 0.32, h: 0.74, wall: '#c77f5c', awning: '#2f6f8f' },
    { x: 0.32, w: 0.3, h: 0.58, wall: '#a9c3cc', awning: '#e0a83a' },
  ];
  const depth = 0.36;
  const z = -0.18;
  const front = z + depth / 2;
  for (const f of fronts) {
    b.add('box', f.wall, [f.x, f.h / 2, z], [f.w, f.h, depth]);
    // Stone ground floor, cornices between floors and a deep cornice under the roof.
    b.add('box', C.stoneLight, [f.x, 0.1, z], [f.w + 0.01, 0.2, depth + 0.01]);
    b.add('box', '#f4f1ea', [f.x, 0.205, z], [f.w + 0.02, 0.012, depth + 0.02]);
    b.add('box', '#f4f1ea', [f.x, f.h + 0.01, z], [f.w + 0.04, 0.03, depth + 0.04]);
    b.add('roof', C.slate, [f.x, f.h + 0.025, z], [f.w + 0.04, 0.16, depth + 0.04]);
    b.window([f.x, f.h + 0.075, z + 0.1], 'z', 0.05);
    b.chimney([f.x - f.w * 0.3, f.h + 0.02, z - 0.08], 0.16, 0.022, C.brickDark);
    // Upper floors: tall windows with white surrounds.
    for (let floor = 0; floor < 4; floor++) {
      const wy = 0.29 + floor * 0.14;
      if (wy > f.h - 0.06) break;
      for (const dx of [-0.08, 0.08]) {
        b.add('box', '#f4f1ea', [f.x + dx, wy, front + 0.004], [0.075, 0.1, 0.008]);
        b.add('box', C.window, [f.x + dx, wy, front + 0.007], [0.055, 0.08, 0.008]);
      }
    }
    // Balcony on the first floor with a railing.
    b.add('box', '#f4f1ea', [f.x, 0.235, front + 0.035], [f.w * 0.7, 0.012, 0.07]);
    b.beam(
      '#2f3338',
      [f.x - f.w * 0.35, 0.27, front + 0.068],
      [f.x + f.w * 0.35, 0.27, front + 0.068],
      0.006,
    );
    for (let i = 0; i <= 6; i++)
      b.add(
        'box',
        '#2f3338',
        [f.x - f.w * 0.35 + (i * f.w * 0.7) / 6, 0.252, front + 0.068],
        [0.005, 0.035, 0.005],
      );
    // Shop: glass front, door and a striped awning.
    b.add('box', C.glass, [f.x - 0.06, 0.09, front + 0.006], [0.14, 0.11, 0.008]);
    b.add('box', C.woodDark, [f.x + 0.09, 0.08, front + 0.006], [0.06, 0.14, 0.01]);
    for (let i = 0; i < 4; i++)
      b.add(
        'box',
        i % 2 ? '#f4f1ea' : f.awning,
        [f.x - 0.105 + i * 0.07, 0.17, front + 0.045],
        [0.07, 0.008, 0.09],
        [0.35, 0, 0],
      );
  }
  // Plaza: fountain, plane tree, benches and lamps.
  b.add('cylinder16', C.stoneLight, [0.02, 0.03, 0.3], [0.26, 0.06, 0.26]);
  b.add('cylinder16', '#5aa8c8', [0.02, 0.058, 0.3], [0.22, 0.006, 0.22]);
  b.add('cylinder', C.stoneLight, [0.02, 0.1, 0.3], [0.04, 0.12, 0.04]);
  b.add('cylinder16', C.stoneLight, [0.02, 0.16, 0.3], [0.1, 0.015, 0.1]);
  b.add('ball', '#8fd0e6', [0.02, 0.18, 0.3], [0.04, 0.04, 0.04]);
  leafyTree(b, [-0.4, 0, 0.32], 0.4);
  b.add('cylinder16', C.stone, [-0.4, 0.02, 0.32], [0.14, 0.04, 0.14]);
  for (const x of [0.32, 0.44]) {
    b.add('box', C.wood, [x, 0.045, 0.42], [0.1, 0.012, 0.035]);
    b.add('box', C.wood, [x, 0.07, 0.437], [0.1, 0.04, 0.008]);
    b.add('box', '#2f3338', [x, 0.02, 0.42], [0.09, 0.04, 0.03]);
  }
  lamp(b, [-0.2, 0, 0.1]);
  lamp(b, [0.22, 0, 0.1]);
  lamp(b, [0.5, 0, 0.26]);
  return b.build();
}

/** Markthalle: open hall on stone columns with a glass lantern roof, a clock and stalls outside. */
function marketHall(): BufferGeometry {
  const b = new Yard();
  paving(b, [0, 0, 0.08], [1.08, 0.84], '#d4cbb6');
  b.add('box', C.stoneLight, [0, 0.025, -0.08], [0.98, 0.05, 0.56]);
  // Back and side walls with round windows.
  b.add('box', C.wall, [0, 0.22, -0.33], [0.96, 0.36, 0.06]);
  for (const x of [-0.47, 0.47]) b.add('box', C.wall, [x, 0.22, -0.08], [0.04, 0.36, 0.52]);
  for (const x of [-0.3, 0, 0.3]) {
    b.add('cylinder16', '#f4f1ea', [x, 0.28, -0.297], [0.1, 0.008, 0.1], [Math.PI / 2, 0, 0]);
    b.add('cylinder16', C.window, [x, 0.28, -0.292], [0.075, 0.008, 0.075], [Math.PI / 2, 0, 0]);
  }
  // Colonnade along the front with arches suggested by an architrave.
  for (let i = 0; i < 7; i++) {
    const x = -0.42 + i * 0.14;
    b.add('box', C.stone, [x, 0.06, 0.18], [0.06, 0.02, 0.06]);
    b.add('cylinder16', '#ece6d8', [x, 0.21, 0.18], [0.045, 0.3, 0.045]);
    b.add('box', C.stone, [x, 0.365, 0.18], [0.06, 0.02, 0.06]);
  }
  b.add('box', '#ece6d8', [0, 0.39, 0.18], [0.98, 0.04, 0.07]);
  // Stalls inside the hall.
  const produce = ['#d9534f', '#f2c94c', '#7ab04a', '#e08a3a', '#b5651d'];
  for (let i = 0; i < 5; i++) {
    const x = -0.36 + i * 0.18;
    b.add('box', C.wood, [x, 0.09, -0.12], [0.13, 0.07, 0.1]);
    for (let j = 0; j < 3; j++)
      b.add(
        'ball',
        produce[(i + j) % produce.length] ?? '#d9534f',
        [x - 0.04 + j * 0.04, 0.135, -0.12],
        [0.035, 0.03, 0.035],
      );
  }
  // Big roof with a glazed lantern along the ridge.
  b.add('roof', C.roof, [0, 0.41, -0.08], [1.04, 0.26, 0.62]);
  b.add('box', C.glass, [0, 0.62, -0.08], [0.7, 0.06, 0.12]);
  for (let i = 0; i <= 7; i++)
    b.add('box', '#f4f1ea', [-0.35 + i * 0.1, 0.62, -0.08], [0.008, 0.065, 0.125]);
  b.add('roof', C.slate, [0, 0.65, -0.08], [0.76, 0.07, 0.18]);
  // Clock turret over the entrance with a flag finial.
  b.add('box', C.wall, [0, 0.7, -0.08], [0.12, 0.14, 0.12]);
  b.add('pyramid', C.slate, [0, 0.83, -0.08], [0.17, 0.12, 0.17]);
  b.add('cylinder16', '#f4f1ea', [0, 0.71, -0.018], [0.08, 0.006, 0.08], [Math.PI / 2, 0, 0]);
  b.beam('#2f3338', [0, 0.71, -0.012], [0, 0.735, -0.012], 0.005);
  b.beam('#2f3338', [0, 0.71, -0.012], [0.018, 0.71, -0.012], 0.005);
  b.add('cylinder', '#2f3338', [0, 0.93, -0.08], [0.008, 0.08, 0.008]);
  // Stalls outside with striped awnings, crates and baskets.
  const awnings = ['#c94a3a', '#2f6f8f', '#e0a83a'];
  awnings.forEach((color, i) => {
    const x = -0.32 + i * 0.32;
    b.add('box', C.woodLight, [x, 0.07, 0.36], [0.2, 0.025, 0.1]);
    for (const dx of [-0.09, 0.09]) {
      b.add('box', C.woodDark, [x + dx, 0.035, 0.36], [0.015, 0.07, 0.015]);
      b.add('box', C.woodDark, [x + dx, 0.12, 0.32], [0.012, 0.2, 0.012]);
    }
    for (let k = 0; k < 4; k++)
      b.add(
        'box',
        k % 2 ? '#f4f1ea' : color,
        [x - 0.075 + k * 0.05, 0.22, 0.36],
        [0.05, 0.008, 0.16],
        [0.3, 0, 0],
      );
    for (let j = 0; j < 4; j++)
      b.add(
        'ball',
        produce[(i * 2 + j) % produce.length] ?? '#f2c94c',
        [x - 0.06 + j * 0.04, 0.095, 0.36],
        [0.035, 0.03, 0.035],
      );
  });
  for (const [x, z] of [
    [0.46, 0.4],
    [0.5, 0.28],
    [-0.5, 0.42],
  ] as const) {
    b.add('box', C.wood, [x, 0.035, z], [0.07, 0.07, 0.07]);
    b.add('ball', '#7ab04a', [x, 0.075, z], [0.05, 0.03, 0.05]);
  }
  lamp(b, [-0.5, 0, 0.24]);
  return b.build();
}

/** Hotel: whitewashed colonial hotel with verandas, a pool, parasols and palms. */
function hotel(): BufferGeometry {
  const b = new Yard();
  b.add('box', '#e9dcc0', [0, 0.008, 0.1], [1.08, 0.016, 0.8]);
  const wall = '#f6f1e6';
  const shutter = '#3f8ca0';
  // Main block: three floors, teal hipped roof.
  b.add('box', wall, [-0.1, 0.3, -0.22], [0.72, 0.6, 0.34]);
  b.add('box', '#f4f1ea', [-0.1, 0.61, -0.22], [0.76, 0.025, 0.38]);
  b.add('roof', '#3f7d8c', [-0.1, 0.62, -0.22], [0.76, 0.18, 0.38]);
  for (let floor = 0; floor < 3; floor++) {
    const wy = 0.12 + floor * 0.18;
    for (let i = 0; i < 5; i++) {
      const wx = -0.38 + i * 0.14;
      if (floor === 0 && i === 2) continue;
      b.add('box', C.window, [wx, wy, -0.047], [0.05, 0.08, 0.008]);
      b.add('box', shutter, [wx - 0.038, wy, -0.046], [0.022, 0.08, 0.008]);
      b.add('box', shutter, [wx + 0.038, wy, -0.046], [0.022, 0.08, 0.008]);
    }
    // Veranda / balcony running along each floor.
    if (floor > 0) {
      b.add('box', '#f4f1ea', [-0.1, wy - 0.065, -0.01], [0.72, 0.012, 0.07]);
      b.beam('#f4f1ea', [-0.46, wy - 0.03, 0.022], [0.26, wy - 0.03, 0.022], 0.006);
    }
  }
  // Ground-floor veranda with columns and a blue entrance sign.
  b.add('box', C.woodLight, [-0.1, 0.02, 0.0], [0.74, 0.03, 0.12]);
  for (let i = 0; i < 6; i++)
    b.add('cylinder', '#f4f1ea', [-0.44 + i * 0.136, 0.12, 0.05], [0.02, 0.2, 0.02]);
  b.add('box', C.woodDark, [-0.1, 0.08, -0.045], [0.08, 0.14, 0.01]);
  b.add('box', '#2b5d73', [-0.1, 0.23, 0.06], [0.22, 0.05, 0.012]);
  b.add('box', '#e7c46a', [-0.1, 0.23, 0.067], [0.18, 0.012, 0.004]);
  // Side tower with a pyramid roof and a lookout.
  b.add('box', wall, [0.38, 0.38, -0.2], [0.22, 0.76, 0.26]);
  b.add('pyramid', '#3f7d8c', [0.38, 0.86, -0.2], [0.3, 0.2, 0.3]);
  for (const wy of [0.2, 0.38, 0.56]) {
    b.add('box', C.window, [0.38, wy, -0.066], [0.06, 0.09, 0.008]);
    b.add('box', '#f4f1ea', [0.38, wy - 0.055, -0.062], [0.08, 0.012, 0.012]);
  }
  b.add('box', '#f4f1ea', [0.38, 0.76, -0.2], [0.24, 0.02, 0.28]);
  // Pool with a stone rim, sun loungers and parasols.
  b.add('box', '#f4f1ea', [-0.18, 0.02, 0.3], [0.46, 0.03, 0.24]);
  b.add('box', '#4cc0d8', [-0.18, 0.032, 0.3], [0.4, 0.01, 0.18]);
  b.add('box', '#8fdcea', [-0.26, 0.038, 0.28], [0.12, 0.002, 0.04]);
  for (const x of [0.14, 0.24]) {
    b.add('box', '#f4f1ea', [x, 0.03, 0.34], [0.06, 0.012, 0.14]);
    b.add('box', '#f4f1ea', [x, 0.05, 0.4], [0.06, 0.012, 0.04], [0.6, 0, 0]);
  }
  for (const [x, z, color] of [
    [0.19, 0.22, '#e2574c'],
    [-0.46, 0.44, '#f2c94c'],
  ] as const) {
    b.add('cylinder', '#f4f1ea', [x, 0.11, z], [0.01, 0.22, 0.01]);
    b.add('cone', color, [x, 0.22, z], [0.2, 0.05, 0.2]);
    b.add('cone', '#f4f1ea', [x, 0.226, z], [0.1, 0.04, 0.1]);
  }
  palm(b, [0.44, 0, 0.18], 0.5, 1);
  palm(b, [-0.5, 0, 0.12], 0.42, -1);
  palm(b, [0.34, 0, 0.42], 0.34, 0.6);
  b.add('ball', '#5f9a3a', [-0.46, 0.04, 0.0], [0.1, 0.08, 0.1]);
  b.add('ball', '#e2574c', [-0.44, 0.07, 0.02], [0.03, 0.03, 0.03]);
  return b.build();
}

/** Reedereikontor: stately brick office with a portico, company flag, anchor and harbour crates. */
function shippingOffice(): BufferGeometry {
  const b = new Yard();
  paving(b, [0, 0, 0.18], [1.08, 0.62], '#d4cbb6');
  const trim = '#f4f1ea';
  // Two storeys of brick with stone quoins and a slate hipped roof.
  b.add('box', C.stoneLight, [0, 0.04, -0.18], [0.76, 0.08, 0.4]);
  b.add('box', C.brick, [0, 0.3, -0.18], [0.72, 0.46, 0.36]);
  for (const x of [-0.36, 0.36]) b.add('box', trim, [x, 0.3, -0.005], [0.03, 0.46, 0.02]);
  b.add('box', trim, [0, 0.29, -0.0], [0.72, 0.015, 0.015]);
  b.add('box', trim, [0, 0.545, -0.18], [0.78, 0.035, 0.42]);
  b.add('roof', C.slate, [0, 0.56, -0.18], [0.78, 0.22, 0.42]);
  for (const x of [-0.22, 0.22]) b.chimney([x, 0.6, -0.26], 0.14, 0.025, C.brickDark);
  // Dormers in the roof.
  for (const x of [-0.2, 0.2])
    b.gable([x, 0.6, -0.08], [0.09, 0.07, 0.07], {
      wall: trim,
      roof: C.slate,
      door: false,
      windows: 1,
    });
  // Tall windows with white surrounds on both floors.
  for (const wy of [0.18, 0.4])
    for (const x of [-0.27, -0.13, 0.13, 0.27]) {
      b.add('box', trim, [x, wy, 0.0], [0.08, 0.13, 0.008]);
      b.add('box', C.window, [x, wy, 0.004], [0.058, 0.105, 0.008]);
      b.add('box', trim, [x, wy - 0.075, 0.012], [0.09, 0.012, 0.02]);
    }
  // Portico: steps, four columns, pediment with a gilded emblem.
  for (let i = 0; i < 3; i++)
    b.add(
      'box',
      C.stoneLight,
      [0, 0.012 + i * 0.022, 0.2 - i * 0.035],
      [0.34 - i * 0.02, 0.024, 0.07],
    );
  for (const x of [-0.13, -0.045, 0.045, 0.13])
    b.add('cylinder16', trim, [x, 0.21, 0.1], [0.035, 0.3, 0.035]);
  b.add('box', trim, [0, 0.37, 0.07], [0.36, 0.035, 0.16]);
  b.add('roof', trim, [0, 0.385, 0.07], [0.16, 0.1, 0.4], [0, Math.PI / 2, 0]);
  b.add('ring', '#d4a640', [0, 0.42, 0.152], [0.06, 0.06, 0.06]);
  b.add('box', C.woodDark, [0, 0.12, 0.004], [0.1, 0.2, 0.012]);
  b.add('box', '#d4a640', [0, 0.25, 0.01], [0.12, 0.025, 0.006]);
  // Anchor monument on a plinth.
  b.add('box', C.stone, [-0.36, 0.04, 0.3], [0.12, 0.08, 0.12]);
  b.add('box', '#2f3338', [-0.36, 0.17, 0.3], [0.016, 0.18, 0.016]);
  b.add('box', '#2f3338', [-0.36, 0.24, 0.3], [0.08, 0.014, 0.014]);
  b.add('ring', '#2f3338', [-0.36, 0.27, 0.3], [0.04, 0.04, 0.04]);
  b.beam('#2f3338', [-0.36, 0.085, 0.3], [-0.42, 0.13, 0.3], 0.012);
  b.beam('#2f3338', [-0.36, 0.085, 0.3], [-0.3, 0.13, 0.3], 0.012);
  for (const x of [-0.425, -0.295]) b.add('cone', '#2f3338', [x, 0.14, 0.3], [0.03, 0.03, 0.012]);
  // Crates, sacks and bollards from the harbour.
  for (const [x, z, color] of [
    [0.3, 0.36, C.wood],
    [0.38, 0.36, C.woodLight],
    [0.34, 0.28, C.wood],
  ] as const)
    b.add('box', color, [x, 0.035, z], [0.07, 0.07, 0.07]);
  b.add('box', C.woodLight, [0.34, 0.105, 0.36], [0.065, 0.065, 0.065]);
  b.add('ball', '#e6d6a8', [0.46, 0.035, 0.26], [0.07, 0.06, 0.08]);
  for (const x of [-0.18, 0.18]) {
    b.add('cylinder', '#2f3338', [x, 0.035, 0.44], [0.04, 0.07, 0.04]);
    b.add('cylinder', '#2f3338', [x, 0.075, 0.44], [0.05, 0.015, 0.05]);
  }
  b.beam('#c9b48a', [-0.18, 0.06, 0.44], [0.18, 0.06, 0.44], 0.006);
  // Flagpole (the flag itself waves separately).
  b.add('cylinder', trim, [0.5, 0.42, 0.14], [0.016, 0.84, 0.016]);
  b.add('ball', '#d4a640', [0.5, 0.85, 0.14], [0.03, 0.03, 0.03]);
  b.add('box', C.stone, [0.5, 0.02, 0.14], [0.08, 0.04, 0.08]);
  lamp(b, [-0.2, 0, 0.3]);
  lamp(b, [0.2, 0, 0.3]);
  return b.build();
}

function companyFlag(): BufferGeometry {
  const b = new Yard();
  b.add('box', '#1f4e79', [0.09, 0, 0], [0.18, 0.11, 0.006]);
  b.add('box', '#f4f1ea', [0.09, 0, 0.001], [0.18, 0.025, 0.007]);
  b.add('box', '#d4a640', [0.05, 0.0, 0.002], [0.03, 0.03, 0.007]);
  return b.build();
}

/** Konstruktionsbüro: drawing office with a sawtooth glass roof, a towing tank and a weather mast. */
function designOffice(): BufferGeometry {
  const b = new Yard();
  paving(b, [0, 0, 0.1], [1.08, 0.78], '#cfc8b8');
  // Two-storey office: brick ground floor, big steel-framed windows above.
  b.add('box', C.brick, [-0.08, 0.12, -0.2], [0.76, 0.24, 0.36]);
  b.add('box', '#e4dfd3', [-0.08, 0.34, -0.2], [0.76, 0.2, 0.36]);
  b.add('box', '#f4f1ea', [-0.08, 0.245, -0.2], [0.78, 0.015, 0.38]);
  b.add('box', C.glass, [-0.08, 0.34, -0.018], [0.68, 0.14, 0.008]);
  for (let i = 0; i <= 8; i++)
    b.add('box', C.steelDark, [-0.42 + i * 0.085, 0.34, -0.012], [0.008, 0.15, 0.008]);
  b.add('box', C.steelDark, [-0.08, 0.34, -0.012], [0.68, 0.008, 0.008]);
  for (const x of [-0.36, -0.2, 0.04, 0.2]) b.window([x, 0.13, -0.02], 'z', 0.07);
  b.add('box', C.woodDark, [-0.08, 0.09, -0.015], [0.09, 0.17, 0.012]);
  b.add('box', '#2b5d73', [-0.08, 0.205, -0.01], [0.2, 0.035, 0.01]);
  // Sawtooth roof: slate slopes with north-light glazing.
  for (let i = 0; i < 3; i++) {
    const x = -0.33 + i * 0.25;
    b.add('box', C.slate, [x, 0.5, -0.2], [0.26, 0.012, 0.38], [0, 0, 0.42]);
    b.add('box', C.glass, [x + 0.12, 0.5, -0.2], [0.01, 0.11, 0.38]);
  }
  b.add('box', '#f4f1ea', [-0.08, 0.445, -0.2], [0.78, 0.015, 0.38]);
  // Weather mast on the roof (the anemometer spins separately).
  b.add('cylinder', C.steelDark, [0.24, 0.66, -0.3], [0.012, 0.42, 0.012]);
  b.add('box', '#d9534f', [0.24, 0.72, -0.27], [0.008, 0.008, 0.06]);
  b.add('cone', '#f2c94c', [0.24, 0.72, -0.23], [0.03, 0.06, 0.03], [Math.PI / 2, 0, 0]);
  // Towing tank with a ship model and the carriage that pulls it.
  b.add('box', C.concrete, [0, 0.03, 0.27], [0.96, 0.06, 0.18]);
  b.add('box', '#3f93b8', [0, 0.061, 0.27], [0.9, 0.004, 0.12]);
  for (let i = 0; i < 6; i++)
    b.add('box', '#7cc4de', [-0.36 + i * 0.15, 0.064, 0.25 + (i % 2) * 0.03], [0.08, 0.002, 0.008]);
  // Hull model in the tank: red underwater body, white superstructure, pointed bow.
  b.add('box', '#c0392b', [0.06, 0.072, 0.27], [0.16, 0.02, 0.05]);
  b.add('box', '#2f3338', [0.06, 0.087, 0.27], [0.16, 0.012, 0.05]);
  b.add('cone', '#2f3338', [0.155, 0.08, 0.27], [0.05, 0.04, 0.03], [0, 0, -Math.PI / 2]);
  b.add('box', '#f4f1ea', [0.03, 0.105, 0.27], [0.05, 0.024, 0.035]);
  for (const z of [0.19, 0.35]) b.add('box', C.steel, [0, 0.065, z], [0.96, 0.01, 0.01]);
  // Towing carriage spanning the tank on the rails.
  for (const z of [0.19, 0.35]) b.add('box', '#e0a83a', [0.24, 0.11, z], [0.02, 0.1, 0.02]);
  b.add('box', '#e0a83a', [0.24, 0.165, 0.27], [0.05, 0.02, 0.2]);
  b.beam(C.steelDark, [0.24, 0.155, 0.27], [0.16, 0.095, 0.27], 0.004);
  // Big ship model on trestles: hull lying along z, deckhouse and funnel.
  for (const z of [-0.16, 0.0]) {
    b.add('box', C.woodDark, [0.46, 0.04, z], [0.11, 0.015, 0.02]);
    for (const x of [0.42, 0.5]) b.add('box', C.woodDark, [x, 0.035, z], [0.012, 0.07, 0.012]);
  }
  b.add('box', '#c0392b', [0.46, 0.085, -0.08], [0.07, 0.03, 0.24]);
  b.add('box', '#2f3338', [0.46, 0.115, -0.08], [0.074, 0.03, 0.24]);
  b.add('cone', '#2f3338', [0.46, 0.1, 0.075], [0.07, 0.07, 0.06], [Math.PI / 2, 0, 0]);
  b.add('box', '#f4f1ea', [0.46, 0.15, -0.13], [0.05, 0.04, 0.08]);
  b.add('cylinder', '#e0a83a', [0.46, 0.19, -0.14], [0.022, 0.04, 0.022]);
  // Drawing on an easel.
  b.add('box', '#f4f1ea', [-0.46, 0.1, 0.06], [0.1, 0.07, 0.005], [-0.5, 0.3, 0]);
  b.add('box', C.woodDark, [-0.46, 0.04, 0.06], [0.01, 0.08, 0.01]);
  lamp(b, [0.5, 0, 0.44]);
  return b.build();
}

function anemometer(): BufferGeometry {
  const b = new Yard();
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI * 2;
    b.beam(C.steelDark, [0, 0, 0], [Math.cos(a) * 0.06, 0, -Math.sin(a) * 0.06], 0.004);
    b.add('ball', '#f4f1ea', [Math.cos(a) * 0.06, 0, -Math.sin(a) * 0.06], [0.025, 0.025, 0.025]);
  }
  return b.build();
}

/** Orchard: rows of fruit trees on grass, a ladder, fruit crates, a cool store and a small tractor. */
function orchard(): BufferGeometry {
  const b = new Yard();
  b.add('box', '#6f9a48', [-0.16, 0.012, 0.0], [0.74, 0.024, 0.92]);
  const fruit = ['#e8873a', '#d64545', '#f0b23a'] as const;
  for (let row = 0; row < 3; row++)
    for (let i = 0; i < 3; i++) {
      const x = -0.42 + i * 0.2 + (row % 2) * 0.06;
      const z = -0.32 + row * 0.27;
      const color = fruit[(row + i) % 3] ?? '#e8873a';
      b.add('cylinder', C.timber, [x, 0.08, z], [0.035, 0.16, 0.035]);
      b.add('ball', '#4f8a3e', [x, 0.22, z], [0.22, 0.17, 0.2]);
      b.add('ball', '#5f9a48', [x + 0.03, 0.28, z - 0.02], [0.13, 0.1, 0.12]);
      for (let p = 0; p < 6; p++) {
        const a = p * 1.05 + row;
        b.add(
          'ball',
          color,
          [x + Math.cos(a) * 0.1, 0.18 + (p % 3) * 0.035, z + Math.sin(a) * 0.09],
          [0.03, 0.03, 0.03],
        );
      }
    }
  // Ladder leaning on a tree and a picking basket below it.
  b.beam(C.woodLight, [-0.12, 0.0, 0.32], [-0.16, 0.24, 0.22], 0.012);
  b.beam(C.woodLight, [-0.06, 0.0, 0.32], [-0.1, 0.24, 0.22], 0.012);
  for (let i = 1; i < 4; i++)
    b.add('box', C.woodLight, [-0.11 - i * 0.01, i * 0.06, 0.32 - i * 0.025], [0.06, 0.008, 0.01]);
  b.add('cylinder', '#b48a5a', [-0.02, 0.035, 0.38], [0.08, 0.07, 0.08]);
  b.add('ball', '#e8873a', [-0.02, 0.075, 0.38], [0.065, 0.03, 0.065]);
  // Cool store: white shed with a blue door and a cooling unit on the side.
  b.gable([0.38, 0, -0.26], [0.3, 0.24, 0.26], {
    wall: '#f4f2ee',
    roof: '#8a9aa6',
    door: false,
    windows: 0,
  });
  b.add('box', '#4a7fb0', [0.38, 0.1, -0.128], [0.12, 0.18, 0.01]);
  b.add('box', '#c9ced2', [0.545, 0.1, -0.26], [0.03, 0.1, 0.12]);
  b.add('cylinder16', '#5c6268', [0.562, 0.1, -0.26], [0.08, 0.005, 0.08], [0, 0, Math.PI / 2]);
  // Fruit crates stacked by the store.
  for (const [x, y, z] of [
    [0.24, 0, 0.0],
    [0.34, 0, 0.0],
    [0.29, 0.07, 0.0],
    [0.46, 0, 0.04],
  ] as const) {
    b.add('box', C.woodLight, [x, y + 0.035, z], [0.09, 0.07, 0.07]);
    b.add(
      'box',
      fruit[Math.round(x * 10) % 3] ?? '#e8873a',
      [x, y + 0.072, z],
      [0.075, 0.008, 0.055],
    );
  }
  // Small tractor with a trailer of crates.
  b.add('box', '#c0392b', [0.26, 0.07, 0.3], [0.12, 0.07, 0.09]);
  b.add('box', '#c0392b', [0.21, 0.12, 0.3], [0.04, 0.07, 0.08]);
  b.add('box', '#3e454d', [0.3, 0.13, 0.3], [0.01, 0.06, 0.01]);
  b.add('cylinder', '#2b2b2b', [0.22, 0.05, 0.245], [0.1, 0.02, 0.1], [Math.PI / 2, 0, 0]);
  b.add('cylinder', '#2b2b2b', [0.22, 0.05, 0.355], [0.1, 0.02, 0.1], [Math.PI / 2, 0, 0]);
  b.add('cylinder', '#2b2b2b', [0.3, 0.03, 0.25], [0.06, 0.02, 0.06], [Math.PI / 2, 0, 0]);
  b.add('cylinder', '#2b2b2b', [0.3, 0.03, 0.35], [0.06, 0.02, 0.06], [Math.PI / 2, 0, 0]);
  b.add('box', C.wood, [0.44, 0.06, 0.3], [0.16, 0.03, 0.12]);
  for (const x of [0.4, 0.48]) {
    b.add('box', C.woodLight, [x, 0.105, 0.3], [0.07, 0.06, 0.08]);
    b.add('box', '#d64545', [x, 0.137, 0.3], [0.06, 0.008, 0.065]);
  }
  for (const z of [0.24, 0.36])
    b.add('cylinder', '#2b2b2b', [0.44, 0.03, z], [0.06, 0.02, 0.06], [Math.PI / 2, 0, 0]);
  return b.build();
}

/** Juice press: tiled press house with a fruit hopper, steel tanks, a pipe bridge and bottle crates. */
function juicePress(): BufferGeometry {
  const b = new Yard();
  const steel = '#c9ced2';
  b.add('box', C.concrete, [0, 0.02, 0], [1.0, 0.04, 0.74]);
  b.gable([-0.2, 0.04, -0.12], [0.54, 0.3, 0.38], { wall: '#f4f2ee', roof: '#c2552f', windows: 3 });
  b.add('box', '#f0a830', [-0.2, 0.3, 0.075], [0.3, 0.05, 0.01]);
  b.add('box', '#f4f1ea', [-0.2, 0.3, 0.081], [0.22, 0.02, 0.004]);
  // Hopper of fruit on the side, feeding the press through a chute.
  b.add('box', '#5c6268', [-0.54, 0.12, 0.0], [0.08, 0.16, 0.14]);
  b.add('cone', '#8a9aa6', [-0.54, 0.27, 0.0], [0.18, 0.14, 0.18], [0, 0, Math.PI]);
  b.add('ball', '#e8873a', [-0.54, 0.34, 0.0], [0.14, 0.04, 0.14]);
  b.add('ball', '#d64545', [-0.52, 0.355, 0.02], [0.06, 0.03, 0.06]);
  // Row of stainless tanks with domed tops, joined by a pipe.
  for (const [x, z, h] of [
    [0.2, -0.26, 0.5],
    [0.36, -0.26, 0.5],
    [0.2, -0.06, 0.4],
    [0.36, -0.06, 0.4],
  ] as const) {
    b.add('cylinder16', steel, [x, 0.04 + h / 2, z], [0.13, h, 0.13]);
    b.add('ball', '#dfe3e6', [x, 0.04 + h, z], [0.13, 0.06, 0.13]);
    b.add('ring', '#8a9aa6', [x, 0.04 + h * 0.3, z], [0.135, 0.135, 0.135], [Math.PI / 2, 0, 0]);
  }
  b.beam('#8a9aa6', [0.07, 0.4, -0.12], [0.44, 0.4, -0.12], 0.02);
  for (const x of [0.2, 0.36]) b.beam('#8a9aa6', [x, 0.4, -0.12], [x, 0.4, -0.2], 0.015);
  // Ladder up the tanks.
  b.add('box', '#5c6268', [0.47, 0.26, -0.26], [0.01, 0.44, 0.06]);
  // Crates of bottled juice on pallets and a forklift.
  for (const [x, z] of [
    [-0.36, 0.28],
    [-0.16, 0.28],
  ] as const) {
    b.add('box', C.woodLight, [x, 0.05, z], [0.16, 0.02, 0.12]);
    for (let i = 0; i < 2; i++) {
      b.add('box', '#2e8b57', [x, 0.09 + i * 0.06, z], [0.14, 0.055, 0.1]);
      for (let k = 0; k < 3; k++)
        b.add(
          'cylinder',
          '#f0a830',
          [x - 0.04 + k * 0.04, 0.125 + i * 0.06, z],
          [0.022, 0.02, 0.022],
        );
    }
  }
  b.add('box', '#e0a526', [0.2, 0.08, 0.28], [0.12, 0.08, 0.1]);
  b.add('box', '#3e454d', [0.2, 0.16, 0.28], [0.1, 0.01, 0.08]);
  for (const x of [0.15, 0.25]) b.add('box', '#3e454d', [x, 0.13, 0.25], [0.01, 0.06, 0.01]);
  b.add('box', '#3e454d', [0.12, 0.13, 0.28], [0.015, 0.2, 0.08]);
  b.add('box', '#5c6268', [0.08, 0.04, 0.28], [0.08, 0.01, 0.06]);
  return b.build();
}

/** Jam kitchen: half-timbered cottage with copper kettles, a chimney, jars and a berry garden. */
function jamKitchen(): BufferGeometry {
  const b = new Yard();
  const copper = '#c07a45';
  b.add('box', '#c9bfa8', [0, 0.015, 0.0], [1.0, 0.03, 0.74]);
  b.gable([-0.16, 0.03, -0.14], [0.56, 0.3, 0.36], { wall: C.plaster, roof: C.roof, windows: 3 });
  // Half-timbering on the front.
  const front = 0.042;
  for (const x of [-0.43, -0.27, -0.05, 0.11])
    b.add('box', C.timber, [x, 0.18, front], [0.02, 0.3, 0.008]);
  b.add('box', C.timber, [-0.16, 0.2, front], [0.56, 0.018, 0.008]);
  b.beam(C.timber, [-0.43, 0.04, front], [-0.27, 0.2, front], 0.016);
  b.beam(C.timber, [-0.05, 0.2, front], [0.11, 0.04, front], 0.016);
  b.chimney([-0.36, 0.03, -0.24], 0.72, 0.045, C.brick);
  // Open kitchen lean-to with copper kettles over a stove.
  b.add('box', C.brickDark, [0.34, 0.07, -0.14], [0.3, 0.08, 0.2]);
  for (const x of [0.27, 0.41]) {
    b.add('cylinder16', copper, [x, 0.16, -0.14], [0.11, 0.1, 0.11]);
    b.add('cylinder16', '#8a1f2e', [x, 0.21, -0.14], [0.09, 0.005, 0.09]);
  }
  for (const [x, z] of [
    [0.2, -0.28],
    [0.48, -0.28],
    [0.2, 0.0],
    [0.48, 0.0],
  ] as const)
    b.add('box', C.woodDark, [x, 0.17, z], [0.02, 0.3, 0.02]);
  b.add('box', C.roofDark, [0.34, 0.33, -0.14], [0.34, 0.02, 0.34], [-0.15, 0, 0]);
  // Shelf of jam jars with white lids by the door, a sugar sack and a sign.
  b.add('box', C.woodLight, [-0.34, 0.06, 0.1], [0.2, 0.012, 0.06]);
  b.add('box', C.woodLight, [-0.34, 0.12, 0.1], [0.2, 0.012, 0.06]);
  for (const x of [-0.44, -0.24]) b.add('box', C.woodDark, [x, 0.07, 0.1], [0.012, 0.14, 0.06]);
  for (let shelf = 0; shelf < 2; shelf++)
    for (let i = 0; i < 4; i++) {
      const x = -0.41 + i * 0.048;
      const y = 0.066 + shelf * 0.06;
      b.add(
        'cylinder',
        i % 3 === 1 ? '#e8873a' : '#a8283a',
        [x, y + 0.02, 0.1],
        [0.032, 0.04, 0.032],
      );
      b.add('cylinder', '#f4f1ea', [x, y + 0.045, 0.1], [0.034, 0.01, 0.034]);
    }
  b.add('ball', '#f2ede1', [0.1, 0.07, 0.12], [0.08, 0.09, 0.08]);
  b.add('box', C.woodDark, [0.05, 0.26, 0.08], [0.015, 0.2, 0.015]);
  b.add('box', '#a8283a', [0.05, 0.34, 0.12], [0.012, 0.06, 0.08]);
  // Berry garden with a low fence.
  for (let i = 0; i < 4; i++)
    for (const z of [0.26, 0.34]) {
      const x = 0.2 + i * 0.08;
      b.add('ball', '#3f7a3c', [x, 0.05, z], [0.07, 0.06, 0.06]);
      b.add('ball', '#a8283a', [x + 0.015, 0.07, z + 0.02], [0.018, 0.018, 0.018]);
    }
  b.fence([0.14, 0.42], [0.5, 0.42]);
  return b.build();
}

/** Küstenwachposten: lookout tower with a gallery, station house, slipway with a rescue boat. */
function coastGuard(): BufferGeometry {
  const b = new Yard();
  const red = '#c0392b';
  paving(b, [0, 0, 0.1], [1.08, 0.8], '#cfc8b8');
  // Lookout tower in red and white bands with a glazed watch room and gallery.
  b.add('cylinder16', C.stoneLight, [-0.3, 0.04, -0.2], [0.3, 0.08, 0.3]);
  for (let i = 0; i < 4; i++)
    b.add(
      'taper',
      i % 2 ? '#f4f1ea' : red,
      [-0.3, 0.16 + i * 0.16, -0.2],
      [0.22 - i * 0.02, 0.16, 0.22 - i * 0.02],
    );
  b.add('cylinder16', C.steelDark, [-0.3, 0.8, -0.2], [0.28, 0.02, 0.28]);
  b.add('ring', '#f4f1ea', [-0.3, 0.84, -0.2], [0.27, 0.27, 0.27], [Math.PI / 2, 0, 0]);
  b.add('cylinder16', C.glass, [-0.3, 0.88, -0.2], [0.16, 0.14, 0.16]);
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2;
    b.add(
      'box',
      C.steelDark,
      [-0.3 + Math.cos(a) * 0.08, 0.88, -0.2 + Math.sin(a) * 0.08],
      [0.01, 0.14, 0.01],
    );
  }
  b.add('cone', red, [-0.3, 1.0, -0.2], [0.2, 0.1, 0.2]);
  b.add('cylinder', C.steelDark, [-0.3, 1.08, -0.2], [0.012, 0.1, 0.012]);
  b.add('box', C.woodDark, [-0.3, 0.1, -0.087], [0.06, 0.12, 0.01]);
  // Station house with a flat roof, antennas and a sign.
  b.add('box', '#f4f1ea', [0.18, 0.13, -0.22], [0.46, 0.26, 0.3]);
  b.add('box', '#1f4e79', [0.18, 0.27, -0.22], [0.48, 0.03, 0.32]);
  b.add('box', red, [0.18, 0.2, -0.069], [0.46, 0.025, 0.004]);
  for (const x of [0.04, 0.32]) b.window([x, 0.13, -0.07], 'z', 0.07);
  b.add('box', C.woodDark, [0.18, 0.09, -0.068], [0.08, 0.15, 0.01]);
  b.add('cylinder', C.steelDark, [0.34, 0.42, -0.3], [0.01, 0.3, 0.01]);
  b.add('box', C.steelDark, [0.34, 0.5, -0.3], [0.08, 0.008, 0.008]);
  // Slipway down to the water with an orange rescue boat on a trolley.
  b.add('box', C.concrete, [0.3, 0.02, 0.25], [0.3, 0.04, 0.42], [-0.08, 0, 0]);
  for (const x of [0.24, 0.36])
    b.add('box', C.steel, [x, 0.045, 0.25], [0.012, 0.01, 0.42], [-0.08, 0, 0]);
  b.add('box', '#e67e22', [0.3, 0.09, 0.2], [0.14, 0.06, 0.26]);
  b.add('box', '#f4f1ea', [0.3, 0.135, 0.16], [0.08, 0.04, 0.08]);
  b.add('box', '#2b2f33', [0.3, 0.06, 0.2], [0.15, 0.015, 0.27]);
  // Lifebuoys, a bench and the flagpole (the flag waves separately).
  for (const x of [-0.08, -0.48]) {
    b.add('box', C.woodDark, [x, 0.1, 0.2], [0.012, 0.2, 0.012]);
    b.add('ring', red, [x, 0.17, 0.21], [0.07, 0.07, 0.07]);
  }
  b.add('cylinder', '#f4f1ea', [0.5, 0.36, 0.42], [0.014, 0.72, 0.014]);
  b.add('box', C.stone, [0.5, 0.02, 0.42], [0.07, 0.04, 0.07]);
  lamp(b, [-0.2, 0, 0.38]);
  return b.build();
}

/** Kühlhaus: insulated white hall with ribbed panels, cooling units on the roof, loading dock. */
function coldStore(): BufferGeometry {
  const b = new Yard();
  const white = '#eef2f4';
  const blue = '#2c6e9b';
  const panel = '#d4dde2';
  paving(b, [0, 0, 0.12], [1.08, 0.78], C.concrete);
  // Hall with a flat roof, a blue band and vertical panel ribs on the front and sides.
  b.add('box', white, [0, 0.2, -0.12], [0.86, 0.4, 0.5]);
  b.add('box', '#c5ced3', [0, 0.41, -0.12], [0.9, 0.025, 0.54]);
  b.add('box', blue, [0, 0.34, 0.131], [0.86, 0.05, 0.006]);
  for (let i = 0; i < 9; i++) {
    const x = -0.4 + i * 0.1;
    b.add('box', panel, [x, 0.17, 0.132], [0.008, 0.28, 0.006]);
  }
  for (const side of [-1, 1])
    for (let i = 0; i < 5; i++)
      b.add('box', panel, [side * 0.432, 0.2, -0.32 + i * 0.1], [0.006, 0.36, 0.008]);
  // Snowflake sign on the band.
  b.add('box', white, [0.3, 0.34, 0.136], [0.05, 0.008, 0.004]);
  b.add('box', white, [0.3, 0.34, 0.136], [0.05, 0.008, 0.004], [0, 0, Math.PI / 3]);
  b.add('box', white, [0.3, 0.34, 0.136], [0.05, 0.008, 0.004], [0, 0, -Math.PI / 3]);
  // Two roll-up doors behind a raised loading dock with yellow bumpers.
  for (const x of [-0.24, 0.0]) {
    b.add('box', '#9aa7ae', [x, 0.15, 0.134], [0.16, 0.2, 0.006]);
    for (let k = 0; k < 4; k++)
      b.add('box', '#7f8c93', [x, 0.08 + k * 0.045, 0.138], [0.16, 0.006, 0.004]);
    b.add('box', '#f2c94c', [x - 0.09, 0.06, 0.25], [0.02, 0.04, 0.02]);
    b.add('box', '#f2c94c', [x + 0.09, 0.06, 0.25], [0.02, 0.04, 0.02]);
  }
  b.add('box', C.concrete, [-0.12, 0.04, 0.2], [0.5, 0.08, 0.14]);
  // Cooling units on the roof: boxes with dark fan grilles (the fans turn separately).
  for (const x of [-0.26, 0.04]) {
    b.add('box', '#b9c3c8', [x, 0.47, -0.16], [0.22, 0.1, 0.16]);
    for (const dx of [-0.05, 0.05])
      b.add('cylinder16', '#2f3338', [x + dx, 0.522, -0.16], [0.085, 0.006, 0.085]);
  }
  b.add('cylinder', C.steel, [0.3, 0.5, -0.3], [0.03, 0.18, 0.03]);
  b.beam(C.steel, [0.3, 0.42, -0.3], [0.3, 0.42, -0.1], 0.012);
  // Reefer container with its machinery end, pallets of fish boxes and fruit crates.
  b.add('box', blue, [0.34, 0.1, 0.24], [0.2, 0.18, 0.4], [0, 0.08, 0]);
  b.add('box', '#d4dde2', [0.36, 0.1, 0.45], [0.18, 0.16, 0.012], [0, 0.08, 0]);
  for (const [x, z, c] of [
    [-0.4, 0.32, '#e8eef2'],
    [-0.4, 0.42, '#e8eef2'],
    [-0.28, 0.38, '#d9822b'],
  ] as const) {
    b.add('box', C.woodLight, [x, 0.012, z], [0.09, 0.024, 0.08]);
    b.add('box', c, [x, 0.05, z], [0.08, 0.05, 0.07]);
  }
  for (let i = 0; i < 3; i++)
    b.add('ball', '#e8873a', [-0.3 + i * 0.022, 0.085, 0.38], [0.02, 0.02, 0.02]);
  lamp(b, [0.14, 0, 0.42]);
  return b.build();
}

function coolingFan(): BufferGeometry {
  const b = new Yard();
  for (let k = 0; k < 3; k++)
    b.add('box', '#8a959b', [0, 0, 0], [0.07, 0.004, 0.014], [0, (k / 3) * Math.PI, 0]);
  return b.build();
}

function radarAntenna(): BufferGeometry {
  const b = new Yard();
  b.add('box', '#e6e6e6', [0, 0, 0], [0.3, 0.03, 0.03]);
  b.add('box', '#2f3338', [0, -0.02, 0], [0.04, 0.03, 0.04]);
  return b.build();
}

function guardFlag(): BufferGeometry {
  const b = new Yard();
  b.add('box', '#f4f1ea', [0.08, 0, 0], [0.16, 0.1, 0.006]);
  b.add('box', '#c0392b', [0.08, 0, 0.001], [0.16, 0.03, 0.007]);
  b.add('box', '#1f4e79', [0.03, 0.0, 0.002], [0.04, 0.1, 0.007]);
  return b.build();
}

/** Fish farm: concrete basin with round net pens, a walkway, feed silo, pump house and fish crates. */
function fishFarm(): BufferGeometry {
  const b = new Yard();
  const water = '#3f93b8';
  // Basin with a low rim and water.
  b.add('box', C.concrete, [-0.12, 0.04, -0.06], [0.8, 0.08, 0.66]);
  b.add('box', water, [-0.12, 0.081, -0.06], [0.72, 0.004, 0.58]);
  for (let i = 0; i < 7; i++)
    b.add(
      'box',
      '#7cc4de',
      [-0.42 + i * 0.1, 0.084, -0.3 + ((i * 3) % 5) * 0.11],
      [0.06, 0.002, 0.008],
    );
  // Four round net pens with floating rings, nets and a few fish backs.
  for (const [x, z] of [
    [-0.32, -0.22],
    [0.06, -0.22],
    [-0.32, 0.12],
    [0.06, 0.12],
  ] as const) {
    b.add('ring', '#e8e2d0', [x, 0.09, z], [0.24, 0.24, 0.24], [Math.PI / 2, 0, 0]);
    b.add('cylinder16', '#2f6f8a', [x, 0.084, z], [0.22, 0.004, 0.22]);
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2;
      b.add(
        'box',
        '#4f5a4a',
        [x + Math.cos(a) * 0.115, 0.12, z + Math.sin(a) * 0.115],
        [0.008, 0.06, 0.008],
      );
    }
    b.add('ball', '#9fb2bf', [x + 0.03, 0.088, z - 0.02], [0.05, 0.012, 0.02], [0, 0.6, 0]);
    b.add('ball', '#9fb2bf', [x - 0.04, 0.088, z + 0.03], [0.05, 0.012, 0.02], [0, -0.4, 0]);
  }
  // Wooden walkway across the middle.
  b.add('box', C.woodLight, [-0.12, 0.1, -0.05], [0.8, 0.012, 0.06]);
  b.add('box', C.woodLight, [-0.13, 0.1, -0.06], [0.06, 0.012, 0.62]);
  // Feed silo and pump house beside the basin.
  b.add('cylinder16', '#d9cfc0', [0.44, 0.27, -0.26], [0.14, 0.42, 0.14]);
  b.add('cone', '#b9ad9c', [0.44, 0.52, -0.26], [0.15, 0.08, 0.15]);
  for (const [dx, dz] of [
    [-0.05, -0.05],
    [0.05, -0.05],
    [-0.05, 0.05],
    [0.05, 0.05],
  ] as const)
    b.add('box', C.steelDark, [0.44 + dx, 0.03, -0.26 + dz], [0.012, 0.06, 0.012]);
  b.beam('#8a8f94', [0.4, 0.4, -0.22], [0.22, 0.12, -0.12], 0.015);
  b.gable([0.42, 0, 0.06], [0.22, 0.18, 0.2], { wall: '#f4f2ee', roof: '#4a7fb0', windows: 1 });
  // Crates of fish on ice and a hand cart.
  for (const [x, z] of [
    [0.3, 0.34],
    [0.42, 0.36],
  ] as const) {
    b.add('box', '#4a7fb0', [x, 0.04, z], [0.1, 0.08, 0.08]);
    b.add('box', '#eef4f7', [x, 0.081, z], [0.085, 0.006, 0.065]);
    b.add('ball', '#9fb2bf', [x, 0.088, z], [0.06, 0.015, 0.025]);
  }
  b.add('box', '#5c6268', [-0.36, 0.06, 0.38], [0.14, 0.03, 0.09]);
  b.add('box', '#d8b84e', [-0.36, 0.1, 0.38], [0.1, 0.05, 0.07]);
  return b.build();
}

/** Crab cutter: a jetty with a moored cutter and its outrigger booms, crab pots and a cooking shed. */
function crabCutter(): BufferGeometry {
  const b = new Yard();
  const water = '#3f93b8';
  // Strip of harbour water along the back with a jetty on piles.
  b.add('box', water, [0, 0.008, -0.26], [1.04, 0.016, 0.44]);
  for (let i = 0; i < 6; i++)
    b.add('box', '#7cc4de', [-0.44 + i * 0.17, 0.018, -0.14 - (i % 3) * 0.1], [0.08, 0.002, 0.008]);
  b.add('box', C.woodLight, [-0.3, 0.06, -0.2], [0.14, 0.02, 0.48]);
  for (const z of [-0.4, -0.22, -0.04])
    for (const x of [-0.36, -0.24])
      b.add('cylinder', C.woodDark, [x, 0.03, z], [0.025, 0.08, 0.025]);
  // The cutter: green hull, white wheelhouse, mast with two outrigger booms and nets.
  b.add('box', '#2e6b4f', [0.06, 0.05, -0.28], [0.48, 0.08, 0.16]);
  b.add('cone', '#2e6b4f', [0.34, 0.05, -0.28], [0.1, 0.08, 0.16], [0, 0, -Math.PI / 2]);
  b.add('box', '#c0392b', [0.06, 0.016, -0.28], [0.48, 0.012, 0.165]);
  b.add('box', '#e8e2d0', [0.06, 0.093, -0.28], [0.48, 0.008, 0.15]);
  b.add('box', '#f4f1ea', [-0.06, 0.12, -0.28], [0.1, 0.08, 0.1]);
  b.add('box', C.window, [-0.06, 0.14, -0.229], [0.08, 0.025, 0.004]);
  b.add('box', '#c0392b', [-0.06, 0.163, -0.28], [0.11, 0.008, 0.11]);
  b.add('cylinder', C.woodDark, [0.1, 0.24, -0.28], [0.014, 0.32, 0.014]);
  for (const side of [-1, 1]) {
    b.beam(C.woodDark, [0.1, 0.3, -0.28], [0.1, 0.14, -0.28 + side * 0.26], 0.016);
    b.beam('#4f5a4a', [0.1, 0.14, -0.28 + side * 0.26], [0.1, 0.07, -0.28 + side * 0.26], 0.005);
    b.add('cone', '#4f5a4a', [0.1, 0.05, -0.28 + side * 0.26], [0.06, 0.05, 0.05], [0, 0, Math.PI]);
  }
  b.add('box', '#4f5a4a', [0.18, 0.095, -0.28], [0.1, 0.02, 0.08]);
  // Stacks of crab pots (cages), buoys, a cooking shed with a kettle.
  for (const [x, y, z] of [
    [0.14, 0, 0.06],
    [0.24, 0, 0.06],
    [0.19, 0.07, 0.06],
    [0.34, 0, 0.1],
  ] as const) {
    b.add('box', '#3e454d', [x, y + 0.035, z], [0.09, 0.07, 0.07]);
    b.add('box', '#8a8f94', [x, y + 0.035, z], [0.082, 0.062, 0.075]);
    b.add('box', '#8a8f94', [x, y + 0.035, z], [0.095, 0.062, 0.062]);
  }
  for (const [x, z] of [
    [0.44, 0.06],
    [0.47, 0.12],
  ] as const)
    b.add('ball', '#e07a2a', [x, 0.03, z], [0.05, 0.05, 0.05]);
  b.gable([-0.36, 0, 0.28], [0.24, 0.18, 0.18], { wall: '#7a5a3a', roof: C.slate, windows: 1 });
  for (const y of [0.07, 0.13]) b.add('box', '#6a4d31', [-0.36, y, 0.372], [0.24, 0.008, 0.006]);
  b.add('cylinder16', C.steel, [0.14, 0.06, 0.32], [0.12, 0.09, 0.12]);
  b.add('cylinder16', '#e8735a', [0.14, 0.105, 0.32], [0.1, 0.004, 0.1]);
  b.add('box', C.brickDark, [0.14, 0.012, 0.32], [0.16, 0.024, 0.16]);
  // Lifebuoy on a post.
  b.add('box', C.woodDark, [-0.14, 0.1, 0.06], [0.02, 0.2, 0.02]);
  b.add('ring', '#e74c3c', [-0.14, 0.16, 0.075], [0.07, 0.07, 0.07]);
  return b.build();
}

/** Smokehouse: tarred timber house with roof vents, racks of hanging fish and stacked firewood. */
function smokehouse(): BufferGeometry {
  const b = new Yard();
  const tar = '#3a2e26';
  b.add('box', '#c9bfa8', [0, 0.012, 0], [1.0, 0.024, 0.74]);
  // Tall smoke house with a steep roof and a ridge vent with its own little roof.
  b.gable([-0.18, 0.02, -0.14], [0.46, 0.36, 0.34], {
    wall: tar,
    roof: C.roofDark,
    roofHeight: 0.26,
    windows: 0,
  });
  for (let i = 0; i < 6; i++)
    b.add('box', '#2a211b', [-0.39 + i * 0.084, 0.2, 0.033], [0.008, 0.36, 0.004]);
  b.add('box', '#2a211b', [-0.18, 0.26, -0.14], [0.08, 0.36, 0.08]);
  b.add('box', '#5a4a3e', [-0.18, 0.66, -0.14], [0.36, 0.06, 0.06]);
  b.add('roof', C.roofDark, [-0.18, 0.69, -0.14], [0.4, 0.06, 0.1]);
  // Open door showing golden fish on rods.
  b.add('box', '#1c1612', [-0.18, 0.14, 0.032], [0.14, 0.24, 0.006]);
  for (let row = 0; row < 2; row++)
    for (let i = 0; i < 4; i++)
      b.add('ball', '#c8903a', [-0.23 + i * 0.033, 0.2 - row * 0.08, 0.036], [0.018, 0.055, 0.008]);
  // Outdoor drying rack with fish and a woven fence.
  for (const x of [0.16, 0.46]) b.add('box', C.timber, [x, 0.13, -0.18], [0.022, 0.26, 0.022]);
  for (const y of [0.24, 0.17]) {
    b.add('box', C.timber, [0.31, y, -0.18], [0.32, 0.012, 0.012]);
    for (let i = 0; i < 6; i++)
      b.add(
        'ball',
        y > 0.2 ? '#b8863a' : '#9fb2bf',
        [0.19 + i * 0.048, y - 0.035, -0.18],
        [0.022, 0.06, 0.01],
      );
  }
  // Firewood: split logs stacked under a lean-to, chopping block with an axe.
  b.add('box', C.woodDark, [0.3, 0.2, 0.1], [0.36, 0.01, 0.16], [-0.3, 0, 0]);
  for (const x of [0.13, 0.47]) b.add('box', C.timber, [x, 0.08, 0.16], [0.018, 0.16, 0.018]);
  b.logs([0.3, 0.02, 0.08], 0.3, 2, '#9a6a3a');
  b.add('cylinder', '#8a5a33', [-0.36, 0.04, 0.3], [0.09, 0.08, 0.09]);
  b.beam(C.woodLight, [-0.36, 0.08, 0.3], [-0.3, 0.16, 0.3], 0.01);
  b.add('box', '#8a8f94', [-0.36, 0.09, 0.3], [0.04, 0.03, 0.01]);
  // Barrels of fish and a sign with a fish.
  b.barrel([-0.02, 0, 0.3], '#6b4a2b');
  b.barrel([0.08, 0, 0.34], '#7a5532');
  b.add('box', C.woodDark, [0.12, 0.18, 0.06], [0.015, 0.36, 0.015]);
  b.add('box', '#2b1d14', [0.17, 0.32, 0.06], [0.1, 0.06, 0.01]);
  b.add('ball', '#c8903a', [0.17, 0.32, 0.067], [0.06, 0.025, 0.006]);
  return b.build();
}

/** Leuchtturm: red and white tower on a rock with lantern room, gallery and keeper's cottage. */
function lighthouse(): BufferGeometry {
  const b = new Yard();
  const red = '#c0392b';
  const white = '#f4f1ea';
  paving(b, [0, 0, 0.12], [1.08, 0.8], '#cfc8b8');
  // Rocky base the tower stands on.
  for (const [x, z, s] of [
    [-0.12, -0.2, 0.36],
    [0.08, -0.3, 0.26],
    [-0.3, -0.06, 0.22],
    [0.1, -0.06, 0.18],
  ] as const)
    b.add('rock', C.stone, [x, 0.04, z], [s, s * 0.45, s]);
  // Tower in red and white bands, tapering upwards.
  const x = -0.08;
  const z = -0.2;
  b.add('cylinder16', C.stoneLight, [x, 0.1, z], [0.34, 0.12, 0.34]);
  for (let i = 0; i < 6; i++)
    b.add(
      'taper',
      i % 2 ? white : red,
      [x, 0.24 + i * 0.18, z],
      [0.28 - i * 0.025, 0.18, 0.28 - i * 0.025],
    );
  for (const y of [0.4, 0.76]) b.window([x, y, z + 0.115 - (y - 0.4) * 0.03], 'z', 0.045);
  b.add('box', C.woodDark, [x, 0.22, z + 0.14], [0.06, 0.12, 0.01]);
  // Gallery with railing, glazed lantern room and red dome with a vane.
  b.add('cylinder16', '#2b2f33', [x, 1.34, z], [0.3, 0.025, 0.3]);
  b.add('ring', '#2b2f33', [x, 1.39, z], [0.29, 0.29, 0.29], [Math.PI / 2, 0, 0]);
  b.add('cylinder16', '#fff3b0', [x, 1.44, z], [0.15, 0.16, 0.15]);
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2;
    b.add(
      'box',
      '#2b2f33',
      [x + Math.cos(a) * 0.075, 1.44, z + Math.sin(a) * 0.075],
      [0.01, 0.16, 0.01],
    );
  }
  b.add('cone', red, [x, 1.57, z], [0.2, 0.1, 0.2]);
  b.add('ball', '#2b2f33', [x, 1.63, z], [0.03, 0.03, 0.03]);
  b.add('cylinder', '#2b2f33', [x, 1.68, z], [0.008, 0.08, 0.008]);
  // Keeper's cottage with a red roof, fence and a lamp.
  b.gable([0.3, 0, -0.18], [0.34, 0.22, 0.28], { wall: white, roof: red, windows: 2 });
  b.chimney([0.38, 0.3, -0.24], 0.1, 0.025, C.brick);
  b.fence([-0.48, 0.42], [0.48, 0.42], white);
  lamp(b, [0.38, 0, 0.24]);
  flowers(b, [0.3, 0, 0.0], 0.3);
  return b.build();
}

/** Two light beams that sweep round in the lantern room. */
function lighthouseBeam(): BufferGeometry {
  const b = new Yard();
  b.add('box', '#ffe680', [0.16, 0, 0], [0.32, 0.03, 0.03]);
  b.add('box', '#ffe680', [-0.16, 0, 0], [0.32, 0.03, 0.03]);
  b.add('ball', '#fff6c8', [0, 0, 0], [0.07, 0.07, 0.07]);
  return b.build();
}

/** Schwerlastkran „Riese": portal crane on rails at the quay edge, with a container stack. */
function heavyCrane(): BufferGeometry {
  const b = new Yard();
  const yellow = '#e8b923';
  paving(b, [0, 0, 0.06], [1.1, 0.92], C.concrete);
  // Rails along the quay edge and a yellow-black safety line.
  for (const z of [-0.16, 0.16]) b.add('box', C.steelDark, [0, 0.012, z], [1.08, 0.012, 0.02]);
  for (let i = 0; i < 11; i++)
    b.add('box', i % 2 ? '#2b2b2b' : yellow, [-0.5 + i * 0.1, 0.008, 0.46], [0.1, 0.008, 0.03]);
  // Portal: four legs on bogies, cross beams.
  for (const lx of [-0.16, 0.16])
    for (const lz of [-0.16, 0.16]) {
      b.add('box', C.steelDark, [lx, 0.03, lz], [0.12, 0.05, 0.06]);
      b.beam(yellow, [lx, 0.05, lz], [lx * 0.6, 0.46, lz * 0.6], 0.04);
    }
  b.add('box', yellow, [0, 0.47, 0], [0.26, 0.04, 0.26]);
  b.beam(yellow, [-0.14, 0.18, -0.14], [0.14, 0.18, -0.14], 0.025);
  b.beam(yellow, [-0.14, 0.18, 0.14], [0.14, 0.18, 0.14], 0.025);
  b.add('cylinder16', C.steelDark, [0, 0.5, 0], [0.22, 0.03, 0.22]);
  // Container stack beside the crane and a few crates.
  const boxes = [
    [-0.4, 0, -0.3, '#c0392b'],
    [-0.4, 1, -0.3, '#1f6fb2'],
    [-0.4, 0, -0.06, '#2e8b57'],
    [0.4, 0, -0.3, '#d9822b'],
    [0.4, 1, -0.3, '#8e44ad'],
    [0.4, 0, -0.06, '#1f6fb2'],
  ] as const;
  for (const [bx, level, bz, color] of boxes) {
    b.add('box', color, [bx, 0.06 + level * 0.11, bz], [0.22, 0.1, 0.2]);
    b.add('box', '#3a3a3a', [bx + 0.07, 0.06 + level * 0.11, bz + 0.101], [0.012, 0.08, 0.002]);
  }
  for (const [bx, bz] of [
    [0.36, 0.26],
    [0.44, 0.3],
  ] as const)
    b.add('box', C.woodLight, [bx, 0.04, bz], [0.07, 0.07, 0.07]);
  lamp(b, [-0.46, 0, 0.3], 0.34);
  return b.build();
}

/** Sand pit: pale dunes cut into terraces, a conveyor belt, a sieve and a loader. */
function sandPit(): BufferGeometry {
  const b = new Yard();
  const sand = '#e2cf98';
  const sandDark = '#cdb67a';
  // Dunes and a cut terrace at the back.
  for (const [x, z, s, h] of [
    [-0.3, -0.28, 0.5, 0.22],
    [0.05, -0.34, 0.44, 0.18],
    [0.32, -0.22, 0.36, 0.14],
    [-0.1, -0.08, 0.3, 0.08],
  ] as const)
    b.add('rock', sand, [x, 0.02, z], [s, h, s * 0.8]);
  b.add('box', sandDark, [-0.05, 0.05, -0.12], [0.5, 0.1, 0.08]);
  // Conveyor belt rising to a heap.
  b.beam('#3e454d', [-0.3, 0.03, 0.1], [0.12, 0.28, 0.12], 0.035);
  for (const t of [0.2, 0.55, 0.85])
    b.add(
      'box',
      '#3e454d',
      [-0.3 + 0.42 * t, 0.015 + 0.13 * t, 0.11],
      [0.012, 0.03 + 0.26 * t, 0.012],
    );
  b.add('cone', sand, [0.2, 0.09, 0.14], [0.3, 0.18, 0.3]);
  // Sieve box on legs.
  for (const [x, z] of [
    [-0.42, 0.24],
    [-0.28, 0.24],
    [-0.42, 0.36],
    [-0.28, 0.36],
  ] as const)
    b.add('box', C.steelDark, [x, 0.07, z], [0.015, 0.14, 0.015]);
  b.add('box', '#8a8f94', [-0.35, 0.16, 0.3], [0.18, 0.05, 0.16], [0.25, 0, 0]);
  // A small yellow wheel loader.
  b.add('box', '#e8b923', [0.36, 0.06, 0.36], [0.16, 0.06, 0.09]);
  b.add('box', '#e8b923', [0.39, 0.12, 0.36], [0.07, 0.07, 0.08]);
  b.add('box', C.glass, [0.39, 0.13, 0.401], [0.05, 0.04, 0.002]);
  b.add('box', '#5d5d5d', [0.25, 0.04, 0.36], [0.04, 0.05, 0.11]);
  for (const x of [0.32, 0.42])
    for (const z of [0.31, 0.41])
      b.add('cylinder', '#2b2b2b', [x, 0.03, z], [0.05, 0.02, 0.05], [Math.PI / 2, 0, 0]);
  return b.build();
}

/** Glassworks: brick hall with a round melting furnace, tall chimney and crates of glass panes. */
function glassworks(): BufferGeometry {
  const b = new Yard();
  paving(b, [0, 0, 0.06], [1.08, 0.86], '#cfc8b8');
  b.gable([-0.12, 0, -0.14], [0.56, 0.3, 0.38], { wall: C.brick, roof: C.slate, windows: 3 });
  // Glass cone (the classic furnace house) behind the hall.
  b.add('taper', C.brickDark, [0.3, 0.26, -0.2], [0.34, 0.52, 0.34]);
  b.add('cylinder', C.brickDark, [0.3, 0.6, -0.2], [0.1, 0.18, 0.1]);
  b.add('box', '#ff9a3c', [0.3, 0.08, -0.025], [0.1, 0.08, 0.01]);
  b.chimney([-0.32, 0.3, -0.26], 0.38, 0.035, C.brickDark);
  // Sand heap, coal pile and crates of panes in front.
  b.add('cone', '#e2cf98', [-0.36, 0.05, 0.26], [0.22, 0.1, 0.22]);
  b.add('cone', '#2f2f2f', [-0.12, 0.04, 0.3], [0.16, 0.08, 0.16]);
  for (const [x, z] of [
    [0.16, 0.24],
    [0.32, 0.24],
    [0.24, 0.36],
  ] as const) {
    b.add('box', C.woodLight, [x, 0.05, z], [0.12, 0.1, 0.08]);
    for (let i = 0; i < 3; i++)
      b.add('box', '#9fd3e0', [x - 0.03 + i * 0.03, 0.12, z], [0.004, 0.08, 0.07]);
  }
  lamp(b, [0.46, 0, 0.4], 0.28);
  return b.build();
}

/** Glazier's workshop: timber house with many windows, a rack of finished frames and a cart. */
function glazier(): BufferGeometry {
  const b = new Yard();
  paving(b, [0, 0, 0.06], [1.0, 0.8], '#d6ccb4');
  b.gable([-0.06, 0, -0.16], [0.5, 0.28, 0.32], { wall: '#e9dcc0', roof: C.roof, windows: 4 });
  for (const x of [-0.2, 0.08]) b.window([x, 0.3, -0.16 + 0.16], 'z', 0.06);
  b.add('box', '#f4f1ea', [-0.06, 0.3, 0.005], [0.18, 0.04, 0.01]);
  // Rack with window frames leaning against it.
  b.add('box', C.woodDark, [0.34, 0.1, 0.18], [0.02, 0.2, 0.26]);
  for (let i = 0; i < 4; i++) {
    const z = 0.08 + i * 0.065;
    b.add('box', '#f4f1ea', [0.31, 0.1, z], [0.012, 0.16, 0.055], [0, 0, 0.2]);
    b.add('box', '#7fb6d6', [0.305, 0.1, z], [0.006, 0.13, 0.04], [0, 0, 0.2]);
  }
  // Hand cart with a crate of glass and stacked boards.
  b.add('box', C.wood, [-0.3, 0.08, 0.26], [0.18, 0.03, 0.12]);
  for (const z of [0.19, 0.33])
    b.add('cylinder', C.woodDark, [-0.3, 0.05, z], [0.08, 0.01, 0.08], [Math.PI / 2, 0, 0]);
  b.add('box', '#9fd3e0', [-0.3, 0.12, 0.26], [0.12, 0.05, 0.08]);
  for (let i = 0; i < 3; i++)
    b.add('box', C.woodLight, [0.02, 0.015 + i * 0.02, 0.3], [0.22, 0.015, 0.06]);
  lamp(b, [-0.44, 0, 0.36]);
  flowers(b, [0.14, 0, 0.02], 0.2);
  return b.build();
}

/** A ship hull lying along z: red underwater body, dark topsides, bow cone, deckhouse and funnel. */
function hullOnStocks(
  b: Yard,
  x: number,
  y: number,
  z: number,
  length: number,
  width: number,
): void {
  const half = length / 2;
  for (const dz of [-half * 0.6, 0, half * 0.6]) {
    b.add('box', C.woodDark, [x - width * 0.4, y - 0.02, z + dz], [0.02, 0.05, 0.03]);
    b.add('box', C.woodDark, [x + width * 0.4, y - 0.02, z + dz], [0.02, 0.05, 0.03]);
    b.add('box', C.woodDark, [x, y - 0.035, z + dz], [width * 0.6, 0.02, 0.04]);
  }
  b.add('box', '#b03a2e', [x, y + 0.03, z], [width * 0.8, 0.06, length]);
  b.add('box', '#2f3338', [x, y + 0.09, z], [width, 0.07, length]);
  b.add(
    'cone',
    '#2f3338',
    [x, y + 0.07, z + half + 0.06],
    [width, 0.12, 0.12],
    [Math.PI / 2, 0, 0],
  );
  b.add('box', '#f4f1ea', [x, y + 0.16, z - half * 0.55], [width * 0.75, 0.08, length * 0.22]);
  b.add('cylinder', '#e0a83a', [x, y + 0.24, z - half * 0.7], [0.05, 0.1, 0.05]);
}

function shipyard(): BufferGeometry {
  const b = new Yard();
  const blue = '#2f6f9f';
  paving(b, [0, 0, 0.06], [1.1, 0.92], C.concrete);
  // Slipway running down to the water (+z), with rails and a hull under construction.
  b.add('box', C.stoneLight, [0.1, 0.02, 0.05], [0.42, 0.03, 0.86]);
  for (const x of [-0.03, 0.23]) b.add('box', C.steelDark, [x, 0.04, 0.05], [0.02, 0.01, 0.86]);
  hullOnStocks(b, 0.1, 0.1, 0.02, 0.5, 0.2);
  // Scaffolding along the hull.
  for (const z of [-0.18, 0.04, 0.24]) {
    b.add('box', C.woodLight, [-0.04, 0.16, z], [0.01, 0.28, 0.01]);
    b.add('box', C.woodLight, [0.24, 0.16, z], [0.01, 0.28, 0.01]);
  }
  for (const y of [0.14, 0.26]) {
    b.add('box', C.woodLight, [-0.04, y, 0.03], [0.01, 0.01, 0.44]);
    b.add('box', C.woodLight, [0.24, y, 0.03], [0.01, 0.01, 0.44]);
  }
  // Gantry crane spanning the slipway.
  for (const x of [-0.16, 0.36]) {
    b.beam(blue, [x, 0.02, -0.08], [x, 0.56, -0.08], 0.035);
    b.add('box', C.steelDark, [x, 0.02, -0.08], [0.06, 0.04, 0.12]);
  }
  b.add('box', blue, [0.1, 0.58, -0.08], [0.6, 0.05, 0.06]);
  b.add('box', '#f4f1ea', [0.02, 0.53, -0.08], [0.07, 0.05, 0.07]);
  b.beam(C.steelDark, [0.02, 0.5, -0.08], [0.02, 0.34, -0.08], 0.005);
  b.add('box', C.steel, [0.02, 0.33, -0.08], [0.08, 0.02, 0.02]);
  // Workshop hall with a sawtooth roof, timber stack and steel plates.
  b.gable([-0.36, 0, -0.18], [0.3, 0.26, 0.4], { wall: '#c9c2b4', roof: C.slate, windows: 2 });
  b.add('box', C.woodDark, [-0.36, 0.08, 0.025], [0.12, 0.16, 0.005]);
  for (let i = 0; i < 4; i++)
    b.add('box', C.woodLight, [-0.38, 0.02 + i * 0.025, 0.26], [0.22, 0.02, 0.08]);
  for (let i = 0; i < 3; i++)
    b.add('box', C.steel, [0.42, 0.015 + i * 0.015, 0.3], [0.14, 0.01, 0.2]);
  lamp(b, [-0.48, 0, 0.42], 0.3);
  return b.build();
}

function dryDock(): BufferGeometry {
  const b = new Yard();
  paving(b, [0, 0, 0.06], [1.1, 0.92], C.concrete);
  // The empty basin: dark floor, stepped walls, keel blocks and a ship sitting dry.
  b.add('box', '#5f6a70', [0, 0.005, 0.04], [0.56, 0.01, 0.88]);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++)
      b.add(
        'box',
        C.stoneLight,
        [side * (0.3 + i * 0.03), 0.02 + i * 0.03, 0.04],
        [0.04, 0.04 + i * 0.06, 0.9],
      );
  }
  b.add('box', C.stoneLight, [0, 0.08, -0.42], [0.66, 0.16, 0.04]);
  for (let i = 0; i < 6; i++)
    b.add('box', C.woodDark, [0, 0.025, -0.3 + i * 0.12], [0.06, 0.04, 0.05]);
  hullOnStocks(b, 0, 0.1, 0.02, 0.6, 0.24);
  // Caisson gate at the sea end, yellow-black.
  b.add('box', '#3e454d', [0, 0.11, 0.48], [0.62, 0.2, 0.05]);
  for (let i = 0; i < 6; i++)
    b.add('box', i % 2 ? '#2b2b2b' : '#e8b923', [-0.25 + i * 0.1, 0.22, 0.48], [0.1, 0.02, 0.055]);
  // Pump house and two small cranes on the dock walls.
  b.gable([-0.44, 0, -0.32], [0.18, 0.18, 0.2], { wall: C.brick, roof: C.slate, windows: 1 });
  b.chimney([-0.4, 0.2, -0.36], 0.12, 0.02, C.brickDark);
  for (const [x, z] of [
    [0.42, -0.2],
    [-0.42, 0.2],
  ] as const) {
    b.add('cylinder', '#e8b923', [x, 0.18, z], [0.04, 0.36, 0.04]);
    b.beam('#e8b923', [x, 0.36, z], [x * 0.45, 0.42, z], 0.018);
    b.beam(C.steelDark, [x * 0.45, 0.42, z], [x * 0.45, 0.26, z], 0.004);
  }
  lamp(b, [0.46, 0, 0.32], 0.3);
  return b.build();
}

/** The turning top of the heavy crane: machine house, cab, counterweight and long jib. */
function heavyCraneTop(): BufferGeometry {
  const b = new Yard();
  const yellow = '#e8b923';
  // Machine house with a red stripe and the driver's cab in front.
  b.add('box', yellow, [-0.02, 0.09, 0], [0.24, 0.16, 0.18]);
  b.add('box', '#c0392b', [-0.02, 0.13, 0.0], [0.245, 0.02, 0.185]);
  b.add('box', '#f4f1ea', [0.12, 0.08, 0.07], [0.08, 0.1, 0.07]);
  b.add('box', C.glass, [0.161, 0.09, 0.07], [0.004, 0.06, 0.06]);
  // Counterweight at the back.
  b.add('box', '#5d5d5d', [-0.18, 0.1, 0], [0.1, 0.12, 0.16]);
  // A-frame and the long lattice jib reaching out over the water (+z).
  b.beam(yellow, [-0.06, 0.17, -0.05], [0.0, 0.42, 0], 0.025);
  b.beam(yellow, [-0.06, 0.17, 0.05], [0.0, 0.42, 0], 0.025);
  b.beam(yellow, [0.06, 0.12, -0.04], [0.02, 0.62, 0.5], 0.03);
  b.beam(yellow, [0.06, 0.12, 0.04], [0.02, 0.62, 0.5], 0.03);
  for (let i = 1; i < 6; i++) {
    const t = i / 6;
    b.beam(
      yellow,
      [0.05, 0.12 + 0.5 * t, -0.04 + 0.54 * t],
      [0.05, 0.12 + 0.5 * t, 0.04 + 0.5 * t],
      0.012,
    );
  }
  b.beam(C.steelDark, [0.0, 0.42, 0], [0.02, 0.62, 0.5], 0.008);
  // Hook block hanging from the jib tip.
  b.beam(C.steelDark, [0.02, 0.6, 0.5], [0.02, 0.32, 0.5], 0.006);
  b.add('box', '#2b2f33', [0.02, 0.3, 0.5], [0.05, 0.04, 0.03]);
  return b.build();
}

/** Kanalamt: brick office with a clock gable, toll barrier, signal mast and spare lock gate. */
function canalOffice(): BufferGeometry {
  const b = new Yard();
  paving(b, [0, 0, 0.1], [1.1, 0.8], '#c9c2b2');
  // Brick office with a slate roof and a small clock in the gable.
  b.gable([-0.12, 0, -0.16], [0.56, 0.32, 0.34], {
    wall: C.brick,
    roof: C.slate,
    windows: 3,
  });
  b.add('cylinder16', '#f4f1ea', [-0.12, 0.44, 0.015], [0.09, 0.012, 0.09], [Math.PI / 2, 0, 0]);
  b.add('box', '#2b2f33', [-0.12, 0.45, 0.022], [0.006, 0.04, 0.004]);
  b.chimney([0.06, 0.38, -0.24], 0.12, 0.026, C.brickDark);
  // Toll barrier in red and white on its post, with a ticket booth.
  b.add('box', C.steelDark, [0.32, 0.09, 0.26], [0.04, 0.18, 0.04]);
  for (let i = 0; i < 5; i++)
    b.add(
      'box',
      i % 2 ? '#f4f1ea' : '#c0392b',
      [0.26 - i * 0.08, 0.17, 0.26],
      [0.08, 0.025, 0.025],
    );
  b.gable([0.38, 0, 0.02], [0.16, 0.2, 0.16], { wall: '#f4f1ea', roof: C.roof, windows: 1 });
  // Signal mast with the red and green lights for the lock.
  b.add('cylinder', C.steel, [0.36, 0.45, -0.24], [0.025, 0.9, 0.025]);
  b.add('box', C.steelDark, [0.36, 0.82, -0.24], [0.18, 0.02, 0.02]);
  b.add('ball', '#e74c3c', [0.29, 0.77, -0.24], [0.05, 0.05, 0.05]);
  b.add('ball', '#2ecc71', [0.43, 0.77, -0.24], [0.05, 0.05, 0.05]);
  // A spare lock gate leaning on trestles: timber leaf with steel bands.
  b.add('box', C.woodDark, [-0.36, 0.12, 0.3], [0.3, 0.22, 0.05], [0, 0, 0.1]);
  for (const y of [0.06, 0.18])
    b.add('box', C.steelDark, [-0.36, y + 0.01, 0.33], [0.31, 0.02, 0.01], [0, 0, 0.1]);
  lamp(b, [0.05, 0, 0.36]);
  flowers(b, [-0.12, 0, 0.08], 0.3);
  return b.build();
}

/** Lotsenstation: lookout tower with radar, pilots' house, flag mast and a pilot boat on its cradle. */
function pilotStation(): BufferGeometry {
  const b = new Yard();
  paving(b, [0, 0, 0.08], [1.04, 0.84], '#cfc8b8');
  // Lookout tower: white shaft, glazed watch room with a dark roof and a radar on top.
  const x = -0.26;
  const z = -0.2;
  b.add('box', '#f4f1ea', [x, 0.4, z], [0.2, 0.8, 0.2]);
  for (const y of [0.3, 0.55]) b.window([x, y, z + 0.101], 'z', 0.05);
  b.add('box', '#2b2f33', [x, 0.86, z], [0.3, 0.12, 0.3]);
  b.add('box', C.glass, [x, 0.86, z], [0.31, 0.08, 0.31]);
  b.add('box', '#2b2f33', [x, 0.94, z], [0.34, 0.03, 0.34]);
  b.add('cylinder', C.steelDark, [x, 1.0, z], [0.02, 0.1, 0.02]);
  b.add('box', '#e8e8e8', [x, 1.06, z], [0.24, 0.03, 0.04]);
  // Pilots' house in red with a white roof band, the pilot flag (red over white) on a mast.
  b.gable([0.18, 0, -0.18], [0.4, 0.26, 0.3], { wall: '#b03a2e', roof: C.slate, windows: 2 });
  b.add('cylinder', C.steel, [0.44, 0.38, 0.0], [0.015, 0.76, 0.015]);
  b.add('box', '#c0392b', [0.5, 0.7, 0.0], [0.11, 0.04, 0.008]);
  b.add('box', '#f4f1ea', [0.5, 0.66, 0.0], [0.11, 0.04, 0.008]);
  // Pilot boat on its cradle: orange hull, white wheelhouse, "LOTSE" stripe.
  b.add('box', C.woodDark, [0.06, 0.04, 0.3], [0.04, 0.08, 0.16]);
  b.add('box', C.woodDark, [0.3, 0.04, 0.3], [0.04, 0.08, 0.16]);
  b.add('box', '#e67e22', [0.18, 0.13, 0.3], [0.44, 0.1, 0.16]);
  b.add('box', '#2b2f33', [0.18, 0.17, 0.3], [0.45, 0.02, 0.165]);
  b.add('box', '#f4f1ea', [0.14, 0.23, 0.3], [0.16, 0.1, 0.12]);
  b.add('box', C.glass, [0.14, 0.25, 0.361], [0.12, 0.04, 0.004]);
  lamp(b, [-0.42, 0, 0.3]);
  return b.build();
}

const MODELS: Record<string, () => BufferGeometry> = {
  canal: canalOffice,
  pilotStation,
  farm,
  mill,
  bakery,
  fishery,
  cannery,
  forestry,
  sawmill,
  ironMine: () => mine(palette.ore),
  coalMine: () => mine(palette.coal),
  copperMine: () => mine(palette.copper),
  steelworks,
  electronicsFactory: electronics,
  quarry,
  cementWorks,
  cottonFarm,
  spinningMill,
  weavingMill,
  clothingFactory,
  sugarPlantation,
  sugarMill,
  cooperage,
  distillery,
  coffeePlantation,
  roastery,
  cocoaPlantation,
  chocolateFactory,
  housing,
  townhouses,
  marketHall,
  hotel,
  shippingOffice,
  designOffice,
  coastGuard,
  lighthouse,
  heavyCrane,
  shipyard,
  dryDock,
  sandPit,
  glassworks,
  glazier,
  coldStore,
  orchard,
  juicePress,
  jamKitchen,
  fishFarm,
  crabCutter,
  smokehouse,
};

function fallback(): BufferGeometry {
  return new Yard().gable([0, 0, 0], [0.5, 0.35, 0.4], { wall: C.wall, roof: C.roof }).build();
}

export function BuildingModel({ type, status }: { type: string; status: BuildingStatus }) {
  const producing = status === 'producing';
  const geometry = cachedGeometry(`building-${type}`, MODELS[type] ?? fallback);
  return (
    <group>
      <Model geometry={geometry} />
      {type === 'mill' ? (
        <Spinner
          geometry={cachedGeometry('building-mill-sails', millSails)}
          position={[0, 0.98, 0.34]}
          axis="z"
          speed={1.4}
          active={producing}
        />
      ) : null}
      {type === 'sawmill' ? (
        <Spinner
          geometry={cachedGeometry('building-saw-blade', sawBlade)}
          position={[-0.05, 0.15, -0.02]}
          axis="z"
          speed={12}
          active={producing}
        />
      ) : null}
      {type.endsWith('Mine') ? (
        <Spinner
          geometry={cachedGeometry('building-winding-wheel', windingWheel)}
          position={[0.3, 0.72, -0.02]}
          axis="z"
          speed={2}
          active={producing}
        />
      ) : null}
      {type === 'shippingOffice' ? (
        <Waving
          geometry={cachedGeometry('building-company-flag', companyFlag)}
          position={[0.508, 0.77, 0.14]}
        />
      ) : null}
      {type === 'coastGuard' ? (
        <>
          <Spinner
            geometry={cachedGeometry('building-radar-antenna', radarAntenna)}
            position={[0.34, 0.56, -0.3]}
            axis="y"
            speed={2.5}
            active
          />
          <Waving
            geometry={cachedGeometry('building-guard-flag', guardFlag)}
            position={[0.508, 0.66, 0.42]}
          />
        </>
      ) : null}
      {type === 'lighthouse' ? (
        <Spinner
          geometry={cachedGeometry('building-lighthouse-beam', lighthouseBeam)}
          position={[-0.08, 1.44, -0.2]}
          axis="y"
          speed={1.6}
          active
        />
      ) : null}
      {type === 'heavyCrane' ? (
        <Spinner
          geometry={cachedGeometry('building-heavy-crane-top', heavyCraneTop)}
          position={[0, 0.515, 0]}
          axis="y"
          speed={0.35}
          active
        />
      ) : null}
      {type === 'coldStore' ? (
        <>
          {[-0.31, -0.21, -0.01, 0.09].map((x) => (
            <Spinner
              key={x}
              geometry={cachedGeometry('building-cooling-fan', coolingFan)}
              position={[x, 0.528, -0.16]}
              axis="y"
              speed={6}
              active
            />
          ))}
        </>
      ) : null}
      {type === 'designOffice' ? (
        <Spinner
          geometry={cachedGeometry('building-anemometer', anemometer)}
          position={[0.24, 0.88, -0.3]}
          axis="y"
          speed={3}
          active
        />
      ) : null}
      {producing && type === 'housing' ? <Smoke position={[-0.25, 0.5, -0.26]} seed={13} /> : null}
      {producing && type === 'townhouses' ? (
        <Smoke position={[-0.11, 0.94, -0.26]} seed={15} />
      ) : null}
      {producing && type === 'glassworks' ? (
        <Smoke position={[-0.32, 0.72, -0.26]} seed={17} />
      ) : null}
      {producing && type === 'bakery' ? <Smoke position={[0.18, 0.74, -0.1]} /> : null}
      {producing && type === 'cannery' ? <Smoke position={[0.38, 1.02, -0.22]} seed={3} /> : null}
      {producing && type === 'spinningMill' ? (
        <Smoke position={[-0.44, 1.12, -0.28]} seed={7} />
      ) : null}
      {producing && type === 'sugarMill' ? <Smoke position={[0.32, 1.22, -0.24]} seed={9} /> : null}
      {producing && type === 'distillery' ? (
        <Smoke position={[-0.4, 1.02, -0.26]} seed={11} />
      ) : null}
      {type === 'roastery' ? (
        <Spinner
          geometry={cachedGeometry('building-roaster-drum', roasterDrum)}
          position={[0.32, 0.2, 0.07]}
          axis="x"
          speed={3}
          active={producing}
        />
      ) : null}
      {producing && type === 'roastery' ? (
        <Smoke position={[0.44, 0.98, -0.26]} color="#9a8a7a" seed={13} />
      ) : null}
      {producing && type === 'chocolateFactory' ? (
        <Smoke position={[-0.42, 1.08, -0.26]} seed={15} />
      ) : null}
      {producing && type === 'smokehouse' ? (
        <Smoke position={[-0.18, 0.74, -0.14]} color="#b9b2a6" seed={19} />
      ) : null}
      {producing && type === 'crabCutter' ? (
        <Smoke position={[0.14, 0.14, 0.32]} color="#f4f1ea" seed={21} />
      ) : null}
      {producing && type === 'jamKitchen' ? (
        <Smoke position={[-0.36, 0.8, -0.24]} seed={17} />
      ) : null}
      {producing && type === 'cementWorks' ? (
        <Smoke position={[-0.44, 1.32, 0.2]} seed={5} />
      ) : null}
      {type === 'steelworks' ? (
        <>
          <mesh position={[0.15, 0.2, 0.305]}>
            <boxGeometry args={[0.22, 0.16, 0.01]} />
            <meshBasicMaterial color={producing ? '#ff8a2a' : '#4a3a30'} />
          </mesh>
          {producing ? (
            <>
              <Smoke position={[-0.3, 1.52, -0.2]} color="#8d8a86" seed={5} />
              <Smoke position={[0.05, 1.52, -0.2]} color="#9a9792" seed={7} />
              <Smoke position={[-0.32, 1.06, 0.2]} color="#b9b5ae" seed={9} />
            </>
          ) : null}
        </>
      ) : null}
    </group>
  );
}
