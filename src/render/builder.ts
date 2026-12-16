import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  Euler,
  ExtrudeGeometry,
  Matrix4,
  Quaternion,
  Shape,
  SphereGeometry,
  TorusGeometry,
  Vector3,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export type V3 = [number, number, number];

/** Gable roof prism: ridge along x, 1 × 1 × 1, base at y = 0. */
function prism(): BufferGeometry {
  const shape = new Shape();
  shape.moveTo(-0.5, 0);
  shape.lineTo(0.5, 0);
  shape.lineTo(0, 1);
  shape.closePath();
  const geometry = new ExtrudeGeometry(shape, { depth: 1, bevelEnabled: false });
  geometry.translate(0, 0, -0.5);
  geometry.rotateY(Math.PI / 2);
  return geometry;
}

/** Unit primitives (size 1, centred) that models are assembled from. */
export const PRIMITIVES = {
  box: new BoxGeometry(1, 1, 1),
  cylinder: new CylinderGeometry(0.5, 0.5, 1, 8),
  cylinder16: new CylinderGeometry(0.5, 0.5, 1, 16),
  /** Tapered tower: top radius 0.35, bottom 0.5. */
  taper: new CylinderGeometry(0.35, 0.5, 1, 8),
  cone: new ConeGeometry(0.5, 1, 8),
  pyramid: new ConeGeometry(0.7071, 1, 4, 1).rotateY(Math.PI / 4),
  ball: new SphereGeometry(0.5, 8, 6),
  rock: new SphereGeometry(0.5, 5, 4),
  roof: prism(),
  ring: new TorusGeometry(0.5, 0.06, 4, 12),
};

export type Primitive = keyof typeof PRIMITIVES;

/** Collects coloured parts and merges them into one vertex-coloured geometry. */
export class Builder {
  parts: BufferGeometry[] = [];

  add(
    shape: Primitive,
    color: string | Color,
    position: V3,
    size: V3,
    rotation: V3 = [0, 0, 0],
    order: 'XYZ' | 'YXZ' = 'XYZ',
  ): this {
    const source = PRIMITIVES[shape];
    const geometry = source.index ? source.toNonIndexed() : source.clone();
    geometry.deleteAttribute('uv');
    geometry.clearGroups();
    geometry.applyMatrix4(
      new Matrix4().compose(
        new Vector3(...position),
        new Quaternion().setFromEuler(new Euler(...rotation, order)),
        new Vector3(...size),
      ),
    );
    const c = color instanceof Color ? color : new Color(color);
    const count = geometry.getAttribute('position').count;
    const colors = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) c.toArray(colors, i * 3);
    geometry.setAttribute('color', new BufferAttribute(colors, 3));
    this.parts.push(geometry);
    return this;
  }

  /** A deckhouse with a row of dark windows on all four sides. */
  house(color: string, position: V3, size: V3, windows = true): this {
    this.add('box', color, position, size);
    if (windows) {
      const [x, y, z] = position;
      const [w, h, d] = size;
      const wy = y + h * 0.18;
      this.add('box', '#1d2b38', [x, wy, z], [w + 0.006, h * 0.18, d * 0.86]);
      this.add('box', '#1d2b38', [x, wy, z], [w * 0.86, h * 0.18, d + 0.006]);
    }
    return this;
  }

  /** Beam between two points (square section). */
  beam(color: string, from: V3, to: V3, thickness: number): this {
    const dx = to[0] - from[0];
    const dy = to[1] - from[1];
    const dz = to[2] - from[2];
    const length = Math.hypot(dx, dy, dz);
    const geometry = PRIMITIVES.box.toNonIndexed();
    geometry.deleteAttribute('uv');
    const direction = new Vector3(dx, dy, dz).normalize();
    geometry.applyMatrix4(
      new Matrix4().compose(
        new Vector3((from[0] + to[0]) / 2, (from[1] + to[1]) / 2, (from[2] + to[2]) / 2),
        new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), direction),
        new Vector3(thickness, length, thickness),
      ),
    );
    const c = new Color(color);
    const count = geometry.getAttribute('position').count;
    const colors = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) c.toArray(colors, i * 3);
    geometry.setAttribute('color', new BufferAttribute(colors, 3));
    this.parts.push(geometry);
    return this;
  }

  build(extra?: BufferGeometry): BufferGeometry {
    const all = extra ? [extra, ...this.parts] : this.parts;
    const merged = all.length ? mergeGeometries(all) : new BufferGeometry();
    for (const part of all) part.dispose();
    return merged;
  }
}

/** Geometries shared by every model with the same key (never disposed: a fixed, small set). */
const cache = new Map<string, BufferGeometry>();

export function cachedGeometry(key: string, make: () => BufferGeometry): BufferGeometry {
  let geometry = cache.get(key);
  if (!geometry) {
    geometry = make();
    cache.set(key, geometry);
  }
  return geometry;
}
