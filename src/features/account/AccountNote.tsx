import type { ReactNode } from 'react';
import { PaperSheet } from '../../components/paper/PaperSheet';
import { he } from '../../strings/he';
import styles from './Account.module.css';

/** The paper note that frames the sign-in and onboarding steps. */
export function AccountNote({
  title,
  hint,
  children,
}: {
  title: string;
  hint: string;
  children: ReactNode;
}) {
  return (
    <main className={styles.screen}>
      <PaperSheet
        header={
          <div className={styles.header}>
            <p className={styles.brand}>{he.appName}</p>
            <h1 className={styles.title}>{title}</h1>
            <p className={styles.hint}>{hint}</p>
          </div>
        }
      >
        <div className={styles.body}>{children}</div>
      </PaperSheet>
    </main>
  );
}
