import type { GameState } from '../core/index.ts';
import { TradewindDatabase, type SaveMeta } from './db.ts';
import { decodeSave, encodeSave } from './saveFormat.ts';
import { DEFAULT_SETTINGS, normalizeSettings, type Settings } from './settings.ts';

export interface LoadedSave {
  state: GameState;
  savedAt: number;
}

export const AUTOSAVE_SLOT = 'auto';

/** Platform-neutral save storage (see docs/03-architektur.md#plattform-abstraktion). */
export interface StorageAdapter {
  list(): Promise<SaveMeta[]>;
  save(slot: string, name: string, state: GameState): Promise<SaveMeta>;
  load(slot: string): Promise<GameState | null>;
  loadWithTime(slot: string): Promise<LoadedSave | null>;
  remove(slot: string): Promise<void>;
  loadSettings(): Promise<Settings>;
  saveSettings(settings: Settings): Promise<void>;
}

const SETTINGS_KEY = 'settings';

export class DexieStorage implements StorageAdapter {
  private readonly db: TradewindDatabase;

  constructor(db = new TradewindDatabase()) {
    this.db = db;
  }

  async list(): Promise<SaveMeta[]> {
    return this.db.saves.orderBy('updatedAt').reverse().toArray();
  }

  async save(slot: string, name: string, state: GameState): Promise<SaveMeta> {
    const now = Date.now();
    const data = encodeSave(state, now);
    const meta: SaveMeta = {
      slot,
      name,
      updatedAt: now,
      tick: state.tick,
      money: state.money,
      scenarioId: state.scenarioId,
      schemaVersion: state.schemaVersion,
      bytes: data.byteLength,
    };
    // One transaction: metadata and data are always written together.
    await this.db.transaction('rw', this.db.saves, this.db.saveData, async () => {
      await this.db.saves.put(meta);
      await this.db.saveData.put({ slot, data });
    });
    return meta;
  }

  async load(slot: string): Promise<GameState | null> {
    return (await this.loadWithTime(slot))?.state ?? null;
  }

  async loadWithTime(slot: string): Promise<LoadedSave | null> {
    const blob = await this.db.saveData.get(slot);
    return blob ? decodeSave(blob.data) : null;
  }

  async loadSettings(): Promise<Settings> {
    const row = await this.db.settings.get(SETTINGS_KEY);
    return row ? normalizeSettings(row.value) : { ...DEFAULT_SETTINGS };
  }

  async saveSettings(settings: Settings): Promise<void> {
    await this.db.settings.put({ key: SETTINGS_KEY, value: settings });
  }

  async remove(slot: string): Promise<void> {
    await this.db.transaction('rw', this.db.saves, this.db.saveData, async () => {
      await this.db.saves.delete(slot);
      await this.db.saveData.delete(slot);
    });
  }
}

/**
 * Asks the browser not to evict our data under storage pressure.
 * Returns whether storage is (now) persistent; false if unsupported or denied.
 */
export async function requestPersistentStorage(): Promise<boolean> {
  if (!navigator.storage?.persist) return false;
  if (await navigator.storage.persisted()) return true;
  return navigator.storage.persist();
}
