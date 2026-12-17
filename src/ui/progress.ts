import {
  refitsActive,
  blueprintsActive,
  companyRank,
  hasBlueprint,
  hasRank,
  TICKS_PER_DAY,
  type GameState,
  type RankDef,
} from '../core/index.ts';
import { definitions } from '../data/index.ts';
import { buildingIcon, portIcon, shipIcon } from './icons.ts';

/** Days left in a campaign, or null in endless mode. */
export function daysLeft(game: GameState): number | null {
  const limit = game.progress.timeLimitTick;
  return limit === null ? null : Math.max(0, Math.ceil((limit - game.tick) / TICKS_PER_DAY));
}

export function reputationLabel(reputation: number): string {
  if (reputation >= 80) return 'Hervorragend';
  if (reputation >= 60) return 'Gut';
  if (reputation >= 40) return 'Solide';
  if (reputation >= 20) return 'Zweifelhaft';
  return 'Miserabel';
}

/** The company's rank with its definition (ranks come from src/data/ranks.ts). */
export function currentRank(game: GameState): { index: number; rank: RankDef | undefined } {
  const index = companyRank(game, definitions);
  return { index, rank: definitions.ranks?.[index] };
}

/** "🔒 Ab Stufe 🏛️ Handelshaus (Ansehen 75)", or null when the company is ranked high enough. */
export function rankLock(game: GameState, required: number | undefined): string | null {
  if (hasRank(game, definitions, required)) return null;
  const rank = definitions.ranks?.[required ?? 0];
  return rank ? `🔒 Ab Stufe ${rank.icon} ${rank.name} (Ansehen ${rank.minReputation})` : null;
}

/** "📐 Braucht einen Bauplan …", or null when the company has it (or blueprints are off). */
export function blueprintLock(game: GameState, id: string): string | null {
  if (hasBlueprint(game, definitions, id)) return null;
  return '📐 Braucht einen Bauplan: aus einem Wrack, einem Bauplan-Vertrag oder einem Etappenziel';
}

/** Rank first, then blueprint: the first reason something cannot be bought yet. */
export function unlockLock(
  game: GameState,
  id: string,
  requiredRank: number | undefined,
): string | null {
  return rankLock(game, requiredRank) ?? blueprintLock(game, id);
}

/** Ships and buildings that need a blueprint, with whether the company has it. */
export function blueprintList(game: GameState): { id: string; label: string; known: boolean }[] {
  if (!blueprintsActive(game)) return [];
  return [
    ...Object.values(definitions.ships)
      .filter((d) => d.blueprint)
      .map((d) => ({ id: d.id, label: `${shipIcon(d.id)} ${d.name}` })),
    ...Object.values(definitions.buildings)
      .filter((d) => d.blueprint)
      .map((d) => ({ id: d.id, label: `${buildingIcon(d.id)} ${d.name}` })),
    ...(refitsActive(game) ? Object.values(definitions.refits ?? {}) : [])
      .filter((d) => d.blueprint)
      .map((d) => ({ id: d.id, label: `🛠️ ${d.name}` })),
  ].map((b) => ({ ...b, known: hasBlueprint(game, definitions, b.id) }));
}

/** What each rank unlocks: buildings, ships and port levels that need exactly that rank. */
export function rankUnlocks(rank: number): string[] {
  return [
    ...Object.values(definitions.buildings)
      .filter((d) => d.requiresRank === rank)
      .map((d) => `${buildingIcon(d.id)} ${d.name}`),
    ...Object.values(definitions.ships)
      .filter((d) => d.requiresRank === rank)
      .map((d) => `${shipIcon(d.id)} ${d.name}`),
    ...definitions.ports.flatMap((p, level) =>
      p.requiresRank === rank ? [`${portIcon(level)} ${p.name}`] : [],
    ),
  ];
}
