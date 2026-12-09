import { db } from '../lib/db/db';

/** Wipes every table between tests (fake-indexeddb keeps state per process). */
export async function resetDb(): Promise<void> {
  await Promise.all(db.tables.map((table) => table.clear()));
}
