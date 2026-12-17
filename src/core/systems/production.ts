import { addMoney, sortedKeys, type SimContext } from '../context.ts';
import type { BuildingDef, GoodAmount } from '../model/definitions.ts';
import type { BuildingState, IslandState } from '../model/state.ts';
import { addProsperity } from './islandLife.ts';
import { seasonalPercent } from './seasons.ts';
import { changeStock, freeStorage, stockOf } from './storage.ts';

function hasInputs(island: IslandState, def: BuildingDef): boolean {
  return def.inputs.every((input) => stockOf(island.storage, input.good) >= input.amount);
}

/**
 * What a finished cycle delivers. Harvest buildings yield by season; a cycle that started in
 * the harvest season and ends after it still brings the normal amount.
 */
function cycleOutputs(ctx: SimContext, def: BuildingDef): GoodAmount[] {
  const percent = seasonalPercent(ctx.state, def.seasonalOutput);
  if (percent === 100 || percent === 0) return [...def.outputs];
  return def.outputs.map((o) => ({
    good: o.good,
    amount: Math.max(1, Math.round((o.amount * percent) / 100)),
  }));
}

function hasRoomForOutputs(island: IslandState, outputs: readonly GoodAmount[]): boolean {
  return outputs.every((output) => freeStorage(island, output.good) >= output.amount);
}

function tickBuilding(
  ctx: SimContext,
  building: BuildingState,
  island: IslandState,
  def: BuildingDef,
): void {
  if (!building.active) {
    building.status = 'paused';
    return;
  }

  if (!building.running) {
    if (def.seasonalOutput && seasonalPercent(ctx.state, def.seasonalOutput) === 0) {
      building.status = 'off_season';
      return;
    }
    if (!hasInputs(island, def)) {
      building.status = 'missing_input';
      return;
    }
    for (const input of def.inputs) changeStock(island.storage, input.good, -input.amount);
    building.running = true;
    building.progress = 0;
  }

  if (building.progress < def.cycleTicks) building.progress += 1;
  if (building.progress < def.cycleTicks) {
    building.status = 'producing';
    return;
  }

  // Cycle finished: deliver, or wait until there is room.
  const outputs = cycleOutputs(ctx, def);
  if (!hasRoomForOutputs(island, outputs)) {
    building.status = 'output_blocked';
    return;
  }
  for (const output of outputs) changeStock(island.storage, output.good, output.amount);
  // Housing and hotels: rent and prosperity, but only for cycles that consumed goods.
  if (def.inputs.length > 0) {
    if (def.incomePerCycle) addMoney(ctx.state, def.incomePerCycle, 'rent');
    if (def.growthPerCycle) addProsperity(ctx, island, def.growthPerCycle);
  }
  building.running = false;
  building.progress = 0;
  building.status = 'producing';
}

export function runProduction(ctx: SimContext): void {
  const { state, defs } = ctx;
  for (const id of sortedKeys(state.buildings)) {
    const building = state.buildings[id];
    if (!building) continue;
    const island = state.islands[building.islandId];
    const def = defs.buildings[building.type];
    if (!island || !def) throw new Error(`Building ${id} references missing island or type`);
    tickBuilding(ctx, building, island, def);
  }
}
