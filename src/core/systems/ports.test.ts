import { describe, expect, it } from 'vitest';
import { advance, step } from '../simulation.ts';
import { newTestGame, testDefs } from '../testing/fixtures.ts';
import { firstShip, oreAtoB, withRoute } from '../testing/helpers.ts';
import type { GameState } from '../model/state.ts';

/** Kai level: 1 berth, 60 units/h, 30 ticks base handling, demurrage 600/h. */
function atKai(state: GameState): GameState {
  state.islands.a!.portLevel = 1;
  return state;
}

describe('ports', () => {
  it('takes handling time at an upgraded port', () => {
    const game = atKai(newTestGame());
    game.islands.a!.storage.ore = 10;
    let state = withRoute(game, oreAtoB);

    state = advance(state, testDefs, 1).state;
    // 30 base + 10 units at 60/h = 10 ticks → 40 ticks at the berth
    expect(firstShip(state).port).toMatchObject({ status: 'berthed', handlingTicks: 40 });
    expect(firstShip(state).cargo.ore).toBe(10);

    state = advance(state, testDefs, 40).state;
    expect(firstShip(state).location.kind).toBe('sailing');
  });

  it('queues ships when all berths are busy and charges demurrage', () => {
    const game = atKai(newTestGame());
    game.islands.a!.storage.ore = 20;
    let state = advance(game, testDefs, 0, [
      { type: 'buyShip', shipType: 'boat', islandId: 'a', name: 'Zwei' },
    ]).state;
    const [one, two] = Object.keys(state.ships).sort();
    state = withRoute(state, oreAtoB, [one!, two!]);

    state = advance(state, testDefs, 1).state;
    expect(state.ships[one!]!.port.status).toBe('berthed');
    expect(state.ships[two!]!.port.status).toBe('queued');

    // First ship: 30 + 10 = 40 ticks handling. Second gets the berth afterwards.
    const result = advance(state, testDefs, 41);
    state = result.state;
    expect(state.ships[two!]!.port.status).toBe('berthed');
    const demurrage = result.events.find((e) => e.type === 'demurragePaid');
    expect(demurrage).toMatchObject({ shipId: two, amount: 400 }); // 40 ticks × 600/h
  });

  it('serves the queue first come, first served', () => {
    const game = atKai(newTestGame());
    game.islands.a!.storage.ore = 20;
    let state = advance(game, testDefs, 0, [
      { type: 'buyShip', shipType: 'boat', islandId: 'a', name: 'Zwei' },
    ]).state;
    const [one, two] = Object.keys(state.ships).sort();
    state = withRoute(state, oreAtoB, [two!]);
    state = advance(state, testDefs, 5).state; // ship two queues first and gets the berth
    state = withRoute(state, oreAtoB, [one!]);
    state = advance(state, testDefs, 1).state;
    expect(state.ships[two!]!.port.status).toBe('berthed');
    expect(state.ships[one!]!.port.status).toBe('queued');
  });

  it('upgrades a port step by step', () => {
    const { state, events } = step(newTestGame(), testDefs, [
      { type: 'upgradePort', islandId: 'a' },
    ]);
    expect(state.islands.a!.portLevel).toBe(1);
    expect(state.money).toBe(9000);
    expect(events[0]).toMatchObject({ type: 'portUpgraded', level: 1 });

    const again = step(state, testDefs, [{ type: 'upgradePort', islandId: 'a' }]);
    expect(again.events[0]).toMatchObject({ type: 'commandRejected', reason: 'max_level' });
  });

  it('blocks berthing during a strike', () => {
    const game = newTestGame();
    game.islands.a!.storage.ore = 5;
    game.effects['effect-x'] = {
      id: 'effect-x',
      kind: 'portStrike',
      islandId: 'a',
      good: null,
      endTick: 100,
    };
    let state = withRoute(game, oreAtoB);
    state = advance(state, testDefs, 50).state;
    expect(firstShip(state).port.status).toBe('queued');
    state = advance(state, testDefs, 52).state;
    expect(firstShip(state).location.kind).toBe('sailing');
  });
});
