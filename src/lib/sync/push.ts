import { db } from '../db/db';
import { RemoteError, type Remote } from './remote';

export type PushResult = 'done' | 'offline';

/**
 * Sends the outbox in order. Stops at the first failure that may be temporary (offline, server
 * hiccup) so that later operations never overtake earlier ones; drops an operation the server
 * rejects for good (invalid data, no permission), so one bad row cannot block the queue.
 */
export async function pushOutbox(remote: Remote, householdId: string): Promise<PushResult> {
  for (;;) {
    const entry = await db.outbox.orderBy('seq').first();
    if (!entry || entry.seq === undefined) return 'done';
    try {
      await remote.apply(entry, householdId);
      await db.outbox.delete(entry.seq);
    } catch (error) {
      if (error instanceof RemoteError && error.permanent) {
        console.warn(
          'sync: dropping an operation the server rejected',
          entry.op.kind,
          error.message,
        );
        await db.outbox.delete(entry.seq);
        continue;
      }
      await db.outbox.update(entry.seq, { attempts: entry.attempts + 1 });
      return 'offline';
    }
  }
}

export async function pendingCount(): Promise<number> {
  return db.outbox.count();
}
