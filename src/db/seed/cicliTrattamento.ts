// SPDX-License-Identifier: AGPL-3.0-or-later
import { CicloTrattamento } from '../../domain/types';

export const SEED_CICLI_TRATTAMENTO: CicloTrattamento[] = [
  {
    id: 'ciclo_vite_primavera',
    seedId: 'ciclo_vite_primavera',
    nome: 'Ciclo vite primavera (Peronospora e Oidio)',
    colturaSeedId: 'vigneto',
    passi: [
      { giorno: 0, prodottoSeedId: 'rame_ossicloruro', avversitaSeedId: 'peronospora', doseConsigliata: '2,5 kg/ha' },
      { giorno: 12, prodottoSeedId: 'zolfo', avversitaSeedId: 'oidio', doseConsigliata: '3,0 kg/ha' },
      { giorno: 24, prodottoSeedId: 'bordeaux', avversitaSeedId: 'peronospora', doseConsigliata: '4,0 kg/ha' },
      { giorno: 36, prodottoSeedId: 'fosetil_alluminio', avversitaSeedId: 'peronospora', doseConsigliata: '2,5 kg/ha' }
    ],
    versioneSeed: 2,
    isSistema: true,
    modificataDallUtente: false
  },
  {
    id: 'ciclo_vite_estate',
    seedId: 'ciclo_vite_estate',
    nome: 'Ciclo vite estate (Oidio, Tignoletta e Chiusura grappolo)',
    colturaSeedId: 'vigneto',
    passi: [
      { giorno: 0, prodottoSeedId: 'zolfo', avversitaSeedId: 'oidio', doseConsigliata: '3,0 kg/ha' },
      { giorno: 14, prodottoSeedId: 'bacillus_thuringiensis', avversitaSeedId: 'tignoletta', doseConsigliata: '1,0 kg/ha' },
      { giorno: 28, prodottoSeedId: 'bordeaux', avversitaSeedId: 'botrite', doseConsigliata: '3,0 kg/ha' }
    ],
    versioneSeed: 2,
    isSistema: true,
    modificataDallUtente: false
  },
  {
    id: 'ciclo_olivo_primavera',
    seedId: 'ciclo_olivo_primavera',
    nome: 'Ciclo olivo primavera post-potatura (Occhio di pavone e Rogna)',
    colturaSeedId: 'uliveto',
    passi: [
      { giorno: 0, prodottoSeedId: 'rame_ossicloruro', avversitaSeedId: 'occhio_pavone', doseConsigliata: '3,0 kg/ha' },
      { giorno: 21, prodottoSeedId: 'boro_fogliare', avversitaSeedId: 'altro', doseConsigliata: '1,5 L/ha' }
    ],
    versioneSeed: 2,
    isSistema: true,
    modificataDallUtente: false
  },
  {
    id: 'ciclo_olivo_estate',
    seedId: 'ciclo_olivo_estate',
    nome: 'Ciclo olivo estate (Mosca olearia preventiva con caolino/spinosad)',
    colturaSeedId: 'uliveto',
    passi: [
      { giorno: 0, prodottoSeedId: 'caolino', avversitaSeedId: 'mosca_olearia', doseConsigliata: '25 kg/ha' },
      { giorno: 21, prodottoSeedId: 'spinosad_esca', avversitaSeedId: 'mosca_olearia', doseConsigliata: '1,0 L/ha' },
      { giorno: 42, prodottoSeedId: 'spinosad_esca', avversitaSeedId: 'mosca_olearia', doseConsigliata: '1,0 L/ha' }
    ],
    versioneSeed: 2,
    isSistema: true,
    modificataDallUtente: false
  },
  {
    id: 'ciclo_manutenzione_invernale',
    seedId: 'ciclo_manutenzione_invernale',
    nome: 'Nutrizione di fondo e disinfezione invernale',
    colturaSeedId: 'uliveto',
    passi: [
      { giorno: 0, prodottoSeedId: 'concime_organico_npk', avversitaSeedId: 'altro', doseConsigliata: '400 kg/ha' },
      { giorno: 15, prodottoSeedId: 'rame_idrossido', avversitaSeedId: 'rogna_olivo', doseConsigliata: '2,5 kg/ha' }
    ],
    versioneSeed: 3,
    isSistema: true,
    modificataDallUtente: false
  },
  {
    id: 'ciclo_frutteto_primavera',
    seedId: 'ciclo_frutteto_primavera',
    nome: 'Ciclo frutteto uscita inverno / pre-fioritura (Bolla, Monilia, Ticchiolatura)',
    colturaSeedId: 'frutteto',
    passi: [
      { giorno: 0, prodottoSeedId: 'rame_ossicloruro', avversitaSeedId: 'bolla_pesco', doseConsigliata: '3,0 kg/ha' },
      { giorno: 18, prodottoSeedId: 'zolfo', avversitaSeedId: 'oidio_fruttiferi', doseConsigliata: '2,5 kg/ha' },
      { giorno: 35, prodottoSeedId: 'bacillus_thuringiensis', avversitaSeedId: 'carpocapsa', doseConsigliata: '1,0 kg/ha' }
    ],
    versioneSeed: 3,
    isSistema: true,
    modificataDallUtente: false
  },
  {
    id: 'ciclo_agrumeto_estate',
    seedId: 'ciclo_agrumeto_estate',
    nome: 'Ciclo agrumeto estivo (Cocciniglia, Afidi e Mosca frutta)',
    colturaSeedId: 'agrumeto',
    passi: [
      { giorno: 0, prodottoSeedId: 'olio_bianco', avversitaSeedId: 'cocciniglia_agrumi', doseConsigliata: '1,5 L/hl' },
      { giorno: 20, prodottoSeedId: 'spinosad_esca', avversitaSeedId: 'mosca_frutta', doseConsigliata: '1,0 L/ha' }
    ],
    versioneSeed: 3,
    isSistema: true,
    modificataDallUtente: false
  }
];
