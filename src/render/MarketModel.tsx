import type { BufferGeometry } from 'three';
import { Builder, cachedGeometry, type V3 } from './builder.ts';

/*
 * Market square in the middle of a developed island: cobbled square with a fountain, one stall
 * per traded good (up to six) with striped awnings and the goods on display, plus lamps,
 * benches, barrels and a few townsfolk. Local frame: the open side faces +z (the harbour),
 * the ground is y = 0, footprint about 1.4 × 1.2.
 */

const STONE = '#cfc6b4';
const STONE_DARK = '#b3a993';
const WOOD = '#8a6a45';
const WOOD_DARK = '#5a3f28';
const WATER = '#4fa3c2';

/** Display colours for goods on the stalls. */
const GOOD_COLORS: Record<string, string[]> = {
  grain: ['#d9b85a', '#c9a444'],
  flour: ['#efe8d8', '#e2d9c3'],
  bread: ['#c08a4a', '#a8743a'],
  fish: ['#9fb4c4', '#7f98aa'],
  cannedFish: ['#b9c2c8', '#c0392b'],
  logs: ['#8a5a33', '#6f4527'],
  planks: ['#c9a46a', '#b58f57'],
  ore: ['#7a5f55', '#5e4a42'],
  coal: ['#2e2e2e', '#3a3a3a'],
  steel: ['#9aa3ab', '#7f888f'],
  copper: ['#c07a45', '#a8653a'],
  electronics: ['#3d6f8f', '#2b2b2b'],
  limestone: ['#e6e1d3', '#d4cdbb'],
  cement: ['#a9aaa5', '#8e908b'],
  cotton: ['#f4f2ec', '#e6e2d6'],
  yarn: ['#d9c27a', '#c75b5b'],
  cloth: ['#4a6fa5', '#c0392b'],
  clothing: ['#2e8b57', '#e0a526'],
  sugarcane: ['#9cc45a', '#7fa84a'],
  sugar: ['#f7f4ee', '#ece6d8'],
  barrels: ['#8b5a2b', '#6b4a2b'],
  rum: ['#8a4a1f', '#5e2f12'],
  coffeeBeans: ['#7a9a4a', '#b0503a'],
  coffee: ['#4a2c1a', '#6b4226'],
  cocoa: ['#c8752e', '#8a4a24'],
  chocolate: ['#5a3420', '#3e2416'],
  fruit: ['#e8873a', '#d64545'],
  juice: ['#f0a830', '#e8d070'],
  jam: ['#a8283a', '#e8dcc0'],
  crabs: ['#e8735a', '#f2a48a'],
  smokedFish: ['#b8863a', '#8a5a2a'],
  sand: ['#e8d49a', '#d6bd7a'],
  glass: ['#9fd3e0', '#c8e9f0'],
  windows: ['#f4f1ea', '#7fb6d6'],
};

const AWNINGS: [string, string][] = [
  ['#c0392b', '#f4efe4'],
  ['#2f6fb3', '#f4efe4'],
  ['#2e8b57', '#f4efe4'],
  ['#e0a526', '#f4efe4'],
  ['#8e44ad', '#f4efe4'],
  ['#d35400', '#f4efe4'],
];

const PEOPLE = ['#c0392b', '#2f6fb3', '#2e8b57', '#e0a526', '#6d4c8f', '#3a3a3a'];
const SKIN = ['#f1c9a5', '#d9a77f', '#a8714d'];

/** Places around the fountain, facing it: [x, z, turn]. */
const STALL_SPOTS: [number, number, number][] = [
  [-0.48, -0.3, Math.PI * 0.25],
  [0.48, -0.3, -Math.PI * 0.25],
  [0, -0.45, 0],
  [-0.55, 0.2, Math.PI * 0.5],
  [0.55, 0.2, -Math.PI * 0.5],
  [-0.22, -0.48, Math.PI * 0.1],
];

class Market extends Builder {
  /** Turns a local stall offset around the stall's centre. */
  private at(cx: number, cz: number, turn: number, lx: number, lz: number): [number, number] {
    return [
      cx + Math.cos(turn) * lx + Math.sin(turn) * lz,
      cz - Math.sin(turn) * lx + Math.cos(turn) * lz,
    ];
  }

  square(): this {
    this.add('box', STONE_DARK, [0, 0.012, 0], [1.42, 0.024, 1.22]);
    this.add('box', STONE, [0, 0.026, 0], [1.34, 0.01, 1.14]);
    // Cobble rows.
    for (let z = -0.5; z <= 0.5; z += 0.1)
      this.add('box', STONE_DARK, [0, 0.032, z], [1.3, 0.003, 0.008]);
    return this;
  }

  fountain(): this {
    this.add('cylinder', STONE_DARK, [0, 0.05, 0], [0.38, 0.06, 0.38]);
    this.add('cylinder', WATER, [0, 0.081, 0], [0.33, 0.006, 0.33]);
    this.add('cylinder', STONE, [0, 0.19, 0], [0.06, 0.2, 0.06]);
    this.add('cylinder', STONE_DARK, [0, 0.29, 0], [0.18, 0.03, 0.18]);
    this.add('cylinder', WATER, [0, 0.302, 0], [0.15, 0.008, 0.15]);
    this.add('cone', STONE, [0, 0.34, 0], [0.05, 0.08, 0.05]);
    // A jet of water above the top bowl.
    this.add('cylinder', '#a9d8ea', [0, 0.4, 0], [0.018, 0.1, 0.018]);
    return this;
  }

  stall(spot: [number, number, number], good: string, awning: [string, string]): this {
    const [cx, cz, turn] = spot;
    const p = (lx: number, lz: number) => this.at(cx, cz, turn, lx, lz);
    const w = 0.3;
    const d = 0.18;
    // Posts and table with a cloth.
    for (const [lx, lz, h] of [
      [-w / 2, -d / 2, 0.3],
      [w / 2, -d / 2, 0.3],
      [-w / 2, d / 2, 0.22],
      [w / 2, d / 2, 0.22],
    ] as const) {
      const [x, z] = p(lx, lz);
      this.add('box', WOOD_DARK, [x, h / 2 + 0.03, z], [0.016, h, 0.016]);
    }
    const [tx, tz] = p(0, 0.02);
    this.add('box', WOOD, [tx, 0.13, tz], [w, 0.02, d * 0.8], [0, turn, 0]);
    const [fx, fz] = p(0, d * 0.42);
    this.add('box', awning[1], [fx, 0.1, fz], [w, 0.06, 0.006], [0, turn, 0]);
    // Striped awning sloping towards the customers.
    const stripes = 5;
    for (let i = 0; i < stripes; i++) {
      const lx = -w / 2 + (w / stripes) * (i + 0.5);
      const [ax, az] = p(lx, 0.01);
      this.add(
        'box',
        i % 2 ? awning[1] : awning[0],
        [ax, 0.3, az],
        [w / stripes + 0.002, 0.01, d + 0.08],
        [-0.35, turn, 0],
        'YXZ',
      );
    }
    // Goods: crates and heaps in the good's colours.
    const colors = GOOD_COLORS[good] ?? ['#b0a080', '#8f8060'];
    for (let i = 0; i < 3; i++) {
      const [gx, gz] = p(-0.09 + i * 0.09, 0.02);
      const color = colors[i % colors.length] ?? '#b0a080';
      if (i === 1) this.add('ball', color, [gx, 0.165, gz], [0.07, 0.05, 0.07]);
      else this.add('box', color, [gx, 0.165, gz], [0.06, 0.05, 0.06], [0, turn + i, 0]);
    }
    // A crate behind the stall.
    const [bx, bz] = p(0.1, -d / 2 - 0.06);
    this.add('box', WOOD, [bx, 0.06, bz], [0.08, 0.07, 0.08], [0, turn + 0.4, 0]);
    return this;
  }

  person(at: V3, color: string, skin: string): this {
    const [x, y, z] = at;
    this.add('cylinder', '#3b3b46', [x, y + 0.04, z], [0.035, 0.08, 0.035]);
    this.add('taper', color, [x, y + 0.11, z], [0.055, 0.08, 0.055]);
    this.add('ball', skin, [x, y + 0.175, z], [0.042, 0.042, 0.042]);
    return this;
  }

  lamp(x: number, z: number): this {
    this.add('cylinder', '#2f3338', [x, 0.2, z], [0.02, 0.4, 0.02]);
    this.add('box', '#2f3338', [x, 0.41, z], [0.05, 0.015, 0.05]);
    this.add('box', '#fff3c4', [x, 0.385, z], [0.035, 0.04, 0.035]);
    return this;
  }

  bench(x: number, z: number, turn: number): this {
    this.add('box', WOOD, [x, 0.06, z], [0.18, 0.015, 0.05], [0, turn, 0]);
    const back: V3 = [x - Math.sin(turn) * 0.025, 0.09, z - Math.cos(turn) * 0.025];
    this.add('box', WOOD, back, [0.18, 0.05, 0.01], [0, turn, 0]);
    for (const s of [-1, 1])
      this.add(
        'box',
        WOOD_DARK,
        [x + Math.cos(turn) * s * 0.07, 0.03, z - Math.sin(turn) * s * 0.07],
        [0.015, 0.06, 0.045],
        [0, turn, 0],
      );
    return this;
  }
}

function marketGeometry(goods: readonly string[]): BufferGeometry {
  const b = new Market();
  b.square();
  b.fountain();
  const shown = goods.slice(0, STALL_SPOTS.length);
  // At least two stalls, so a market always looks like one.
  while (shown.length < 2) shown.push(shown.length === 0 ? 'grain' : 'fish');
  shown.forEach((good, i) => {
    const spot = STALL_SPOTS[i];
    if (spot) b.stall(spot, good, AWNINGS[i % AWNINGS.length] ?? ['#c0392b', '#f4efe4']);
  });
  b.lamp(-0.6, 0.5);
  b.lamp(0.6, 0.5);
  b.bench(-0.3, 0.42, Math.PI);
  b.bench(0.3, 0.42, Math.PI);
  for (const [x, z] of [
    [0.62, -0.5],
    [0.55, -0.55],
  ] as const) {
    b.add('cylinder', '#7a5232', [x, 0.045, z], [0.07, 0.09, 0.07]);
    b.add('cylinder', '#333333', [x, 0.07, z], [0.073, 0.008, 0.073]);
  }
  // Townsfolk at the stalls and by the fountain.
  const folk: V3[] = [
    [-0.3, 0.03, -0.12],
    [0.32, 0.03, -0.1],
    [0.06, 0.03, -0.26],
    [-0.22, 0.03, 0.22],
    [0.24, 0.03, 0.18],
  ];
  folk
    .slice(0, 2 + Math.min(3, shown.length))
    .forEach((at, i) =>
      b.person(at, PEOPLE[i % PEOPLE.length] ?? '#c0392b', SKIN[i % SKIN.length] ?? '#f1c9a5'),
    );
  return b.build();
}

export function MarketModel({ goods }: { goods: readonly string[] }) {
  const key = goods.join(',');
  const geometry = cachedGeometry(`market-${key}`, () => marketGeometry(key ? key.split(',') : []));
  return (
    <mesh geometry={geometry} castShadow receiveShadow>
      <meshStandardMaterial vertexColors flatShading roughness={0.85} />
    </mesh>
  );
}
