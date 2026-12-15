import {
  advance,
  TICKS_PER_DAY,
  type GameDefinitions,
  type GameEvent,
  type GameState,
} from '../core/index.ts';
import type { OfflineMode, Settings } from '../persistence/settings.ts';

/** While the app is closed, one real hour equals one in-game day. */
export const OFFLINE_TICKS_PER_REAL_HOUR = TICKS_PER_DAY;
const MS_PER_HOUR = 60 * 60 * 1000;
/** Shorter absences are not worth a summary. */
export const MIN_SUMMARY_TICKS = 60;

export interface OfflineSummary {
  mode: Exclude<OfflineMode, 'off'>;
  realMs: number;
  /** Real time that was simulated (after the cap). */
  countedMs: number;
  ticks: number;
  capped: boolean;
  moneyDelta: number;
  revenue: number;
  goodsSold: number;
  shipArrivals: number;
  contractsCompleted: number;
  contractsFailed: number;
  newOffers: number;
  /** Units added to all island storages (production-only mode). */
  produced: number;
}

export function offlineTicks(
  elapsedMs: number,
  settings: Settings,
): { ticks: number; countedMs: number; capped: boolean } {
  if (settings.offlineMode === 'off' || elapsedMs <= 0)
    return { ticks: 0, countedMs: 0, capped: false };
  const capMs = settings.offlineCapHours * MS_PER_HOUR;
  const countedMs = Math.min(elapsedMs, capMs);
  return {
    ticks: Math.floor((countedMs / MS_PER_HOUR) * OFFLINE_TICKS_PER_REAL_HOUR),
    countedMs,
    capped: elapsedMs > capMs,
  };
}

function storageTotal(state: GameState): number {
  let total = 0;
  for (const island of Object.values(state.islands)) {
    for (const amount of Object.values(island.storage)) total += amount;
  }
  return total;
}

export function summarize(
  before: GameState,
  after: GameState,
  events: readonly GameEvent[],
  base: Pick<OfflineSummary, 'mode' | 'realMs' | 'countedMs' | 'ticks' | 'capped'>,
): OfflineSummary {
  const summary: OfflineSummary = {
    ...base,
    moneyDelta: after.money - before.money,
    revenue: 0,
    goodsSold: 0,
    shipArrivals: 0,
    contractsCompleted: 0,
    contractsFailed: 0,
    newOffers: 0,
    produced: Math.max(0, storageTotal(after) - storageTotal(before)),
  };
  for (const event of events) {
    if (event.type === 'goodsSold') {
      summary.revenue += event.revenue;
      summary.goodsSold += event.amount;
    } else if (event.type === 'shipArrived') summary.shipArrivals += 1;
    else if (event.type === 'contractCompleted') summary.contractsCompleted += 1;
    else if (event.type === 'contractFailed') summary.contractsFailed += 1;
    else if (event.type === 'contractOffered') summary.newOffers += 1;
  }
  return summary;
}

/**
 * Simulates the time the app was closed. Harmful random events are switched off,
 * so nothing is lost that the player could not have reacted to.
 */
export function catchUp(
  state: GameState,
  defs: GameDefinitions,
  elapsedMs: number,
  settings: Settings,
): { state: GameState; events: readonly GameEvent[]; summary: OfflineSummary | null } {
  const { ticks, countedMs, capped } = offlineTicks(elapsedMs, settings);
  if (ticks === 0 || settings.offlineMode === 'off') return { state, events: [], summary: null };
  const mode = settings.offlineMode;
  const result = advance(state, defs, ticks, [], {
    safeMode: true,
    productionOnly: mode === 'production',
  });
  const summary =
    ticks >= MIN_SUMMARY_TICKS
      ? summarize(state, result.state, result.events, {
          mode,
          realMs: elapsedMs,
          countedMs,
          ticks,
          capped,
        })
      : null;
  return { state: result.state, events: result.events, summary };
}
