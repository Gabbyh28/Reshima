import type { CSSProperties } from 'react';
import { INK_IDS, inkCss, type InkId } from '../../lib/types';
import { he } from '../../strings/he';
import styles from './Account.module.css';

interface InkPickerProps {
  name: string;
  value: InkId;
  onChange: (ink: InkId) => void;
}

/** Six ink pots to choose from; each item on the note is written in its author's ink. */
export function InkPicker({ name, value, onChange }: InkPickerProps) {
  return (
    <fieldset className={styles.inks}>
      <legend className={styles.label}>{he.inkLabel}</legend>
      {INK_IDS.map((ink) => (
        <label
          key={ink}
          className={styles.inkOption}
          style={{ '--ink': inkCss(ink) } as CSSProperties}
        >
          <input
            type="radio"
            name={name}
            value={ink}
            checked={value === ink}
            onChange={() => onChange(ink)}
            className={styles.inkRadio}
          />
          <span className={styles.inkPot} aria-hidden="true" />
          <span className={styles.inkName}>{he.inks[ink]}</span>
        </label>
      ))}
    </fieldset>
  );
}
