import type { BufferGeometry } from 'three';
import { Builder, cachedGeometry } from './builder.ts';

/*
 * The island's storage, growing with its capacity: one warehouse bay per 100 units, a second,
 * taller hall from 600 on, then a pair of silos. Local frame: the doors face +z (the harbour
 * path), the ground is y = 0, footprint at most about 1.6 × 1.2.
 */

const WALL = '#d8cfbd';
const WALL_DARK = '#b9ae98';
const ROOF = '#7d5a46';
const ROOF_TALL = '#5f6c74';
const DOOR = '#8a6a45';
const DOOR_DARK = '#6e5235';
const PLINTH = '#9d978c';
const STEEL = '#c9cdd0';

const BAY = 0.26;
const STORAGE_UNIT = 100;
const MAX_STORAGE_UNITS = 10;

class Store extends Builder {
  /** Hall of `bays` bays with a gable roof (ridge along x) and a door per bay. */
  hall(bays: number, z: number, depth: number, height: number, roof: string): this {
    const width = bays * BAY + 0.1;
    this.add('box', PLINTH, [0, 0.025, z], [width + 0.03, 0.05, depth + 0.03]);
    this.add('box', WALL, [0, height / 2 + 0.03, z], [width, height - 0.06, depth]);
    this.add('roof', roof, [0, height, z], [width + 0.08, depth * 0.42, depth + 0.1]);
    // Pilasters between the bays and a door in each.
    const front = z + depth / 2 + 0.004;
    for (let i = 0; i <= bays; i++) {
      const x = -width / 2 + 0.05 + i * BAY;
      this.add('box', WALL_DARK, [x, height / 2, front], [0.03, height, 0.012]);
    }
    for (let i = 0; i < bays; i++) {
      const x = -width / 2 + 0.05 + (i + 0.5) * BAY;
      const h = Math.min(0.2, height * 0.62);
      this.add('box', DOOR, [x, h / 2 + 0.03, front], [BAY * 0.62, h, 0.01]);
      // Planked door: a few vertical lines and a diagonal brace.
      for (const dx of [-0.05, 0, 0.05])
        this.add('box', DOOR_DARK, [x + dx, h / 2 + 0.03, front + 0.004], [0.006, h, 0.006]);
      this.beam(
        DOOR_DARK,
        [x - BAY * 0.28, 0.04, front + 0.006],
        [x + BAY * 0.28, h + 0.02, front + 0.006],
        0.012,
      );
      // A small window above every door.
      this.add('box', '#f4f1ea', [x, height - 0.06, front], [0.07, 0.045, 0.008]);
      this.add('box', '#2b3a46', [x, height - 0.06, front + 0.003], [0.055, 0.032, 0.008]);
    }
    // Loading ramp along the front.
    this.add('box', PLINTH, [0, 0.03, front + 0.07], [width - 0.04, 0.06, 0.12]);
    return this;
  }

  crateStack(x: number, z: number, levels: number): this {
    const colors = ['#9b7445', '#86633a', '#a7834f'];
    for (let l = 0; l < levels; l++)
      for (let i = 0; i < (l === 0 ? 2 : 1); i++)
        this.add(
          'box',
          colors[(l + i) % 3] ?? '#9b7445',
          [x + (l === 0 ? (i - 0.5) * 0.1 : 0), 0.045 + l * 0.09, z],
          [0.09, 0.085, 0.09],
          [0, (l + i) * 0.35, 0],
        );
    return this;
  }

  barrels(x: number, z: number): this {
    for (const [dx, dz] of [
      [0, 0],
      [0.08, 0.02],
      [0.04, -0.07],
    ] as const) {
      this.add('cylinder', '#7a5232', [x + dx, 0.045, z + dz], [0.07, 0.09, 0.07]);
      this.add('cylinder', '#333333', [x + dx, 0.07, z + dz], [0.073, 0.008, 0.073]);
    }
    return this;
  }

  silo(x: number, z: number): this {
    this.add('cylinder16', STEEL, [x, 0.3, z], [0.24, 0.6, 0.24]);
    this.add('cone', '#a9aeb2', [x, 0.66, z], [0.25, 0.12, 0.25]);
    for (const y of [0.15, 0.3, 0.45])
      this.add('cylinder16', '#aeb3b7', [x, y, z], [0.245, 0.012, 0.245]);
    this.add('box', '#555555', [x + 0.125, 0.33, z], [0.01, 0.62, 0.03]);
    return this;
  }
}

/** Storage units (1–10) shown for a capacity. */
function storageUnits(capacity: number): number {
  return Math.max(1, Math.min(MAX_STORAGE_UNITS, Math.ceil(capacity / STORAGE_UNIT)));
}

function storeGeometry(units: number): BufferGeometry {
  const b = new Store();
  const front = Math.min(units, 5);
  b.hall(front, 0.15, 0.42, 0.3, ROOF);
  if (units > 5) b.hall(units - 5, -0.38, 0.42, 0.42, ROOF_TALL);
  const width = front * BAY + 0.1;
  // Goods in the yard: more of them the bigger the store.
  b.crateStack(-width / 2 + 0.08, 0.55, 1 + Math.min(2, Math.floor(units / 3)));
  if (units >= 2) b.barrels(width / 2 - 0.12, 0.55);
  if (units >= 4) b.crateStack(0, 0.6, 2);
  // A hand cart at the end of the ramp.
  b.add('box', '#8a6a45', [width / 2 + 0.12, 0.07, 0.3], [0.1, 0.03, 0.16]);
  b.add(
    'cylinder',
    '#3a3a3a',
    [width / 2 + 0.12, 0.045, 0.24],
    [0.08, 0.012, 0.08],
    [0, 0, Math.PI / 2],
  );
  if (units >= 8) {
    b.silo(width / 2 + 0.2, -0.3);
    if (units >= 10) b.silo(width / 2 + 0.2, 0.02);
  }
  return b.build();
}

export function StorageModel({ capacity }: { capacity: number }) {
  const units = storageUnits(capacity);
  const geometry = cachedGeometry(`storage-${units}`, () => storeGeometry(units));
  return (
    <mesh geometry={geometry} castShadow receiveShadow>
      <meshStandardMaterial vertexColors flatShading roughness={0.85} />
    </mesh>
  );
}
