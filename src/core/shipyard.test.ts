import { describe, expect, it } from 'vitest';
import type { GameDefinitions } from './model/definitions.ts';
import type { GameState } from './model/state.ts';
import { createNewGame } from './newGame.ts';
import { advance, step } from './simulation.ts';
import { effectiveShipDef } from './systems/crew.ts';
import { OVERHAUL_FRESH_TICKS, OVERHAUL_TICKS, overhaulCost, repairCost } from './systems/fleet.ts';
import { shipyardIslands } from './systems/islandLife.ts';
import { testDefs, testScenario } from './testing/fixtures.ts';
import { firstShip } from './testing/helpers.ts';

const base = { cost: 100, upkeepPerDay: 0, cycleTicks: 60, inputs: [], outputs: [] };
const defs: GameDefinitions = {
  ...testDefs,
  ships: { ...testDefs.ships, boat: { ...testDefs.ships.boat!, wearPerDay: 10 } },
  buildings: {
    ...testDefs.buildings,
    yard: { ...base, id: 'yard', name: 'Werft', shipyard: true },
    dock: { ...base, id: 'dock', name: 'Trockendock', dryDock: true },
  },
};

function gameWith(...types: string[]): GameState {
  const game = createNewGame(defs, testScenario, 1);
  game.money = 1_000_000;
  const at = firstShip(game).location;
  const islandId = at.kind === 'docked' ? at.islandId : game.world.homeIslandId;
  for (const type of types)
    game.buildings[type] = {
      id: type,
      type,
      islandId,
      active: true,
      running: false,
      progress: 0,
      status: 'missing_input',
    };
  return game;
}

describe('shipyard', () => {
  it('makes repairs cheaper and lets ships be bought on the island', () => {
    const plain = gameWith();
    firstShip(plain).condition = 50;
    const yard = gameWith('yard');
    firstShip(yard).condition = 50;
    expect(repairCost(plain, defs, firstShip(plain))).toBe(500);
    expect(repairCost(yard, defs, firstShip(yard))).toBe(350);

    const other = Object.keys(yard.islands).find((id) => id !== yard.world.homeIslandId)!;
    yard.buildings.yard!.islandId = other;
    expect(shipyardIslands(yard, defs)).toContain(other);
    expect(shipyardIslands(plain, defs)).not.toContain(other);
  });
});

describe('dry dock', () => {
  it('needs a dry dock on the island', () => {
    const game = gameWith();
    const { events } = step(game, defs, [{ type: 'overhaulShip', shipId: firstShip(game).id }]);
    expect(events).toContainEqual(
      expect.objectContaining({ type: 'commandRejected', reason: 'no_dry_dock' }),
    );
  });

  it('keeps the ship a day, then it is like new and wears half as fast', () => {
    const game = gameWith('dock');
    const ship = firstShip(game);
    ship.condition = 40;
    const money = game.money;
    let { state } = step(game, defs, [{ type: 'overhaulShip', shipId: ship.id }]);
    expect(state.money).toBe(money - overhaulCost(defs, ship));
    expect(firstShip(state).overhaulUntilTick).toBeDefined();

    const again = step(state, defs, [
      {
        type: 'moveShip',
        shipId: ship.id,
        target: { kind: 'island', islandId: 'b' },
      },
    ]);
    expect(again.events).toContainEqual(
      expect.objectContaining({ type: 'commandRejected', reason: 'in_dry_dock' }),
    );

    state = advance(state, defs, OVERHAUL_TICKS).state;
    const done = firstShip(state);
    expect(done.overhaulUntilTick).toBeUndefined();
    expect(done.condition).toBe(100);
    expect(effectiveShipDef(state, defs, done).wearPerDay).toBe(5);

    state = advance(state, defs, OVERHAUL_FRESH_TICKS).state;
    expect(effectiveShipDef(state, defs, firstShip(state)).wearPerDay).toBe(10);
  });
});
