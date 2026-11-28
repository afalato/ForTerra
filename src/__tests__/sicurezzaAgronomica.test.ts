// SPDX-License-Identifier: AGPL-3.0-or-later
import { describe, it, expect } from 'vitest';
import {
  verificaTempoDiCarenza,
  calcolaBilancioRameAnnuo,
  calcolaMiscelaBotte,
} from '../domain/sicurezzaAgronomica';
import { Prodotto, Trattamento } from '../domain/types';

const PRODOTTO_RAME: Prodotto = {
  id: 'prod_rame_test',
  nome: 'Ossicloruro 30%',
  principioAttivo: 'Rame da ossicloruro',
  tempoCarenzaGiorni: 20,
  carenzaPerColtura: {
    vigneto: 10,
    uliveto: 30,
  },
  percentualeRameMetallo: 30,
  ammessoBio: true,
  unitaDefault: 'kg',
  isSistema: false,
};

function creaTrattamento(overrides: Partial<Trattamento>): Trattamento {
  return {
    id: 'tr_1',
    dataFatto: '2026-08-20',
    tipo: 'fitosanitario',
    prodottoId: 'prod_rame_test',
    dose: '3 kg/ha',
    avversitaIds: ['peronospora'],
    terrenoId: 'ter_1',
    campagnaId: 'camp_1',
    prossimoData: null,
    prossimoIntervalloGiorni: null,
    notificaAnticipoGiorni: 2,
    stato: 'fatto',
    isDemo: false,
    createdAt: '2026-08-20T09:00:00Z',
    updatedAt: '2026-08-20T09:00:00Z',
    deletedAt: null,
    ...overrides,
  };
}

describe('sicurezzaAgronomica', () => {
  it('applica carenzaPerColtura specifica e verifica sicurezza raccolta per terreno', () => {
    const trattamenti = [
      creaTrattamento({ id: 'tr_vigneto', terrenoId: 't_vigna', dataFatto: '2026-09-01' }),
      creaTrattamento({ id: 'tr_pianificato', terrenoId: 't_vigna', dataFatto: '2026-09-08', stato: 'pianificato' }),
    ];

    // Su vigneto vale carenzaPerColtura.vigneto = 10 giorni -> fino a 2026-09-10 violazione, da 2026-09-11 OK
    const vFail = verificaTempoDiCarenza({
      dataRaccolta: '2026-09-10',
      colturaId: 'vigneto',
      terrenoId: 't_vigna',
      trattamenti,
      prodotti: [PRODOTTO_RAME],
    });
    expect(vFail).toHaveLength(1);
    expect(vFail[0].giorniCarenza).toBe(10);

    const vPass = verificaTempoDiCarenza({
      dataRaccolta: '2026-09-11',
      colturaId: 'vigneto',
      terrenoId: 't_vigna',
      trattamenti,
      prodotti: [PRODOTTO_RAME],
    });
    expect(vPass).toHaveLength(0);

    // Su uliveto vale carenzaPerColtura.uliveto = 30 giorni -> ancora in carenza l'11 settembre
    const vUlivo = verificaTempoDiCarenza({
      dataRaccolta: '2026-09-11',
      colturaId: 'uliveto',
      terrenoId: 't_vigna',
      trattamenti,
      prodotti: [PRODOTTO_RAME],
    });
    expect(vUlivo).toHaveLength(1);
    expect(vUlivo[0].giorniCarenza).toBe(30);
  });

  it('monitora il tetto europeo dei 4.0 kg/ha/anno di rame metallo', () => {
    const trattamenti = [
      creaTrattamento({ id: 'cu_1', dataFatto: '2026-05-05', rameMetalloKgHa: 1.5 }),
      creaTrattamento({
        id: 'cu_2',
        dataFatto: '2026-06-12',
        quantitaTotaleProdotto: 20, // 20 kg su 2 ha * 30% = 3.0 kg/ha -> totale 4.5 > 4.0
      }),
    ];

    const bilancio = calcolaBilancioRameAnnuo({
      anno: 2026,
      terrenoId: 'ter_1',
      superficieHa: 2.0,
      trattamenti,
      prodotti: [PRODOTTO_RAME],
    });

    expect(bilancio.rameTotaleKgHa).toBeCloseTo(4.5, 2);
    expect(bilancio.limiteKgHa).toBe(4.0);
    expect(bilancio.superato).toBe(true);
    expect(bilancio.percentualeUtilizzata).toBe(100);
    expect(bilancio.residuoKgHa).toBe(0);
    expect(bilancio.trattamentiRameiciCount).toBe(2);
  });

  it('calcola miscela botte esatta con botti piene e botte residua per g/hl e L/ha', () => {
    const perEttolitro = calcolaMiscelaBotte({
      superficieHa: 1.5,
      volumeAcquaLHa: 500, // 750 L totali
      capacitaBotteLitri: 500, // 1 botte da 500 + 1 da 250
      doseValore: 200,
      doseUnita: 'g/hl',
    });
    expect(perEttolitro.acquaTotaleLitri).toBe(750);
    expect(perEttolitro.numeroBottiPiene).toBe(1);
    expect(perEttolitro.litriBotteParziale).toBe(250);
    expect(perEttolitro.dosePerBottePiena).toBe(1000);
    expect(perEttolitro.dosePerBotteParziale).toBe(500);
    expect(perEttolitro.quantitaTotaleProdotto).toBeCloseTo(1.5, 3);
    expect(perEttolitro.unitaTotale).toBe('kg');

    const perEttaro = calcolaMiscelaBotte({
      superficieHa: 2.0,
      volumeAcquaLHa: 400, // 800 L totali
      capacitaBotteLitri: 400, // 2 botti esatte
      doseValore: 1.5,
      doseUnita: 'L/ha',
    });
    expect(perEttaro.numeroBottiPiene).toBe(2);
    expect(perEttaro.litriBotteParziale).toBe(0);
    expect(perEttaro.quantitaTotaleProdotto).toBe(3);
    expect(perEttaro.unitaTotale).toBe('L');
    expect(perEttaro.dosePerBottePiena).toBe(1.5);
  });
});
