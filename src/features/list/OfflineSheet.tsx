import { Sheet } from '../../components/common/Sheet';
import { useSyncState } from '../../store/sync';
import { useUi } from '../../store/ui';
import { he } from '../../strings/he';
import styles from './OfflineSheet.module.css';

/** What happens without a network (at the store, in a lift): nothing is lost. */
export function OfflineSheet() {
  const open = useUi((s) => s.sheet.kind === 'offline');
  const closeSheet = useUi((s) => s.closeSheet);
  const pending = useSyncState((s) => s.pending);
  return (
    <Sheet open={open} title={he.offlineTitle} onClose={closeSheet}>
      <div className={styles.offline}>
        <p>{he.offlineKeepGoing}</p>
        <p>{he.offlineSaved}</p>
        <p className={styles.pending}>{he.offlinePending(pending)}</p>
        <p className={styles.muted}>{he.offlineOthers}</p>
        <button type="button" className="btn btn-primary" onClick={closeSheet}>
          {he.offlineOk}
        </button>
      </div>
    </Sheet>
  );
}
