import { Sheet } from '../../components/common/Sheet';
import { finishShopping } from '../../lib/db/trips';
import { haptic } from '../../lib/platform/haptics';
import type { Item } from '../../lib/types';
import { useUi } from '../../store/ui';
import { he } from '../../strings/he';
import styles from './Archive.module.css';
import { HandText } from '../../components/common/HandText';

interface FinishSheetProps {
  listId: string;
  finishedBy: string;
  items: readonly Item[];
}

/** End of a shopping trip: the note goes to the archive (the summary screen comes in stage 7). */
export function FinishSheet({ listId, finishedBy, items }: FinishSheetProps) {
  const open = useUi((s) => s.sheet.kind === 'finish');
  const closeSheet = useUi((s) => s.closeSheet);
  const showSnackbar = useUi((s) => s.showSnackbar);
  const bought = items.filter((item) => item.status === 'bought').length;
  const missing = items.filter((item) => item.status === 'missing').length;

  const finish = async () => {
    try {
      const trip = await finishShopping(listId, finishedBy);
      haptic('medium');
      closeSheet();
      if (trip) showSnackbar({ message: he.finishDone });
    } catch {
      showSnackbar({ message: he.errorGeneric });
    }
  };

  return (
    <Sheet open={open} title={he.finishTitle} onClose={closeSheet}>
      {bought + missing === 0 ? (
        <p className={styles.hint}>{he.finishNothing}</p>
      ) : (
        <div className={styles.stack}>
          <p className={styles.summary}>
            <HandText text={he.finishSummary(bought, missing)} />
          </p>
          <p className={styles.hint}>{he.finishHint}</p>
          <button type="button" className="btn btn-primary" onClick={() => void finish()}>
            {he.finishAction}
          </button>
          <button type="button" className="btn btn-secondary" onClick={closeSheet}>
            {he.cancel}
          </button>
        </div>
      )}
    </Sheet>
  );
}
