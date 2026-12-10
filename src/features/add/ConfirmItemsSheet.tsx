import { useEffect, useId, useState } from 'react';
import { Sheet } from '../../components/common/Sheet';
import { QuantityInput } from '../../components/list/QuantityInput';
import { addItemsBatch, resolveDepartment } from '../../lib/db/items';
import { DEPARTMENT_IDS, type DepartmentId } from '../../lib/departments/departments';
import { formatQuantity } from '../../lib/list/format';
import { REVIEW_THRESHOLD, type ParsedItem } from '../../lib/parser';
import { haptic } from '../../lib/platform/haptics';
import { cleanName, normalizeName } from '../../lib/text/normalize';
import { UNIT_IDS, type Item, type UnitId } from '../../lib/types';
import { useUi } from '../../store/ui';
import { he } from '../../strings/he';
import { useListItems } from '../list/useListData';
import styles from './ConfirmItemsSheet.module.css';

interface ConfirmItemsSheetProps {
  /** The parsed items to confirm; `null` keeps the sheet closed. */
  items: readonly ParsedItem[] | null;
  listId: string;
  addedBy: string;
  /** What the microphone heard, shown above the rows so mistakes are easy to spot. */
  heard?: string | undefined;
  onClose: () => void;
  /** After adding: the departments that received items (so collapsed ones can open). */
  onAdded: (departments: DepartmentId[]) => void;
}

/** "Here is what I understood": edit or remove rows, then add them all at once. */
export function ConfirmItemsSheet({ items, ...props }: ConfirmItemsSheetProps) {
  return (
    <Sheet open={items !== null} title={he.confirmTitle} onClose={props.onClose}>
      {items && <ConfirmForm items={items} {...props} />}
    </Sheet>
  );
}

interface Row {
  key: string;
  name: string;
  quantity: number | null;
  unit: UnitId;
  department: DepartmentId;
  departmentTouched: boolean;
  doubtful: boolean;
}

const toRow = (item: ParsedItem): Row => ({
  key: crypto.randomUUID(),
  name: item.name,
  quantity: item.quantity,
  unit: item.unit,
  department: item.department ?? 'other',
  departmentTouched: false,
  doubtful: item.confidence < REVIEW_THRESHOLD,
});

function ConfirmForm({
  items,
  listId,
  addedBy,
  heard,
  onClose,
  onAdded,
}: Omit<ConfirmItemsSheetProps, 'items'> & { items: readonly ParsedItem[] }) {
  const [rows, setRows] = useState<Row[]>(() => items.map(toRow));
  const [saving, setSaving] = useState(false);
  const showSnackbar = useUi((s) => s.showSnackbar);
  const listItems = useListItems(listId);

  // What the household taught us beats the dictionary guess.
  useEffect(() => {
    let cancelled = false;
    void Promise.all(items.map((item) => resolveDepartment(item.name))).then((departments) => {
      if (cancelled) return;
      setRows((current) =>
        current.map((row, index) =>
          row.departmentTouched
            ? row
            : { ...row, department: departments[index] ?? row.department },
        ),
      );
    });
    return () => {
      cancelled = true;
    };
  }, [items]);

  const patch = (key: string, changes: Partial<Row>) => {
    setRows((current) => current.map((row) => (row.key === key ? { ...row, ...changes } : row)));
    // A renamed row moves to the department its new name belongs in (unless chosen by hand).
    if (changes.name !== undefined && cleanName(changes.name)) {
      const name = changes.name;
      void resolveDepartment(name).then((department) =>
        setRows((current) =>
          current.map((row) =>
            row.key === key && row.name === name && !row.departmentTouched
              ? { ...row, department }
              : row,
          ),
        ),
      );
    }
  };
  const remove = (key: string) => setRows((current) => current.filter((row) => row.key !== key));

  const ready = rows.filter((row) => cleanName(row.name) && row.quantity !== null);
  const canSubmit = ready.length === rows.length && rows.length > 0 && !saving;

  const submit = async () => {
    if (!canSubmit) return;
    setSaving(true);
    try {
      const result = await addItemsBatch(
        listId,
        addedBy,
        rows.map((row) => ({
          name: row.name,
          quantity: row.quantity ?? 1,
          unit: row.unit,
          department: row.department,
          rememberDepartment: row.departmentTouched,
        })),
      );
      haptic('light');
      onAdded(result.departments);
      showSnackbar({ message: he.added(result.added + result.merged) });
      onClose();
    } catch {
      showSnackbar({ message: he.errorGeneric });
      setSaving(false);
    }
  };

  return (
    <div className={styles.confirm}>
      {heard && <p className={styles.heard}>{he.heard(heard)}</p>}
      <p className={styles.hint}>{he.confirmHint}</p>
      <ol className={styles.rows}>
        {rows.map((row, index) => (
          <ConfirmRow
            key={row.key}
            row={row}
            index={index + 1}
            existing={findExisting(listItems, row.name)}
            onChange={(changes) => patch(row.key, changes)}
            onRemove={() => remove(row.key)}
          />
        ))}
      </ol>
      <div className={styles.actions}>
        <button
          type="button"
          className="btn btn-primary"
          disabled={!canSubmit}
          onClick={() => void submit()}
        >
          {he.addAll(rows.length)}
        </button>
        <button type="button" className="btn btn-secondary" onClick={onClose}>
          {he.cancel}
        </button>
      </div>
    </div>
  );
}

function findExisting(items: readonly Item[] | undefined, name: string): Item | undefined {
  const key = normalizeName(name);
  return items?.find((item) => item.status !== 'bought' && normalizeName(item.name) === key);
}

interface ConfirmRowProps {
  row: Row;
  index: number;
  existing: Item | undefined;
  onChange: (changes: Partial<Row>) => void;
  onRemove: () => void;
}

function ConfirmRow({ row, index, existing, onChange, onRemove }: ConfirmRowProps) {
  const ids = { unit: useId(), department: useId() };
  const current = existing && `${formatQuantity(existing.quantity)} ${he.units[existing.unit]}`;

  return (
    <li className={styles.row} data-doubtful={row.doubtful}>
      <div className={styles.line}>
        <input
          className={styles.name}
          aria-label={he.rowName(index)}
          value={row.name}
          autoComplete="off"
          onChange={(e) => onChange({ name: e.target.value })}
        />
        <button
          type="button"
          className={styles.remove}
          aria-label={he.removeRow(row.name)}
          onClick={onRemove}
        >
          <svg viewBox="0 0 16 16" aria-hidden="true" focusable="false">
            <path d="M4 4 L12 12 M12 4 L4 12" />
          </svg>
        </button>
      </div>
      <div className={styles.line}>
        <QuantityInput
          value={row.quantity ?? 1}
          unit={row.unit}
          label={`${he.quantity}: ${row.name}`}
          compact
          onChange={(quantity) => onChange({ quantity })}
        />
        <label htmlFor={ids.unit} className="visually-hidden">
          {he.rowUnit(row.name)}
        </label>
        <select
          id={ids.unit}
          className={styles.select}
          value={row.unit}
          onChange={(e) => onChange({ unit: e.target.value as UnitId })}
        >
          {UNIT_IDS.map((unit) => (
            <option key={unit} value={unit}>
              {he.units[unit]}
            </option>
          ))}
        </select>
        <label htmlFor={ids.department} className="visually-hidden">
          {he.rowDepartment(row.name)}
        </label>
        <select
          id={ids.department}
          className={styles.select}
          value={row.department}
          onChange={(e) =>
            onChange({ department: e.target.value as DepartmentId, departmentTouched: true })
          }
        >
          {DEPARTMENT_IDS.map((id) => (
            <option key={id} value={id}>
              {he.departments[id]}
            </option>
          ))}
        </select>
      </div>
      {(row.doubtful || current) && (
        <p className={styles.note}>
          {row.doubtful && <span className={styles.doubt}>{he.checkThis}</span>}
          {current &&
            (existing.unit === row.unit
              ? he.alreadyOnList(current)
              : he.alreadyOnListOtherUnit(current))}
        </p>
      )}
    </li>
  );
}
