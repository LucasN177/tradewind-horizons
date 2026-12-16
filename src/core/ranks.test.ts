import { describe, expect, it } from 'vitest';
import type { GameDefinitions } from './model/definitions.ts';
import type { GameState } from './model/state.ts';
import { step } from './simulation.ts';
import { changeReputation, companyRank, hasRank, rankOf } from './systems/progress.ts';
import { newTestGame, testDefs } from './testing/fixtures.ts';
import type { Command } from './model/commands.ts';
import type { GameEvent } from './model/events.ts';

/** Test content with three ranks; the smelter, the boat and the quay need rank 1 or 2. */
const defs: GameDefinitions = {
  ...testDefs,
  ranks: [
    { name: 'Klein', icon: '🛶', minReputation: 0 },
    { name: 'Mittel', icon: '⚓', minReputation: 60 },
    { name: 'Groß', icon: '👑', minReputation: 80 },
  ],
  buildings: {
    ...testDefs.buildings,
    smelter: { ...testDefs.buildings.smelter!, requiresRank: 1 },
  },
  ships: { boat: { ...testDefs.ships.boat!, requiresRank: 2 } },
  ports: [testDefs.ports[0]!, { ...testDefs.ports[1]!, requiresRank: 1 }],
};

function bump(state: GameState, delta: number): GameEvent[] {
  const events: GameEvent[] = [];
  changeReputation({ state, defs, events, options: {} as never }, delta);
  return events;
}

function richGame(reputation: number): GameState {
  const game = newTestGame();
  game.money = 100_000;
  game.progress.reputation = reputation;
  game.progress.bestReputation = reputation;
  return game;
}

describe('company ranks', () => {
  it('maps reputation to the highest rank it reaches', () => {
    expect(rankOf(defs, 0)).toBe(0);
    expect(rankOf(defs, 59)).toBe(0);
    expect(rankOf(defs, 60)).toBe(1);
    expect(rankOf(defs, 100)).toBe(2);
    expect(rankOf(testDefs, 100)).toBe(0);
  });

  it('keeps a rank once reached, even when reputation falls again', () => {
    const game = richGame(55);
    const events = bump(game, 10);
    expect(events).toContainEqual(expect.objectContaining({ type: 'rankReached', rank: 1 }));
    expect(companyRank(game, defs)).toBe(1);

    bump(game, -30);
    expect(game.progress.reputation).toBe(35);
    expect(game.progress.bestReputation).toBe(65);
    expect(companyRank(game, defs)).toBe(1);
    // Climbing back to an old best does not announce the rank again.
    expect(bump(game, 30).some((e) => e.type === 'rankReached')).toBe(false);
  });

  it('announces every rank skipped in one jump', () => {
    const ranks = bump(richGame(50), 40)
      .filter((e) => e.type === 'rankReached')
      .map((e) => (e.type === 'rankReached' ? e.rank : -1));
    expect(ranks).toEqual([1, 2]);
  });

  it('locks buildings, ships and port levels behind their rank', () => {
    const reason = (game: GameState, command: Command) => {
      const e = step(game, defs, [command]).events.find((x) => x.type === 'commandRejected');
      return e?.type === 'commandRejected' ? e.reason : undefined;
    };
    const build = { type: 'buildBuilding', islandId: 'a', buildingType: 'smelter' } as const;
    const buy = { type: 'buyShip', shipType: 'boat', name: 'Neu' } as const;
    const upgrade = { type: 'upgradePort', islandId: 'a' } as const;

    const low = richGame(50);
    expect(reason(low, build)).toBe('rank_too_low');
    expect(reason(low, buy)).toBe('rank_too_low');
    expect(reason(low, upgrade)).toBe('rank_too_low');

    const mid = richGame(60);
    expect(reason(mid, build)).toBeUndefined();
    expect(reason(mid, upgrade)).toBeUndefined();
    expect(reason(mid, buy)).toBe('rank_too_low');
    expect(hasRank(mid, defs, 2)).toBe(false);
    expect(reason(richGame(80), buy)).toBeUndefined();
  });
});
