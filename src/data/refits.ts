import type { RefitDef, RefitId } from '../core/model/definitions.ts';

/**
 * Ship refits, fitted at a shipyard (home island or a head office). One per slot: 1 slot for
 * first-tier ships, 2 for the second tier, 3 from the third. Those marked `blueprint` need one
 * first (see systems/blueprints.ts), unless blueprints are switched off.
 */
export const refits: Readonly<Record<RefitId, RefitDef>> = {
  copperHull: {
    id: 'copperHull',
    name: 'Kupferbeschlag',
    description: 'Glatter Rumpf: 8 % schneller',
    cost: 2_500_00,
    speedPercent: 8,
  },
  ecoEngine: {
    id: 'ecoEngine',
    name: 'Sparmotor',
    description: '20 % weniger Treibstoff',
    cost: 3_000_00,
    fuelPercent: -20,
  },
  deckCrane: {
    id: 'deckCrane',
    name: 'Bordkran',
    description: 'Lädt mit eigenem Kran (mindestens 60 Einheiten pro Stunde)',
    cost: 4_000_00,
    ownGearUnitsPerHour: 60,
  },
  reinforcedHull: {
    id: 'reinforcedHull',
    name: 'Verstärkter Rumpf',
    description: 'Halber Verschleiß, dafür 3 % langsamer',
    cost: 3_500_00,
    wearPercent: -50,
    speedPercent: -3,
  },
  radar: {
    id: 'radar',
    name: 'Radar',
    description: 'Sieht 250 sm weiter in den Nebel',
    cost: 4_500_00,
    blueprint: true,
    sightBonus: 250,
  },
  stabilizers: {
    id: 'stabilizers',
    name: 'Stabilisatoren',
    description: 'Läuft auch im Sturm aus',
    cost: 6_000_00,
    blueprint: true,
    stormproof: true,
  },
  turbocharger: {
    id: 'turbocharger',
    name: 'Turbolader',
    description: '15 % schneller, 10 % mehr Treibstoff',
    cost: 7_000_00,
    blueprint: true,
    speedPercent: 15,
    fuelPercent: 10,
  },
  hybridDrive: {
    id: 'hybridDrive',
    name: 'Hybridantrieb',
    description: '40 % weniger Treibstoff',
    cost: 8_000_00,
    blueprint: true,
    fuelPercent: -40,
  },
};
