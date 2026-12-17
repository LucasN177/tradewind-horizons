import { captainWage } from './crew.ts';
import { emit, sortedKeys, spendMoney, type SimContext } from '../context.ts';
import { demandMultiplier } from './effects.ts';
import { updateMarketDaily } from './market.ts';
import { securityUpkeep } from './pirates.ts';
import { seasonalPercent } from './seasons.ts';
import { portUpkeep } from './ports.ts';

export function payUpkeep(ctx: SimContext): void {
  const { state, defs } = ctx;
  let total = 0;
  const pay = (amount: number, shipId?: string) => {
    if (amount <= 0) return;
    spendMoney(state, amount, 'upkeep', shipId);
    total += amount;
  };
  pay(portUpkeep(defs, state));
  for (const id of sortedKeys(state.buildings)) {
    const building = state.buildings[id];
    if (building) pay(defs.buildings[building.type]?.upkeepPerDay ?? 0);
  }
  for (const id of sortedKeys(state.ships)) {
    const ship = state.ships[id];
    if (ship) pay((defs.ships[ship.type]?.upkeepPerDay ?? 0) + securityUpkeep(ship), id);
  }
  for (const id of sortedKeys(state.ships)) {
    const ship = state.ships[id];
    const wage = ship ? captainWage(state, ship) : 0;
    if (wage > 0) {
      spendMoney(state, wage, 'crew', id);
      total += wage;
    }
  }
  if (total > 0) emit(ctx, { type: 'upkeepPaid', amount: total });
}

export function updateMarkets(ctx: SimContext): void {
  const { state, defs } = ctx;
  for (const islandId of sortedKeys(state.islands)) {
    const island = state.islands[islandId];
    if (!island) continue;
    for (const good of sortedKeys(island.market)) {
      const market = island.market[good];
      if (market) {
        const season = seasonalPercent(state, defs.goods[good]?.seasonalDemand) / 100;
        state.rng = updateMarketDaily(
          market,
          state.rng,
          demandMultiplier(ctx, islandId, good) * season,
        );
      }
    }
  }
}
