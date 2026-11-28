// SPDX-License-Identifier: AGPL-3.0-or-later
import React from 'react';
import { Check } from 'lucide-react';
import { LaptopMockup, PhoneMockup } from './DeviceMockups';

const BLOCCHI_ZIGZAG = [
  {
    id: 'oggi-botte',
    occhiello: 'Mattina in azienda',
    titolo: 'Apri Oggi, guardi il meteo dei campi e prepari la botte senza fare conti a mente.',
    testo:
      'Ogni appezzamento mostra fase della pianta, vento previsto e pioggia accumulata dall’ultimo trattamento. Con un tocco apri il calcolatore miscela per non sbagliare dosi sull’ultima mezza botte.',
    punti: [
      'Semaforo orario di trattabilità per ogni singolo terreno',
      'Avviso quando la pioggia supera la soglia di dilavamento del rame',
      'Divisione automatica tra botti piene e carico residuo',
    ],
    desktopShot: '/img/app/oggi-desktop',
    desktopAlt: 'Cruscotto Oggi di ForTerra con situazione meteo e campi',
    mobileShot: '/img/app/botte-mobile',
    mobileAlt: 'Calcolatore botte e preparazione miscela su telefono',
    urlLabel: 'forterra.it/app · Oggi',
  },
  {
    id: 'cad-impianti',
    occhiello: 'Nuovi impianti e preventivi',
    titolo: 'Tracci il campo sulla mappa, ruoti i filari e sai subito quanti pali e piante ordinare.',
    testo:
      'Che sia una vigna a spalliera, un uliveto intensivo o un meleto con rete antigrandine, disegni il poligono reale del terreno, togli strade e tare e invii l’elenco materiali direttamente alle spese del campo.',
    punti: [
      'Dodici schemi d’impianto pronti per sei colture arboree',
      'Listino materiali precaricato e modificabile riga per riga',
      'Stampa del piano di squadro e picchettamento in PDF',
    ],
    desktopShot: '/img/app/cad-desktop',
    desktopAlt: 'Progettista impianti su mappa satellitare in ForTerra con perimetro del vigneto e calcolo barbatelle',
    urlLabel: 'forterra.it/app · Progettista Impianto',
  },
  {
    id: 'quaderno-pan',
    occhiello: 'Difesa e magazzino',
    titolo: 'Il quaderno dei trattamenti ti avvisa prima di superare il rame o raccogliere presto.',
    testo:
      'Quando registri un passaggio in campo, ForTerra scala la quantità dal lotto in magazzino, tiene il conto del rame annuo per ettaro e controlla i giorni di carenza prima della vendemmia o della raccolta.',
    punti: [
      'Controllo automatico del tetto annuo di rame per ettaro',
      'Avviso se il tempo di carenza non è ancora trascorso',
      'Stampa del registro trattamenti in PDF pronto da firmare o archiviare',
    ],
    desktopShot: '/img/app/quaderno-desktop',
    desktopAlt: 'Registro trattamenti e quaderno di campagna in ForTerra',
    urlLabel: 'forterra.it/app · Quaderno & Difesa',
  },
  {
    id: 'conto-terzi-bilancio',
    occhiello: 'Squadre, clienti e conti',
    titolo: 'Segni le giornate delle squadre e vedi a colpo d’occhio chi deve saldare e quanto rende ogni campo.',
    testo:
      'Registri giornate intere, mezze giornate o lavori a ettaro sia sui tuoi terreni sia per conto terzi. A fine mese estrai il riepilogo per il cliente o controlli costi, ricavi e gasolio stimato di ogni appezzamento.',
    punti: [
      'Estratti conto per cliente con scelta delle voci da mostrare in stampa',
      'Foglio presenze mensile per singoli operatori e squadre',
      'Bilancio economico per terreno tra lavori, materiali, gasolio e raccolti',
    ],
    desktopShot: '/img/app/lavori-desktop',
    desktopAlt: 'Rendiconto lavorazioni e conto terzi in ForTerra',
    mobileShot: '/img/app/bilancio-mobile',
    mobileAlt: 'Bilancio economico del terreno Vigna Alta su smartphone',
    urlLabel: 'forterra.it/app · Rendiconti & Bilancio',
  },
];

const ALTRE_FUNZIONI = [
  {
    titolo: 'Curva gradi Babo e alcol potenziale',
    nota: 'Segui la maturazione dell’uva vigna per vigna prima di fissare la vendemmia.',
  },
  {
    titolo: 'Resa al frantoio e conferimenti',
    nota: 'Annota quintali moliti, litri d’olio, resa percentuale, casse e calibri della frutta.',
  },
  {
    titolo: 'Segnalazioni tra i filari',
    nota: 'Segna viti secche da rimpiazzare, ceppi malati o catture delle trappole con posizione GPS.',
  },
  {
    titolo: 'Prezziario lavorazioni tuo',
    nota: 'Adatta le tariffe a giornata, mezza giornata o ettaro per ciascun cliente.',
  },
  {
    titolo: 'Promemoria sul calendario',
    nota: 'Aggiungi i trattamenti programmati al calendario del telefono con un tocco.',
  },
  {
    titolo: 'Esportazioni aperte',
    nota: 'Scarica tabelle in CSV per il commercialista e stampe PDF pulite senza loghi invasivi.',
  },
];

export const LandingFeaturesZigZag: React.FC = () => {
  return (
    <section id="funzionalita" className="bg-white py-16 sm:py-22 border-b border-[#D8D4C8]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-18 sm:space-y-24">
        <div className="max-w-2xl space-y-3">
          <span className="text-xs font-bold uppercase tracking-widest text-[#9E6822]">
            Come ti aiuta in campo
          </span>
          <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#1C1917] tracking-tight leading-tight">
            Quattro strumenti pensati per chi passa la giornata tra trattore, capannone e filari.
          </h2>
        </div>

        <div className="space-y-18 sm:space-y-24">
          {BLOCCHI_ZIGZAG.map((blocco, index) => {
            const invertito = index % 2 === 1;

            return (
              <div
                key={blocco.id}
                className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center"
              >
                <div
                  className={`lg:col-span-5 space-y-4 ${
                    invertito ? 'lg:order-2' : 'lg:order-1'
                  }`}
                >
                  <span className="inline-block text-xs font-bold uppercase tracking-wider text-[#244235] bg-[#E7EFEA] px-2.5 py-1 rounded-md">
                    {blocco.occhiello}
                  </span>
                  <h3 className="font-display text-2xl sm:text-[28px] font-semibold text-[#1C1917] leading-snug">
                    {blocco.titolo}
                  </h3>
                  <p className="text-base text-[#57534E] leading-relaxed">{blocco.testo}</p>
                  <ul className="space-y-2.5 pt-1">
                    {blocco.punti.map((punto) => (
                      <li key={punto} className="flex items-start gap-2.5 text-sm sm:text-base text-[#1C1917]">
                        <span className="w-5 h-5 rounded-full bg-[#E7EFEA] text-[#244235] flex items-center justify-center shrink-0 mt-0.5">
                          <Check className="w-3 h-3" strokeWidth={2.6} />
                        </span>
                        <span>{punto}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div
                  className={`lg:col-span-7 relative ${
                    invertito ? 'lg:order-1' : 'lg:order-2'
                  }`}
                >
                  <LaptopMockup
                    basePath={blocco.desktopShot}
                    alt={blocco.desktopAlt}
                    urlLabel={blocco.urlLabel}
                  />
                  {blocco.mobileShot && blocco.mobileAlt && (
                    <div className="hidden sm:block absolute -bottom-7 -right-3 w-[165px] lg:w-[180px]">
                      <PhoneMockup
                        basePath={blocco.mobileShot}
                        alt={blocco.mobileAlt}
                        className="!w-full !rounded-[24px] !p-1.5"
                      />
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Altre voci in elenco compatto (senza griglia di card ripetitive) */}
        <div className="pt-8 border-t border-[#D8D4C8]">
          <h3 className="font-display text-xl sm:text-2xl font-semibold text-[#1C1917] mb-6">
            Incluso anche nel lavoro di tutti i giorni
          </h3>
          <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-5">
            {ALTRE_FUNZIONI.map((voce) => (
              <div key={voce.titolo} className="border-l-2 border-[#C98B3C] pl-3.5 space-y-0.5">
                <dt className="font-semibold text-base text-[#1C1917]">{voce.titolo}</dt>
                <dd className="text-sm text-[#57534E] leading-relaxed">{voce.nota}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </section>
  );
};
