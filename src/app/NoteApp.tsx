import { useEffect, useState, type ReactNode } from 'react';
import { ListScreen } from '../features/list/ListScreen';
import { useLists, useSettings } from '../features/list/useListData';
import { ensureDefaultLists } from '../lib/db/lists';
import type { InkId } from '../lib/types';
import { he } from '../strings/he';
import styles from './App.module.css';

interface NoteAppProps {
  /** Synced with a household: shows the family button and the sync status. */
  synced?: boolean;
  /** Extra sheets that belong to the synced app (the family sheet). */
  children?: ReactNode;
  onSignOut?: () => void;
  onSaveProfile?: (name: string, ink: InkId) => Promise<boolean>;
}

/** Loads the lists and settings from IndexedDB and shows the note. */
export function NoteApp({ synced = false, children, onSignOut, onSaveProfile }: NoteAppProps) {
  const [error, setError] = useState(false);
  const settings = useSettings();
  const lists = useLists();

  useEffect(() => {
    ensureDefaultLists().catch(() => setError(true));
  }, []);

  if (error) {
    return (
      <p className={styles.status} role="alert">
        {he.errorGeneric}
      </p>
    );
  }

  const activeList =
    lists?.find((list) => list.id === settings?.activeListId) ??
    lists?.find((list) => list.isDefault) ??
    lists?.[0];

  if (!settings || !lists || !activeList) return <Loading />;

  return (
    <>
      <ListScreen
        lists={lists}
        activeList={activeList}
        settings={settings}
        synced={synced}
        onSignOut={onSignOut}
        onSaveProfile={onSaveProfile}
      />
      {children}
    </>
  );
}

export function Loading() {
  return (
    <p className={styles.status} role="status">
      {he.loading}
    </p>
  );
}
