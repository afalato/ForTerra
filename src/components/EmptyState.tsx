// SPDX-License-Identifier: AGPL-3.0-or-later
import React from 'react';

export type EmptyIllustrationKind =
  | 'terreni'
  | 'lavori'
  | 'trattamenti'
  | 'raccolti'
  | 'spese'
  | 'rilievi';

const ILLUSTRATION_SRC: Record<EmptyIllustrationKind, { src: string; alt: string }> = {
  terreni: {
    src: '/img/empty/nessun-terreno.svg',
    alt: 'Illustrazione filari e appezzamento vuoto',
  },
  lavori: {
    src: '/img/empty/nessun-lavoro.svg',
    alt: 'Illustrazione registro lavori vuoto',
  },
  trattamenti: {
    src: '/img/empty/nessun-trattamento.svg',
    alt: 'Illustrazione quaderno trattamenti in regola',
  },
  raccolti: {
    src: '/img/empty/nessun-raccolto.svg',
    alt: 'Illustrazione cassetta di raccolta vuota',
  },
  spese: {
    src: '/img/empty/nessuna-spesa.svg',
    alt: 'Illustrazione distinta spese vuota',
  },
  rilievi: {
    src: '/img/empty/nessun-rilievo.svg',
    alt: 'Illustrazione segnaposto di campo',
  },
};

interface EmptyStateProps {
  kind: EmptyIllustrationKind;
  title: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
  compact?: boolean;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  kind,
  title,
  description,
  actionLabel,
  onAction,
  compact = false,
}) => {
  const ill = ILLUSTRATION_SRC[kind];

  return (
    <div
      className={`bg-white rounded-[14px] border border-[#D8D4C8] text-center flex flex-col items-center justify-center ${
        compact ? 'p-5 space-y-2' : 'p-7 sm:p-9 space-y-3'
      }`}
    >
      <img
        src={ill.src}
        alt={ill.alt}
        width={compact ? 84 : 108}
        height={compact ? 67 : 86}
        loading="lazy"
        className={compact ? 'w-[84px] h-[67px] select-none' : 'w-[108px] h-[86px] select-none'}
      />
      <div className="space-y-1 max-w-md">
        <h3 className="font-display font-semibold text-base sm:text-lg text-[#1C1917]">
          {title}
        </h3>
        {description && (
          <p className="text-xs sm:text-sm text-[#57534E] leading-relaxed">{description}</p>
        )}
      </div>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-1 h-10 px-4 rounded-[10px] bg-[#244235] hover:bg-[#1A3127] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer shadow-2xs"
        >
          <span>{actionLabel}</span>
        </button>
      )}
    </div>
  );
};
