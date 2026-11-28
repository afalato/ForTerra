// SPDX-License-Identifier: AGPL-3.0-or-later
import {
  VocePrezziario,
  QuotaGiornata,
  Lavoro,
  LavoroPersona,
  Persona,
  Terreno,
  Proprietario,
  Squadra
} from './types';

export interface CalcolaValoreInput {
  voce: VocePrezziario | null;
  quotePersone: QuotaGiornata[];
  durataCantiere?: QuotaGiornata;
  superficieHa?: number;
  adeguamentoClientePct?: number; // es. -10 per sconto 10%, +15 per maggiorazione
}

export interface CalcolaValoreOutput {
  giornateUomoTotali: number;
  durataCantiere: QuotaGiornata;
  prezzoBase: number;
  prezzoFinale: number;
  dettaglioCalcolo: string;
}

/**
 * Calcola il valore economico di un lavoro secondo il Prezziario Unico (v2)
 */
export function calcolaValoreDaPrezziario(input: CalcolaValoreInput): CalcolaValoreOutput {
  const {
    voce,
    quotePersone,
    superficieHa = 0,
    adeguamentoClientePct = 0
  } = input;

  const nIntere = quotePersone.filter(q => q === 1).length;
  const nMezze = quotePersone.filter(q => q === 0.5).length;
  const giornateUomoTotali = Number((nIntere * 1 + nMezze * 0.5).toFixed(1));
  const durataCantiere: QuotaGiornata = input.durataCantiere ?? (nIntere > 0 ? 1 : 0.5);

  if (!voce) {
    return {
      giornateUomoTotali,
      durataCantiere,
      prezzoBase: 0,
      prezzoFinale: 0,
      dettaglioCalcolo: `${giornateUomoTotali} gg (senza prezziario)`
    };
  }

  let prezzoBase = 0;
  let dettaglio = '';

  switch (voce.modalitaCalcolo) {
    case 'per_persona': {
      // (N° Intere × importoGiornata) + (N° Mezze × importoMezzaGiornata)
      const quotaIntere = nIntere * voce.importoGiornata;
      const quotaMezze = nMezze * voce.importoMezzaGiornata;
      prezzoBase = quotaIntere + quotaMezze;
      const parti: string[] = [];
      if (nIntere > 0) parti.push(`${nIntere} int. × ${voce.importoGiornata} €`);
      if (nMezze > 0) parti.push(`${nMezze} mezze × ${voce.importoMezzaGiornata} €`);
      dettaglio = parti.join(' + ') || `${giornateUomoTotali} gg`;
      break;
    }

    case 'per_ettaro': {
      // max(minimoUscita, superficieHa × importoPerEttaro)
      const calcoloEttari = superficieHa * voce.importoPerEttaro;
      const minUscita = voce.minimoUscitaEuro ?? 0;
      if (minUscita > 0 && calcoloEttari < minUscita) {
        prezzoBase = minUscita;
        dettaglio = `Minimo uscita (${minUscita} €) · ${superficieHa} ha`;
      } else {
        prezzoBase = calcoloEttari;
        dettaglio = `${superficieHa} ha × ${voce.importoPerEttaro} €/ha`;
      }
      break;
    }

    case 'per_cantiere': {
      // Uscita mezzo + operatore a tariffa fissa
      prezzoBase = durataCantiere === 1 ? voce.importoGiornata : voce.importoMezzaGiornata;
      dettaglio = durataCantiere === 1
        ? `Cantiere intera gg (${voce.importoGiornata} €)`
        : `Cantiere mezza gg (${voce.importoMezzaGiornata} €)`;
      break;
    }

    case 'misto_cantiere_ettaro': {
      const quotaCantiere = durataCantiere === 1 ? voce.importoGiornata : voce.importoMezzaGiornata;
      const quotaHa = superficieHa * voce.importoPerEttaro;
      prezzoBase = quotaCantiere + quotaHa;
      dettaglio = `Cantiere ${durataCantiere === 1 ? '1 gg' : '½ gg'} (${quotaCantiere} €) + ${superficieHa} ha × ${voce.importoPerEttaro} €/ha`;
      break;
    }

    case 'forfettario': {
      prezzoBase = voce.importoGiornata;
      dettaglio = `Forfait (${voce.importoGiornata} €)`;
      break;
    }
  }

  // Eventuale variazione cliente conto terzi
  let prezzoFinale = prezzoBase;
  if (adeguamentoClientePct !== 0) {
    const variaz = (prezzoBase * adeguamentoClientePct) / 100;
    prezzoFinale = Math.max(0, prezzoBase + variaz);
    const segno = adeguamentoClientePct > 0 ? '+' : '';
    dettaglio += ` [${segno}${adeguamentoClientePct}% cliente]`;
  }

  return {
    giornateUomoTotali,
    durataCantiere,
    prezzoBase: Number(prezzoBase.toFixed(2)),
    prezzoFinale: Number(prezzoFinale.toFixed(2)),
    dettaglioCalcolo: dettaglio
  };
}

/**
 * Cerca la voce di prezziario applicabile
 */
export function trovaVocePrezziario(
  voci: VocePrezziario[],
  criteri: {
    attivitaId: string;
    colturaId?: string;
    strumentoId?: string;
    data?: string;
  }
): VocePrezziario | null {
  const { attivitaId, colturaId = '*', strumentoId, data = new Date().toISOString().split('T')[0] } = criteri;

  // 1. Cerca match esatto con coltura specifica
  let match = voci.find(v => {
    if (v.attivitaId !== attivitaId) return false;
    if (v.colturaId !== colturaId) return false;
    if (strumentoId && v.strumentoId !== strumentoId) return false;
    if (v.validaDal && v.validaDal > data) return false;
    if (v.validaAl && v.validaAl < data) return false;
    return true;
  });

  // 2. Se non trovato e coltura era specifica, cerca regola generale '*'
  if (!match && colturaId !== '*') {
    match = voci.find(v => {
      if (v.attivitaId !== attivitaId) return false;
      if (v.colturaId !== '*') return false;
      if (strumentoId && v.strumentoId !== strumentoId) return false;
      if (v.validaDal && v.validaDal > data) return false;
      if (v.validaAl && v.validaAl < data) return false;
      return true;
    });
  }

  // 3. Fallback senza vincolo strumento se necessario
  if (!match) {
    match = voci.find(v => {
      if (v.attivitaId !== attivitaId) return false;
      if (v.validaDal && v.validaDal > data) return false;
      if (v.validaAl && v.validaAl < data) return false;
      return true;
    });
  }

  return match || null;
}

// ================= ESTROZIONI MENSILI E RENDICONTI =================

export interface FiltriEstrazione {
  periodoTipo: 'mese' | 'anno' | 'tutti' | 'custom';
  meseAnno?: string;           // 'YYYY-MM', es. '2026-10'
  anno?: number;               // es. 2026
  dataInizio?: string;
  dataFine?: string;
  ambito: 'tutti' | 'proprio' | 'terzi';
  clienteId?: string;          // Tutti o singolo committente
  terrenoId?: string;          // Tutti o singolo terreno
  squadraId?: string;          // Tutte o specifica squadra
  personaIds?: string[];       // Tutte o una o più singole persone
  attivitaId?: string;
  statoPagamento?: 'tutti' | 'da_saldare' | 'saldato';
}

export interface RigaEstrazioneDettaglio {
  lavoro: Lavoro;
  terreno?: Terreno;
  cliente?: Proprietario;
  personeCoinvolte: { persona: Persona; quota: QuotaGiornata }[];
  quotaPersonaSelezionata?: QuotaGiornata;
  valoreProQuotaEuro?: number;
}

export interface RiepilogoPersonaMensile {
  persona: Persona;
  giornateIntere: number;
  mezzeGiornate: number;
  giornateEquivalenti: number;
  giornateSuProprio: number;
  giornateSuTerzi: number;
  valoreProQuotaTotale: number;
}

export interface RiepilogoClienteMensile {
  cliente: Proprietario;
  lavoriCount: number;
  giornateUomoTotali: number;
  importoTotale: number;
  importoDaSaldare: number;
  importoSaldato: number;
  lavoroIds: string[];
}

export interface RiepilogoTerrenoMensile {
  terreno: Terreno;
  lavoriCount: number;
  giornateUomoTotali: number;
  superficieTotaleHa: number;
  valoreTotaleEuro: number;
}

export interface RisultatoEstrazioneMensile {
  righe: RigaEstrazioneDettaglio[];
  riepilogoClienti: RiepilogoClienteMensile[];
  riepilogoPersone: RiepilogoPersonaMensile[];
  riepilogoTerreni: RiepilogoTerrenoMensile[];
  totali: {
    lavoriCount: number;
    giornateUomoTotali: number;
    valoreTotaleEuro: number;
    valoreContoTerziEuro: number;
    valoreAziendaEuro: number;
    daSaldareEuro: number;
    saldatoEuro: number;
  };
}

export function elaboraEstrazioneMensile(params: {
  lavori: Lavoro[];
  lavoroPersone: LavoroPersona[];
  persone: Persona[];
  terreni: Terreno[];
  proprietari: Proprietario[];
  squadre: Squadra[];
  filtri: FiltriEstrazione;
}): RisultatoEstrazioneMensile {
  const { lavori, lavoroPersone, persone, terreni, proprietari, filtri } = params;

  const personeMap = new Map<string, Persona>(persone.map(p => [p.id, p]));
  const terreniMap = new Map<string, Terreno>(terreni.map(t => [t.id, t]));
  const proprietariMap = new Map<string, Proprietario>(proprietari.map(p => [p.id, p]));

  // 1. Filtra lavori
  const lavoriFiltrati = lavori.filter(lav => {
    if (lav.deletedAt) return false;

    // Filtro Periodo
    if (filtri.periodoTipo === 'mese' && filtri.meseAnno) {
      if (!lav.data.startsWith(filtri.meseAnno)) return false;
    } else if (filtri.periodoTipo === 'anno' && filtri.anno) {
      if (!lav.data.startsWith(`${filtri.anno}-`)) return false;
    } else if (filtri.periodoTipo === 'custom') {
      if (filtri.dataInizio && lav.data < filtri.dataInizio) return false;
      if (filtri.dataFine && lav.data > filtri.dataFine) return false;
    }

    // Filtro Ambito
    if (filtri.ambito !== 'tutti' && lav.tipo !== filtri.ambito) return false;

    // Filtro Cliente
    if (filtri.clienteId && lav.proprietarioId !== filtri.clienteId) return false;

    // Filtro Terreno
    if (filtri.terrenoId && lav.terrenoId !== filtri.terrenoId) return false;

    // Filtro Squadra
    if (filtri.squadraId && lav.squadraId !== filtri.squadraId) return false;

    // Filtro Attività
    if (filtri.attivitaId && lav.attivitaId !== filtri.attivitaId) return false;

    // Filtro Stato Pagamento
    if (filtri.statoPagamento && filtri.statoPagamento !== 'tutti') {
      if (lav.tipo !== 'terzi' || lav.statoPagamento !== filtri.statoPagamento) return false;
    }

    // Filtro Singola Persona / Persone
    if (filtri.personaIds && filtri.personaIds.length > 0) {
      const assegnate = lavoroPersone.filter(lp => lp.lavoroId === lav.id);
      const presente = assegnate.some(lp => filtri.personaIds!.includes(lp.personaId));
      if (!presente) return false;
    }

    return true;
  });

  // 2. Costruisci righe dettagliate
  const righe: RigaEstrazioneDettaglio[] = [];
  const mapClienti = new Map<string, RiepilogoClienteMensile>();
  const mapPersone = new Map<string, RiepilogoPersonaMensile>();
  const mapTerreni = new Map<string, RiepilogoTerrenoMensile>();

  let totaleValore = 0;
  let totaleValoreTerzi = 0;
  let totaleValoreAzienda = 0;
  let totaleDaSaldare = 0;
  let totaleSaldato = 0;
  let totaleGiornateUomo = 0;

  for (const lav of lavoriFiltrati) {
    const terreno = terreniMap.get(lav.terrenoId);
    const cliente = proprietariMap.get(lav.proprietarioId);
    const assPersone = lavoroPersone.filter(lp => lp.lavoroId === lav.id);

    const personeCoinvolte = assPersone.map(ap => ({
      persona: personeMap.get(ap.personaId) || { id: ap.personaId, nome: 'Operatore', isDemo: false, deletedAt: null },
      quota: ap.quotaGiornata ?? 1
    }));

    // Se c'è un filtro su singole persone, calcola quota specifica
    let quotaPersonaSelezionata: QuotaGiornata | undefined;
    let valoreProQuotaEuro: number | undefined;

    if (filtri.personaIds && filtri.personaIds.length === 1) {
      const targetId = filtri.personaIds[0];
      const match = assPersone.find(ap => ap.personaId === targetId);
      if (match) {
        quotaPersonaSelezionata = match.quotaGiornata ?? 1;
        // Valore pro quota economico
        if (lav.giornateUomoTotali > 0) {
          valoreProQuotaEuro = Number(((lav.prezzoFinale * quotaPersonaSelezionata) / lav.giornateUomoTotali).toFixed(2));
        }
      }
    }

    righe.push({
      lavoro: lav,
      terreno,
      cliente,
      personeCoinvolte,
      quotaPersonaSelezionata,
      valoreProQuotaEuro
    });

    // Aggiorna totali generali
    const isSingolaPersona = Boolean(filtri.personaIds && filtri.personaIds.length === 1);
    const prezzo = (isSingolaPersona && valoreProQuotaEuro !== undefined)
      ? valoreProQuotaEuro
      : (lav.prezzoFinale ?? 0);
    const giornate = (isSingolaPersona && quotaPersonaSelezionata !== undefined)
      ? quotaPersonaSelezionata
      : lav.giornateUomoTotali;

    totaleValore += prezzo;
    totaleGiornateUomo += giornate;

    if (lav.tipo === 'terzi') {
      totaleValoreTerzi += prezzo;
      if (lav.statoPagamento === 'saldato') totaleSaldato += prezzo;
      else totaleDaSaldare += prezzo;
    } else {
      totaleValoreAzienda += prezzo;
    }

    // Aggrega per Cliente (solo per lavori su terzi)
    if (cliente && (lav.tipo === 'terzi' || cliente.tipo === 'terzo')) {
      let rc = mapClienti.get(cliente.id);
      if (!rc) {
        rc = {
          cliente,
          lavoriCount: 0,
          giornateUomoTotali: 0,
          importoTotale: 0,
          importoDaSaldare: 0,
          importoSaldato: 0,
          lavoroIds: []
        };
        mapClienti.set(cliente.id, rc);
      }
      rc.lavoriCount++;
      rc.giornateUomoTotali += giornate;
      rc.importoTotale += prezzo;
      if (lav.statoPagamento === 'saldato') {
        rc.importoSaldato += prezzo;
      } else {
        rc.importoDaSaldare += prezzo;
        // Salva solo gli ID dei lavori da saldare
        rc.lavoroIds.push(lav.id);
      }
    }

    // Aggrega per Persona
    for (const pCoinv of personeCoinvolte) {
      let rp = mapPersone.get(pCoinv.persona.id);
      if (!rp) {
        rp = {
          persona: pCoinv.persona,
          giornateIntere: 0,
          mezzeGiornate: 0,
          giornateEquivalenti: 0,
          giornateSuProprio: 0,
          giornateSuTerzi: 0,
          valoreProQuotaTotale: 0
        };
        mapPersone.set(pCoinv.persona.id, rp);
      }
      if (pCoinv.quota === 1) rp.giornateIntere++;
      else rp.mezzeGiornate++;
      rp.giornateEquivalenti += pCoinv.quota;

      if (lav.tipo === 'terzi') rp.giornateSuTerzi += pCoinv.quota;
      else rp.giornateSuProprio += pCoinv.quota;

      if (lav.giornateUomoTotali > 0) {
        const valoreInteroLavoro = lav.prezzoFinale ?? 0;
        rp.valoreProQuotaTotale += (valoreInteroLavoro * pCoinv.quota) / lav.giornateUomoTotali;
      }
    }

    // Aggrega per Terreno
    if (terreno) {
      let rt = mapTerreni.get(terreno.id);
      if (!rt) {
        rt = {
          terreno,
          lavoriCount: 0,
          giornateUomoTotali: 0,
          superficieTotaleHa: 0,
          valoreTotaleEuro: 0
        };
        mapTerreni.set(terreno.id, rt);
      }
      rt.lavoriCount++;
      rt.giornateUomoTotali += giornate;
      rt.superficieTotaleHa += lav.superficieLavorataHa ?? 0;
      rt.valoreTotaleEuro += prezzo;
    }
  }

  // Format decimali per persona
  for (const rp of mapPersone.values()) {
    rp.giornateEquivalenti = Number(rp.giornateEquivalenti.toFixed(1));
    rp.giornateSuProprio = Number(rp.giornateSuProprio.toFixed(1));
    rp.giornateSuTerzi = Number(rp.giornateSuTerzi.toFixed(1));
    rp.valoreProQuotaTotale = Number(rp.valoreProQuotaTotale.toFixed(2));
  }

  return {
    righe,
    riepilogoClienti: Array.from(mapClienti.values()),
    riepilogoPersone: Array.from(mapPersone.values()),
    riepilogoTerreni: Array.from(mapTerreni.values()),
    totali: {
      lavoriCount: lavoriFiltrati.length,
      giornateUomoTotali: Number(totaleGiornateUomo.toFixed(1)),
      valoreTotaleEuro: Number(totaleValore.toFixed(2)),
      valoreContoTerziEuro: Number(totaleValoreTerzi.toFixed(2)),
      valoreAziendaEuro: Number(totaleValoreAzienda.toFixed(2)),
      daSaldareEuro: Number(totaleDaSaldare.toFixed(2)),
      saldatoEuro: Number(totaleSaldato.toFixed(2))
    }
  };
}
