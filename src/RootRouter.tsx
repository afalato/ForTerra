// SPDX-License-Identifier: AGPL-3.0-or-later
import React, { lazy, Suspense, useEffect, useState, useCallback } from 'react';
import type { OwnerMetricsPayload } from './owner/OwnerStatsModal';

const App = lazy(() => import('./App').then((m) => ({ default: m.App })));
const LandingPage = lazy(() =>
  import('./landing/LandingPage').then((m) => ({ default: m.LandingPage }))
);
const OwnerStatsModal = lazy(() =>
  import('./owner/OwnerStatsModal').then((m) => ({ default: m.OwnerStatsModal }))
);

const OWNER_STORAGE_KEY = 'ft_owner_k';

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
  <div className="min-h-screen bg-[#F7F6F2] flex items-center justify-center p-4">
    <div className="text-center space-y-3">
      <img
        src="/favicon.svg"
        alt="ForTerra"
        width={44}
        height={44}
        className="w-11 h-11 rounded-xl mx-auto shadow-xs animate-pulse"
      />
      <div className="font-display text-sm font-semibold text-[#1C1917]">ForTerra</div>
    </div>
  </div>
);

export const RootRouter: React.FC = () => {
  const [route, setRoute] = useState<'app' | 'landing'>(() => resolveRoute());
  const [ownerSession, setOwnerSession] = useState<{
    key: string;
    data: OwnerMetricsPayload;
  } | null>(null);
  const [rememberOwnerKey, setRememberOwnerKey] = useState<boolean>(() => {
    try {
      return Boolean(localStorage.getItem(OWNER_STORAGE_KEY));
    } catch {
      return false;
    }
  });

  useEffect(() => {
    const onPopState = () => {
      setRoute(resolveRoute());
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    const verifyStealthOwnerHash = async () => {
      const rawHash = window.location.hash;
      if (!rawHash.startsWith('#owner')) return;

      let candidateKey = '';
      if (rawHash.startsWith('#owner=')) {
        try {
          candidateKey = decodeURIComponent(rawHash.slice('#owner='.length)).trim();
        } catch {
          candidateKey = rawHash.slice('#owner='.length).trim();
        }
      } else if (rawHash === '#owner') {
        try {
          candidateKey = (
            localStorage.getItem(OWNER_STORAGE_KEY) ||
            sessionStorage.getItem(OWNER_STORAGE_KEY) ||
            ''
          ).trim();
        } catch {
          candidateKey = '';
        }
      } else {
        return;
      }

      // Pulisce immediatamente la barra degli indirizzi: nessun frammento #owner resta mai visibile
      window.history.replaceState(
        window.history.state,
        '',
        window.location.pathname + window.location.search
      );

      if (candidateKey.length < 16) return;

      try {
        const res = await fetch('/api/owner-metrics', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${candidateKey}`,
          },
          body: JSON.stringify({ days: 30 }),
        });

        if (!res.ok) {
          if (res.status === 404) {
            try {
              sessionStorage.removeItem(OWNER_STORAGE_KEY);
              localStorage.removeItem(OWNER_STORAGE_KEY);
              setRememberOwnerKey(false);
            } catch {
              // ignora
            }
          }
          return;
        }

        const contentType = res.headers.get('content-type') || '';
        if (!contentType.includes('application/json')) return;

        const payload = (await res.json()) as OwnerMetricsPayload;
        if (!Array.isArray(payload?.dailySeries)) return;

        try {
          sessionStorage.setItem(OWNER_STORAGE_KEY, candidateKey);
          setRememberOwnerKey(Boolean(localStorage.getItem(OWNER_STORAGE_KEY)));
        } catch {
          // ignora
        }

        setOwnerSession({ key: candidateKey, data: payload });
      } catch {
        // Zero-exposure: nessun errore mostrato se non autorizzato o offline
      }
    };

    verifyStealthOwnerHash();
    window.addEventListener('hashchange', verifyStealthOwnerHash);
    return () => window.removeEventListener('hashchange', verifyStealthOwnerHash);
  }, []);

  const handleToggleRememberOwner = useCallback(
    (remember: boolean) => {
      if (!ownerSession) return;
      try {
        if (remember) {
          localStorage.setItem(OWNER_STORAGE_KEY, ownerSession.key);
          setRememberOwnerKey(true);
        } else {
          localStorage.removeItem(OWNER_STORAGE_KEY);
          setRememberOwnerKey(false);
        }
      } catch {
        // storage bloccato
      }
    },
    [ownerSession]
  );

  const handleForgetOwner = useCallback(() => {
    try {
      sessionStorage.removeItem(OWNER_STORAGE_KEY);
      localStorage.removeItem(OWNER_STORAGE_KEY);
    } catch {
      // ignora
    }
    setRememberOwnerKey(false);
    setOwnerSession(null);
  }, []);

  const navigaVerso = useCallback((targetPath: string = '/app') => {
    if (window.location.pathname + window.location.search !== targetPath) {
      window.history.pushState(null, '', targetPath);
    }
    setRoute(resolveRoute());
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  return (
    <>
      <Suspense fallback={<RouterFallback />}>
        {route === 'app' ? <App /> : <LandingPage onApriApp={navigaVerso} />}
      </Suspense>

      {ownerSession && (
        <Suspense fallback={null}>
          <OwnerStatsModal
            ownerKey={ownerSession.key}
            initialData={ownerSession.data}
            rememberedOnDevice={rememberOwnerKey}
            onToggleRememberDevice={handleToggleRememberOwner}
            onForgetAndClose={handleForgetOwner}
            onClose={() => setOwnerSession(null)}
          />
        </Suspense>
      )}
    </>
  );
};

export default RootRouter;
