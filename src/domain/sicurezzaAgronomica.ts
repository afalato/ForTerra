// SPDX-License-Identifier: AGPL-3.0-or-later
import { differenceInCalendarDays, addDays, format, parseISO } from 'date-fns';
import { Trattamento, Prodotto } from './types';

export interface ViolazioneCarenza {
  trattamentoId: string;
  dataTrattamento: string;
  prodottoNome: string;
  giorniCarenza: number;
  dataSbloccoRaccolta: string;
  giorniMancanti: number;
}

export function verificaTempoDiCarenza(params: {
  dataRaccolta: string; // YYYY-MM-DD
  colturaId: string;
  trattamenti: Trattamento[];
  prodotti: Prodotto[];
  terrenoId?: string;
}): ViolazioneCarenza[] {
  const { dataRaccolta, colturaId, trattamenti, prodotti, terrenoId } = params;
  const prodottiMap = new Map<string, Prodotto>(prodotti.map((p) => [p.id, p]));
  const violazioni: ViolazioneCarenza[] = [];

  const dataRaccoltaDate = parseISO(dataRaccolta);

  for (const trat of trattamenti) {
    if (trat.deletedAt || trat.stato !== 'fatto' || !trat.dataFatto) continue;
    if (terrenoId && trat.terrenoId !== terrenoId) continue;

    // Se il trattamento è avvenuto prima o lo stesso giorno della data di raccolta
    if (trat.dataFatto > dataRaccolta) continue;

    const prod = trat.prodottoId ? prodottiMap.get(trat.prodottoId) : null;
    let giorniCarenza = 0;
    let prodottoNome = trat.prodottoLibero || 'Fitofarmaco non specificato';

    if (prod) {
      prodottoNome = prod.nome;
      giorniCarenza = prod.carenzaPerColtura?.[colturaId] ?? prod.tempoCarenzaGiorni ?? 0;
    }

    if (giorniCarenza > 0) {
      const dataTrattamentoDate = parseISO(trat.dataFatto);
      const dataSbloccoDate = addDays(dataTrattamentoDate, giorniCarenza);
      const dataSbloccoStr = format(dataSbloccoDate, 'yyyy-MM-dd');

      if (dataSbloccoStr > dataRaccolta) {
        const giorniMancanti = differenceInCalendarDays(dataSbloccoDate, dataRaccoltaDate);
        violazioni.push({
          trattamentoId: trat.id,
          dataTrattamento: trat.dataFatto,
          prodottoNome,
          giorniCarenza,
          dataSbloccoRaccolta: dataSbloccoStr,
          giorniMancanti
        });
      }
    }
  }

  return violazioni;
}

export interface BilancioRame {
  anno: number;
  rameTotaleKgHa: number;
  limiteKgHa: number;
  residuoKgHa: number;
  percentualeUtilizzata: number;
  superato: boolean;
  trattamentiRameiciCount: number;
}

export function calcolaBilancioRameAnnuo(params: {
  anno: number;
  terrenoId: string;
  superficieHa: number;
  trattamenti: Trattamento[];
  prodotti: Prodotto[];
}): BilancioRame {
  const { anno, terrenoId, superficieHa, trattamenti, prodotti } = params;
  const prodottiMap = new Map<string, Prodotto>(prodotti.map((p) => [p.id, p]));
  const annoStr = `${anno}-`;

  let rameTotaleKgHa = 0;
  let trattamentiRameiciCount = 0;

  for (const trat of trattamenti) {
    if (trat.deletedAt || trat.terrenoId !== terrenoId || trat.stato !== 'fatto') continue;
    if (!trat.dataFatto.startsWith(annoStr)) continue;

    if (typeof trat.rameMetalloKgHa === 'number' && trat.rameMetalloKgHa > 0) {
      rameTotaleKgHa += trat.rameMetalloKgHa;
      trattamentiRameiciCount++;
    } else if (trat.prodottoId) {
      const prod = prodottiMap.get(trat.prodottoId);
      if (prod && prod.percentualeRameMetallo && prod.percentualeRameMetallo > 0) {
        const ettari = trat.superficieTrattataHa || superficieHa;
        if (ettari > 0 && trat.quantitaTotaleProdotto) {
          const kgCuTot = trat.quantitaTotaleProdotto * (prod.percentualeRameMetallo / 100);
          const kgCuHa = kgCuTot / ettari;
          rameTotaleKgHa += kgCuHa;
          trattamentiRameiciCount++;
        }
      }
    }
  }

  const limiteKgHa = 4.0;
  const residuoKgHa = Math.max(0, limiteKgHa - rameTotaleKgHa);
  const percentualeUtilizzata = Math.min(100, Math.round((rameTotaleKgHa / limiteKgHa) * 100));

  return {
    anno,
    rameTotaleKgHa: Number(rameTotaleKgHa.toFixed(2)),
    limiteKgHa,
    residuoKgHa: Number(residuoKgHa.toFixed(2)),
    percentualeUtilizzata,
    superato: rameTotaleKgHa > limiteKgHa,
    trattamentiRameiciCount
  };
}

export interface CalcoloMiscelaInput {
  superficieHa: number;
  volumeAcquaLHa: number;        // es. 400 L/ha
  capacitaBotteLitri: number;    // es. 500 L
  doseValore: number;            // es. 250
  doseUnita: 'g/hl' | 'ml/hl' | 'kg/ha' | 'L/ha';
}

export interface CalcoloMiscelaOutput {
  acquaTotaleLitri: number;
  numeroBottiPiene: number;
  litriBotteParziale: number;
  bottiTotaliDecimali: number;
  dosePerBottePiena: number;
  dosePerBotteParziale: number;
  unitaDoseSingola: 'g' | 'ml' | 'kg' | 'L';
  quantitaTotaleProdotto: number;
  unitaTotale: 'kg' | 'L';
  istruzioniOperatore: string;
}

export function calcolaMiscelaBotte(input: CalcoloMiscelaInput): CalcoloMiscelaOutput {
  const { superficieHa, volumeAcquaLHa, capacitaBotteLitri, doseValore, doseUnita } = input;

  const acquaTotaleLitri = Math.round(superficieHa * volumeAcquaLHa);
  const capBotte = Math.max(1, capacitaBotteLitri);
  const numeroBottiPiene = Math.floor(acquaTotaleLitri / capBotte);
  const litriBotteParziale = acquaTotaleLitri % capBotte;
  const bottiTotaliDecimali = Number((acquaTotaleLitri / capBotte).toFixed(2));

  let quantitaTotaleProdotto = 0;
  let unitaTotale: 'kg' | 'L' = doseUnita.includes('kg') || doseUnita.includes('g') ? 'kg' : 'L';
  let unitaDoseSingola: 'g' | 'ml' | 'kg' | 'L' = doseUnita.includes('ml') ? 'ml' : 'g';
  let dosePerBottePiena = 0;
  let dosePerBotteParziale = 0;

  if (doseUnita === 'g/hl' || doseUnita === 'ml/hl') {
    // 1 ettolitro = 100 litri
    const fattorePerLitro = doseValore / 100;
    dosePerBottePiena = Math.round(capBotte * fattorePerLitro);
    dosePerBotteParziale = Math.round(litriBotteParziale * fattorePerLitro);
    const totaleGrammiMl = acquaTotaleLitri * fattorePerLitro;
    quantitaTotaleProdotto = Number((totaleGrammiMl / 1000).toFixed(3));
  } else {
    // kg/ha o L/ha
    quantitaTotaleProdotto = Number((superficieHa * doseValore).toFixed(2));
    const concKgPerLitro = quantitaTotaleProdotto / Math.max(1, acquaTotaleLitri);

    if (doseUnita === 'kg/ha') {
      unitaDoseSingola = capBotte * concKgPerLitro < 1 ? 'g' : 'kg';
      if (unitaDoseSingola === 'g') {
        dosePerBottePiena = Math.round(capBotte * concKgPerLitro * 1000);
        dosePerBotteParziale = Math.round(litriBotteParziale * concKgPerLitro * 1000);
      } else {
        dosePerBottePiena = Number((capBotte * concKgPerLitro).toFixed(2));
        dosePerBotteParziale = Number((litriBotteParziale * concKgPerLitro).toFixed(2));
      }
    } else {
      unitaDoseSingola = capBotte * concKgPerLitro < 1 ? 'ml' : 'L';
      if (unitaDoseSingola === 'ml') {
        dosePerBottePiena = Math.round(capBotte * concKgPerLitro * 1000);
        dosePerBotteParziale = Math.round(litriBotteParziale * concKgPerLitro * 1000);
      } else {
        dosePerBottePiena = Number((capBotte * concKgPerLitro).toFixed(2));
        dosePerBotteParziale = Number((litriBotteParziale * concKgPerLitro).toFixed(2));
      }
    }
  }

  let istruzioniOperatore = '';
  if (numeroBottiPiene > 0 && litriBotteParziale > 0) {
    istruzioniOperatore = `${numeroBottiPiene} botte/i da ${capBotte} L con ${dosePerBottePiena} ${unitaDoseSingola} + 1 botte finale da ${litriBotteParziale} L con ${dosePerBotteParziale} ${unitaDoseSingola}`;
  } else if (numeroBottiPiene > 0) {
    istruzioniOperatore = `${numeroBottiPiene} botte/i piene da ${capBotte} L con ${dosePerBottePiena} ${unitaDoseSingola} ciascuna`;
  } else {
    istruzioniOperatore = `1 botte da ${litriBotteParziale} L con ${dosePerBotteParziale} ${unitaDoseSingola}`;
  }

  return {
    acquaTotaleLitri,
    numeroBottiPiene,
    litriBotteParziale,
    bottiTotaliDecimali,
    dosePerBottePiena,
    dosePerBotteParziale,
    unitaDoseSingola,
    quantitaTotaleProdotto,
    unitaTotale,
    istruzioniOperatore
  };
}
