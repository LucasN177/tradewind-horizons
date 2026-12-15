import { emit, nextId, removeKey, sortedKeys, type SimContext } from '../context.ts';
import type { EffectKind } from '../model/state.ts';
import { nextInt } from '../rng.ts';
import { TICKS_PER_DAY, TICKS_PER_HOUR } from '../time.ts';

const DURATION: Record<EffectKind, number> = {
  demandBoom: 3 * TICKS_PER_DAY,
  portStrike: 12 * TICKS_PER_HOUR,
};

export function demandMultiplier(ctx: SimContext, islandId: string, good: string): number {
  return Object.values(ctx.state.effects).some(
    (e) => e.kind === 'demandBoom' && e.islandId === islandId && e.good === good,
  )
    ? 2
    : 1;
}

export function endExpiredEffects(ctx: SimContext): void {
  const { state } = ctx;
  for (const id of sortedKeys(state.effects)) {
    const effect = state.effects[id];
    if (!effect || state.tick < effect.endTick) continue;
    removeKey(state.effects, id);
    emit(ctx, {
      type: 'effectEnded',
      effectId: id,
      kind: effect.kind,
      islandId: effect.islandId,
      good: effect.good,
    });
  }
}

/** Daily roll for a random world event. Strikes are skipped in safe mode. */
export function rollWorldEvent(ctx: SimContext): void {
  const { state } = ctx;
  const [roll, afterRoll] = nextInt(state.rng, 0, 99);
  state.rng = afterRoll;
  if (roll >= state.world.eventChancePercent) return;

  const islands = sortedKeys(state.islands);
  const [islandIndex, afterIsland] = nextInt(state.rng, 0, islands.length - 1);
  const [kindRoll, afterKind] = nextInt(afterIsland, 0, 99);
  state.rng = afterKind;
  const island = state.islands[islands[islandIndex] ?? ''];
  if (!island) return;

  let kind: EffectKind = kindRoll < 65 ? 'demandBoom' : 'portStrike';
  if (kind === 'portStrike' && ctx.options.safeMode) kind = 'demandBoom';

  let good: string | null = null;
  if (kind === 'demandBoom') {
    const goods = sortedKeys(island.market);
    if (goods.length === 0) return;
    const [goodIndex, afterGood] = nextInt(state.rng, 0, goods.length - 1);
    state.rng = afterGood;
    good = goods[goodIndex] ?? null;
  }
  const duplicate = Object.values(state.effects).some(
    (e) => e.kind === kind && e.islandId === island.id && e.good === good,
  );
  if (duplicate) return;

  const id = nextId(state, 'effect');
  state.effects[id] = { id, kind, islandId: island.id, good, endTick: state.tick + DURATION[kind] };
  emit(ctx, { type: 'effectStarted', effectId: id, kind, islandId: island.id, good });
}
