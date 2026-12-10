import Dexie, { type EntityTable } from 'dexie';
import type { Item, Member, ProductMemory, ShoppingList, ShoppingTrip } from '../types';
import type { OutboxEntry } from './outbox';

export interface SettingRow {
  key: string;
  value: unknown;
}

export class PetekDB extends Dexie {
  items!: EntityTable<Item, 'id'>;
  lists!: EntityTable<ShoppingList, 'id'>;
  productMemory!: EntityTable<ProductMemory, 'key'>;
  settings!: EntityTable<SettingRow, 'key'>;
  outbox!: EntityTable<OutboxEntry, 'seq'>;
  members!: EntityTable<Member, 'id'>;
  trips!: EntityTable<ShoppingTrip, 'id'>;

  constructor(name = 'petek') {
    super(name);
    this.version(1).stores({
      items: 'id, listId, updatedAt',
      lists: 'id, sortOrder',
      productMemory: 'key, lastAddedAt',
      settings: 'key',
    });
    // Stage 5: sync queue and the household's members (names and inks).
    this.version(2).stores({
      outbox: '++seq',
      members: 'id',
    });
    // Stage 6: the archive of finished shopping trips.
    this.version(3).stores({
      trips: 'id, finishedAt',
    });
  }
}

export const db = new PetekDB();
