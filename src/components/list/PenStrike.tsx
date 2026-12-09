import styles from './PenStrike.module.css';

/** How long the pen stroke takes; keep in sync with the CSS animation. */
export const STRIKE_MS = 340;

interface PenStrikeProps {
  /** Draw the line with a pen-stroke animation (only when the status just changed). */
  animate?: boolean;
}

/**
 * A slightly wavy pen line across the text. The path runs from right to left, the direction a
 * Hebrew writer's hand moves, so the stroke animation draws it that way too.
 */
export function PenStrike({ animate = false }: PenStrikeProps) {
  return (
    <svg
      className={styles.strike}
      data-animate={animate}
      viewBox="0 0 100 12"
      preserveAspectRatio="none"
      aria-hidden="true"
      focusable="false"
    >
      <path pathLength={1} d="M99 5.5 C 80 3.5, 62 8, 45 6 S 15 4, 1 7" />
    </svg>
  );
}
