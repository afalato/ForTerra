// SPDX-License-Identifier: AGPL-3.0-or-later
import React, { useEffect } from 'react';
import { X } from 'lucide-react';

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  maxWidth?: 'sm' | 'md' | 'lg' | 'xl' | '2xl';
}

let openModalsCount = 0;

export const Modal: React.FC<ModalProps> = ({
  isOpen,
  onClose,
  title,
  children,
  maxWidth = 'lg'
}) => {
  useEffect(() => {
    if (!isOpen) return;

    openModalsCount++;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);

    return () => {
      openModalsCount = Math.max(0, openModalsCount - 1);
      if (openModalsCount === 0) {
        document.body.style.overflow = '';
      }
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const maxWidthClasses = {
    sm: 'max-w-sm',
    md: 'max-w-md',
    lg: 'max-w-lg',
    xl: 'max-w-xl',
    '2xl': 'max-w-2xl'
  }[maxWidth];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="fixed inset-0 z-50 overflow-hidden overscroll-none bg-[#1C1917]/55 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4 pt-[max(0.75rem,env(safe-area-inset-top,0px))] pl-[env(safe-area-inset-left,0px)] pr-[env(safe-area-inset-right,0px)]"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        className={`relative bg-white rounded-t-[20px] sm:rounded-[14px] shadow-[var(--ft-shadow-elevated)] w-full ${maxWidthClasses} max-h-[calc(100dvh-max(0.75rem,env(safe-area-inset-top,0px)))] sm:max-h-[88dvh] flex flex-col overflow-hidden border-t sm:border border-[#D8D4C8] z-10 animate-fade-in`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="shrink-0 border-b border-[#D8D4C8] bg-[#F7F6F2]">
          <div className="w-10 h-1 rounded-full bg-[#D8D4C8] mx-auto mt-2 sm:hidden" aria-hidden="true" />
          <div className="flex items-center justify-between gap-3 px-4 sm:px-5 py-3 sm:py-3.5">
            <h3 className="font-display text-base sm:text-lg font-semibold text-[#1C1917] leading-snug line-clamp-2">
              {title}
            </h3>
            <button
              type="button"
              onClick={onClose}
              className="w-10 h-10 shrink-0 inline-flex items-center justify-center rounded-[10px] text-[#57534E] hover:text-[#1C1917] hover:bg-[#EFECE4] transition-colors cursor-pointer"
              aria-label="Chiudi"
            >
              <X className="w-4.5 h-4.5" strokeWidth={2} />
            </button>
          </div>
        </div>
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain [-webkit-overflow-scrolling:touch] touch-pan-y p-4 sm:p-5 pb-[max(1.25rem,calc(env(safe-area-inset-bottom,0px)+1rem))]">
          {children}
        </div>
      </div>
    </div>
  );
};
