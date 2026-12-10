import { useMemo } from 'react';
import { addItem } from '../../lib/db/items';
import { snoozeSuggestion, stopSuggesting } from '../../lib/db/memory';
import { haptic } from '../../lib/platform/haptics';
import { dueSuggestions, snoozeUntil } from '../../lib/suggest/due';
import type { DepartmentId } from '../../lib/departments/departments';
import { useUi } from '../../store/ui';
import { he } from '../../strings/he';
import { useProductMemory, useWaitingKeys } from '../list/useListData';
import styles from './SuggestionNote.module.css';
import { HandText } from '../../components/common/HandText';
import { useNow } from '../../hooks/useNow';

interface SuggestionNoteProps {
  listId: string;
  addedBy: string;
  onAdded: (departments: DepartmentId[]) => void;
}

/**
 * A small slip stuck on the note: "you usually buy milk every 5 days, it has been 7. Add it?".
 * One suggestion at a time, the most overdue first.
 */
export function SuggestionNote({ listId, addedBy, onAdded }: SuggestionNoteProps) {
  const memories = useProductMemory();
  const waiting = useWaitingKeys('all');
  const showSnackbar = useUi((s) => s.showSnackbar);
  const now = useNow();
  const suggestion = useMemo(
    () => (memories && waiting ? dueSuggestions(memories, waiting, now)[0] : undefined),
    [memories, waiting, now],
  );
  if (!suggestion) return null;

  const { memory } = suggestion;
  const name = memory.displayName ?? memory.key;
  const run = (work: Promise<unknown>) =>
    work.catch(() => showSnackbar({ message: he.errorGeneric }));

  const accept = async () => {
    const item = await addItem({
      listId,
      addedBy,
      name,
      quantity: memory.stapleQuantity ?? 1,
      unit: memory.unit ?? 'unit',
      department: memory.department,
    });
    haptic('light');
    onAdded([item.department]);
    showSnackbar({ message: he.suggestionAdded(name) });
  };

  return (
    <aside className={styles.slip} aria-label={he.suggestionLabel} aria-live="polite">
      <p className={styles.text}>
        <HandText text={he.suggestion(name, suggestion.intervalDays, suggestion.elapsedDays)} />
      </p>
      <div className={styles.actions}>
        <button type="button" className={styles.yes} onClick={() => void run(accept())}>
          {he.suggestionYes}
        </button>
        <button
          type="button"
          className={styles.other}
          onClick={() => void run(snoozeSuggestion(memory.key, snoozeUntil(suggestion, now)))}
        >
          {he.suggestionLater}
        </button>
        <button
          type="button"
          className={styles.other}
          onClick={() => void run(stopSuggesting(memory.key))}
        >
          {he.suggestionNever}
        </button>
      </div>
    </aside>
  );
}
