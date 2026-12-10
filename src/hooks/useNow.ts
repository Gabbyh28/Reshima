import { useEffect, useState } from 'react';

/**
 * The current time, refreshed whenever the app comes back to the screen (a shopping list stays
 * open in the background for days) and once an hour while it is visible.
 */
export function useNow(): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === 'visible') setNow(Date.now());
    };
    document.addEventListener('visibilitychange', refresh);
    const timer = window.setInterval(refresh, 60 * 60 * 1000);
    return () => {
      document.removeEventListener('visibilitychange', refresh);
      window.clearInterval(timer);
    };
  }, []);
  return now;
}
