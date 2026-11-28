// SPDX-License-Identifier: AGPL-3.0-or-later
import { describe, it, expect } from 'vitest';
import { calcolaBilancioTerreno, ripartisciSpesaSuTerreni } from '../domain/speseTerreno';
import { Lavoro, Trattamento, LottoMagazzino, SpesaTerreno, Raccolto } from '../domain/types';

describe('speseTerreno', () => {
  it('ripartisce spese multi-terreno in proporzione agli ettari compensando i centesimi', () => {
    const spese = ripartisciSpesaSuTerreni({
      terreniSelezionati: [
        { id: 't1', superficieHa: 1.0 },
        { id: 't2', superficieHa: 1.3 },
        { id: 't3', superficieHa: 0.7 },
      ],
      data: '2026-04-02',
      categoria: 'fitosanitari_concimi',
      descrizione: 'Pedana concime organico',
      costoTotaleComplessivoEuro: 1000,
      quantitaTotaleComplessiva: 40,
      unita: 'sacchi',
      fornitore: 'Consorzio Agrario',
    });

    expect(spese).toHaveLength(3);
    const totCost = Number(spese.reduce((a, s) => a + s.costoTotaleEuro, 0).toFixed(2));
    const totQty = Number(spese.reduce((a, s) => a + s.quantita, 0).toFixed(2));
    expect(totCost).toBe(1000);
    expect(totQty).toBe(40);
    expect(spese[0].costoTotaleEuro).toBeCloseTo(333.33, 2);
  });

  it('calcola bilancio terreno con normalizzazione kg->q, esclusione lavori terzi e filtro anno', () => {
    const lavori: Lavoro[] = [
      {
        id: 'lav_prop_2026',
        data: '2026-03-10',
        tipo: 'proprio',
        proprietarioId: 'p_io',
        terrenoId: 't1',
        campagnaId: 'c1',
        attivitaId: 'potatura_secca',
        modalita: 'manuale',
        strumentoId: 'forbici_manuali',
        durataCantiere: 1,
        giornateUomoTotali: 1,
        vocePrezziarioId: 'v_1',
        prezzoCalcolato: 200,
        prezzoFinale: 200,
        carburanteLitriStimati: 5,
        carburanteCostoStimatoEuro: 6.25,
        statoPagamento: 'non_applicabile',
        isDemo: false,
        createdAt: '2026-03-10T10:00:00Z',
        updatedAt: '2026-03-10T10:00:00Z',
        deletedAt: null,
      },
      {
        id: 'lav_terzi_2026',
        data: '2026-04-10',
        tipo: 'terzi',
        proprietarioId: 'p_ext',
        terrenoId: 't1',
        campagnaId: 'c1',
        attivitaId: 'trinciatura',
        modalita: 'mezzo',
        strumentoId: 'trincia',
        durataCantiere: 1,
        giornateUomoTotali: 1,
        vocePrezziarioId: 'v_2',
        prezzoCalcolato: 999,
        prezzoFinale: 999,
        statoPagamento: 'da_saldare',
        isDemo: false,
        createdAt: '2026-04-10T10:00:00Z',
        updatedAt: '2026-04-10T10:00:00Z',
        deletedAt: null,
      },
      {
        id: 'lav_prop_2025',
        data: '2025-11-10',
        tipo: 'proprio',
        proprietarioId: 'p_io',
        terrenoId: 't1',
        campagnaId: 'c0',
        attivitaId: 'potatura_secca',
        modalita: 'manuale',
        strumentoId: 'forbici_manuali',
        durataCantiere: 1,
        giornateUomoTotali: 1,
        vocePrezziarioId: 'v_1',
        prezzoCalcolato: 500,
        prezzoFinale: 500,
        statoPagamento: 'non_applicabile',
        isDemo: false,
        createdAt: '2025-11-10T10:00:00Z',
        updatedAt: '2025-11-10T10:00:00Z',
        deletedAt: null,
      },
    ];

    const magazzino: LottoMagazzino[] = [
      {
        id: 'lot_1',
        prodottoId: 'rame_ossicloruro',
        quantitaIniziale: 10,
        quantitaResidua: 6,
        unita: 'kg',
        dataAcquisto: '2026-02-01',
        prezzoTotaleEuro: 150,
        deletedAt: null,
      },
    ];

    const trattamenti: Trattamento[] = [
      {
        id: 'tr_2026',
        dataFatto: '2026-05-15',
        tipo: 'fitosanitario',
        prodottoId: 'rame_ossicloruro',
        dose: '2 kg/ha',
        lottoMagazzinoId: 'lot_1',
        quantitaTotaleProdotto: 4, // 4/10 * 150 = 60 €
        carburanteLitriStimati: 8,
        carburanteCostoStimatoEuro: 10,
        avversitaIds: ['peronospora'],
        terrenoId: 't1',
        campagnaId: 'c1',
        prossimoData: null,
        prossimoIntervalloGiorni: null,
        notificaAnticipoGiorni: 2,
        stato: 'fatto',
        isDemo: false,
        createdAt: '2026-05-15T10:00:00Z',
        updatedAt: '2026-05-15T10:00:00Z',
        deletedAt: null,
      },
    ];

    const spese: SpesaTerreno[] = [
      {
        id: 'sp_2026',
        terrenoId: 't1',
        data: '2026-02-01',
        categoria: 'palificazione_struttura',
        descrizione: 'Pali sostituzione',
        quantita: 20,
        unita: 'pz',
        costoUnitarioEuro: 12,
        costoTotaleEuro: 240,
        isDemo: false,
        createdAt: '2026-02-01T10:00:00Z',
        deletedAt: null,
      },
    ];

    // 1500 kg a 80 €/q = 15 q * 80 = 1200 €
    const raccolti: Raccolto[] = [
      {
        id: 'rac_2026',
        campagnaId: 'c1',
        terrenoId: 't1',
        anno: 2026,
        dataInizio: '2026-09-20',
        dataFine: '2026-09-20',
        quantita: 1500,
        unita: 'kg',
        destinazione: 'vendita',
        prezzoUnitario: 80,
        resa: null,
        isDemo: false,
        deletedAt: null,
      },
    ];

    const bilancio2026 = calcolaBilancioTerreno('t1', 2, lavori, trattamenti, magazzino, spese, raccolti, {
      anno: 2026,
    });
    expect(bilancio2026.costoManodoperaLavoriEuro).toBe(200);
    expect(bilancio2026.costoFitosanitariMagazzinoEuro).toBe(60);
    expect(bilancio2026.costoSpeseMaterialiEuro).toBe(240);
    expect(bilancio2026.costoCarburanteStimatoEuro).toBe(16.25);
    expect(bilancio2026.totaleCostiEuro).toBe(516.25);
    expect(bilancio2026.totaleRicaviRaccoltiEuro).toBe(1200);
    expect(bilancio2026.margineNettoEuro).toBe(683.75);
    expect(bilancio2026.costoPerEttaroEuro).toBe(258.13);

    // Con superficieHa = 0 non deve generare Infinity o NaN
    const zeroHa = calcolaBilancioTerreno('t1', 0, lavori, trattamenti, magazzino, spese, raccolti, {
      anno: 2026,
    });
    expect(zeroHa.costoPerEttaroEuro).toBe(0);
    expect(zeroHa.marginePerEttaroEuro).toBe(0);

    // Inclusione lavori terzi esplicita
    const conTerzi = calcolaBilancioTerreno('t1', 2, lavori, trattamenti, magazzino, spese, raccolti, {
      anno: 2026,
      includiLavoriTerzi: true,
    });
    expect(conTerzi.costoManodoperaLavoriEuro).toBe(1199);
  });
});
