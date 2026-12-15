import type { ScenarioDef } from '../../core/index.ts';
import { market } from './market.ts';

/**
 * Campaign 1 with the guided first steps: two islands, one food chain, one rickety cutter.
 * West Bay grows grain cheaply; East Cape pays well for bread.
 */
export const starterScenario: ScenarioDef = {
  id: 'starter',
  name: 'Zwei Inseln',
  mode: 'campaign',
  description:
    'Der Einstieg: Getreide aus Westbucht, Brot für Ostkap. Lerne Produktion, Routen, Verträge und Verkaufsaufträge kennen.',
  tutorial: true,
  timeLimitDays: 55,
  goals: [
    { id: 'bakery', kind: 'building', buildingType: 'bakery', count: 1 },
    { id: 'contracts', kind: 'contracts', count: 3 },
    { id: 'money', kind: 'money', amount: 16_000_00 },
  ],
  startMoney: 12_000_00,
  fuelBasePrice: 1_50,
  eventChancePercent: 10,
  contractTemplates: [
    {
      good: 'bread',
      islandId: 'east-cape',
      minAmount: 30,
      maxAmount: 50,
      premiumPercent: 45,
      durationDays: 5,
    },
    {
      good: 'flour',
      islandId: 'east-cape',
      minAmount: 15,
      maxAmount: 30,
      premiumPercent: 35,
      durationDays: 4,
    },
    {
      good: 'bread',
      islandId: 'west-bay',
      minAmount: 20,
      maxAmount: 40,
      premiumPercent: 60,
      durationDays: 6,
    },
  ],
  islands: [
    {
      id: 'west-bay',
      name: 'Westbucht',
      description: 'Fruchtbares Ackerland, Getreide ist hier billig.',
      position: { x: 0, y: 0 },
      buildSlots: 4,
      storageCapacity: 100,
      windRisk: 20,
      stormRisk: 4,
      buildings: ['farm'],
      market: [
        market('grain', 2_00, 200, 40, 30),
        market('flour', 7_00, 100, 10, 10, 80),
        market('bread', 12_00, 100, 20, 20),
      ],
    },
    {
      id: 'east-cape',
      name: 'Ostkap',
      description: 'Hungrige Hafenstadt, zahlt gut für Brot.',
      position: { x: 180, y: 240 },
      buildSlots: 3,
      storageCapacity: 100,
      windRisk: 25,
      stormRisk: 6,
      market: [
        market('grain', 3_00, 100, 5, 10, 60),
        market('flour', 9_00, 80, 5, 10, 40),
        market('bread', 20_00, 120, 10, 45, 60),
      ],
    },
  ],
  ships: [{ type: 'wooden-cutter', name: 'Alte Möwe', islandId: 'west-bay' }],
};
