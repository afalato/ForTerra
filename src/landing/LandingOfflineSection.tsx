// SPDX-License-Identifier: AGPL-3.0-or-later
import React from 'react';
import { CloudOff, Lock, HardDriveDownload } from 'lucide-react';
import { ResponsivePicture } from '../components/ResponsivePicture';

const PUNTI_OFFLINE = [
  {
    Icon: CloudOff,
    titolo: 'Funziona anche in fondo alla valle',
    testo:
      'Dopo la prima apertura registri lavori, trattamenti, costi e stampe PDF anche dove il telefono non ha tacche.',
  },
  {
    Icon: Lock,
    titolo: 'I conti restano sul tuo dispositivo',
    testo:
      'Non devi creare profili né inviare tariffe, clienti o raccolti a server altrui. Nessun canone mensile.',
  },
  {
    Icon: HardDriveDownload,
    titolo: 'Copia di sicurezza quando vuoi',
    testo:
      'Con un tocco salvi l’intero archivio in un file da conservare su chiavetta, computer o telefono nuovo.',
  },
];

export const LandingOfflineSection: React.FC = () => {
  return (
    <section id="offline" className="relative overflow-hidden bg-[#1A3127] text-white py-20 sm:py-26">
      <div className="absolute inset-0">
        <ResponsivePicture
          basePath="/img/hero/sezione-offline"
          alt="Strada bianca sterrata tra ulivi secolari e muretti a secco sulle colline italiane senza edifici"
          width={1920}
          height={1080}
          sizes="100vw"
          className="w-full h-full object-cover object-center"
          pictureClassName="block w-full h-full"
        />
        <div
          className="absolute inset-0 bg-gradient-to-r from-[#13241C]/92 via-[#182D23]/84 to-[#182D23]/72"
          aria-hidden="true"
        />
      </div>

      <div className="relative max-w-6xl mx-auto px-4 sm:px-6 space-y-12">
        <div className="max-w-2xl space-y-3">
          <span className="text-xs font-bold uppercase tracking-widest text-[#E8CFA8]">
            Senza rete e riservato
          </span>
          <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#F7F6F2] tracking-tight leading-tight">
            In campagna il segnale sparisce. Il tuo registro no.
          </h2>
          <p className="text-base sm:text-lg text-[#E7EFEA]/90 leading-relaxed">
            ForTerra lavora direttamente nella memoria del tuo telefono o computer. Usa la rete solo quando chiedi le previsioni meteo aggiornate o le mappe aeree.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {PUNTI_OFFLINE.map((punto) => {
            const Icon = punto.Icon;
            return (
              <div
                key={punto.titolo}
                className="rounded-[14px] bg-[#13241C]/75 backdrop-blur-xs border border-white/15 p-6 space-y-3"
              >
                <div className="w-10 h-10 rounded-[10px] bg-[#C98B3C]/20 border border-[#C98B3C]/45 text-[#E8CFA8] flex items-center justify-center">
                  <Icon className="w-5 h-5" />
                </div>
                <h3 className="font-display text-xl font-semibold text-white">
                  {punto.titolo}
                </h3>
                <p className="text-sm sm:text-base text-[#E7EFEA]/85 leading-relaxed">
                  {punto.testo}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
