import { emit, sortedKeys, spendMoney, type SimContext } from '../context.ts';
import { demandMultiplier } from './effects.ts';
import { updateMarketDaily } from './market.ts';
import { portUpkeep } from './ports.ts';

export function payUpkeep(ctx: SimContext): void {
  const { state, defs } = ctx;
  let total = portUpkeep(defs, state);
  for (const id of sortedKeys(state.buildings)) {
    const building = state.buildings[id];
    if (building) total += defs.buildings[building.type]?.upkeepPerDay ?? 0;
  }
  for (const id of sortedKeys(state.ships)) {
    const ship = state.ships[id];
    if (ship) total += defs.ships[ship.type]?.upkeepPerDay ?? 0;
  }
  if (total === 0) return;
  spendMoney(state, total);
  emit(ctx, { type: 'upkeepPaid', amount: total });
}

export function updateMarkets(ctx: SimContext): void {
  const { state } = ctx;
  for (const islandId of sortedKeys(state.islands)) {
    const island = state.islands[islandId];
    if (!island) continue;
    for (const good of sortedKeys(island.market)) {
      const market = island.market[good];
      if (market) {
        state.rng = updateMarketDaily(market, state.rng, demandMultiplier(ctx, islandId, good));
      }
    }
  }
}
