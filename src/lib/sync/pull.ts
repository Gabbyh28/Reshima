import { getSetting, setSetting } from '../db/settings';
import { mergeDepartmentOrder, mergeRows } from './merge';
import { SYNC_TABLES, type Remote } from './remote';

/** Re-read a little before the cursor: rows committed late can carry an earlier timestamp. */
export const CURSOR_OVERLAP_MS = 5000;

export function sinceCursor(cursor: string | undefined): string | null {
  if (!cursor) return null;
  return new Date(Date.parse(cursor) - CURSOR_OVERLAP_MS).toISOString();
}

/** Catch-up: everything that changed since the last pull, table by table. Merging is idempotent. */
export async function pullAll(remote: Remote, householdId: string, me?: string): Promise<void> {
  for (const table of SYNC_TABLES) {
    const cursors = await getSetting('syncCursors');
    const rows = await remote.pull(table, householdId, sinceCursor(cursors[table]));
    const latest = await mergeRows(table, rows, me ? { me } : {});
    if (latest && (!cursors[table] || latest > (cursors[table] ?? ''))) {
      await setSetting('syncCursors', { ...(await getSetting('syncCursors')), [table]: latest });
    }
  }
  await mergeDepartmentOrder(await remote.pullDepartmentOrder(householdId));
}
