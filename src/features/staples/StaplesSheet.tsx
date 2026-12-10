import { useMemo, useState } from 'react';
import { Sheet } from '../../components/common/Sheet';
import { addStaples, setStaple } from '../../lib/db/memory';
import { formatQuantity } from '../../lib/list/format';
import { haptic } from '../../lib/platform/haptics';
import { splitStaples } from '../../lib/suggest/staples';
import type { DepartmentId } from '../../lib/departments/departments';
import type { ProductMemory } from '../../lib/types';
import { useUi } from '../../store/ui';
import { he } from '../../strings/he';
import { useProductMemory, useWaitingKeys } from '../list/useListData';
import styles from './StaplesSheet.module.css';

interface StaplesSheetProps {
  listId: string;
  addedBy: string;
  onAdded: (departments: DepartmentId[]) => void;
}

/** "Add the staples": every starred product that is not on the list yet, in one tap. */
export function StaplesSheet(props: StaplesSheetProps) {
  const open = useUi((s) => s.sheet.kind === 'staples');
  const closeSheet = useUi((s) => s.closeSheet);
  return (
    <Sheet open={open} title={he.staplesTitle} onClose={closeSheet}>
      {open && <StaplesContent key={props.listId} {...props} onDone={closeSheet} />}
    </Sheet>
  );
}

function StaplesContent({
  listId,
  addedBy,
  onAdded,
  onDone,
}: StaplesSheetProps & { onDone: () => void }) {
  const memories = useProductMemory();
  const waiting = useWaitingKeys(listId);
  const showSnackbar = useUi((s) => s.showSnackbar);
  const { missing, present } = useMemo(
    () => splitStaples(memories ?? [], waiting ?? new Set()),
    [memories, waiting],
  );
  // Everything not on the list is chosen; unticking leaves a staple out this time.
  const [skipped, setSkipped] = useState<ReadonlySet<string>>(new Set());
  const chosen = missing.filter((memory) => !skipped.has(memory.key));

  if (!memories || !waiting) return null;
  if (missing.length + present.length === 0)
    return <p className={styles.hint}>{he.staplesEmpty}</p>;

  const toggle = (key: string) =>
    setSkipped((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  const add = async () => {
    try {
      const result = await addStaples(listId, addedBy, chosen);
      haptic('light');
      onAdded(result.departments);
      showSnackbar({ message: he.addedCount(result.added + result.merged) });
      onDone();
    } catch {
      showSnackbar({ message: he.errorGeneric });
    }
  };

  return (
    <div className={styles.staples}>
      <ul className={styles.list}>
        {missing.map((memory) => (
          <StapleRow
            key={memory.key}
            memory={memory}
            checked={!skipped.has(memory.key)}
            onToggle={() => toggle(memory.key)}
          />
        ))}
        {present.map((memory) => (
          <StapleRow key={memory.key} memory={memory} />
        ))}
      </ul>
      {missing.length === 0 && <p className={styles.hint}>{he.staplesAllThere}</p>}
      <button
        type="button"
        className="btn btn-primary"
        disabled={chosen.length === 0}
        onClick={() => void add()}
      >
        {he.staplesAdd(chosen.length)}
      </button>
    </div>
  );
}

interface StapleRowProps {
  memory: ProductMemory;
  /** Undefined: already on the list, nothing to choose. */
  checked?: boolean;
  onToggle?: () => void;
}

function StapleRow({ memory, checked, onToggle }: StapleRowProps) {
  const name = memory.displayName ?? memory.key;
  const amount = `${formatQuantity(memory.stapleQuantity ?? 1)} ${he.units[memory.unit ?? 'unit']}`;
  return (
    <li className={styles.row} data-present={checked === undefined}>
      <label className={styles.choice}>
        <input
          type="checkbox"
          checked={checked ?? true}
          disabled={checked === undefined}
          onChange={onToggle}
        />
        <span className={styles.name}>
          <bdi>{name}</bdi>
        </span>
        <span className={styles.amount}>
          {checked === undefined ? he.staplesAlreadyThere : <bdi>{amount}</bdi>}
        </span>
      </label>
      <button
        type="button"
        className={styles.unstar}
        aria-label={he.staplesUnstar(name)}
        onClick={() => void setStaple(name, false)}
      >
        {he.stapleMark}
      </button>
    </li>
  );
}
