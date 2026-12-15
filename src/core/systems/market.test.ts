import { describe, expect, it } from 'vitest';
import { createRng } from '../rng.ts';
import type { MarketGoodState } from '../model/state.ts';
import {
  buyFromMarket,
  buyPrice,
  quoteBuy,
  sellPrice,
  sellToMarket,
  updateMarketDaily,
} from './market.ts';

function market(overrides: Partial<MarketGoodState> = {}): MarketGoodState {
  return {
    basePrice: 1000,
    targetStock: 100,
    stock: 100,
    supplyPerDay: 0,
    demandPerDay: 0,
    ...overrides,
  };
}

describe('market prices', () => {
  it('equals the base price at target stock', () => {
    expect(sellPrice(market())).toBe(1000);
  });

  it('doubles when the market is empty', () => {
    expect(sellPrice(market({ stock: 0 }))).toBe(2000);
  });

  it('never drops below the floor', () => {
    expect(sellPrice(market({ stock: 1_000_000 }))).toBe(100);
  });

  it('charges a spread when buying', () => {
    expect(buyPrice(market())).toBe(1100);
  });

  it('lowers the price with every unit sold', () => {
    const m = market();
    const revenue = sellToMarket(m, 10);
    expect(m.stock).toBe(110);
    expect(revenue).toBeLessThan(10 * 1000);
    expect(revenue).toBeGreaterThan(10 * sellPrice(m));
  });

  it('quotes without changing the market and buys for the quoted price', () => {
    const m = market();
    const quote = quoteBuy(m, 5);
    expect(m.stock).toBe(100);
    expect(buyFromMarket(m, 5)).toBe(quote);
    expect(m.stock).toBe(95);
  });

  it('makes buying and reselling the same units a loss', () => {
    const m = market();
    const cost = buyFromMarket(m, 10);
    const revenue = sellToMarket(m, 10);
    expect(revenue).toBeLessThan(cost);
  });
});

describe('daily market update', () => {
  it('drifts by supply minus demand within the noise band', () => {
    const m = market({ supplyPerDay: 10, demandPerDay: 50 });
    updateMarketDaily(m, createRng(1));
    // 100 + 10 - 50 = 60, noise at most ±10 % of demand (±5)
    expect(m.stock).toBeGreaterThanOrEqual(55);
    expect(m.stock).toBeLessThanOrEqual(65);
  });

  it('never goes below zero', () => {
    const m = market({ stock: 5, demandPerDay: 100 });
    updateMarketDaily(m, createRng(1));
    expect(m.stock).toBe(0);
  });

  it('is deterministic for the same rng state', () => {
    const a = market({ supplyPerDay: 3, demandPerDay: 40 });
    const b = market({ supplyPerDay: 3, demandPerDay: 40 });
    expect(updateMarketDaily(a, createRng(9))).toEqual(updateMarketDaily(b, createRng(9)));
    expect(a).toEqual(b);
  });
});
