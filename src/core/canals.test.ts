import { describe, expect, it } from 'vitest';
import type { BuildingDef, GameDefinitions } from './model/definitions.ts';
import type { GameState } from './model/state.ts';
import { createNewGame } from './newGame.ts';
import { step } from './simulation.ts';
import { canalToll, PILOTED_DEMURRAGE_PERCENT } from './systems/canals.ts';
import { assistedPort } from './systems/fleet.ts';
import { chargeDemurrage } from './systems/ports.ts';
import {
  CANAL_OFFSET,
  canalLine,
  footprintRadius,
  pathLength,
  pathTicks,
  seaPath,
} from './systems/seaPaths.ts';
import { TICKS_PER_DAY, TICKS_PER_HOUR } from './time.ts';
import { testDefs, testScenario } from './testing/fixtures.ts';

const service = { cycleTicks: 120, inputs: [], outputs: [], maxPerIsland: 1 } as const;
const defs: GameDefinitions = {
  ...testDefs,
  buildings: {
    ...testDefs.buildings,
    canal: { ...service, id: 'canal', name: 'Kanal', cost: 1_000_00, upkeepPerDay: 0, canal: true },
    pilotStation: {
      ...service,
      id: 'pilotStation',
      name: 'Lotsenstation',
      cost: 500_00,
      upkeepPerDay: 0,
      pilotStation: true,
    },
  } satisfies Record<string, BuildingDef>,
};

/**
 * The big canal island c in the middle, a in front of its harbour (c lies at the centre, so its
 * harbour faces +y), b behind it.
 */
function row(): GameState {
  const game = createNewGame(defs, testScenario, 1);
  const a = game.islands.a!;
  game.islands.a = { ...a, position: { x: 0, y: 900 } };
  game.islands.b = { ...game.islands.b!, position: { x: 0, y: -900 } };
  game.islands.c = {
    ...a,
    id: 'c',
    name: 'Mitte',
    position: { x: 0, y: 0 },
    unlocked: true,
    buildSlots: 4,
    size: 3,
    portLevel: 1,
  };
  game.world.tradeWinds = false;
  game.money = 100_000_00;
  return game;
}

const build = (game: GameState, buildingType: string) =>
  step(game, defs, [{ type: 'buildBuilding', islandId: 'c', buildingType }]).state;

/** From c's harbour to b behind it. */
const course = (game: GameState) =>
  seaPath(game, game.islands.c!.position, game.islands.b!.position, 'c', 'b');

describe('canals', () => {
  it('give courses a shortcut through the island', () => {
    const before = row();
    const around = course(before);
    const after = build(before, 'canal');
    expect(after.islands.c!.canal).toBe(true);
    const through = course(after);
    const { a, b } = canalLine(after, after.islands.c!);
    expect(through).toContainEqual(a);
    expect(through).toContainEqual(b);
    expect(pathLength(through)).toBeLessThan(pathLength(around));
    const boat = defs.ships.boat!;
    expect(pathTicks(after, through, boat)).toBeLessThan(pathTicks(before, around, boat));
    // Slower than open water: the time counts more than the distance.
    expect(pathTicks(after, through, boat)).toBeGreaterThan(
      Math.ceil((pathLength(through) * TICKS_PER_DAY) / boat.speedPerDay),
    );
  });

  it('run from the harbour side to the back, beside the town', () => {
    const game = build(row(), 'canal');
    const { a, b } = canalLine(game, game.islands.c!);
    const r = footprintRadius(game, 'c');
    for (const mouth of [a, b]) expect(Math.hypot(mouth.x, mouth.y)).toBeGreaterThan(r);
    expect(a.y).toBeGreaterThan(0);
    expect(b.y).toBeLessThan(0);
    expect(a.x).toBeCloseTo(b.x, 6);
    expect(Math.abs(a.x)).toBe(CANAL_OFFSET);
  });

  it('also shorten the way for ships passing by', () => {
    const before = row();
    const after = build(before, 'canal');
    const pass = (game: GameState) =>
      pathLength(seaPath(game, game.islands.a!.position, game.islands.b!.position, 'a', 'b'));
    expect(pass(after)).toBeLessThan(pass(before));
  });

  it('close when switched off, and cannot be built then', () => {
    const game = build(row(), 'canal');
    game.world.canals = false;
    expect(course(game)).not.toContainEqual(canalLine(game, game.islands.c!).a);
    const off = row();
    off.world.canals = false;
    expect(build(off, 'canal').islands.c!.canal).toBeUndefined();
  });

  it('are gone when the building is sold', () => {
    const game = build(row(), 'canal');
    const canal = Object.values(game.buildings).find((b) => b.type === 'canal')!;
    const { state } = step(game, defs, [{ type: 'sellBuilding', buildingId: canal.id }]);
    expect(state.islands.c!.canal).toBeUndefined();
    expect(course(state)).toEqual(course(row()));
  });

  it('earn toll every day, more with pilots', () => {
    const game = build(row(), 'canal');
    const toll = canalToll(game, game.islands.c!);
    expect(toll).toBeGreaterThan(0);
    expect(canalToll(game, game.islands.c!, true)).toBeGreaterThan(toll);
    let state = game;
    const start = state.finances.days.length;
    while (state.tick % TICKS_PER_DAY !== 0 || state.tick === game.tick)
      state = step(state, defs, []).state;
    const booked = state.finances.days.slice(start - 1).map((d) => d.amounts.tolls ?? 0);
    expect(booked.reduce((s, x) => s + x, 0)).toBe(toll);
  });
});

describe('pilots', () => {
  it('bring ships through the canal faster', () => {
    const canal = build(row(), 'canal');
    const piloted = build(canal, 'pilotStation');
    expect(piloted.islands.c!.pilotStation).toBe(true);
    const boat = defs.ships.boat!;
    expect(pathTicks(piloted, course(piloted), boat)).toBeLessThan(
      pathTicks(canal, course(canal), boat),
    );
  });

  it('halve the mooring time and the demurrage', () => {
    const game = row();
    const plain = assistedPort({ state: game, defs }, game.islands.c!);
    const piloted = build(game, 'pilotStation');
    const helped = assistedPort({ state: piloted, defs }, piloted.islands.c!);
    expect(helped.baseHandlingTicks).toBe(Math.floor(plain.baseHandlingTicks / 2));

    const charge = (state: GameState) => {
      const ship = Object.values(state.ships)[0]!;
      ship.port = { status: 'queued', since: state.tick - 4 * TICKS_PER_HOUR, handlingTicks: 0 };
      const money = state.money;
      chargeDemurrage({ state, defs, events: [] } as never, ship, state.islands.c!);
      return money - state.money;
    };
    const full = charge(structuredClone(game));
    expect(full).toBeGreaterThan(0);
    expect(charge(structuredClone(piloted))).toBe(
      Math.floor((full * PILOTED_DEMURRAGE_PERCENT) / 100),
    );
  });
});
