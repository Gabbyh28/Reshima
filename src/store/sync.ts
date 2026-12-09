import { create } from 'zustand';
import type { SyncStatus } from '../lib/sync/engine';

interface SyncState {
  status: SyncStatus | 'off';
  pending: number;
  /** Household members with the app open right now (user ids). */
  online: string[];
  setStatus: (status: SyncStatus, pending: number) => void;
  setOnline: (online: string[]) => void;
  reset: () => void;
}

/** Live sync and presence state for the UI. Nothing here needs to survive a reload. */
export const useSyncState = create<SyncState>()((set) => ({
  status: 'off',
  pending: 0,
  online: [],
  setStatus: (status, pending) => set({ status, pending }),
  setOnline: (online) => set({ online }),
  reset: () => set({ status: 'off', pending: 0, online: [] }),
}));
