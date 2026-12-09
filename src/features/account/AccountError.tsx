import type { AccountErrorCode } from '../../lib/supabase/account';
import { he } from '../../strings/he';
import styles from './Account.module.css';

export function AccountErrorMessage({ code }: { code: AccountErrorCode | null }) {
  if (!code) return null;
  return (
    <p className={styles.error} role="alert">
      {he.accountErrors[code]}
    </p>
  );
}
