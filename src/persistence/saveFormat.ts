import { gunzipSync, gzipSync, strFromU8, strToU8 } from 'fflate';
import { SCHEMA_VERSION, type GameState } from '../core/index.ts';

/** Identifies our files, so a random .json or .gz is rejected early. */
export const SAVE_FORMAT = 'tradewind-horizons-save';

export interface SaveEnvelope {
  format: typeof SAVE_FORMAT;
  schemaVersion: number;
  savedAt: number;
  state: GameState;
}

export class SaveFormatError extends Error {
  override name = 'SaveFormatError';
}

type Migration = (state: Record<string, unknown>) => Record<string, unknown>;

/**
 * Migrations from version N to N+1, keyed by N. Add one whenever GameState changes
 * in a way older saves cannot be read as they are.
 */
const migrations: Record<number, Migration> = {};

function migrate(envelope: Record<string, unknown>): GameState {
  let version = envelope.schemaVersion;
  let state = envelope.state;
  if (typeof version !== 'number' || !Number.isInteger(version)) {
    throw new SaveFormatError('Spielstand hat keine gültige Versionsnummer.');
  }
  if (version > SCHEMA_VERSION) {
    throw new SaveFormatError('Spielstand stammt aus einer neueren Version des Spiels.');
  }
  if (typeof state !== 'object' || state === null) {
    throw new SaveFormatError('Spielstand enthält keine Spieldaten.');
  }
  while (version < SCHEMA_VERSION) {
    const step = migrations[version];
    if (!step) throw new SaveFormatError(`Keine Migration von Version ${version} vorhanden.`);
    state = step(state as Record<string, unknown>);
    version += 1;
  }
  const result = state as GameState;
  if (typeof result.tick !== 'number' || typeof result.islands !== 'object') {
    throw new SaveFormatError('Spielstand ist unvollständig.');
  }
  return result;
}

/** GameState → gzip-compressed JSON. */
export function encodeSave(state: GameState, savedAt: number): Uint8Array {
  const envelope: SaveEnvelope = {
    format: SAVE_FORMAT,
    schemaVersion: state.schemaVersion,
    savedAt,
    state,
  };
  return gzipSync(strToU8(JSON.stringify(envelope)), { level: 6 });
}

/** gzip-compressed JSON → GameState (migrated to the current schema). */
export function decodeSave(bytes: Uint8Array): { state: GameState; savedAt: number } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(strFromU8(gunzipSync(bytes)));
  } catch {
    throw new SaveFormatError('Datei ist kein gültiger Spielstand.');
  }
  if (typeof parsed !== 'object' || parsed === null) {
    throw new SaveFormatError('Datei ist kein gültiger Spielstand.');
  }
  const envelope = parsed as Record<string, unknown>;
  if (envelope.format !== SAVE_FORMAT) {
    throw new SaveFormatError('Datei ist kein Tradewind-Horizons-Spielstand.');
  }
  const savedAt = typeof envelope.savedAt === 'number' ? envelope.savedAt : 0;
  return { state: migrate(envelope), savedAt };
}
