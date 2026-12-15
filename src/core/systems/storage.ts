import type { GoodId } from '../model/definitions.ts';
import type { IslandState, ShipState } from '../model/state.ts';

export function stockOf(storage: Readonly<Record<GoodId, number>>, good: GoodId): number {
  return storage[good] ?? 0;
}

export function freeStorage(island: IslandState, good: GoodId): number {
  return Math.max(0, island.storageCapacity - stockOf(island.storage, good));
}

export function changeStock(storage: Record<GoodId, number>, good: GoodId, delta: number): void {
  const next = stockOf(storage, good) + delta;
  if (next < 0) throw new Error(`Stock of ${good} would become negative`);
  if (next === 0) {
    // Keep stock records sparse: empty goods have no entry.
    // eslint-disable-next-line @typescript-eslint/no-dynamic-delete
    delete storage[good];
  } else {
    storage[good] = next;
  }
}

export function cargoTotal(ship: ShipState): number {
  let total = 0;
  for (const amount of Object.values(ship.cargo)) total += amount;
  return total;
}
