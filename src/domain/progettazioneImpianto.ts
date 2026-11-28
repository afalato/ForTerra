// SPDX-License-Identifier: AGPL-3.0-or-later
import {
  CoordinatePunto,
  ProgettoImpiantoTerreno,
  SegmentoFilareCalcolato,
  OstacoloEscluso,
  TipoFormaImpianto,
  ColturaImpianto,
  MaterialeCatalogo,
  VoceDistintaMateriale
} from './types';
import { generaId } from '../utils/id';

export interface PresetImpiantoDef {
  id: string;
  coltura: ColturaImpianto;
  nome: string;
  descrizione: string;
  etichettaPianta: string;
  etichettaSingolare: string;
  tipoForma: TipoFormaImpianto;
  distanzaInterfilaM: number;
  distanzaFilaM: number;
  magliaX_M?: number;
  magliaY_M?: number;
  ceppiPerPosta: number;
  distanzaPaliIntermediM: number;
  coppieFiliContenimento: number;
  capezzagnaTestataM: number;
  capezzagnaLateraleM: number;
  haPalificazione: boolean;
  haFili: boolean;
  haReteAntigrandineDefault: boolean;
  haIrrigazioneDefault: boolean;
  haShelterDefault: boolean;
  usaTutoreLegno: boolean;
  usaMicrojet: boolean;
  codicePiantaCad: string;
  codicePaloTestataCad?: string;
  codicePaloIntermedioCad?: string;
}

export const PRESET_IMPIANTI: PresetImpiantoDef[] = [
  {
    id: 'vigneto_spalliera',
    coltura: 'vigneto',
    nome: 'Vigneto a Spalliera (Guyot / Cordone)',
    descrizione: 'Classico impianto meccanizzato a controspalliera con pali e fili di contenimento.',
    etichettaPianta: 'Barbatelle / Viti',
    etichettaSingolare: 'viti',
    tipoForma: 'filare',
    distanzaInterfilaM: 2.4,
    distanzaFilaM: 0.9,
    ceppiPerPosta: 1,
    distanzaPaliIntermediM: 5.0,
    coppieFiliContenimento: 2,
    capezzagnaTestataM: 4.5,
    capezzagnaLateraleM: 1.5,
    haPalificazione: true,
    haFili: true,
    haReteAntigrandineDefault: false,
    haIrrigazioneDefault: true,
    haShelterDefault: false,
    usaTutoreLegno: false,
    usaMicrojet: false,
    codicePiantaCad: 'barbatella_vite',
    codicePaloTestataCad: 'palo_testata',
    codicePaloIntermedioCad: 'palo_intermedio',
  },
  {
    id: 'vigneto_tendone',
    coltura: 'vigneto',
    nome: 'Vigneto a Tendone / Pergola',
    descrizione: 'Struttura a griglia ortogonale portante per uva da tavola o pergole trentine/campane.',
    etichettaPianta: 'Barbatelle / Viti',
    etichettaSingolare: 'viti',
    tipoForma: 'tendone',
    distanzaInterfilaM: 2.5,
    distanzaFilaM: 2.5,
    magliaX_M: 2.5,
    magliaY_M: 2.5,
    ceppiPerPosta: 1,
    distanzaPaliIntermediM: 5.0,
    coppieFiliContenimento: 1,
    capezzagnaTestataM: 4.5,
    capezzagnaLateraleM: 2.0,
    haPalificazione: true,
    haFili: true,
    haReteAntigrandineDefault: false,
    haIrrigazioneDefault: true,
    haShelterDefault: false,
    usaTutoreLegno: false,
    usaMicrojet: false,
    codicePiantaCad: 'barbatella_vite',
    codicePaloTestataCad: 'palo_perimetrale_tendone',
    codicePaloIntermedioCad: 'palo_castagno',
  },
  {
    id: 'vigneto_quinconce',
    coltura: 'vigneto',
    nome: 'Vigneto ad Alberello / Quinconce',
    descrizione: 'Sesto triangolare sfalsato ad alta densità con tutore singolo senza fili.',
    etichettaPianta: 'Barbatelle / Viti',
    etichettaSingolare: 'viti',
    tipoForma: 'quinconce',
    distanzaInterfilaM: 1.8,
    distanzaFilaM: 1.4,
    ceppiPerPosta: 1,
    distanzaPaliIntermediM: 5.0,
    coppieFiliContenimento: 0,
    capezzagnaTestataM: 3.5,
    capezzagnaLateraleM: 1.5,
    haPalificazione: false,
    haFili: false,
    haReteAntigrandineDefault: false,
    haIrrigazioneDefault: false,
    haShelterDefault: false,
    usaTutoreLegno: false,
    usaMicrojet: false,
    codicePiantaCad: 'barbatella_vite',
  },
  {
    id: 'uliveto_tradizionale',
    coltura: 'uliveto',
    nome: 'Uliveto Tradizionale (Vaso Policonico 6×6)',
    descrizione: 'Sesto ampio per varietà vigorose (Frantoio, Leccino, Moraiolo) senza palificazione.',
    etichettaPianta: 'Piantoni di olivo',
    etichettaSingolare: 'ulivi',
    tipoForma: 'vaso_libero',
    distanzaInterfilaM: 6.0,
    distanzaFilaM: 6.0,
    ceppiPerPosta: 1,
    distanzaPaliIntermediM: 6.0,
    coppieFiliContenimento: 0,
    capezzagnaTestataM: 5.0,
    capezzagnaLateraleM: 3.0,
    haPalificazione: false,
    haFili: false,
    haReteAntigrandineDefault: false,
    haIrrigazioneDefault: false,
    haShelterDefault: true,
    usaTutoreLegno: true,
    usaMicrojet: false,
    codicePiantaCad: 'piantone_olivo',
  },
  {
    id: 'uliveto_intensivo',
    coltura: 'uliveto',
    nome: 'Uliveto Intensivo (5×4,5 m)',
    descrizione: 'Impianto intensivo meccanizzabile con scuotitore al tronco e irrigazione a goccia.',
    etichettaPianta: 'Piantoni di olivo',
    etichettaSingolare: 'ulivi',
    tipoForma: 'quadro_rettangolo',
    distanzaInterfilaM: 5.0,
    distanzaFilaM: 4.5,
    ceppiPerPosta: 1,
    distanzaPaliIntermediM: 5.0,
    coppieFiliContenimento: 0,
    capezzagnaTestataM: 5.0,
    capezzagnaLateraleM: 2.5,
    haPalificazione: false,
    haFili: false,
    haReteAntigrandineDefault: false,
    haIrrigazioneDefault: true,
    haShelterDefault: true,
    usaTutoreLegno: true,
    usaMicrojet: false,
    codicePiantaCad: 'piantone_olivo',
  },
  {
    id: 'uliveto_superintensivo',
    coltura: 'uliveto',
    nome: 'Uliveto Superintensivo a Siepe (SHD 3,8×1,5)',
    descrizione: 'Parete produttiva continua per raccolta scavallatrice (Arbequina, Lecciana, Oliana).',
    etichettaPianta: 'Piantine olivo SHD',
    etichettaSingolare: 'ulivi',
    tipoForma: 'siepe_superintensiva',
    distanzaInterfilaM: 3.8,
    distanzaFilaM: 1.5,
    ceppiPerPosta: 1,
    distanzaPaliIntermediM: 6.0,
    coppieFiliContenimento: 1,
    capezzagnaTestataM: 6.0,
    capezzagnaLateraleM: 2.0,
    haPalificazione: true,
    haFili: true,
    haReteAntigrandineDefault: false,
    haIrrigazioneDefault: true,
    haShelterDefault: true,
    usaTutoreLegno: false,
    usaMicrojet: false,
    codicePiantaCad: 'pianta_olivo_super',
    codicePaloTestataCad: 'palo_testata',
    codicePaloIntermedioCad: 'palo_intermedio',
  },
  {
    id: 'frutteto_fusetto',
    coltura: 'frutteto',
    nome: 'Frutteto a Fusetto / Parete + Antigrandine',
    descrizione: 'Impianto intensivo per melo, pero, pesco o ciliegio su portinnesti nanizzanti.',
    etichettaPianta: 'Astòni da frutteto',
    etichettaSingolare: 'piante',
    tipoForma: 'fusetto_antigrandine',
    distanzaInterfilaM: 3.8,
    distanzaFilaM: 1.3,
    ceppiPerPosta: 1,
    distanzaPaliIntermediM: 8.0,
    coppieFiliContenimento: 2,
    capezzagnaTestataM: 5.5,
    capezzagnaLateraleM: 2.5,
    haPalificazione: true,
    haFili: true,
    haReteAntigrandineDefault: true,
    haIrrigazioneDefault: true,
    haShelterDefault: false,
    usaTutoreLegno: false,
    usaMicrojet: false,
    codicePiantaCad: 'astone_frutteto',
    codicePaloTestataCad: 'palo_cemento_frutteto',
    codicePaloIntermedioCad: 'palo_cemento_frutteto',
  },
  {
    id: 'frutteto_vaso',
    coltura: 'frutteto',
    nome: 'Frutteto a Vaso / Palmetta Libera (5×4,5)',
    descrizione: 'Allevamento tradizionale per albicocco, pesco, susino e ciliegio su franco.',
    etichettaPianta: 'Astòni da frutteto',
    etichettaSingolare: 'piante',
    tipoForma: 'vaso_libero',
    distanzaInterfilaM: 5.0,
    distanzaFilaM: 4.5,
    ceppiPerPosta: 1,
    distanzaPaliIntermediM: 6.0,
    coppieFiliContenimento: 0,
    capezzagnaTestataM: 5.0,
    capezzagnaLateraleM: 2.5,
    haPalificazione: false,
    haFili: false,
    haReteAntigrandineDefault: false,
    haIrrigazioneDefault: true,
    haShelterDefault: true,
    usaTutoreLegno: true,
    usaMicrojet: false,
    codicePiantaCad: 'astone_frutteto',
  },
  {
    id: 'agrumeto',
    coltura: 'agrumeto',
    nome: 'Agrumeto (Arancio / Limone / Clementine 5,5×4,5)',
    descrizione: 'Sesto regolare con tutori singoli e microirrigazione localizzata.',
    etichettaPianta: 'Piante di agrumi',
    etichettaSingolare: 'piante',
    tipoForma: 'quadro_rettangolo',
    distanzaInterfilaM: 5.5,
    distanzaFilaM: 4.5,
    ceppiPerPosta: 1,
    distanzaPaliIntermediM: 6.0,
    coppieFiliContenimento: 0,
    capezzagnaTestataM: 5.0,
    capezzagnaLateraleM: 2.5,
    haPalificazione: false,
    haFili: false,
    haReteAntigrandineDefault: false,
    haIrrigazioneDefault: true,
    haShelterDefault: false,
    usaTutoreLegno: true,
    usaMicrojet: true,
    codicePiantaCad: 'pianta_agrumi',
  },
  {
    id: 'frutta_guscio',
    coltura: 'frutta_guscio',
    nome: 'Frutta a Guscio (Nocciolo / Mandorlo / Noce)',
    descrizione: 'Impianto arboreo a sesto regolare con tutore legno e protezione tronco.',
    etichettaPianta: 'Piante da guscio',
    etichettaSingolare: 'piante',
    tipoForma: 'quadro_rettangolo',
    distanzaInterfilaM: 5.5,
    distanzaFilaM: 5.0,
    ceppiPerPosta: 1,
    distanzaPaliIntermediM: 6.0,
    coppieFiliContenimento: 0,
    capezzagnaTestataM: 5.5,
    capezzagnaLateraleM: 3.0,
    haPalificazione: false,
    haFili: false,
    haReteAntigrandineDefault: false,
    haIrrigazioneDefault: false,
    haShelterDefault: true,
    usaTutoreLegno: true,
    usaMicrojet: false,
    codicePiantaCad: 'pianta_guscio',
  },
  {
    id: 'actinidia_pergola',
    coltura: 'actinidia',
    nome: 'Actinidia / Kiwi a Pergola',
    descrizione: 'Struttura pesante a tendone con cavi trasversali, rete e irrigazione continua.',
    etichettaPianta: 'Piante di Actinidia (F+M)',
    etichettaSingolare: 'piante',
    tipoForma: 'tendone',
    distanzaInterfilaM: 4.5,
    distanzaFilaM: 3.0,
    magliaX_M: 3.0,
    magliaY_M: 4.5,
    ceppiPerPosta: 1,
    distanzaPaliIntermediM: 6.0,
    coppieFiliContenimento: 2,
    capezzagnaTestataM: 5.5,
    capezzagnaLateraleM: 2.5,
    haPalificazione: true,
    haFili: true,
    haReteAntigrandineDefault: true,
    haIrrigazioneDefault: true,
    haShelterDefault: false,
    usaTutoreLegno: false,
    usaMicrojet: false,
    codicePiantaCad: 'pianta_kiwi',
    codicePaloTestataCad: 'palo_cemento_frutteto',
    codicePaloIntermedioCad: 'palo_cemento_frutteto',
  },
  {
    id: 'generico',
    coltura: 'generico',
    nome: 'Impianto Personalizzato / Sesto Libero',
    descrizione: 'Configurazione libera per qualsiasi coltura arborea o piccoli frutti.',
    etichettaPianta: 'Piante da impianto',
    etichettaSingolare: 'piante',
    tipoForma: 'filare',
    distanzaInterfilaM: 3.0,
    distanzaFilaM: 2.0,
    ceppiPerPosta: 1,
    distanzaPaliIntermediM: 5.0,
    coppieFiliContenimento: 1,
    capezzagnaTestataM: 4.0,
    capezzagnaLateraleM: 1.5,
    haPalificazione: true,
    haFili: true,
    haReteAntigrandineDefault: false,
    haIrrigazioneDefault: true,
    haShelterDefault: false,
    usaTutoreLegno: false,
    usaMicrojet: false,
    codicePiantaCad: 'astone_frutteto',
    codicePaloTestataCad: 'palo_testata',
    codicePaloIntermedioCad: 'palo_intermedio',
  },
];

export function getPresetById(presetId?: string): PresetImpiantoDef | undefined {
  if (!presetId) return undefined;
  return PRESET_IMPIANTI.find((p) => p.id === presetId);
}

export function getDefaultPresetForColtura(colturaId?: string): PresetImpiantoDef {
  switch (colturaId) {
    case 'vigneto':
      return PRESET_IMPIANTI.find((p) => p.id === 'vigneto_spalliera')!;
    case 'uliveto':
      return PRESET_IMPIANTI.find((p) => p.id === 'uliveto_tradizionale')!;
    case 'frutteto':
      return PRESET_IMPIANTI.find((p) => p.id === 'frutteto_fusetto')!;
    case 'agrumeto':
      return PRESET_IMPIANTI.find((p) => p.id === 'agrumeto')!;
    case 'frutta_guscio':
      return PRESET_IMPIANTI.find((p) => p.id === 'frutta_guscio')!;
    case 'actinidia':
      return PRESET_IMPIANTI.find((p) => p.id === 'actinidia_pergola')!;
    default:
      return PRESET_IMPIANTI.find((p) => p.id === 'generico')!;
  }
}

const DEFAULT_CAD_PRICES: Record<string, { nome: string; prezzo: number; unita: 'pz' | 'm' | 'kg' | 'mq' }> = {
  barbatella_vite: { nome: 'Barbatella innestata certificata (Vite)', prezzo: 1.85, unita: 'pz' },
  piantone_olivo: { nome: 'Piantone di olivo in vaso (2 anni)', prezzo: 7.5, unita: 'pz' },
  pianta_olivo_super: { nome: 'Piantina olivo autoradicata (Superintensivo)', prezzo: 3.2, unita: 'pz' },
  astone_frutteto: { nome: 'Astone innestato da frutteto', prezzo: 5.5, unita: 'pz' },
  pianta_agrumi: { nome: 'Pianta di agrume certificata', prezzo: 9.5, unita: 'pz' },
  pianta_guscio: { nome: 'Pianta frutta a guscio', prezzo: 6.5, unita: 'pz' },
  pianta_kiwi: { nome: 'Pianta Actinidia / Kiwi in vaso', prezzo: 6.0, unita: 'pz' },
  palo_testata: { nome: 'Palo di testata zincato / Corten', prezzo: 12.5, unita: 'pz' },
  palo_intermedio: { nome: 'Palo intermedio profilato', prezzo: 6.5, unita: 'pz' },
  palo_castagno: { nome: 'Palo in legno di castagno', prezzo: 5.8, unita: 'pz' },
  palo_cemento_frutteto: { nome: 'Palo cemento precompresso alto', prezzo: 14.5, unita: 'pz' },
  palo_perimetrale_tendone: { nome: 'Palo portante perimetrale tendone', prezzo: 18.0, unita: 'pz' },
  ancora_elica: { nome: 'Ancora a elica con tirafilo', prezzo: 4.8, unita: 'pz' },
  filo_zincato: { nome: 'Filo zincato / inox alta resistenza', prezzo: 3.2, unita: 'kg' },
  cavo_portante: { nome: 'Cavo portante in acciaio trecciato', prezzo: 0.85, unita: 'm' },
  tutore_bambu: { nome: 'Tutore pianta in bambù / tondino', prezzo: 0.4, unita: 'pz' },
  tutore_legno: { nome: 'Palo tutore singolo in legno tornito', prezzo: 2.4, unita: 'pz' },
  shelter_protezione: { nome: 'Shelter / Protezione tronco', prezzo: 1.2, unita: 'pz' },
  ganci_accessori: { nome: 'Ganci distanziatori e fascette', prezzo: 0.25, unita: 'pz' },
  ala_gocciolante: { nome: 'Ala gocciolante autocompensante', prezzo: 0.42, unita: 'm' },
  microjet_kit: { nome: 'Microirrigatore / Microjet per pianta', prezzo: 1.6, unita: 'pz' },
  rete_antigrandine: { nome: 'Rete antigrandine HDPE rinforzata', prezzo: 0.85, unita: 'mq' },
  placchetta_rete: { nome: 'Placchette e clip fissaggio rete', prezzo: 0.45, unita: 'pz' },
};

/**
 * Converte coordinate WGS84 (lat/lng) in metri locali cartesiani (x, y)
 * centrati sull'origine (lat0, lng0).
 */
export function wgs84ToMetri(lat: number, lng: number, lat0: number, lng0: number): { x: number; y: number } {
  const radLat0 = (lat0 * Math.PI) / 180;
  const x = (lng - lng0) * 111320 * Math.cos(radLat0);
  const y = (lat - lat0) * 110540;
  return { x: Number(x.toFixed(2)), y: Number(y.toFixed(2)) };
}

/**
 * Converte coordinate metriche locali (x, y) di nuovo in WGS84 (lat, lng).
 */
export function metriToWgs84(x: number, y: number, lat0: number, lng0: number): { lat: number; lng: number } {
  const radLat0 = (lat0 * Math.PI) / 180;
  const cosLat = Math.max(0.01, Math.cos(radLat0));
  const lat = lat0 + y / 110540;
  const lng = lng0 + x / (111320 * cosLat);
  return { lat: Number(lat.toFixed(6)), lng: Number(lng.toFixed(6)) };
}

function calcolaAreaConSegnoM2(vertici: CoordinatePunto[]): number {
  if (!vertici || vertici.length < 3) return 0;
  let area = 0;
  const n = vertici.length;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    area += vertici[i].x * vertici[j].y;
    area -= vertici[j].x * vertici[i].y;
  }
  return area / 2;
}

/**
 * Calcola l'area di un poligono 2D in metri quadri tramite formula di Gauss (Shoelace).
 */
export function calcolaAreaPoligonoM2(vertici: CoordinatePunto[]): number {
  return Math.abs(calcolaAreaConSegnoM2(vertici));
}

/**
 * Calcola il perimetro totale in metri di un poligono chiuso.
 */
export function calcolaPerimetroM(vertici: CoordinatePunto[]): number {
  if (!vertici || vertici.length < 2) return 0;
  let perimetro = 0;
  const n = vertici.length;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const dx = vertici[j].x - vertici[i].x;
    const dy = vertici[j].y - vertici[i].y;
    perimetro += Math.sqrt(dx * dx + dy * dy);
  }
  return perimetro;
}

/**
 * Calcola la lunghezza totale in metri di una polilinea APERTA (es. strada carraia).
 */
export function calcolaLunghezzaPolilineaM(punti: CoordinatePunto[]): number {
  if (!punti || punti.length < 2) return 0;
  let len = 0;
  for (let i = 0; i < punti.length - 1; i++) {
    len += Math.hypot(punti[i + 1].x - punti[i].x, punti[i + 1].y - punti[i].y);
  }
  return len;
}

/**
 * Calcola il centroide (baricentro) di un poligono.
 */
export function calcolaCentroide(vertici: CoordinatePunto[]): CoordinatePunto {
  if (!vertici || vertici.length === 0) return { x: 0, y: 0 };
  let sumX = 0;
  let sumY = 0;
  vertici.forEach((v) => {
    sumX += v.x;
    sumY += v.y;
  });
  return {
    x: sumX / vertici.length,
    y: sumY / vertici.length
  };
}

/**
 * Verifica se un punto (x, y) è all'interno di un poligono (Ray-Casting Algorithm).
 */
export function puntoInPoligono(p: CoordinatePunto, poligono: CoordinatePunto[]): boolean {
  if (!poligono || poligono.length < 3) return false;
  let dentro = false;
  const n = poligono.length;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const xi = poligono[i].x, yi = poligono[i].y;
    const xj = poligono[j].x, yj = poligono[j].y;
    const intersect = ((yi > p.y) !== (yj > p.y)) &&
      (p.x < ((xj - xi) * (p.y - yi)) / (yj - yi) + xi);
    if (intersect) dentro = !dentro;
  }
  return dentro;
}

/**
 * Distanza minima da un punto a un segmento [A, B].
 */
export function distanzaPuntoSegmento(p: CoordinatePunto, a: CoordinatePunto, b: CoordinatePunto): number {
  const l2 = (b.x - a.x) * (b.x - a.x) + (b.y - a.y) * (b.y - a.y);
  if (l2 === 0) return Math.hypot(p.x - a.x, p.y - a.y);
  let t = ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / l2;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(p.x - (a.x + t * (b.x - a.x)), p.y - (a.y + t * (b.y - a.y)));
}

function intersezioniRettaOrizzontaleConPoligono(yScan: number, poligono: CoordinatePunto[]): number[] {
  const xIntersezioni: number[] = [];
  const n = poligono.length;
  for (let i = 0; i < n; i++) {
    const p1 = poligono[i];
    const p2 = poligono[(i + 1) % n];

    if ((p1.y <= yScan && p2.y > yScan) || (p2.y <= yScan && p1.y > yScan)) {
      const t = (yScan - p1.y) / (p2.y - p1.y);
      const x = p1.x + t * (p2.x - p1.x);
      xIntersezioni.push(x);
    }
  }
  return xIntersezioni.sort((a, b) => a - b);
}

function intersezioniRettaVerticaleConPoligono(xScan: number, poligono: CoordinatePunto[]): number[] {
  const yIntersezioni: number[] = [];
  const n = poligono.length;
  for (let i = 0; i < n; i++) {
    const p1 = poligono[i];
    const p2 = poligono[(i + 1) % n];

    if ((p1.x <= xScan && p2.x > xScan) || (p2.x <= xScan && p1.x > xScan)) {
      const t = (xScan - p1.x) / (p2.x - p1.x);
      const y = p1.y + t * (p2.y - p1.y);
      yIntersezioni.push(y);
    }
  }
  return yIntersezioni.sort((a, b) => a - b);
}

function ruotaPunto(p: CoordinatePunto, rad: number, centro: CoordinatePunto): CoordinatePunto {
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const dx = p.x - centro.x;
  const dy = p.y - centro.y;
  return {
    x: centro.x + (dx * cos - dy * sin),
    y: centro.y + (dx * sin + dy * cos),
    lat: p.lat,
    lng: p.lng
  };
}

/**
 * Fallback sicuro verso il centroide quando un offset perimetrale collassa o si auto-interseca.
 */
export function calcolaPoligonoUtileCapezzagna(
  vertici: CoordinatePunto[],
  margineM: number
): CoordinatePunto[] {
  if (margineM <= 0 || vertici.length < 3) return vertici;
  const c = calcolaCentroide(vertici);
  return vertici.map((v) => {
    const dist = Math.hypot(v.x - c.x, v.y - c.y);
    if (dist <= margineM) return { x: c.x, y: c.y };
    const fattore = Math.max(0.05, (dist - margineM) / dist);
    return {
      x: Number((c.x + (v.x - c.x) * fattore).toFixed(2)),
      y: Number((c.y + (v.y - c.y) * fattore).toFixed(2)),
      lat: v.lat,
      lng: v.lng
    };
  });
}

function segmentiSiIntersecano(a: CoordinatePunto, b: CoordinatePunto, c: CoordinatePunto, d: CoordinatePunto): boolean {
  const ccw = (p1: CoordinatePunto, p2: CoordinatePunto, p3: CoordinatePunto) =>
    (p3.y - p1.y) * (p2.x - p1.x) > (p2.y - p1.y) * (p3.x - p1.x);
  return ccw(a, c, d) !== ccw(b, c, d) && ccw(a, b, c) !== ccw(a, b, d);
}

function haAutoIntersezione(vertici: CoordinatePunto[]): boolean {
  const n = vertici.length;
  if (n < 4) return false;
  for (let i = 0; i < n; i++) {
    const a1 = vertici[i];
    const a2 = vertici[(i + 1) % n];
    for (let j = i + 2; j < n; j++) {
      if (i === 0 && j === n - 1) continue;
      const b1 = vertici[j];
      const b2 = vertici[(j + 1) % n];
      if (segmentiSiIntersecano(a1, a2, b1, b2)) return true;
    }
  }
  return false;
}

/**
 * Vero offset geometrico perimetrale anisotropo nel sistema ruotato (dove X = direzione filari, Y = perpendicolare).
 * Applica `margineX` (capezzagna di testata) ai lati con normale lungo X e `margineY` (franco laterale) ai lati con normale lungo Y.
 */
export function calcolaPoligonoOffsetAnisotropo(
  poligono: CoordinatePunto[],
  margineX: number,
  margineY: number
): CoordinatePunto[] {
  if (!poligono || poligono.length < 3 || (margineX <= 0 && margineY <= 0)) {
    return poligono;
  }

  const areaOrigSigned = calcolaAreaConSegnoM2(poligono);
  const areaOrig = Math.abs(areaOrigSigned);
  if (areaOrig < 1e-3) return poligono;

  const isCcw = areaOrigSigned > 0;
  const n = poligono.length;

  interface EdgeLine {
    px: number;
    py: number;
    dx: number;
    dy: number;
  }

  const lines: EdgeLine[] = [];
  for (let i = 0; i < n; i++) {
    const p1 = poligono[i];
    const p2 = poligono[(i + 1) % n];
    const ex = p2.x - p1.x;
    const ey = p2.y - p1.y;
    const len = Math.hypot(ex, ey);
    if (len < 1e-6) continue;

    // Normale unitaria verso l'interno del poligono
    const nx = isCcw ? -ey / len : ey / len;
    const ny = isCcw ? ex / len : -ex / len;
    const dist = Math.hypot(nx * Math.max(0, margineX), ny * Math.max(0, margineY));

    lines.push({
      px: p1.x + nx * dist,
      py: p1.y + ny * dist,
      dx: ex / len,
      dy: ey / len,
    });
  }

  if (lines.length < 3) return poligono;

  const offsetVertici: CoordinatePunto[] = [];
  const m = lines.length;
  for (let i = 0; i < m; i++) {
    const l1 = lines[(i - 1 + m) % m];
    const l2 = lines[i];
    const denom = l1.dx * l2.dy - l1.dy * l2.dx;
    if (Math.abs(denom) < 1e-4) {
      offsetVertici.push({ x: Number(l2.px.toFixed(2)), y: Number(l2.py.toFixed(2)) });
      continue;
    }
    const rx = l2.px - l1.px;
    const ry = l2.py - l1.py;
    const t = (rx * l2.dy - ry * l2.dx) / denom;
    offsetVertici.push({
      x: Number((l1.px + t * l1.dx).toFixed(2)),
      y: Number((l1.py + t * l1.dy).toFixed(2)),
    });
  }

  const areaNuova = calcolaAreaPoligonoM2(offsetVertici);
  if (
    offsetVertici.length < 3 ||
    areaNuova <= 1 ||
    areaNuova >= areaOrig ||
    haAutoIntersezione(offsetVertici)
  ) {
    // Fallback sicuro su shrink radiale controllato
    return calcolaPoligonoUtileCapezzagna(poligono, Math.min(margineX, margineY));
  }

  return offsetVertici;
}

/**
 * Calcola gli intervalli X di esclusione su una retta orizzontale y per un segmento [pA, pB] ispessito di semilarghezza `w`
 * (gestisce esattamente segmenti orizzontali, verticali ed obliqui).
 */
function intervalliXSegmentoIspessito(
  yScan: number,
  pA: CoordinatePunto,
  pB: CoordinatePunto,
  w: number
): IntervalloX[] {
  const dx = pB.x - pA.x;
  const dy = pB.y - pA.y;
  const len = Math.hypot(dx, dy);
  const res: IntervalloX[] = [];

  if (len < 1e-6) {
    if (Math.abs(yScan - pA.y) <= w) {
      const span = Math.sqrt(Math.max(0, w * w - (yScan - pA.y) * (yScan - pA.y)));
      res.push({ x1: pA.x - span, x2: pA.x + span });
    }
    return res;
  }

  // Rettangolo orientato attorno al segmento [pA, pB] di semilarghezza w
  const nx = (-dy / len) * w;
  const ny = (dx / len) * w;
  const rect: CoordinatePunto[] = [
    { x: pA.x + nx, y: pA.y + ny },
    { x: pB.x + nx, y: pB.y + ny },
    { x: pB.x - nx, y: pB.y - ny },
    { x: pA.x - nx, y: pA.y - ny },
  ];

  // Se il segmento è quasi orizzontale esattamente a quota yScan +/- w
  if (Math.abs(dy) < 1e-4) {
    if (Math.abs(yScan - pA.y) <= w) {
      res.push({ x1: Math.min(pA.x, pB.x) - w, x2: Math.max(pA.x, pB.x) + w });
      return res;
    }
  }

  const xInts = intersezioniRettaOrizzontaleConPoligono(yScan, rect);
  for (let i = 0; i + 1 < xInts.length; i += 2) {
    res.push({ x1: xInts[i], x2: xInts[i + 1] });
  }

  // Aggiungi i tappi semicircolari alle estremità per raccordare polilinee spezzate/angoli
  for (const pt of [pA, pB]) {
    if (Math.abs(yScan - pt.y) <= w) {
      const span = Math.sqrt(Math.max(0, w * w - (yScan - pt.y) * (yScan - pt.y)));
      res.push({ x1: pt.x - span, x2: pt.x + span });
    }
  }

  return res;
}

export interface InputCalcoloImpianto {
  verticiPerimetro: CoordinatePunto[];
  ostacoli?: OstacoloEscluso[];
  colturaImpianto?: ColturaImpianto;
  presetId?: string;
  tipoForma: TipoFormaImpianto;
  distanzaInterfilaM: number;
  distanzaFilaM: number;
  ceppiPerPosta?: number;
  distanzaPaliIntermediM?: number;
  coppieFiliContenimento?: number;
  angoloGradi?: number;
  capezzagnaTestataM?: number;
  capezzagnaLateraleM?: number;
  lunghezzaMinimaFilareM?: number;
  scartoVitiPercentuale?: number;
  // Tendone
  magliaX_M?: number;
  magliaY_M?: number;
  ceppiPerPaloTendone?: number;
  // Opzioni struttura & catalogo costi
  haPalificazione?: boolean;
  haFili?: boolean;
  haReteAntigrandine?: boolean;
  haIrrigazione?: boolean;
  haShelter?: boolean;
  materialiCatalogo?: MaterialeCatalogo[];
  prezziOverride?: Record<string, number>;
}

export interface IntervalloX {
  x1: number;
  x2: number;
}

/**
 * Sottrae a un intervallo [x1, x2] un insieme di intervalli di esclusione [e1, e2]
 * (es. per spezzare il filare quando incontra una strada o un rudere).
 */
export function sottraiIntervalli(base: IntervalloX, esclusioni: IntervalloX[]): IntervalloX[] {
  let correnti: IntervalloX[] = [base];

  esclusioni.forEach((esc) => {
    const nuovi: IntervalloX[] = [];
    correnti.forEach((int) => {
      if (esc.x2 <= int.x1 || esc.x1 >= int.x2) {
        nuovi.push(int);
      } else {
        if (esc.x1 > int.x1) {
          nuovi.push({ x1: int.x1, x2: esc.x1 });
        }
        if (esc.x2 < int.x2) {
          nuovi.push({ x1: esc.x2, x2: int.x2 });
        }
      }
    });
    correnti = nuovi;
  });

  return correnti;
}

function generaSuffissoSegmento(idx: number): string {
  const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  if (idx < letters.length) return letters[idx];
  const first = Math.floor(idx / letters.length) - 1;
  const second = idx % letters.length;
  return `${letters[first] || 'Z'}${letters[second]}`;
}

function risolviPrezzoMateriale(
  codice: string,
  catalogMap: Map<string, MaterialeCatalogo>,
  prezziOverride?: Record<string, number>
): { materialeId?: string; nome: string; prezzo: number; unita: 'pz' | 'm' | 'kg' | 'mq' | 'L' | 'rotoli' | 'sacchi' | 'forfait' } {
  const cat = catalogMap.get(codice);
  const def = DEFAULT_CAD_PRICES[codice];
  const override = prezziOverride?.[codice];
  const prezzo = typeof override === 'number' && !isNaN(override) && override >= 0
    ? override
    : cat?.costoUnitarioEuro ?? def?.prezzo ?? 0;

  return {
    materialeId: cat?.id,
    nome: cat?.nome ?? def?.nome ?? codice,
    prezzo,
    unita: (cat?.unita ?? def?.unita ?? 'pz') as any,
  };
}

/**
 * Calcola l'impianto completo multi-coltura (Vigneto, Uliveto, Frutteto, Agrumeto, Frutta a guscio, Kiwi)
 * dato un poligono perimetrale e i parametri agronomici/materiali.
 */
export function calcolaProgettoImpianto(input: InputCalcoloImpianto): ProgettoImpiantoTerreno {
  const preset = getPresetById(input.presetId) || getDefaultPresetForColtura(input.colturaImpianto);
  const colturaImpianto: ColturaImpianto = input.colturaImpianto || preset.coltura || 'vigneto';

  const {
    verticiPerimetro,
    ostacoli = [],
    tipoForma = preset.tipoForma,
    ceppiPerPosta = preset.ceppiPerPosta || 1,
    coppieFiliContenimento = preset.coppieFiliContenimento ?? 2,
    angoloGradi = 0,
    capezzagnaTestataM = preset.capezzagnaTestataM ?? 4.0,
    capezzagnaLateraleM = preset.capezzagnaLateraleM ?? 1.5,
    lunghezzaMinimaFilareM = 6.0,
    scartoVitiPercentuale = 3,
    ceppiPerPaloTendone = 1,
    haPalificazione = preset.haPalificazione,
    haFili = preset.haFili,
    haReteAntigrandine = preset.haReteAntigrandineDefault,
    haIrrigazione = preset.haIrrigazioneDefault,
    haShelter = preset.haShelterDefault,
    materialiCatalogo = [],
    prezziOverride,
  } = input;

  // Guardie anti-loop infinito su passi spaziali
  const distanzaInterfilaM = Math.max(0.3, Number(input.distanzaInterfilaM) || preset.distanzaInterfilaM || 2.4);
  const distanzaFilaM = Math.max(0.25, Number(input.distanzaFilaM) || preset.distanzaFilaM || 0.9);
  const distanzaPaliIntermediM = Math.max(1.0, Number(input.distanzaPaliIntermediM) || preset.distanzaPaliIntermediM || 5.0);
  const magliaX_M = Math.max(0.5, Number(input.magliaX_M) || preset.magliaX_M || distanzaFilaM || 2.5);
  const magliaY_M = Math.max(0.5, Number(input.magliaY_M) || preset.magliaY_M || distanzaInterfilaM || 2.5);
  const safeMinFilare = Math.max(0.5, Number(lunghezzaMinimaFilareM) || 6.0);
  const safeCeppiPosta = Math.max(1, Math.min(4, Math.round(ceppiPerPosta || 1)));
  const safeScarto = Math.max(0, Math.min(50, Number(scartoVitiPercentuale) || 0));

  const perimetroTotaleM = Number(calcolaPerimetroM(verticiPerimetro).toFixed(1));
  const superficieLordaM2 = calcolaAreaPoligonoM2(verticiPerimetro);
  const superficieLordaHa = Number((superficieLordaM2 / 10000).toFixed(3));

  // Calcolo area ostacoli (usando polilinea aperta per strade!)
  let superficieOstacoliM2 = 0;
  ostacoli.forEach((o) => {
    if (o.tipo === 'rudere_tara' && o.vertici && o.vertici.length >= 3) {
      superficieOstacoliM2 += calcolaAreaPoligonoM2(o.vertici);
    } else if (o.tipo === 'strada_carraia' && o.lineaGuida && o.lineaGuida.length >= 2) {
      const len = calcolaLunghezzaPolilineaM(o.lineaGuida);
      superficieOstacoliM2 += len * (o.larghezzaStradaM || 3.5);
    }
  });
  const superficieOstacoliHa = Number((superficieOstacoliM2 / 10000).toFixed(3));

  const centroide = calcolaCentroide(verticiPerimetro);
  const angoloEffettivo = ((angoloGradi % 180) + 180 + 90) % 180;
  const rad = (angoloEffettivo * Math.PI) / 180;
  const radInv = -rad;

  // Ruota il perimetro nel sistema allineato ai filari (filari lungo asse X, testate a sinistra/destra su X, bordi su Y)
  const poligonoBaseRuotato = verticiPerimetro.map((p) => ruotaPunto(p, radInv, centroide));

  // Offset perimetrale anisotropo reale: testate lungo X, franco laterale lungo Y
  const poligonoRuotato = calcolaPoligonoOffsetAnisotropo(
    poligonoBaseRuotato,
    Math.max(0, capezzagnaTestataM),
    Math.max(0, capezzagnaLateraleM)
  );

  const areaUtileDopoCapezzagnaM2 = calcolaAreaPoligonoM2(poligonoRuotato);
  const superficieNettaM2 = Math.max(0, areaUtileDopoCapezzagnaM2 - superficieOstacoliM2);
  const superficieNettaVitataHa = Number((superficieNettaM2 / 10000).toFixed(3));

  // Bounding box del poligono utile ruotato
  let minX = Infinity, maxX = -Infinity;
  let minY = Infinity, maxY = -Infinity;
  poligonoRuotato.forEach((p) => {
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  });

  const filariDettaglio: SegmentoFilareCalcolato[] = [];
  let filareIndex = 1;
  const isTendone = tipoForma === 'tendone';
  const isQuinconce = tipoForma === 'quinconce';

  const stepInterfila = isTendone
    ? magliaY_M
    : isQuinconce
    ? Math.max(0.3, distanzaInterfilaM * 0.866)
    : distanzaInterfilaM;

  // Pre-ruota gli ostacoli una sola volta fuori dal ciclo delle righe
  const ostacoliRuotati = ostacoli.map((o) => ({
    ...o,
    vertRuotati: o.vertici ? o.vertici.map((v) => ruotaPunto(v, radInv, centroide)) : undefined,
    lineaRuotata: o.lineaGuida ? o.lineaGuida.map((v) => ruotaPunto(v, radInv, centroide)) : undefined,
  }));

  if (Number.isFinite(minY) && Number.isFinite(maxY) && maxY > minY) {
    let rowGuard = 0;
    for (let y = minY + stepInterfila / 2; y <= maxY; y += stepInterfila) {
      if (++rowGuard > 2000) break;

      const xInts = intersezioniRettaOrizzontaleConPoligono(y, poligonoRuotato);
      for (let k = 0; k + 1 < xInts.length; k += 2) {
        const xStart = xInts[k];
        const xEnd = xInts[k + 1];
        if (xEnd - xStart < safeMinFilare) continue;

        const esclusioni: IntervalloX[] = [];
        ostacoliRuotati.forEach((o) => {
          if (o.tipo === 'rudere_tara' && o.vertRuotati && o.vertRuotati.length >= 3) {
            const franco = Math.max(0, o.francoRispettoM ?? 1.5);
            const intsOst = intersezioniRettaOrizzontaleConPoligono(y, o.vertRuotati);
            for (let oi = 0; oi + 1 < intsOst.length; oi += 2) {
              esclusioni.push({ x1: intsOst[oi] - franco, x2: intsOst[oi + 1] + franco });
            }
            if (franco > 0) {
              for (let ei = 0; ei < o.vertRuotati.length; ei++) {
                const eA = o.vertRuotati[ei];
                const eB = o.vertRuotati[(ei + 1) % o.vertRuotati.length];
                esclusioni.push(...intervalliXSegmentoIspessito(y, eA, eB, franco));
              }
            }
          } else if (o.tipo === 'strada_carraia' && o.lineaRuotata && o.lineaRuotata.length >= 2) {
            const w = Math.max(0.25, (o.larghezzaStradaM || 3.5) / 2);
            for (let li = 0; li < o.lineaRuotata.length - 1; li++) {
              esclusioni.push(...intervalliXSegmentoIspessito(y, o.lineaRuotata[li], o.lineaRuotata[li + 1], w));
            }
          }
        });

        const intervalliValidi = sottraiIntervalli({ x1: xStart, x2: xEnd }, esclusioni)
          .filter((int) => (int.x2 - int.x1) >= safeMinFilare);

        intervalliValidi.forEach((int, sIdx) => {
          const len = Number((int.x2 - int.x1).toFixed(2));
          const p1 = ruotaPunto({ x: int.x1, y }, rad, centroide);
          const p2 = ruotaPunto({ x: int.x2, y }, rad, centroide);

          const passoPianta = isTendone ? magliaX_M : distanzaFilaM;
          const offsetQuinconce = (isQuinconce && filareIndex % 2 === 0) ? passoPianta / 2 : 0;
          const spazioUtile = Math.max(0, len - offsetQuinconce);
          const nSpazi = Math.floor(spazioUtile / passoPianta);
          const nPiante = (nSpazi + 1) * (isTendone ? ceppiPerPaloTendone : safeCeppiPosta);

          const coordinateViti: CoordinatePunto[] = [];
          for (let vi = 0; vi <= nSpazi; vi++) {
            const xPianta = int.x1 + offsetQuinconce + vi * passoPianta;
            if (xPianta <= int.x2 + 1e-6) {
              coordinateViti.push(ruotaPunto({ x: xPianta, y }, rad, centroide));
            }
          }

          let nPaliIntermedi = 0;
          const coordinatePali: CoordinatePunto[] = [];
          if (haPalificazione) {
            nPaliIntermedi = Math.max(0, Math.floor(len / distanzaPaliIntermediM) - 1);
            if (nPaliIntermedi > 0) {
              const stepPali = len / (nPaliIntermedi + 1);
              for (let pi = 1; pi <= nPaliIntermedi; pi++) {
                const xPalo = int.x1 + pi * stepPali;
                coordinatePali.push(ruotaPunto({ x: xPalo, y }, rad, centroide));
              }
            }
          }

          filariDettaglio.push({
            id: `filare_${filareIndex}_${sIdx}`,
            filareNumero: filareIndex,
            subIndice: intervalliValidi.length > 1 ? generaSuffissoSegmento(sIdx) : undefined,
            p1,
            p2,
            lunghezzaM: len,
            numeroViti: nPiante,
            numeroPaliIntermedi: nPaliIntermedi,
            coordinateViti,
            coordinatePaliIntermedi: coordinatePali
          });
        });

        filareIndex++;
      }
    }
  }

  // Cavi portanti trasversali per tendone / pergola / kiwi
  const caviTrasversaliTendone: { p1: CoordinatePunto; p2: CoordinatePunto }[] = [];
  let metriCaviTrasversali = 0;
  if (isTendone && Number.isFinite(minX) && Number.isFinite(maxX) && maxX > minX) {
    let colGuard = 0;
    for (let x = minX + magliaX_M / 2; x <= maxX; x += magliaX_M) {
      if (++colGuard > 2000) break;
      const yInts = intersezioniRettaVerticaleConPoligono(x, poligonoRuotato);
      for (let k = 0; k + 1 < yInts.length; k += 2) {
        const yStart = yInts[k];
        const yEnd = yInts[k + 1];
        if (yEnd - yStart < 2.0) continue;
        metriCaviTrasversali += yEnd - yStart;
        caviTrasversaliTendone.push({
          p1: ruotaPunto({ x, y: yStart }, rad, centroide),
          p2: ruotaPunto({ x, y: yEnd }, rad, centroide)
        });
      }
    }
  }

  const numeroFilariTotali = filariDettaglio.length;
  const metriLineariFilariTotali = Number(filariDettaglio.reduce((acc, f) => acc + f.lunghezzaM, 0).toFixed(1));
  const numeroVitiTotali = filariDettaglio.reduce((acc, f) => acc + f.numeroViti, 0);

  const numeroPaliTestata = haPalificazione
    ? numeroFilariTotali * 2 + (isTendone ? caviTrasversaliTendone.length * 2 : 0)
    : 0;
  const numeroPaliIntermedi = haPalificazione
    ? filariDettaglio.reduce((acc, f) => acc + f.numeroPaliIntermedi, 0)
    : 0;
  const numeroAncoraggi = haPalificazione ? numeroPaliTestata : 0;

  const nFiliPerFilare = haPalificazione && haFili ? 1 + Math.max(0, coppieFiliContenimento) * 2 : 0;
  const metriFiloBase = metriLineariFilariTotali * nFiliPerFilare;
  const metriFiloTotali = haPalificazione && haFili
    ? Number((metriFiloBase + (isTendone ? metriCaviTrasversali : 0)).toFixed(1))
    : 0;
  const kgFiloStimati = haPalificazione && haFili
    ? Number(((metriFiloTotali / 100) * 1.5).toFixed(1))
    : 0;

  const metriAlaGocciolanteTotali = haIrrigazione ? metriLineariFilariTotali : 0;
  const superficieReteAntigrandineMq = haReteAntigrandine ? Math.round(superficieNettaM2 * 1.12) : 0;

  const moltiplicatoreScarto = 1 + safeScarto / 100;
  const vitiTotaliConScarto = Math.ceil(numeroVitiTotali * moltiplicatoreScarto);

  // Costruzione Distinta Materiali (BOM) dalla Base Dati Materiali & Costi
  const catalogByCodice = new Map<string, MaterialeCatalogo>();
  materialiCatalogo.forEach((m) => {
    if (!m.deletedAt && m.codiceUsoCad && !catalogByCodice.has(m.codiceUsoCad)) {
      catalogByCodice.set(m.codiceUsoCad, m);
    }
  });

  const distintaMateriali: VoceDistintaMateriale[] = [];

  if (vitiTotaliConScarto > 0) {
    const matPianta = risolviPrezzoMateriale(preset.codicePiantaCad, catalogByCodice, prezziOverride);
    distintaMateriali.push({
      codice: preset.codicePiantaCad,
      materialeId: matPianta.materialeId,
      nome: matPianta.nome,
      categoria: 'piante_vivaio',
      quantita: vitiTotaliConScarto,
      unita: 'pz',
      costoUnitarioEuro: matPianta.prezzo,
      costoTotaleEuro: Number((vitiTotaliConScarto * matPianta.prezzo).toFixed(2)),
      nota: `Incluso scarto vivaio +${safeScarto}%`,
    });
  }

  if (haPalificazione && numeroPaliTestata > 0) {
    const codTestata = preset.codicePaloTestataCad || 'palo_testata';
    const matTestata = risolviPrezzoMateriale(codTestata, catalogByCodice, prezziOverride);
    distintaMateriali.push({
      codice: codTestata,
      materialeId: matTestata.materialeId,
      nome: matTestata.nome,
      categoria: 'palificazione_struttura',
      quantita: numeroPaliTestata,
      unita: 'pz',
      costoUnitarioEuro: matTestata.prezzo,
      costoTotaleEuro: Number((numeroPaliTestata * matTestata.prezzo).toFixed(2)),
    });
  }

  if (haPalificazione && numeroPaliIntermedi > 0) {
    const codInter = preset.codicePaloIntermedioCad || 'palo_intermedio';
    const matInter = risolviPrezzoMateriale(codInter, catalogByCodice, prezziOverride);
    distintaMateriali.push({
      codice: codInter,
      materialeId: matInter.materialeId,
      nome: matInter.nome,
      categoria: 'palificazione_struttura',
      quantita: numeroPaliIntermedi,
      unita: 'pz',
      costoUnitarioEuro: matInter.prezzo,
      costoTotaleEuro: Number((numeroPaliIntermedi * matInter.prezzo).toFixed(2)),
      nota: `Passo ogni ${distanzaPaliIntermediM} m`,
    });
  }

  if (haPalificazione && numeroAncoraggi > 0) {
    const matAnc = risolviPrezzoMateriale('ancora_elica', catalogByCodice, prezziOverride);
    distintaMateriali.push({
      codice: 'ancora_elica',
      materialeId: matAnc.materialeId,
      nome: matAnc.nome,
      categoria: 'palificazione_struttura',
      quantita: numeroAncoraggi,
      unita: 'pz',
      costoUnitarioEuro: matAnc.prezzo,
      costoTotaleEuro: Number((numeroAncoraggi * matAnc.prezzo).toFixed(2)),
    });
  }

  if (haPalificazione && haFili && kgFiloStimati > 0) {
    const matFilo = risolviPrezzoMateriale('filo_zincato', catalogByCodice, prezziOverride);
    distintaMateriali.push({
      codice: 'filo_zincato',
      materialeId: matFilo.materialeId,
      nome: matFilo.nome,
      categoria: 'palificazione_struttura',
      quantita: kgFiloStimati,
      unita: 'kg',
      costoUnitarioEuro: matFilo.prezzo,
      costoTotaleEuro: Number((kgFiloStimati * matFilo.prezzo).toFixed(2)),
      nota: `${metriFiloTotali.toLocaleString('it-IT')} m totali (${nFiliPerFilare} fili/fila${isTendone ? ' + cavi trasv.' : ''})`,
    });
  }

  if (numeroVitiTotali > 0) {
    if (preset.usaTutoreLegno) {
      const matTut = risolviPrezzoMateriale('tutore_legno', catalogByCodice, prezziOverride);
      distintaMateriali.push({
        codice: 'tutore_legno',
        materialeId: matTut.materialeId,
        nome: matTut.nome,
        categoria: 'legatura_accessori',
        quantita: numeroVitiTotali,
        unita: 'pz',
        costoUnitarioEuro: matTut.prezzo,
        costoTotaleEuro: Number((numeroVitiTotali * matTut.prezzo).toFixed(2)),
        nota: '1 palo tutore per pianta',
      });
    } else if (colturaImpianto === 'vigneto' || haPalificazione) {
      const matBambu = risolviPrezzoMateriale('tutore_bambu', catalogByCodice, prezziOverride);
      distintaMateriali.push({
        codice: 'tutore_bambu',
        materialeId: matBambu.materialeId,
        nome: matBambu.nome,
        categoria: 'legatura_accessori',
        quantita: numeroVitiTotali,
        unita: 'pz',
        costoUnitarioEuro: matBambu.prezzo,
        costoTotaleEuro: Number((numeroVitiTotali * matBambu.prezzo).toFixed(2)),
      });
      if (haPalificazione) {
        const matGanci = risolviPrezzoMateriale('ganci_accessori', catalogByCodice, prezziOverride);
        distintaMateriali.push({
          codice: 'ganci_accessori',
          materialeId: matGanci.materialeId,
          nome: matGanci.nome,
          categoria: 'legatura_accessori',
          quantita: numeroVitiTotali,
          unita: 'pz',
          costoUnitarioEuro: matGanci.prezzo,
          costoTotaleEuro: Number((numeroVitiTotali * matGanci.prezzo).toFixed(2)),
        });
      }
    }
  }

  if (haShelter && numeroVitiTotali > 0) {
    const matShelter = risolviPrezzoMateriale('shelter_protezione', catalogByCodice, prezziOverride);
    distintaMateriali.push({
      codice: 'shelter_protezione',
      materialeId: matShelter.materialeId,
      nome: matShelter.nome,
      categoria: 'legatura_accessori',
      quantita: numeroVitiTotali,
      unita: 'pz',
      costoUnitarioEuro: matShelter.prezzo,
      costoTotaleEuro: Number((numeroVitiTotali * matShelter.prezzo).toFixed(2)),
    });
  }

  if (haReteAntigrandine && superficieReteAntigrandineMq > 0) {
    const matRete = risolviPrezzoMateriale('rete_antigrandine', catalogByCodice, prezziOverride);
    distintaMateriali.push({
      codice: 'rete_antigrandine',
      materialeId: matRete.materialeId,
      nome: matRete.nome,
      categoria: 'impianto_nuovo',
      quantita: superficieReteAntigrandineMq,
      unita: 'mq',
      costoUnitarioEuro: matRete.prezzo,
      costoTotaleEuro: Number((superficieReteAntigrandineMq * matRete.prezzo).toFixed(2)),
      nota: 'Include +12% per colmo e fissaggi',
    });

    const nPlacchette = Math.max(numeroPaliIntermedi + numeroPaliTestata, Math.ceil(numeroVitiTotali * 0.4));
    if (nPlacchette > 0) {
      const matPlac = risolviPrezzoMateriale('placchetta_rete', catalogByCodice, prezziOverride);
      distintaMateriali.push({
        codice: 'placchetta_rete',
        materialeId: matPlac.materialeId,
        nome: matPlac.nome,
        categoria: 'legatura_accessori',
        quantita: nPlacchette,
        unita: 'pz',
        costoUnitarioEuro: matPlac.prezzo,
        costoTotaleEuro: Number((nPlacchette * matPlac.prezzo).toFixed(2)),
      });
    }
  }

  if (haIrrigazione && metriAlaGocciolanteTotali > 0) {
    const matAla = risolviPrezzoMateriale('ala_gocciolante', catalogByCodice, prezziOverride);
    distintaMateriali.push({
      codice: 'ala_gocciolante',
      materialeId: matAla.materialeId,
      nome: matAla.nome,
      categoria: 'irrigazione',
      quantita: metriAlaGocciolanteTotali,
      unita: 'm',
      costoUnitarioEuro: matAla.prezzo,
      costoTotaleEuro: Number((metriAlaGocciolanteTotali * matAla.prezzo).toFixed(2)),
    });

    if (preset.usaMicrojet && numeroVitiTotali > 0) {
      const matMicro = risolviPrezzoMateriale('microjet_kit', catalogByCodice, prezziOverride);
      distintaMateriali.push({
        codice: 'microjet_kit',
        materialeId: matMicro.materialeId,
        nome: matMicro.nome,
        categoria: 'irrigazione',
        quantita: numeroVitiTotali,
        unita: 'pz',
        costoUnitarioEuro: matMicro.prezzo,
        costoTotaleEuro: Number((numeroVitiTotali * matMicro.prezzo).toFixed(2)),
      });
    }
  }

  const costoTotaleStimatoEuro = Number(
    distintaMateriali.reduce((acc, v) => acc + v.costoTotaleEuro, 0).toFixed(2)
  );

  return {
    id: generaId('progetto_impianto'),
    nome: preset.nome,
    colturaImpianto,
    presetId: preset.id,
    etichettaPianta: preset.etichettaPianta,
    tipoForma,
    haPalificazione,
    haReteAntigrandine,
    haIrrigazione,
    haShelter,
    superficieReteAntigrandineMq,
    distintaMateriali,
    verticiPerimetro,
    ostacoli,
    distanzaInterfilaM,
    distanzaFilaM,
    ceppiPerPosta: safeCeppiPosta,
    distanzaPaliIntermediM,
    coppieFiliContenimento,
    angoloGradi,
    capezzagnaTestataM,
    capezzagnaLateraleM,
    lunghezzaMinimaFilareM: safeMinFilare,
    magliaX_M,
    magliaY_M,
    ceppiPerPaloTendone,
    superficieLordaHa,
    superficieNettaVitataHa,
    superficieOstacoliHa,
    perimetroTotaleM,
    numeroFilariTotali,
    numeroVitiTotali,
    numeroPaliTestata,
    numeroPaliIntermedi,
    numeroAncoraggi,
    metriLineariFilariTotali,
    metriFiloTotali,
    kgFiloStimati,
    metriAlaGocciolanteTotali,
    scartoVitiPercentuale: safeScarto,
    vitiTotaliConScarto,
    filariDettaglio,
    caviTrasversaliTendone,
    costoTotaleStimatoEuro,
    dataCreazione: new Date().toISOString()
  };
}

export interface PropostaOrientamento {
  angoloGradi: number;
  tipo: 'max_viti' | 'min_svolte' | 'nord_sud';
  etichetta: string;
  motivo: string;
  numeroViti: number;
  numeroFilari: number;
}

/**
 * Auto-Ottimizzatore dell'Orientamento a 360°:
 * 1. Massima capienza piante
 * 2. Minime manovre/svolte trattore (mantenendo almeno l'85% della capienza massima)
 * 3. Esposizione solare Nord-Sud (0°)
 */
export function trovaOrientamentiOttimali(input: InputCalcoloImpianto): PropostaOrientamento[] {
  const preset = getPresetById(input.presetId) || getDefaultPresetForColtura(input.colturaImpianto);
  const labelPiante = preset.etichettaSingolare || 'piante';

  const simulazioni: { angolo: number; viti: number; filari: number }[] = [];
  for (let ang = 0; ang < 180; ang += 5) {
    const res = calcolaProgettoImpianto({ ...input, angoloGradi: ang });
    simulazioni.push({ angolo: ang, viti: res.numeroVitiTotali, filari: res.numeroFilariTotali });
  }

  let bestMax = { angolo: 0, viti: 0, filari: 0 };
  for (const s of simulazioni) {
    if (s.viti > bestMax.viti) {
      bestMax = s;
    }
  }

  const sogliaMinPiante = bestMax.viti * 0.85;
  let bestMinFilari: { angolo: number; viti: number; filari: number } | null = null;
  for (const s of simulazioni) {
    if (s.filari > 0 && s.viti >= sogliaMinPiante) {
      if (!bestMinFilari || s.filari < bestMinFilari.filari || (s.filari === bestMinFilari.filari && s.viti > bestMinFilari.viti)) {
        bestMinFilari = s;
      }
    }
  }

  if (!bestMinFilari) {
    bestMinFilari = bestMax;
  }

  const resNordSud = calcolaProgettoImpianto({ ...input, angoloGradi: 0 });

  return [
    {
      tipo: 'max_viti',
      angoloGradi: bestMax.angolo,
      etichetta: `Massima Capienza (${bestMax.angolo}°)`,
      motivo: `Ottimizza l'area utile: ${bestMax.viti.toLocaleString('it-IT')} ${labelPiante} su ${bestMax.filari} file`,
      numeroViti: bestMax.viti,
      numeroFilari: bestMax.filari
    },
    {
      tipo: 'min_svolte',
      angoloGradi: bestMinFilari.angolo,
      etichetta: `Minime Svolte & Testate (${bestMinFilari.angolo}°)`,
      motivo: `Massima efficienza meccanica: solo ${bestMinFilari.filari} file lunghe (${bestMinFilari.viti.toLocaleString('it-IT')} ${labelPiante})`,
      numeroViti: bestMinFilari.viti,
      numeroFilari: bestMinFilari.filari
    },
    {
      tipo: 'nord_sud',
      angoloGradi: 0,
      etichetta: 'Nord-Sud Agronomico (0°)',
      motivo: `Illuminazione solare uniforme est-ovest: ${resNordSud.numeroVitiTotali.toLocaleString('it-IT')} ${labelPiante} su ${resNordSud.numeroFilariTotali} file`,
      numeroViti: resNordSud.numeroVitiTotali,
      numeroFilari: resNordSud.numeroFilariTotali
    }
  ];
}
