import { create } from 'zustand';

export interface SnackbarState {
  id: number;
  message: string;
  actionLabel?: string | undefined;
  onAction?: (() => void) | undefined;
}

type Sheet =
  | { kind: 'none' }
  | { kind: 'editItem'; itemId: string; focus: 'name' | 'quantity' }
  | { kind: 'departmentOrder' }
  | { kind: 'newList' }
  | { kind: 'family' }
  | { kind: 'menu' }
  | { kind: 'print' }
  | { kind: 'share' }
  | { kind: 'recap' }
  | { kind: 'offline' }
  | { kind: 'staples' }
  | { kind: 'finish' }
  | { kind: 'archive' }
  | { kind: 'settings' };

interface UiState {
  sheet: Sheet;
  /** The note is being torn off at the end of a shopping trip. */
  tearing: boolean;
  setTearing: (tearing: boolean) => void;
  snackbar: SnackbarState | null;
  openSheet: (sheet: Sheet) => void;
  closeSheet: () => void;
  showSnackbar: (snackbar: Omit<SnackbarState, 'id'>) => void;
  hideSnackbar: (id: number) => void;
}

let snackbarSeq = 0;

/** Transient UI state only. Anything that must survive a reload lives in the database. */
export const useUi = create<UiState>()((set) => ({
  sheet: { kind: 'none' },
  tearing: false,
  setTearing: (tearing) => set({ tearing }),
  snackbar: null,
  openSheet: (sheet) => set({ sheet }),
  closeSheet: () => set({ sheet: { kind: 'none' } }),
  showSnackbar: (snackbar) => set({ snackbar: { ...snackbar, id: ++snackbarSeq } }),
  hideSnackbar: (id) => set((state) => (state.snackbar?.id === id ? { snackbar: null } : state)),
}));
