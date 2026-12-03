import { useEffect, useState } from 'react';

export type AppRoute =
  | { page: 'front' }
  | { page: 'join'; code: string }
  | { page: 'admin'; code: string; keyFromUrl?: string };

function parseLocation(): AppRoute {
  const pathname = window.location.pathname.replace(/\/+$/, '') || '/';
  const params = new URLSearchParams(window.location.search);

  const joinMatch = pathname.match(/^\/join\/([A-Za-z0-9_-]+)$/i);
  if (joinMatch) {
    return { page: 'join', code: joinMatch[1].toUpperCase() };
  }

  const adminMatch = pathname.match(/^\/admin\/([A-Za-z0-9_-]+)$/i);
  if (adminMatch) {
    const keyFromUrl = params.get('key') ?? undefined;
    return { page: 'admin', code: adminMatch[1].toUpperCase(), keyFromUrl };
  }

  return { page: 'front' };
}

export function navigate(to: string, replace = false): void {
  if (replace) {
    window.history.replaceState(null, '', to);
  } else {
    window.history.pushState(null, '', to);
  }
  window.dispatchEvent(new Event('offsite:navigate'));
}

export function useRoute(): AppRoute {
  const [route, setRoute] = useState<AppRoute>(() => parseLocation());

  useEffect(() => {
    const handleChange = () => setRoute(parseLocation());
    window.addEventListener('popstate', handleChange);
    window.addEventListener('offsite:navigate', handleChange);
    return () => {
      window.removeEventListener('popstate', handleChange);
      window.removeEventListener('offsite:navigate', handleChange);
    };
  }, []);

  return route;
}
