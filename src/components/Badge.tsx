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
  const baseClasses = 'inline-flex items-center font-medium rounded-md tabular-nums';
  const sizeClasses = size === 'sm' ? 'px-2 py-0.5 text-xs' : 'px-2.5 py-1 text-xs';

  const variantClasses = {
    sistema: 'bg-[#E7EFEA] text-[#244235] border border-[#BFD5C8]',
    oliva: 'bg-[#F7FEE7] text-[#4D7C0F] border border-[#D9F99D]',
    vigneto: 'bg-[#FFF1F2] text-[#881337] border border-[#FECDD3]',
    uliveto: 'bg-[#F7FEE7] text-[#4D7C0F] border border-[#D9F99D]',
    frutteto: 'bg-[#FFF7ED] text-[#C2410C] border border-[#FED7AA]',
    agrumeto: 'bg-[#FEFCE8] text-[#A16207] border border-[#FEF08A]',
    frutta_guscio: 'bg-[#F5F5F4] text-[#57534E] border border-[#D6D3D1]',
    terzi: 'bg-[#FFFBEB] text-[#B45309] border border-[#FDE68A]',
    meteo: 'bg-[#F0F9FF] text-[#0369A1] border border-[#BAE6FD]',
    difesa: 'bg-[#F0FDFA] text-[#0F766E] border border-[#99F6E4]',
    demo: 'bg-[#FEF3C7] text-[#92400E] border border-[#FDE68A]',
    success: 'bg-[#DCFCE7] text-[#166534] border border-[#BBF7D0]',
    warning: 'bg-[#FEF3C7] text-[#92400E] border border-[#FDE68A]',
    danger: 'bg-[#FEE2E2] text-[#991B1B] border border-[#FECACA]',
    info: 'bg-stone-100 text-stone-800 border border-stone-300',
    neutral: 'bg-stone-100 text-stone-700 border border-[#D6D3C9]',
  }[variant];

  return (
    <span className={`${baseClasses} ${sizeClasses} ${variantClasses} ${className}`}>
      {children}
    </span>
  );
};
