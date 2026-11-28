// SPDX-License-Identifier: AGPL-3.0-or-later
import React from 'react';
import { ResponsivePicture } from '../components/ResponsivePicture';

interface PhoneMockupProps {
  basePath: string;
  alt: string;
  priority?: boolean;
  className?: string;
}

export const PhoneMockup: React.FC<PhoneMockupProps> = ({
  basePath,
  alt,
  priority = false,
  className = '',
}) => {
  return (
    <div
      className={`relative mx-auto w-[240px] sm:w-[268px] rounded-[34px] bg-[#16261E] p-2.5 shadow-[0_24px_60px_-15px_rgba(10,22,17,0.55)] border border-white/15 ${className}`}
    >
      {/* Capsula auricolare sobria */}
      <div className="mx-auto mb-2 h-1 w-12 rounded-full bg-white/20" aria-hidden="true" />
      <div className="overflow-hidden rounded-[24px] bg-[#F7F6F2] border border-black/20">
        <ResponsivePicture
          basePath={basePath}
          alt={alt}
          width={375}
          height={844}
          sizes="(max-width: 640px) 240px, 268px"
          widths={[390, 640]}
          priority={priority}
          className="w-full h-auto block select-none"
        />
      </div>
    </div>
  );
};

interface LaptopMockupProps {
  basePath: string;
  alt: string;
  urlLabel?: string;
  className?: string;
}

export const LaptopMockup: React.FC<LaptopMockupProps> = ({
  basePath,
  alt,
  urlLabel = 'forterra.it/app',
  className = '',
}) => {
  return (
    <div
      className={`rounded-[16px] bg-gradient-to-br from-[#294B3C] via-[#244235] to-[#172B22] p-3 sm:p-5 shadow-[var(--ft-shadow-elevated)] border border-[#1A3127]/20 ${className}`}
    >
      <div className="overflow-hidden rounded-[11px] bg-white shadow-lg border border-black/15">
        {/* Barra finestra discreta */}
        <div className="h-7 px-3 bg-[#EFECE4] border-b border-[#D8D4C8] flex items-center justify-between">
          <div className="flex items-center gap-1.5" aria-hidden="true">
            <span className="w-2.5 h-2.5 rounded-full bg-[#C98B3C]/75" />
            <span className="w-2.5 h-2.5 rounded-full bg-[#8FB39D]" />
            <span className="w-2.5 h-2.5 rounded-full bg-[#244235]/60" />
          </div>
          <span className="text-[11px] font-medium text-[#57534E] tracking-tight">
            {urlLabel}
          </span>
          <span className="w-8" aria-hidden="true" />
        </div>

        <ResponsivePicture
          basePath={basePath}
          alt={alt}
          width={1425}
          height={900}
          sizes="(max-width: 1024px) 92vw, 560px"
          widths={[640, 1280]}
          className="w-full h-auto block select-none"
        />
      </div>
    </div>
  );
};
