import { useLiveQuery } from 'dexie-react-hooks';
import { useId, useState, type FormEvent } from 'react';
import { Sheet } from '../../components/common/Sheet';
import { QuantityInput } from '../../components/list/QuantityInput';
import { UnitPicker } from '../../components/list/UnitPicker';
import { db } from '../../lib/db/db';
import { updateItemDetails, type ItemDetails } from '../../lib/db/items';
import { setStaple } from '../../lib/db/memory';
import { normalizeName } from '../../lib/text/normalize';
import { DEPARTMENT_IDS, type DepartmentId } from '../../lib/departments/departments';
import { cleanName } from '../../lib/text/normalize';
import type { Item, ItemStatus } from '../../lib/types';
import { useUi } from '../../store/ui';
import { he } from '../../strings/he';
import { useDeleteItem } from './useItemActions';
import styles from './ItemEditor.module.css';

const QUICK_QUANTITIES = [0.5, 1, 2, 3, 4, 5, 6, 10];
const STATUSES: ItemStatus[] = ['toBuy', 'bought', 'missing'];

/** The "edit item" sheet; open while the UI store points at an item. */
export function ItemEditor() {
  const sheet = useUi((s) => s.sheet);
  const closeSheet = useUi((s) => s.closeSheet);
  const itemId = sheet.kind === 'editItem' ? sheet.itemId : undefined;
  const loaded = useLiveQuery(async () => {
    const item = itemId ? await db.items.get(itemId) : undefined;
    const memory = item ? await db.productMemory.get(normalizeName(item.name)) : undefined;
    return { item, isStaple: memory?.isStaple ?? false };
  }, [itemId]);
  const item = loaded?.item;
  const open = sheet.kind === 'editItem' && item !== undefined;

  return (
    <Sheet open={open} title={he.editItem} onClose={closeSheet}>
      {open && (
        <EditorForm
          key={item.id}
          item={item}
          isStaple={loaded?.isStaple ?? false}
          focus={sheet.focus}
          onDone={closeSheet}
        />
      )}
    </Sheet>
  );
}

interface EditorFormProps {
  item: Item;
  isStaple: boolean;
  focus: 'name' | 'quantity';
  onDone: () => void;
}

function EditorForm({ item, isStaple, focus, onDone }: EditorFormProps) {
  const ids = {
    name: useId(),
    quantity: useId(),
    department: useId(),
    unit: useId(),
    status: useId(),
    staple: useId(),
  };
  const [staple, setStapleDraft] = useState(isStaple);
  const showSnackbar = useUi((s) => s.showSnackbar);
  const deleteItem = useDeleteItem();
  const [draft, setDraft] = useState<Omit<ItemDetails, 'quantity'> & { quantity: number | null }>({
    name: item.name,
    quantity: item.quantity,
    unit: item.unit,
    department: item.department,
    status: item.status,
  });
  const patch = (changes: Partial<typeof draft>) => setDraft((d) => ({ ...d, ...changes }));

  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (!cleanName(draft.name)) return showSnackbar({ message: he.nameRequired });
    if (draft.quantity === null) return showSnackbar({ message: he.invalidQuantity });
    try {
      await updateItemDetails(item.id, { ...draft, quantity: draft.quantity });
      if (staple || isStaple) {
        await setStaple(draft.name, staple, { quantity: draft.quantity, unit: draft.unit });
      }
      onDone();
      if (draft.department !== item.department) {
        showSnackbar({
          message: he.departmentRemembered(cleanName(draft.name), he.departments[draft.department]),
        });
      }
    } catch {
      showSnackbar({ message: he.errorGeneric });
    }
  };

  return (
    <form className={styles.form} onSubmit={(e) => void save(e)}>
      <div className={styles.field}>
        <label htmlFor={ids.name}>{he.name}</label>
        <input
          id={ids.name}
          className={styles.nameInput}
          value={draft.name}
          autoComplete="off"
          // eslint-disable-next-line jsx-a11y/no-autofocus -- the user asked to edit this field
          autoFocus={focus === 'name'}
          onChange={(e) => patch({ name: e.target.value })}
        />
      </div>

      <div className={styles.field}>
        <label htmlFor={ids.quantity}>{he.quantity}</label>
        <QuantityInput
          id={ids.quantity}
          value={draft.quantity ?? item.quantity}
          unit={draft.unit}
          autoFocus={focus === 'quantity'}
          onChange={(quantity) => patch({ quantity })}
        />
        <div className={styles.quick}>
          {QUICK_QUANTITIES.map((q) => (
            <button
              key={q}
              type="button"
              className={styles.quickChip}
              aria-pressed={draft.quantity === q}
              onClick={() => patch({ quantity: q })}
            >
              {q === 0.5 ? '½' : q}
            </button>
          ))}
        </div>
      </div>

      <div className={styles.field}>
        <span id={ids.unit}>{he.unit}</span>
        <UnitPicker
          name={ids.unit + '-radio'}
          value={draft.unit}
          onChange={(unit) => patch({ unit })}
        />
      </div>

      <div className={styles.field}>
        <label htmlFor={ids.department}>{he.department}</label>
        <select
          id={ids.department}
          className={styles.select}
          value={draft.department}
          onChange={(e) => patch({ department: e.target.value as DepartmentId })}
        >
          {DEPARTMENT_IDS.map((id) => (
            <option key={id} value={id}>
              {he.departments[id]}
            </option>
          ))}
        </select>
        <p className={styles.hint}>{he.departmentHint}</p>
      </div>

      <fieldset className={styles.field}>
        <legend>{he.status}</legend>
        <div className={styles.segments}>
          {STATUSES.map((status) => (
            <label key={status} className={styles.segment} data-status={status}>
              <input
                type="radio"
                name={ids.status}
                checked={draft.status === status}
                onChange={() => patch({ status })}
              />
              <span>{he.statuses[status]}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className={styles.field}>
        <label className={styles.staple} htmlFor={ids.staple}>
          <input
            id={ids.staple}
            type="checkbox"
            checked={staple}
            onChange={(e) => setStapleDraft(e.target.checked)}
          />
          <span>{he.stapleToggle}</span>
        </label>
        <p className={styles.hint}>{he.stapleHint}</p>
      </div>

      <div className={styles.actions}>
        <button type="submit" className="btn btn-primary">
          {he.save}
        </button>
        <button type="button" className="btn btn-secondary" onClick={onDone}>
          {he.cancel}
        </button>
        <button
          type="button"
          className={`btn btn-danger ${styles.delete}`}
          onClick={() => {
            onDone();
            void deleteItem(item.id);
          }}
        >
          {he.delete}
        </button>
      </div>
    </form>
  );
}
