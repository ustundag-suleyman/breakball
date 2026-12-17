import { useCallback, useEffect, useState } from 'react';
import { normalizeRoomCode } from '@breakball/shared';

export type AppRoute =
  | { page: 'home' }
  | { page: 'room'; code: string };

export function parseRoute(pathname: string): AppRoute {
  const match = pathname.match(/^\/room\/([^/]+)\/?$/i);
  if (match && match[1]) {
    const code = normalizeRoomCode(decodeURIComponent(match[1]));
    if (code.length > 0) {
      return { page: 'room', code };
    }
  }
  return { page: 'home' };
}

export function useAppRouter(): {
  route: AppRoute;
  navigate: (to: string, replace?: boolean) => void;
} {
  const [route, setRoute] = useState<AppRoute>(() =>
    typeof window !== 'undefined' ? parseRoute(window.location.pathname) : { page: 'home' }
  );

  useEffect(() => {
    const onPopState = () => {
      setRoute(parseRoute(window.location.pathname));
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = useCallback((to: string, replace = false) => {
    if (typeof window === 'undefined') return;
    if (window.location.pathname !== to) {
      if (replace) {
        window.history.replaceState(null, '', to);
      } else {
        window.history.pushState(null, '', to);
      }
    }
    setRoute(parseRoute(to));
  }, []);

  return { route, navigate };
}
