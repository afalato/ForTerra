import React from 'react';
import { Home, MapPin, ClipboardPlus, Sprout, SlidersHorizontal, Leaf, Wifi, WifiOff } from 'lucide-react';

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
      {/* 1. TOP BAR MOBILE (Identitaria in Verde Bosco #1E3F30, compatta h-12) */}
      <header className="md:hidden bg-[#1E3F30] text-white px-3.5 h-12 flex items-center justify-between sticky top-0 z-40 shadow-xs border-b border-[#142A20]">
        <div
          className="flex items-center gap-2 cursor-pointer"
          onClick={() => onSelezionaSezione('oggi')}
        >
          <div className="w-7 h-7 rounded-lg bg-[#2D5A45] text-white flex items-center justify-center font-bold text-xs shadow-xs border border-white/10">
            <Leaf className="w-4 h-4 text-emerald-300" />
          </div>
          <div className="flex flex-col min-w-0">
            <span className="font-extrabold tracking-tight text-sm leading-none">ForTerra</span>
            <span className="text-[10px] text-emerald-200/80 truncate max-w-[140px] leading-tight">
              {nomeAzienda}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-[10px] font-semibold bg-[#2D5A45] text-emerald-100 px-2 py-0.5 rounded-full border border-white/10 tabular-nums">
            {annoCorrente}
          </span>
          <span
            className={`w-2 h-2 rounded-full ${online ? 'bg-emerald-400' : 'bg-amber-400'}`}
            title={online ? 'Online' : 'Offline (IndexedDB attivo)'}
          />
        </div>
      </header>

      {/* 2. INTESTAZIONE DESKTOP */}
      <header className="hidden md:block bg-white border-b border-[#D6D3C9] sticky top-0 z-40 shadow-2xs">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-6">
            <div
              className="flex items-center gap-3 cursor-pointer group"
              onClick={() => onSelezionaSezione('oggi')}
            >
              <div className="w-9 h-9 rounded-xl bg-[#1E3F30] text-white flex items-center justify-center font-bold text-sm tracking-tight shadow-xs border border-[#142A20] group-hover:bg-[#142A20] transition-colors">
                <Leaf className="w-5 h-5 text-emerald-300" />
              </div>
              <div className="flex flex-col">
                <span className="font-extrabold text-stone-900 tracking-tight text-lg leading-tight">
                  ForTerra
                </span>
                <span className="text-xs text-stone-600 truncate max-w-[200px]">
                  {nomeAzienda}
                </span>
              </div>
            </div>

            <nav className="flex items-center gap-1.5 ml-6" role="tablist">
              {vociNav.map((voce) => {
                const Icona = voce.icona;
                const isAttiva = sezioneAttiva === voce.id;

                return (
                  <button
                    key={voce.id}
                    onClick={() => onSelezionaSezione(voce.id)}
                    className={`inline-flex items-center gap-2 px-3.5 h-10 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                      isAttiva
                        ? 'bg-[#E7EFEA] text-[#1E3F30] font-bold border border-[#BFD5C8]'
                        : 'text-stone-600 hover:text-stone-900 hover:bg-stone-50'
                    }`}
                  >
                    <Icona
                      className={`w-4 h-4 ${isAttiva ? 'text-[#1E3F30]' : 'text-stone-500'}`}
                      strokeWidth={isAttiva ? 2.2 : 1.75}
                    />
                    <span>{voce.etichetta}</span>
                  </button>
                );
              })}
            </nav>
          </div>

          <div className="flex items-center gap-3">
            <span className="text-xs font-semibold text-stone-600 bg-stone-100 px-2.5 py-1 rounded-full border border-stone-200 tabular-nums">
              Campagna {annoCorrente}
            </span>
            <div className="flex items-center gap-1.5 text-xs text-stone-600">
              {online ? (
                <span className="flex items-center gap-1 text-emerald-800 font-medium">
                  <Wifi className="w-3.5 h-3.5 text-emerald-600" />
                  Online
                </span>
              ) : (
                <span className="flex items-center gap-1 text-amber-800 font-medium">
                  <WifiOff className="w-3.5 h-3.5 text-amber-600" />
                  Offline
                </span>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* 3. BARRA INFERIORE MOBILE (Altezza fissa con safe area per smartphone) */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-white/95 backdrop-blur-md border-t border-[#D6D3C9] z-40 px-1 pb-safe shadow-lg">
        <div className="grid grid-cols-5 h-16 items-center">
          {vociNav.map((voce) => {
            const Icona = voce.icona;
            const isAttiva = sezioneAttiva === voce.id;
            const isOggi = voce.id === 'oggi';

            return (
              <button
                key={voce.id}
                onClick={() => onSelezionaSezione(voce.id)}
                className={`flex flex-col items-center justify-center py-1 h-full rounded-lg transition-colors cursor-pointer ${
                  isAttiva ? 'text-[#1E3F30]' : 'text-stone-600 hover:text-stone-900'
                }`}
                aria-label={voce.etichetta}
              >
                <div
                  className={`flex items-center justify-center transition-colors ${
                    isOggi && isAttiva
                      ? 'w-9 h-7 rounded-full bg-[#1E3F30] text-white shadow-xs'
                      : isAttiva
                      ? 'w-9 h-7 rounded-full bg-[#E7EFEA] text-[#1E3F30]'
                      : 'w-9 h-7 text-stone-500'
                  }`}
                >
                  <Icona
                    className="w-5 h-5"
                    strokeWidth={isAttiva ? 2.3 : 1.75}
                  />
                </div>
                <span
                  className={`text-[10px] mt-0.5 leading-none ${
                    isAttiva ? 'font-bold text-[#1E3F30]' : 'font-medium'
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
