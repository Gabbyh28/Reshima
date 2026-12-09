import { useEffect, useState } from 'react';
import { ListScreen } from '../features/list/ListScreen';
import { useLists, useSettings } from '../features/list/useListData';
import { ensureDefaultLists } from '../lib/db/lists';
import { he } from '../strings/he';
import styles from './App.module.css';

export function App() {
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

  if (!settings || !lists || !activeList) {
    return (
      <p className={styles.status} role="status">
        {he.loading}
      </p>
    );
  }

  return <ListScreen lists={lists} activeList={activeList} settings={settings} />;
}
