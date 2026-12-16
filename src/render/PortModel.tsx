import type { BufferGeometry } from 'three';
import { Builder, cachedGeometry } from './builder.ts';
import { BERTH_SPACING, decorationRandom, PORT_DISTANCE } from './layout.ts';
import { palette } from './palette.ts';

/*
 * Harbour by expansion level: wooden jetty → quay wall with a mobile crane → break-bulk
 * terminal with portal cranes and a shed → container terminal with gantry cranes and stacks.
 * Local coordinates: the harbour faces +z, ships lie alongside the quay front. Each level and
 * berth count is one cached, merged, vertex-coloured mesh.
 */

/** Quay edge in local island coordinates. */
const QUAY_FRONT = PORT_DISTANCE + 0.15;
/** Quay surface height. */
const TOP = 0.42;
/** Bottom of the quay wall and piles (under water). */
const FOOT = -0.9;

const C = {
  plank: '#b48a5a',
  plankDark: '#8f6a42',
  pile: '#4a3521',
  concrete: '#c4bfb3',
  concreteDark: '#8f8a80',
  asphalt: '#5c5f63',
  marking: '#e8d34a',
  fender: '#222222',
  bollard: '#2d3136',
  crane: '#e0a526',
  craneDark: '#b8841c',
  gantry: '#2f6fb3',
  gantryDark: '#24578d',
  shed: '#d9d2c3',
  shedRoof: '#6f7a82',
  wall: '#efe4cc',
  roof: '#a6462f',
  window: '#26323d',
};

function quayWidth(berths: number): number {
  return berths * BERTH_SPACING + 0.6;
}

function berthXs(berths: number): number[] {
  return Array.from({ length: berths }, (_, i) => (i - (berths - 1) / 2) * BERTH_SPACING);
}

class Harbour extends Builder {
  bollard(x: number, z: number, y = TOP): this {
    this.add('cylinder', C.bollard, [x, y + 0.04, z], [0.06, 0.08, 0.06]);
    this.add('cylinder', C.bollard, [x, y + 0.085, z], [0.085, 0.02, 0.085]);
    return this;
  }

  lamp(x: number, z: number, y = TOP, height = 0.7): this {
    this.add('cylinder', '#3d4347', [x, y + height / 2, z], [0.025, height, 0.025]);
    this.add('box', '#3d4347', [x, y + height, z + 0.06], [0.025, 0.02, 0.14]);
    this.add('box', '#fff3c4', [x, y + height - 0.02, z + 0.12], [0.07, 0.025, 0.05]);
    return this;
  }

  crates(x: number, z: number, y: number, seed: number): this {
    const random = decorationRandom(seed);
    const colors = ['#9b7445', '#86633a', '#a7834f'];
    for (let i = 0; i < 4; i++) {
      const cx = x + (i % 2) * 0.13;
      const cz = z + Math.floor(i / 2) * 0.13;
      const stack = 1 + Math.floor(random() * 2);
      for (let s = 0; s < stack; s++)
        this.add(
          'box',
          colors[(i + s) % 3] ?? '#9b7445',
          [cx, y + 0.055 + s * 0.11, cz],
          [0.11, 0.1, 0.11],
          [0, random() * 0.3, 0],
        );
    }
    return this;
  }

  pallet(x: number, z: number, y: number, goods: string): this {
    this.add('box', C.plankDark, [x, y + 0.015, z], [0.2, 0.03, 0.16]);
    this.add('box', goods, [x, y + 0.08, z], [0.18, 0.1, 0.14]);
    return this;
  }

  /** Concrete quay wall: deck, front face with fenders, edge marking, bollards and lamps. */
  quay(berths: number, depth: number): this {
    const width = quayWidth(berths);
    const back = QUAY_FRONT - depth;
    this.add(
      'box',
      C.concrete,
      [0, (TOP + FOOT) / 2, QUAY_FRONT - depth / 2],
      [width, TOP - FOOT, depth],
    );
    // Darker deck lanes and a yellow safety line along the edge.
    this.add(
      'box',
      C.asphalt,
      [0, TOP + 0.004, QUAY_FRONT - depth * 0.55],
      [width - 0.1, 0.01, depth * 0.55],
    );
    this.add('box', C.marking, [0, TOP + 0.006, QUAY_FRONT - 0.12], [width - 0.1, 0.012, 0.03]);
    // Capping beam and wet, darker wall below the water line.
    this.add('box', C.concreteDark, [0, TOP - 0.03, QUAY_FRONT + 0.01], [width + 0.02, 0.06, 0.05]);
    this.add(
      'box',
      '#5b6a62',
      [0, (FOOT + 0.02) / 2, QUAY_FRONT + 0.004],
      [width, -FOOT + 0.02, 0.012],
    );
    // Fender tyres and vertical rubber fenders, bollards and lamps.
    for (let x = -width / 2 + 0.25; x <= width / 2 - 0.2; x += 0.4) {
      this.add('box', C.fender, [x, TOP - 0.2, QUAY_FRONT + 0.035], [0.06, 0.3, 0.05]);
      this.bollard(x + 0.2, QUAY_FRONT - 0.18);
    }
    this.lamp(-width / 2 + 0.15, back + 0.25);
    this.lamp(width / 2 - 0.15, back + 0.25);
    // Steps down to the water at one end.
    for (let i = 0; i < 4; i++)
      this.add(
        'box',
        C.concreteDark,
        [width / 2 + 0.12, TOP - 0.1 - i * 0.12, QUAY_FRONT - 0.3 - i * 0.12],
        [0.22, 0.06, 0.12],
      );
    return this;
  }

  /** Mobile harbour crane: chassis on wheels, cab, lattice boom out over the berth. */
  mobileCrane(x: number, z: number): this {
    const y = TOP;
    this.add('box', C.crane, [x, y + 0.08, z], [0.5, 0.1, 0.3]);
    for (const dx of [-0.18, 0.18])
      for (const dz of [-0.13, 0.13])
        this.add(
          'cylinder',
          '#262626',
          [x + dx, y + 0.05, z + dz],
          [0.1, 0.05, 0.1],
          [Math.PI / 2, 0, 0],
        );
    // Outriggers.
    for (const dz of [-0.2, 0.2])
      this.add('box', C.craneDark, [x, y + 0.04, z + dz], [0.62, 0.03, 0.04]);
    this.add('box', C.crane, [x, y + 0.22, z], [0.24, 0.18, 0.24]);
    this.add('box', C.window, [x + 0.06, y + 0.25, z + 0.121], [0.09, 0.07, 0.01]);
    this.add('box', '#f2f2f2', [x - 0.06, y + 0.33, z - 0.02], [0.1, 0.05, 0.16]);
    // Boom (two chords with diagonals) up and out towards the water.
    const foot: [number, number, number] = [x, y + 0.3, z + 0.1];
    const tip: [number, number, number] = [x, y + 1.25, z + 1.05];
    for (const dx of [-0.05, 0.05])
      this.beam(C.crane, [foot[0] + dx, foot[1], foot[2]], [tip[0] + dx, tip[1], tip[2]], 0.03);
    for (let i = 1; i < 6; i++) {
      const t0 = (i - 1) / 6;
      const t1 = i / 6;
      const at = (t: number, dx: number): [number, number, number] => [
        foot[0] + dx,
        foot[1] + (tip[1] - foot[1]) * t,
        foot[2] + (tip[2] - foot[2]) * t,
      ];
      this.beam(C.craneDark, at(t0, -0.05), at(t1, 0.05), 0.012);
    }
    // Hook rope and hook block.
    this.beam('#333333', tip, [tip[0], y + 0.55, tip[2]], 0.008);
    this.add('box', C.crane, [tip[0], y + 0.52, tip[2]], [0.05, 0.06, 0.05]);
    return this;
  }

  /** Portal jib crane on rails: legs straddling the quay, slewing house, luffing jib. */
  portalCrane(x: number, z: number, turn: number): this {
    const y = TOP;
    for (const dx of [-0.2, 0.2])
      for (const dz of [-0.22, 0.22])
        this.beam(
          C.crane,
          [x + dx * 1.2, y, z + dz * 1.2],
          [x + dx * 0.6, y + 0.55, z + dz * 0.6],
          0.035,
        );
    this.add('box', C.craneDark, [x, y + 0.57, z], [0.32, 0.05, 0.34]);
    this.add('cylinder', C.craneDark, [x, y + 0.62, z], [0.2, 0.06, 0.2]);
    this.add('box', C.crane, [x, y + 0.76, z], [0.26, 0.2, 0.3], [0, turn, 0]);
    this.add(
      'box',
      C.window,
      [x + Math.sin(turn) * 0.151, y + 0.8, z + Math.cos(turn) * 0.151],
      [0.12, 0.07, 0.01],
      [0, turn, 0],
    );
    // Jib towards the water.
    const tip: [number, number, number] = [
      x + Math.sin(turn) * 1.0,
      y + 1.45,
      z + Math.cos(turn) * 1.0,
    ];
    this.beam(C.crane, [x, y + 0.8, z], tip, 0.045);
    this.beam(
      C.craneDark,
      [x - Math.sin(turn) * 0.15, y + 1.05, z - Math.cos(turn) * 0.15],
      tip,
      0.02,
    );
    this.beam('#333333', tip, [tip[0], y + 0.6, tip[2]], 0.008);
    // Rails along the quay.
    return this;
  }

  /** Ship-to-shore gantry crane: legs over the quay, boom out over the ship, machinery house. */
  gantryCrane(x: number): this {
    const y = TOP;
    const z0 = QUAY_FRONT - 1.15;
    const z1 = QUAY_FRONT - 0.2;
    const h = 1.6;
    for (const dx of [-0.32, 0.32])
      for (const z of [z0, z1]) {
        this.add('box', C.gantry, [x + dx, y + h / 2, z], [0.07, h, 0.07]);
        this.add('box', '#333333', [x + dx, y + 0.04, z], [0.11, 0.08, 0.16]);
      }
    for (const dx of [-0.32, 0.32]) {
      this.add('box', C.gantryDark, [x + dx, y + 0.5, (z0 + z1) / 2], [0.05, 0.05, z1 - z0]);
      this.beam(C.gantryDark, [x + dx, y + 0.55, z0], [x + dx, y + h - 0.05, z1], 0.03);
    }
    for (const z of [z0, z1]) this.add('box', C.gantry, [x, y + h, z], [0.72, 0.08, 0.08]);
    // Boom: two girders from the back stay out over the water, with a trolley.
    const back = z0 - 0.5;
    const tip = QUAY_FRONT + 1.6;
    for (const dx of [-0.22, 0.22])
      this.add('box', C.gantry, [x + dx, y + h + 0.08, (back + tip) / 2], [0.06, 0.09, tip - back]);
    this.add('box', '#f2f2f2', [x, y + h + 0.17, z0 - 0.25], [0.5, 0.18, 0.4]);
    this.add('box', C.gantryDark, [x, y + h + 0.45, (z0 + z1) / 2], [0.06, 0.6, 0.06]);
    this.beam(C.gantryDark, [x, y + h + 0.75, (z0 + z1) / 2], [x, y + h + 0.12, tip - 0.05], 0.02);
    this.beam(C.gantryDark, [x, y + h + 0.75, (z0 + z1) / 2], [x, y + h + 0.12, back + 0.05], 0.02);
    this.add('box', '#f2f2f2', [x, y + h - 0.02, QUAY_FRONT + 0.9], [0.32, 0.1, 0.22]);
    this.add('box', C.window, [x, y + h - 0.04, QUAY_FRONT + 1.011], [0.2, 0.05, 0.01]);
    this.add('box', '#333333', [x, y + h - 0.35, QUAY_FRONT + 0.9], [0.3, 0.04, 0.08]);
    return this;
  }

  /** Container block: rows across, tiers of varying height. */
  containers(x0: number, x1: number, zs: number[], seed: number, y = TOP): this {
    const random = decorationRandom(seed);
    for (let x = x0; x <= x1 + 1e-6; x += 0.62) {
      for (const z of zs) {
        const height = 1 + Math.floor(random() * 3);
        for (let level = 0; level < height; level++) {
          const color =
            palette.containers[Math.floor(random() * palette.containers.length)] ?? '#c0392b';
          this.add('box', color, [x, y + 0.065 + level * 0.13, z], [0.58, 0.125, 0.28]);
          // Corrugation hint: a darker band near the doors.
          this.add('box', '#2a2a2a', [x + 0.292, y + 0.065 + level * 0.13, z], [0.006, 0.1, 0.26]);
        }
      }
    }
    return this;
  }

  /** Shed with a shallow gable roof, roller doors on the quay side. */
  shed(x: number, z: number, width: number, depth: number, height: number): this {
    this.add('box', C.shed, [x, TOP + height / 2, z], [width, height, depth]);
    this.add('roof', C.shedRoof, [x, TOP + height, z], [width + 0.06, 0.18, depth + 0.08]);
    for (let dx = -width / 2 + 0.3; dx < width / 2 - 0.15; dx += 0.45) {
      this.add(
        'box',
        '#8f969c',
        [x + dx, TOP + height * 0.38, z + depth / 2 + 0.004],
        [0.26, height * 0.72, 0.01],
      );
      for (let k = 1; k < 5; k++)
        this.add(
          'box',
          '#7b8288',
          [x + dx, TOP + (height * 0.72 * k) / 5, z + depth / 2 + 0.008],
          [0.26, 0.008, 0.006],
        );
    }
    this.add(
      'box',
      '#2f6fb3',
      [x, TOP + height * 0.86, z + depth / 2 + 0.006],
      [width * 0.4, 0.07, 0.008],
    );
    return this;
  }

  /** Small harbour office with a flag pole. */
  office(x: number, z: number, y = TOP): this {
    this.add('box', C.wall, [x, y + 0.14, z], [0.36, 0.28, 0.28]);
    this.add('roof', C.roof, [x, y + 0.28, z], [0.42, 0.16, 0.34]);
    this.add('box', C.window, [x - 0.08, y + 0.17, z + 0.141], [0.08, 0.07, 0.01]);
    this.add('box', C.window, [x + 0.08, y + 0.17, z + 0.141], [0.08, 0.07, 0.01]);
    this.add('cylinder', '#e6e6e6', [x + 0.25, y + 0.35, z], [0.015, 0.7, 0.015]);
    this.add('box', '#c0392b', [x + 0.31, y + 0.64, z], [0.12, 0.08, 0.005]);
    return this;
  }
}

function jetty(berths: number): BufferGeometry {
  const b = new Harbour();
  const deck = 0.32;
  const width = quayWidth(berths) - 0.3;
  const head = QUAY_FRONT - 0.16;
  // Walkway from the beach, then a T-head along the berths.
  b.add('box', C.plank, [0, deck, QUAY_FRONT - 0.85], [0.4, 0.05, 1.4]);
  b.add('box', C.plank, [0, deck, head], [width, 0.05, 0.34]);
  for (let z = QUAY_FRONT - 1.5; z < QUAY_FRONT - 0.3; z += 0.13)
    b.add('box', C.plankDark, [0, deck + 0.027, z], [0.4, 0.004, 0.02]);
  for (let x = -width / 2 + 0.05; x < width / 2; x += 0.13)
    b.add('box', C.plankDark, [x, deck + 0.027, head], [0.02, 0.004, 0.34]);
  // Piles down into the water.
  for (const z of [QUAY_FRONT - 1.4, QUAY_FRONT - 0.9, QUAY_FRONT - 0.45]) {
    for (const x of [-0.17, 0.17])
      b.add('cylinder', C.pile, [x, (deck + FOOT) / 2, z], [0.05, deck - FOOT, 0.05]);
  }
  for (let x = -width / 2 + 0.05; x <= width / 2; x += 0.45) {
    for (const z of [head - 0.15, head + 0.15])
      b.add(
        'cylinder',
        C.pile,
        [x, (deck + 0.12 + FOOT) / 2, z],
        [0.055, deck + 0.12 - FOOT, 0.055],
      );
  }
  // Rope railing on the walkway, bollards, a lantern, crates and a fishing net.
  for (const x of [-0.19, 0.19])
    b.add('box', '#c9b98a', [x, deck + 0.12, QUAY_FRONT - 0.9], [0.008, 0.008, 1.2]);
  for (const x of [-width / 2 + 0.15, width / 2 - 0.15]) b.bollard(x, head, deck);
  b.lamp(0.19, QUAY_FRONT - 0.4, deck, 0.5);
  b.crates(-width / 2 + 0.2, head - 0.05, deck, berths * 7 + 1);
  b.add('box', '#5a5f4a', [width / 2 - 0.35, deck + 0.04, head], [0.25, 0.05, 0.18]);
  return b.build();
}

function quayWithCrane(berths: number): BufferGeometry {
  const b = new Harbour();
  const depth = 1.3;
  b.quay(berths, depth);
  const xs = berthXs(berths);
  b.mobileCrane((xs[0] ?? 0) + 0.2, QUAY_FRONT - 0.65);
  const width = quayWidth(berths);
  b.office(width / 2 - 0.35, QUAY_FRONT - 1.0);
  b.crates(-width / 2 + 0.25, QUAY_FRONT - 1.0, TOP, berths * 11 + 3);
  for (let i = 0; i < 3; i++)
    b.pallet(
      -0.1 + i * 0.24,
      QUAY_FRONT - 1.05,
      TOP,
      ['#d9c7a3', '#8a6a40', '#c0392b'][i] ?? '#d9c7a3',
    );
  return b.build();
}

function breakBulk(berths: number): BufferGeometry {
  const b = new Harbour();
  const depth = 1.8;
  b.quay(berths, depth);
  const width = quayWidth(berths);
  // Crane rails, portal cranes, a transit shed and goods.
  for (const z of [QUAY_FRONT - 0.32, QUAY_FRONT - 0.78])
    b.add('box', '#3a3d40', [0, TOP + 0.008, z], [width - 0.1, 0.012, 0.025]);
  berthXs(berths).forEach((x, i) =>
    b.portalCrane(x + (i % 2 ? 0.3 : -0.3), QUAY_FRONT - 0.55, 0.15 * (i % 2 ? 1 : -1)),
  );
  b.shed(0, QUAY_FRONT - 1.42, width * 0.7, 0.62, 0.42);
  for (let i = 0; i < Math.max(2, berths * 2); i++) {
    const x = -width / 2 + 0.3 + i * 0.3;
    if (x > width / 2 - 0.2) break;
    b.pallet(
      x,
      QUAY_FRONT - 0.98,
      TOP,
      ['#d9c7a3', '#8a6a40', '#7d8690', '#c0392b'][i % 4] ?? '#d9c7a3',
    );
  }
  b.add('box', C.crane, [width / 2 - 0.3, TOP + 0.06, QUAY_FRONT - 1.0], [0.16, 0.1, 0.12]);
  b.add('box', '#333333', [width / 2 - 0.3, TOP + 0.16, QUAY_FRONT - 1.03], [0.1, 0.1, 0.01]);
  return b.build();
}

function containerTerminal(berths: number): BufferGeometry {
  const b = new Harbour();
  const depth = 2.2;
  b.quay(berths, depth);
  const width = quayWidth(berths);
  for (const z of [QUAY_FRONT - 0.2, QUAY_FRONT - 1.15])
    b.add('box', '#3a3d40', [0, TOP + 0.008, z], [width - 0.1, 0.012, 0.03]);
  berthXs(berths).forEach((x) => b.gantryCrane(x));
  b.containers(
    -width / 2 + 0.35,
    width / 2 - 0.35,
    [QUAY_FRONT - 1.5, QUAY_FRONT - 1.85],
    berths * 97 + 13,
  );
  // Straddle carrier and light masts.
  const sx = -width / 2 + 0.6;
  for (const dx of [-0.12, 0.12])
    b.add('box', C.crane, [sx + dx, TOP + 0.2, QUAY_FRONT - 0.7], [0.03, 0.4, 0.3]);
  b.add('box', C.crane, [sx, TOP + 0.41, QUAY_FRONT - 0.7], [0.3, 0.05, 0.3]);
  b.add(
    'box',
    palette.containers[1] ?? '#2471a3',
    [sx, TOP + 0.13, QUAY_FRONT - 0.7],
    [0.18, 0.12, 0.28],
  );
  for (const x of [-width / 2 + 0.1, width / 2 - 0.1]) {
    b.add('cylinder', '#8a9096', [x, TOP + 0.8, QUAY_FRONT - 1.9], [0.04, 1.6, 0.04]);
    b.add('box', '#fff3c4', [x, TOP + 1.6, QUAY_FRONT - 1.85], [0.2, 0.06, 0.1]);
  }
  return b.build();
}

const LEVELS = [jetty, quayWithCrane, breakBulk, containerTerminal];

export function PortModel({ level, berths }: { level: number; berths: number }) {
  const index = Math.max(0, Math.min(LEVELS.length - 1, level));
  const make = LEVELS[index] ?? jetty;
  const geometry = cachedGeometry(`port-${index}-${berths}`, () => make(berths));
  return (
    <mesh geometry={geometry} castShadow receiveShadow>
      <meshStandardMaterial vertexColors flatShading roughness={0.85} />
    </mesh>
  );
}
