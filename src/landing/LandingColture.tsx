// SPDX-License-Identifier: AGPL-3.0-or-later
import React from 'react';
import { ArrowRight } from 'lucide-react';
import { getColturaVisualMeta } from '../utils/coltureMedia';

interface LandingColtureProps {
  onNavigateApp: (e: React.MouseEvent, target: string) => void;
}

const COLTURE_CARDS = [
  {
    id: 'vigneto',
    nome: 'Vigneto',
    riga: 'Spalliera, tendone o quinconce, con curva gradi Babo e conferimenti in cantina.',
  },
  {
    id: 'uliveto',
    nome: 'Uliveto',
    riga: 'Dal vaso tradizionale alla siepe meccanizzata, con molitura e resa in olio.',
  },
  {
    id: 'frutteto',
    nome: 'Frutteto',
    riga: 'Fusetto o vaso con pali alti, rete antigrandine, conto casse e calibri.',
  },
  {
    id: 'agrumeto',
    nome: 'Agrumeto',
    riga: 'Arancio, limone e clementine con sesti dedicati e impianto microjet in distinta.',
  },
  {
    id: 'frutta_guscio',
    nome: 'Frutta a guscio',
    riga: 'Nocciolo, mandorlo e noce con fasi fenologiche dedicate e rese annuali.',
  },
  {
    id: 'kiwi',
    nome: 'Kiwi',
    riga: 'Pergola e tendone rinforzati con fili ortogonali e quota piante impollinatrici.',
  },
];

export const LandingColture: React.FC<LandingColtureProps> = ({ onNavigateApp }) => {
  return (
    <section id="colture" className="bg-[#F7F6F2] py-12 sm:py-16 border-b border-[#D8D4C8]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-7">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-3">
          <div className="max-w-2xl space-y-1.5">
            <span className="text-xs font-bold uppercase tracking-widest text-[#9E6822]">
              Sei colture già pronte
            </span>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#1C1917] tracking-tight">
              Ogni coltura ha i suoi sesti, le sue fasi e i suoi materiali.
            </h2>
          </div>

          <a
            href="/app?mode=demo"
            onClick={(e) => onNavigateApp(e, '/app?mode=demo')}
            className="text-sm font-semibold text-[#244235] hover:text-[#1A3127] inline-flex items-center gap-1.5 shrink-0 group"
          >
            <span>Vedi gli appezzamenti nella demo</span>
            <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
          </a>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-4">
          {COLTURE_CARDS.map((colt) => {
            const meta = getColturaVisualMeta(colt.id);
            const Icon = meta.Icon;
            return (
              <article
                key={colt.id}
                className={`bg-white rounded-[12px] border border-[#D8D4C8] border-l-4 ${meta.accentBorderClass} p-4 shadow-[var(--ft-shadow-card)] flex items-start gap-3.5`}
              >
                <div
                  className={`w-10 h-10 rounded-[10px] border flex items-center justify-center shrink-0 ${meta.iconBgClass}`}
                >
                  <Icon className="w-5 h-5" />
                </div>
                <div className="space-y-1 min-w-0">
                  <h3 className="font-display text-lg font-semibold text-[#1C1917] leading-tight">
                    {colt.nome}
                  </h3>
                  <p className="text-xs sm:text-sm text-[#57534E] leading-relaxed">{colt.riga}</p>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
};
