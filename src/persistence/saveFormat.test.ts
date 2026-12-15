import { describe, expect, it } from 'vitest';
import { gzipSync, strToU8 } from 'fflate';
import { newTestGame } from '../core/testing/fixtures.ts';
import { decodeSave, encodeSave, SAVE_FORMAT, SaveFormatError } from './saveFormat.ts';

const gz = (value: unknown) => gzipSync(strToU8(JSON.stringify(value)));

describe('save format', () => {
  it('round-trips a game state', () => {
    const state = newTestGame(5);
    const bytes = encodeSave(state, 1234);
    expect(decodeSave(bytes)).toEqual({ state, savedAt: 1234 });
  });

  it('compresses the state', () => {
    const state = newTestGame();
    expect(encodeSave(state, 0).byteLength).toBeLessThan(JSON.stringify(state).length);
  });

  it('rejects garbage, foreign files and newer versions', () => {
    expect(() => decodeSave(new Uint8Array([1, 2, 3]))).toThrow(SaveFormatError);
    expect(() => decodeSave(gz({ format: 'other' }))).toThrow(/kein Tradewind/);
    expect(() =>
      decodeSave(gz({ format: SAVE_FORMAT, schemaVersion: 999, state: newTestGame() })),
    ).toThrow(/neueren Version/);
    expect(() => decodeSave(gz({ format: SAVE_FORMAT, schemaVersion: 1, state: {} }))).toThrow(
      /unvollständig/,
    );
  });
});
