import { useState } from 'react';
import { Sheet } from '../../components/common/Sheet';
import { useSyncState } from '../../store/sync';
import { useUi } from '../../store/ui';
import { he } from '../../strings/he';
import styles from './MenuSheet.module.css';

interface MenuSheetProps {
  /** Synced mode only: the family sheet and signing out. */
  onSignOut?: (() => void) | undefined;
}

/** Everything that is not writing on the note: printing, department order, family, account. */
export function MenuSheet({ onSignOut }: MenuSheetProps) {
  const open = useUi((s) => s.sheet.kind === 'menu');
  const openSheet = useUi((s) => s.openSheet);
  const closeSheet = useUi((s) => s.closeSheet);
  const pending = useSyncState((s) => s.pending);
  const [confirming, setConfirming] = useState(false);
  const close = () => {
    setConfirming(false);
    closeSheet();
  };

  if (confirming && onSignOut) {
    return (
      <Sheet open={open} title={he.signOut} onClose={close}>
        <div className={styles.confirm}>
          <p>{he.signOutConfirm}</p>
          {pending > 0 && <p className={styles.warning}>{he.signOutPending(pending)}</p>}
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              close();
              onSignOut();
            }}
          >
            {he.signOut}
          </button>
          <button type="button" className="btn btn-secondary" onClick={() => setConfirming(false)}>
            {he.cancel}
          </button>
        </div>
      </Sheet>
    );
  }

  return (
    <Sheet open={open} title={he.menu} onClose={close}>
      <ul className={styles.menu}>
        <li>
          <button
            type="button"
            className={styles.entry}
            onClick={() => openSheet({ kind: 'finish' })}
          >
            {he.finishMenu}
          </button>
        </li>
        <li>
          <button
            type="button"
            className={styles.entry}
            onClick={() => openSheet({ kind: 'share' })}
          >
            {he.shareMenu}
          </button>
        </li>
        <li>
          <button
            type="button"
            className={styles.entry}
            onClick={() => openSheet({ kind: 'staples' })}
          >
            {he.staplesMenu}
          </button>
        </li>
        <li>
          <button
            type="button"
            className={styles.entry}
            onClick={() => openSheet({ kind: 'archive' })}
          >
            {he.archiveMenu}
          </button>
        </li>
        <li>
          <button
            type="button"
            className={styles.entry}
            onClick={() => openSheet({ kind: 'recap' })}
          >
            {he.recapMenu}
          </button>
        </li>
        <li>
          <button
            type="button"
            className={styles.entry}
            onClick={() => openSheet({ kind: 'print' })}
          >
            {he.print}
          </button>
        </li>
        <li>
          <button
            type="button"
            className={styles.entry}
            onClick={() => openSheet({ kind: 'departmentOrder' })}
          >
            {he.departmentOrder}
          </button>
        </li>
        <li>
          <button
            type="button"
            className={styles.entry}
            onClick={() => openSheet({ kind: 'settings' })}
          >
            {he.settingsMenu}
          </button>
        </li>
        {onSignOut && (
          <>
            <li>
              <button
                type="button"
                className={styles.entry}
                onClick={() => openSheet({ kind: 'family' })}
              >
                {he.familyTitle}
              </button>
            </li>
            <li>
              <button type="button" className={styles.entry} onClick={() => setConfirming(true)}>
                {he.signOut}
              </button>
            </li>
          </>
        )}
      </ul>
    </Sheet>
  );
}
