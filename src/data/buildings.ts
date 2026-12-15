import { TICKS_PER_HOUR, type BuildingDef } from '../core/index.ts';

/** Money values in cents. */
export const buildings = {
  farm: {
    id: 'farm',
    name: 'Getreidefarm',
    cost: 1_500_00,
    upkeepPerDay: 20_00,
    cycleTicks: 2 * TICKS_PER_HOUR,
    inputs: [],
    outputs: [{ good: 'grain', amount: 2 }],
  },
  mill: {
    id: 'mill',
    name: 'Mühle',
    cost: 2_500_00,
    upkeepPerDay: 40_00,
    cycleTicks: 2 * TICKS_PER_HOUR,
    inputs: [{ good: 'grain', amount: 2 }],
    outputs: [{ good: 'flour', amount: 1 }],
  },
  bakery: {
    id: 'bakery',
    name: 'Bäckerei',
    cost: 3_000_00,
    upkeepPerDay: 40_00,
    cycleTicks: 2 * TICKS_PER_HOUR,
    inputs: [{ good: 'flour', amount: 1 }],
    outputs: [{ good: 'bread', amount: 2 }],
  },
} as const satisfies Record<string, BuildingDef>;
