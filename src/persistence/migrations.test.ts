import { describe, expect, it } from 'vitest';
import { gzipSync, strToU8 } from 'fflate';
import { advance, createNewGame, SCHEMA_VERSION, TICKS_PER_DAY } from '../core/index.ts';
import { definitions, starterScenario } from '../data/index.ts';
import { decodeSave, SAVE_FORMAT } from './saveFormat.ts';

function encode(schemaVersion: number, state: unknown): Uint8Array {
  return gzipSync(
    strToU8(JSON.stringify({ format: SAVE_FORMAT, schemaVersion, savedAt: 1, state })),
  );
}

/** A state shaped like a milestone-3 (schema 2) save: no modes, goals, unlocks or sell orders. */
function v2State() {
  const v3 = createNewGame(definitions, starterScenario, 7);
  const islands = Object.fromEntries(
    Object.entries(v3.islands).map(([id, island]) => {
      const { unlocked: _u, unlockCost: _c, deposits: _d, sellOrders: _s, ...rest } = island;
      return [id, rest];
    }),
  );
  const { progress: _p, ...rest } = v3;
  return { ...rest, schemaVersion: 2, islands };
}

/** Builds a state shaped like a milestone-2 (schema 1) save. */
function v1Save(): Uint8Array {
  const v2 = v2State();
  const islands = Object.fromEntries(
    Object.entries(v2.islands).map(([id, island]) => {
      const { portLevel: _portLevel, weather: _weather, ...rest } = island;
      return [id, rest];
    }),
  );
  const ships = Object.fromEntries(
    Object.entries(v2.ships).map(([id, ship]) => {
      const { condition: _condition, port: _port, ...rest } = ship;
      return [id, rest];
    }),
  );
  const { contracts: _c, effects: _e, world: _w, ...rest } = v2;
  return encode(1, { ...rest, schemaVersion: 1, islands, ships });
}

describe('save migrations', () => {
  it('upgrades a milestone-2 save to the current schema', () => {
    const { state } = decodeSave(v1Save());
    expect(state.schemaVersion).toBe(SCHEMA_VERSION);
    expect(state.islands['east-cape']?.weather.stormRisk).toBe(6);
    expect(state.islands['west-bay']?.portLevel).toBe(0);
    expect(Object.values(state.ships)[0]).toMatchObject({
      condition: 100,
      port: { status: 'idle' },
    });
    expect(state.world.fuelBasePrice).toBe(starterScenario.fuelBasePrice);
    expect(state.world.contractTemplates).toHaveLength(starterScenario.contractTemplates.length);
  });

  it('produces a state the simulation can continue', () => {
    const { state } = decodeSave(v1Save());
    const later = advance(state, definitions, 3 * TICKS_PER_DAY).state;
    expect(later.tick).toBe(3 * TICKS_PER_DAY);
  });

  it('turns a milestone-3 game into an endless game with everything unlocked', () => {
    const { state } = decodeSave(encode(2, v2State()));
    expect(state.schemaVersion).toBe(SCHEMA_VERSION);
    expect(state.progress).toMatchObject({
      mode: 'endless',
      status: 'running',
      goals: [],
      timeLimitTick: null,
    });
    expect(
      Object.values(state.islands).every((i) => i.unlocked && i.deposits && i.sellOrders),
    ).toBe(true);
    expect(advance(state, definitions, TICKS_PER_DAY).state.progress.status).toBe('running');
  });
});
