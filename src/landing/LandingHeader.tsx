// SPDX-License-Identifier: AGPL-3.0-or-later
import React from 'react';
import { ArrowRight } from 'lucide-react';

interface LandingHeaderProps {
  onNavigateApp: (e: React.MouseEvent, target: string) => void;
}

export const LandingHeader: React.FC<LandingHeaderProps> = ({ onNavigateApp }) => {
  return (
    <header className="sticky top-0 z-40 bg-[#F7F6F2]/95 backdrop-blur-md border-b border-[#D8D4C8] pt-[env(safe-area-inset-top,0px)] pl-[env(safe-area-inset-left,0px)] pr-[env(safe-area-inset-right,0px)]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        <a href="/" className="flex items-center gap-2.5 shrink-0 group">
          <img
            src="/favicon.svg"
            alt="Marchio ForTerra"
            width={36}
            height={36}
            className="w-9 h-9 rounded-[10px] shadow-2xs group-hover:scale-[1.02] transition-transform"
          />
          <span className="font-display font-bold text-xl tracking-tight text-[#1C1917]">
            ForTerra
          </span>
        </a>

        <nav
          aria-label="Sezioni principali"
          className="hidden md:flex items-center gap-8 text-sm font-medium text-[#57534E]"
        >
          <a href="#funzionalita" className="hover:text-[#244235] transition-colors">
            Funzionalità
          </a>
          <a href="#colture" className="hover:text-[#244235] transition-colors">
            Colture
          </a>
          <a href="#offline" className="hover:text-[#244235] transition-colors">
            Senza internet
          </a>
        </nav>

        <div className="flex items-center gap-2.5">
          <a
            href="/app?mode=demo"
            onClick={(e) => onNavigateApp(e, '/app?mode=demo')}
            className="hidden sm:inline-flex h-9 px-3.5 rounded-[9px] border border-[#D8D4C8] bg-white hover:bg-[#EFECE4] text-[#1C1917] text-xs sm:text-sm font-semibold items-center transition-colors"
          >
            Prova la demo
          </a>
          <a
            href="/app"
            onClick={(e) => onNavigateApp(e, '/app')}
            className="h-9 px-4 rounded-[9px] bg-[#244235] hover:bg-[#1A3127] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 shadow-2xs transition-colors"
          >
            <span>Apri l&apos;app</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>
    </header>
  );
};
