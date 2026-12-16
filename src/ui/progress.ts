import {
  companyRank,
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
