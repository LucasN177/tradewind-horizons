import { describe, expect, it } from 'vitest';
import { advance } from '../core/index.ts';
import { newTestGame, testDefs } from '../core/testing/fixtures.ts';
import { oreAtoB, withRoute } from '../core/testing/helpers.ts';
import {
  PORT_DISTANCE,
  islandScale,
  MAX_ISLAND_SCALE,
  berthOffset,
  centroid,
  damp,
  decorationRandom,
  fitDistance,
  GROUND_Y,
  hashString,
  lerpAngle,
  portAngle,
  portPoint,
  shipPlacement,
  toWorld,
} from './layout.ts';
import { islandStyle } from './islandStyle.ts';
import {
  assignPlots,
  FOOTPRINT_HALF,
  occupiedPaths,
  planSettlement,
  villagePlan,
} from './settlement.ts';
import {
  coastRadius,
  islandAngle,
  MARKET_SPOT,
  PLATEAU,
  storageSpot,
  terrainHeight,
  terrainShape,
} from './terrain.ts';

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
});

const town = (deposits: readonly string[], seed: number, scale: number) =>
  terrainShape(islandStyle(deposits, seed, scale), seed);

describe('settlement layout', () => {
  const CASES = [
    [[], 1],
    [['ironMine'], 1.3],
    [['forestry'], 1.6],
    [['fishery'], 1],
    [['grainFarm'], 2],
    [['ironMine'], 1],
  ] as const;

  it('plans the same plots for the same island', () => {
    const a = planSettlement(town(['forestry'], 11, 1.2), 11, 6);
    const b = planSettlement(town(['forestry'], 11, 1.2), 11, 6);
    expect(a).toEqual(b);
    const other = planSettlement(town(['forestry'], 12, 1.2), 12, 6);
    expect(other.plots[0]).not.toEqual(a.plots[0]);
  });

  it('keeps existing plots and paths when more buildings come', () => {
    for (const [deposits, scale] of CASES) {
      const shape = town(deposits, 21, scale);
      const few = planSettlement(shape, 21, 3);
      const many = planSettlement(shape, 21, 9);
      expect(many.roads).toEqual(few.roads);
      expect(many.plots.slice(0, 3)).toEqual(few.plots);
    }
  });

  it('puts buildings on free, level land, facing their path', () => {
    for (const [deposits, scale] of CASES) {
      for (let seed = 1; seed <= 25; seed++) {
        const shape = town(deposits, seed, scale);
        const { houses } = villagePlan(shape, decorationRandom(seed));
        const count = scale >= 1.6 ? 16 : 11;
        const { plots, roads } = planSettlement(shape, seed, count);
        expect(plots).toHaveLength(count);
        const network = [...roads.flat()];
        plots.forEach((p, i) => {
          // Not in the water, not up a hill: the whole footprint stands on the plateau.
          for (let a = 0; a < Math.PI * 2; a += Math.PI / 4) {
            const x = p.x + Math.sin(a) * p.scale * FOOTPRINT_HALF;
            const z = p.z + Math.cos(a) * p.scale * FOOTPRINT_HALF;
            expect(Math.hypot(x, z) / coastRadius(shape.style, islandAngle(x, z))).toBeLessThan(
              PLATEAU,
            );
            expect(terrainHeight(shape, x, z)).toBeGreaterThan(GROUND_Y - 0.06);
            expect(terrainHeight(shape, x, z)).toBeLessThan(GROUND_Y + 0.35);
          }
          // Clear of the other buildings, the village houses, the store and the market.
          for (const q of plots.slice(0, i))
            expect(Math.hypot(p.x - q.x, p.z - q.z)).toBeGreaterThan(
              (p.scale + q.scale) * FOOTPRINT_HALF,
            );
          for (const h of houses)
            expect(Math.hypot(p.x - h.x, p.z - h.z)).toBeGreaterThan(
              0.55 + p.scale * FOOTPRINT_HALF,
            );
          const store = storageSpot(shape);
          expect(Math.hypot(p.x - store.x, p.z - store.z)).toBeGreaterThan(1.5);
          expect(Math.abs(p.x - MARKET_SPOT.x) > 1.35 || Math.abs(p.z - MARKET_SPOT.z) > 1.35).toBe(
            true,
          );
          // The front faces the path, which starts at the door and ends on the network.
          const first = p.path[0]!;
          expect(first).toEqual(p.door);
          expect(Math.atan2(p.door.x - p.x, p.door.z - p.z)).toBeCloseTo(p.heading, 5);
          const last = p.path[p.path.length - 1]!;
          expect(network.some((n) => n.x === last.x && n.z === last.z)).toBe(true);
          expect(p.parent).toBeLessThan(i);
          network.push(...p.path.slice(1));
        });
      }
    }
    // 150 islands: well under a second alone, but a full parallel run can slow it down a lot.
  }, 20_000);

  it('winds the paths instead of running them straight', () => {
    const { plots } = planSettlement(town([], 3, 1.4), 3, 8);
    const bent = plots.filter((p) => {
      const a = p.path[0]!;
      const b = p.path[p.path.length - 1]!;
      const straight = Math.hypot(b.x - a.x, b.z - a.z);
      let length = 0;
      for (let i = 1; i < p.path.length; i++)
        length += Math.hypot(p.path[i]!.x - p.path[i - 1]!.x, p.path[i]!.z - p.path[i - 1]!.z);
      return straight > 1 && length > straight * 1.01;
    });
    expect(bent.length).toBeGreaterThan(0);
  });

  it('keeps every building on its plot when others are built or sold', () => {
    const first = assignPlots(['building-9', 'building-10', 'building-2']);
    expect([...first.entries()]).toEqual([
      ['building-2', 0],
      ['building-9', 1],
      ['building-10', 2],
    ]);
    const sold = assignPlots(['building-2', 'building-10'], first);
    expect(sold.get('building-10')).toBe(2);
    const rebuilt = assignPlots(['building-2', 'building-10', 'building-14'], sold);
    expect(rebuilt.get('building-14')).toBe(1);
    expect(rebuilt.get('building-10')).toBe(2);
  });

  it('draws the paths a building needs on to the road', () => {
    const settlement = planSettlement(town([], 8, 1.3), 8, 8);
    const index = settlement.plots.findIndex((p) => p.parent >= 0);
    if (index < 0) return;
    const paths = occupiedPaths(settlement, [index]);
    expect(paths).toContain(settlement.plots[index]!.path);
    expect(paths).toContain(settlement.plots[settlement.plots[index]!.parent]!.path);
  });
});
