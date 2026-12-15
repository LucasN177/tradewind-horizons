/** One tick is one in-game minute. */
export const TICKS_PER_HOUR = 60;
export const TICKS_PER_DAY = 24 * TICKS_PER_HOUR;

export function isStartOfDay(tick: number): boolean {
  return tick > 0 && tick % TICKS_PER_DAY === 0;
}

export function dayOf(tick: number): number {
  return Math.floor(tick / TICKS_PER_DAY);
}
