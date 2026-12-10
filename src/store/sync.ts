import { create } from 'zustand';
import type { SyncStatus } from '../lib/sync/engine';

interface SyncState {
  status: SyncStatus | 'off';
  pending: number;
  /** Household members with the app open right now (user ids). */
  online: string[];
  /** Of those, the ones in "I'm at the store" mode. */
  shopping: string[];
  setStatus: (status: SyncStatus, pending: number) => void;
  setOnline: (online: string[], shopping?: string[]) => void;
  reset: () => void;
}

/** Live sync and presence state for the UI. Nothing here needs to survive a reload. */
export const useSyncState = create<SyncState>()((set) => ({
  status: 'off',
  pending: 0,
  online: [],
  shopping: [],
  setStatus: (status, pending) => set({ status, pending }),
  setOnline: (online, shopping = []) => set({ online, shopping }),
  reset: () => set({ status: 'off', pending: 0, online: [], shopping: [] }),
}));
