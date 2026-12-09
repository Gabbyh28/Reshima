import styles from './Tape.module.css';

interface TapeProps {
  className?: string | undefined;
}

/** A strip of semi-transparent sticky tape with torn ends. Decorative only. */
export function Tape({ className }: TapeProps) {
  return <div aria-hidden="true" className={[styles.tape, className].filter(Boolean).join(' ')} />;
}
