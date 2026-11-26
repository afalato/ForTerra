// SPDX-License-Identifier: AGPL-3.0-or-later
import React, { lazy, Suspense, useEffect, useState, useCallback } from 'react';

const App = lazy(() => import('./App').then((m) => ({ default: m.App })));
const LandingPage = lazy(() =>
  import('./landing/LandingPage').then((m) => ({ default: m.LandingPage }))
);

function isCapacitorNative(): boolean {
  const w = window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } };
  return Boolean(w.Capacitor?.isNativePlatform?.());
}

function resolveRoute(): 'app' | 'landing' {
  if (typeof window === 'undefined') return 'landing';
  if (isCapacitorNative()) return 'app';
  const path = window.location.pathname;
  return path === '/app' || path.startsWith('/app/') ? 'app' : 'landing';
}

const RouterFallback: React.FC = () => (
  <div className="min-h-screen bg-[#F5F4EF] flex items-center justify-center p-4">
    <div className="text-center space-y-3">
      <div className="w-9 h-9 border-[3px] border-[#244235] border-t-transparent rounded-full animate-spin mx-auto" />
      <div className="text-xs font-semibold text-stone-700">Caricamento ForTerra...</div>
    </div>
  </div>
);

export const RootRouter: React.FC = () => {
  const [route, setRoute] = useState<'app' | 'landing'>(() => resolveRoute());

  useEffect(() => {
    const onPopState = () => {
      setRoute(resolveRoute());
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigaVerso = useCallback((targetPath: string = '/app') => {
    if (window.location.pathname + window.location.search !== targetPath) {
      window.history.pushState(null, '', targetPath);
    }
    setRoute(resolveRoute());
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  return (
    <Suspense fallback={<RouterFallback />}>
      {route === 'app' ? <App /> : <LandingPage onApriApp={navigaVerso} />}
    </Suspense>
  );
};

export default RootRouter;
