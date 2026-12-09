import { useId, useRef, useState, type FormEvent } from 'react';
import { Sheet } from '../../components/common/Sheet';
import { QuantityInput } from '../../components/list/QuantityInput';
import { UnitPicker } from '../../components/list/UnitPicker';
import type { DepartmentId } from '../../lib/departments/departments';
import { addItem, findDuplicate, getProductMemory, increaseQuantity } from '../../lib/db/items';
import { formatQuantity } from '../../lib/list/format';
import { haptic } from '../../lib/platform/haptics';
import { cleanName } from '../../lib/text/normalize';
import type { Item, UnitId } from '../../lib/types';
import { useUi } from '../../store/ui';
import { he } from '../../strings/he';
import styles from './Composer.module.css';

interface ComposerProps {
  listId: string;
  addedBy: string;
  /** Called with the department of an item that was just written, so it can be shown. */
  onAdded: (department: DepartmentId) => void;
}

interface Draft {
  name: string;
  quantity: number;
  unit: UnitId;
}

const label = (quantity: number, unit: UnitId) => `${formatQuantity(quantity)} ${he.units[unit]}`;

export function Composer({ listId, addedBy, onAdded }: ComposerProps) {
  const inputId = useId();
  const unitGroup = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const showSnackbar = useUi((s) => s.showSnackbar);

  const [name, setName] = useState('');
  const [quantity, setQuantity] = useState<number | null>(1);
  const [unit, setUnit] = useState<UnitId>('unit');
  const [unitTouched, setUnitTouched] = useState(false);
  const [duplicate, setDuplicate] = useState<{ existing: Item; draft: Draft } | null>(null);

  const reset = () => {
    setName('');
    setQuantity(1);
    setUnit('unit');
    setUnitTouched(false);
    inputRef.current?.focus();
  };

  const write = async (draft: Draft) => {
    const item = await addItem({ listId, addedBy, ...draft });
    haptic('light');
    onAdded(item.department);
    reset();
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const clean = cleanName(name);
    if (!clean) return;
    if (quantity === null) {
      showSnackbar({ message: he.invalidQuantity });
      return;
    }
    try {
      const remembered = unitTouched ? undefined : (await getProductMemory(clean))?.unit;
      const draft: Draft = { name: clean, quantity, unit: remembered ?? unit };
      const existing = await findDuplicate(listId, clean);
      if (existing) setDuplicate({ existing, draft });
      else await write(draft);
    } catch {
      showSnackbar({ message: he.errorGeneric });
    }
  };

  const resolveDuplicate = async (choice: 'increase' | 'separate') => {
    if (!duplicate) return;
    const { existing, draft } = duplicate;
    setDuplicate(null);
    try {
      if (choice === 'increase') {
        await increaseQuantity(existing.id, draft.quantity);
        haptic('light');
        onAdded(existing.department);
        reset();
      } else {
        await write(draft);
      }
    } catch {
      showSnackbar({ message: he.errorGeneric });
    }
  };

  const expanded = name.trim().length > 0;
  const sameUnit = duplicate && duplicate.existing.unit === duplicate.draft.unit;

  return (
    <>
      <form className={styles.composer} onSubmit={(e) => void submit(e)} data-expanded={expanded}>
        <div className={styles.row}>
          <label htmlFor={inputId} className="visually-hidden">
            {he.composerLabel}
          </label>
          <input
            ref={inputRef}
            id={inputId}
            className={styles.input}
            placeholder={he.composerPlaceholder}
            autoComplete="off"
            enterKeyHint="done"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <button type="submit" className={styles.add} aria-label={he.add} disabled={!expanded}>
            <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
              <path d="M12 5 V19 M5 12 H19" />
            </svg>
          </button>
        </div>
        {expanded && (
          <div className={styles.details}>
            <QuantityInput
              value={quantity ?? 1}
              unit={unit}
              onChange={setQuantity}
              label={he.quantity}
            />
            <UnitPicker
              name={unitGroup}
              value={unit}
              onChange={(next) => {
                setUnit(next);
                setUnitTouched(true);
              }}
            />
          </div>
        )}
      </form>

      <Sheet open={duplicate !== null} title={he.duplicateTitle} onClose={() => setDuplicate(null)}>
        {duplicate && (
          <div className={styles.duplicate}>
            <p>
              {he.duplicateBody(
                duplicate.existing.name,
                label(duplicate.existing.quantity, duplicate.existing.unit),
              )}
            </p>
            <div className={styles.duplicateActions}>
              {sameUnit && (
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => void resolveDuplicate('increase')}
                >
                  {he.duplicateIncrease(
                    label(
                      duplicate.existing.quantity + duplicate.draft.quantity,
                      duplicate.existing.unit,
                    ),
                  )}
                </button>
              )}
              <button
                type="button"
                className={sameUnit ? 'btn btn-secondary' : 'btn btn-primary'}
                onClick={() => void resolveDuplicate('separate')}
              >
                {he.duplicateAddAnyway}
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setDuplicate(null)}
              >
                {he.cancel}
              </button>
            </div>
          </div>
        )}
      </Sheet>
    </>
  );
}
