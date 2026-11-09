import { SpesaTerreno, CategoriaSpesaTerreno, Lavoro, Trattamento, LottoMagazzino, Raccolto } from './types';
import { generaId } from '../utils/id';

export interface NuovaSpesaTerrenoInput {
  terrenoId: string;
  campagnaId?: string;
  data: string;
  categoria: CategoriaSpesaTerreno;
  descrizione: string;
  quantita: number;
  unita: 'pz' | 'm' | 'kg' | 'L' | 'rotoli' | 'sacchi' | 'forfait';
  costoUnitarioEuro: number;
  costoTotaleEuro: number;
  fornitore?: string;
  note?: string;
}

export interface RipartoSpesaInput {
  terreniSelezionati: { id: string; superficieHa: number }[];
  data: string;
  categoria: CategoriaSpesaTerreno;
  descrizione: string;
  costoTotaleComplessivoEuro: number;
  quantitaTotaleComplessiva: number;
  unita: 'pz' | 'm' | 'kg' | 'L' | 'rotoli' | 'sacchi' | 'forfait';
  fornitore?: string;
  note?: string;
}

/**
 * Ripartisce un acquisto unico (es. fattura 10 rotoli di filo o 1 pedana concime)
 * su più terreni in proporzione esatta alla loro superficie (ha).
 */
export function ripartisciSpesaSuTerreni(input: RipartoSpesaInput): SpesaTerreno[] {
  const { terreniSelezionati, costoTotaleComplessivoEuro, quantitaTotaleComplessiva, data, categoria, descrizione, unita, fornitore, note } = input;
  
  if (!terreniSelezionati || terreniSelezionati.length === 0) return [];
  
  const supTotale = terreniSelezionati.reduce((acc, t) => acc + (t.superficieHa || 0.1), 0);
  const nowIso = new Date().toISOString();

  return terreniSelezionati.map((t) => {
    const quota = (t.superficieHa || 0.1) / (supTotale > 0 ? supTotale : 1);
    const costoTerreno = Number((costoTotaleComplessivoEuro * quota).toFixed(2));
    const qtaTerreno = Number((quantitaTotaleComplessiva * quota).toFixed(2));
    const costoUnit = qtaTerreno > 0 ? Number((costoTerreno / qtaTerreno).toFixed(2)) : 0;

    return {
      id: generaId('spesa'),
      terrenoId: t.id,
      data,
      categoria,
      descrizione: `${descrizione} (riparto ${Number((quota * 100).toFixed(1))}%)`,
      quantita: qtaTerreno,
      unita,
      costoUnitarioEuro: costoUnit,
      costoTotaleEuro: costoTerreno,
      fornitore,
      note,
      isDemo: false,
      createdAt: nowIso,
      deletedAt: null
    };
  });
}

export interface BilancioTerrenoDettaglio {
  terrenoId: string;
  totaleCostiEuro: number;
  costoManodoperaLavoriEuro: number;
  costoFitosanitariMagazzinoEuro: number;
  costoSpeseMaterialiEuro: number;
  costoCarburanteStimatoEuro: number;
  litriCarburanteStimati: number;
  totaleRicaviRaccoltiEuro: number;
  margineNettoEuro: number;
  costoPerEttaroEuro: number;
  marginePerEttaroEuro: number;
  spesePerCategoria: Record<CategoriaSpesaTerreno, number>;
}

/**
 * Calcola il conto economico completo di un terreno integrando:
 * 1. Lavori (manodopera + macchine)
 * 2. Trattamenti (quota proporzionale del prezzo lotto se registrato a magazzino)
 * 3. Spese materiali dirette (pali, fili, barbatelle, corde, irrigazione)
 * 4. Carburante agricolo stimato (da lavori e trattamenti)
 * 5. Ricavi delle vendite/conferimenti raccolti
 */
export function calcolaBilancioTerreno(
  terrenoId: string,
  superficieHa: number,
  lavori: Lavoro[],
  trattamenti: Trattamento[],
  magazzino: LottoMagazzino[],
  speseMateriali: SpesaTerreno[],
  raccolti: Raccolto[]
): BilancioTerrenoDettaglio {
  const supValida = superficieHa > 0 ? superficieHa : 1;

  // 1. Manodopera e Lavori
  const lavoriTerreno = lavori.filter((l) => l.terrenoId === terrenoId && !l.deletedAt);
  const costoManodoperaLavoriEuro = lavoriTerreno.reduce((acc, l) => acc + (l.prezzoFinale || l.prezzoCalcolato || 0), 0);

  // Carburante stimato da lavori
  let costoCarburanteStimatoEuro = lavoriTerreno.reduce((acc, l) => acc + (l.carburanteCostoStimatoEuro || 0), 0);
  let litriCarburanteStimati = lavoriTerreno.reduce((acc, l) => acc + (l.carburanteLitriStimati || 0), 0);

  // 2. Trattamenti (Fitosanitari da magazzino + carburante trattori)
  const trattamentiTerreno = trattamenti.filter((t) => t.terrenoId === terrenoId && t.stato === 'fatto' && !t.deletedAt);
  const lottiMap = new Map<string, LottoMagazzino>(magazzino.map((m) => [m.id, m]));

  let costoFitosanitariMagazzinoEuro = 0;
  trattamentiTerreno.forEach((t) => {
    // Aggiungi eventuale carburante atomizzatore
    costoCarburanteStimatoEuro += t.carburanteCostoStimatoEuro || 0;
    litriCarburanteStimati += t.carburanteLitriStimati || 0;

    if (t.lottoMagazzinoId && lottiMap.has(t.lottoMagazzinoId)) {
      const lotto = lottiMap.get(t.lottoMagazzinoId)!;
      if (lotto.prezzoTotaleEuro && lotto.prezzoTotaleEuro > 0 && lotto.quantitaIniziale > 0 && t.quantitaTotaleProdotto) {
        const costoDose = (t.quantitaTotaleProdotto / lotto.quantitaIniziale) * lotto.prezzoTotaleEuro;
        costoFitosanitariMagazzinoEuro += costoDose;
      }
    }
  });

  // 3. Spese materiali dirette per appezzamento
  const speseAttive = speseMateriali.filter((s) => s.terrenoId === terrenoId && !s.deletedAt);
  const spesePerCategoria: Record<CategoriaSpesaTerreno, number> = {
    palificazione_struttura: 0,
    legatura_accessori: 0,
    piante_vivaio: 0,
    fitosanitari_concimi: 0,
    irrigazione: 0,
    carburante_ricambi: 0,
    impianto_nuovo: 0,
    altro: 0
  };

  let costoSpeseMaterialiEuro = 0;
  speseAttive.forEach((s) => {
    costoSpeseMaterialiEuro += s.costoTotaleEuro;
    if (spesePerCategoria[s.categoria] !== undefined) {
      spesePerCategoria[s.categoria] += s.costoTotaleEuro;
    } else {
      spesePerCategoria.altro += s.costoTotaleEuro;
    }
  });

  // 4. Ricavi Raccolti
  const raccoltiTerreno = raccolti.filter((r) => r.terrenoId === terrenoId && !r.deletedAt);
  const totaleRicaviRaccoltiEuro = raccoltiTerreno.reduce((acc, r) => {
    if (typeof r.prezzoUnitario === 'number' && r.prezzoUnitario > 0) {
      return acc + (r.quantita * r.prezzoUnitario);
    }
    return acc;
  }, 0);

  const totaleCostiEuro = Number((costoManodoperaLavoriEuro + costoFitosanitariMagazzinoEuro + costoSpeseMaterialiEuro + costoCarburanteStimatoEuro).toFixed(2));
  const margineNettoEuro = Number((totaleRicaviRaccoltiEuro - totaleCostiEuro).toFixed(2));

  return {
    terrenoId,
    totaleCostiEuro,
    costoManodoperaLavoriEuro: Number(costoManodoperaLavoriEuro.toFixed(2)),
    costoFitosanitariMagazzinoEuro: Number(costoFitosanitariMagazzinoEuro.toFixed(2)),
    costoSpeseMaterialiEuro: Number(costoSpeseMaterialiEuro.toFixed(2)),
    costoCarburanteStimatoEuro: Number(costoCarburanteStimatoEuro.toFixed(2)),
    litriCarburanteStimati: Number(litriCarburanteStimati.toFixed(1)),
    totaleRicaviRaccoltiEuro: Number(totaleRicaviRaccoltiEuro.toFixed(2)),
    margineNettoEuro,
    costoPerEttaroEuro: Number((totaleCostiEuro / supValida).toFixed(2)),
    marginePerEttaroEuro: Number((margineNettoEuro / supValida).toFixed(2)),
    spesePerCategoria
  };
}
