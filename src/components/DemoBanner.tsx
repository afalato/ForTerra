import React, { useState } from 'react';
import { Trash2, Info } from 'lucide-react';
import { rimuoviAziendaDemo } from '../db/seed';
import { ConfirmDialog } from './ConfirmDialog';

interface DemoBannerProps {
  onDemoRemoved?: () => void;
}

export const DemoBanner: React.FC<DemoBannerProps> = ({ onDemoRemoved }) => {
  const [loading, setLoading] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [removed, setRemoved] = useState(false);

  const handleRimuovi = async () => {
    setLoading(true);
    try {
      await rimuoviAziendaDemo();
      setRemoved(true);
      setTimeout(() => {
        if (onDemoRemoved) onDemoRemoved();
      }, 400);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  if (removed) {
    return (
      <div className="bg-[#DCFCE7] border-b border-[#BBF7D0] px-4 py-2 text-[#166534] text-xs sm:text-sm text-center font-medium">
        Dati di prova rimossi. Il database è ora vuoto e pronto per l'inserimento.
      </div>
    );
  }

  return (
    <>
      <div className="bg-[#FEF3C7] border-b border-[#FDE68A] text-[#92400E] px-4 py-2">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-xs sm:text-sm">
          <div className="flex items-center gap-2">
            <Info className="w-4 h-4 shrink-0 text-[#92400E]" strokeWidth={1.75} />
            <span className="font-medium">
              Dati di esempio attivi. I cataloghi e il prezziario rimangono intatti anche azzerando l'azienda demo.
            </span>
          </div>
          <button
            onClick={() => setShowConfirm(true)}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-1 bg-white hover:bg-stone-50 text-[#92400E] border border-[#FDE68A] rounded-md font-semibold transition-colors disabled:opacity-50 shrink-0 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
            <span>{loading ? 'Rimozione in corso...' : 'Azzera dati demo'}</span>
          </button>
        </div>
      </div>

      <ConfirmDialog
        isOpen={showConfirm}
        onClose={() => setShowConfirm(false)}
        onConfirm={handleRimuovi}
        titolo="Azzera dati demo"
        messaggio="Verranno rimossi tutti i terreni, lavori, trattamenti e persone di esempio. I cataloghi di sistema e il prezziario rimarranno intatti."
        testoConferma="Azzera ora"
        variante="danger"
      />
    </>
  );
};
