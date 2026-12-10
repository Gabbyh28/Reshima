import { useEffect } from 'react';
import { appHandoffUrl } from '../../lib/platform/deepLinks';
import { he } from '../../strings/he';
import { AccountNote } from './AccountNote';

/**
 * The website page that a sign-in link from the Android app lands on when a browser opened it
 * instead of the app: it passes the sign-in code to the app (the code is useless here, because
 * the secret half of the exchange is stored inside the app).
 */
export function AppHandoff({ search }: { search: string }) {
  const params = new URLSearchParams(search);
  const expired = params.has('error') || params.has('error_description');
  const link = appHandoffUrl(search);

  useEffect(() => {
    // Usually allowed right after the link was tapped; otherwise the button below does it.
    if (!expired) window.location.replace(link);
  }, [expired, link]);

  return (
    <AccountNote title={he.handoffTitle} hint={expired ? he.handoffExpired : he.handoffBody}>
      <a className="btn btn-primary" href={link}>
        {he.handoffOpen}
      </a>
    </AccountNote>
  );
}
