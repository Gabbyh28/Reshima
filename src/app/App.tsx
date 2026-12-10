import { useEffect, useState } from 'react';
import { AccountGate } from '../features/account/AccountGate';
import { takeJoinCodeFromUrl } from '../lib/platform/invite';
import { supabaseConfig } from '../lib/supabase/config';
import type { Services } from '../lib/supabase/services';
import { Loading, NoteApp } from './NoteApp';
import { useAppearance } from './useAppearance';
import { useBackButton } from './useBackButton';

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
  const [synced] = useState(() => {
    takeJoinCodeFromUrl();
    return injected !== undefined ? injected !== null : supabaseConfig() !== undefined;
  });
  const [services, setServices] = useState<Services | null | undefined>(injected ?? undefined);

  useEffect(() => {
    if (!synced || services) return;
    void loadServices().then(setServices);
  }, [synced, services]);

  if (!synced) return <NoteApp />;
  return services ? <AccountGate services={services} /> : <Loading />;
}
