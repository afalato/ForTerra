// SPDX-License-Identifier: AGPL-3.0-or-later
import {
  SpesaTerreno,
  CategoriaSpesaTerreno,
  UnitaMateriale,
  Lavoro,
  Trattamento,
  LottoMagazzino,
  Raccolto
} from './types';
import { generaId } from '../utils/id';
import { normalizzaInQ } from './raccolti';

export interface NuovaSpesaTerrenoInput {
  terrenoId: string;
  campagnaId?: string;
  progettoImpiantoId?: string;
  data: string;
  categoria: CategoriaSpesaTerreno;
  descrizione: string;
  quantita: number;
  unita: UnitaMateriale;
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
  unita: UnitaMateriale;
  fornitore?: string;
  note?: string;
}

/**
 * Ripartisce un acquisto unico (es. fattura 10 rotoli di filo o 1 pedana concime)
 * su più terreni in proporzione esatta alla loro superficie (ha), compensando i centesimi sull'ultimo terreno.
 */
export function ripartisciSpesaSuTerreni(input: RipartoSpesaInput): SpesaTerreno[] {
  const {
    terreniSelezionati,
    costoTotaleComplessivoEuro,
    quantitaTotaleComplessiva,
    data,
    categoria,
    descrizione,
    unita,
    fornitore,
    note
  } = input;

  if (!terreniSelezionati || terreniSelezionati.length === 0) return [];

  const supTotale = terreniSelezionati.reduce((acc, t) => acc + (t.superficieHa > 0 ? t.superficieHa : 0.1), 0);
  const nowIso = new Date().toISOString();

  let sommaCosti = 0;
  let sommaQta = 0;

  return terreniSelezionati.map((t, idx) => {
    const isUltimo = idx === terreniSelezionati.length - 1;
    const supTerreno = t.superficieHa > 0 ? t.superficieHa : 0.1;
    const quota = supTerreno / (supTotale > 0 ? supTotale : 1);

    const costoTerreno = isUltimo
      ? Number((costoTotaleComplessivoEuro - sommaCosti).toFixed(2))
      : Number((costoTotaleComplessivoEuro * quota).toFixed(2));
    const qtaTerreno = isUltimo
      ? Number((quantitaTotaleComplessiva - sommaQta).toFixed(2))
      : Number((quantitaTotaleComplessiva * quota).toFixed(2));

    sommaCosti += costoTerreno;
    sommaQta += qtaTerreno;

    const costoUnit = qtaTerreno > 0 ? Number((costoTerreno / qtaTerreno).toFixed(2)) : 0;

    return {
      id: generaId('spesa'),
      terrenoId: t.id,
      data,
      categoria,
      descrizione: `${descrizione} (riparto ${Number((quota * 100).toFixed(1))}%)`,
      quantita: Math.max(0, qtaTerreno),
      unita,
      costoUnitarioEuro: Math.max(0, costoUnit),
      costoTotaleEuro: Math.max(0, costoTerreno),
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
 * 1. Lavori (manodopera + macchine, escludendo per default quelli conto terzi che non sono un costo proprio)
 * 2. Trattamenti (quota proporzionale del prezzo lotto se registrato a magazzino)
 * 3. Spese materiali dirette (pali, fili, barbatelle/piante, corde, irrigazione, reti)
 * 4. Carburante agricolo stimato (da lavori e trattamenti)
 * 5. Ricavi delle vendite/conferimenti raccolti (con normalizzazione kg -> quintali per prezzi €/q)
 */
export function calcolaBilancioTerreno(
  terrenoId: string,
  superficieHa: number,
  lavori: Lavoro[],
  trattamenti: Trattamento[],
  magazzino: LottoMagazzino[],
  speseMateriali: SpesaTerreno[],
  raccolti: Raccolto[],
  opzioni?: { anno?: number; includiLavoriTerzi?: boolean }
): BilancioTerrenoDettaglio {
  const annoFiltro = opzioni?.anno;
  const annoPrefix = annoFiltro ? `${annoFiltro}-` : null;
  const includiTerzi = opzioni?.includiLavoriTerzi ?? false;

  // 1. Manodopera e Lavori
  const lavoriTerreno = lavori.filter((l) => {
    if (l.terrenoId !== terrenoId || l.deletedAt) return false;
    if (!includiTerzi && l.tipo === 'terzi') return false;
    if (annoPrefix && !l.data.startsWith(annoPrefix)) return false;
    return true;
  });
  const costoManodoperaLavoriEuro = lavoriTerreno.reduce(
    (acc, l) => acc + (l.prezzoFinale || l.prezzoCalcolato || 0),
    0
  );

  // Carburante stimato da lavori
  let costoCarburanteStimatoEuro = lavoriTerreno.reduce((acc, l) => acc + (l.carburanteCostoStimatoEuro || 0), 0);
  let litriCarburanteStimati = lavoriTerreno.reduce((acc, l) => acc + (l.carburanteLitriStimati || 0), 0);

  // 2. Trattamenti (Fitosanitari da magazzino + carburante trattori)
  const trattamentiTerreno = trattamenti.filter((t) => {
    if (t.terrenoId !== terrenoId || t.stato !== 'fatto' || t.deletedAt) return false;
    if (annoPrefix && !t.dataFatto.startsWith(annoPrefix)) return false;
    return true;
  });
  const lottiMap = new Map<string, LottoMagazzino>(magazzino.map((m) => [m.id, m]));

  let costoFitosanitariMagazzinoEuro = 0;
  trattamentiTerreno.forEach((t) => {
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
  const speseAttive = speseMateriali.filter((s) => {
    if (s.terrenoId !== terrenoId || s.deletedAt) return false;
    if (annoPrefix && !s.data.startsWith(annoPrefix)) return false;
    return true;
  });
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

  // 4. Ricavi Raccolti (prezzoUnitario è €/quintale; se quantita è in kg normalizziamo in quintali)
  const raccoltiTerreno = raccolti.filter((r) => {
    if (r.terrenoId !== terrenoId || r.deletedAt) return false;
    if (annoFiltro && r.anno !== annoFiltro) return false;
    return true;
  });
  const totaleRicaviRaccoltiEuro = raccoltiTerreno.reduce((acc, r) => {
    if (typeof r.prezzoUnitario === 'number' && r.prezzoUnitario > 0) {
      const quintali = normalizzaInQ(r.quantita, r.unita);
      return acc + quintali * r.prezzoUnitario;
    }
    return acc;
  }, 0);

  const totaleCostiEuro = Number(
    (costoManodoperaLavoriEuro + costoFitosanitariMagazzinoEuro + costoSpeseMaterialiEuro + costoCarburanteStimatoEuro).toFixed(2)
  );
  const margineNettoEuro = Number((totaleRicaviRaccoltiEuro - totaleCostiEuro).toFixed(2));
  const haSuperficie = superficieHa > 0;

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
    costoPerEttaroEuro: haSuperficie ? Number((totaleCostiEuro / superficieHa).toFixed(2)) : 0,
    marginePerEttaroEuro: haSuperficie ? Number((margineNettoEuro / superficieHa).toFixed(2)) : 0,
    spesePerCategoria
  };
}
