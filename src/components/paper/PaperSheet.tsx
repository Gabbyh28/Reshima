import { useEffect, useRef, type ReactNode } from 'react';
import { Tape } from './Tape';
import styles from './PaperSheet.module.css';

interface PaperSheetProps {
  header: ReactNode;
  children: ReactNode;
  /** The sheet is being torn off the pad (end of a shopping trip). */
  tearing?: boolean;
  /** Called once the torn sheet has fallen away. */
  onTorn?: () => void;
}

/** Longer than the animation: a safety net if animationend never comes (a hidden tab). */
const TEAR_TIMEOUT_MS = 1600;

/** A sheet from a notepad, taped to the top of the screen. The body is ruled. */
export function PaperSheet({ header, children, tearing = false, onTorn }: PaperSheetProps) {
  const torn = useRef(false);
  const finish = useRef(onTorn);
  useEffect(() => {
    finish.current = onTorn;
  }, [onTorn]);

  useEffect(() => {
    if (!tearing) {
      torn.current = false;
      return;
    }
    const timer = window.setTimeout(() => tearOff(torn, finish), TEAR_TIMEOUT_MS);
    return () => window.clearTimeout(timer);
  }, [tearing]);

  return (
    <article
      className={styles.sheet}
      data-tearing={tearing}
      onAnimationEnd={(event) => {
        if (tearing && event.target === event.currentTarget) tearOff(torn, finish);
      }}
    >
      <Tape className={styles.tape} />
      <header className={styles.header}>{header}</header>
      <div className={styles.ruled}>{children}</div>
    </article>
  );
}

/** Reports the torn sheet once, whichever comes first: animationend or the safety timer. */
function tearOff(torn: { current: boolean }, finish: { current: (() => void) | undefined }) {
  if (torn.current) return;
  torn.current = true;
  finish.current?.();
}
