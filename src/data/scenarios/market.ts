import type { MarketGoodSetup } from '../../core/index.ts';
import type { KnownGoodId } from '../goods.ts';

/** Compact market entry: base price in cents, target stock, start stock, supply and demand per day. */
export function market(
  good: KnownGoodId,
  basePrice: number,
  targetStock: number,
  supplyPerDay: number,
  demandPerDay: number,
  stock = targetStock,
): MarketGoodSetup {
  return { good, basePrice, targetStock, stock, supplyPerDay, demandPerDay };
}
