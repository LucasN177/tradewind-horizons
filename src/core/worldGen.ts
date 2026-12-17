import type {
  ContractTemplate,
  GameDefinitions,
  GoodId,
  IslandSetup,
  MarketGoodSetup,
  ScenarioDef,
} from './model/definitions.ts';
import { createRng, nextFloat, type RngState } from './rng.ts';

/**
 * Options for generating the world of a new endless game. The scenario stays the template
 * (islands, goods, contracts); the options change its layout and numbers and may add new
 * islands. Same seed and same options give the same world on every device.
 */
export interface WorldSettings {
  /** Drives the island layout and the game's random numbers. */
  seed: number;
  /** classic = the scenario's hand-made map; random = new directions, similar distances. */
  layout: 'classic' | 'random';
  /** Scales all distances between islands (longer trips, more fuel, more room to grow). */
  mapSize: 'compact' | 'normal' | 'wide' | 'huge';
  /** Land area of every island: drawn size, build slots and storage. */
  islandSize: 'small' | 'normal' | 'large' | 'huge';
  /** Generated islands added around the template's ones. */
  extraIslands: 'none' | 'few' | 'many' | 'lots';
  /** How much each island differs from the others in size, slots, prices, supply and weather. */
  variation: 'none' | 'low' | 'high';
  /** Scales wind and storm risk on every island. */
  weather: 'calm' | 'normal' | 'stormy';
  /** Market supply and start stock, and build slots per island. */
  resources: 'scarce' | 'normal' | 'rich';
  /** Daily chance of world events (demand booms, port strikes). */
  events: 'rare' | 'normal' | 'frequent';
  startMoney: 'low' | 'normal' | 'high';
  /** Price to develop new islands. */
  islandPrices: 'cheap' | 'normal' | 'expensive';
  /** How fast all ships sail; can be changed during the game (world.shipSpeed). */
  shipSpeed?: ShipSpeed;
  /**
   * Distance factor the world was generated with (stored by createNewGame). Worlds from before
   * 0.32.0 lack it and keep the old, smaller factors (LEGACY_DISTANCE).
   */
  scale?: number;
}

export type ShipSpeed = 'normal' | 'fast' | 'faster' | 'fastest';
/** Ship speed in percent of the ship classes' values. */
export const SHIP_SPEED_PERCENT: Readonly<Record<ShipSpeed, number>> = {
  normal: 100,
  fast: 150,
  faster: 200,
  fastest: 300,
};

export type WorldOptionKey = Exclude<keyof WorldSettings, 'seed'>;

/** The hand-made archipelago layout at normal size (since 0.32.0 normal is bigger than the template). */
export const CLASSIC_WORLD_SETTINGS: Omit<WorldSettings, 'seed'> = {
  layout: 'classic',
  mapSize: 'normal',
  islandSize: 'normal',
  extraIslands: 'none',
  variation: 'none',
  weather: 'normal',
  resources: 'normal',
  events: 'normal',
  startMoney: 'normal',
  islandPrices: 'normal',
  shipSpeed: 'normal',
};

/** Preselected for new games: the archipelago as a big world with more and larger islands. */
export const DEFAULT_WORLD_SETTINGS: Omit<WorldSettings, 'seed'> = {
  layout: 'classic',
  mapSize: 'wide',
  islandSize: 'large',
  extraIslands: 'many',
  variation: 'low',
  weather: 'normal',
  resources: 'normal',
  events: 'normal',
  startMoney: 'normal',
  islandPrices: 'normal',
  shipSpeed: 'faster',
};

/** Since 0.32.0 the smallest map is the old largest one, the largest twice that. */
const DISTANCE = { compact: 2, normal: 2.6, wide: 3.2, huge: 4 } as const;
/** Factors of worlds generated before 0.32.0 (their islands already lie that far apart). */
const LEGACY_DISTANCE = { compact: 0.75, normal: 1, wide: 1.4, huge: 2 } as const;

/** How much the map size stretches distances (1 for games without world settings). */
export function mapScale(settings: Pick<WorldSettings, 'mapSize' | 'scale'> | undefined): number {
  if (!settings) return 1;
  return settings.scale ?? LEGACY_DISTANCE[settings.mapSize];
}

/** The distance factor new worlds get for this map size. */
export function newMapScale(mapSize: WorldSettings['mapSize']): number {
  return DISTANCE[mapSize];
}
/**
 * Island size factor (drawn size), extra build slots and storage factor. Since 0.32.0 the smallest
 * islands are the old largest ones, the largest twice that.
 */
const ISLAND_SIZE = {
  small: { size: 2.1, slots: 2, storage: 1.5 },
  normal: { size: 2.8, slots: 2, storage: 1.75 },
  large: { size: 3.5, slots: 3, storage: 2 },
  huge: { size: 4.2, slots: 3, storage: 2.5 },
} as const;
/** Since 0.32.0 the fewest extra islands are the old most, the most well over twice that. */
const EXTRA_ISLANDS = { none: 0, few: 10, many: 18, lots: 28 } as const;
/** Extra islands for each option, for the new-game dialog. */
export function extraIslandCount(option: WorldSettings['extraIslands']): number {
  return EXTRA_ISLANDS[option];
}
/** Spread of the per-island random factors. */
const VARIATION = { none: 0, low: 0.15, high: 0.35 } as const;
const WEATHER = { calm: 0.4, normal: 1, stormy: 1.8 } as const;
const SUPPLY = { scarce: 0.6, normal: 1, rich: 1.5 } as const;
const SLOTS = { scarce: -1, normal: 0, rich: 1 } as const;
const EVENTS = { rare: 0.4, normal: 1, frequent: 2 } as const;
const MONEY = { low: 0.6, normal: 1, high: 1.75 } as const;
const PRICES = { cheap: 0.6, normal: 1, expensive: 1.5 } as const;

/** Islands never end up closer than this (sim units, before map scaling). */
const MIN_ISLAND_DISTANCE = 260;
const MIN_BUILD_SLOTS = 2;
/** More slots would not fit the building ring of the 3D island. */
export const MAX_BUILD_SLOTS = 8;
export const MIN_ISLAND_SIZE = 0.5;
export const MAX_ISLAND_SIZE = 6;

const NAME_STARTS = [
  'Möwen',
  'Korallen',
  'Nebel',
  'Sonnen',
  'Wind',
  'Perlen',
  'Bernstein',
  'Salz',
  'Muschel',
  'Palmen',
  'Robben',
  'Delfin',
  'Krabben',
  'Anker',
  'Seestern',
  'Lagunen',
  'Tang',
  'Kormoran',
  'Brandungs',
  'Schildkröten',
];
const NAME_ENDS = ['insel', 'holm', 'riff', 'kap', 'bucht', 'sand', 'eiland', 'wacht', 'hafen'];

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

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/** Seeded dice for the generator (separate from the game's own random numbers). */
function dice(seed: number) {
  let state: RngState = createRng(seed);
  const roll = () => {
    const [value, next] = nextFloat(state);
    state = next;
    return value;
  };
  return {
    roll,
    /** Uniform in [-1, 1]. */
    spread: () => roll() * 2 - 1,
    int: (min: number, max: number) => min + Math.floor(roll() * (max - min + 1)),
    pick: <T>(items: readonly T[]): T => items[Math.floor(roll() * items.length)] as T,
  };
}
type Dice = ReturnType<typeof dice>;

function scaleRisk(
  wind: number,
  storm: number,
  factor: number,
): Pick<IslandSetup, 'windRisk' | 'stormRisk'> {
  const stormRisk = Math.min(60, Math.round(storm * factor));
  const windRisk = Math.min(100 - stormRisk, Math.round(wind * factor));
  return { windRisk, stormRisk };
}

function isFree(
  placed: Iterable<{ x: number; y: number }>,
  candidate: { x: number; y: number },
): boolean {
  for (const p of placed) {
    if (Math.hypot(p.x - candidate.x, p.y - candidate.y) < MIN_ISLAND_DISTANCE) return false;
  }
  return true;
}

/** A free spot on a ring around the origin, widening the ring when the sea gets crowded. */
function placeOnRing(
  placed: Map<string, { x: number; y: number }>,
  base: number,
  d: Dice,
): { x: number; y: number } | null {
  for (let attempt = 0; attempt < 300; attempt++) {
    const radius = base * (0.85 + d.roll() * 0.3) * (1 + Math.floor(attempt / 40) * 0.15);
    const angle = d.roll() * Math.PI * 2;
    const candidate = {
      x: Math.round(Math.cos(angle) * radius),
      y: Math.round(Math.sin(angle) * radius),
    };
    if (isFree(placed.values(), candidate)) return candidate;
  }
  return null;
}

/**
 * New directions for every island, keeping its distance from home roughly as in the
 * template so cheap islands stay close and expensive ones far away.
 */
function randomPositions(
  islands: readonly IslandSetup[],
  home: IslandSetup,
  d: Dice,
): Map<string, { x: number; y: number }> {
  const result = new Map<string, { x: number; y: number }>([[home.id, { x: 0, y: 0 }]]);
  const others = islands
    .filter((i) => i.id !== home.id)
    .sort((a, b) => (a.unlockCost ?? 0) - (b.unlockCost ?? 0));
  for (const island of others) {
    const offset = {
      x: island.position.x - home.position.x,
      y: island.position.y - home.position.y,
    };
    const base = Math.max(MIN_ISLAND_DISTANCE, Math.hypot(offset.x, offset.y));
    // Practically unreachable fallback: the template position.
    result.set(island.id, placeOnRing(result, base, d) ?? offset);
  }
  return result;
}

/** Average base price of every good sold or bought somewhere in the template. */
function averagePrices(islands: readonly IslandSetup[]): Map<GoodId, number> {
  const sums = new Map<GoodId, { total: number; count: number }>();
  for (const island of islands)
    for (const m of island.market) {
      const entry = sums.get(m.good) ?? { total: 0, count: 0 };
      entry.total += m.basePrice;
      entry.count += 1;
      sums.set(m.good, entry);
    }
  return new Map([...sums].map(([good, s]) => [good, s.total / s.count]));
}

function priceOf(value: number): number {
  return Math.max(10, roundTo(value, 10));
}

/** A new island with one or two deposits, a market for their goods and a few wishes. */
function extraIsland(
  index: number,
  position: { x: number; y: number },
  defs: GameDefinitions,
  prices: Map<GoodId, number>,
  usedNames: Set<string>,
  d: Dice,
): { island: IslandSetup; contract: ContractTemplate | null } {
  let name = '';
  for (let attempt = 0; attempt < 50 && (!name || usedNames.has(name)); attempt++) {
    name = d.pick(NAME_STARTS) + d.pick(NAME_ENDS);
  }
  if (usedNames.has(name)) name = `${name} ${index + 1}`;
  usedNames.add(name);

  const depositTypes = Object.values(defs.buildings)
    .filter((b) => b.requiresDeposit && (b.outputs[0] ? prices.has(b.outputs[0].good) : false))
    .map((b) => b.id)
    .sort();
  const deposits: string[] = [];
  const depositCount = d.roll() < 0.45 ? 2 : 1;
  while (deposits.length < Math.min(depositCount, depositTypes.length)) {
    const type = d.pick(depositTypes);
    if (!deposits.includes(type)) deposits.push(type);
  }

  const market: MarketGoodSetup[] = [];
  const produced = new Set<GoodId>();
  for (const type of deposits) {
    const good = defs.buildings[type]?.outputs[0]?.good;
    const avg = good ? prices.get(good) : undefined;
    if (!good || avg === undefined || produced.has(good)) continue;
    produced.add(good);
    const target = d.int(10, 15) * 10;
    market.push({
      good,
      basePrice: priceOf(avg * (0.75 + d.roll() * 0.15)),
      targetStock: target,
      stock: target,
      supplyPerDay: d.int(12, 22),
      demandPerDay: d.int(5, 12),
    });
  }
  const wanted = [...prices.keys()].filter((g) => !produced.has(g)).sort();
  const wishes: GoodId[] = [];
  const wishCount = d.int(3, 5);
  while (wishes.length < Math.min(wishCount, wanted.length)) {
    const good = d.pick(wanted);
    if (!wishes.includes(good)) wishes.push(good);
  }
  for (const good of wishes) {
    const target = d.int(6, 12) * 10;
    market.push({
      good,
      basePrice: priceOf((prices.get(good) ?? 100) * (1.1 + d.roll() * 0.25)),
      targetStock: target,
      stock: Math.round(target * (0.1 + d.roll() * 0.3)),
      supplyPerDay: d.int(0, 4),
      demandPerDay: d.int(10, 25),
    });
  }

  const distance = Math.hypot(position.x, position.y);
  const unlockCost = Math.max(
    5_000_00,
    roundTo((distance * 45_00 - 8_000_00) * (0.8 + d.roll() * 0.4), 100_00),
  );
  const depositNames = deposits.map((t) => defs.buildings[t]?.name ?? t).join(' und ');
  const id = `isle-${index + 1}`;
  const firstWish = wishes[0];
  const contract: ContractTemplate | null = firstWish
    ? {
        good: firstWish,
        islandId: id,
        minAmount: d.int(2, 3) * 10,
        maxAmount: d.int(4, 6) * 10,
        premiumPercent: d.int(35, 55),
        durationDays: d.int(8, 12),
        minReputation: d.int(5, 13) * 5,
      }
    : null;
  return {
    island: {
      id,
      name,
      description: `Unbekanntes Eiland weit draußen${depositNames ? `, Platz für ${depositNames}` : ''}.`,
      position,
      buildSlots: d.int(3, 5),
      storageCapacity: d.int(12, 25) * 10,
      unlockCost,
      deposits,
      market,
      windRisk: d.int(15, 30),
      stormRisk: d.int(3, 15),
      size: 0.8 + d.roll() * 0.6,
    },
    contract,
  };
}

/** The scenario with the world settings applied; the template itself is not changed. */
export function generateWorld(
  defs: GameDefinitions,
  scenario: ScenarioDef,
  settings: WorldSettings,
): ScenarioDef {
  const homeId = scenario.ships[0]?.islandId ?? scenario.islands[0]?.id ?? '';
  const home = scenario.islands.find((i) => i.id === homeId) ?? scenario.islands[0];
  if (!home) return scenario;

  // Separate dice per concern, so changing one option keeps the rest of the world.
  const layoutDice = dice(settings.seed ^ 0x9e3779b9);
  const extraDice = dice(settings.seed ^ 0x85ebca6b);
  const varyDice = dice(settings.seed ^ 0xc2b2ae35);

  const positions =
    settings.layout === 'random'
      ? randomPositions(scenario.islands, home, layoutDice)
      : new Map(
          scenario.islands.map((i) => [
            i.id,
            { x: i.position.x - home.position.x, y: i.position.y - home.position.y },
          ]),
        );

  // Generated islands go to the outskirts, beyond most of the template's islands.
  const reach = Math.max(
    MIN_ISLAND_DISTANCE * 2,
    ...[...positions.values()].map((p) => Math.hypot(p.x, p.y)),
  );
  const prices = averagePrices(scenario.islands);
  const usedNames = new Set(scenario.islands.map((i) => i.name));
  const extras: IslandSetup[] = [];
  const contracts: ContractTemplate[] = [];
  for (let i = 0; i < EXTRA_ISLANDS[settings.extraIslands]; i++) {
    // Rings further out the more islands there are, so the outskirts do not get crowded.
    const ring = reach * (0.75 + extraDice.roll() * 0.55 + i * 0.05);
    const spot = placeOnRing(positions, ring, extraDice);
    if (!spot) continue;
    const { island, contract } = extraIsland(i, spot, defs, prices, usedNames, extraDice);
    positions.set(island.id, spot);
    extras.push(island);
    if (contract) contracts.push(contract);
  }

  const distance = DISTANCE[settings.mapSize];
  const supply = SUPPLY[settings.resources];
  const area = ISLAND_SIZE[settings.islandSize];
  const spread = VARIATION[settings.variation];
  const vary = (amount: number) => 1 + spread * amount * varyDice.spread();

  const islands = [...scenario.islands, ...extras].map((island): IslandSetup => {
    const position = positions.get(island.id) ?? island.position;
    const minSlots = Math.max(MIN_BUILD_SLOTS, island.buildings?.length ?? 0);
    const slotShift = spread === 0 ? 0 : Math.round(varyDice.spread() * spread * 5);
    const size = clamp(
      (island.size ?? 1) * area.size * vary(1.5),
      MIN_ISLAND_SIZE,
      MAX_ISLAND_SIZE,
    );
    const weather = WEATHER[settings.weather] * vary(1.5);
    return {
      ...island,
      position: { x: Math.round(position.x * distance), y: Math.round(position.y * distance) },
      buildSlots: clamp(
        island.buildSlots + SLOTS[settings.resources] + area.slots + slotShift,
        minSlots,
        Math.max(minSlots, MAX_BUILD_SLOTS),
      ),
      storageCapacity: Math.max(
        roundTo(island.storageCapacity * area.storage, 10),
        ...(island.storage ?? []).map((s) => s.amount),
      ),
      ...scaleRisk(island.windRisk ?? 0, island.stormRisk ?? 0, weather),
      ...(island.unlockCost === undefined
        ? {}
        : { unlockCost: roundTo(island.unlockCost * PRICES[settings.islandPrices], 100_00) }),
      ...(size === 1 ? {} : { size: Math.round(size * 100) / 100 }),
      market: island.market.map((m) => {
        const flow = supply * vary(1);
        return {
          ...m,
          basePrice: spread === 0 ? m.basePrice : priceOf(m.basePrice * vary(0.6)),
          supplyPerDay: Math.round(m.supplyPerDay * flow),
          stock: Math.round(m.stock * flow),
        };
      }),
    };
  });

  return {
    ...scenario,
    startMoney: roundTo(scenario.startMoney * MONEY[settings.startMoney], 100_00),
    eventChancePercent: Math.min(
      60,
      Math.round(scenario.eventChancePercent * EVENTS[settings.events]),
    ),
    contractTemplates: [...scenario.contractTemplates, ...contracts],
    islands,
  };
}
