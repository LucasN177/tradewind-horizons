import { emit, type SimContext } from '../context.ts';
import { grantRandomBlueprint } from './blueprints.ts';
import type { GameDefinitions, GoalDef } from '../model/definitions.ts';
import type { GameState, LossReason } from '../model/state.ts';
import { TICKS_PER_DAY } from '../time.ts';
import { spoilageActive } from './seasons.ts';

export const REPUTATION_START = 50;
export const REPUTATION_PER_CONTRACT = 5;
export const REPUTATION_PER_FAILURE = -10;
/** Days in a row with a negative balance (checked at the start of each day) before bankruptcy. */
export const BANKRUPTCY_DAYS = 7;

export function changeReputation(ctx: SimContext, delta: number): void {
  const progress = ctx.state.progress;
  const next = Math.max(0, Math.min(100, progress.reputation + delta));
  if (next === progress.reputation) return;
  progress.reputation = next;
  emit(ctx, { type: 'reputationChanged', reputation: next, delta });
  if (next > progress.bestReputation) {
    const before = rankOf(ctx.defs, progress.bestReputation);
    progress.bestReputation = next;
    const after = rankOf(ctx.defs, next);
    for (let rank = before + 1; rank <= after; rank++) emit(ctx, { type: 'rankReached', rank });
  }
}

/** Index of the highest rank a reputation reaches (0 without ranks). */
export function rankOf(defs: GameDefinitions, reputation: number): number {
  let rank = 0;
  (defs.ranks ?? []).forEach((r, i) => {
    if (reputation >= r.minReputation) rank = i;
  });
  return rank;
}

/** The company's current rank, from the best reputation it ever had. */
export function companyRank(state: Readonly<GameState>, defs: GameDefinitions): number {
  return rankOf(defs, state.progress.bestReputation);
}

/** Whether the company is ranked high enough for something that needs a rank. */
export function hasRank(
  state: Readonly<GameState>,
  defs: GameDefinitions,
  required: number | undefined,
): boolean {
  return !required || !defs.ranks || companyRank(state, defs) >= required;
}

export interface GoalProgress {
  current: number;
  target: number;
}

/** How far a goal is reached (current may exceed target). */
export function goalProgress(state: Readonly<GameState>, goal: GoalDef): GoalProgress {
  switch (goal.kind) {
    case 'money':
      return { current: Math.max(0, state.money), target: goal.amount };
    case 'portLevel':
      return {
        current: Math.max(
          0,
          ...Object.values(state.islands).map((i) => (i.unlocked ? i.portLevel : 0)),
        ),
        target: goal.level,
      };
    case 'ownShip':
      return {
        current: Object.values(state.ships).some((s) => s.type === goal.shipType) ? 1 : 0,
        target: 1,
      };
    case 'contracts':
      return { current: state.progress.contractsCompleted, target: goal.count };
    case 'islands':
      return {
        current: Object.values(state.islands).filter((i) => i.unlocked).length,
        target: goal.count,
      };
    case 'building':
      return {
        current: Object.values(state.buildings).filter((b) => b.type === goal.buildingType).length,
        target: goal.count,
      };
  }
}

export function isGoalReached(state: Readonly<GameState>, goal: GoalDef): boolean {
  const { current, target } = goalProgress(state, goal);
  return current >= target;
}

function lose(ctx: SimContext, reason: LossReason): void {
  ctx.state.progress.status = 'lost';
  ctx.state.progress.lossReason = reason;
  emit(ctx, { type: 'gameLost', reason });
}

/** Records newly reached goals; a campaign is won once all of them are reached. Runs every hour. */
export function checkGoals(ctx: SimContext): void {
  const progress = ctx.state.progress;
  if (progress.status !== 'running') return;
  for (const goal of progress.goals) {
    if (progress.completedGoals.includes(goal.id)) continue;
    if (!isGoalReached(ctx.state, goal)) continue;
    progress.completedGoals.push(goal.id);
    emit(ctx, { type: 'goalCompleted', goalId: goal.id });
    if (goal.blueprint && progress.mode === 'endless') grantRandomBlueprint(ctx, 'milestone');
  }
  if (
    progress.mode === 'campaign' &&
    progress.goals.length > 0 &&
    progress.goals.every((g) => progress.completedGoals.includes(g.id))
  ) {
    progress.status = 'won';
    emit(ctx, { type: 'gameWon' });
  }
}

/** Campaign deadline; runs every tick. */
export function checkTimeLimit(ctx: SimContext): void {
  const progress = ctx.state.progress;
  if (progress.status !== 'running' || progress.mode !== 'campaign') return;
  if (progress.timeLimitTick !== null && ctx.state.tick >= progress.timeLimitTick)
    lose(ctx, 'time_up');
}

/** At the start of each day: a negative balance for too long ends the game. */
export function checkBankruptcy(ctx: SimContext): void {
  const progress = ctx.state.progress;
  if (progress.status !== 'running') return;
  if (ctx.state.money >= 0) {
    progress.negativeDays = 0;
    return;
  }
  progress.negativeDays += 1;
  const daysLeft = BANKRUPTCY_DAYS - progress.negativeDays;
  if (daysLeft <= 0) lose(ctx, 'bankrupt');
  else emit(ctx, { type: 'bankruptcyWarning', daysLeft });
}

export function timeLimitTick(timeLimitDays: number | undefined): number | null {
  return timeLimitDays === undefined ? null : timeLimitDays * TICKS_PER_DAY;
}

/** Why a ship type may not load a good, or null if it may. */
export function cargoRefusal(
  state: Readonly<GameState>,
  defs: GameDefinitions,
  shipType: string,
  good: string,
): 'needs_reefer' | 'bulk_only' | 'no_cargo' | null {
  const ship = defs.ships[shipType];
  if (ship?.noCargo) return 'no_cargo';
  if (ship?.bulkOnly && defs.goods[good]?.bulk !== true) return 'bulk_only';
  // Without spoilage (the cold chain switched off) any hold keeps chilled goods fresh enough.
  if (defs.goods[good]?.refrigerated === true && ship?.reefer !== true && spoilageActive(state))
    return 'needs_reefer';
  return null;
}

/** Whether the ship type may load the good (reefer cargo, bulk-only holds, tugs). */
export function canCarry(
  state: Readonly<GameState>,
  defs: GameDefinitions,
  shipType: string,
  good: string,
): boolean {
  return cargoRefusal(state, defs, shipType, good) === null;
}
