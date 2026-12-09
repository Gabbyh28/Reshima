import { useEffect } from 'react';
import { useUi } from '../../store/ui';
import styles from './Snackbar.module.css';

const VISIBLE_MS = 5000;

export function Snackbar() {
  const snackbar = useUi((s) => s.snackbar);
  const hide = useUi((s) => s.hideSnackbar);

  useEffect(() => {
    if (!snackbar) return;
    const timer = window.setTimeout(() => hide(snackbar.id), VISIBLE_MS);
    return () => window.clearTimeout(timer);
  }, [snackbar, hide]);

  return (
    <div className={styles.region} role="status" aria-live="polite">
      {snackbar && (
        <div key={snackbar.id} className={styles.snackbar}>
          <span>{snackbar.message}</span>
          {snackbar.actionLabel && snackbar.onAction && (
            <button
              type="button"
              className={styles.action}
              onClick={() => {
                snackbar.onAction?.();
                hide(snackbar.id);
              }}
            >
              {snackbar.actionLabel}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
