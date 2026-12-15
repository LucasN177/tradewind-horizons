import { TICKS_PER_HOUR, type BuildingDef } from '../core/index.ts';

const CYCLE = 2 * TICKS_PER_HOUR;

/**
 * Production chains (money in cents):
 * food: farm → mill → bakery · fish: fishery → cannery · timber: forestry → sawmill ·
 * steel: iron mine + coal mine → steelworks · electronics: copper mine + steel → factory.
 * Deposit-bound buildings (requiresDeposit) only work on islands with that deposit.
 */
export const buildings = {
  farm: {
    id: 'farm',
    name: 'Getreidefarm',
    cost: 1_500_00,
    upkeepPerDay: 20_00,
    cycleTicks: CYCLE,
    inputs: [],
    outputs: [{ good: 'grain', amount: 2 }],
  },
  mill: {
    id: 'mill',
    name: 'Mühle',
    cost: 2_500_00,
    upkeepPerDay: 35_00,
    cycleTicks: CYCLE,
    inputs: [{ good: 'grain', amount: 2 }],
    outputs: [{ good: 'flour', amount: 1 }],
  },
  bakery: {
    id: 'bakery',
    name: 'Bäckerei',
    cost: 3_000_00,
    upkeepPerDay: 35_00,
    cycleTicks: CYCLE,
    inputs: [{ good: 'flour', amount: 1 }],
    outputs: [{ good: 'bread', amount: 2 }],
  },
  fishery: {
    id: 'fishery',
    name: 'Fischerei',
    cost: 2_500_00,
    upkeepPerDay: 30_00,
    cycleTicks: CYCLE,
    inputs: [],
    outputs: [{ good: 'fish', amount: 3 }],
    requiresDeposit: true,
  },
  cannery: {
    id: 'cannery',
    name: 'Konservenfabrik',
    cost: 4_500_00,
    upkeepPerDay: 50_00,
    cycleTicks: CYCLE,
    inputs: [{ good: 'fish', amount: 3 }],
    outputs: [{ good: 'cannedFish', amount: 2 }],
  },
  forestry: {
    id: 'forestry',
    name: 'Forsthof',
    cost: 2_000_00,
    upkeepPerDay: 25_00,
    cycleTicks: CYCLE,
    inputs: [],
    outputs: [{ good: 'logs', amount: 3 }],
    requiresDeposit: true,
  },
  sawmill: {
    id: 'sawmill',
    name: 'Sägewerk',
    cost: 4_000_00,
    upkeepPerDay: 45_00,
    cycleTicks: CYCLE,
    inputs: [{ good: 'logs', amount: 3 }],
    outputs: [{ good: 'planks', amount: 2 }],
  },
  ironMine: {
    id: 'ironMine',
    name: 'Eisenerzmine',
    cost: 6_000_00,
    upkeepPerDay: 60_00,
    cycleTicks: CYCLE,
    inputs: [],
    outputs: [{ good: 'ore', amount: 3 }],
    requiresDeposit: true,
  },
  coalMine: {
    id: 'coalMine',
    name: 'Kohlemine',
    cost: 5_500_00,
    upkeepPerDay: 55_00,
    cycleTicks: CYCLE,
    inputs: [],
    outputs: [{ good: 'coal', amount: 3 }],
    requiresDeposit: true,
  },
  steelworks: {
    id: 'steelworks',
    name: 'Stahlwerk',
    cost: 15_000_00,
    upkeepPerDay: 150_00,
    cycleTicks: CYCLE,
    inputs: [
      { good: 'ore', amount: 3 },
      { good: 'coal', amount: 3 },
    ],
    outputs: [{ good: 'steel', amount: 3 }],
  },
  copperMine: {
    id: 'copperMine',
    name: 'Kupfermine',
    cost: 8_000_00,
    upkeepPerDay: 80_00,
    cycleTicks: CYCLE,
    inputs: [],
    outputs: [{ good: 'copper', amount: 2 }],
    requiresDeposit: true,
  },
  electronicsFactory: {
    id: 'electronicsFactory',
    name: 'Elektronikwerk',
    cost: 30_000_00,
    upkeepPerDay: 250_00,
    cycleTicks: CYCLE,
    inputs: [
      { good: 'copper', amount: 2 },
      { good: 'steel', amount: 1 },
    ],
    outputs: [{ good: 'electronics', amount: 2 }],
  },
} as const satisfies Record<string, BuildingDef>;
