// SPDX-License-Identifier: AGPL-3.0-or-later
import React from 'react';
import { ArrowRight } from 'lucide-react';
import { ResponsivePicture } from '../components/ResponsivePicture';
import { PhoneMockup } from './DeviceMockups';

interface LandingHeroProps {
  onNavigateApp: (e: React.MouseEvent, target: string) => void;
}

export const LandingHero: React.FC<LandingHeroProps> = ({ onNavigateApp }) => {
  return (
    <section className="relative overflow-hidden bg-[#1A3127] text-white">
      {/* Fotografia documentaria a tutta larghezza */}
      <div className="absolute inset-0">
        <ResponsivePicture
          basePath="/img/hero/hero-filari"
          alt="Filari di vigneto sulle colline italiane al tramonto con pali in legno e luce dorata"
          width={1920}
          height={1080}
          sizes="100vw"
          priority
          className="w-full h-full object-cover object-center"
          pictureClassName="block w-full h-full"
        />
        {/* Gradiente asimmetrico per contrasto pieno del testo a sinistra lasciando respirare la foto a destra */}
        <div
          className="absolute inset-0 bg-gradient-to-r from-[#13241C]/92 via-[#182D23]/80 to-[#182D23]/40"
          aria-hidden="true"
        />
        <div
          className="absolute inset-0 bg-gradient-to-t from-[#13241C]/85 via-transparent to-[#13241C]/25"
          aria-hidden="true"
        />
      </div>

      <div className="relative max-w-6xl mx-auto px-4 sm:px-6 pt-12 pb-14 sm:pt-18 sm:pb-20 lg:py-22">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-8 items-center">
          {/* Colonna testo essenziale orientata al beneficio */}
          <div className="lg:col-span-7 space-y-6">
            <h1 className="font-display text-3xl sm:text-5xl lg:text-[54px] font-semibold tracking-tight text-[#F7F6F2] leading-[1.08]">
              Il quaderno di campagna{' '}
              <span className="text-[#E8CFA8]">che si compila mentre lavori.</span>
            </h1>

            <div className="space-y-2 max-w-xl">
              <p className="text-lg sm:text-xl font-semibold text-white">
                Gratis, funziona anche senza internet.
              </p>
              <p className="text-base text-[#E7EFEA]/90 leading-relaxed">
                Segna trattamenti, giornate delle squadre, spese e nuovi impianti tra i filari di vigna, ulivo e frutteto. Tutto resta salvato sul tuo telefono o computer.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3.5 pt-2">
              <a
                href="/app"
                onClick={(e) => onNavigateApp(e, '/app')}
                className="h-12 px-6 rounded-[10px] bg-[#C98B3C] hover:bg-[#B87B2E] text-[#1C1917] text-base font-bold inline-flex items-center gap-2 shadow-md transition-colors"
              >
                <span>Apri l&apos;app</span>
                <ArrowRight className="w-4 h-4" />
              </a>

              <a
                href="/app?mode=demo"
                onClick={(e) => onNavigateApp(e, '/app?mode=demo')}
                className="h-12 px-6 rounded-[10px] bg-white/12 hover:bg-white/20 backdrop-blur-xs border border-white/30 text-white text-base font-semibold inline-flex items-center gap-2 transition-colors"
              >
                <span>Prova la demo</span>
              </a>
            </div>
          </div>

          {/* Colonna destra: mockup reale dell'app su sfondo sfumato verde */}
          <div className="lg:col-span-5 flex justify-center lg:justify-end">
            <div className="relative p-4 sm:p-5 rounded-[28px] bg-gradient-to-b from-[#244235]/80 to-[#13241C]/85 backdrop-blur-xs border border-white/15 shadow-2xl">
              <PhoneMockup
                basePath="/img/app/oggi-mobile"
                alt="Schermata reale Oggi di ForTerra con meteo, semaforo trattabilità e situazione dei campi"
                priority
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
