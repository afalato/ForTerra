import React, { useState } from 'react';
import { Leaf, ArrowRight, Building2, Eye } from 'lucide-react';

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
    <div className="fixed inset-0 bg-stone-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl max-w-lg w-full max-h-[92dvh] flex flex-col border border-[#D6D3C9] shadow-2xl overflow-hidden animate-fade-in my-auto">
        {/* Banner superiore verde bosco */}
        <div className="bg-[#1E3F30] text-white p-6 sm:p-7 text-center relative overflow-hidden shrink-0">
          <div className="absolute -top-12 -right-12 w-40 h-40 rounded-full bg-emerald-500/10 blur-2xl pointer-events-none" />
          
          <div className="w-14 h-14 rounded-2xl bg-[#2D5A45] border border-white/15 text-white flex items-center justify-center mx-auto mb-3 shadow-md">
            <Leaf className="w-8 h-8 text-emerald-300" />
          </div>

          <h1 className="text-2xl font-extrabold tracking-tight">Benvenuto in ForTerra v2.0</h1>
          <p className="text-xs sm:text-sm text-emerald-100/80 mt-1 max-w-sm mx-auto">
            Il registro agronomico offline per vigneti, uliveti e conto terzi.
          </p>
        </div>

        {/* Contenuto e Scelta Iniziale */}
        <div className="p-6 sm:p-7 space-y-6 overflow-y-auto flex-1 min-h-0">
          <form onSubmit={handleIniziaAzienda} className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-stone-700 uppercase tracking-wide block">
                Nome della tua azienda agricola
              </label>
              <div className="relative">
                <input
                  type="text"
                  placeholder="es. Azienda Agricola Valdarno"
                  value={nomeAzienda}
                  onChange={(e) => setNomeAzienda(e.target.value)}
                  disabled={caricando}
                  className="w-full h-12 px-3.5 bg-stone-50 border border-stone-300 rounded-xl text-sm font-semibold text-stone-900 focus:bg-white focus:border-[#1E3F30] focus:ring-2 focus:ring-[#1E3F30]/20 transition-all placeholder:text-stone-400 placeholder:font-normal"
                />
              </div>
              <p className="text-[11px] text-stone-500">
                Potrai aggiungere altri dettagli (P.IVA, sede, patentino) in qualsiasi momento.
              </p>
            </div>

            <button
              type="submit"
              disabled={caricando}
              className="w-full h-12 rounded-xl bg-[#1E3F30] hover:bg-[#142A20] text-white font-bold text-sm shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <Building2 className="w-4 h-4 text-emerald-300" />
              <span>Inizia con la mia azienda</span>
              <ArrowRight className="w-4 h-4 ml-1" />
            </button>
          </form>

          <div className="relative flex items-center justify-center">
            <div className="border-t border-stone-200 w-full" />
            <span className="bg-white px-3 text-[11px] font-semibold text-stone-400 uppercase tracking-wider shrink-0">
              oppure per provare subito
            </span>
          </div>

          <button
            type="button"
            onClick={handleDemo}
            disabled={caricando}
            className="w-full h-12 rounded-xl border-2 border-dashed border-[#B45309]/40 bg-[#FFFBEB]/60 hover:bg-[#FFFBEB] text-[#B45309] font-bold text-sm transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
          >
            <Eye className="w-4 h-4" />
            <span>Esplora con dati dimostrativi (Tenuta Poggio al Sole)</span>
          </button>
        </div>
      </div>
    </div>
  );
};
