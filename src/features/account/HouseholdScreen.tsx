import { useId, useState, type FormEvent } from 'react';
import { pendingJoinCode } from '../../lib/platform/invite';
import { he } from '../../strings/he';
import { AccountErrorMessage } from './AccountError';
import { AccountNote } from './AccountNote';
import type { AccountController } from './useAccount';
import styles from './Account.module.css';

/** Create a household or join one with a code (prefilled when the app opened from an invite link). */
export function HouseholdScreen({ controller }: { controller: AccountController }) {
  const codeId = useId();
  const [code, setCode] = useState(pendingJoinCode);
  const { busy } = controller;

  const join = (event: FormEvent) => {
    event.preventDefault();
    if (code.trim()) void controller.joinHousehold(code);
  };

  return (
    <AccountNote title={he.householdTitle} hint={he.householdHint}>
      <form className={styles.form} onSubmit={join}>
        <label htmlFor={codeId} className={styles.label}>
          {he.joinCodeLabel}
        </label>
        <input
          id={codeId}
          className={`${styles.input} ${styles.code}`}
          dir="ltr"
          autoCapitalize="characters"
          autoComplete="off"
          maxLength={6}
          placeholder={he.joinCodePlaceholder}
          value={code}
          onChange={(e) => {
            setCode(e.target.value.toUpperCase());
            controller.clearError();
          }}
        />
        <button
          type="submit"
          className={`btn btn-primary ${styles.wide}`}
          disabled={busy || !code.trim()}
        >
          {he.joinHousehold}
        </button>
      </form>
      <p className={styles.or}>{he.signInOr}</p>
      <button
        type="button"
        className={`btn btn-secondary ${styles.wide}`}
        disabled={busy}
        onClick={() => void controller.createHousehold()}
      >
        {he.createHousehold}
      </button>
      <AccountErrorMessage code={controller.error} detail={controller.errorDetail} />
    </AccountNote>
  );
}
