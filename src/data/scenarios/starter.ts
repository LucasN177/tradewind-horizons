import type { ScenarioDef } from '../../core/index.ts';

/**
 * Starter scenario for milestone 1: two islands, one production chain and one rickety wooden cutter.
 * West Bay grows grain cheaply; East Cape pays well for bread.
 */
export const starterScenario: ScenarioDef = {
  id: 'starter',
  name: 'Zwei Inseln',
  startMoney: 12_000_00,
  islands: [
    {
      id: 'west-bay',
      name: 'Westbucht',
      position: { x: 0, y: 0 },
      buildSlots: 4,
      storageCapacity: 100,
      buildings: ['farm'],
      market: [
        {
          good: 'grain',
          basePrice: 2_00,
          targetStock: 200,
          stock: 200,
          supplyPerDay: 40,
          demandPerDay: 30,
        },
        {
          good: 'flour',
          basePrice: 7_00,
          targetStock: 100,
          stock: 80,
          supplyPerDay: 10,
          demandPerDay: 10,
        },
        {
          good: 'bread',
          basePrice: 12_00,
          targetStock: 100,
          stock: 100,
          supplyPerDay: 20,
          demandPerDay: 20,
        },
      ],
    },
    {
      id: 'east-cape',
      name: 'Ostkap',
      position: { x: 300, y: 400 },
      buildSlots: 3,
      storageCapacity: 100,
      market: [
        {
          good: 'grain',
          basePrice: 3_00,
          targetStock: 100,
          stock: 60,
          supplyPerDay: 5,
          demandPerDay: 10,
        },
        {
          good: 'flour',
          basePrice: 9_00,
          targetStock: 80,
          stock: 40,
          supplyPerDay: 5,
          demandPerDay: 10,
        },
        {
          good: 'bread',
          basePrice: 20_00,
          targetStock: 120,
          stock: 60,
          supplyPerDay: 10,
          demandPerDay: 40,
        },
      ],
    },
  ],
  ships: [{ type: 'wooden-cutter', name: 'Alte Möwe', islandId: 'west-bay' }],
};
