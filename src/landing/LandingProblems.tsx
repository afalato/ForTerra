// SPDX-License-Identifier: AGPL-3.0-or-later
import React from 'react';

const PROBLEMI = [
  {
    numero: '01',
    domanda: 'Posso trattare oggi?',
    risposta:
      'Controlli vento, temperatura e pioggia caduta dall’ultimo passaggio prima di agganciare l’atomizzatore, così eviti derive o trattamenti dilavati.',
  },
  {
    numero: '02',
    domanda: 'Quanta botte preparo?',
    risposta:
      'Scegli il campo e la capienza della botte: leggi subito quante botti piene, l’eventuale resto finale e i chili o litri precisi da versare.',
  },
  {
    numero: '03',
    domanda: 'Quanto costa l’impianto?',
    risposta:
      'Disegni il perimetro reale del terreno, imposti la distanza tra le file e ottieni il conto di piante, pali, fili, irrigazione e manodopera.',
  },
];

export const LandingProblems: React.FC = () => {
  return (
    <section className="bg-[#F7F6F2] border-b border-[#D8D4C8] py-14 sm:py-18">
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        <div className="grid grid-cols-1 md:grid-cols-3 md:grid-rows-[auto_auto_1fr] divide-y md:divide-y-0 md:divide-x divide-[#D8D4C8] md:-mx-6 lg:-mx-9">
          {PROBLEMI.map((item, idx) => (
            <div
              key={item.numero}
              className={`${
                idx === 0
                  ? 'pb-7 md:pb-0'
                  : idx === PROBLEMI.length - 1
                  ? 'pt-7 md:pt-0'
                  : 'py-7 md:py-0'
              } md:px-6 lg:px-9 md:row-span-3 md:grid md:grid-rows-subgrid space-y-2 md:space-y-0`}
            >
              <span className="font-display text-sm font-bold text-[#9E6822] tracking-wider block md:pb-2">
                {item.numero}
              </span>
              <h2 className="font-display text-2xl md:text-xl lg:text-[23px] font-semibold text-[#1C1917] leading-snug md:pb-3">
                &ldquo;{item.domanda}&rdquo;
              </h2>
              <p className="text-base text-[#57534E] leading-relaxed">{item.risposta}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
