import { addMoney, emit, sortedKeys, type SimContext } from '../context.ts';
import type { GameState } from '../model/state.ts';
import { remaining } from './contracts.ts';
import { sellPrice, sellToMarket } from './market.ts';
import { changeStock, stockOf } from './storage.ts';

/** Units of a good that active contracts at this island still need. */
export function reservedForContracts(
  state: Readonly<GameState>,
  islandId: string,
  good: string,
): number {
  let reserved = 0;
  for (const c of Object.values(state.contracts)) {
    if (c.status === 'active' && c.islandId === islandId && c.good === good)
      reserved += remaining(c);
  }
  return reserved;
}

/**
 * Standing sell orders: every hour, sell from island storage while the market still pays
 * at least the minimum price. Each sold unit lowers the price, so the order stops by itself.
 * Goods that active contracts at the same island still need are kept back.
 */
export function runSellOrders(ctx: SimContext): void {
  const { state } = ctx;
  for (const islandId of sortedKeys(state.islands)) {
    const island = state.islands[islandId];
    if (!island?.unlocked) continue;
    for (const good of sortedKeys(island.sellOrders)) {
      const minPrice = island.sellOrders[good];
      const market = island.market[good];
      if (minPrice === undefined || !market) continue;
      const keep = reservedForContracts(state, islandId, good);
      let amount = 0;
      let revenue = 0;
      while (stockOf(island.storage, good) > keep && sellPrice(market) >= minPrice) {
        changeStock(island.storage, good, -1);
        revenue += sellToMarket(market, 1);
        amount += 1;
      }
      if (amount === 0) continue;
      addMoney(state, revenue, 'sales');
      emit(ctx, { type: 'goodsSold', islandId, good, amount, revenue });
    }
  }
}
