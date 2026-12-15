import { sortedKeys, type SimContext } from '../context.ts';
import type { BuildingDef } from '../model/definitions.ts';
import type { BuildingState, IslandState } from '../model/state.ts';
import { changeStock, freeStorage, stockOf } from './storage.ts';

function hasInputs(island: IslandState, def: BuildingDef): boolean {
  return def.inputs.every((input) => stockOf(island.storage, input.good) >= input.amount);
}

function hasRoomForOutputs(island: IslandState, def: BuildingDef): boolean {
  return def.outputs.every((output) => freeStorage(island, output.good) >= output.amount);
}

function tickBuilding(building: BuildingState, island: IslandState, def: BuildingDef): void {
  if (!building.active) {
    building.status = 'paused';
    return;
  }

  if (!building.running) {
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
  if (!hasRoomForOutputs(island, def)) {
    building.status = 'output_blocked';
    return;
  }
  for (const output of def.outputs) changeStock(island.storage, output.good, output.amount);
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
    tickBuilding(building, island, def);
  }
}
