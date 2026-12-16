import type { RankDef } from '../core/index.ts';

/**
 * Company ranks. The best reputation so far sets the rank, so a rank once reached stays.
 * Reputation starts at 50 and rises by 5 per fulfilled contract.
 */
export const ranks: readonly RankDef[] = [
  { name: 'Kleinreeder', icon: '🛶', minReputation: 0 },
  { name: 'Reederei', icon: '⚓', minReputation: 60 },
  { name: 'Handelshaus', icon: '🏛️', minReputation: 75 },
  { name: 'Konzern', icon: '👑', minReputation: 85 },
];
