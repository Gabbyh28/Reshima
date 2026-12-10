import { useId, useState, type CSSProperties } from 'react';
import { Sheet } from '../../components/common/Sheet';
import { saveMe, setSetting, type Settings } from '../../lib/db/settings';
import { TEXT_SIZES, THEME_IDS, THEMES, type ThemeId } from '../../lib/theme/themes';
import { inkCss, inkFromCss, type InkId } from '../../lib/types';
import { useUi } from '../../store/ui';
import { he } from '../../strings/he';
import { InkPicker } from '../account/InkPicker';
import styles from './SettingsSheet.module.css';

interface SettingsSheetProps {
  settings: Settings;
  /** Synced mode: name and ink live in the household profile. Resolves to success. */
  onSaveProfile?: ((name: string, ink: InkId) => Promise<boolean>) | undefined;
}

/** Looks and reading comfort apply at once; name and ink are saved with a button. */
export function SettingsSheet(props: SettingsSheetProps) {
  const open = useUi((s) => s.sheet.kind === 'settings');
  const closeSheet = useUi((s) => s.closeSheet);
  return (
    <Sheet open={open} title={he.settingsTitle} onClose={closeSheet}>
      {open && <SettingsForm {...props} />}
    </Sheet>
  );
}

const CHOICES: (ThemeId | 'auto')[] = ['auto', ...THEME_IDS];

function SettingsForm({ settings, onSaveProfile }: SettingsSheetProps) {
  const ids = { theme: useId(), size: useId(), ink: useId(), name: useId() };
  const showSnackbar = useUi((s) => s.showSnackbar);
  const [name, setName] = useState(settings.me.name);
  const [ink, setInk] = useState<InkId>(inkFromCss(settings.me.ink));

  const saveProfile = async () => {
    const clean = name.trim();
    if (!clean) return showSnackbar({ message: he.nameRequired });
    const ok = onSaveProfile
      ? await onSaveProfile(clean, ink)
      : await saveMe({ ...settings.me, name: clean, ink: inkCss(ink) }).then(
          () => true,
          () => false,
        );
    showSnackbar({ message: ok ? he.savedMe : he.errorGeneric });
  };

  return (
    <div className={styles.settings}>
      <fieldset className={styles.group}>
        <legend className={styles.legend}>{he.themeLabel}</legend>
        <div className={styles.themes}>
          {CHOICES.map((choice) => {
            const preview = THEMES[choice === 'auto' ? 'classic' : choice];
            return (
              <label
                key={choice}
                className={styles.theme}
                data-theme-preview={choice}
                style={
                  {
                    '--preview-paper': preview.colors.paper,
                    '--preview-ink': preview.colors.inkBlue,
                    '--preview-rule': preview.colors.rule,
                    '--preview-desk': preview.colors.desk,
                    '--preview-night': THEMES.kraft.colors.paper,
                  } as CSSProperties
                }
              >
                <input
                  type="radio"
                  name={ids.theme}
                  checked={settings.theme === choice}
                  onChange={() => void setSetting('theme', choice)}
                />
                <span className={styles.swatch} data-pattern={preview.pattern} aria-hidden="true">
                  <span className={styles.swatchInk}>א</span>
                </span>
                <span className={styles.themeName}>{he.themes[choice]}</span>
                {choice === 'auto' && <span className={styles.hint}>{he.themeAutoHint}</span>}
              </label>
            );
          })}
        </div>
      </fieldset>

      <fieldset className={styles.group}>
        <legend className={styles.legend}>{he.textSizeLabel}</legend>
        <div className={styles.sizes}>
          {TEXT_SIZES.map((size) => (
            <label key={size} className={styles.size} data-size={size}>
              <input
                type="radio"
                name={ids.size}
                checked={settings.textSize === size}
                onChange={() => void setSetting('textSize', size)}
              />
              <span>{he.textSizes[size]}</span>
            </label>
          ))}
        </div>
        <label className={styles.check}>
          <input
            type="checkbox"
            checked={settings.readableFont}
            onChange={(e) => void setSetting('readableFont', e.target.checked)}
          />
          <span>{he.readableFont}</span>
        </label>
      </fieldset>

      <fieldset className={styles.group}>
        <legend className={styles.legend}>{he.meLabel}</legend>
        <label htmlFor={ids.name} className={styles.fieldLabel}>
          {he.displayName}
        </label>
        <input
          id={ids.name}
          className={styles.nameInput}
          value={name}
          maxLength={30}
          autoComplete="nickname"
          onChange={(e) => setName(e.target.value)}
        />
        <InkPicker name={ids.ink} value={ink} onChange={setInk} />
        <button type="button" className="btn btn-primary" onClick={() => void saveProfile()}>
          {he.saveMe}
        </button>
      </fieldset>
    </div>
  );
}
