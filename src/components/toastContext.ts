// SPDX-License-Identifier: AGPL-3.0-or-later
import { createContext, useContext } from 'react';

export interface ToastOptions {
  messaggio: string;
  tipo?: 'success' | 'warning' | 'error' | 'info';
  durataMs?: number;
  azioneAnnulla?: () => void;
  testoAnnulla?: string;
}

export interface ToastContextType {
  mostraToast: (options: ToastOptions | string) => void;
}

export const ToastContext = createContext<ToastContextType | null>(null);

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error('useToast deve essere usato dentro ToastProvider');
  }
  return context;
}
