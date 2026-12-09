import { onOutboxChange, setOutboxRecording } from '../db/outbox';
import { mergeRows } from './merge';
import { pullAll } from './pull';
import { pendingCount, pushOutbox } from './push';
import type { RealtimeSource, Remote } from './remote';

export type SyncStatus = 'syncing' | 'synced' | 'offline';

export interface SyncEngineOptions {
  remote: Remote;
  realtime?: RealtimeSource | undefined;
  householdId: string;
  userId: string;
  onStatus?: (status: SyncStatus, pending: number) => void;
  /** Retry delays after a failure (ms). The last one repeats. */
  backoff?: readonly number[];
}

const DEFAULT_BACKOFF = [2_000, 5_000, 15_000, 30_000, 60_000] as const;
const PUSH_DEBOUNCE_MS = 150;

/**
 * Local-first sync. Writes land in IndexedDB and the outbox at once; the engine pushes the
 * outbox in order, pulls what changed elsewhere, listens to Realtime, and retries with backoff
 * whenever the network or the server is away. One cycle runs at a time.
 */
export class SyncEngine {
  private readonly options: SyncEngineOptions;
  private readonly cleanups: (() => void)[] = [];
  private running: Promise<void> | null = null;
  private rerun = false;
  private needsPull = true;
  private failures = 0;
  private retryTimer: ReturnType<typeof setTimeout> | undefined;
  private pushTimer: ReturnType<typeof setTimeout> | undefined;
  private stopped = true;

  constructor(options: SyncEngineOptions) {
    this.options = options;
  }

  start(): void {
    if (!this.stopped) return;
    this.stopped = false;
    setOutboxRecording(true);
    this.cleanups.push(onOutboxChange(() => this.schedulePush()));

    if (typeof window !== 'undefined') {
      const wake = () => this.requestPull();
      const visible = () => {
        if (document.visibilityState === 'visible') this.requestPull();
      };
      window.addEventListener('online', wake);
      document.addEventListener('visibilitychange', visible);
      this.cleanups.push(() => {
        window.removeEventListener('online', wake);
        document.removeEventListener('visibilitychange', visible);
      });
    }

    const { realtime, householdId, userId } = this.options;
    if (realtime) {
      this.cleanups.push(
        realtime(householdId, {
          onRow: (table, row) => void mergeRows(table, [row], { live: true, me: userId }),
          onConnected: () => this.requestPull(),
        }),
      );
    }
    void this.sync();
  }

  stop(): void {
    this.stopped = true;
    clearTimeout(this.retryTimer);
    clearTimeout(this.pushTimer);
    this.cleanups.splice(0).forEach((cleanup) => cleanup());
  }

  /** Something may have changed elsewhere (back online, app in front, reconnected). */
  requestPull(): void {
    this.needsPull = true;
    void this.sync();
  }

  /** Runs a cycle now, or right after the one in progress. Resolves when the queue settles. */
  sync(): Promise<void> {
    if (this.stopped) return Promise.resolve();
    if (this.running) {
      this.rerun = true;
      return this.running;
    }
    this.running = (async () => {
      do {
        this.rerun = false;
        await this.cycle();
      } while (this.rerun && !this.stopped);
    })().finally(() => {
      this.running = null;
    });
    return this.running;
  }

  private schedulePush(): void {
    clearTimeout(this.pushTimer);
    this.pushTimer = setTimeout(() => void this.sync(), PUSH_DEBOUNCE_MS);
  }

  private async cycle(): Promise<void> {
    const { remote, householdId, userId } = this.options;
    await this.report('syncing');
    try {
      if ((await pushOutbox(remote, householdId)) === 'offline') throw new Error('push failed');
      if (this.needsPull) {
        await pullAll(remote, householdId, userId);
        this.needsPull = false;
      }
      this.failures = 0;
      clearTimeout(this.retryTimer);
      await this.report('synced');
    } catch {
      await this.report('offline');
      this.scheduleRetry();
    }
  }

  private scheduleRetry(): void {
    if (this.stopped) return;
    const delays = this.options.backoff ?? DEFAULT_BACKOFF;
    const delay = delays[Math.min(this.failures, delays.length - 1)] ?? 60_000;
    this.failures += 1;
    clearTimeout(this.retryTimer);
    this.retryTimer = setTimeout(() => void this.sync(), delay);
  }

  private async report(status: SyncStatus): Promise<void> {
    this.options.onStatus?.(status, await pendingCount());
  }
}
