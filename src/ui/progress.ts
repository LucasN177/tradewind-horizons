import { TICKS_PER_DAY, type GameState } from '../core/index.ts';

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
