import { useId, useState, type FormEvent } from 'react';
import { Sheet } from '../../components/common/Sheet';
import { addList } from '../../lib/db/lists';
import { setSetting } from '../../lib/db/settings';
import { cleanName } from '../../lib/text/normalize';
import { useUi } from '../../store/ui';
import { he } from '../../strings/he';
import styles from './NewListSheet.module.css';

export function NewListSheet() {
  const open = useUi((s) => s.sheet.kind === 'newList');
  const closeSheet = useUi((s) => s.closeSheet);
  return (
    <Sheet open={open} title={he.newList} onClose={closeSheet}>
      {open && <NewListForm onDone={closeSheet} />}
    </Sheet>
  );
}

function NewListForm({ onDone }: { onDone: () => void }) {
  const id = useId();
  const [name, setName] = useState('');
  const showSnackbar = useUi((s) => s.showSnackbar);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!cleanName(name)) return;
    try {
      const list = await addList(name);
      await setSetting('activeListId', list.id);
      onDone();
    } catch {
      showSnackbar({ message: he.errorGeneric });
    }
  };

  return (
    <form className={styles.form} onSubmit={(e) => void submit(e)}>
      <label htmlFor={id} className="visually-hidden">
        {he.newListName}
      </label>
      <input
        id={id}
        className={styles.input}
        placeholder={he.newListPlaceholder}
        value={name}
        maxLength={30}
        autoComplete="off"
        // eslint-disable-next-line jsx-a11y/no-autofocus -- the sheet exists only to type this name
        autoFocus
        onChange={(e) => setName(e.target.value)}
      />
      <div className={styles.actions}>
        <button type="submit" className="btn btn-primary" disabled={!cleanName(name)}>
          {he.create}
        </button>
        <button type="button" className="btn btn-secondary" onClick={onDone}>
          {he.cancel}
        </button>
      </div>
    </form>
  );
}
