import type { ReactNode } from 'react';
import { Tape } from './Tape';
import styles from './PaperSheet.module.css';

interface PaperSheetProps {
  header: ReactNode;
  children: ReactNode;
}

/** A sheet from a notepad, taped to the top of the screen. The body is ruled. */
export function PaperSheet({ header, children }: PaperSheetProps) {
  return (
    <article className={styles.sheet}>
      <Tape className={styles.tape} />
      <header className={styles.header}>{header}</header>
      <div className={styles.ruled}>{children}</div>
    </article>
  );
}
