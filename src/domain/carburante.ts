// SPDX-License-Identifier: AGPL-3.0-or-later
import { Strumento, QuotaGiornata } from './types';

export interface ParametriStimaCarburante {
  strumento?: Strumento | null;
  superficieHa?: number | null;
  durataCantiere?: QuotaGiornata | null; // 1 o 0.5
  prezzoCarburanteEuroLitro?: number; // default 1.10
}

export interface EsitoStimaCarburante {
  litriStimati: number;
  costoStimatoEuro: number;
  metodoCalcolo: 'superficie' | 'giornata' | 'nessuno';
  descrizione: string;
}

/**
 * Calcola la stima automatica dei litri di carburante (gasolio UMA o miscela)
 * e il costo relativo in base all'attrezzo/mezzo usato.
 */
export function stimaCarburanteOperazione(params: ParametriStimaCarburante): EsitoStimaCarburante {
  const { strumento, superficieHa, durataCantiere, prezzoCarburanteEuroLitro = 1.10 } = params;

  if (!strumento) {
    return { litriStimati: 0, costoStimatoEuro: 0, metodoCalcolo: 'nessuno', descrizione: 'Nessuno strumento selezionato' };
  }

  // Non applicabile ad attrezzi manuali
  if (strumento.categoria === 'manuale') {
    return { litriStimati: 0, costoStimatoEuro: 0, metodoCalcolo: 'nessuno', descrizione: 'Attrezzo manuale (nessun carburante)' };
  }

  // 1. Se è indicata la superficie (ha) ed esiste il consumo per ettaro
  if (typeof superficieHa === 'number' && superficieHa > 0 && typeof strumento.consumoLitriHa === 'number' && strumento.consumoLitriHa > 0) {
    const litri = Number((superficieHa * strumento.consumoLitriHa).toFixed(1));
    const costo = Number((litri * prezzoCarburanteEuroLitro).toFixed(2));
    return {
      litriStimati: litri,
      costoStimatoEuro: costo,
      metodoCalcolo: 'superficie',
      descrizione: `${litri} L su ${superficieHa} ha (${strumento.consumoLitriHa} L/ha)`
    };
  }

  // 2. Fallback su durata cantiere (1 o 0.5 giornate) se presente consumoLitriGiornata
  if (typeof strumento.consumoLitriGiornata === 'number' && strumento.consumoLitriGiornata > 0) {
    const quota = durataCantiere === 0.5 ? 0.5 : 1;
    const litri = Number((quota * strumento.consumoLitriGiornata).toFixed(1));
    const costo = Number((litri * prezzoCarburanteEuroLitro).toFixed(2));
    return {
      litriStimati: litri,
      costoStimatoEuro: costo,
      metodoCalcolo: 'giornata',
      descrizione: `${litri} L per ${quota === 1 ? '1 gg' : '0.5 gg'} (${strumento.consumoLitriGiornata} L/gg)`
    };
  }

  return {
    litriStimati: 0,
    costoStimatoEuro: 0,
    metodoCalcolo: 'nessuno',
    descrizione: 'Nessun parametro di consumo per questo strumento'
  };
}
