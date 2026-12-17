import { isDiscovered, type BuildingDef, type GameState, type IslandState } from '../core/index.ts';
import { definitions } from '../data/index.ts';

/** Islands in switcher order: main island, own islands by name, then the others by name. */
export function switcherIslands(game: GameState): IslandState[] {
  const home = game.world.homeIslandId;
  const rank = (i: IslandState) => (i.id === home ? 0 : i.unlocked ? 1 : 2);
  return Object.values(game.islands)
    .filter((i) => isDiscovered(game, i))
    .sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name, 'de'));
}

/**
 * Whether the island can feed the building's inputs itself: each one is in its storage, offered
 * by its market or made by one of its buildings. Buildings without inputs always qualify.
 */
export function inputsAvailable(game: GameState, island: IslandState, def: BuildingDef): boolean {
  const made = new Set(
    Object.values(game.buildings)
      .filter((b) => b.islandId === island.id)
      .flatMap((b) => definitions.buildings[b.type]?.outputs.map((o) => o.good) ?? []),
  );
  return def.inputs.every(({ good }) => {
    if ((island.storage[good] ?? 0) > 0 || made.has(good)) return true;
    const market = island.market[good];
    return market !== undefined && (market.stock > 0 || market.supplyPerDay > 0);
  });
}

export type BuildStage = 'raw' | 'first' | 'further' | 'service';

/** Build menu tabs in order. */
export const BUILD_STAGES: readonly {
  id: BuildStage;
  icon: string;
  label: string;
  text: string;
}[] = [
  { id: 'raw', icon: '🌾', label: 'Rohstoffe', text: 'Gewinnen Rohstoffe ohne Zutaten' },
  {
    id: 'first',
    icon: '⚙️',
    label: 'Verarbeitung',
    text: 'Verarbeiten Rohstoffe zu ersten Waren',
  },
  {
    id: 'further',
    icon: '🏭',
    label: 'Weiterverarbeitung',
    text: 'Machen aus verarbeiteten Waren höherwertige',
  },
  {
    id: 'service',
    icon: '🏛️',
    label: 'Stadt & Hafen',
    text: 'Wohnen, Handel, Schutz und Hafen: produzieren keine Waren',
  },
];

let goodStages: Map<string, number> | null = null;

/** Processing stage of each good: 0 = raw material, 1 = made from raw materials, and so on. */
function stagesOfGoods(): Map<string, number> {
  if (goodStages) return goodStages;
  const stages = new Map<string, number>();
  const producers = Object.values(definitions.buildings).filter((b) => b.outputs.length > 0);
  // Relax until nothing changes; each good takes its cheapest way of being made.
  for (let round = 0; round < 20; round++) {
    let changed = false;
    for (const b of producers) {
      const inputs = b.inputs.map((i) => stages.get(i.good));
      if (inputs.some((s) => s === undefined)) continue;
      const stage = inputs.length === 0 ? 0 : 1 + Math.max(...(inputs as number[]));
      for (const { good } of b.outputs) {
        const known = stages.get(good);
        if (known === undefined || stage < known) {
          stages.set(good, stage);
          changed = true;
        }
      }
    }
    if (!changed) break;
  }
  goodStages = stages;
  return stages;
}

/** Which build menu tab a building belongs to. */
export function buildingStage(def: BuildingDef): BuildStage {
  if (def.outputs.length === 0) return 'service';
  if (def.inputs.length === 0) return 'raw';
  const stages = stagesOfGoods();
  const deepest = Math.max(...def.inputs.map((i) => stages.get(i.good) ?? 0));
  return deepest === 0 ? 'first' : 'further';
}
