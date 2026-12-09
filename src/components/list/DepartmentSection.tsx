import { useId } from 'react';
import type { DepartmentGroup } from '../../lib/list/grouping';
import type { Member } from '../../lib/types';
import { he } from '../../strings/he';
import { ItemRow } from './ItemRow';
import styles from './DepartmentSection.module.css';

interface DepartmentSectionProps {
  group: DepartmentGroup;
  members: ReadonlyMap<string, Member>;
}

export function DepartmentSection({ group, members }: DepartmentSectionProps) {
  const headingId = useId();
  return (
    <section className={styles.section} aria-labelledby={headingId}>
      <h2 id={headingId} className={styles.heading}>
        <span className={styles.headingText}>
          {he.departments[group.department]}
          <svg
            className={styles.underline}
            viewBox="0 0 100 8"
            preserveAspectRatio="none"
            aria-hidden="true"
            focusable="false"
          >
            <path d="M99 3 C 70 5.5, 40 1.5, 1 4.5" />
          </svg>
        </span>
      </h2>
      <ul className={styles.items}>
        {group.items.map((item) => (
          <ItemRow key={item.id} item={item} author={members.get(item.addedBy)} />
        ))}
      </ul>
    </section>
  );
}
