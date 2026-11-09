import { QuotaGiornata } from './types';

export interface CalcoloGiornateLavoroInput {
  quotePersone: QuotaGiornata[];
}

export interface CalcoloGiornateLavoroResult {
  giornateUomoTotali: number;
  durataCantiere: QuotaGiornata;
  nIntere: number;
  nMezze: number;
}

export function calcolaGiornateLavoro(input: CalcoloGiornateLavoroInput): CalcoloGiornateLavoroResult {
  const { quotePersone } = input;
  if (!quotePersone || quotePersone.length === 0) {
    return {
      giornateUomoTotali: 0,
      durataCantiere: 0.5,
      nIntere: 0,
      nMezze: 0
    };
  }

  const nIntere = quotePersone.filter(q => q === 1).length;
  const nMezze = quotePersone.filter(q => q === 0.5).length;
  const giornateUomoTotali = Number((nIntere * 1 + nMezze * 0.5).toFixed(1));
  const durataCantiere: QuotaGiornata = nIntere > 0 ? 1 : 0.5;

  return {
    giornateUomoTotali,
    durataCantiere,
    nIntere,
    nMezze
  };
}

// Retrocompatibilità per codice in transizione
export interface CalcoloOreLavoroInput {
  orePersone: number[];
  oreGiornata?: number;
}

export function calcolaOreLavoro(input: CalcoloOreLavoroInput) {
  const quote = (input.orePersone || []).map(o => (o <= 4 ? 0.5 : 1) as QuotaGiornata);
  const res = calcolaGiornateLavoro({ quotePersone: quote });
  return {
    oreEffettive: res.durataCantiere === 1 ? 8 : 4,
    oreUomoTotali: res.giornateUomoTotali * 8,
    giornate: res.durataCantiere
  };
}
