import { describe, expect, it } from 'vitest';
import {
  advance,
  createNewGame,
  CLASSIC_WORLD_SETTINGS,
  DEFAULT_WORLD_SETTINGS,
  generateWorld,
  parseWorldSeed,
  TICKS_PER_DAY,
  validateScenario,
  type WorldSettings,
} from '../../core/index.ts';
import { archipelagoScenario, definitions } from '../index.ts';

const base: WorldSettings = { ...CLASSIC_WORLD_SETTINGS, seed: 1234 };

function minDistance(world: ReturnType<typeof generateWorld>): number {
  let min = Infinity;
  for (const a of world.islands)
    for (const b of world.islands)
      if (a !== b)
        min = Math.min(min, Math.hypot(a.position.x - b.position.x, a.position.y - b.position.y));
  return min;
}

describe('world generation', () => {
  it('keeps the template layout with classic settings, at the bigger normal size', () => {
    const world = generateWorld(definitions, archipelagoScenario, base);
    expect(world.islands.map((i) => i.id)).toEqual(archipelagoScenario.islands.map((i) => i.id));
    for (const [i, island] of world.islands.entries()) {
      const template = archipelagoScenario.islands[i]!;
      expect(island.name).toBe(template.name);
      expect(island.position).toEqual({
        x: Math.round(template.position.x * 2.6),
        y: Math.round(template.position.y * 2.6),
      });
      expect(island.size).toBe(Math.round((template.size ?? 1) * 2.8 * 100) / 100);
    }
  });

  it('preselects a big world with more and larger islands', () => {
    for (const seed of [1, 42, 999_999]) {
      const world = generateWorld(definitions, archipelagoScenario, {
        ...DEFAULT_WORLD_SETTINGS,
        seed,
      });
      expect(validateScenario(definitions, world)).toEqual([]);
      expect(world.islands).toHaveLength(archipelagoScenario.islands.length + 18);
      expect(minDistance(world)).toBeGreaterThan(300);
      // Same seed with normal islands: every island is at least as big, and clearly bigger overall.
      const normal = generateWorld(definitions, archipelagoScenario, {
        ...DEFAULT_WORLD_SETTINGS,
        islandSize: 'normal',
        seed,
      });
      const sizeOf = (w: typeof world, id: string) => w.islands.find((i) => i.id === id)?.size ?? 1;
      for (const island of world.islands)
        expect(island.size ?? 1).toBeGreaterThanOrEqual(sizeOf(normal, island.id));
      const total = (w: typeof world) => w.islands.reduce((sum, i) => sum + (i.size ?? 1), 0);
      expect(total(world)).toBeGreaterThan(total(normal) * 1.2);
    }
  });

  it('produces valid scenarios for every option', () => {
    const variants: Partial<WorldSettings>[] = [
      { layout: 'random', mapSize: 'compact', weather: 'stormy', resources: 'scarce' },
      { layout: 'random', mapSize: 'wide', weather: 'calm', resources: 'rich' },
      { events: 'frequent', startMoney: 'low', islandPrices: 'expensive' },
      { events: 'rare', startMoney: 'high', islandPrices: 'cheap' },
      { mapSize: 'huge', islandSize: 'huge', extraIslands: 'lots', variation: 'high' },
      { layout: 'random', islandSize: 'small', extraIslands: 'few', variation: 'low' },
    ];
    for (const variant of variants) {
      for (const seed of [1, 42, 999_999]) {
        const world = generateWorld(definitions, archipelagoScenario, {
          ...base,
          ...variant,
          seed,
        });
        expect(validateScenario(definitions, world)).toEqual([]);
      }
    }
  });

  it('places random layouts deterministically and without overlaps', () => {
    const settings: WorldSettings = { ...base, layout: 'random' };
    const a = generateWorld(definitions, archipelagoScenario, settings);
    expect(generateWorld(definitions, archipelagoScenario, settings)).toEqual(a);
    expect(a.islands.map((i) => i.position)).not.toEqual(
      archipelagoScenario.islands.map((i) => i.position),
    );
    for (let seed = 0; seed < 50; seed++) {
      const world = generateWorld(definitions, archipelagoScenario, { ...settings, seed });
      expect(minDistance(world)).toBeGreaterThanOrEqual(259);
      expect(world.islands.find((i) => i.id === 'west-bay')?.position).toEqual({ x: 0, y: 0 });
    }
  });

  it('scales distances, weather, supply and money', () => {
    const wide = generateWorld(definitions, archipelagoScenario, {
      ...base,
      mapSize: 'wide',
      weather: 'stormy',
      resources: 'rich',
      startMoney: 'high',
      islandPrices: 'cheap',
    });
    const reef = wide.islands.find((i) => i.id === 'storm-reef')!;
    const template = archipelagoScenario.islands.find((i) => i.id === 'storm-reef')!;
    expect(reef.position.y).toBeGreaterThan(template.position.y);
    expect(reef.stormRisk).toBeGreaterThan(template.stormRisk!);
    expect(reef.buildSlots).toBe(Math.min(8, template.buildSlots + 3));
    expect(reef.unlockCost).toBeLessThan(template.unlockCost!);
    expect(wide.startMoney).toBeGreaterThan(archipelagoScenario.startMoney);
  });

  it('starts a playable game and records the settings', () => {
    const settings: WorldSettings = { ...base, layout: 'random', weather: 'stormy' };
    const state = createNewGame(definitions, archipelagoScenario, settings.seed, settings);
    expect(state.world.generation).toEqual({ ...settings, scale: 2.6 });
    expect(() => advance(state, definitions, 3 * TICKS_PER_DAY, [])).not.toThrow();
  });

  it('adds generated islands on the outskirts, with markets and contracts', () => {
    for (let seed = 0; seed < 30; seed++) {
      const world = generateWorld(definitions, archipelagoScenario, {
        ...base,
        seed,
        layout: 'random',
        extraIslands: 'lots',
      });
      const extras = world.islands.filter((i) => i.id.startsWith('isle-'));
      expect(extras).toHaveLength(28);
      expect(new Set(world.islands.map((i) => i.name)).size).toBe(world.islands.length);
      expect(minDistance(world)).toBeGreaterThanOrEqual(259 * 2.6);
      for (const island of extras) {
        expect(island.unlockCost).toBeGreaterThan(0);
        expect(island.deposits?.length).toBeGreaterThan(0);
        expect(island.market.length).toBeGreaterThanOrEqual(4);
        expect(island.description).toBeTruthy();
      }
      expect(world.contractTemplates.length).toBeGreaterThan(
        archipelagoScenario.contractTemplates.length,
      );
    }
  });

  it('makes islands bigger and more varied', () => {
    const big = generateWorld(definitions, archipelagoScenario, {
      ...base,
      mapSize: 'huge',
      islandSize: 'huge',
    });
    for (const [i, island] of big.islands.entries()) {
      const template = archipelagoScenario.islands[i]!;
      expect(island.size).toBe(Math.round((template.size ?? 1) * 4.2 * 100) / 100);
      expect(island.buildSlots).toBe(Math.min(8, template.buildSlots + 3));
      expect(island.storageCapacity).toBeGreaterThan(template.storageCapacity);
    }
    const varied = generateWorld(definitions, archipelagoScenario, { ...base, variation: 'high' });
    const sizes = new Set(varied.islands.map((i) => i.size ?? 1));
    const slots = new Set(varied.islands.map((i) => i.buildSlots));
    expect(sizes.size).toBeGreaterThan(3);
    expect(slots.size).toBeGreaterThan(2);
    for (const island of varied.islands) {
      expect(island.buildSlots).toBeLessThanOrEqual(8);
      expect(island.size ?? 1).toBeGreaterThanOrEqual(0.5);
    }
  });

  it('keeps sizes and descriptions of generated islands in the game', () => {
    const settings: WorldSettings = { ...base, islandSize: 'large', extraIslands: 'few' };
    const state = createNewGame(definitions, archipelagoScenario, settings.seed, settings);
    expect(Object.keys(state.islands)).toHaveLength(archipelagoScenario.islands.length + 10);
    expect(state.islands['west-bay']?.size).toBe(3.5);
    expect(state.islands['west-bay']?.description).toBeUndefined();
    expect(state.islands['isle-1']?.description).toBeTruthy();
    expect(() => advance(state, definitions, 5 * TICKS_PER_DAY, [])).not.toThrow();
  });

  it('parses seeds from numbers and words', () => {
    expect(parseWorldSeed(' 4711 ')).toBe(4711);
    expect(parseWorldSeed('Smaragd')).toBe(parseWorldSeed('Smaragd'));
    expect(parseWorldSeed('Smaragd')).not.toBe(parseWorldSeed('Saphir'));
  });
});
