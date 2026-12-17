import { useMemo, type ReactNode } from 'react';
import { BufferAttribute, BufferGeometry, Color, DoubleSide } from 'three';
import { Builder, cachedGeometry, type V3 } from './builder.ts';
import { palette } from './palette.ts';

/*
 * Ship models, bow towards +z (heading 0), waterline at y = 0. Every ship is one merged,
 * vertex-coloured mesh plus its sails, so a fleet stays cheap to draw.
 */

interface HullSpec {
  length: number;
  beam: number;
  /** Deck height amidships above the waterline. */
  freeboard: number;
  draft: number;
  /** Extra deck height at the bow. */
  sheer: number;
  /** 0 = round, full bow (cutter); higher = sharper. */
  fineness: number;
  bottom: string;
  boot: string;
  side: string;
  /** Band along the deck edge. */
  rail: string;
  deck: string;
}

const smooth = (a: number, b: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Half beam at `t` (0 = stern, 1 = bow). */
function halfBeam(spec: HullSpec, t: number): number {
  const stern = 0.78 + 0.22 * smooth(0, 0.22, t);
  const bow = t <= 0.55 ? 1 : 1 - Math.pow((t - 0.55) / 0.45, 1.4 + spec.fineness);
  return (spec.beam / 2) * stern * Math.max(0, bow);
}

/**
 * Hull from cross sections: stern transom, flat sides, a raked, rising bow; coloured in bands
 * (antifouling below the water, a boot stripe at the waterline, the hull colour, a rail band).
 */
function hullGeometry(spec: HullSpec): BufferGeometry {
  const stations = 16;
  const colors = {
    bottom: new Color(spec.bottom),
    boot: new Color(spec.boot),
    side: new Color(spec.side),
    rail: new Color(spec.rail),
    deck: new Color(spec.deck),
  };
  // Section points from the deck edge down to the keel, with their colours.
  const section = (t: number) => {
    const w = halfBeam(spec, t);
    const top = spec.freeboard + spec.sheer * smooth(0.55, 1, t) ** 2 + 0.02 * smooth(0.15, 0, t);
    const keel = -spec.draft * (1 - 0.75 * smooth(0.7, 1, t)) * (1 - 0.25 * smooth(0.15, 0, t));
    const z = (t - 0.5) * spec.length + 0.06 * spec.length * smooth(0.8, 1, t) ** 2;
    return {
      z,
      top,
      points: [
        { x: w, y: top, c: colors.rail },
        { x: w, y: top - 0.045, c: colors.rail },
        { x: w, y: top - 0.045, c: colors.side },
        { x: w * 0.995, y: 0.035, c: colors.side },
        { x: w * 0.995, y: 0.035, c: colors.boot },
        { x: w * 0.985, y: -0.01, c: colors.boot },
        { x: w * 0.985, y: -0.01, c: colors.bottom },
        { x: w * 0.88, y: keel * 0.6, c: colors.bottom },
        { x: w * 0.45, y: keel * 0.95, c: colors.bottom },
        { x: 0, y: keel, c: colors.bottom },
      ],
    };
  };
  const sections = Array.from({ length: stations + 1 }, (_, i) => section(i / stations));
  const positions: number[] = [];
  const vertexColors: number[] = [];
  const tri = (a: number[], b: number[], c: number[], color: Color[]) => {
    positions.push(...a, ...b, ...c);
    for (const col of color) vertexColors.push(col.r, col.g, col.b);
  };
  for (const sign of [1, -1]) {
    for (let i = 0; i < stations; i++) {
      const a = sections[i];
      const b = sections[i + 1];
      if (!a || !b) continue;
      for (let k = 0; k < a.points.length - 1; k++) {
        const p0 = a.points[k];
        const p1 = a.points[k + 1];
        const q0 = b.points[k];
        const q1 = b.points[k + 1];
        if (!p0 || !p1 || !q0 || !q1) continue;
        // Zero-height steps only switch colour.
        if (p0.y === p1.y && p0.x === p1.x) continue;
        const A = [sign * p0.x, p0.y, a.z];
        const B = [sign * p1.x, p1.y, a.z];
        const C = [sign * q1.x, q1.y, b.z];
        const D = [sign * q0.x, q0.y, b.z];
        const col = [p0.c, p1.c, q1.c];
        // Outward-facing triangles on both sides.
        if (sign < 0) {
          tri(A, B, C, col);
          tri(A, C, D, [p0.c, q1.c, q0.c]);
        } else {
          tri(A, C, B, [p0.c, q1.c, p1.c]);
          tri(A, D, C, [p0.c, q0.c, q1.c]);
        }
      }
    }
  }
  // Transom at the stern.
  const stern = sections[0];
  if (stern) {
    const pts = stern.points.filter((p, k, all) => k === 0 || p.y !== all[k - 1]?.y);
    for (let k = 0; k < pts.length - 1; k++) {
      const p0 = pts[k];
      const p1 = pts[k + 1];
      if (!p0 || !p1) continue;
      const c = p0.y > 0.03 ? colors.side : colors.bottom;
      tri([-p0.x, p0.y, stern.z], [p0.x, p0.y, stern.z], [p1.x, p1.y, stern.z], [c, c, c]);
      tri([-p0.x, p0.y, stern.z], [p1.x, p1.y, stern.z], [-p1.x, p1.y, stern.z], [c, c, c]);
    }
  }
  // Deck, a little below the rail so the bulwark shows.
  for (let i = 0; i < stations; i++) {
    const a = sections[i];
    const b = sections[i + 1];
    if (!a || !b) continue;
    const wa = (a.points[0]?.x ?? 0) * 0.97;
    const wb = (b.points[0]?.x ?? 0) * 0.97;
    const ya = a.top - 0.035;
    const yb = b.top - 0.035;
    const d = colors.deck;
    tri([-wa, ya, a.z], [wb, yb, b.z], [wa, ya, a.z], [d, d, d]);
    tri([-wa, ya, a.z], [-wb, yb, b.z], [wb, yb, b.z], [d, d, d]);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute('color', new BufferAttribute(new Float32Array(vertexColors), 3));
  geometry.computeVertexNormals();
  return geometry;
}

/** Ship parts on top of the shared builder. */
class ShipBuilder extends Builder {
  /** Bridge: deckhouse tiers, wings and a roof. */
  bridge(z: number, deck: number, width: number, tiers: number, color = palette.hullWhite): this {
    for (let i = 0; i < tiers; i++) {
      const w = width * (1 - i * 0.08);
      this.house(color, [0, deck + 0.075 + i * 0.13, z - i * 0.02], [w, 0.13, 0.26 - i * 0.02]);
    }
    const top = deck + tiers * 0.13;
    this.add('box', color, [0, top - 0.02, z + 0.06], [width * 1.25, 0.025, 0.09]); // wings
    this.add('box', '#d8dcde', [0, top + 0.012, z], [width * 0.9, 0.02, 0.24]); // roof
    this.add('cylinder', '#e6e6e6', [0, top + 0.12, z - 0.04], [0.012, 0.22, 0.012]); // mast
    this.add('box', '#e6e6e6', [0, top + 0.18, z - 0.04], [0.12, 0.01, 0.01]); // radar
    return this;
  }

  funnel(z: number, deck: number, band: string, height = 0.2, x = 0): this {
    this.add('cylinder', '#3a3f45', [x, deck + height / 2, z], [0.09, height, 0.12]);
    this.add('cylinder', band, [x, deck + height * 0.68, z], [0.095, height * 0.22, 0.125]);
    this.add('cylinder', '#1c1c1c', [x, deck + height + 0.01, z], [0.096, 0.03, 0.126]);
    return this;
  }

  /** Railing posts along both sides between z0 and z1. */
  railing(z0: number, z1: number, x: number, y: number): this {
    const n = Math.max(2, Math.round((z1 - z0) / 0.12));
    for (const side of [-1, 1]) {
      this.add('box', '#e6e6e6', [side * x, y + 0.05, (z0 + z1) / 2], [0.008, 0.008, z1 - z0]);
      for (let i = 0; i <= n; i++)
        this.add(
          'box',
          '#e6e6e6',
          [side * x, y + 0.025, z0 + ((z1 - z0) * i) / n],
          [0.006, 0.05, 0.006],
        );
    }
    return this;
  }
}

function useGeometry(make: () => BufferGeometry, key: string): BufferGeometry {
  return cachedGeometry(`ship-${key}`, make);
}

function ShipMesh({ geometry, children }: { geometry: BufferGeometry; children?: ReactNode }) {
  return (
    <group>
      <mesh geometry={geometry} castShadow receiveShadow>
        <meshStandardMaterial vertexColors flatShading roughness={0.75} metalness={0.05} />
      </mesh>
      {children}
    </group>
  );
}

/** Triangle sail between three points, both sides visible. */
function Sail({ points, color }: { points: [V3, V3, V3]; color: string }) {
  const key = points.flat().join(',');
  const geometry = useMemo(() => {
    const g = new BufferGeometry();
    g.setAttribute(
      'position',
      new BufferAttribute(new Float32Array(key.split(',').map(Number)), 3),
    );
    g.computeVertexNormals();
    return g;
  }, [key]);
  return (
    <mesh geometry={geometry} castShadow>
      <meshStandardMaterial color={color} side={DoubleSide} flatShading roughness={0.9} />
    </mesh>
  );
}

/** The old wooden cutter: planked hull, wheelhouse aft, gaff mainsail and jib, deck cargo. */
function Cutter({ worn }: { worn: boolean }) {
  const geometry = useGeometry(() => {
    const spec: HullSpec = {
      length: 1.5,
      beam: 0.5,
      freeboard: 0.17,
      draft: 0.12,
      sheer: 0.07,
      fineness: 0,
      bottom: worn ? '#3d2a1a' : '#5a3a1c',
      boot: worn ? '#6f6a60' : '#e8e2d0',
      side: worn ? '#5c4630' : '#8b5a2b',
      rail: worn ? '#4a3521' : '#2f5d7a',
      deck: worn ? '#8a7558' : '#c49a64',
    };
    const b = new ShipBuilder();
    const deck = 0.14;
    b.house(worn ? '#cfc4ad' : '#efe4cc', [0, deck + 0.11, -0.42], [0.26, 0.22, 0.24]);
    b.add('box', worn ? '#6b4a2b' : '#a6462f', [0, deck + 0.235, -0.42], [0.3, 0.03, 0.29]);
    b.add('cylinder', '#5a5650', [0.07, deck + 0.3, -0.48], [0.025, 0.1, 0.025]); // stove pipe
    // Crates, barrels and a coil of rope on the foredeck.
    b.add('box', '#9b7445', [0.08, deck + 0.05, 0.25], [0.12, 0.1, 0.12]);
    b.add('box', '#86633a', [-0.07, deck + 0.04, 0.32], [0.1, 0.08, 0.1], [0, 0.4, 0]);
    b.add('cylinder', '#6b4a2b', [-0.08, deck + 0.05, 0.13], [0.08, 0.1, 0.08]);
    b.add('cylinder', '#c9b98a', [0.08, deck + 0.015, 0.45], [0.08, 0.03, 0.08]);
    // Mast and boom.
    b.add('cylinder', '#4a3521', [0, deck + 0.6, 0.02], [0.03, 1.2, 0.03]);
    b.add('cylinder', '#4a3521', [0, deck + 0.18, -0.25], [0.02, 0.55, 0.02], [Math.PI / 2, 0, 0]);
    // Fender tyres along the side.
    for (const z of [-0.2, 0.15]) {
      for (const side of [-1, 1])
        b.add('ball', '#222222', [side * 0.25, 0.1, z], [0.05, 0.06, 0.05]);
    }
    return b.build(hullGeometry(spec));
  }, `cutter-${worn}`);
  const sail = worn ? '#d9cfb4' : palette.sail;
  const deck = 0.14;
  return (
    <ShipMesh geometry={geometry}>
      <Sail
        color={sail}
        points={[
          [0, deck + 0.22, -0.02],
          [0, deck + 1.12, -0.02],
          [0, deck + 0.2, -0.5],
        ]}
      />
      <Sail
        color={sail}
        points={[
          [0, deck + 0.95, 0.04],
          [0, deck + 0.12, 0.08],
          [0, deck + 0.15, 0.72],
        ]}
      />
    </ShipMesh>
  );
}

interface SteelLook {
  length: number;
  beam: number;
  hull: string;
  bottom?: string;
  boot?: string;
  rail?: string;
  deck?: string;
  band: string;
}

function steelSpec(look: SteelLook, worn: boolean): HullSpec {
  const rust = '#7a5a48';
  return {
    length: look.length,
    beam: look.beam,
    freeboard: 0.2,
    draft: 0.16,
    sheer: 0.06,
    fineness: 0.6,
    bottom: look.bottom ?? '#8e2c23',
    boot: look.boot ?? '#f0f0ec',
    side: worn ? new Color(look.hull).lerp(new Color(rust), 0.45).getStyle() : look.hull,
    rail: worn ? rust : (look.rail ?? look.hull),
    deck: look.deck ?? '#7d8a6a',
  };
}

/** Steel ships share the hull, an aft bridge with funnel and a foremast; cargo varies. */
function steelShip(look: SteelLook, worn: boolean, cargo: (b: ShipBuilder, deck: number) => void) {
  const b = new ShipBuilder();
  const deck = 0.18;
  const stern = -look.length / 2;
  const bridgeZ = stern + 0.24;
  b.bridge(bridgeZ, deck, look.beam * 0.72, look.length > 1.8 ? 3 : 2);
  b.funnel(bridgeZ - 0.13, deck + 0.05, look.band, look.length > 1.8 ? 0.42 : 0.34);
  b.railing(stern + 0.04, stern + 0.42, look.beam * 0.42, deck);
  // Forecastle and foremast.
  const bow = look.length / 2;
  b.add('box', look.deck ?? '#7d8a6a', [0, deck + 0.05, bow - 0.2], [look.beam * 0.5, 0.06, 0.2]);
  b.add('cylinder', '#e6e6e6', [0, deck + 0.22, bow - 0.24], [0.018, 0.36, 0.018]);
  b.add('box', look.band, [0, deck + 0.4, bow - 0.24], [0.04, 0.025, 0.04]);
  cargo(b, deck);
  return b.build(hullGeometry(steelSpec(look, worn)));
}

/** Hatch covers between `z0` and `z1`. */
function hatches(
  b: ShipBuilder,
  deck: number,
  z0: number,
  z1: number,
  count: number,
  width: number,
  color: string,
) {
  const step = (z1 - z0) / count;
  for (let i = 0; i < count; i++) {
    const z = z0 + step * (i + 0.5);
    b.add('box', color, [0, deck + 0.04, z], [width, 0.05, step * 0.86]);
    b.add('box', '#3a3f45', [0, deck + 0.067, z], [width * 0.04, 0.006, step * 0.86]);
  }
}

/** Deck crane: pedestal, cab and a raised jib. */
function crane(b: ShipBuilder, deck: number, x: number, z: number, turn: number, color: string) {
  b.add('cylinder', color, [x, deck + 0.13, z], [0.07, 0.26, 0.07]);
  b.add('box', color, [x, deck + 0.29, z], [0.1, 0.08, 0.1], [0, turn, 0]);
  const length = 0.5;
  const lift = 0.75;
  const dx = Math.sin(turn) * Math.cos(lift) * length * 0.5;
  const dz = Math.cos(turn) * Math.cos(lift) * length * 0.5;
  b.add(
    'box',
    color,
    [x + dx, deck + 0.3 + Math.sin(lift) * length * 0.5, z + dz],
    [0.03, 0.03, length],
    [-lift, turn, 0],
    'YXZ',
  );
}

/** Harbour tug: short, beamy, bridge well forward, tall funnel, fenders all round, towing hook aft. */
function tugGeometry(worn: boolean): BufferGeometry {
  const hull = worn ? '#8a4a3a' : '#c0392b';
  const spec: HullSpec = {
    length: 1.05,
    beam: 0.46,
    freeboard: 0.18,
    draft: 0.16,
    sheer: 0.08,
    fineness: 0.1,
    bottom: '#2b2f33',
    boot: '#f0f0ec',
    side: hull,
    rail: worn ? '#6b4436' : '#1d1d1d',
    deck: '#6c6f63',
  };
  const b = new ShipBuilder();
  const deck = 0.16;
  // Two-tier wheelhouse forward of midships with all-round windows.
  b.house(palette.hullWhite, [0, deck + 0.08, 0.08], [0.3, 0.16, 0.28]);
  b.house(palette.hullWhite, [0, deck + 0.22, 0.12], [0.26, 0.12, 0.18]);
  b.add('box', '#1d2b38', [0, deck + 0.24, 0.212], [0.22, 0.05, 0.006]);
  b.add('box', '#d8dcde', [0, deck + 0.29, 0.12], [0.3, 0.02, 0.22]);
  b.add('cylinder', '#e6e6e6', [0, deck + 0.4, 0.1], [0.012, 0.2, 0.012]);
  b.add('box', '#e6e6e6', [0, deck + 0.44, 0.1], [0.1, 0.01, 0.01]);
  b.add('ball', '#f2c94c', [0, deck + 0.51, 0.1], [0.025, 0.025, 0.025]);
  // Tall funnel behind the wheelhouse.
  b.funnel(-0.1, deck + 0.02, '#f2c94c', 0.34);
  // Towing hook, winch drum and a rope coil on the after deck.
  b.add('box', '#3a3f45', [0, deck + 0.06, -0.3], [0.2, 0.1, 0.08]);
  b.add('cylinder', '#c9b98a', [0, deck + 0.07, -0.3], [0.09, 0.22, 0.09], [0, 0, Math.PI / 2]);
  b.add('box', '#3a3f45', [0, deck + 0.14, -0.38], [0.24, 0.025, 0.025]);
  b.add('cylinder', '#c9b98a', [0.1, deck + 0.015, -0.44], [0.09, 0.03, 0.09]);
  // Heavy fenders: tyres along the sides and a big rubber bow fender.
  for (const z of [-0.36, -0.18, 0, 0.18])
    for (const side of [-1, 1])
      b.add('cylinder', '#1c1c1c', [side * 0.235, 0.1, z], [0.07, 0.04, 0.07], [0, 0, Math.PI / 2]);
  b.add('cylinder16', '#1c1c1c', [0, 0.16, 0.56], [0.1, 0.22, 0.1], [0, 0, Math.PI / 2]);
  b.add('box', '#1c1c1c', [0, 0.08, -0.53], [0.36, 0.08, 0.05]);
  return b.build(hullGeometry(spec));
}

/** Icebreaker: red, beamy hull with a raked ice bow, tall white superstructure, two funnels, helideck. */
function icebreakerGeometry(worn: boolean): BufferGeometry {
  const hull = worn ? '#8a3a32' : '#c8281e';
  const spec: HullSpec = {
    length: 1.45,
    beam: 0.58,
    freeboard: 0.22,
    draft: 0.2,
    sheer: 0.1,
    fineness: 0.22,
    bottom: '#2b2f33',
    boot: '#1d1d1d',
    side: hull,
    rail: worn ? '#6b4436' : '#f0f0ec',
    deck: '#5d6268',
  };
  const b = new ShipBuilder();
  const deck = 0.2;
  const white = worn ? '#d9d4c8' : palette.hullWhite;
  // Ice belt along the waterline and a reinforced bow plate.
  for (const side of [-1, 1])
    b.add('box', '#2b2f33', [side * 0.285, 0.13, 0.05], [0.02, 0.05, 1.15]);
  b.add('box', '#2b2f33', [0, 0.14, 0.66], [0.3, 0.07, 0.05], [0.5, 0, 0]);
  // Superstructure: three white decks stepped back, bridge with a wide window band.
  b.house(white, [0, deck + 0.09, 0.02], [0.44, 0.18, 0.42]);
  b.house(white, [0, deck + 0.25, 0.06], [0.4, 0.14, 0.3]);
  b.house(white, [0, deck + 0.38, 0.1], [0.46, 0.12, 0.18]);
  b.add('box', '#1d2b38', [0, deck + 0.39, 0.192], [0.42, 0.05, 0.006]);
  for (const side of [-1, 1])
    b.add('box', '#1d2b38', [side * 0.232, deck + 0.39, 0.1], [0.006, 0.05, 0.14]);
  b.add('box', '#d8dcde', [0, deck + 0.45, 0.1], [0.5, 0.02, 0.22]);
  // Mast with radar and a searchlight.
  b.add('cylinder', '#e6e6e6', [0, deck + 0.58, 0.08], [0.014, 0.26, 0.014]);
  b.add('box', '#e6e6e6', [0, deck + 0.62, 0.08], [0.16, 0.012, 0.012]);
  b.add('box', '#2f3338', [0, deck + 0.68, 0.08], [0.12, 0.02, 0.03]);
  b.add('ball', '#ffe3a0', [0, deck + 0.52, 0.2], [0.04, 0.04, 0.04]);
  // Twin funnels in yellow with black tops.
  for (const x of [-0.1, 0.1]) b.funnel(-0.2, deck + 0.02, '#f2c94c', 0.3, x);
  // Helideck aft with an H.
  b.add('box', '#4a5056', [0, deck + 0.05, -0.5], [0.46, 0.02, 0.34]);
  b.add('box', '#f2c94c', [0, deck + 0.062, -0.5], [0.02, 0.004, 0.14]);
  for (const x of [-0.04, 0.04])
    b.add('box', '#f2c94c', [x, deck + 0.062, -0.5], [0.014, 0.004, 0.14], [0, Math.PI / 2, 0]);
  // Ice crusted on the bow.
  for (const [x, z] of [
    [-0.12, 0.6],
    [0.1, 0.58],
    [0, 0.66],
  ] as const)
    b.add('box', '#eaf6fc', [x, deck + 0.02, z], [0.12, 0.03, 0.08], [0, x * 4, 0]);
  return b.build(hullGeometry(spec));
}

/** Research ship: slim white hull with a blue band, radar dome, survey mast and an A-frame aft. */
function researchGeometry(worn: boolean): BufferGeometry {
  const white = worn ? '#d9d4c8' : palette.hullWhite;
  const spec: HullSpec = {
    length: 1.3,
    beam: 0.42,
    freeboard: 0.2,
    draft: 0.14,
    sheer: 0.08,
    fineness: 0.3,
    bottom: '#8e2c23',
    boot: '#1f4e79',
    side: white,
    rail: '#e6e6e6',
    deck: '#7d858c',
  };
  const b = new ShipBuilder();
  const deck = 0.18;
  b.add('box', '#1f4e79', [0, 0.19, 0], [0.43, 0.03, 1.2]);
  b.house(white, [0, deck + 0.08, 0.18], [0.32, 0.16, 0.46]);
  b.house(white, [0, deck + 0.22, 0.24], [0.28, 0.12, 0.24]);
  b.add('box', '#1d2b38', [0, deck + 0.24, 0.362], [0.24, 0.045, 0.006]);
  // Radar dome and a survey mast with antennas.
  b.add('ball', '#f4f1ea', [0, deck + 0.4, 0.2], [0.14, 0.14, 0.14]);
  b.add('cylinder', '#e6e6e6', [0, deck + 0.5, 0.32], [0.012, 0.36, 0.012]);
  b.add('box', '#e6e6e6', [0, deck + 0.6, 0.32], [0.14, 0.01, 0.01]);
  b.funnel(-0.06, deck + 0.02, '#1f4e79', 0.24);
  // A-frame over the stern with a yellow survey buoy.
  for (const x of [-0.16, 0.16])
    b.add('box', '#f2c94c', [x, deck + 0.16, -0.5], [0.03, 0.32, 0.03]);
  b.add('box', '#f2c94c', [0, deck + 0.32, -0.5], [0.35, 0.03, 0.03]);
  b.add('ball', '#f2c94c', [0, deck + 0.08, -0.4], [0.1, 0.1, 0.1]);
  return b.build(hullGeometry(spec));
}

/** Salvage ship: sturdy dark-blue workboat with a big crane, a diving bell and a work deck aft. */
function salvageGeometry(worn: boolean): BufferGeometry {
  const spec: HullSpec = {
    length: 1.25,
    beam: 0.5,
    freeboard: 0.2,
    draft: 0.16,
    sheer: 0.06,
    fineness: 0.15,
    bottom: '#8e2c23',
    boot: '#1d1d1d',
    side: worn ? '#3b4a5c' : '#24405e',
    rail: '#f2c94c',
    deck: '#6c6f63',
  };
  const b = new ShipBuilder();
  const deck = 0.18;
  b.house(palette.hullWhite, [0, deck + 0.09, 0.32], [0.36, 0.18, 0.3]);
  b.add('box', '#1d2b38', [0, deck + 0.13, 0.472], [0.3, 0.05, 0.006]);
  b.add('box', '#d8dcde', [0, deck + 0.19, 0.32], [0.4, 0.02, 0.34]);
  b.funnel(0.14, deck + 0.02, '#e67e22', 0.28);
  // Crane: pedestal, slewing house and a long boom reaching over the side.
  b.add('cylinder16', '#e67e22', [0.1, deck + 0.08, -0.1], [0.12, 0.16, 0.12]);
  b.add('box', '#e67e22', [0.1, deck + 0.2, -0.1], [0.14, 0.1, 0.14]);
  b.add('box', '#f2c94c', [0.2, deck + 0.38, -0.18], [0.05, 0.05, 0.7], [0.55, 0.5, 0]);
  b.add('cylinder', '#2f3338', [0.36, deck + 0.3, -0.44], [0.008, 0.36, 0.008]);
  // Diving bell, air tanks and a work boat on the after deck.
  b.add('ball', '#f2c94c', [-0.12, deck + 0.08, -0.36], [0.16, 0.16, 0.16]);
  for (const x of [-0.18, -0.1])
    b.add('cylinder', '#c0392b', [x, deck + 0.06, -0.12], [0.05, 0.12, 0.05]);
  b.add('box', '#e67e22', [-0.1, deck + 0.04, -0.52], [0.16, 0.06, 0.12]);
  return b.build(hullGeometry(spec));
}

/** Passenger ferry: white hull, long superstructure with window rows, sun deck, two funnels, lifeboats. */
function ferryGeometry(worn: boolean): BufferGeometry {
  const b = new ShipBuilder();
  const deck = 0.18;
  const blue = '#1f5f99';
  const white = worn ? '#d9d4c8' : palette.hullWhite;
  // Three passenger decks, stepped back towards the bow.
  const decks: [number, number, number][] = [
    [0.5, 1.2, -0.22],
    [0.46, 0.98, -0.27],
    [0.4, 0.7, -0.32],
  ];
  decks.forEach(([w, l, z], i) => {
    const y = deck + 0.065 + i * 0.12;
    b.add('box', white, [0, y, z], [w, 0.12, l]);
    // Window band and a coloured stripe on each deck.
    b.add('box', '#1d2b38', [0, y + 0.015, z], [w + 0.006, 0.04, l * 0.92]);
    if (i === 0) b.add('box', blue, [0, y - 0.045, z], [w + 0.008, 0.02, l]);
  });
  // Bridge at the front of the top deck with a wide window.
  b.house(white, [0, deck + 0.41, 0.0], [0.36, 0.1, 0.14]);
  b.add('box', '#1d2b38', [0, deck + 0.42, 0.072], [0.3, 0.05, 0.006]);
  b.add('box', white, [0, deck + 0.46, 0.03], [0.56, 0.018, 0.08]);
  // Sun deck railing, benches and a mast.
  b.railing(-0.66, -0.1, 0.2, deck + 0.31);
  for (const z of [-0.58, -0.44])
    for (const x of [-0.1, 0.1]) b.add('box', '#b48a5a', [x, deck + 0.33, z], [0.08, 0.02, 0.03]);
  b.add('cylinder', '#e6e6e6', [0, deck + 0.6, -0.04], [0.012, 0.3, 0.012]);
  b.add('box', '#e6e6e6', [0, deck + 0.68, -0.04], [0.12, 0.01, 0.01]);
  // Two funnels side by side, in company colours.
  for (const x of [-0.1, 0.1]) {
    b.add('cylinder', white, [x, deck + 0.42, -0.3], [0.08, 0.22, 0.1]);
    b.add('cylinder', blue, [x, deck + 0.5, -0.3], [0.085, 0.05, 0.105]);
    b.add('cylinder', '#1c1c1c', [x, deck + 0.535, -0.3], [0.086, 0.02, 0.106]);
  }
  // Orange lifeboats in davits along both sides.
  for (const z of [-0.6, -0.36, -0.12])
    for (const side of [-1, 1]) {
      b.add('box', '#e67e22', [side * 0.27, deck + 0.22, z], [0.06, 0.05, 0.16]);
      b.add('box', white, [side * 0.27, deck + 0.25, z], [0.055, 0.012, 0.14]);
    }
  // Cars and a van on the open foredeck.
  [
    [-0.1, 0.42, '#c0392b'],
    [0.1, 0.46, '#2471a3'],
    [-0.1, 0.6, '#f2c94c'],
    [0.1, 0.64, '#e6e6e6'],
  ].forEach(([x, z, color]) => {
    b.add('box', color as string, [x as number, deck + 0.02, z as number], [0.08, 0.035, 0.13]);
    b.add('box', '#1d2b38', [x as number, deck + 0.045, (z as number) - 0.01], [0.07, 0.025, 0.07]);
  });
  // Bow loading door and stern ramp.
  b.add('box', blue, [0, deck + 0.03, -0.88], [0.34, 0.06, 0.04]);
  return b.build(
    hullGeometry({
      length: 1.95,
      beam: 0.56,
      freeboard: 0.2,
      draft: 0.14,
      sheer: 0.05,
      fineness: 0.8,
      bottom: blue,
      boot: '#f0f0ec',
      side: white,
      rail: blue,
      deck: '#9aa3a8',
    }),
  );
}

/** Container stacks: `across` rows wide, heights varying by bay. */
function containerBays(
  b: ShipBuilder,
  deck: number,
  z0: number,
  bays: number,
  across: number,
  maxTiers: number,
) {
  for (let bay = 0; bay < bays; bay++) {
    const z = z0 + bay * 0.2;
    for (let col = 0; col < across; col++) {
      const height = 1 + ((bay * 3 + col * 5) % maxTiers);
      for (let tier = 0; tier < height; tier++) {
        const color =
          palette.containers[(bay * 7 + col * 3 + tier * 2) % palette.containers.length] ?? '#888';
        b.add(
          'box',
          color,
          [(col - (across - 1) / 2) * 0.14, deck + 0.05 + tier * 0.075, z],
          [0.13, 0.07, 0.18],
        );
      }
    }
    // Lashing bridge between the bays.
    if (bay > 0)
      b.add('box', '#d0d4d6', [0, deck + 0.08, z - 0.1], [across * 0.14 + 0.04, 0.12, 0.012]);
  }
}

/** Patrol boat: fast grey hull with a diagonal racing stripe, bridge forward, water cannon, radar. */
function patrolGeometry(worn: boolean): BufferGeometry {
  const grey = worn ? '#7d8288' : '#d9dee2';
  const b = new ShipBuilder();
  const deck = 0.16;
  // Racing stripes on both sides near the bow.
  for (const side of [-1, 1]) {
    b.add('box', '#e0602a', [side * 0.252, 0.12, 0.3], [0.01, 0.06, 0.09], [0, 0, 0], 'XYZ');
    b.add('box', '#1f4e79', [side * 0.252, 0.12, 0.2], [0.01, 0.06, 0.05]);
  }
  // Bridge forward of midships with a wraparound window band, mast with radar and blue light.
  b.house(grey, [0, deck + 0.09, 0.05], [0.32, 0.18, 0.36]);
  b.add('box', '#1d2b38', [0, deck + 0.14, 0.232], [0.28, 0.06, 0.006]);
  b.add('box', '#c8ced2', [0, deck + 0.19, 0.05], [0.36, 0.02, 0.4]);
  b.add('cylinder', '#e6e6e6', [0, deck + 0.36, 0.0], [0.016, 0.32, 0.016]);
  b.add('box', '#e6e6e6', [0, deck + 0.42, 0.0], [0.16, 0.012, 0.03]);
  b.add('ball', '#3d8bff', [0, deck + 0.53, 0.0], [0.03, 0.03, 0.03]);
  // Searchlights on the bridge roof, water cannon on the foredeck.
  for (const x of [-0.12, 0.12])
    b.add('cylinder', '#f2e6a0', [x, deck + 0.22, 0.2], [0.04, 0.04, 0.04], [Math.PI / 2, 0, 0]);
  b.add('cylinder', '#3a3f45', [0, deck + 0.05, 0.42], [0.06, 0.1, 0.06]);
  b.add(
    'cylinder',
    '#c0392b',
    [0, deck + 0.11, 0.5],
    [0.025, 0.18, 0.025],
    [Math.PI / 2 - 0.3, 0, 0],
  );
  // Rigid inflatable boat on the after deck.
  b.add('box', '#e67e22', [0, deck + 0.04, -0.33], [0.18, 0.06, 0.24]);
  b.add('box', '#2b2f33', [0, deck + 0.075, -0.33], [0.12, 0.02, 0.16]);
  b.railing(-0.5, -0.18, 0.2, deck);
  return b.build(
    hullGeometry({
      length: 1.35,
      beam: 0.5,
      freeboard: 0.18,
      draft: 0.12,
      sheer: 0.07,
      fineness: 1.1,
      bottom: '#2b2f33',
      boot: '#1f4e79',
      side: grey,
      rail: '#1f4e79',
      deck: '#7d868c',
    }),
  );
}

/** Pirate schooner: black hull, gun ports, two masts with dark sails and a black flag. */
export function PirateShip() {
  const geometry = useGeometry(() => {
    const b = new ShipBuilder();
    const deck = 0.14;
    for (const side of [-1, 1])
      for (const z of [-0.3, -0.1, 0.1, 0.3]) {
        b.add('box', '#c9a85a', [side * 0.255, 0.1, z], [0.012, 0.05, 0.06]);
        b.add('box', '#121212', [side * 0.258, 0.1, z], [0.012, 0.035, 0.045]);
      }
    b.add('box', '#3a2a1e', [0, deck + 0.08, -0.5], [0.4, 0.16, 0.22]); // sterncastle
    b.add('box', '#c9a85a', [0, deck + 0.17, -0.5], [0.42, 0.02, 0.24]);
    for (const x of [-0.1, 0.1])
      b.add('box', '#ffcf6a', [x, deck + 0.1, -0.612], [0.06, 0.05, 0.006]);
    for (const z of [0.25, -0.2])
      b.add('cylinder', '#2a1d14', [0, deck + 0.6, z], [0.03, 1.2, 0.03]);
    b.add('cylinder', '#2a1d14', [0, deck + 0.22, 0.72], [0.02, 0.5, 0.02], [1.1, 0, 0]); // bowsprit
    b.add('box', '#2a1d14', [0, deck + 0.95, 0.25], [0.5, 0.02, 0.02]);
    b.add('box', '#2a1d14', [0, deck + 0.9, -0.2], [0.46, 0.02, 0.02]);
    // Black flag with a white skull on the main mast.
    b.add('box', '#111111', [0, deck + 1.28, -0.2], [0.006, 0.12, 0.18]);
    b.add('ball', '#f4f1ea', [0.004, deck + 1.3, -0.2], [0.006, 0.045, 0.045]);
    b.add('box', '#f4f1ea', [0.004, deck + 1.245, -0.2], [0.006, 0.012, 0.09], [0.6, 0, 0]);
    b.add('box', '#f4f1ea', [0.004, deck + 1.245, -0.2], [0.006, 0.012, 0.09], [-0.6, 0, 0]);
    return b.build(
      hullGeometry({
        length: 1.5,
        beam: 0.5,
        freeboard: 0.17,
        draft: 0.13,
        sheer: 0.1,
        fineness: 0.3,
        bottom: '#2a1d14',
        boot: '#3a2a1e',
        side: '#1d1915',
        rail: '#8a2a20',
        deck: '#5a4632',
      }),
    );
  }, 'pirate-schooner');
  const sail = '#2e2a28';
  const deck = 0.14;
  return (
    <ShipMesh geometry={geometry}>
      <Sail
        color={sail}
        points={[
          [0, deck + 0.3, 0.25],
          [0, deck + 1.1, 0.25],
          [0, deck + 0.3, -0.12],
        ]}
      />
      <Sail
        color={sail}
        points={[
          [0, deck + 0.28, -0.2],
          [0, deck + 1.05, -0.2],
          [0, deck + 0.25, -0.58],
        ]}
      />
      <Sail
        color="#5a1e1a"
        points={[
          [0, deck + 1.0, 0.27],
          [0, deck + 0.3, 0.32],
          [0, deck + 0.28, 0.9],
        ]}
      />
    </ShipMesh>
  );
}

/** Ship model by class (see src/data/ships.ts); worn ships look rusty and shabby. */
export function ShipModel({ type, condition }: { type: string; condition: number }) {
  const worn = condition < 50;
  const geometry = useGeometry(() => {
    switch (type) {
      case 'coaster':
        return steelShip(
          { length: 1.6, beam: 0.5, hull: '#2f4d66', band: '#e0a526', deck: '#6f7d5e' },
          worn,
          (b, deck) => hatches(b, deck, -0.3, 0.52, 2, 0.32, '#8a3a2c'),
        );
      case 'multipurpose':
        return steelShip(
          { length: 1.85, beam: 0.56, hull: '#9e2f25', band: '#f2f4f5', bottom: '#2f3438' },
          worn,
          (b, deck) => {
            hatches(b, deck, -0.38, 0.62, 3, 0.36, '#3d4b5c');
            crane(b, deck, 0.2, -0.2, -0.9, palette.steel);
            crane(b, deck, -0.2, 0.25, 0.9 + Math.PI, palette.steel);
          },
        );
      case 'reefer':
        return steelShip(
          {
            length: 1.8,
            beam: 0.52,
            hull: '#f2f4f5',
            band: '#2f6fb3',
            bottom: '#2f6fb3',
            boot: '#1d3550',
            rail: '#2f6fb3',
          },
          worn,
          (b, deck) => {
            hatches(b, deck, -0.34, 0.6, 4, 0.3, '#e4e8ea');
            for (const z of [-0.12, 0.36]) {
              b.add('cylinder', '#e6e6e6', [0, deck + 0.22, z], [0.04, 0.44, 0.04]);
              b.add('box', '#e6e6e6', [0, deck + 0.34, z], [0.42, 0.025, 0.025]);
            }
          },
        );
      case 'feeder':
        return steelShip(
          {
            length: 2.2,
            beam: 0.62,
            hull: '#2f6fb3',
            band: '#c0392b',
            bottom: '#8e2c23',
            deck: '#5b6670',
          },
          worn,
          (b, deck) => {
            // Container bays: three across, stacks of varying height.
            const bays = 6;
            for (let bay = 0; bay < bays; bay++) {
              const z = -0.5 + bay * 0.2;
              for (let col = 0; col < 3; col++) {
                const height = 1 + ((bay * 3 + col * 5) % 3);
                for (let tier = 0; tier < height; tier++) {
                  const color =
                    palette.containers[
                      (bay * 7 + col * 3 + tier * 2) % palette.containers.length
                    ] ?? '#888';
                  b.add(
                    'box',
                    color,
                    [(col - 1) * 0.15, deck + 0.05 + tier * 0.075, z],
                    [0.14, 0.07, 0.18],
                  );
                }
              }
            }
          },
        );
      case 'bulker':
        return steelShip(
          {
            length: 2.3,
            beam: 0.64,
            hull: '#2f4a3a',
            band: '#e0a526',
            bottom: '#8e2c23',
            deck: '#7a6a55',
          },
          worn,
          (b, deck) => {
            // Five big hatches with raised coamings and four deck cranes between them.
            const z0 = -0.55;
            const step = 0.27;
            for (let i = 0; i < 5; i++) {
              const z = z0 + i * step;
              b.add('box', '#3d4b5c', [0, deck + 0.03, z], [0.44, 0.06, 0.2]);
              b.add('box', '#8a3a2c', [0, deck + 0.07, z], [0.4, 0.03, 0.18]);
              b.add('box', '#5e2a20', [0, deck + 0.088, z], [0.4, 0.006, 0.012]);
            }
            for (let i = 0; i < 4; i++)
              crane(
                b,
                deck,
                i % 2 ? 0.2 : -0.2,
                z0 + step * (i + 0.5),
                i % 2 ? -0.7 : 0.7,
                '#e0a526',
              );
            // A heap of ore showing in the first, open hatch.
            b.add('pyramid', '#6b4a3a', [0, deck + 0.1, z0 + 4 * step], [0.3, 0.06, 0.14]);
          },
        );
      case 'megaBox':
        return steelShip(
          {
            length: 3.1,
            beam: 0.82,
            hull: '#1b2a3a',
            band: '#e0a526',
            bottom: '#8e2c23',
            deck: '#4f5a63',
          },
          worn,
          (b, deck) => {
            containerBays(b, deck, -0.95, 10, 5, 4);
            // Second, taller bridge forward on big boxships is rare; add a breakwater instead.
            b.add('box', '#d0d4d6', [0, deck + 0.07, 1.1], [0.66, 0.12, 0.025]);
          },
        );
      case 'tug':
        return tugGeometry(worn);
      case 'icebreaker':
        return icebreakerGeometry(worn);
      case 'research':
        return researchGeometry(worn);
      case 'salvage':
        return salvageGeometry(worn);
      case 'patrol':
        return patrolGeometry(worn);
      case 'ferry':
        return ferryGeometry(worn);
      default:
        return new BufferGeometry();
    }
  }, `${type}-${worn}`);
  if (
    ![
      'coaster',
      'multipurpose',
      'reefer',
      'feeder',
      'bulker',
      'megaBox',
      'tug',
      'icebreaker',
      'research',
      'salvage',
      'ferry',
      'patrol',
    ].includes(type)
  )
    return <Cutter worn={worn} />;
  return <ShipMesh geometry={geometry} />;
}
