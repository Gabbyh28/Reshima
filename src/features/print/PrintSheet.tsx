import { useLiveQuery } from 'dexie-react-hooks';
import { useId, useMemo, useState } from 'react';
import { Sheet } from '../../components/common/Sheet';
import { db } from '../../lib/db/db';
import type { DepartmentId } from '../../lib/departments/departments';
import { printPages } from '../../lib/list/print';
import { printPage } from '../../lib/platform/print';
import type { ShoppingList } from '../../lib/types';
import { useUi } from '../../store/ui';
import { he } from '../../strings/he';
import { PrintView } from './PrintView';
import styles from './PrintSheet.module.css';

interface PrintSheetProps {
  lists: readonly ShoppingList[];
  activeListId: string;
  departmentOrder: readonly DepartmentId[];
}

/** Choose which lists to print; the printed pages are rendered while the sheet is open. */
export function PrintSheet(props: PrintSheetProps) {
  const open = useUi((s) => s.sheet.kind === 'print');
  const closeSheet = useUi((s) => s.closeSheet);
  return (
    <Sheet open={open} title={he.printTitle} onClose={closeSheet}>
      {open && <PrintOptions key={props.activeListId} {...props} />}
    </Sheet>
  );
}

function PrintOptions({ lists, activeListId, departmentOrder }: PrintSheetProps) {
  const ids = { lists: useId(), bought: useId() };
  const items = useLiveQuery(() => db.items.toArray(), []);
  const showSnackbar = useUi((s) => s.showSnackbar);
  const [listIds, setListIds] = useState<string[]>([activeListId]);
  const [includeBought, setIncludeBought] = useState(false);

  const pages = useMemo(
    () => printPages(lists, items ?? [], departmentOrder, { listIds, includeBought }),
    [lists, items, departmentOrder, listIds, includeBought],
  );
  const countOf = (listId: string) =>
    items?.filter((i) => i.listId === listId && (includeBought || i.status !== 'bought')).length ??
    0;

  const toggleList = (id: string) =>
    setListIds((current) =>
      current.includes(id) ? current.filter((x) => x !== id) : [...current, id],
    );

  return (
    <div className={styles.options}>
      <p className={styles.hint}>{he.printHint}</p>

      <fieldset className={styles.group} aria-labelledby={ids.lists}>
        <legend id={ids.lists} className={styles.legend}>
          {he.printLists}
        </legend>
        {lists.map((list) => (
          <label key={list.id} className={styles.option}>
            <input
              type="checkbox"
              checked={listIds.includes(list.id)}
              onChange={() => toggleList(list.id)}
            />
            <span>{he.printListOption(list.name, countOf(list.id))}</span>
          </label>
        ))}
      </fieldset>

      <label className={styles.option} htmlFor={ids.bought}>
        <input
          id={ids.bought}
          type="checkbox"
          checked={includeBought}
          onChange={(e) => setIncludeBought(e.target.checked)}
        />
        <span>{he.printIncludeBought}</span>
      </label>

      {items && pages.length === 0 && (
        <p className={styles.empty} role="status">
          {he.printNothing}
        </p>
      )}

      <button
        type="button"
        className="btn btn-primary"
        disabled={pages.length === 0}
        onClick={() => void printPage().catch(() => showSnackbar({ message: he.errorGeneric }))}
      >
        {he.printAction}
      </button>

      <PrintView pages={pages} date={new Date()} />
    </div>
  );
}
