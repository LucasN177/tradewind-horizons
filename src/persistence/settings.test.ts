import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { TradewindDatabase } from './db.ts';
import { DEFAULT_SETTINGS, normalizeSettings } from './settings.ts';
import { DexieStorage } from './storage.ts';

describe('settings', () => {
  it('falls back to defaults for unknown values', () => {
    expect(normalizeSettings(null)).toEqual(DEFAULT_SETTINGS);
    expect(normalizeSettings({ offlineMode: 'weird', offlineCapHours: 3 })).toEqual(
      DEFAULT_SETTINGS,
    );
    expect(normalizeSettings({ offlineMode: 'off', offlineCapHours: 24 })).toEqual({
      offlineMode: 'off',
      offlineCapHours: 24,
    });
  });

  it('are stored in the database', async () => {
    const db = new TradewindDatabase('settings-test');
    const storage = new DexieStorage(db);
    expect(await storage.loadSettings()).toEqual(DEFAULT_SETTINGS);
    await storage.saveSettings({ offlineMode: 'production', offlineCapHours: 24 });
    expect(await storage.loadSettings()).toEqual({
      offlineMode: 'production',
      offlineCapHours: 24,
    });
    await db.delete();
  });
});
