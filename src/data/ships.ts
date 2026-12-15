import type { ShipDef } from '../core/index.ts';

/** Ship classes, ordered by progression (see docs/01-spielidee.md#setting-moderne-welt-start-ganz-unten). */
export const ships = {
  'wooden-cutter': {
    id: 'wooden-cutter',
    name: 'Alter Holzkutter',
    cost: 4_000_00,
    upkeepPerDay: 60_00,
    capacity: 40,
    speedPerDay: 250,
    fuelPerDay: 20,
    wearPerDay: 3,
    repairCostPerPoint: 20_00,
  },
} as const satisfies Record<string, ShipDef>;
