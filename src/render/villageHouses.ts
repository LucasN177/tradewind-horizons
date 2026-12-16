import type { BufferGeometry } from 'three';
import { Builder, cachedGeometry, type V3 } from './builder.ts';

/*
 * Village houses as small merged, vertex-coloured models. Local frame: the front with the door
 * faces +z, the ridge runs along x, the ground is y = 0. Footprint about 0.6 × 0.5.
 */

const WINDOW = '#2b3a46';
const FRAME = '#f4f1ea';
const DOOR = '#5a3a22';
const STONE = '#9d978c';
const TIMBER = '#4a3324';
const PLANK = '#8a6a45';
const FENCE = '#e9e2d2';

export const HOUSE_VARIANTS = ['cottage', 'timbered', 'fisher', 'townhouse', 'barn'] as const;
export type HouseVariant = (typeof HOUSE_VARIANTS)[number];

class House extends Builder {
  window(x: number, y: number, z: number, shutters?: string, size = 0.07): this {
    this.add('box', FRAME, [x, y, z], [size + 0.018, size + 0.018, 0.01]);
    this.add('box', WINDOW, [x, y, z + 0.002], [size, size, 0.01]);
    this.add('box', FRAME, [x, y, z + 0.004], [size, 0.008, 0.006]);
    if (shutters)
      for (const s of [-1, 1])
        this.add('box', shutters, [x + s * (size * 0.5 + 0.028), y, z], [0.03, size + 0.01, 0.008]);
    return this;
  }

  door(x: number, z: number, width = 0.09, height = 0.17, color = DOOR): this {
    this.add('box', FRAME, [x, height / 2, z], [width + 0.02, height + 0.015, 0.008]);
    this.add('box', color, [x, height / 2, z + 0.003], [width, height, 0.01]);
    this.add('box', '#d9b44a', [x + width * 0.3, height * 0.5, z + 0.01], [0.012, 0.012, 0.008]);
    this.add('box', STONE, [x, 0.008, z + 0.04], [width + 0.05, 0.016, 0.06]);
    return this;
  }

  gableRoof(y: number, w: number, d: number, height: number, color: string): this {
    this.add('roof', color, [0, y, 0], [w + 0.08, height, d + 0.1]);
    // Ridge cap and a darker eaves board.
    this.add('box', shade(color, 0.7), [0, y + height - 0.01, 0], [w + 0.1, 0.025, 0.035]);
    return this;
  }

  chimney(x: number, z: number, top: number): this {
    this.add('box', '#8e4b3a', [x, top - 0.12, z], [0.07, 0.24, 0.07]);
    this.add('box', '#5c3a30', [x, top, z], [0.085, 0.02, 0.085]);
    return this;
  }

  flowerBox(x: number, y: number, z: number, width: number, flower: string): this {
    this.add('box', PLANK, [x, y, z + 0.02], [width, 0.025, 0.03]);
    for (let i = 0; i < 3; i++)
      this.add(
        'ball',
        i % 2 ? flower : '#5f8f3a',
        [x + (i - 1) * width * 0.32, y + 0.022, z + 0.02],
        [0.03, 0.03, 0.03],
      );
    return this;
  }

  fence(from: V3, to: V3): this {
    this.beam(FENCE, [from[0], 0.06, from[2]], [to[0], 0.06, to[2]], 0.012);
    this.beam(FENCE, [from[0], 0.03, from[2]], [to[0], 0.03, to[2]], 0.012);
    const steps = Math.max(1, Math.round(Math.hypot(to[0] - from[0], to[2] - from[2]) / 0.08));
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      this.add(
        'box',
        FENCE,
        [from[0] + (to[0] - from[0]) * t, 0.04, from[2] + (to[2] - from[2]) * t],
        [0.014, 0.08, 0.014],
      );
    }
    return this;
  }
}

function shade(hex: string, factor: number): string {
  const n = parseInt(hex.slice(1), 16);
  const c = (shift: number) => Math.round(((n >> shift) & 255) * factor);
  return `#${((c(16) << 16) | (c(8) << 8) | c(0)).toString(16).padStart(6, '0')}`;
}

/** Whitewashed cottage: stone plinth, shutters, flower boxes, chimney and a fenced garden. */
function cottage(b: House, wall: string, roof: string): void {
  const w = 0.5;
  const d = 0.36;
  const h = 0.28;
  b.add('box', STONE, [0, 0.03, 0], [w + 0.02, 0.06, d + 0.02]);
  b.add('box', wall, [0, h / 2 + 0.02, 0], [w, h - 0.04, d]);
  b.gableRoof(h, w, d, 0.24, roof);
  b.door(-0.06, d / 2 + 0.002);
  b.window(0.13, 0.17, d / 2 + 0.004, '#3f6a4a');
  b.flowerBox(0.13, 0.12, d / 2, 0.1, '#e0574a');
  b.window(-w / 2 - 0.004, 0.17, 0, undefined);
  b.chimney(0.15, -0.06, h + 0.3);
  // Garden at the back with a fence and a few vegetable rows.
  b.add('box', '#6b8f3e', [0, 0.01, -d / 2 - 0.16], [w * 0.9, 0.02, 0.26]);
  for (let i = 0; i < 3; i++)
    b.add('box', '#4f7a2e', [-0.12 + i * 0.12, 0.03, -d / 2 - 0.16], [0.05, 0.03, 0.2]);
  b.fence([-w * 0.45, 0, -d / 2 - 0.29], [w * 0.45, 0, -d / 2 - 0.29]);
  b.fence([-w * 0.45, 0, -d / 2 - 0.03], [-w * 0.45, 0, -d / 2 - 0.29]);
  b.fence([w * 0.45, 0, -d / 2 - 0.03], [w * 0.45, 0, -d / 2 - 0.29]);
}

/** Two-storey half-timbered house with dark beams and a steep roof. */
function timbered(b: House, wall: string, roof: string): void {
  const w = 0.46;
  const d = 0.36;
  const h = 0.42;
  b.add('box', STONE, [0, 0.09, 0], [w + 0.01, 0.18, d + 0.01]);
  b.add('box', wall, [0, 0.3, 0], [w, 0.24, d]);
  // Timber frame on the front and sides: posts, sill, rails and braces.
  const zf = d / 2 + 0.004;
  b.add('box', TIMBER, [0, 0.185, zf], [w + 0.01, 0.025, 0.01]);
  b.add('box', TIMBER, [0, h, zf], [w + 0.01, 0.025, 0.01]);
  for (const x of [-w / 2, -w / 6, w / 6, w / 2])
    b.add('box', TIMBER, [x, 0.3, zf], [0.022, 0.24, 0.01]);
  b.beam(TIMBER, [-w / 2, 0.2, zf], [-w / 6, h - 0.01, zf], 0.016);
  b.beam(TIMBER, [w / 2, 0.2, zf], [w / 6, h - 0.01, zf], 0.016);
  for (const x of [-w / 2 - 0.004, w / 2 + 0.004]) {
    b.add('box', TIMBER, [x, 0.3, 0], [0.01, 0.24, 0.022]);
    b.add('box', TIMBER, [x, 0.3, d / 2], [0.01, 0.24, 0.022]);
    b.add('box', TIMBER, [x, 0.3, -d / 2], [0.01, 0.24, 0.022]);
  }
  b.gableRoof(h, w, d, 0.3, roof);
  b.door(0, zf, 0.09, 0.16);
  for (const x of [-0.15, 0.15]) b.window(x, 0.1, zf, undefined, 0.06);
  for (const x of [-0.08, 0.08]) b.window(x, 0.31, zf + 0.003, undefined, 0.065);
  // Dormer.
  b.add('box', wall, [0, h + 0.1, d / 2 - 0.08], [0.12, 0.1, 0.1]);
  b.add('roof', roof, [0, h + 0.15, d / 2 - 0.08], [0.15, 0.07, 0.13]);
  b.window(0, h + 0.1, d / 2 - 0.028, undefined, 0.05);
  b.chimney(-0.14, -0.05, h + 0.36);
  b.flowerBox(-0.08, 0.27, zf, 0.08, '#f0c23a');
}

/** Fisher's hut of tarred planks with a porch, nets, barrels and a rowing boat. */
function fisher(b: House, _wall: string, roof: string): void {
  const w = 0.44;
  const d = 0.32;
  const h = 0.26;
  const tar = '#5b4a3a';
  b.add('box', tar, [0, h / 2, 0], [w, h, d]);
  for (let y = 0.04; y < h; y += 0.045)
    b.add('box', shade(tar, 0.8), [0, y, d / 2 + 0.002], [w, 0.006, 0.006]);
  b.gableRoof(h, w, d, 0.2, roof);
  b.door(-0.1, d / 2 + 0.003, 0.08, 0.16, '#3d6f8f');
  b.window(0.1, 0.16, d / 2 + 0.004, '#c9ddea', 0.06);
  // Porch with posts and a little lean-to.
  b.add('box', PLANK, [0, 0.015, d / 2 + 0.09], [w, 0.03, 0.18]);
  for (const x of [-w / 2 + 0.02, w / 2 - 0.02])
    b.add('box', PLANK, [x, 0.12, d / 2 + 0.17], [0.022, 0.22, 0.022]);
  b.add('box', roof, [0, 0.24, d / 2 + 0.1], [w + 0.04, 0.018, 0.2], [0.25, 0, 0]);
  // Net drying on a frame at the side, barrels and an upturned boat.
  b.add('box', PLANK, [w / 2 + 0.12, 0.09, -0.08], [0.016, 0.18, 0.016]);
  b.add('box', PLANK, [w / 2 + 0.12, 0.09, 0.1], [0.016, 0.18, 0.016]);
  b.add('box', PLANK, [w / 2 + 0.12, 0.18, 0.01], [0.016, 0.016, 0.2]);
  b.add('box', '#7d8a6a', [w / 2 + 0.12, 0.12, 0.01], [0.006, 0.11, 0.18]);
  for (const [x, z] of [
    [-w / 2 - 0.06, 0.08],
    [-w / 2 - 0.06, -0.02],
  ] as const) {
    b.add('cylinder', '#7a5232', [x, 0.045, z], [0.07, 0.09, 0.07]);
    b.add('cylinder', '#333333', [x, 0.07, z], [0.073, 0.008, 0.073]);
  }
  b.add('ball', '#b5523a', [0.02, 0.02, -d / 2 - 0.12], [0.34, 0.07, 0.12]);
}

/** Narrow two-storey town house with a coloured front, cornice and balcony. */
function townhouse(b: House, wall: string, roof: string): void {
  const w = 0.36;
  const d = 0.34;
  const h = 0.48;
  b.add('box', wall, [0, h / 2, 0], [w, h, d]);
  b.add('box', shade(wall, 0.82), [0, 0.03, 0], [w + 0.01, 0.06, d + 0.01]);
  b.add('box', FRAME, [0, 0.25, 0], [w + 0.012, 0.018, d + 0.012]);
  b.add('box', FRAME, [0, h - 0.01, 0], [w + 0.02, 0.025, d + 0.02]);
  b.gableRoof(h, w, d, 0.22, roof);
  const zf = d / 2 + 0.004;
  b.door(-0.08, zf, 0.08, 0.17, '#2f4f6f');
  b.window(0.09, 0.13, zf, undefined, 0.065);
  for (const x of [-0.09, 0.09]) b.window(x, 0.36, zf, '#2f4f6f', 0.065);
  // Balcony under the upper windows.
  b.add('box', '#3a3a3a', [0, 0.29, zf + 0.04], [w * 0.8, 0.012, 0.08]);
  b.add('box', '#3a3a3a', [0, 0.32, zf + 0.08], [w * 0.8, 0.006, 0.006]);
  for (let x = -w * 0.38; x <= w * 0.38 + 1e-6; x += w * 0.095)
    b.add('box', '#3a3a3a', [x, 0.305, zf + 0.08], [0.006, 0.03, 0.006]);
  b.flowerBox(0, 0.3, zf + 0.06, 0.18, '#e86fa0');
  b.chimney(0.1, -0.06, h + 0.3);
}

/** Red barn with white trim, a big door, hay bales and a cart. */
function barn(b: House, _wall: string, _roof: string): void {
  const w = 0.5;
  const d = 0.38;
  const h = 0.3;
  const red = '#9c3b2e';
  b.add('box', red, [0, h / 2, 0], [w, h, d]);
  b.add('roof', '#4f4a45', [0, h, 0], [w + 0.08, 0.26, d + 0.1]);
  const zf = d / 2 + 0.004;
  b.add('box', '#7a2c22', [0, 0.12, zf], [0.2, 0.24, 0.01]);
  b.beam(FRAME, [-0.1, 0.005, zf + 0.004], [0.1, 0.235, zf + 0.004], 0.014);
  b.beam(FRAME, [0.1, 0.005, zf + 0.004], [-0.1, 0.235, zf + 0.004], 0.014);
  b.add('box', FRAME, [0, 0.24, zf + 0.002], [0.22, 0.016, 0.012]);
  for (const x of [-0.1, 0.1]) b.add('box', FRAME, [x, 0.12, zf + 0.002], [0.016, 0.24, 0.012]);
  b.add('box', FRAME, [0, h + 0.1, zf - 0.04], [0.08, 0.08, 0.01]);
  b.add('box', WINDOW, [0, h + 0.1, zf - 0.034], [0.06, 0.06, 0.01]);
  for (const [x, z] of [
    [w / 2 + 0.08, 0.1],
    [w / 2 + 0.08, -0.04],
    [w / 2 + 0.08, 0.03],
  ] as const)
    b.add('cylinder', '#d9b85a', [x, 0.045, z], [0.09, 0.08, 0.09], [Math.PI / 2, 0, 0]);
  b.add('cylinder', '#d9b85a', [w / 2 + 0.08, 0.12, 0.03], [0.09, 0.08, 0.09], [Math.PI / 2, 0, 0]);
  // Hand cart.
  b.add('box', PLANK, [-w / 2 - 0.1, 0.07, 0.06], [0.1, 0.04, 0.16]);
  b.add(
    'cylinder',
    '#3a3a3a',
    [-w / 2 - 0.1, 0.045, 0.0],
    [0.09, 0.012, 0.09],
    [0, 0, Math.PI / 2],
  );
  b.beam(PLANK, [-w / 2 - 0.1, 0.07, 0.14], [-w / 2 - 0.1, 0.02, 0.26], 0.012);
}

const MAKERS: Record<HouseVariant, (b: House, wall: string, roof: string) => void> = {
  cottage,
  timbered,
  fisher,
  townhouse,
  barn,
};

/** Cached merged geometry of one house look. */
export function villageHouse(variant: HouseVariant, wall: string, roof: string): BufferGeometry {
  return cachedGeometry(`house-${variant}-${wall}-${roof}`, () => {
    const b = new House();
    MAKERS[variant](b, wall, roof);
    return b.build();
  });
}
