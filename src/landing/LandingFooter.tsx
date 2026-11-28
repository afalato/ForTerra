// SPDX-License-Identifier: AGPL-3.0-or-later
import React, { useState } from 'react';
import { ChevronDown, ChevronUp, ExternalLink } from 'lucide-react';

interface LandingFooterProps {
  onNavigateApp: (e: React.MouseEvent, target: string) => void;
}

export const LandingFooter: React.FC<LandingFooterProps> = ({ onNavigateApp }) => {
  const [anno] = useState(() => new Date().getFullYear());
  const [mostraDettagliTecnici, setMostraDettagliTecnici] = useState(false);

  return (
    <footer className="bg-[#162920] text-[#E7EFEA] border-t-4 border-[#C98B3C]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12 space-y-8">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-start">
          {/* Identità e licenza */}
          <div className="md:col-span-5 space-y-3">
            <div className="flex items-center gap-2.5">
              <img
                src="/favicon.svg"
                alt="ForTerra"
                width={32}
                height={32}
                className="w-8 h-8 rounded-lg border border-white/15"
              />
              <span className="font-display font-bold text-lg text-white">ForTerra</span>
            </div>
            <p className="text-xs sm:text-sm text-[#BFD5C8] leading-relaxed">
              Creato da{' '}
              <a
                href="https://it.linkedin.com/in/annibale-falato-05376b17a"
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-[#E8CFA8] hover:underline inline-flex items-center gap-1"
              >
                <span>Annibale Falato</span>
                <ExternalLink className="w-3 h-3" />
              </a>
              . Software libero rilasciato con licenza <strong>GNU AGPLv3</strong>: chiunque può usarlo, studiarlo e migliorarlo mantenendo le stesse libertà per gli altri agricoltori.
            </p>
            <div className="flex flex-wrap items-center gap-4 pt-1 text-xs font-semibold">
              <a
                href="https://github.com/afalato/ForTerra"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[#E8CFA8] hover:underline"
              >
                <span>Codice sorgente su GitHub</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
              <a
                href="/app"
                onClick={(e) => onNavigateApp(e, '/app')}
                className="text-white hover:text-[#E8CFA8] transition-colors"
              >
                Apri l&apos;app
              </a>
              <a
                href="/app?mode=demo"
                onClick={(e) => onNavigateApp(e, '/app?mode=demo')}
                className="text-white hover:text-[#E8CFA8] transition-colors"
              >
                Azienda demo
              </a>
            </div>
          </div>

          {/* Disclaimer fitosanitario sobrio ma chiaro */}
          <div className="md:col-span-7 bg-[#1A3127] rounded-[12px] border border-white/10 p-4 sm:p-5 space-y-1.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#E8CFA8]">
              Avvertenza sull&apos;uso dei prodotti fitosanitari
            </h3>
            <p className="text-xs text-[#BFD5C8] leading-relaxed">
              I cataloghi prodotti, le dosi, i tempi di carenza e i cicli presenti nell&apos;app servono soltanto come promemoria di registrazione aziendale e non costituiscono prescrizioni agronomiche. Prima di ogni trattamento attenersi sempre all&apos;etichetta ministeriale del formulato impiegato.
            </p>
          </div>
        </div>

        {/* Sezione "Per curiosi": qui vive il gergo tecnico tolto dall'hero */}
        <div className="border-t border-white/10 pt-5">
          <button
            type="button"
            aria-expanded={mostraDettagliTecnici}
            onClick={() => setMostraDettagliTecnici((v) => !v)}
            className="inline-flex items-center gap-2 text-xs font-semibold text-[#BFD5C8] hover:text-white cursor-pointer transition-colors"
          >
            <span>Per curiosi: dettagli tecnici, archiviazione e fonti dati</span>
            {mostraDettagliTecnici ? (
              <ChevronUp className="w-3.5 h-3.5" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" />
            )}
          </button>

          {mostraDettagliTecnici && (
            <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs text-[#BFD5C8] bg-[#1A3127]/70 rounded-[12px] p-4 border border-white/10">
              <div className="space-y-1">
                <div className="font-semibold text-white">Archiviazione locale (IndexedDB)</div>
                <p className="leading-relaxed">
                  Il database gira nel browser tramite Dexie / IndexedDB con Service Worker PWA e pacchetto Android Capacitor; esportazione e ripristino avvengono in formato JSON.
                </p>
              </div>
              <div className="space-y-1">
                <div className="font-semibold text-white">Riferimenti normativi</div>
                <p className="leading-relaxed">
                  Supporto al registro dei trattamenti (D.Lgs. 150/2012 - PAN), verifica intervallo di sicurezza pre-raccolta (PHI) per coltura e monitoraggio rame metallo (Reg. UE 2018/1981, 4 kg/ha/anno).
                </p>
              </div>
              <div className="space-y-1">
                <div className="font-semibold text-white">Servizi di rete opzionali</div>
                <p className="leading-relaxed">
                  Previsioni meteorologiche e geocoding tramite Open-Meteo (CC BY 4.0); cartografia OpenStreetMap ed Esri World Imagery caricata solo su richiesta dell&apos;utente.
                </p>
              </div>
            </div>
          )}
        </div>

        <div className="border-t border-white/10 pt-5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-[#8FB39D]">
          <span>
            © {anno}{' '}
            <a
              href="https://it.linkedin.com/in/annibale-falato-05376b17a"
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#BFD5C8] hover:text-[#E8CFA8] hover:underline transition-colors"
            >
              Annibale Falato
            </a>{' '}
            · ForTerra v1.0.0 · Licenza GNU AGPL-3.0-or-later
          </span>
          <span>Meteo: Open-Meteo · Cartografia: OpenStreetMap &amp; Esri</span>
        </div>
      </div>
    </footer>
  );
};
