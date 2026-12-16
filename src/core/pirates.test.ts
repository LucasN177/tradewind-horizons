import { describe, expect, it } from 'vitest';
import type { GameDefinitions } from './model/definitions.ts';
import type { GameEvent } from './model/events.ts';
import type { GameState } from './model/state.ts';
import { advance, step } from './simulation.ts';
import { piratesActive, raidChancePermille, RAID_LOSS_PERCENT, zoneAt } from './systems/pirates.ts';
import { newTestGame, testDefs } from './testing/fixtures.ts';
import { TICKS_PER_DAY, TICKS_PER_HOUR } from './time.ts';

/** Test content: a patrol boat and a coast guard post. */
const defs: GameDefinitions = {
  ...testDefs,
  buildings: {
    ...testDefs.buildings,
    guard: {
      id: 'guard',
      name: 'Wache',
      cost: 0,
      upkeepPerDay: 0,
      cycleTicks: 10,
      inputs: [],
      outputs: [],
      guardRadius: 100,
    },
  },
  ships: {
    ...testDefs.ships,
    patrol: { ...testDefs.ships.boat!, id: 'patrol', capacity: 0, noCargo: true, patrol: true },
  },
};

const SEA = { x: 1000, y: 1000 };

/** The test boat on a long voyage, parked in the middle of a strong pirate zone. */
function zoneGame(cargo: Record<string, number> = { ore: 10 }): GameState {
  const game = newTestGame();
  game.world.pirateZones = [{ id: 'z', position: SEA, target: SEA, strength: 100 }];
  game.world.pirateZonesSeeded = true;
  const ship = Object.values(game.ships)[0]!;
  ship.cargo = cargo;
  ship.location = {
    kind: 'voyage',
    from: SEA,
    to: { x: SEA.x + 1, y: SEA.y },
    toIslandId: null,
    elapsedTicks: 0,
    totalTicks: 1_000_000,
  };
  return game;
}

const shipOf = (game: GameState) => Object.values(game.ships)[0]!;

function raids(events: readonly GameEvent[]) {
  return events.filter((e) => e.type === 'shipRaided');
}

describe('pirates', () => {
  it('only roam endless games, and the player can switch them off', () => {
    const game = zoneGame();
    expect(piratesActive(game)).toBe(true);
    expect(raidChancePermille(game, defs, shipOf(game))).toBe(40);

    const off = step(game, defs, [{ type: 'setPirates', enabled: false }]).state;
    expect(piratesActive(off)).toBe(false);
    expect(raidChancePermille(off, defs, shipOf(off))).toBe(0);
    expect(raids(advance(off, defs, 5 * TICKS_PER_DAY).events)).toHaveLength(0);

    const campaign = zoneGame();
    campaign.progress.mode = 'campaign';
    expect(piratesActive(campaign)).toBe(false);
  });

  it('raid ships in a zone: part of the cargo is gone, then a day of peace', () => {
    const { state, events } = advance(zoneGame(), defs, 5 * TICKS_PER_DAY);
    const raided = raids(events);
    expect(raided.length).toBeGreaterThan(0);
    const first = raided[0];
    if (first?.type !== 'shipRaided') throw new Error('no raid');
    expect(first.lost).toEqual([
      { good: 'ore', amount: Math.ceil((10 * RAID_LOSS_PERCENT) / 100) },
    ]);
    // Never twice within a day.
    for (let i = 1; i < raided.length; i++)
      expect((raided[i]?.tick ?? 0) - (raided[i - 1]?.tick ?? 0)).toBeGreaterThanOrEqual(
        TICKS_PER_DAY,
      );
    expect(shipOf(state).cargo.ore ?? 0).toBeLessThan(10);
  });

  it('empty ships pay a ransom instead', () => {
    const { events, state } = advance(zoneGame({}), defs, 5 * TICKS_PER_DAY);
    const first = raids(events)[0];
    if (first?.type !== 'shipRaided') throw new Error('no raid');
    expect(first.ransom).toBeGreaterThan(0);
    const piracy = state.finances.days.reduce((sum, d) => sum + (d.amounts.piracy ?? 0), 0);
    expect(piracy).toBeGreaterThanOrEqual(first.ransom);
  });

  it('never raids during offline catch-up', () => {
    const { events } = advance(zoneGame(), defs, 5 * TICKS_PER_DAY, [], { safeMode: true });
    expect(raids(events)).toHaveLength(0);
  });

  it('a security team and a nearby patrol boat lower the risk', () => {
    const game = zoneGame();
    shipOf(game).securityTeam = true;
    expect(raidChancePermille(game, defs, shipOf(game))).toBe(14);

    const escorted = zoneGame();
    escorted.ships.p = {
      ...shipOf(escorted),
      id: 'p',
      type: 'patrol',
      cargo: {},
      location: { kind: 'anchored', position: { x: SEA.x + 50, y: SEA.y } },
    };
    expect(raidChancePermille(escorted, defs, shipOf(escorted))).toBe(10);
    // The patrol boat itself is never raided, and it wears the zone down.
    expect(raidChancePermille(escorted, defs, escorted.ships.p)).toBe(0);
    const later = advance(escorted, defs, 10 * TICKS_PER_HOUR).state;
    expect(later.world.pirateZones?.[0]?.strength).toBe(90);
  });

  it('coast guard waters are safe, and a zone that loses all strength is gone', () => {
    const game = zoneGame();
    game.islands.a!.position = { x: SEA.x - 50, y: SEA.y };
    game.buildings.g = {
      id: 'g',
      type: 'guard',
      islandId: 'a',
      active: true,
      running: false,
      progress: 0,
      status: 'producing',
    };
    expect(zoneAt(game, defs, SEA)).toBeNull();
    expect(raidChancePermille(game, defs, shipOf(game))).toBe(0);

    game.world.pirateZones = [{ id: 'z', position: SEA, target: SEA, strength: 3 }];
    const { state, events } = advance(game, defs, 3 * TICKS_PER_HOUR);
    expect(state.world.pirateZones).toEqual([]);
    expect(events).toContainEqual(expect.objectContaining({ type: 'pirateZoneCleared' }));
  });

  it('places the first zones away from the islands and lets them drift', () => {
    const game = newTestGame();
    game.islands.b!.position = { x: 900, y: 700 };
    const day = advance(game, defs, TICKS_PER_DAY).state;
    const zones = day.world.pirateZones ?? [];
    expect(zones.length).toBeGreaterThanOrEqual(1);
    for (const zone of zones)
      for (const island of Object.values(day.islands))
        expect(
          Math.hypot(zone.position.x - island.position.x, zone.position.y - island.position.y),
        ).toBeGreaterThanOrEqual(160);
    const next = advance(day, defs, TICKS_PER_DAY).state;
    expect(next.world.pirateZones?.[0]?.position).not.toEqual(zones[0]?.position);
  });
});
