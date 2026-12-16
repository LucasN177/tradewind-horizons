import type { IslandSetup, ScenarioDef } from './model/definitions.ts';
import { createRng, nextFloat, type RngState } from './rng.ts';

/**
 * Options for generating the world of a new endless game. The scenario stays the template
 * (islands, goods, contracts); the options change its layout and numbers. Same seed and
 * same options give the same world on every device.
 */
export interface WorldSettings {
  /** Drives the island layout and the game's random numbers. */
  seed: number;
  /** classic = the scenario's hand-made map; random = new directions, similar distances. */
  layout: 'classic' | 'random';
  /** Scales all distances between islands (longer trips, more fuel). */
  mapSize: 'compact' | 'normal' | 'wide';
  /** Scales wind and storm risk on every island. */
  weather: 'calm' | 'normal' | 'stormy';
  /** Market supply and start stock, and build slots per island. */
  resources: 'scarce' | 'normal' | 'rich';
  /** Daily chance of world events (strikes, booms, breakdowns). */
  events: 'rare' | 'normal' | 'frequent';
  startMoney: 'low' | 'normal' | 'high';
  /** Price to develop new islands. */
  islandPrices: 'cheap' | 'normal' | 'expensive';
}

export type WorldOptionKey = Exclude<keyof WorldSettings, 'seed'>;

export const DEFAULT_WORLD_SETTINGS: Omit<WorldSettings, 'seed'> = {
  layout: 'classic',
  mapSize: 'normal',
  weather: 'normal',
  resources: 'normal',
  events: 'normal',
  startMoney: 'normal',
  islandPrices: 'normal',
};

const DISTANCE = { compact: 0.75, normal: 1, wide: 1.4 } as const;
const WEATHER = { calm: 0.4, normal: 1, stormy: 1.8 } as const;
const SUPPLY = { scarce: 0.6, normal: 1, rich: 1.5 } as const;
const SLOTS = { scarce: -1, normal: 0, rich: 1 } as const;
const EVENTS = { rare: 0.4, normal: 1, frequent: 2 } as const;
const MONEY = { low: 0.6, normal: 1, high: 1.75 } as const;
const PRICES = { cheap: 0.6, normal: 1, expensive: 1.5 } as const;

/** Islands never end up closer than this (sim units) in a random layout. */
const MIN_ISLAND_DISTANCE = 260;
const MIN_BUILD_SLOTS = 2;

/** Turns a typed world seed into a number: digits are used as is, words are hashed. */
export function parseWorldSeed(text: string): number {
  const trimmed = text.trim();
  if (/^\d{1,10}$/.test(trimmed)) return Number(trimmed) >>> 0;
  let hash = 0x811c9dc5;
  for (let i = 0; i < trimmed.length; i++) {
    hash ^= trimmed.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

function roundTo(value: number, step: number): number {
  return Math.round(value / step) * step;
}

function scaleRisk(
  island: IslandSetup,
  factor: number,
): Pick<IslandSetup, 'windRisk' | 'stormRisk'> {
  const storm = Math.min(60, Math.round((island.stormRisk ?? 0) * factor));
  const wind = Math.min(100 - storm, Math.round((island.windRisk ?? 0) * factor));
  return { windRisk: wind, stormRisk: storm };
}

/**
 * New directions for every island, keeping its distance from home roughly as in the
 * template so cheap islands stay close and expensive ones far away.
 */
function randomPositions(
  islands: readonly IslandSetup[],
  homeId: string,
  rng: RngState,
): Map<string, { x: number; y: number }> {
  const home = islands.find((i) => i.id === homeId) ?? islands[0];
  const result = new Map<string, { x: number; y: number }>();
  if (!home) return result;
  result.set(home.id, { x: 0, y: 0 });
  const others = islands
    .filter((i) => i.id !== home.id)
    .sort((a, b) => (a.unlockCost ?? 0) - (b.unlockCost ?? 0));
  let state = rng;
  const roll = () => {
    const [value, next] = nextFloat(state);
    state = next;
    return value;
  };
  for (const island of others) {
    const base = Math.max(
      MIN_ISLAND_DISTANCE,
      Math.hypot(island.position.x - home.position.x, island.position.y - home.position.y),
    );
    let placed: { x: number; y: number } | null = null;
    for (let attempt = 0; attempt < 200 && !placed; attempt++) {
      // Widen the ring slowly when the sea gets crowded.
      const radius = base * (0.85 + roll() * 0.3) * (1 + Math.floor(attempt / 40) * 0.15);
      const angle = roll() * Math.PI * 2;
      const candidate = {
        x: Math.round(Math.cos(angle) * radius),
        y: Math.round(Math.sin(angle) * radius),
      };
      const free = [...result.values()].every(
        (p) => Math.hypot(p.x - candidate.x, p.y - candidate.y) >= MIN_ISLAND_DISTANCE,
      );
      if (free) placed = candidate;
    }
    // Practically unreachable: fall back to the template position.
    result.set(
      island.id,
      placed ?? {
        x: island.position.x - home.position.x,
        y: island.position.y - home.position.y,
      },
    );
  }
  return result;
}

/** The scenario with the world settings applied; the template itself is not changed. */
export function generateWorld(scenario: ScenarioDef, settings: WorldSettings): ScenarioDef {
  const homeId = scenario.ships[0]?.islandId ?? scenario.islands[0]?.id ?? '';
  const positions =
    settings.layout === 'random'
      ? randomPositions(scenario.islands, homeId, createRng(settings.seed ^ 0x9e3779b9))
      : null;
  const distance = DISTANCE[settings.mapSize];
  const supply = SUPPLY[settings.resources];

  const islands = scenario.islands.map((island): IslandSetup => {
    const position = positions?.get(island.id) ?? island.position;
    const minSlots = Math.max(MIN_BUILD_SLOTS, island.buildings?.length ?? 0);
    return {
      ...island,
      position: { x: Math.round(position.x * distance), y: Math.round(position.y * distance) },
      buildSlots: Math.max(minSlots, island.buildSlots + SLOTS[settings.resources]),
      ...scaleRisk(island, WEATHER[settings.weather]),
      ...(island.unlockCost === undefined
        ? {}
        : { unlockCost: roundTo(island.unlockCost * PRICES[settings.islandPrices], 100_00) }),
      market: island.market.map((m) => ({
        ...m,
        supplyPerDay: Math.round(m.supplyPerDay * supply),
        stock: Math.round(m.stock * supply),
      })),
    };
  });

  return {
    ...scenario,
    startMoney: roundTo(scenario.startMoney * MONEY[settings.startMoney], 100_00),
    eventChancePercent: Math.min(
      60,
      Math.round(scenario.eventChancePercent * EVENTS[settings.events]),
    ),
    islands,
  };
}
