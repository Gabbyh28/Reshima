import { useState } from 'react';
import { formatQuantity } from '../../lib/list/format';
import { parseQuantityInput, stepQuantity } from '../../lib/list/quantity';
import type { UnitId } from '../../lib/types';
import { he } from '../../strings/he';
import styles from './QuantityInput.module.css';

interface QuantityInputProps {
  value: number;
  unit: UnitId;
  /** Called with a valid quantity, or `null` while the text is not a valid quantity. */
  onChange: (value: number | null) => void;
  /** Accessible name of the text box (when no visible <label> points at `id`). */
  label?: string | undefined;
  id?: string | undefined;
  autoFocus?: boolean | undefined;
  /** Smaller buttons, for dense lists (still at least 40px to tap). */
  compact?: boolean | undefined;
}

/** A − [number] + control. Typing accepts "1.5", "1,5" and "½". */
export function QuantityInput({
  value,
  unit,
  onChange,
  label,
  id,
  autoFocus,
  compact = false,
}: QuantityInputProps) {
  const [text, setText] = useState(() => formatQuantity(value));
  const [lastValue, setLastValue] = useState(value);
  // Follow outside changes (e.g. a quick-pick chip), but not our own typing.
  if (value !== lastValue) {
    setLastValue(value);
    if (parseQuantityInput(text) !== value) setText(formatQuantity(value));
  }
  const valid = parseQuantityInput(text) !== null;

  const step = (direction: 1 | -1) => {
    const next = stepQuantity(parseQuantityInput(text) ?? value, unit, direction);
    setText(formatQuantity(next));
    setLastValue(next);
    onChange(next);
  };

  return (
    <div className={styles.control} data-compact={compact}>
      <button
        type="button"
        className={styles.step}
        aria-label={he.lessQuantity}
        onClick={() => step(-1)}
      >
        −
      </button>
      <input
        id={id}
        className={styles.input}
        dir="ltr"
        inputMode="decimal"
        autoComplete="off"
        // eslint-disable-next-line jsx-a11y/no-autofocus -- focus follows the user's tap on a quantity
        autoFocus={autoFocus}
        aria-label={label}
        aria-invalid={!valid}
        value={text}
        onFocus={(event) => event.currentTarget.select()}
        onChange={(event) => {
          setText(event.target.value);
          const parsed = parseQuantityInput(event.target.value);
          if (parsed !== null) setLastValue(parsed);
          onChange(parsed);
        }}
      />
      <button
        type="button"
        className={styles.step}
        aria-label={he.moreQuantity}
        onClick={() => step(1)}
      >
        +
      </button>
    </div>
  );
}
