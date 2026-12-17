import { definitions } from '../data/index.ts';

/** Map symbols for deposits (keys are the deposit-bound building types). */
const icons: Record<string, string> = {
  fishery: '🐟',
  forestry: '🌲',
  ironMine: '⛏️',
  coalMine: '🪨',
  copperMine: '🟠',
  quarry: '⛰️',
  cottonFarm: '☁️',
  sugarPlantation: '🎋',
  coffeePlantation: '🫘',
  cocoaPlantation: '🌰',
  orchard: '🍑',
  crabCutter: '🦐',
  sandPit: '🏜️',
};

export function depositIcon(deposit: string): string {
  return icons[deposit] ?? '◆';
}

/** The raw material a deposit yields, e.g. "Eisenerz" for the iron mine. */
export function depositResource(deposit: string): string {
  const good = definitions.buildings[deposit]?.outputs[0]?.good;
  return (good ? definitions.goods[good]?.name : undefined) ?? deposit;
}

/** Symbols for an island label: "🌲⛏️", empty without deposits. */
export function depositIcons(deposits: readonly string[]): string {
  return deposits.map(depositIcon).join('');
}
