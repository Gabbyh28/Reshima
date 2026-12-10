import { he } from '../../strings/he';
import styles from './EmptyNote.module.css';
import { HandText } from '../../components/common/HandText';

interface EmptyNoteProps {
  /** Staples that are not on the list: offered as a one-tap start. */
  staplesToAdd?: number;
  onAddStaples?: () => void;
}

/** Shown on the ruled paper when the list has no items. */
export function EmptyNote({ staplesToAdd = 0, onAddStaples }: EmptyNoteProps) {
  return (
    <div className={styles.empty}>
      <p className={styles.title}>{he.emptyTitle}</p>
      <p className={styles.hint}>{he.emptyHint}</p>
      {staplesToAdd > 0 && onAddStaples && (
        <button type="button" className={styles.staples} onClick={onAddStaples}>
          {he.stapleMark} <HandText text={he.addStaples(staplesToAdd)} />
        </button>
      )}
      <svg className={styles.arrow} viewBox="0 0 60 90" aria-hidden="true" focusable="false">
        <path d="M30 4 C 18 30, 44 46, 28 82 M16 70 L28 84 L40 72" />
      </svg>
    </div>
  );
}
