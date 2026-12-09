import { useMemo } from 'react';
import { DepartmentSection } from '../components/list/DepartmentSection';
import { PaperSheet } from '../components/paper/PaperSheet';
import { DEMO_ITEMS, DEMO_MEMBERS } from '../lib/demo/demoData';
import { DEFAULT_DEPARTMENT_ORDER } from '../lib/departments/departments';
import { groupByDepartment } from '../lib/list/grouping';
import { he } from '../strings/he';
import { ListHeader } from './ListHeader';
import styles from './App.module.css';

export function App() {
  const members = useMemo(() => new Map(DEMO_MEMBERS.map((m) => [m.id, m])), []);
  const groups = useMemo(() => groupByDepartment(DEMO_ITEMS, DEFAULT_DEPARTMENT_ORDER), []);
  const leftToBuy = DEMO_ITEMS.filter((item) => item.status === 'toBuy').length;

  return (
    <main className={styles.app}>
      <PaperSheet
        header={
          <ListHeader
            listName={he.mainList}
            date={new Date()}
            leftToBuy={leftToBuy}
            members={DEMO_MEMBERS}
          />
        }
      >
        {groups.map((group) => (
          <DepartmentSection key={group.department} group={group} members={members} />
        ))}
      </PaperSheet>
    </main>
  );
}
