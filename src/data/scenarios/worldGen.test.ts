import { describe, expect, it } from 'vitest';
import {
  advance,
  createNewGame,
  DEFAULT_WORLD_SETTINGS,
  generateWorld,
  parseWorldSeed,
  TICKS_PER_DAY,
  validateScenario,
  type WorldSettings,
} from '../../core/index.ts';
import { archipelagoScenario, definitions } from '../index.ts';

const base: WorldSettings = { ...DEFAULT_WORLD_SETTINGS, seed: 1234 };

function minDistance(world: ReturnType<typeof generateWorld>): number {
  let min = Infinity;
  for (const a of world.islands)
    for (const b of world.islands)
      if (a !== b)
        min = Math.min(min, Math.hypot(a.position.x - b.position.x, a.position.y - b.position.y));
  return min;
}

describe('world generation', () => {
  it('keeps the template unchanged with default settings', () => {
    expect(generateWorld(archipelagoScenario, base)).toEqual(archipelagoScenario);
  });

  it('produces valid scenarios for every option', () => {
    const variants: Partial<WorldSettings>[] = [
      { layout: 'random', mapSize: 'compact', weather: 'stormy', resources: 'scarce' },
      { layout: 'random', mapSize: 'wide', weather: 'calm', resources: 'rich' },
      { events: 'frequent', startMoney: 'low', islandPrices: 'expensive' },
      { events: 'rare', startMoney: 'high', islandPrices: 'cheap' },
    ];
    for (const variant of variants) {
      for (const seed of [1, 42, 999_999]) {
        const world = generateWorld(archipelagoScenario, { ...base, ...variant, seed });
        expect(validateScenario(definitions, world)).toEqual([]);
      }
    }
  });

  it('places random layouts deterministically and without overlaps', () => {
    const settings: WorldSettings = { ...base, layout: 'random' };
    const a = generateWorld(archipelagoScenario, settings);
    expect(generateWorld(archipelagoScenario, settings)).toEqual(a);
    expect(a.islands.map((i) => i.position)).not.toEqual(
      archipelagoScenario.islands.map((i) => i.position),
    );
    for (let seed = 0; seed < 50; seed++) {
      const world = generateWorld(archipelagoScenario, { ...settings, seed });
      expect(minDistance(world)).toBeGreaterThanOrEqual(259);
      expect(world.islands.find((i) => i.id === 'west-bay')?.position).toEqual({ x: 0, y: 0 });
    }
  });

  it('scales distances, weather, supply and money', () => {
    const wide = generateWorld(archipelagoScenario, {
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
    expect(reef.buildSlots).toBe(template.buildSlots + 1);
    expect(reef.unlockCost).toBeLessThan(template.unlockCost!);
    expect(wide.startMoney).toBeGreaterThan(archipelagoScenario.startMoney);
  });

  it('starts a playable game and records the settings', () => {
    const settings: WorldSettings = { ...base, layout: 'random', weather: 'stormy' };
    const state = createNewGame(definitions, archipelagoScenario, settings.seed, settings);
    expect(state.world.generation).toEqual(settings);
    expect(() => advance(state, definitions, 3 * TICKS_PER_DAY, [])).not.toThrow();
  });

  it('parses seeds from numbers and words', () => {
    expect(parseWorldSeed(' 4711 ')).toBe(4711);
    expect(parseWorldSeed('Smaragd')).toBe(parseWorldSeed('Smaragd'));
    expect(parseWorldSeed('Smaragd')).not.toBe(parseWorldSeed('Saphir'));
  });
});
