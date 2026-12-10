import { useId, useState, type FormEvent } from 'react';
import { he } from '../../strings/he';
import { AccountErrorMessage } from './AccountError';
import { AccountNote } from './AccountNote';
import type { AccountController } from './useAccount';
import styles from './Account.module.css';

export function SignInScreen({ controller }: { controller: AccountController }) {
  const emailId = useId();
  const [email, setEmail] = useState('');
  const [sentTo, setSentTo] = useState<string | null>(null);
  const { busy, error } = controller;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (await controller.sendMagicLink(email)) setSentTo(email.trim());
  };

  return (
    <AccountNote title={he.signInTitle} hint={he.signInHint}>
      <button
        type="button"
        className={`btn btn-primary ${styles.wide}`}
        disabled={busy}
        onClick={() => void controller.signInWithGoogle()}
      >
        <GoogleMark />
        {he.signInGoogle}
      </button>

      <p className={styles.or}>{he.signInOr}</p>

      {sentTo ? (
        <div className={styles.sent} role="status">
          <p>{he.magicLinkSent(sentTo)}</p>
          <button type="button" className="btn btn-secondary" onClick={() => setSentTo(null)}>
            {he.useAnotherEmail}
          </button>
        </div>
      ) : (
        <form className={styles.form} onSubmit={(e) => void submit(e)}>
          <label htmlFor={emailId} className={styles.label}>
            {he.emailLabel}
          </label>
          <input
            id={emailId}
            className={styles.input}
            type="email"
            dir="ltr"
            autoComplete="email"
            inputMode="email"
            placeholder={he.emailPlaceholder}
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              controller.clearError();
            }}
            required
          />
          <button type="submit" className={`btn btn-secondary ${styles.wide}`} disabled={busy}>
            {he.sendMagicLink}
          </button>
        </form>
      )}
      <AccountErrorMessage code={error} detail={controller.errorDetail} />
    </AccountNote>
  );
}

function GoogleMark() {
  return (
    <svg className={styles.google} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path
        fill="#fff"
        d="M21.6 12.2c0-.7-.1-1.3-.2-1.9H12v3.6h5.4a4.6 4.6 0 0 1-2 3v2.5h3.2c1.9-1.7 3-4.3 3-7.2Z"
      />
      <path
        fill="#fff"
        opacity=".85"
        d="M12 22c2.7 0 5-.9 6.6-2.5l-3.2-2.5c-.9.6-2 1-3.4 1-2.6 0-4.8-1.8-5.6-4.1H3.1v2.6A10 10 0 0 0 12 22Z"
      />
      <path fill="#fff" opacity=".7" d="M6.4 13.9a6 6 0 0 1 0-3.8V7.5H3.1a10 10 0 0 0 0 9Z" />
      <path
        fill="#fff"
        opacity=".9"
        d="M12 6c1.5 0 2.8.5 3.8 1.5l2.9-2.9A10 10 0 0 0 3.1 7.5l3.3 2.6C7.2 7.8 9.4 6 12 6Z"
      />
    </svg>
  );
}
