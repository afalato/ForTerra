// SPDX-License-Identifier: AGPL-3.0-or-later
import { Avversita } from '../../domain/types';

export const SEED_AVVERSITA: Avversita[] = [
  // VITE
  { id: 'peronospora', seedId: 'peronospora', nome: 'Peronospora', coltureTarget: ['vigneto'], versioneSeed: 3, isSistema: true, modificataDallUtente: false },
  { id: 'oidio', seedId: 'oidio', nome: 'Oidio', coltureTarget: ['vigneto'], versioneSeed: 3, isSistema: true, modificataDallUtente: false },
  { id: 'botrite', seedId: 'botrite', nome: 'Botrite (Muffa grigia)', coltureTarget: ['vigneto', 'frutteto'], versioneSeed: 3, isSistema: true, modificataDallUtente: false },
  { id: 'black_rot', seedId: 'black_rot', nome: 'Black Rot (Marciume nero)', coltureTarget: ['vigneto'], versioneSeed: 3, isSistema: true, modificataDallUtente: false },
  { id: 'esca', seedId: 'esca', nome: "Mal dell'Esca", coltureTarget: ['vigneto'], versioneSeed: 3, isSistema: true, modificataDallUtente: false },
  { id: 'tignoletta', seedId: 'tignoletta', nome: 'Tignoletta della vite', coltureTarget: ['vigneto'], versioneSeed: 3, isSistema: true, modificataDallUtente: false },
  { id: 'flavescenza_scaphoideus', seedId: 'flavescenza_scaphoideus', nome: 'Flavescenza dorata / Scaphoideus titanus', coltureTarget: ['vigneto'], versioneSeed: 3, isSistema: true, modificataDallUtente: false },
  { id: 'cocciniglia_vite', seedId: 'cocciniglia_vite', nome: 'Cocciniglia farinosa della vite', coltureTarget: ['vigneto'], versioneSeed: 3, isSistema: true, modificataDallUtente: false },
  { id: 'acariosi_erinosi', seedId: 'acariosi_erinosi', nome: 'Acariosi ed Erinosi della vite', coltureTarget: ['vigneto'], versioneSeed: 3, isSistema: true, modificataDallUtente: false },

  // OLIVO
  { id: 'mosca_olearia', seedId: 'mosca_olearia', nome: 'Mosca olearia', coltureTarget: ['uliveto'], versioneSeed: 3, isSistema: true, modificataDallUtente: false },
  { id: 'occhio_pavone', seedId: 'occhio_pavone', nome: 'Occhio di pavone (Cicloconio)', coltureTarget: ['uliveto'], versioneSeed: 3, isSistema: true, modificataDallUtente: false },
  { id: 'rogna_olivo', seedId: 'rogna_olivo', nome: "Rogna dell'olivo", coltureTarget: ['uliveto'], versioneSeed: 3, isSistema: true, modificataDallUtente: false },
  { id: 'tignola', seedId: 'tignola', nome: "Tignola dell'olivo", coltureTarget: ['uliveto'], versioneSeed: 3, isSistema: true, modificataDallUtente: false },
  { id: 'lebbra_olivo', seedId: 'lebbra_olivo', nome: "Lebbra dell'olivo (Antracnosi)", coltureTarget: ['uliveto'], versioneSeed: 3, isSistema: true, modificataDallUtente: false },
  { id: 'cotonello', seedId: 'cotonello', nome: "Cotonello dell'olivo", coltureTarget: ['uliveto'], versioneSeed: 3, isSistema: true, modificataDallUtente: false },
  { id: 'margaronia', seedId: 'margaronia', nome: 'Margaronia (Piralide del gelsomino)', coltureTarget: ['uliveto'], versioneSeed: 3, isSistema: true, modificataDallUtente: false },
  { id: 'cocciniglia_olivo', seedId: 'cocciniglia_olivo', nome: 'Cocciniglia mezzo grano di pepe', coltureTarget: ['uliveto'], versioneSeed: 3, isSistema: true, modificataDallUtente: false },

  // FRUTTETO, AGRUMETO E FRUTTA A GUSCIO
  { id: 'ticchiolatura', seedId: 'ticchiolatura', nome: 'Ticchiolatura (Melo/Pero)', coltureTarget: ['frutteto'], versioneSeed: 3, isSistema: true, modificataDallUtente: false },
  { id: 'monilia', seedId: 'monilia', nome: 'Monilia (Marciume bruno drupacee)', coltureTarget: ['frutteto'], versioneSeed: 3, isSistema: true, modificataDallUtente: false },
  { id: 'bolla_pesco', seedId: 'bolla_pesco', nome: 'Bolla del pesco (Taphrina deformans)', coltureTarget: ['frutteto'], versioneSeed: 3, isSistema: true, modificataDallUtente: false },
  { id: 'oidio_fruttiferi', seedId: 'oidio_fruttiferi', nome: 'Oidio / Mal bianco dei fruttiferi', coltureTarget: ['frutteto'], versioneSeed: 3, isSistema: true, modificataDallUtente: false },
  { id: 'carpocapsa', seedId: 'carpocapsa', nome: 'Carpocapsa (Verme delle mele/pere)', coltureTarget: ['frutteto', 'frutta_guscio'], versioneSeed: 3, isSistema: true, modificataDallUtente: false },
  { id: 'cydia_molesta', seedId: 'cydia_molesta', nome: 'Tignola orientale del pesco (Cydia molesta)', coltureTarget: ['frutteto'], versioneSeed: 3, isSistema: true, modificataDallUtente: false },
  { id: 'cimice_asiatica', seedId: 'cimice_asiatica', nome: 'Cimice asiatica (Halyomorpha halys)', coltureTarget: ['frutteto', 'frutta_guscio'], versioneSeed: 3, isSistema: true, modificataDallUtente: false },
  { id: 'mosca_frutta', seedId: 'mosca_frutta', nome: 'Mosca mediterranea della frutta', coltureTarget: ['frutteto', 'agrumeto'], versioneSeed: 3, isSistema: true, modificataDallUtente: false },
  { id: 'psilla_pero', seedId: 'psilla_pero', nome: 'Psilla del pero', coltureTarget: ['frutteto'], versioneSeed: 3, isSistema: true, modificataDallUtente: false },
  { id: 'cocciniglia_agrumi', seedId: 'cocciniglia_agrumi', nome: 'Cocciniglia rossa e cotonosa degli agrumi', coltureTarget: ['agrumeto'], versioneSeed: 3, isSistema: true, modificataDallUtente: false },
  { id: 'balanino_nocciolo', seedId: 'balanino_nocciolo', nome: 'Balanino del nocciolo / Cinipide', coltureTarget: ['frutta_guscio'], versioneSeed: 3, isSistema: true, modificataDallUtente: false },
  { id: 'afidi', seedId: 'afidi', nome: 'Afidi', coltureTarget: ['frutteto', 'agrumeto', 'frutta_guscio', 'orto'], versioneSeed: 3, isSistema: true, modificataDallUtente: false },
  { id: 'tentredine', seedId: 'tentredine', nome: 'Tentredine', coltureTarget: ['frutteto'], versioneSeed: 3, isSistema: true, modificataDallUtente: false },

  // ALTRE COLTURE
  { id: 'mal_bianco', seedId: 'mal_bianco', nome: 'Mal bianco', coltureTarget: ['giardino', 'orto'], versioneSeed: 3, isSistema: true, modificataDallUtente: false },
  { id: 'ruggine', seedId: 'ruggine', nome: 'Ruggine', coltureTarget: ['giardino', 'orto', 'frutteto'], versioneSeed: 3, isSistema: true, modificataDallUtente: false },
  { id: 'altro', seedId: 'altro', nome: 'Altra avversità', coltureTarget: [], versioneSeed: 3, isSistema: true, modificataDallUtente: false },
];
