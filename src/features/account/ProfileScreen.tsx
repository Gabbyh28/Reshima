import { useId, useState, type FormEvent } from 'react';
import type { Profile } from '../../lib/supabase/account';
import type { InkId } from '../../lib/types';
import { he } from '../../strings/he';
import { AccountErrorMessage } from './AccountError';
import { AccountNote } from './AccountNote';
import { InkPicker } from './InkPicker';
import type { AccountController } from './useAccount';
import styles from './Account.module.css';

export function ProfileScreen({
  controller,
  profile,
}: {
  controller: AccountController;
  profile: Profile | null;
}) {
  const nameId = useId();
  const inkGroup = useId();
  const [name, setName] = useState(profile?.display_name ?? '');
  const [ink, setInk] = useState<InkId>(profile?.ink_color ?? 'blue');

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (name.trim()) void controller.saveProfile(name, ink);
  };

  return (
    <AccountNote title={he.profileTitle} hint={he.profileHint}>
      <form className={styles.form} onSubmit={submit}>
        <label htmlFor={nameId} className={styles.label}>
          {he.displayName}
        </label>
        <input
          id={nameId}
          className={`${styles.input} ${styles.handwritten}`}
          placeholder={he.displayNamePlaceholder}
          maxLength={40}
          autoComplete="given-name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
        />
        <InkPicker name={inkGroup} value={ink} onChange={setInk} />
        <button
          type="submit"
          className={`btn btn-primary ${styles.wide}`}
          disabled={controller.busy || !name.trim()}
        >
          {he.continue}
        </button>
      </form>
      <AccountErrorMessage code={controller.error} detail={controller.errorDetail} />
    </AccountNote>
  );
}
