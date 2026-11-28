// SPDX-License-Identifier: AGPL-3.0-or-later
import React, { useState, useCallback } from 'react';
import { Check, AlertCircle, Info, X } from 'lucide-react';
import { ToastContext, ToastOptions } from './toastContext';

interface ToastItem extends ToastOptions {
  id: string;
}

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const rimuoviToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const mostraToast = useCallback((options: ToastOptions | string) => {
    const opts: ToastOptions = typeof options === 'string' ? { messaggio: options } : options;
    const id = `${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const nuovo: ToastItem = {
      id,
      tipo: opts.tipo || 'success',
      durataMs: opts.durataMs || 4000,
      messaggio: opts.messaggio,
      azioneAnnulla: opts.azioneAnnulla,
      testoAnnulla: opts.testoAnnulla || 'Annulla'
    };

    setToasts((prev) => [...prev, nuovo]);

    setTimeout(() => {
      rimuoviToast(id);
    }, nuovo.durataMs);
  }, [rimuoviToast]);

  return (
    <ToastContext.Provider value={{ mostraToast }}>
      {children}
      <div className="fixed top-[calc(env(safe-area-inset-top,0px)+0.75rem)] sm:top-6 right-[max(1rem,env(safe-area-inset-right,0px))] left-[max(1rem,env(safe-area-inset-left,0px))] sm:left-auto sm:w-96 z-[100] flex flex-col gap-2 pointer-events-none">
        {toasts.map((t) => (
          <div
            key={t.id}
            className="pointer-events-auto bg-[#1C1917] text-white px-4 py-3 rounded-lg shadow-lg border border-stone-800 flex items-center justify-between gap-3 text-sm animate-fade-in"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              {t.tipo === 'success' && <Check className="w-4 h-4 text-[#8FB39D] shrink-0" strokeWidth={2.2} />}
              {t.tipo === 'warning' && <AlertCircle className="w-4 h-4 text-[#E8CFA8] shrink-0" strokeWidth={2} />}
              {t.tipo === 'error' && <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" strokeWidth={2} />}
              {t.tipo === 'info' && <Info className="w-4 h-4 text-stone-300 shrink-0" strokeWidth={2} />}
              <span className="text-stone-100 font-medium break-words leading-snug">{t.messaggio}</span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {t.azioneAnnulla && (
                <button
                  onClick={() => {
                    t.azioneAnnulla?.();
                    rimuoviToast(t.id);
                  }}
                  className="px-2 py-1 text-xs font-semibold bg-stone-800 hover:bg-stone-700 text-stone-200 rounded border border-stone-700 transition-colors cursor-pointer"
                >
                  {t.testoAnnulla}
                </button>
              )}
              <button
                onClick={() => rimuoviToast(t.id)}
                className="text-stone-400 hover:text-stone-200 p-1 cursor-pointer"
                aria-label="Chiudi"
              >
                <X className="w-3.5 h-3.5" strokeWidth={2} />
              </button>
            </div>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
};
