import { he } from '../../strings/he';
import styles from './EmptyNote.module.css';

/** Shown on the ruled paper when the list has no items. */
export function EmptyNote() {
  return (
    <div className={styles.empty}>
      <p className={styles.title}>{he.emptyTitle}</p>
      <p className={styles.hint}>{he.emptyHint}</p>
      <svg className={styles.arrow} viewBox="0 0 60 90" aria-hidden="true" focusable="false">
        <path d="M30 4 C 18 30, 44 46, 28 82 M16 70 L28 84 L40 72" />
      </svg>
    </div>
  );
}
