import type { CSSProperties } from 'react';
import type { Member } from '../lib/types';
import { he } from '../strings/he';
import styles from './ListHeader.module.css';

interface ListHeaderProps {
  listName: string;
  date: Date;
  leftToBuy: number;
  members: readonly Member[];
}

const dateFormat = new Intl.DateTimeFormat('he-IL', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
});

export function ListHeader({ listName, date, leftToBuy, members }: ListHeaderProps) {
  return (
    <div className={styles.header}>
      <div className={styles.titleRow}>
        <h1 className={styles.title}>{he.appName}</h1>
        <p className={styles.progress} aria-live="polite">
          {he.leftToBuy(leftToBuy)}
        </p>
      </div>
      <p className={styles.meta}>
        {listName} · <time dateTime={date.toISOString()}>{dateFormat.format(date)}</time>
      </p>
      <ul className={styles.inks} aria-label={he.familyInks}>
        {members.map((member) => (
          <li
            key={member.id}
            className={styles.ink}
            style={{ '--ink': member.ink } as CSSProperties}
          >
            <span className={styles.dot} aria-hidden="true" />
            {member.name}
          </li>
        ))}
      </ul>
    </div>
  );
}
