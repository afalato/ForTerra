import { Avversita } from '../../domain/types';

export const SEED_AVVERSITA: Avversita[] = [
  // VITE
  { id: 'peronospora', seedId: 'peronospora', nome: 'Peronospora', coltureTarget: ['vigneto'], versioneSeed: 2, isSistema: true, modificataDallUtente: false },
  { id: 'oidio', seedId: 'oidio', nome: 'Oidio', coltureTarget: ['vigneto'], versioneSeed: 2, isSistema: true, modificataDallUtente: false },
  { id: 'botrite', seedId: 'botrite', nome: 'Botrite (Muffa grigia)', coltureTarget: ['vigneto'], versioneSeed: 2, isSistema: true, modificataDallUtente: false },
  { id: 'black_rot', seedId: 'black_rot', nome: 'Black Rot (Marciume nero)', coltureTarget: ['vigneto'], versioneSeed: 2, isSistema: true, modificataDallUtente: false },
  { id: 'esca', seedId: 'esca', nome: "Mal dell'Esca", coltureTarget: ['vigneto'], versioneSeed: 2, isSistema: true, modificataDallUtente: false },
  { id: 'tignoletta', seedId: 'tignoletta', nome: 'Tignoletta della vite', coltureTarget: ['vigneto'], versioneSeed: 2, isSistema: true, modificataDallUtente: false },
  { id: 'flavescenza_scaphoideus', seedId: 'flavescenza_scaphoideus', nome: 'Flavescenza dorata / Scaphoideus titanus', coltureTarget: ['vigneto'], versioneSeed: 2, isSistema: true, modificataDallUtente: false },
  { id: 'cocciniglia_vite', seedId: 'cocciniglia_vite', nome: 'Cocciniglia farinosa della vite', coltureTarget: ['vigneto'], versioneSeed: 2, isSistema: true, modificataDallUtente: false },
  { id: 'acariosi_erinosi', seedId: 'acariosi_erinosi', nome: 'Acariosi ed Erinosi della vite', coltureTarget: ['vigneto'], versioneSeed: 2, isSistema: true, modificataDallUtente: false },

  // OLIVO
  { id: 'mosca_olearia', seedId: 'mosca_olearia', nome: 'Mosca olearia', coltureTarget: ['uliveto'], versioneSeed: 2, isSistema: true, modificataDallUtente: false },
  { id: 'occhio_pavone', seedId: 'occhio_pavone', nome: 'Occhio di pavone (Cicloconio)', coltureTarget: ['uliveto'], versioneSeed: 2, isSistema: true, modificataDallUtente: false },
  { id: 'rogna_olivo', seedId: 'rogna_olivo', nome: "Rogna dell'olivo", coltureTarget: ['uliveto'], versioneSeed: 2, isSistema: true, modificataDallUtente: false },
  { id: 'tignola', seedId: 'tignola', nome: "Tignola dell'olivo", coltureTarget: ['uliveto'], versioneSeed: 2, isSistema: true, modificataDallUtente: false },
  { id: 'lebbra_olivo', seedId: 'lebbra_olivo', nome: "Lebbra dell'olivo (Antracnosi)", coltureTarget: ['uliveto'], versioneSeed: 2, isSistema: true, modificataDallUtente: false },
  { id: 'cotonello', seedId: 'cotonello', nome: "Cotonello dell'olivo", coltureTarget: ['uliveto'], versioneSeed: 2, isSistema: true, modificataDallUtente: false },
  { id: 'margaronia', seedId: 'margaronia', nome: 'Margaronia (Piralide del gelsomino)', coltureTarget: ['uliveto'], versioneSeed: 2, isSistema: true, modificataDallUtente: false },
  { id: 'cocciniglia_olivo', seedId: 'cocciniglia_olivo', nome: 'Cocciniglia mezzo grano di pepe', coltureTarget: ['uliveto'], versioneSeed: 2, isSistema: true, modificataDallUtente: false },

  // ALTRE COLTURE
  { id: 'afidi', seedId: 'afidi', nome: 'Afidi', coltureTarget: ['frutteto', 'orto'], versioneSeed: 2, isSistema: true, modificataDallUtente: false },
  { id: 'carpocapsa', seedId: 'carpocapsa', nome: 'Carpocapsa', coltureTarget: ['frutteto'], versioneSeed: 2, isSistema: true, modificataDallUtente: false },
  { id: 'tentredine', seedId: 'tentredine', nome: 'Tentredine', coltureTarget: ['frutteto'], versioneSeed: 2, isSistema: true, modificataDallUtente: false },
  { id: 'mal_bianco', seedId: 'mal_bianco', nome: 'Mal bianco', coltureTarget: ['giardino', 'orto'], versioneSeed: 2, isSistema: true, modificataDallUtente: false },
  { id: 'ruggine', seedId: 'ruggine', nome: 'Ruggine', coltureTarget: ['giardino', 'orto'], versioneSeed: 2, isSistema: true, modificataDallUtente: false },
  { id: 'altro', seedId: 'altro', nome: 'Altra avversità', coltureTarget: [], versioneSeed: 2, isSistema: true, modificataDallUtente: false },
];
