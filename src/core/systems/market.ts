import { nextInt, type RngState } from '../rng.ts';
import type { MarketGoodState } from '../model/state.ts';

/** Buying from a market costs this much more than selling to it (percent). */
export const BUY_SPREAD_PERCENT = 10;
/** Prices never drop below this share of the base price (percent). */
export const MIN_PRICE_PERCENT = 10;
/** Daily random swing of the net stock change, relative to demand (percent). */
export const DAILY_NOISE_PERCENT = 10;

/**
 * Price the market pays for one unit at its current stock.
 * stock = targetStock → basePrice; empty market → 2× basePrice; overfilled → falls towards the floor.
 */
export function sellPrice(market: Readonly<MarketGoodState>): number {
  const { basePrice, targetStock, stock } = market;
  const floor = Math.max(1, Math.floor((basePrice * MIN_PRICE_PERCENT) / 100));
  const target = Math.max(1, targetStock);
  const price = Math.floor((2 * basePrice * target) / (stock + target));
  return Math.max(floor, price);
}

/** Price the player pays for one unit at the current stock. */
export function buyPrice(market: Readonly<MarketGoodState>): number {
  return Math.ceil((sellPrice(market) * (100 + BUY_SPREAD_PERCENT)) / 100);
}

/** Sells units one by one (each unit lowers the price). Returns the revenue. */
export function sellToMarket(market: MarketGoodState, amount: number): number {
  let revenue = 0;
  for (let i = 0; i < amount; i++) {
    revenue += sellPrice(market);
    market.stock += 1;
  }
  return revenue;
}

/** Total cost of buying `amount` units, without changing the market. */
export function quoteBuy(market: Readonly<MarketGoodState>, amount: number): number {
  const probe = { ...market };
  let cost = 0;
  for (let i = 0; i < amount; i++) {
    probe.stock -= 1;
    cost += buyPrice(probe);
  }
  return cost;
}

/** Buys units one by one (each unit raises the price). Caller checks stock and funds. */
export function buyFromMarket(market: MarketGoodState, amount: number): number {
  const cost = quoteBuy(market, amount);
  market.stock -= amount;
  return cost;
}

/** Daily supply/demand drift with a small random swing. */
export function updateMarketDaily(
  market: MarketGoodState,
  rng: RngState,
  demandMultiplier = 1,
): RngState {
  const demand = market.demandPerDay * demandMultiplier;
  const [noisePercent, next] = nextInt(rng, -DAILY_NOISE_PERCENT, DAILY_NOISE_PERCENT);
  const noise = Math.trunc((demand * noisePercent) / 100);
  market.stock = Math.max(0, market.stock + market.supplyPerDay - demand + noise);
  return next;
}
