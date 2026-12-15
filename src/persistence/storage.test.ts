import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it } from 'vitest';
import { advance } from '../core/index.ts';
import { newTestGame, testDefs } from '../core/testing/fixtures.ts';
import { TradewindDatabase } from './db.ts';
import { AUTOSAVE_SLOT, DexieStorage } from './storage.ts';

let counter = 0;
const databases: TradewindDatabase[] = [];

function freshStorage(): DexieStorage {
  const db = new TradewindDatabase(`test-${counter++}`);
  databases.push(db);
  return new DexieStorage(db);
}

afterEach(async () => {
  for (const db of databases.splice(0)) await db.delete();
});

describe('DexieStorage', () => {
  it('saves and loads a game', async () => {
    const storage = freshStorage();
    const state = advance(newTestGame(), testDefs, 500).state;
    const meta = await storage.save(AUTOSAVE_SLOT, 'Autosave', state);

    expect(meta).toMatchObject({ slot: 'auto', tick: 500, money: state.money, scenarioId: 'test' });
    expect(meta.bytes).toBeGreaterThan(0);
    expect(await storage.load(AUTOSAVE_SLOT)).toEqual(state);
  });

  it('returns null for unknown slots', async () => {
    expect(await freshStorage().load('nope')).toBeNull();
  });

  it('overwrites a slot and lists newest first', async () => {
    const storage = freshStorage();
    await storage.save('a', 'Erster', newTestGame());
    await new Promise((resolve) => setTimeout(resolve, 5));
    await storage.save('b', 'Zweiter', newTestGame());
    await new Promise((resolve) => setTimeout(resolve, 5));
    await storage.save('a', 'Erster neu', advance(newTestGame(), testDefs, 10).state);

    const list = await storage.list();
    expect(list.map((s) => s.name)).toEqual(['Erster neu', 'Zweiter']);
    expect((await storage.load('a'))?.tick).toBe(10);
  });

  it('removes metadata and data together', async () => {
    const storage = freshStorage();
    await storage.save('x', 'X', newTestGame());
    await storage.remove('x');
    expect(await storage.list()).toEqual([]);
    expect(await storage.load('x')).toBeNull();
  });
});
