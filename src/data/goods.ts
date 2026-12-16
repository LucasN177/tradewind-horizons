import type { GoodDef } from '../core/index.ts';

/** Goods grow with the player: food first, then fish, timber, building materials, steel and electronics. */
export const goods = {
  grain: { id: 'grain', name: 'Getreide', bulk: true },
  flour: { id: 'flour', name: 'Mehl' },
  bread: { id: 'bread', name: 'Brot' },
  fish: { id: 'fish', name: 'Frischfisch', refrigerated: true },
  cannedFish: { id: 'cannedFish', name: 'Fischkonserven' },
  logs: { id: 'logs', name: 'Rundholz', bulk: true },
  planks: { id: 'planks', name: 'Bretter' },
  ore: { id: 'ore', name: 'Eisenerz', bulk: true },
  coal: { id: 'coal', name: 'Kohle', bulk: true },
  steel: { id: 'steel', name: 'Stahl' },
  copper: { id: 'copper', name: 'Kupfer' },
  electronics: { id: 'electronics', name: 'Elektronik' },
  limestone: { id: 'limestone', name: 'Kalkstein', bulk: true },
  cement: { id: 'cement', name: 'Zement' },
  cotton: { id: 'cotton', name: 'Baumwolle', bulk: true },
  yarn: { id: 'yarn', name: 'Garn' },
  cloth: { id: 'cloth', name: 'Stoff' },
  clothing: { id: 'clothing', name: 'Kleidung' },
  sugarcane: { id: 'sugarcane', name: 'Zuckerrohr', bulk: true },
  sugar: { id: 'sugar', name: 'Zucker' },
  barrels: { id: 'barrels', name: 'Fässer' },
  rum: { id: 'rum', name: 'Rum' },
  coffeeBeans: { id: 'coffeeBeans', name: 'Rohkaffee', bulk: true },
  coffee: { id: 'coffee', name: 'Kaffee' },
  cocoa: { id: 'cocoa', name: 'Kakaobohnen', bulk: true },
  chocolate: { id: 'chocolate', name: 'Schokolade' },
  fruit: { id: 'fruit', name: 'Früchte', refrigerated: true },
  juice: { id: 'juice', name: 'Saft' },
  jam: { id: 'jam', name: 'Konfitüre' },
  crabs: { id: 'crabs', name: 'Krabben', refrigerated: true },
  smokedFish: { id: 'smokedFish', name: 'Räucherfisch' },
} as const satisfies Record<string, GoodDef>;

export type KnownGoodId = keyof typeof goods;
