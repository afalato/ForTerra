// SPDX-License-Identifier: AGPL-3.0-or-later
import React, { useState } from 'react';
import { Modal } from './Modal';

interface ConfirmDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void | Promise<void>;
  titolo: string;
  messaggio: string;
  testoConferma?: string;
  testoAnnulla?: string;
  variante?: 'danger' | 'oliva' | 'neutral';
}

export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  isOpen,
  onClose,
  onConfirm,
  titolo,
  messaggio,
  testoConferma = 'Conferma',
  testoAnnulla = 'Annulla',
  variante = 'danger'
}) => {
  const [inCorso, setInCorso] = useState(false);

  if (!isOpen) return null;

  const btnConfirmClasses = {
    danger: 'bg-[#991B1B] hover:bg-[#7F1D1D] text-white',
    oliva: 'bg-[#244235] hover:bg-[#1B3328] text-white',
    neutral: 'bg-stone-800 hover:bg-stone-900 text-white'
  }[variante];

  const handleConfirm = async () => {
    try {
      setInCorso(true);
      await Promise.resolve(onConfirm());
      onClose();
    } catch (err) {
      console.error('Errore durante la conferma:', err);
    } finally {
      setInCorso(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={inCorso ? () => {} : onClose} title={titolo} maxWidth="sm">
      <div className="space-y-4">
        <p className="text-sm text-stone-700 leading-relaxed">{messaggio}</p>
        <div className="flex items-center justify-end gap-3 pt-3 border-t border-stone-200">
          <button
            type="button"
            disabled={inCorso}
            onClick={onClose}
            className="min-h-[44px] px-4 text-sm font-medium text-stone-700 bg-stone-100 hover:bg-stone-200 rounded-lg transition-colors disabled:opacity-50 cursor-pointer"
          >
            {testoAnnulla}
          </button>
          <button
            type="button"
            disabled={inCorso}
            onClick={handleConfirm}
            className={`min-h-[44px] px-5 text-sm font-semibold rounded-lg transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 ${btnConfirmClasses}`}
          >
            {inCorso && (
              <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin shrink-0" />
            )}
            <span>{inCorso ? 'Operazione in corso...' : testoConferma}</span>
          </button>
        </div>
      </div>
    </Modal>
  );
};
