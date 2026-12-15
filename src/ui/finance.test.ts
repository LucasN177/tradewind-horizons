import { describe, expect, it } from 'vitest';
import { dayResult, sumCategories } from './finance.ts';

describe('finance view helpers', () => {
  it('splits a day into income, running costs and investments', () => {
    expect(
      dayResult({
        day: 3,
        amounts: { sales: 500, contracts: 200, fuel: 100, upkeep: 50, investments: 4000 },
      }),
    ).toEqual({ day: 3, income: 700, expenses: 150, investments: 4000, result: 550 });
  });

  it('sums categories over days', () => {
    expect(
      sumCategories([
        { day: 0, amounts: { sales: 1, fuel: 2 } },
        { day: 1, amounts: { sales: 3 } },
      ]),
    ).toEqual({ sales: 4, fuel: 2 });
  });
});
