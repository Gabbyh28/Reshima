import { useEffect, useState } from 'react';
import { DEFAULT_SETTINGS } from '../lib/db/settings';
import { applyReading, applyTheme, watchSystemDark } from '../lib/platform/appearance';
import { resolveTheme } from '../lib/theme/themes';
import { useSettings } from '../features/list/useListData';

/** Keeps the page's theme and reading settings in step with the stored settings and the system. */
export function useAppearance(): void {
  const settings = useSettings();
  const [systemDark, setSystemDark] = useState(false);
  useEffect(() => watchSystemDark(setSystemDark), []);

  const theme = settings?.theme ?? DEFAULT_SETTINGS.theme;
  const textSize = settings?.textSize ?? DEFAULT_SETTINGS.textSize;
  const readableFont = settings?.readableFont ?? DEFAULT_SETTINGS.readableFont;
  useEffect(() => applyTheme(resolveTheme(theme, systemDark)), [theme, systemDark]);
  useEffect(() => applyReading({ textSize, readableFont }), [textSize, readableFont]);
}
