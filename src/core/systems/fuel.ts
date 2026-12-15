import type { SimContext } from '../context.ts';
import type { ShipDef } from '../model/definitions.ts';
import { nextInt } from '../rng.ts';
import { TICKS_PER_DAY } from '../time.ts';

/** Daily random change of the fuel price, relative to the base price (percent). */
export const FUEL_DAILY_SWING_PERCENT = 6;
/** Share of the gap to the base price that closes each day (percent). */
export const FUEL_REVERSION_PERCENT = 10;

export function updateFuelPrice(ctx: SimContext): void {
  const { state } = ctx;
  const world = state.world;
  const [swing, next] = nextInt(state.rng, -FUEL_DAILY_SWING_PERCENT, FUEL_DAILY_SWING_PERCENT);
  state.rng = next;
  const reversion = Math.trunc(
    ((world.fuelBasePrice - world.fuelPrice) * FUEL_REVERSION_PERCENT) / 100,
  );
  const change = Math.trunc((world.fuelBasePrice * swing) / 100);
  const floor = Math.max(1, Math.floor(world.fuelBasePrice / 4));
  world.fuelPrice = Math.max(floor, world.fuelPrice + reversion + change);
}

export function fuelUnitsFor(ship: ShipDef, ticks: number): number {
  if (ship.fuelPerDay === 0) return 0;
  return Math.ceil((ship.fuelPerDay * ticks) / TICKS_PER_DAY);
}
