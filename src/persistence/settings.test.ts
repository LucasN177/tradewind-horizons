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
    expect(normalizeSettings({ offlineMode: 'off', offlineCapHours: 24, graphics: '2d' })).toEqual({
      offlineMode: 'off',
      offlineCapHours: 24,
      graphics: '2d',
    });
    // Settings stored before milestone 4 have no graphics entry.
    expect(normalizeSettings({ offlineMode: 'off', offlineCapHours: 24 }).graphics).toBe('auto');
  });

  it('are stored in the database', async () => {
    const db = new TradewindDatabase('settings-test');
    const storage = new DexieStorage(db);
    expect(await storage.loadSettings()).toEqual(DEFAULT_SETTINGS);
    await storage.saveSettings({ offlineMode: 'production', offlineCapHours: 24, graphics: 'low' });
    expect(await storage.loadSettings()).toEqual({
      offlineMode: 'production',
      offlineCapHours: 24,
      graphics: 'low',
    });
    await db.delete();
  });
});
