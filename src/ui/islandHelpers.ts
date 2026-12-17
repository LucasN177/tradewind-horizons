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
