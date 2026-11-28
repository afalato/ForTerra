// SPDX-License-Identifier: AGPL-3.0-or-later
import React, { useState } from 'react';
import { ArrowRight, Building2, Eye } from 'lucide-react';

interface WelcomeModalProps {
  onIniziaAzienda: (nomeAzienda: string) => Promise<void>;
  onIniziaDemo: () => Promise<void>;
}

export const WelcomeModal: React.FC<WelcomeModalProps> = ({
  onIniziaAzienda,
  onIniziaDemo,
}) => {
  const [nomeAzienda, setNomeAzienda] = useState('');
  const [caricando, setCaricando] = useState(false);

  const handleIniziaAzienda = async (e: React.FormEvent) => {
    e.preventDefault();
    setCaricando(true);
    try {
      await onIniziaAzienda(nomeAzienda.trim() || 'Mia Azienda Agricola');
    } finally {
      setCaricando(false);
    }
  };

  const handleDemo = async () => {
    setCaricando(true);
    try {
      await onIniziaDemo();
    } finally {
      setCaricando(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-[#1C1917]/65 backdrop-blur-xs z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 pt-[max(0.75rem,env(safe-area-inset-top,0px))] pl-[env(safe-area-inset-left,0px)] pr-[env(safe-area-inset-right,0px)] overflow-hidden overscroll-none">
      <div className="bg-white rounded-t-[20px] sm:rounded-[16px] max-w-lg w-full max-h-[calc(100dvh-max(0.75rem,env(safe-area-inset-top,0px)))] sm:max-h-[92dvh] flex flex-col border-t sm:border border-[#D8D4C8] shadow-[var(--ft-shadow-elevated)] overflow-hidden animate-fade-in">
        {/* Intestazione con logo rifinito e accento ocra */}
        <div className="bg-[#244235] text-[#F7F6F2] p-5 sm:p-7 text-center relative overflow-hidden shrink-0 border-b-4 border-[#C98B3C]">
          <img
            src="/favicon.svg"
            alt="Logo ForTerra"
            width={60}
            height={60}
            className="w-14 h-14 sm:w-15 sm:h-15 rounded-2xl mx-auto mb-3 shadow-md border border-white/15"
          />

          <h1 className="font-display text-2xl sm:text-[26px] font-semibold tracking-tight text-white">
            Benvenuto in ForTerra
          </h1>
          <p className="text-xs sm:text-sm text-[#E7EFEA]/90 mt-1.5 max-w-sm mx-auto leading-relaxed">
            Il quaderno di campagna e progettista d&apos;impianti che lavora anche senza rete.
          </p>
        </div>

        {/* Scelta iniziale */}
        <div className="p-5 sm:p-7 pb-[max(1.5rem,calc(env(safe-area-inset-bottom,0px)+1rem))] space-y-5 overflow-y-auto overscroll-contain [-webkit-overflow-scrolling:touch] touch-pan-y flex-1 min-h-0 bg-[#F7F6F2]/40">
          <form onSubmit={handleIniziaAzienda} className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-[#1C1917] uppercase tracking-wide block">
                Nome della tua azienda agricola
              </label>
              <input
                type="text"
                placeholder="es. Azienda Agricola Valdarno"
                value={nomeAzienda}
                onChange={(e) => setNomeAzienda(e.target.value)}
                disabled={caricando}
                className="w-full h-12 px-3.5 bg-white border border-[#D8D4C8] rounded-[10px] text-sm font-semibold text-[#1C1917] focus:border-[#244235] focus:ring-2 focus:ring-[#244235]/20 transition-all placeholder:text-stone-400 placeholder:font-normal"
              />
              <p className="text-[11px] text-[#57534E]">
                Potrai aggiungere P.IVA, sede e patentino in seguito. I dati restano sul tuo dispositivo.
              </p>
            </div>

            <button
              type="submit"
              disabled={caricando}
              className="w-full h-12 rounded-[10px] bg-[#244235] hover:bg-[#1A3127] text-white font-semibold text-sm shadow-xs transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <Building2 className="w-4 h-4 text-[#E8CFA8]" />
              <span>Inizia con la mia azienda</span>
              <ArrowRight className="w-4 h-4 ml-0.5" />
            </button>
          </form>

          <div className="relative flex items-center justify-center">
            <div className="border-t border-[#D8D4C8] w-full" />
            <span className="bg-white px-3 text-[11px] font-semibold text-[#57534E] uppercase tracking-wider shrink-0">
              oppure prova subito
            </span>
          </div>

          <button
            type="button"
            onClick={handleDemo}
            disabled={caricando}
            className="w-full h-12 rounded-[10px] border border-[#E8CFA8] bg-[#FAF2E6] hover:bg-[#F5E6D0] text-[#7C5018] font-semibold text-sm transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
          >
            <Eye className="w-4 h-4 text-[#9E6822]" />
            <span>Apri la demo Tenuta Poggio al Sole</span>
          </button>
        </div>
      </div>
    </div>
  );
};
