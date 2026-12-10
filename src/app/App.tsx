import { useEffect, useState } from 'react';
import { AccountGate } from '../features/account/AccountGate';
import { takeJoinCodeFromUrl } from '../lib/platform/invite';
import { supabaseConfig } from '../lib/supabase/config';
import type { Services } from '../lib/supabase/services';
import { Loading, NoteApp } from './NoteApp';
import { useAppearance } from './useAppearance';
import { useBackButton } from './useBackButton';
import { AppHandoff } from '../features/account/AppHandoff';
import { WEB_AUTH_PATH } from '../lib/platform/deepLinks';

interface AppProps {
  /** For tests. By default: Supabase when `.env` configures it, otherwise local-only. */
  services?: Services | null;
}

/** supabase-js is a large chunk: it loads only when the backend is configured. */
async function loadServices(): Promise<Services | null> {
  const { createServices } = await import('../lib/supabase/services');
  return createServices();
}

export function App({ services: injected }: AppProps) {
  useAppearance();
  useBackButton();
  // A sign-in link meant for the Android app, opened in a browser: hand it over to the app.
  const [handoff] = useState(() =>
    window.location.pathname === WEB_AUTH_PATH ? window.location.search : null,
  );
  const [synced] = useState(() => {
    if (handoff !== null) return false;
    takeJoinCodeFromUrl();
    return injected !== undefined ? injected !== null : supabaseConfig() !== undefined;
  });
  const [services, setServices] = useState<Services | null | undefined>(injected ?? undefined);

  useEffect(() => {
    if (!synced || services) return;
    void loadServices().then(setServices);
  }, [synced, services]);

  if (handoff !== null) return <AppHandoff search={handoff} />;
  if (!synced) return <NoteApp />;
  return services ? <AccountGate services={services} /> : <Loading />;
}
