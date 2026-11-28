// SPDX-License-Identifier: AGPL-3.0-or-later
import React, { useState } from 'react';
import { MoreVertical, Share, Download, Smartphone, Monitor } from 'lucide-react';
import { ResponsivePicture } from '../components/ResponsivePicture';

type PiattaformaTab = 'android' | 'ios' | 'desktop';

export const LandingInstallGuide: React.FC = () => {
  const [tab, setTab] = useState<PiattaformaTab>('android');

  return (
    <section id="installa" className="bg-white py-16 sm:py-22 border-b border-[#D8D4C8]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-2 max-w-xl">
            <span className="text-xs font-bold uppercase tracking-widest text-[#9E6822]">
              Pronta in trenta secondi
            </span>
            <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#1C1917] tracking-tight">
              Mettila sulla schermata Home come un&apos;app normale.
            </h2>
          </div>

          <div
            role="tablist"
            aria-label="Scegli il dispositivo"
            className="inline-flex p-1 bg-[#EFECE4] border border-[#D8D4C8] rounded-[11px] text-xs sm:text-sm font-semibold self-start sm:self-auto"
          >
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'android'}
              onClick={() => setTab('android')}
              className={`px-3.5 py-2 rounded-[8px] cursor-pointer transition-colors ${
                tab === 'android'
                  ? 'bg-[#244235] text-white shadow-2xs'
                  : 'text-[#57534E] hover:text-[#1C1917]'
              }`}
            >
              Android
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'ios'}
              onClick={() => setTab('ios')}
              className={`px-3.5 py-2 rounded-[8px] cursor-pointer transition-colors ${
                tab === 'ios'
                  ? 'bg-[#244235] text-white shadow-2xs'
                  : 'text-[#57534E] hover:text-[#1C1917]'
              }`}
            >
              iPhone / iPad
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'desktop'}
              onClick={() => setTab('desktop')}
              className={`px-3.5 py-2 rounded-[8px] cursor-pointer transition-colors ${
                tab === 'desktop'
                  ? 'bg-[#244235] text-white shadow-2xs'
                  : 'text-[#57534E] hover:text-[#1C1917]'
              }`}
            >
              Computer
            </button>
          </div>
        </div>

        {/* 3 passi illustrati con anteprima visiva per ciascun passo */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {/* Passo 1 */}
          <div className="bg-[#F7F6F2] rounded-[14px] border border-[#D8D4C8] p-5 flex flex-col justify-between gap-4">
            <div className="space-y-2">
              <span className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-[#244235] text-white text-xs font-bold">
                1
              </span>
              <h3 className="font-display text-lg font-semibold text-[#1C1917]">
                {tab === 'android' && 'Apri l’app in Chrome'}
                {tab === 'ios' && 'Apri l’app in Safari'}
                {tab === 'desktop' && 'Apri l’app nel browser'}
              </h3>
              <p className="text-sm text-[#57534E] leading-relaxed">
                {tab === 'android' && 'Entra in ForTerra dal browser Chrome sul tuo telefono Android.'}
                {tab === 'ios' && 'Apri ForTerra con Safari su iPhone o iPad (gli altri browser su iOS non installano icone).'}
                {tab === 'desktop' && 'Apri ForTerra su Chrome, Edge o Brave dal computer dell’ufficio.'}
              </p>
            </div>

            <div className="rounded-[10px] bg-white border border-[#D8D4C8] p-2.5 shadow-2xs">
              <div className="flex items-center justify-between px-2 py-1.5 bg-[#EFECE4] rounded-md text-[11px] font-medium text-[#1C1917]">
                <span className="truncate">forterra.it/app</span>
                {tab === 'android' && <MoreVertical className="w-4 h-4 text-[#244235] shrink-0" />}
                {tab === 'ios' && <Share className="w-4 h-4 text-[#244235] shrink-0" />}
                {tab === 'desktop' && <Download className="w-4 h-4 text-[#244235] shrink-0" />}
              </div>
              <div className="mt-2 h-24 overflow-hidden rounded-md border border-[#EFECE4]">
                <ResponsivePicture
                  basePath={tab === 'desktop' ? '/img/app/oggi-desktop' : '/img/app/oggi-mobile'}
                  alt="Anteprima apertura ForTerra nel browser"
                  width={tab === 'desktop' ? 640 : 390}
                  height={tab === 'desktop' ? 400 : 844}
                  sizes="280px"
                  widths={tab === 'desktop' ? [640] : [390]}
                  className="w-full h-full object-cover object-top"
                />
              </div>
            </div>
          </div>

          {/* Passo 2 */}
          <div className="bg-[#F7F6F2] rounded-[14px] border border-[#D8D4C8] p-5 flex flex-col justify-between gap-4">
            <div className="space-y-2">
              <span className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-[#244235] text-white text-xs font-bold">
                2
              </span>
              <h3 className="font-display text-lg font-semibold text-[#1C1917]">
                {tab === 'android' && 'Tocca “Installa app”'}
                {tab === 'ios' && 'Tocca “Condividi” → “Aggiungi a Home”'}
                {tab === 'desktop' && 'Clicca sull’icona nella barra indirizzi'}
              </h3>
              <p className="text-sm text-[#57534E] leading-relaxed">
                {tab === 'android' && 'Apri il menu coi tre puntini in alto a destra e scegli Installa app.'}
                {tab === 'ios' && 'Premi il pulsante Condividi in basso e scorri fino a Aggiungi alla schermata Home.'}
                {tab === 'desktop' && 'Premi l’icona Installa ForTerra a destra dell’indirizzo web e conferma.'}
              </p>
            </div>

            <div className="rounded-[10px] bg-white border border-[#D8D4C8] p-3.5 shadow-2xs space-y-2">
              <div className="flex items-center gap-2.5 p-2 rounded-lg bg-[#E7EFEA] border border-[#BFD5C8] text-xs font-semibold text-[#244235]">
                {tab === 'android' && <Smartphone className="w-4 h-4 shrink-0" />}
                {tab === 'ios' && <Share className="w-4 h-4 shrink-0" />}
                {tab === 'desktop' && <Monitor className="w-4 h-4 shrink-0" />}
                <span>
                  {tab === 'android' && 'Installa app ForTerra'}
                  {tab === 'ios' && 'Aggiungi alla schermata Home'}
                  {tab === 'desktop' && 'Installa ForTerra sul PC'}
                </span>
              </div>
              <div className="text-[11px] text-[#57534E] px-1">
                Non serve passare dagli store né inserire carte o password.
              </div>
            </div>
          </div>

          {/* Passo 3 */}
          <div className="bg-[#F7F6F2] rounded-[14px] border border-[#D8D4C8] p-5 flex flex-col justify-between gap-4">
            <div className="space-y-2">
              <span className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-[#C98B3C] text-[#1C1917] text-xs font-bold">
                3
              </span>
              <h3 className="font-display text-lg font-semibold text-[#1C1917]">
                Aprila a schermo intero anche senza rete
              </h3>
              <p className="text-sm text-[#57534E] leading-relaxed">
                Trovi l’icona di ForTerra insieme alle altre app: parte subito su Oggi anche in mezzo ai campi.
              </p>
            </div>

            <div className="rounded-[10px] bg-[#244235] p-3.5 text-white flex items-center gap-3 shadow-2xs">
              <img
                src="/favicon.svg"
                alt="Icona app ForTerra"
                width={44}
                height={44}
                className="w-11 h-11 rounded-xl border border-white/15 shrink-0"
              />
              <div className="min-w-0">
                <div className="font-display font-semibold text-sm text-[#F7F6F2]">ForTerra</div>
                <div className="text-xs text-[#E8CFA8] truncate">Pronta sulla schermata Home</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
