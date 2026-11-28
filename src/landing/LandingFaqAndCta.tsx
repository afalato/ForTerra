// SPDX-License-Identifier: AGPL-3.0-or-later
import React, { useState } from 'react';
import { ArrowRight, ChevronDown, ChevronUp } from 'lucide-react';
import { ResponsivePicture } from '../components/ResponsivePicture';

interface LandingFaqAndCtaProps {
  onNavigateApp: (e: React.MouseEvent, target: string) => void;
}

const FAQ_ESSENZIALI = [
  {
    domanda: 'Dove vengono salvati i dati della mia azienda?',
    risposta:
      'Restano nella memoria del telefono o del computer che stai usando. Non vengono caricati su server esterni: ti consigliamo di scaricare periodicamente il file di backup dalla sezione Gestione → Azienda.',
  },
  {
    domanda: 'Funziona davvero nei campi dove non prende internet?',
    risposta:
      'Sì. Una volta aperta l’app almeno una volta con connessione, puoi registrare lavori, trattamenti, raccolti, disegnare impianti e stampare PDF anche in modalità aereo.',
  },
  {
    domanda: 'Posso cambiare i prezzi dei materiali e delle lavorazioni?',
    risposta:
      'Certo. Sia il listino materiali per i nuovi impianti (pali, barbatelle, fili, reti, irrigazione) sia il prezziario delle lavorazioni sono modificabili riga per riga o con adeguamento percentuale.',
  },
  {
    domanda: 'Sostituisce il consulente agronomico o l’etichetta del fitofarmaco?',
    risposta:
      'No. ForTerra è un registro aziendale di supporto: prima di ogni trattamento devi sempre verificare l’etichetta ministeriale del formulato e i bollettini fitosanitari della tua zona.',
  },
  {
    domanda: 'Quanto costa usarla?',
    risposta:
      'È gratuita e rilasciata come software libero. Non ci sono piani a pagamento, limiti sul numero di ettari né pubblicità.',
  },
];

export const LandingFaqAndCta: React.FC<LandingFaqAndCtaProps> = ({ onNavigateApp }) => {
  const [aperta, setAperta] = useState<number | null>(0);

  return (
    <>
      {/* FAQ essenziale a 5 domande */}
      <section id="faq" className="bg-[#F7F6F2] py-16 sm:py-20">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 space-y-8">
          <div className="space-y-2">
            <span className="text-xs font-bold uppercase tracking-widest text-[#9E6822]">
              Domande frequenti
            </span>
            <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#1C1917] tracking-tight">
              Tutto chiaro prima di iniziare.
            </h2>
          </div>

          <div className="divide-y divide-[#D8D4C8] border-y border-[#D8D4C8]">
            {FAQ_ESSENZIALI.map((item, idx) => {
              const isOpen = aperta === idx;
              return (
                <div key={item.domanda} className="py-4">
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setAperta(isOpen ? null : idx)}
                    className="w-full text-left flex items-center justify-between gap-4 font-display text-lg sm:text-xl font-semibold text-[#1C1917] hover:text-[#244235] transition-colors cursor-pointer py-1"
                  >
                    <span>{item.domanda}</span>
                    {isOpen ? (
                      <ChevronUp className="w-5 h-5 text-[#57534E] shrink-0" />
                    ) : (
                      <ChevronDown className="w-5 h-5 text-[#57534E] shrink-0" />
                    )}
                  </button>
                  {isOpen && (
                    <p className="pt-2.5 pr-6 text-sm sm:text-base text-[#57534E] leading-relaxed">
                      {item.risposta}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* CTA Finale su fotografia con luce radente */}
      <section className="relative overflow-hidden bg-[#1A3127] text-white py-18 sm:py-24">
        <div className="absolute inset-0">
          <ResponsivePicture
            basePath="/img/hero/cta-finale"
            alt="Grappoli d'uva nera matura illuminati da luce dorata radente sul tralcio"
            width={1920}
            height={1080}
            sizes="100vw"
            className="w-full h-full object-cover object-center"
            pictureClassName="block w-full h-full"
          />
          <div
            className="absolute inset-0 bg-gradient-to-r from-[#13241C]/92 via-[#13241C]/78 to-[#13241C]/35"
            aria-hidden="true"
          />
        </div>

        <div className="relative max-w-6xl mx-auto px-4 sm:px-6">
          <div className="max-w-xl space-y-5">
            <h2 className="font-display text-3xl sm:text-4xl lg:text-[42px] font-semibold text-[#F7F6F2] leading-tight">
              Portala in campo alla prossima uscita.
            </h2>
            <p className="text-base sm:text-lg text-[#E7EFEA]/90 leading-relaxed">
              Puoi partire con un archivio pulito per la tua azienda oppure guardare subito un’annata già compilata nella tenuta dimostrativa.
            </p>
            <div className="flex flex-wrap items-center gap-3.5 pt-1">
              <a
                href="/app"
                onClick={(e) => onNavigateApp(e, '/app')}
                className="h-12 px-6 rounded-[10px] bg-[#C98B3C] hover:bg-[#B87B2E] text-[#1C1917] text-base font-bold inline-flex items-center gap-2 shadow-md transition-colors"
              >
                <span>Apri l&apos;app</span>
                <ArrowRight className="w-4 h-4" />
              </a>

              <a
                href="/app?mode=demo"
                onClick={(e) => onNavigateApp(e, '/app?mode=demo')}
                className="h-12 px-6 rounded-[10px] bg-white/12 hover:bg-white/20 backdrop-blur-xs border border-white/30 text-white text-base font-semibold inline-flex items-center gap-2 transition-colors"
              >
                <span>Prova la demo</span>
              </a>
            </div>
          </div>
        </div>
      </section>
    </>
  );
};
