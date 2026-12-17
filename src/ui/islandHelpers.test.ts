import { describe, expect, it } from 'vitest';
import { createNewGame } from '../core/index.ts';
import { archipelagoScenario, definitions } from '../data/index.ts';
import { buildingStage, inputsAvailable, switcherIslands } from './islandHelpers.ts';

function game() {
  return createNewGame(definitions, archipelagoScenario, 3);
}

describe('island switcher order', () => {
  it('starts with the main island and lists every island once', () => {
    const g = game();
    const list = switcherIslands(g);
    expect(list[0]?.id).toBe(g.world.homeIslandId);
    expect(new Set(list.map((i) => i.id)).size).toBe(list.length);
  });
});

describe('build filter', () => {
  it('keeps buildings whose inputs the island has, made or sold there', () => {
    const g = game();
    const home = g.islands['west-bay']!;
    const defs = definitions.buildings;
    // No inputs, grain on the market, nothing for the steelworks.
    expect(inputsAvailable(g, home, defs.farm!)).toBe(true);
    expect(inputsAvailable(g, home, defs.mill!)).toBe(true);
    expect(inputsAvailable(g, home, defs.steelworks!)).toBe(false);
    // Ore and coal in the storage make it possible.
    home.storage.ore = 5;
    home.storage.coal = 5;
    expect(inputsAvailable(g, home, defs.steelworks!)).toBe(true);
  });
});

describe('build stages', () => {
  it('sorts buildings by how processed their inputs are', () => {
    const defs = definitions.buildings;
    expect(buildingStage(defs.farm!)).toBe('raw');
    expect(buildingStage(defs.sandPit!)).toBe('raw');
    expect(buildingStage(defs.mill!)).toBe('first');
    expect(buildingStage(defs.glassworks!)).toBe('first');
    expect(buildingStage(defs.bakery!)).toBe('further');
    expect(buildingStage(defs.glazier!)).toBe('further');
    expect(buildingStage(defs.lighthouse!)).toBe('service');
  });
});
