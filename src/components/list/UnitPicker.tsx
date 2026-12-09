import { UNIT_IDS, type UnitId } from '../../lib/types';
import { he } from '../../strings/he';
import styles from './UnitPicker.module.css';

interface UnitPickerProps {
  value: UnitId;
  onChange: (unit: UnitId) => void;
  name: string;
}

/** Unit chips as a native radio group (arrow keys work, one tab stop). */
export function UnitPicker({ value, onChange, name }: UnitPickerProps) {
  return (
    <div className={styles.group} role="radiogroup" aria-label={he.unit}>
      {UNIT_IDS.map((unit) => (
        <label key={unit} className={styles.chip}>
          <input
            type="radio"
            name={name}
            value={unit}
            checked={unit === value}
            onChange={() => onChange(unit)}
          />
          <span>{he.units[unit]}</span>
        </label>
      ))}
    </div>
  );
}
