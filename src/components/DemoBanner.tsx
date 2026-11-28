// SPDX-License-Identifier: AGPL-3.0-or-later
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
      <div className="bg-[#E7EFEA] border-b border-[#BFD5C8] px-4 py-2 text-[#244235] text-xs sm:text-sm text-center font-medium">
        Dati di prova rimossi. L&apos;archivio è pronto per i dati della tua azienda.
      </div>
    );
  }

  return (
    <>
      <div className="bg-[#FAF2E6] border-b border-[#E8CFA8] text-[#7C5018] pl-[max(1rem,env(safe-area-inset-left,0px))] pr-[max(1rem,env(safe-area-inset-right,0px))] py-1.5">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-2.5 text-xs">
          <div className="flex items-start sm:items-center gap-2 min-w-0">
            <Info className="w-3.5 h-3.5 shrink-0 text-[#9E6822] mt-0.5 sm:mt-0" strokeWidth={2} />
            <span className="font-medium leading-snug">
              Demo attiva: <strong>Tenuta Poggio al Sole</strong>
              <span className="hidden sm:inline">. Cataloghi e prezziario restano disponibili anche azzerando la demo.</span>
            </span>
          </div>
          <button
            type="button"
            onClick={() => setShowConfirm(true)}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-white hover:bg-[#F7F6F2] text-[#7C5018] border border-[#E8CFA8] rounded-md font-semibold transition-colors disabled:opacity-50 shrink-0 cursor-pointer"
          >
            <Trash2 className="w-3 h-3" strokeWidth={1.85} />
            <span>{loading ? 'Rimozione...' : 'Azzera demo'}</span>
          </button>
        </div>
      </div>

      <ConfirmDialog
        isOpen={showConfirm}
        onClose={() => setShowConfirm(false)}
        onConfirm={handleRimuovi}
        titolo="Azzera dati dimostrativi"
        messaggio="Verranno rimossi i terreni, lavori, trattamenti e collaboratori di esempio. Cataloghi e prezziario rimarranno pronti all'uso."
        testoConferma="Azzera ora"
        variante="danger"
      />
    </>
  );
};
