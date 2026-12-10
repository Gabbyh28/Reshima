import { useMemo } from 'react';
import { Sheet } from '../../components/common/Sheet';
import type { DepartmentId } from '../../lib/departments/departments';
import { shareText } from '../../lib/list/shareText';
import {
  canShareText,
  copyText,
  openWhatsApp,
  shareText as shareWithSystem,
} from '../../lib/platform/share';
import type { Item } from '../../lib/types';
import { useUi } from '../../store/ui';
import { he } from '../../strings/he';
import styles from './ShareListSheet.module.css';

interface ShareListSheetProps {
  listName: string;
  /** The open list's items; what is already bought is left out. */
  items: readonly Item[];
  departmentOrder: readonly DepartmentId[];
}

/** The list as a WhatsApp message: a preview, then WhatsApp, the system share sheet or copy. */
export function ShareListSheet({ listName, items, departmentOrder }: ShareListSheetProps) {
  const open = useUi((s) => s.sheet.kind === 'share');
  const closeSheet = useUi((s) => s.closeSheet);
  const showSnackbar = useUi((s) => s.showSnackbar);
  const empty = items.every((item) => item.status === 'bought');
  const text = useMemo(
    () => (open && !empty ? shareText(listName, items, departmentOrder, he) : ''),
    [open, empty, listName, items, departmentOrder],
  );

  const copy = async () => {
    const copied = await copyText(text);
    showSnackbar({ message: copied ? he.shareCopied : he.errorGeneric });
    if (copied) closeSheet();
  };

  return (
    <Sheet open={open} title={he.shareTitle} onClose={closeSheet}>
      {empty ? (
        <p className={styles.hint}>{he.shareEmpty}</p>
      ) : (
        <div className={styles.share}>
          <p className={styles.hint}>{he.shareHint}</p>
          <pre className={styles.preview}>{text}</pre>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              openWhatsApp(text);
              closeSheet();
            }}
          >
            {he.shareWhatsApp}
          </button>
          {canShareText() && (
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => void shareWithSystem(listName, text).then(closeSheet)}
            >
              {he.shareOther}
            </button>
          )}
          <button type="button" className="btn btn-secondary" onClick={() => void copy()}>
            {he.shareCopy}
          </button>
        </div>
      )}
    </Sheet>
  );
}
