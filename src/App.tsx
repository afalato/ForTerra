// SPDX-License-Identifier: AGPL-3.0-or-later
import React, { useState, useEffect, Suspense, lazy } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from './db/schema';
import { inizializzaDatabaseSeNecessario } from './db/seed';
import { Navbar, SezioneApp } from './components/Navbar';
import { DemoBanner } from './components/DemoBanner';
import { ToastProvider } from './components/Toast';
import { WelcomeModal } from './components/WelcomeModal';
import {
  tracciaEventoAnonimo,
  svuotaCodaTelemetriaOffline,
  type EventoTelemetria,
} from './utils/telemetry';

const Oggi = lazy(() => import('./pages/Oggi').then((m) => ({ default: m.Oggi })));
const Terreni = lazy(() => import('./pages/Terreni').then((m) => ({ default: m.Terreni })));
const Registra = lazy(() => import('./pages/Registra').then((m) => ({ default: m.Registra })));
const Colture = lazy(() => import('./pages/Colture').then((m) => ({ default: m.Colture })));
const Gestione = lazy(() => import('./pages/Gestione').then((m) => ({ default: m.Gestione })));

const PageLoader: React.FC = () => (
  <div className="min-h-[60vh] flex items-center justify-center p-6">
    <div className="flex items-center gap-2.5 text-sm font-semibold text-stone-700">
      <div className="w-5 h-5 border-2 border-[#244235] border-t-transparent rounded-full animate-spin" />
      <span>Caricamento sezione...</span>
    </div>
  </div>
);

export function App() {
  const [sezioneAttiva, setSezioneAttiva] = useState<SezioneApp>('oggi');
  const [navParams, setNavParams] = useState<any>(null);
  const [dbPronto, setDbPronto] = useState(false);
  const [mostraWelcome, setMostraWelcome] = useState(false);

  useEffect(() => {
    async function init() {
      try {
        const searchParams = new URLSearchParams(window.location.search);
        const isDemoQuery = searchParams.get('mode') === 'demo';
        const cleanAppUrl = window.location.pathname.startsWith('/app')
          ? window.location.pathname
          : '/app';

        const meta = await db.seedMeta.get('catalogo_sistema');
        if (!meta) {
          if (isDemoQuery) {
            await inizializzaDatabaseSeNecessario('demo');
            tracciaEventoAnonimo('demo_avviata', 'demo_avviata');
            window.history.replaceState({ sezione: 'oggi', params: null }, '', cleanAppUrl);
            setDbPronto(true);
          } else {
            // Primo avvio in assoluto: mostra la schermata di benvenuto
            setMostraWelcome(true);
            setDbPronto(true);
          }
        } else {
          await inizializzaDatabaseSeNecessario(isDemoQuery ? 'demo' : undefined);
          if (isDemoQuery) {
            tracciaEventoAnonimo('demo_avviata', 'demo_avviata');
            window.history.replaceState({ sezione: 'oggi', params: null }, '', cleanAppUrl);
          }
          setDbPronto(true);
        }
      } catch (err) {
        console.error('Errore inizializzazione ForTerra:', err);
        setDbPronto(true);
      }
    }
    init();
  }, []);

  useEffect(() => {
    if (!dbPronto) return;
    const isStandalone =
      window.matchMedia?.('(display-mode: standalone)').matches ||
      Boolean((window.navigator as unknown as { standalone?: boolean }).standalone);
    tracciaEventoAnonimo(isStandalone ? 'app_pwa' : 'app_open', 'app_open');
    tracciaEventoAnonimo('sez_oggi', 'sez_oggi');
    svuotaCodaTelemetriaOffline();
  }, [dbPronto]);

  const handleIniziaAzienda = async (nome: string) => {
    await inizializzaDatabaseSeNecessario('zero', nome);
    tracciaEventoAnonimo('azienda_nuova');
    setMostraWelcome(false);
  };

  const handleIniziaDemo = async () => {
    await inizializzaDatabaseSeNecessario('demo');
    tracciaEventoAnonimo('demo_avviata', 'demo_avviata');
    setMostraWelcome(false);
  };

  const nomeAzienda = useLiveQuery(
    async () => (await db.impostazioni.get('nomeAzienda'))?.valore,
    []
  ) || 'Azienda Agricola';

  const haDatiDemo = useLiveQuery(
    async () => (await db.impostazioni.get('haDatiDemo'))?.valore,
    []
  ) ?? false;

  useEffect(() => {
    if (!window.history.state || !window.history.state.sezione) {
      window.history.replaceState({ sezione: 'oggi', params: null }, '');
    }

    const handlePopState = (event: PopStateEvent) => {
      if (event.state && event.state.sezione) {
        setSezioneAttiva(event.state.sezione);
        setNavParams(event.state.params || null);
      } else if (window.location.pathname.startsWith('/app')) {
        setSezioneAttiva('oggi');
        setNavParams(null);
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const handleNavigaA = (sezione: SezioneApp, params?: any, pushHistory: boolean = true) => {
    if (pushHistory && (sezione !== sezioneAttiva || params !== navParams)) {
      window.history.pushState({ sezione, params }, '', window.location.pathname);
    }
    tracciaEventoAnonimo(`sez_${sezione}` as EventoTelemetria, `sez_${sezione}`);
    setNavParams(params || null);
    setSezioneAttiva(sezione);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (!dbPronto) {
    return (
      <div className="min-h-screen bg-[#F7F6F2] flex items-center justify-center p-4 pt-[max(1rem,env(safe-area-inset-top,0px))] pb-[max(1rem,env(safe-area-inset-bottom,0px))]">
        <div className="text-center space-y-3">
          <img
            src="/favicon.svg"
            alt="ForTerra"
            width={48}
            height={48}
            className="w-12 h-12 rounded-xl mx-auto shadow-xs animate-pulse"
          />
          <div className="font-display text-base font-semibold text-[#1C1917]">Apertura ForTerra...</div>
        </div>
      </div>
    );
  }

  return (
    <ToastProvider>
      {mostraWelcome && (
        <WelcomeModal
          onIniziaAzienda={handleIniziaAzienda}
          onIniziaDemo={handleIniziaDemo}
        />
      )}

      <div className="min-h-screen bg-[#F7F6F2] text-[#1C1917] flex flex-col antialiased selection:bg-[#E7EFEA] selection:text-[#244235]">
        {/* Intestazione mobile/desktop sempre in cima con safe-area per notch/Dynamic Island */}
        <Navbar
          sezioneAttiva={sezioneAttiva}
          onSelezionaSezione={(sez) => handleNavigaA(sez)}
          nomeAzienda={nomeAzienda}
        />

        {/* Banner discreto dati di prova (posizionato sotto la barra per non finire mai dietro il notch) */}
        {haDatiDemo && <DemoBanner onDemoRemoved={() => {}} />}

        {/* Schermata Attiva (Code Splitting per pagina) */}
        <main className="flex-1">
          <Suspense fallback={<PageLoader />}>
            {sezioneAttiva === 'oggi' && <Oggi onNavigaA={handleNavigaA} />}
            {sezioneAttiva === 'terreni' && (
              <Terreni terrenoInizialeId={navParams?.terrenoId} sottoTabIniziale={navParams?.sottoTab} />
            )}
            {sezioneAttiva === 'registra' && (
              <Registra initialParams={navParams} onRegistrato={() => handleNavigaA('oggi')} />
            )}
            {sezioneAttiva === 'colture' && <Colture schedaIniziale={navParams?.scheda} />}
            {sezioneAttiva === 'gestione' && <Gestione schedaIniziale={navParams?.scheda} />}
          </Suspense>
        </main>
      </div>
    </ToastProvider>
  );
}

export default App;
