/** Symbols for goods, buildings and harbour levels, used across the panels. */

const GOOD_ICONS: Record<string, string> = {
  grain: '🌾',
  flour: '🍚',
  bread: '🍞',
  fish: '🐟',
  cannedFish: '🥫',
  logs: '🪵',
  planks: '🪚',
  ore: '🪨',
  coal: '⚫',
  steel: '🔩',
  copper: '🟠',
  electronics: '💡',
  limestone: '⚪',
  cement: '🧱',
  cotton: '☁️',
  yarn: '🧶',
  cloth: '🧵',
  clothing: '👕',
  sugarcane: '🎋',
  sugar: '🍬',
  barrels: '🛢️',
  rum: '🍾',
  coffeeBeans: '🫘',
  coffee: '☕',
  cocoa: '🌰',
  chocolate: '🍫',
  fruit: '🍑',
  juice: '🧃',
  jam: '🍯',
  crabs: '🦐',
  smokedFish: '🐟',
  sand: '⏳',
  glass: '🍶',
  windows: '🪟',
};

const BUILDING_ICONS: Record<string, string> = {
  farm: '🚜',
  mill: '⚙️',
  bakery: '🥖',
  fishery: '🎣',
  cannery: '🥫',
  forestry: '🌲',
  sawmill: '🪚',
  ironMine: '⛏️',
  coalMine: '⛏️',
  copperMine: '⛏️',
  steelworks: '🏭',
  electronicsFactory: '🔌',
  quarry: '⛰️',
  cementWorks: '🗜️',
  cottonFarm: '🌱',
  spinningMill: '🧶',
  weavingMill: '🪡',
  clothingFactory: '👕',
  sugarPlantation: '🎋',
  sugarMill: '🍬',
  cooperage: '🛢️',
  distillery: '🍾',
  coffeePlantation: '🫘',
  roastery: '☕',
  cocoaPlantation: '🌰',
  chocolateFactory: '🍫',
  housing: '🏘️',
  townhouses: '🏙️',
  marketHall: '🏛️',
  hotel: '🏨',
  shippingOffice: '🏢',
  designOffice: '📐',
  coastGuard: '🛡️',
  lighthouse: '🗼',
  canal: '🚧',
  pilotStation: '🧭',
  shipyard: '⚓',
  dryDock: '🛠️',
  heavyCrane: '🏗️',
  coldStore: '🧊',
  orchard: '🍑',
  juicePress: '🧃',
  jamKitchen: '🍯',
  fishFarm: '🐠',
  crabCutter: '🦐',
  smokehouse: '🔥',
  sandPit: '🏜️',
  glassworks: '🔥',
  glazier: '🪟',
};

/** Jetty, quay wall, break-bulk terminal, container terminal. */
const PORT_ICONS = ['🪵', '🧱', '🏗️', '🚢'];

export function goodIcon(good: string): string {
  return GOOD_ICONS[good] ?? '📦';
}

export function buildingIcon(type: string): string {
  return BUILDING_ICONS[type] ?? '🏠';
}

export function portIcon(level: number): string {
  return PORT_ICONS[level] ?? '⚓';
}

const SHIP_ICONS: Record<string, string> = {
  'wooden-cutter': '⛵',
  coaster: '🛥️',
  multipurpose: '🚢',
  reefer: '🧊',
  feeder: '🚢',
  tug: '⚓',
  icebreaker: '🧊',
  research: '🔭',
  salvage: '🛟',
  ferry: '⛴️',
  bulker: '⛏️',
  megaBox: '🏗️',
  patrol: '🚨',
};

export function shipIcon(type: string): string {
  return SHIP_ICONS[type] ?? '🚢';
}

const ACTION_ICONS: Record<string, string> = {
  load: '🏗️',
  unload: '📦',
  sell: '💰',
  deliver: '📜',
};

/** Route stop tasks: load, unload into storage, sell at the market, deliver to a contract. */
export function actionIcon(type: string): string {
  return ACTION_ICONS[type] ?? '•';
}
