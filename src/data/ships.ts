import type { ShipDef } from '../core/index.ts';

export const ships = {
  cog: {
    id: 'cog',
    name: 'Küstenfrachter',
    cost: 4_000_00,
    upkeepPerDay: 60_00,
    capacity: 40,
    speedPerDay: 250,
  },
} as const satisfies Record<string, ShipDef>;
