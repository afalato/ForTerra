// SPDX-License-Identifier: AGPL-3.0-or-later
import React from 'react';

interface BadgeProps {
  children: React.ReactNode;
  variant?:
    | 'sistema'
    | 'demo'
    | 'success'
    | 'warning'
    | 'danger'
    | 'info'
    | 'neutral'
    | 'oliva'
    | 'vigneto'
    | 'uliveto'
    | 'frutteto'
    | 'agrumeto'
    | 'frutta_guscio'
    | 'terzi'
    | 'meteo'
    | 'difesa';
  size?: 'sm' | 'md';
  className?: string;
}

export const Badge: React.FC<BadgeProps> = ({
  children,
  variant = 'neutral',
  size = 'sm',
  className = '',
}) => {
  const baseClasses = 'inline-flex items-center font-semibold rounded-md tabular-nums';
  const sizeClasses = size === 'sm' ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs';

  const variantClasses = {
    sistema: 'bg-[#E7EFEA] text-[#244235] border border-[#BFD5C8]',
    oliva: 'bg-[#E7EFEA] text-[#244235] border border-[#BFD5C8]',
    vigneto: 'bg-[#F7ECEF] text-[#6B2D3A] border border-[#E2C2CA]',
    uliveto: 'bg-[#E7EFEA] text-[#244235] border border-[#BFD5C8]',
    frutteto: 'bg-[#FAF2E6] text-[#9E6822] border border-[#E8CFA8]',
    agrumeto: 'bg-[#FAF2E6] text-[#7C5018] border border-[#E8CFA8]',
    frutta_guscio: 'bg-[#F4EFEA] text-[#6E4D2F] border border-[#DFD2C3]',
    terzi: 'bg-[#FAF2E6] text-[#9E6822] border border-[#E8CFA8]',
    meteo: 'bg-[#F0F6FA] text-[#1E567A] border border-[#C6DCEB]',
    difesa: 'bg-[#E7EFEA] text-[#244235] border border-[#BFD5C8]',
    demo: 'bg-[#FAF2E6] text-[#9E6822] border border-[#E8CFA8]',
    success: 'bg-[#E7EFEA] text-[#1B4D35] border border-[#B7D7C4]',
    warning: 'bg-[#FAF2E6] text-[#7C5018] border border-[#E8CFA8]',
    danger: 'bg-[#FCEAEA] text-[#991B1B] border border-[#F5C2C2]',
    info: 'bg-[#F7F6F2] text-[#1C1917] border border-[#D8D4C8]',
    neutral: 'bg-[#F7F6F2] text-[#57534E] border border-[#D8D4C8]',
  }[variant];

  return (
    <span className={`${baseClasses} ${sizeClasses} ${variantClasses} ${className}`}>
      {children}
    </span>
  );
};
