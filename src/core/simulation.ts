import {
  checkHavaries,
  moveHurricanes,
  updateFogBanks,
  updateHurricanes,
} from './systems/hazards.ts';
import { applyCommands } from './commands.ts';
import { DEFAULT_OPTIONS, type SimContext, type SimOptions } from './context.ts';
import type { Command } from './model/commands.ts';
import type { GameDefinitions } from './model/definitions.ts';
import type { GameEvent } from './model/events.ts';
import type { GameState } from './model/state.ts';
import { checkContractDeadlines, offerContracts } from './systems/contracts.ts';
import { payUpkeep, updateMarkets } from './systems/daily.ts';
import { collectTolls } from './systems/canals.ts';
import { endExpiredEffects, rollWorldEvent } from './systems/effects.ts';
import { runFleet } from './systems/fleet.ts';
import { checkPirates, updatePirateZones } from './systems/pirates.ts';
import { updateFuelPrice } from './systems/fuel.ts';
import { runProduction } from './systems/production.ts';
import { announceIce } from './systems/ice.ts';
import { discoverIslands, salvageFinds, updateFinds } from './systems/exploration.ts';
import { announceSeason, spoilGoods } from './systems/seasons.ts';
import { updateWeather } from './systems/weather.ts';
import { checkBankruptcy, checkGoals, checkTimeLimit } from './systems/progress.ts';
import { runSellOrders } from './systems/sellOrders.ts';
import { isStartOfDay, TICKS_PER_HOUR } from './time.ts';

export type { SimOptions } from './context.ts';

export interface StepResult {
  readonly state: GameState;
  readonly events: readonly GameEvent[];
}

/**
 * One tick on a working copy.
 * Order: commands → production → fleet → clock → weather/effects/contracts → daily.
 */
function tick(ctx: SimContext, commands: readonly Command[]): void {
  applyCommands(ctx, commands);
  // A finished game stands still until the player continues (continueEndless) or starts anew.
  if (ctx.state.progress.status !== 'running') return;
  runProduction(ctx);
  if (ctx.options.productionOnly) return;

  runFleet(ctx);
  ctx.state.tick += 1;
  updateWeather(ctx);
  endExpiredEffects(ctx);
  checkContractDeadlines(ctx);
  checkTimeLimit(ctx);
  if (ctx.state.tick % TICKS_PER_HOUR === 0) {
    runSellOrders(ctx);
    checkPirates(ctx);
    discoverIslands(ctx);
    salvageFinds(ctx);
    moveHurricanes(ctx);
    checkHavaries(ctx);
    checkGoals(ctx);
  }
  if (isStartOfDay(ctx.state.tick)) {
    checkBankruptcy(ctx);
    payUpkeep(ctx);
    collectTolls(ctx);
    announceSeason(ctx);
    announceIce(ctx);
    spoilGoods(ctx);
    updateMarkets(ctx);
    updateFuelPrice(ctx);
    rollWorldEvent(ctx);
    updatePirateZones(ctx);
    updateFinds(ctx);
    updateFogBanks(ctx);
    updateHurricanes(ctx);
    offerContracts(ctx);
  }
}

/**
 * Advances the simulation by `ticks` ticks. Commands are applied at the start of the first tick.
 * Pure from the outside: the given state is not modified.
 */
export function advance(
  state: Readonly<GameState>,
  defs: GameDefinitions,
  ticks: number,
  commands: readonly Command[] = [],
  options: Partial<SimOptions> = {},
): StepResult {
  if (!Number.isInteger(ticks) || ticks < 0) throw new RangeError(`Invalid tick count ${ticks}`);
  const ctx: SimContext = {
    state: structuredClone(state) as GameState,
    defs,
    events: [],
    options: { ...DEFAULT_OPTIONS, ...options },
  };
  for (let i = 0; i < ticks; i++) tick(ctx, i === 0 ? commands : []);
  if (ticks === 0 && commands.length > 0) applyCommands(ctx, commands);
  return { state: ctx.state, events: ctx.events };
}

/** Advances by exactly one tick. */
export function step(
  state: Readonly<GameState>,
  defs: GameDefinitions,
  commands: readonly Command[] = [],
): StepResult {
  return advance(state, defs, 1, commands);
}
