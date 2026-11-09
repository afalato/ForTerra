import {
  CoordinatePunto,
  ProgettoImpiantoTerreno,
  SegmentoFilareCalcolato,
  OstacoloEscluso,
  TipoFormaImpianto
} from './types';
import { generaId } from '../utils/id';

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
  const lat = lat0 + y / 110540;
  const lng = lng0 + x / (111320 * Math.cos(radLat0));
  return { lat: Number(lat.toFixed(6)), lng: Number(lng.toFixed(6)) };
}

/**
 * Calcola l'area di un poligono 2D in metri quadri tramite formula di Gauss (Shoelace).
 */
export function calcolaAreaPoligonoM2(vertici: CoordinatePunto[]): number {
  if (!vertici || vertici.length < 3) return 0;
  let area = 0;
  const n = vertici.length;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    area += vertici[i].x * vertici[j].y;
    area -= vertici[j].x * vertici[i].y;
  }
  return Math.abs(area) / 2;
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

/**
 * Restituisce i punti di intersezione tra una retta infinita orizzontale y = Y_scan
 * e i segmenti del poligono.
 */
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

/**
 * Converte poligono o segmento applicando una rotazione 2D di un angolo dato attorno a un centro.
 */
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
 * Buffer/Offset semplice verso l'interno di un poligono per le capezzagne.
 * Riduce ciascun vertice muovendolo verso il centroide della distanza desiderata.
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

export interface InputCalcoloImpianto {
  verticiPerimetro: CoordinatePunto[];
  ostacoli?: OstacoloEscluso[];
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
      // Nessuna sovrapposizione
      if (esc.x2 <= int.x1 || esc.x1 >= int.x2) {
        nuovi.push(int);
      } else {
        // Taglio a sinistra
        if (esc.x1 > int.x1) {
          nuovi.push({ x1: int.x1, x2: esc.x1 });
        }
        // Taglio a destra
        if (esc.x2 < int.x2) {
          nuovi.push({ x1: esc.x2, x2: int.x2 });
        }
      }
    });
    correnti = nuovi;
  });

  return correnti;
}

/**
 * Calcola l'impianto completo vigneto/oliveto dato un poligono e i parametri agronomici.
 */
export function calcolaProgettoImpianto(input: InputCalcoloImpianto): ProgettoImpiantoTerreno {
  const {
    verticiPerimetro,
    ostacoli = [],
    tipoForma = 'filare',
    distanzaInterfilaM = 2.4,
    distanzaFilaM = 0.9,
    ceppiPerPosta = 1,
    distanzaPaliIntermediM = 5.0,
    coppieFiliContenimento = 2,
    angoloGradi = 0,
    capezzagnaTestataM = 4.0,
    capezzagnaLateraleM = 1.5,
    lunghezzaMinimaFilareM = 6.0,
    scartoVitiPercentuale = 3,
    magliaX_M = 2.5,
    magliaY_M = 2.5,
    ceppiPerPaloTendone = 1
  } = input;

  const perimetroTotaleM = Number(calcolaPerimetroM(verticiPerimetro).toFixed(1));
  const superficieLordaM2 = calcolaAreaPoligonoM2(verticiPerimetro);
  const superficieLordaHa = Number((superficieLordaM2 / 10000).toFixed(3));

  // Calcolo area ostacoli
  let superficieOstacoliM2 = 0;
  ostacoli.forEach((o) => {
    if (o.tipo === 'rudere_tara' && o.vertici && o.vertici.length >= 3) {
      superficieOstacoliM2 += calcolaAreaPoligonoM2(o.vertici);
    } else if (o.tipo === 'strada_carraia' && o.lineaGuida && o.lineaGuida.length >= 2) {
      const len = calcolaPerimetroM(o.lineaGuida);
      superficieOstacoliM2 += len * (o.larghezzaStradaM || 3.5);
    }
  });
  const superficieOstacoliHa = Number((superficieOstacoliM2 / 10000).toFixed(3));

  // Offset perimetrale capezzagne
  const margineMedio = (capezzagnaTestataM + capezzagnaLateraleM) / 2;
  const poligonoUtile = calcolaPoligonoUtileCapezzagna(verticiPerimetro, margineMedio);
  const superficieNettaM2 = Math.max(0, calcolaAreaPoligonoM2(poligonoUtile) - superficieOstacoliM2);
  const superficieNettaVitataHa = Number((superficieNettaM2 / 10000).toFixed(3));

  const centroide = calcolaCentroide(verticiPerimetro);
  const rad = (angoloGradi * Math.PI) / 180;
  const radInv = -rad;

  // Ruota il poligono utile e ostacoli nel sistema allineato ai filari (dove i filari sono orizzontali)
  const poligonoRuotato = poligonoUtile.map((p) => ruotaPunto(p, radInv, centroide));

  // Bounding box del poligono ruotato
  let minY = Infinity, maxY = -Infinity;
  poligonoRuotato.forEach((p) => {
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  });

  const filariDettaglio: SegmentoFilareCalcolato[] = [];
  let filareIndex = 1;
  const stepInterfila = tipoForma === 'tendone' ? magliaY_M : distanzaInterfilaM;

  // Scansione riga per riga
  for (let y = minY + (stepInterfila / 2); y <= maxY; y += stepInterfila) {
    const xInts = intersezioniRettaOrizzontaleConPoligono(y, poligonoRuotato);
    for (let k = 0; k < xInts.length; k += 2) {
      if (k + 1 >= xInts.length) break;
      const xStart = xInts[k];
      const xEnd = xInts[k + 1];
      if (xEnd - xStart < lunghezzaMinimaFilareM) continue;

      // Trova eventuali ostacoli (ruderi o strade) che intersecano questo filare a quota y
      const esclusioni: IntervalloX[] = [];
      ostacoli.forEach((o) => {
        if (o.tipo === 'rudere_tara' && o.vertici && o.vertici.length >= 3) {
          const vertRuotati = o.vertici.map((v) => ruotaPunto(v, radInv, centroide));
          const intsOst = intersezioniRettaOrizzontaleConPoligono(y, vertRuotati);
          const franco = o.francoRispettoM || 1.5;
          for (let oi = 0; oi < intsOst.length; oi += 2) {
            if (oi + 1 < intsOst.length) {
              esclusioni.push({ x1: intsOst[oi] - franco, x2: intsOst[oi + 1] + franco });
            }
          }
        } else if (o.tipo === 'strada_carraia' && o.lineaGuida && o.lineaGuida.length >= 2) {
          const lRuotata = o.lineaGuida.map((v) => ruotaPunto(v, radInv, centroide));
          const w = (o.larghezzaStradaM || 3.5) / 2;
          for (let li = 0; li < lRuotata.length - 1; li++) {
            const pA = lRuotata[li];
            const pB = lRuotata[li + 1];
            // Se il segmento di strada attraversa la quota y
            if ((pA.y <= y && pB.y >= y) || (pB.y <= y && pA.y >= y)) {
              const t = (y - pA.y) / (pB.y - pA.y);
              const xStrada = pA.x + t * (pB.x - pA.x);
              esclusioni.push({ x1: xStrada - w, x2: xStrada + w });
            }
          }
        }
      });

      // Applica lo spezzamento del filare
      const intervalliValidi = sottraiIntervalli({ x1: xStart, x2: xEnd }, esclusioni)
        .filter((int) => (int.x2 - int.x1) >= lunghezzaMinimaFilareM);

      const subSuffissi = ['A', 'B', 'C', 'D', 'E'];
      intervalliValidi.forEach((int, sIdx) => {
        const len = Number((int.x2 - int.x1).toFixed(2));
        const p1Ruotato: CoordinatePunto = { x: int.x1, y };
        const p2Ruotato: CoordinatePunto = { x: int.x2, y };

        // Riporta a coordinate mondo
        const p1 = ruotaPunto(p1Ruotato, rad, centroide);
        const p2 = ruotaPunto(p2Ruotato, rad, centroide);

        // Calcola viti e pali intermedi lungo il segmento
        const passoVite = tipoForma === 'tendone' ? magliaX_M : distanzaFilaM;
        const nSpaziVite = Math.floor(len / passoVite);
        const nViti = (nSpaziVite + 1) * (tipoForma === 'tendone' ? ceppiPerPaloTendone : ceppiPerPosta);

        const coordinateViti: CoordinatePunto[] = [];
        for (let vi = 0; vi <= nSpaziVite; vi++) {
          const xVite = int.x1 + vi * passoVite;
          const ptR: CoordinatePunto = { x: xVite, y };
          coordinateViti.push(ruotaPunto(ptR, rad, centroide));
        }

        const passoPalo = distanzaPaliIntermediM > 0 ? distanzaPaliIntermediM : 5.0;
        const nPaliIntermedi = Math.max(0, Math.floor(len / passoPalo) - 1);
        const coordinatePali: CoordinatePunto[] = [];
        if (nPaliIntermedi > 0) {
          const stepPali = len / (nPaliIntermedi + 1);
          for (let pi = 1; pi <= nPaliIntermedi; pi++) {
            const xPalo = int.x1 + pi * stepPali;
            const ptP: CoordinatePunto = { x: xPalo, y };
            coordinatePali.push(ruotaPunto(ptP, rad, centroide));
          }
        }

        filariDettaglio.push({
          id: `filare_${filareIndex}_${sIdx}`,
          filareNumero: filareIndex,
          subIndice: intervalliValidi.length > 1 ? subSuffissi[sIdx] : undefined,
          p1,
          p2,
          lunghezzaM: len,
          numeroViti: nViti,
          numeroPaliIntermedi: nPaliIntermedi,
          coordinateViti,
          coordinatePaliIntermedi: coordinatePali
        });
      });

      filareIndex++;
    }
  }

  const numeroFilariTotali = filariDettaglio.length;
  const metriLineariFilariTotali = Number(filariDettaglio.reduce((acc, f) => acc + f.lunghezzaM, 0).toFixed(1));
  const numeroVitiTotali = filariDettaglio.reduce((acc, f) => acc + f.numeroViti, 0);
  const numeroPaliTestata = numeroFilariTotali * 2; // Ogni troncone/filare ha 2 pali di testata
  const numeroPaliIntermedi = filariDettaglio.reduce((acc, f) => acc + f.numeroPaliIntermedi, 0);
  const numeroAncoraggi = numeroPaliTestata; // 1 ancora per ogni palo di testata

  const nFiliPerFilare = 1 + (coppieFiliContenimento * 2); // 1 banchina + coppie
  const metriFiloTotali = Number((metriLineariFilariTotali * nFiliPerFilare).toFixed(1));
  // Stima kg filo: ~1.5 kg ogni 100m filo zincato viticolo 2.2mm
  const kgFiloStimati = Number(((metriFiloTotali / 100) * 1.5).toFixed(1));
  const metriAlaGocciolanteTotali = metriLineariFilariTotali;

  const moltiplicatoreScarto = 1 + (scartoVitiPercentuale / 100);
  const vitiTotaliConScarto = Math.ceil(numeroVitiTotali * moltiplicatoreScarto);

  // Stima economica preventiva media italiana
  const costoViti = vitiTotaliConScarto * 1.80; // barbatella certificata
  const costoPaliTestata = numeroPaliTestata * 12.00; // pali metallo/corten testata
  const costoPaliIntermedi = numeroPaliIntermedi * 6.50; // pali intermedi profilati
  const costoAncoraggi = numeroAncoraggi * 4.50; // elica + tirafilo
  const costoFilo = kgFiloStimati * 3.20; // filo zincato ad alta resistenza
  const costoAla = metriAlaGocciolanteTotali * 0.40; // ala gocciolante autocompensante
  const costoTutori = numeroVitiTotali * 0.35; // tutori in canna di bambù o vetroresina
  const costoTotaleStimatoEuro = Number((costoViti + costoPaliTestata + costoPaliIntermedi + costoAncoraggi + costoFilo + costoAla + costoTutori).toFixed(2));

  return {
    id: generaId('progetto_impianto'),
    nome: 'Nuovo Impianto Calcolato',
    tipoForma,
    verticiPerimetro,
    ostacoli,
    distanzaInterfilaM,
    distanzaFilaM,
    ceppiPerPosta,
    distanzaPaliIntermediM,
    coppieFiliContenimento,
    angoloGradi,
    capezzagnaTestataM,
    capezzagnaLateraleM,
    lunghezzaMinimaFilareM,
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
    scartoVitiPercentuale,
    vitiTotaliConScarto,
    filariDettaglio,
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
 * Funzione Speciale: Auto-Ottimizzatore Intelligente dell'Orientamento.
 * Simula a 360° l'impianto e propone:
 * 1. Massima capienza viti
 * 2. Minime manovre/svolte trattore (minori pali di testata)
 * 3. Esposizione solare Nord-Sud (0°)
 */
export function trovaOrientamentiOttimali(input: InputCalcoloImpianto): PropostaOrientamento[] {
  let bestMaxViti: { angolo: number; viti: number; filari: number } = { angolo: 0, viti: -1, filari: 0 };
  let bestMinFilari: { angolo: number; viti: number; filari: number } = { angolo: 0, viti: 0, filari: Number.POSITIVE_INFINITY };

  // Campiona con passo di 5 gradi da 0 a 175 gradi per reattività immediata
  for (let ang = 0; ang < 180; ang += 5) {
    const res = calcolaProgettoImpianto({ ...input, angoloGradi: ang });
    if (res.numeroVitiTotali > bestMaxViti.viti) {
      bestMaxViti = { angolo: ang, viti: res.numeroVitiTotali, filari: res.numeroFilariTotali };
    }
    if (res.numeroFilariTotali > 0 && res.numeroFilariTotali < bestMinFilari.filari && res.numeroVitiTotali > 0) {
      bestMinFilari = { angolo: ang, viti: res.numeroVitiTotali, filari: res.numeroFilariTotali };
    }
  }

  const resNordSud = calcolaProgettoImpianto({ ...input, angoloGradi: 0 });

  return [
    {
      tipo: 'max_viti',
      angoloGradi: bestMaxViti.angolo,
      etichetta: `Massima Capienza (${bestMaxViti.angolo}°)`,
      motivo: `Ottimizza l'area utile: ${bestMaxViti.viti.toLocaleString('it-IT')} viti su ${bestMaxViti.filari} filari`,
      numeroViti: bestMaxViti.viti,
      numeroFilari: bestMaxViti.filari
    },
    {
      tipo: 'min_svolte',
      angoloGradi: bestMinFilari.angolo,
      etichetta: `Minime Svolte & Testate (${bestMinFilari.angolo}°)`,
      motivo: `Massima efficienza meccanica: solo ${bestMinFilari.filari} filari lunghi (meno manovre e pali)`,
      numeroViti: bestMinFilari.viti,
      numeroFilari: bestMinFilari.filari
    },
    {
      tipo: 'nord_sud',
      angoloGradi: 0,
      etichetta: 'Nord-Sud Agronomico (0°)',
      motivo: `Illuminazione solare uniforme est-ovest: ${resNordSud.numeroVitiTotali.toLocaleString('it-IT')} viti su ${resNordSud.numeroFilariTotali} filari`,
      numeroViti: resNordSud.numeroVitiTotali,
      numeroFilari: resNordSud.numeroFilariTotali
    }
  ];
}
