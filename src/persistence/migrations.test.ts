import { describe, expect, it } from 'vitest';
import { gzipSync, strToU8 } from 'fflate';
import { advance, createNewGame, SCHEMA_VERSION, TICKS_PER_DAY } from '../core/index.ts';
import { definitions, starterScenario } from '../data/index.ts';
import { decodeSave, SAVE_FORMAT } from './saveFormat.ts';

/** Builds a state shaped like a milestone-2 (schema 1) save. */
function v1Save(): Uint8Array {
  const v2 = createNewGame(definitions, starterScenario, 7);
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
  const state = { ...rest, schemaVersion: 1, islands, ships };
  return gzipSync(
    strToU8(JSON.stringify({ format: SAVE_FORMAT, schemaVersion: 1, savedAt: 1, state })),
  );
}

describe('save migrations', () => {
  it('upgrades a milestone-2 save to the current schema', () => {
    const { state } = decodeSave(v1Save());
    expect(state.schemaVersion).toBe(SCHEMA_VERSION);
    expect(state.islands['east-cape']?.weather.stormRisk).toBe(8);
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
});
