// SPDX-License-Identifier: AGPL-3.0-or-later
import React from 'react';
import { Home, MapPin, ClipboardPlus, Sprout, SlidersHorizontal, Wifi, WifiOff } from 'lucide-react';

export type SezioneApp = 'terreni' | 'registra' | 'oggi' | 'colture' | 'gestione';

interface NavbarProps {
  sezioneAttiva: SezioneApp;
  onSelezionaSezione: (sezione: SezioneApp) => void;
  nomeAzienda?: string;
}

export const Navbar: React.FC<NavbarProps> = ({
  sezioneAttiva,
  onSelezionaSezione,
  nomeAzienda = 'ForTerra',
}) => {
  const [online, setOnline] = React.useState(navigator.onLine);

  React.useEffect(() => {
    const handleOnline = () => setOnline(true);
    const handleOffline = () => setOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const vociNav: {
    id: SezioneApp;
    etichetta: string;
    icona: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  }[] = [
    { id: 'terreni', etichetta: 'Terreni', icona: MapPin },
    { id: 'registra', etichetta: 'Registra', icona: ClipboardPlus },
    { id: 'oggi', etichetta: 'Oggi', icona: Home },
    { id: 'colture', etichetta: 'Colture', icona: Sprout },
    { id: 'gestione', etichetta: 'Gestione', icona: SlidersHorizontal },
  ];

  const [annoCorrente] = React.useState(() => new Date().getFullYear());

  return (
    <>
      {/* 1. TOP BAR MOBILE (#F7F6F2 uniforme col body e con la status bar/notch iPhone senza stacchi cromatici) */}
      <header className="md:hidden bg-[#F7F6F2] text-[#1C1917] pt-[calc(env(safe-area-inset-top,0px)+0.2rem)] pl-[max(0.875rem,env(safe-area-inset-left,0px))] pr-[max(0.875rem,env(safe-area-inset-right,0px))] sticky top-0 z-40 border-b border-[#D8D4C8]">
        <div className="h-13 flex items-center justify-between gap-2">
          <button
            type="button"
            className="flex items-center gap-2.5 cursor-pointer text-left min-w-0"
            onClick={() => onSelezionaSezione('oggi')}
          >
            <img
              src="/favicon.svg"
              alt="ForTerra"
              width={32}
              height={32}
              className="w-8 h-8 rounded-[9px] shadow-2xs border border-[#D8D4C8]/70 shrink-0"
            />
            <div className="flex flex-col min-w-0">
              <span className="font-display font-bold tracking-tight text-base leading-none text-[#1C1917]">
                ForTerra
              </span>
              <span className="text-[11px] text-[#57534E] truncate max-w-[175px] leading-tight mt-0.5">
                {nomeAzienda}
              </span>
            </div>
          </button>

          <div className="flex items-center gap-2 shrink-0">
            <span className="text-[10px] font-semibold bg-[#E7EFEA] text-[#244235] px-2.5 py-0.5 rounded-full border border-[#BFD5C8] tabular-nums">
              {annoCorrente}
            </span>
            <span
              className={`w-2 h-2 rounded-full ${online ? 'bg-[#244235]' : 'bg-[#C98B3C]'}`}
              title={online ? 'Connesso' : 'Modalità offline attiva'}
            />
          </div>
        </div>
      </header>

      {/* 2. INTESTAZIONE DESKTOP */}
      <header className="hidden md:block bg-[#F7F6F2]/95 backdrop-blur-md border-b border-[#D8D4C8] pt-[env(safe-area-inset-top,0px)] sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-6">
            <button
              type="button"
              className="flex items-center gap-3 cursor-pointer group text-left"
              onClick={() => onSelezionaSezione('oggi')}
            >
              <img
                src="/favicon.svg"
                alt="ForTerra"
                width={36}
                height={36}
                className="w-9 h-9 rounded-[10px] shadow-2xs group-hover:scale-[1.02] transition-transform"
              />
              <div className="flex flex-col">
                <span className="font-display font-bold text-[#1C1917] tracking-tight text-lg leading-none">
                  ForTerra
                </span>
                <span className="text-xs text-[#57534E] truncate max-w-[200px] mt-0.5">
                  {nomeAzienda}
                </span>
              </div>
            </button>

            <nav className="flex items-center gap-1 ml-4" role="tablist">
              {vociNav.map((voce) => {
                const Icona = voce.icona;
                const isAttiva = sezioneAttiva === voce.id;

                return (
                  <button
                    key={voce.id}
                    type="button"
                    onClick={() => onSelezionaSezione(voce.id)}
                    className={`inline-flex items-center gap-2 px-3.5 h-10 rounded-[10px] text-sm transition-colors cursor-pointer ${
                      isAttiva
                        ? 'bg-[#E7EFEA] text-[#244235] font-bold border border-[#BFD5C8]'
                        : 'text-[#57534E] font-medium hover:text-[#1C1917] hover:bg-[#F7F6F2]'
                    }`}
                  >
                    <Icona
                      className={`w-4 h-4 ${isAttiva ? 'text-[#244235]' : 'text-[#57534E]'}`}
                      strokeWidth={isAttiva ? 2.2 : 1.75}
                    />
                    <span>{voce.etichetta}</span>
                    {isAttiva && (
                      <span className="w-1.5 h-1.5 rounded-full bg-[#C98B3C]" aria-hidden="true" />
                    )}
                  </button>
                );
              })}
            </nav>
          </div>

          <div className="flex items-center gap-3">
            <span className="text-xs font-semibold text-[#57534E] bg-[#F7F6F2] px-2.5 py-1 rounded-full border border-[#D8D4C8] tabular-nums">
              Campagna {annoCorrente}
            </span>
            <div className="flex items-center gap-1.5 text-xs">
              {online ? (
                <span className="flex items-center gap-1 text-[#244235] font-medium">
                  <Wifi className="w-3.5 h-3.5 text-[#244235]" />
                  Online
                </span>
              ) : (
                <span className="flex items-center gap-1 text-[#9E6822] font-semibold">
                  <WifiOff className="w-3.5 h-3.5 text-[#C98B3C]" />
                  Offline
                </span>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* 3. BARRA INFERIORE MOBILE CON SAFE-AREA HOME INDICATOR */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-white/95 backdrop-blur-md border-t border-[#D8D4C8] z-40 pl-[max(0.25rem,env(safe-area-inset-left,0px))] pr-[max(0.25rem,env(safe-area-inset-right,0px))] pb-[env(safe-area-inset-bottom,0px)] shadow-md">
        <div className="grid grid-cols-5 h-16 items-center">
          {vociNav.map((voce) => {
            const Icona = voce.icona;
            const isAttiva = sezioneAttiva === voce.id;
            const isOggi = voce.id === 'oggi';

            return (
              <button
                key={voce.id}
                type="button"
                onClick={() => onSelezionaSezione(voce.id)}
                className={`flex flex-col items-center justify-center py-1 h-full rounded-lg transition-colors cursor-pointer ${
                  isAttiva ? 'text-[#244235]' : 'text-[#57534E] hover:text-[#1C1917]'
                }`}
                aria-label={voce.etichetta}
              >
                <div
                  className={`flex items-center justify-center transition-colors ${
                    isOggi && isAttiva
                      ? 'w-10 h-7 rounded-full bg-[#244235] text-white shadow-2xs'
                      : isAttiva
                      ? 'w-10 h-7 rounded-full bg-[#E7EFEA] text-[#244235]'
                      : 'w-10 h-7 text-[#57534E]'
                  }`}
                >
                  <Icona
                    className="w-5 h-5"
                    strokeWidth={isAttiva ? 2.25 : 1.75}
                  />
                </div>
                <span
                  className={`text-[10px] mt-0.5 leading-none ${
                    isAttiva ? 'font-bold text-[#244235]' : 'font-medium'
                  }`}
                >
                  {voce.etichetta}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
};
