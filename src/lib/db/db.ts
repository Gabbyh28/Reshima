import Dexie, { type EntityTable } from 'dexie';
import type { Item, ProductMemory, ShoppingList } from '../types';

export interface SettingRow {
  key: string;
  value: unknown;
}

export class PetekDB extends Dexie {
  items!: EntityTable<Item, 'id'>;
  lists!: EntityTable<ShoppingList, 'id'>;
  productMemory!: EntityTable<ProductMemory, 'key'>;
  settings!: EntityTable<SettingRow, 'key'>;

  constructor(name = 'petek') {
    super(name);
    this.version(1).stores({
      items: 'id, listId, updatedAt',
      lists: 'id, sortOrder',
      productMemory: 'key, lastAddedAt',
      settings: 'key',
    });
  }
}

export const db = new PetekDB();
