import styles from './PenStrike.module.css';

/**
 * A slightly wavy pen line across the text. The path is drawn from right to left,
 * the direction a Hebrew writer's hand moves (the stroke animation in stage 2 relies on this).
 */
export function PenStrike() {
  return (
    <svg
      className={styles.strike}
      viewBox="0 0 100 12"
      preserveAspectRatio="none"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M99 5.5 C 80 3.5, 62 8, 45 6 S 15 4, 1 7" />
    </svg>
  );
}
