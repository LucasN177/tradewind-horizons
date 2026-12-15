import {
  addMoney,
  emit,
  nextId,
  removeKey,
  sortedKeys,
  spendMoney,
  type SimContext,
} from '../context.ts';
import type { ContractState } from '../model/state.ts';
import { changeReputation, REPUTATION_PER_CONTRACT, REPUTATION_PER_FAILURE } from './progress.ts';
import { nextInt } from '../rng.ts';
import { TICKS_PER_DAY } from '../time.ts';

export const MAX_OPEN_OFFERS = 3;
export const OFFER_LIFETIME_TICKS = 3 * TICKS_PER_DAY;
/** Daily chance (percent) of a new offer while fewer than MAX_OPEN_OFFERS are open. */
export const OFFER_CHANCE_PERCENT = 70;
/** Penalty for a missed deadline, relative to the reward (percent). */
export const PENALTY_PERCENT = 25;

export function remaining(contract: Readonly<ContractState>): number {
  return Math.max(0, contract.amount - contract.delivered);
}

/** Delivers up to `amount` units; returns how many were taken. Completes the contract when full. */
export function deliverToContract(
  ctx: SimContext,
  contract: ContractState,
  amount: number,
): number {
  const taken = Math.min(amount, remaining(contract));
  if (taken <= 0) return 0;
  contract.delivered += taken;
  emit(ctx, { type: 'contractDelivered', contractId: contract.id, amount: taken });
  if (remaining(contract) === 0) {
    addMoney(ctx.state, contract.reward, 'contracts');
    removeKey(ctx.state.contracts, contract.id);
    ctx.state.progress.contractsCompleted += 1;
    changeReputation(ctx, REPUTATION_PER_CONTRACT);
    emit(ctx, {
      type: 'contractCompleted',
      contractId: contract.id,
      reward: contract.reward,
      good: contract.good,
      islandId: contract.islandId,
    });
  }
  return taken;
}

/** Active contracts for a good at an island, most urgent first. */
export function activeContractsFor(
  ctx: SimContext,
  islandId: string,
  good: string,
): ContractState[] {
  return Object.values(ctx.state.contracts)
    .filter((c) => c.status === 'active' && c.islandId === islandId && c.good === good)
    .sort((a, b) => a.deadlineTick - b.deadlineTick || a.id.localeCompare(b.id));
}

/** Expired offers disappear; missed deadlines cost the penalty. Runs every tick. */
export function checkContractDeadlines(ctx: SimContext): void {
  const { state } = ctx;
  for (const id of sortedKeys(state.contracts)) {
    const contract = state.contracts[id];
    if (!contract) continue;
    if (contract.status === 'offered' && state.tick >= contract.offerExpiresTick) {
      removeKey(state.contracts, id);
      emit(ctx, { type: 'contractOfferExpired', contractId: id });
    } else if (contract.status === 'active' && state.tick >= contract.deadlineTick) {
      spendMoney(state, contract.penalty, 'penalties');
      removeKey(state.contracts, id);
      state.progress.contractsFailed += 1;
      changeReputation(ctx, REPUTATION_PER_FAILURE);
      emit(ctx, {
        type: 'contractFailed',
        contractId: id,
        penalty: contract.penalty,
        good: contract.good,
        islandId: contract.islandId,
      });
    }
  }
}

export function offerContracts(ctx: SimContext): void {
  const { state } = ctx;
  // Better contracts need a good reputation; developed islands only.
  const templates = state.world.contractTemplates.filter(
    (t) =>
      (t.minReputation ?? 0) <= state.progress.reputation &&
      state.islands[t.islandId]?.unlocked === true,
  );
  if (templates.length === 0) return;
  const open = Object.values(state.contracts).filter((c) => c.status === 'offered').length;
  if (open >= MAX_OPEN_OFFERS) return;

  const [roll, afterRoll] = nextInt(state.rng, 0, 99);
  state.rng = afterRoll;
  if (roll >= OFFER_CHANCE_PERCENT) return;

  const [index, afterIndex] = nextInt(state.rng, 0, templates.length - 1);
  const template = templates[index];
  if (!template) return;
  const [amount, afterAmount] = nextInt(afterIndex, template.minAmount, template.maxAmount);
  state.rng = afterAmount;

  const basePrice = state.islands[template.islandId]?.market[template.good]?.basePrice ?? 0;
  const reward = Math.floor((amount * basePrice * (100 + template.premiumPercent)) / 100);
  const id = nextId(state, 'contract');
  state.contracts[id] = {
    id,
    good: template.good,
    islandId: template.islandId,
    amount,
    delivered: 0,
    reward,
    penalty: Math.floor((reward * PENALTY_PERCENT) / 100),
    status: 'offered',
    offerExpiresTick: state.tick + OFFER_LIFETIME_TICKS,
    durationTicks: template.durationDays * TICKS_PER_DAY,
    deadlineTick: 0,
  };
  emit(ctx, { type: 'contractOffered', contractId: id });
}
