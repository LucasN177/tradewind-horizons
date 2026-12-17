import { describe, expect, it } from 'vitest';
import type { GameDefinitions } from './model/definitions.ts';
import type { GameState } from './model/state.ts';
import { createNewGame } from './newGame.ts';
import { DEFAULT_WORLD_SETTINGS } from './worldGen.ts';
import { advance, step } from './simulation.ts';
import {
  CAPTAIN_HIRE_COST,
  CAPTAIN_LEVELS,
  captainLevel,
  effectiveShipDef,
  refitSlots,
} from './systems/crew.ts';
import { testDefs, testScenario } from './testing/fixtures.ts';
import { firstShip, oreAtoB, withRoute } from './testing/helpers.ts';
import { TICKS_PER_DAY } from './time.ts';

const defs: GameDefinitions = {
  ...testDefs,
  ships: {
    ...testDefs.ships,
    boat: { ...testDefs.ships.boat!, fuelPerDay: 100, wearPerDay: 10 },
  },
  refits: {
    hull: { id: 'hull', name: 'Kupfer', description: '', cost: 1_000, speedPercent: 10 },
    eco: { id: 'eco', name: 'Spar', description: '', cost: 1_000, fuelPercent: -50 },
    radar: {
      id: 'radar',
      name: 'Radar',
      description: '',
      cost: 1_000,
      blueprint: true,
      sightBonus: 100,
    },
  },
};

function newGame(): GameState {
  const game = createNewGame(defs, testScenario, 1);
  game.money = 1_000_000_00;
  return game;
}

describe('captains', () => {
  it('are hired in port for a fee and bring a trait', () => {
    const { state, events } = step(newGame(), defs, [
      { type: 'hireCaptain', shipId: firstShip(newGame()).id },
    ]);
    const captain = firstShip(state).captain;
    expect(captain?.traits).toHaveLength(1);
    expect(captain?.name).toMatch(/ /);
    expect(state.money).toBe(1_000_000_00 - CAPTAIN_HIRE_COST);
    expect(events).toContainEqual(expect.objectContaining({ type: 'captainHired' }));
  });

  it('gain experience at sea, level up and get better', () => {
    let game = newGame();
    const ship = firstShip(game);
    ship.captain = { name: 'Test', experience: CAPTAIN_LEVELS[1]! - 10, traits: ['careful'] };
    const plain = effectiveShipDef(game, defs, ship);
    game = withRoute(game, oreAtoB, undefined, defs);
    const { state, events } = advance(game, defs, TICKS_PER_DAY);
    const captain = firstShip(state).captain!;
    expect(captain.experience).toBeGreaterThan(CAPTAIN_LEVELS[1]!);
    expect(captainLevel(captain)).toBe(2);
    expect(events).toContainEqual(expect.objectContaining({ type: 'captainPromoted', level: 2 }));
    const better = effectiveShipDef(state, defs, firstShip(state));
    expect(better.speedPerDay).toBeGreaterThan(plain.speedPerDay);
    expect(better.fuelPerDay).toBeLessThan(plain.fuelPerDay);
    expect(plain.wearPerDay).toBeLessThan(defs.ships.boat!.wearPerDay);
  });

  it('learn a second trait at level 3 and draw a daily wage', () => {
    let game = newGame();
    firstShip(game).captain = {
      name: 'Test',
      experience: CAPTAIN_LEVELS[2]! - 1,
      traits: ['swift'],
    };
    game = withRoute(game, oreAtoB, undefined, defs);
    const { state } = advance(game, defs, TICKS_PER_DAY + 1);
    expect(firstShip(state).captain?.traits).toHaveLength(2);
    expect(state.finances.days.some((d) => (d.amounts.crew ?? 0) !== 0)).toBe(true);
  });

  it('can be switched off: no bonus, no wage, no hiring', () => {
    const game = newGame();
    firstShip(game).captain = { name: 'Test', experience: 99_999, traits: ['swift'] };
    game.world.captains = false;
    expect(effectiveShipDef(game, defs, firstShip(game))).toBe(defs.ships.boat);
    const { events } = step(game, defs, [{ type: 'hireCaptain', shipId: firstShip(game).id }]);
    expect(events).toContainEqual(
      expect.objectContaining({ type: 'commandRejected', reason: 'feature_off' }),
    );
  });
});

describe('refits', () => {
  it('are fitted at a shipyard, one per slot', () => {
    const game = newGame();
    const id = firstShip(game).id;
    expect(refitSlots(defs.ships.boat!)).toBe(1);
    const { state } = step(game, defs, [{ type: 'installRefit', shipId: id, refit: 'hull' }]);
    expect(firstShip(state).refits).toEqual(['hull']);
    expect(effectiveShipDef(state, defs, firstShip(state)).speedPerDay).toBe(1584);
    expect(state.money).toBe(game.money - 1_000);

    const full = step(state, defs, [{ type: 'installRefit', shipId: id, refit: 'eco' }]);
    expect(full.events).toContainEqual(
      expect.objectContaining({ type: 'commandRejected', reason: 'no_refit_slot' }),
    );
    const swapped = step(full.state, defs, [
      { type: 'removeRefit', shipId: id, refit: 'hull' },
      { type: 'installRefit', shipId: id, refit: 'eco' },
    ]).state;
    expect(effectiveShipDef(swapped, defs, firstShip(swapped)).fuelPerDay).toBe(50);
  });

  it('need the ship in a shipyard', () => {
    const game = newGame();
    const ship = firstShip(game);
    ship.location = { kind: 'docked', islandId: 'b' };
    const { events } = step(game, defs, [{ type: 'installRefit', shipId: ship.id, refit: 'hull' }]);
    expect(events).toContainEqual(
      expect.objectContaining({ type: 'commandRejected', reason: 'not_a_shipyard' }),
    );
  });

  it('some need a blueprint first', () => {
    const game = newGame();
    const id = firstShip(game).id;
    const install = { type: 'installRefit', shipId: id, refit: 'radar' } as const;
    expect(step(game, defs, [install]).events).toContainEqual(
      expect.objectContaining({ type: 'commandRejected', reason: 'no_blueprint' }),
    );
    game.world.knownBlueprints = ['radar'];
    expect(firstShip(step(game, defs, [install]).state).refits).toEqual(['radar']);
    game.world.knownBlueprints = [];
    game.world.blueprints = false;
    expect(firstShip(step(game, defs, [install]).state).refits).toEqual(['radar']);
  });

  it('can be switched off', () => {
    const game = newGame();
    firstShip(game).refits = ['hull'];
    game.world.refits = false;
    expect(effectiveShipDef(game, defs, firstShip(game))).toBe(defs.ships.boat);
  });
});

describe('ship speed setting', () => {
  it('speeds up every ship and can be changed during the game', () => {
    const game = newGame();
    expect(effectiveShipDef(game, defs, firstShip(game)).speedPerDay).toBe(1440);
    const { state } = step(game, defs, [{ type: 'setShipSpeed', percent: 200 }]);
    expect(effectiveShipDef(state, defs, firstShip(state)).speedPerDay).toBe(2880);
    const odd = step(state, defs, [{ type: 'setShipSpeed', percent: 170 }]);
    expect(odd.events).toContainEqual(expect.objectContaining({ type: 'commandRejected' }));
  });

  it('new games take it from the world settings', () => {
    const game = createNewGame(defs, testScenario, 1, {
      ...DEFAULT_WORLD_SETTINGS,
      seed: 1,
    });
    expect(game.world.shipSpeed).toBe(200);
    expect(createNewGame(defs, testScenario, 1).world.shipSpeed).toBeUndefined();
  });
});
