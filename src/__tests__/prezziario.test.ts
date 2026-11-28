// SPDX-License-Identifier: AGPL-3.0-or-later
import { describe, it, expect } from 'vitest';
import {
  calcolaValoreDaPrezziario,
  trovaVocePrezziario,
  elaboraEstrazioneMensile,
} from '../domain/prezziario';
import { VocePrezziario, Lavoro, LavoroPersona, Persona, Terreno, Proprietario } from '../domain/types';

function creaVoce(overrides: Partial<VocePrezziario>): VocePrezziario {
  return {
    id: 'v_1',
    attivitaId: 'potatura_secca',
    colturaId: 'vigneto',
    strumentoId: '*',
    modalitaCalcolo: 'per_persona',
    importoGiornata: 140,
    importoMezzaGiornata: 80,
    importoPerEttaro: 120,
    validaDal: '2020-01-01',
    validaAl: null,
    isSistema: false,
    ...overrides,
  };
}

describe('prezziario', () => {
  it('calcola correttamente tutte e 5 le modalita tariffarie e gli adeguamenti cliente', () => {
    // 1. per_persona
    const p1 = calcolaValoreDaPrezziario({
      voce: creaVoce({ modalitaCalcolo: 'per_persona', importoGiornata: 140, importoMezzaGiornata: 80 }),
      quotePersone: [1, 1, 0.5],
    });
    expect(p1.giornateUomoTotali).toBe(2.5);
    expect(p1.prezzoBase).toBe(360);
    expect(p1.prezzoFinale).toBe(360);

    // 2. per_ettaro standard e con minimoUscitaEuro
    const voceHa = creaVoce({
      modalitaCalcolo: 'per_ettaro',
      importoPerEttaro: 100,
      minimoUscitaEuro: 90,
    });
    const haStandard = calcolaValoreDaPrezziario({
      voce: voceHa,
      quotePersone: [1],
      superficieHa: 2.5,
    });
    expect(haStandard.prezzoBase).toBe(250);

    const haMinimo = calcolaValoreDaPrezziario({
      voce: voceHa,
      quotePersone: [0.5],
      superficieHa: 0.4,
    });
    expect(haMinimo.prezzoBase).toBe(90);

    // 3. per_cantiere (1 gg vs 0.5 gg)
    const voceCantiere = creaVoce({
      modalitaCalcolo: 'per_cantiere',
      importoGiornata: 420,
      importoMezzaGiornata: 240,
    });
    expect(
      calcolaValoreDaPrezziario({
        voce: voceCantiere,
        quotePersone: [1, 1, 1],
        durataCantiere: 1,
      }).prezzoFinale
    ).toBe(420);
    expect(
      calcolaValoreDaPrezziario({
        voce: voceCantiere,
        quotePersone: [0.5, 0.5],
        durataCantiere: 0.5,
      }).prezzoFinale
    ).toBe(240);

    // 4. misto_cantiere_ettaro
    const voceMisto = creaVoce({
      modalitaCalcolo: 'misto_cantiere_ettaro',
      importoGiornata: 150,
      importoMezzaGiornata: 90,
      importoPerEttaro: 60,
    });
    const misto = calcolaValoreDaPrezziario({
      voce: voceMisto,
      quotePersone: [1, 0.5],
      durataCantiere: 1,
      superficieHa: 3,
      adeguamentoClientePct: 10,
    });
    expect(misto.prezzoBase).toBe(330); // 150 + 3*60
    expect(misto.prezzoFinale).toBe(363); // +10%

    // 5. forfettario + adeguamento negativo oltre -100% bloccato a 0
    const forfait = calcolaValoreDaPrezziario({
      voce: creaVoce({ modalitaCalcolo: 'forfettario', importoGiornata: 500 }),
      quotePersone: [1, 1],
      adeguamentoClientePct: -120,
    });
    expect(forfait.prezzoBase).toBe(500);
    expect(forfait.prezzoFinale).toBe(0);

    // 6. nessuna voce
    const vuoto = calcolaValoreDaPrezziario({ voce: null, quotePersone: [1, 0.5] });
    expect(vuoto.prezzoFinale).toBe(0);
    expect(vuoto.giornateUomoTotali).toBe(1.5);
  });

  it('risolve voce prezziario con priorita coltura specifica -> wildcard * -> fallback e date validita', () => {
    const voci: VocePrezziario[] = [
      creaVoce({ id: 'generale', attivitaId: 'trinciatura', colturaId: '*', importoPerEttaro: 70 }),
      creaVoce({
        id: 'frutteto_2026',
        attivitaId: 'trinciatura',
        colturaId: 'frutteto',
        strumentoId: 'trincia',
        importoPerEttaro: 95,
        validaDal: '2026-01-01',
        validaAl: '2026-12-31',
      }),
    ];

    expect(
      trovaVocePrezziario(voci, {
        attivitaId: 'trinciatura',
        colturaId: 'frutteto',
        strumentoId: 'trincia',
        data: '2026-06-15',
      })?.id
    ).toBe('frutteto_2026');

    expect(
      trovaVocePrezziario(voci, {
        attivitaId: 'trinciatura',
        colturaId: 'frutteto',
        strumentoId: 'trincia',
        data: '2025-06-15',
      })?.id
    ).toBe('generale');

    expect(
      trovaVocePrezziario(voci, {
        attivitaId: 'trinciatura',
        colturaId: 'agrumeto',
        data: '2026-06-15',
      })?.id
    ).toBe('generale');
  });

  it('filtra estrazione mensile per statoPagamento escludendo proprio e ripartisce pro-quota per operatore', () => {
    const propIo: Proprietario = { id: 'p_io', nome: 'Azienda Mia', tipo: 'io', isDemo: false, deletedAt: null };
    const cliente: Proprietario = { id: 'p_c1', nome: 'Cliente Rossi', tipo: 'terzo', isDemo: false, deletedAt: null };
    const terrenoProprio: Terreno = {
      id: 't_1',
      proprietarioId: 'p_io',
      nome: 'Campo Nord',
      colturaId: 'vigneto',
      superficieHa: 2,
      isDemo: false,
      deletedAt: null,
    };
    const terrenoTerzo: Terreno = {
      id: 't_2',
      proprietarioId: 'p_c1',
      nome: 'Campo Rossi',
      colturaId: 'uliveto',
      superficieHa: 3,
      isDemo: false,
      deletedAt: null,
    };
    const persA: Persona = { id: 'op_a', nome: 'Luca', isDemo: false, deletedAt: null };
    const persB: Persona = { id: 'op_b', nome: 'Sara', isDemo: false, deletedAt: null };

    const lavori: Lavoro[] = [
      {
        id: 'l_prop',
        data: '2026-05-10',
        tipo: 'proprio',
        proprietarioId: 'p_io',
        terrenoId: 't_1',
        campagnaId: 'c_1',
        attivitaId: 'potatura_secca',
        modalita: 'manuale',
        strumentoId: 'forbici_manuali',
        durataCantiere: 1,
        giornateUomoTotali: 1.5,
        vocePrezziarioId: 'v_1',
        prezzoCalcolato: 180,
        prezzoFinale: 180,
        statoPagamento: 'da_saldare', // Anche con dato sporco deve restare fuori dal filtro terzi
        isDemo: false,
        createdAt: '2026-05-10T10:00:00Z',
        updatedAt: '2026-05-10T10:00:00Z',
        deletedAt: null,
      },
      {
        id: 'l_t_unpaid',
        data: '2026-05-12',
        tipo: 'terzi',
        proprietarioId: 'p_c1',
        terrenoId: 't_2',
        campagnaId: 'c_2',
        attivitaId: 'trinciatura',
        modalita: 'mezzo',
        strumentoId: 'trincia',
        durataCantiere: 1,
        giornateUomoTotali: 2,
        vocePrezziarioId: 'v_1',
        prezzoCalcolato: 300,
        prezzoFinale: 300,
        statoPagamento: 'da_saldare',
        isDemo: false,
        createdAt: '2026-05-12T10:00:00Z',
        updatedAt: '2026-05-12T10:00:00Z',
        deletedAt: null,
      },
      {
        id: 'l_t_paid',
        data: '2026-05-18',
        tipo: 'terzi',
        proprietarioId: 'p_c1',
        terrenoId: 't_2',
        campagnaId: 'c_2',
        attivitaId: 'trinciatura',
        modalita: 'mezzo',
        strumentoId: 'trincia',
        durataCantiere: 0.5,
        giornateUomoTotali: 0.5,
        vocePrezziarioId: 'v_1',
        prezzoCalcolato: 100,
        prezzoFinale: 100,
        statoPagamento: 'saldato',
        isDemo: false,
        createdAt: '2026-05-18T10:00:00Z',
        updatedAt: '2026-05-18T10:00:00Z',
        deletedAt: null,
      },
    ];

    const lavoroPersone: LavoroPersona[] = [
      { id: 'lp1', lavoroId: 'l_prop', personaId: 'op_a', quotaGiornata: 1 },
      { id: 'lp2', lavoroId: 'l_prop', personaId: 'op_b', quotaGiornata: 0.5 },
      { id: 'lp3', lavoroId: 'l_t_unpaid', personaId: 'op_a', quotaGiornata: 1 },
      { id: 'lp4', lavoroId: 'l_t_unpaid', personaId: 'op_b', quotaGiornata: 1 },
      { id: 'lp5', lavoroId: 'l_t_paid', personaId: 'op_a', quotaGiornata: 0.5 },
    ];

    const soloDaSaldare = elaboraEstrazioneMensile({
      lavori,
      lavoroPersone,
      persone: [persA, persB],
      terreni: [terrenoProprio, terrenoTerzo],
      proprietari: [propIo, cliente],
      squadre: [],
      filtri: {
        periodoTipo: 'mese',
        meseAnno: '2026-05',
        ambito: 'tutti',
        statoPagamento: 'da_saldare',
      },
    });
    expect(soloDaSaldare.totali.lavoriCount).toBe(1);
    expect(soloDaSaldare.righe[0].lavoro.id).toBe('l_t_unpaid');
    expect(soloDaSaldare.totali.daSaldareEuro).toBe(300);

    const perLuca = elaboraEstrazioneMensile({
      lavori,
      lavoroPersone,
      persone: [persA, persB],
      terreni: [terrenoProprio, terrenoTerzo],
      proprietari: [propIo, cliente],
      squadre: [],
      filtri: {
        periodoTipo: 'mese',
        meseAnno: '2026-05',
        ambito: 'tutti',
        personaIds: ['op_a'],
      },
    });
    // l_prop: 1/1.5*180 = 120; l_t_unpaid: 1/2*300 = 150; l_t_paid: 0.5/0.5*100 = 100
    expect(perLuca.totali.giornateUomoTotali).toBe(2.5);
    expect(perLuca.totali.valoreTotaleEuro).toBe(370);
    expect(perLuca.riepilogoClienti[0].lavoroIds).toEqual(['l_t_unpaid']);
  });
});
