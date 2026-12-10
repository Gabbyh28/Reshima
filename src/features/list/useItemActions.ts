import { useMemo } from 'react';
import type { ItemActions } from '../../components/list/ItemRow';
import { STRIKE_MS } from '../../components/list/PenStrike';
import * as items from '../../lib/db/items';
import { haptic } from '../../lib/platform/haptics';
import { useUi } from '../../store/ui';
import { he } from '../../strings/he';

type ShowSnackbar = ReturnType<typeof useUi.getState>['showSnackbar'];

/** Wires item rows to the repository, with haptics and error messages. */
export function useItemActions(): ItemActions {
  const openSheet = useUi((s) => s.openSheet);
  const showSnackbar = useUi((s) => s.showSnackbar);

  return useMemo(() => {
    const run = (promise: Promise<unknown>) =>
      promise.catch(() => showSnackbar({ message: he.errorGeneric }));
    return {
      toggleBought: (item) => {
        haptic('light');
        // Let the pen finish crossing the item out before it moves to the bottom.
        const delay = item.status === 'bought' ? 0 : STRIKE_MS;
        window.setTimeout(() => void run(items.toggleBought(item.id)), delay);
      },
      toggleMissing: (item) => {
        haptic('medium');
        void run(items.toggleMissing(item.id));
      },
      step: (item, direction) => {
        haptic('light');
        void run(items.changeQuantity(item.id, direction));
      },
      edit: (item, focus) => openSheet({ kind: 'editItem', itemId: item.id, focus }),
      remove: (item) => {
        haptic('medium');
        void run(removeWithUndo(item.id, showSnackbar));
      },
    };
  }, [openSheet, showSnackbar]);
}

/** Deletes an item and offers to undo it from the snackbar. */
async function removeWithUndo(id: string, showSnackbar: ShowSnackbar) {
  const deleted = await items.deleteItem(id);
  if (!deleted) return;
  showSnackbar({
    message: he.deleted(deleted.name),
    actionLabel: he.undo,
    onAction: () => void items.restoreItem(deleted),
  });
}

export function useDeleteItem() {
  const showSnackbar = useUi((s) => s.showSnackbar);
  return (id: string) => removeWithUndo(id, showSnackbar);
}
