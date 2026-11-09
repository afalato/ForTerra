import React, { createContext, useContext, useState, useCallback } from 'react';
import { Check, AlertCircle, Info, X } from 'lucide-react';

export interface ToastOptions {
  messaggio: string;
  tipo?: 'success' | 'warning' | 'error' | 'info';
  durataMs?: number;
  azioneAnnulla?: () => void;
  testoAnnulla?: string;
}

interface ToastItem extends ToastOptions {
  id: string;
}

interface ToastContextType {
  mostraToast: (options: ToastOptions | string) => void;
}

const ToastContext = createContext<ToastContextType | null>(null);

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
      <div className="fixed top-4 sm:top-6 right-4 left-4 sm:left-auto sm:w-96 z-50 flex flex-col gap-2 pointer-events-none">
        {toasts.map((t) => (
          <div
            key={t.id}
            className="pointer-events-auto bg-[#1C1917] text-white px-4 py-3 rounded-lg shadow-lg border border-stone-800 flex items-center justify-between gap-3 text-sm animate-fade-in"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              {t.tipo === 'success' && <Check className="w-4 h-4 text-emerald-400 shrink-0" strokeWidth={2} />}
              {t.tipo === 'warning' && <AlertCircle className="w-4 h-4 text-amber-400 shrink-0" strokeWidth={2} />}
              {t.tipo === 'error' && <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" strokeWidth={2} />}
              {t.tipo === 'info' && <Info className="w-4 h-4 text-stone-300 shrink-0" strokeWidth={2} />}
              <span className="truncate text-stone-100 font-medium">{t.messaggio}</span>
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

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error('useToast deve essere usato dentro ToastProvider');
  }
  return context;
}
