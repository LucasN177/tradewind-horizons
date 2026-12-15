import { Dexie, type EntityTable } from 'dexie';

/** Small, list-friendly description of a save. */
export interface SaveMeta {
  slot: string;
  name: string;
  updatedAt: number;
  tick: number;
  money: number;
  scenarioId: string;
  schemaVersion: number;
  bytes: number;
}

/** The compressed game state, kept apart so listing saves stays cheap. */
export interface SaveBlob {
  slot: string;
  data: Uint8Array;
}

export class TradewindDatabase extends Dexie {
  saves!: EntityTable<SaveMeta, 'slot'>;
  saveData!: EntityTable<SaveBlob, 'slot'>;

  constructor(name = 'tradewind-horizons') {
    super(name);
    this.version(1).stores({
      saves: '&slot, updatedAt',
      saveData: '&slot',
    });
  }
}
