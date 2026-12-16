import type { PortLevelDef } from '../core/index.ts';

/** Port development from a wooden jetty to a container terminal. Money in cents. */
export const ports: readonly PortLevelDef[] = [
  {
    name: 'Holzsteg',
    berths: 1,
    unitsPerHour: 20,
    baseHandlingTicks: 30,
    demurragePerHour: 10_00,
    upgradeCost: 0,
    upkeepPerDay: 0,
  },
  {
    name: 'Kaimauer mit Mobilkran',
    berths: 2,
    unitsPerHour: 60,
    baseHandlingTicks: 20,
    demurragePerHour: 15_00,
    upgradeCost: 6_000_00,
    upgradeMaterials: [{ good: 'planks', amount: 30 }],
    upkeepPerDay: 30_00,
  },
  {
    name: 'Stückgut-Terminal',
    berths: 3,
    unitsPerHour: 150,
    baseHandlingTicks: 15,
    demurragePerHour: 25_00,
    upgradeCost: 20_000_00,
    requiresRank: 1,
    upgradeMaterials: [
      { good: 'planks', amount: 60 },
      { good: 'steel', amount: 30 },
    ],
    upkeepPerDay: 80_00,
  },
  {
    name: 'Containerterminal',
    berths: 4,
    unitsPerHour: 400,
    baseHandlingTicks: 10,
    demurragePerHour: 40_00,
    upgradeCost: 60_000_00,
    requiresRank: 3,
    upgradeMaterials: [{ good: 'steel', amount: 80 }],
    upkeepPerDay: 200_00,
  },
];
