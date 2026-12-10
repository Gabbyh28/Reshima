import type { AccountErrorCode } from '../../lib/supabase/account';
import { he } from '../../strings/he';
import styles from './Account.module.css';

interface AccountErrorMessageProps {
  code: AccountErrorCode | null;
  /** Shown small under an unexpected error, so a screenshot tells what went wrong. */
  detail?: string | null | undefined;
}

export function AccountErrorMessage({ code, detail }: AccountErrorMessageProps) {
  if (!code) return null;
  return (
    <p className={styles.error} role="alert">
      {he.accountErrors[code]}
      {code === 'unknown' && detail && (
        <span className={styles.errorDetail}>
          <bdi dir="ltr">{he.errorDetail(detail)}</bdi>
        </span>
      )}
    </p>
  );
}
