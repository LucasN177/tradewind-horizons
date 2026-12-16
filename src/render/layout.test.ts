import { describe, expect, it } from 'vitest';
import { advance } from '../core/index.ts';
import { newTestGame, testDefs } from '../core/testing/fixtures.ts';
import { oreAtoB, withRoute } from '../core/testing/helpers.ts';
import {
  PORT_DISTANCE,
  ISLAND_RADIUS,
  buildingScale,
  islandScale,
  MAX_ISLAND_SCALE,
  berthOffset,
  centroid,
  damp,
  decorationRandom,
  fitDistance,
  hashString,
  lerpAngle,
  portAngle,
  portPoint,
  shipPlacement,
  toWorld,
} from './layout.ts';

describe('scene layout', () => {
  it('scales simulation positions into the scene', () => {
    expect(toWorld({ x: 30, y: 40 })).toEqual({ x: 3, z: 4 });
  });

  it('turns harbours towards the centre of the archipelago', () => {
    const game = newTestGame();
    const center = centroid(game);
    const a = game.islands.a!;
    const angle = portAngle(a, center);
    expect(angle).toBeCloseTo(Math.atan2(1.5, 2));
    const p = portPoint(a, center);
    expect(Math.hypot(p.x - 0, p.z - 0)).toBeCloseTo(PORT_DISTANCE);
  });

  it('centres berths on the harbour', () => {
    expect([0, 1, 2].map((i) => berthOffset(i, 3))).toEqual([-1.6, 0, 1.6]);
    expect(berthOffset(0, 1)).toBe(0);
  });

  it('moves sailing ships between the harbour fronts', () => {
    const game = newTestGame();
    game.islands.a!.storage.ore = 5;
    const state = advance(withRoute(game, oreAtoB), testDefs, 26).state;
    const ship = Object.values(state.ships)[0]!;
    expect(ship.location.kind).toBe('sailing');
    const center = centroid(state);
    const placement = shipPlacement(state, ship, center, 1);
    const a = portPoint(state.islands.a!, center);
    const b = portPoint(state.islands.b!, center);
    const loc = ship.location;
    const t = loc.kind === 'sailing' ? loc.elapsedTicks / loc.totalTicks : 0;
    expect(t).toBeGreaterThan(0);
    expect(placement.x).toBeCloseTo(a.x + (b.x - a.x) * t);
    expect(placement.z).toBeCloseTo(a.z + (b.z - a.z) * t);
    expect(placement.heading).toBeCloseTo(Math.atan2(b.x - a.x, b.z - a.z));
  });

  it('puts berthed ships at the quay and waiting ships at anchor', () => {
    const game = newTestGame();
    game.islands.a!.portLevel = 1; // one berth
    game.islands.a!.storage.ore = 20;
    let state = advance(game, testDefs, 0, [
      { type: 'buyShip', shipType: 'boat', name: 'Zwei' },
    ]).state;
    const ids = Object.keys(state.ships).sort();
    state = withRoute(state, oreAtoB, ids);
    state = advance(state, testDefs, 1).state;
    const center = centroid(state);
    const [berthed, queued] = ids.map((id) => shipPlacement(state, state.ships[id]!, center, 1));
    const harbour = portPoint(state.islands.a!, center);
    const dist = (p: { x: number; z: number }) => Math.hypot(p.x - harbour.x, p.z - harbour.z);
    expect(dist(berthed!)).toBeLessThan(1);
    expect(dist(queued!)).toBeGreaterThan(3);
  });

  it('backs the camera off further on narrow screens', () => {
    const wide = fitDistance(50, 40, 16 / 9);
    const tall = fitDistance(50, 40, 9 / 19);
    expect(tall).toBeGreaterThan(wide * 2);
    expect(wide).toBeCloseTo(25 / Math.tan((20 * Math.PI) / 180));
  });

  it('interpolates angles the short way round', () => {
    expect(lerpAngle(3, -3, 0.5)).toBeCloseTo(Math.PI, 1);
    expect(damp(10, 0)).toBe(0);
    expect(damp(10, 1)).toBeGreaterThan(0.99);
  });

  it('gives each island stable decoration', () => {
    expect(hashString('west-bay')).toBe(hashString('west-bay'));
    expect(hashString('west-bay')).not.toBe(hashString('east-cape'));
    const a = decorationRandom(42);
    const b = decorationRandom(42);
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
  });

  it('lets islands with open sea around them grow', () => {
    const game = newTestGame();
    const ids = Object.keys(game.islands);
    for (const id of ids) {
      const scale = islandScale(game, id);
      expect(scale).toBeGreaterThanOrEqual(1);
      expect(scale).toBeLessThanOrEqual(MAX_ISLAND_SCALE);
    }
    const [first] = ids;
    if (!first) throw new Error('no island');
    const alone = { ...game, islands: { [first]: game.islands[first]! } };
    expect(islandScale(alone, first)).toBe(MAX_ISLAND_SCALE);
  });

  it('draws buildings as large as their slots allow', () => {
    expect(buildingScale(2)).toBe(1.3);
    expect(buildingScale(6)).toBeLessThan(buildingScale(4));
    // Neighbouring buildings never overlap.
    for (const count of [2, 3, 4, 5, 6, 8]) {
      const spacing = (Math.PI * ISLAND_RADIUS * 0.45) / count;
      expect(buildingScale(count) * 1.15).toBeLessThanOrEqual(Math.max(spacing, 0.8 * 1.15) + 1e-9);
    }
  });
});
