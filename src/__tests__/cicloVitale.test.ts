// SPDX-License-Identifier: AGPL-3.0-or-later
import { describe, it, expect } from 'vitest';
import {
  giornoDellAnno,
  getFasiPerColtura,
  calcolaStatoCicloVitale,
} from '../domain/cicloVitale';
import { Terreno, VarietaColturale, Campagna } from '../domain/types';

describe('cicloVitale', () => {
  it('calcola giornoDellAnno immune da cambi DST e anni bisestili', () => {
    expect(giornoDellAnno(new Date(2026, 0, 1, 12, 0, 0))).toBe(1);
    // Giorno cambio ora legale in Italia (ultima domenica marzo 2026 -> 29 marzo, DOY = 31+28+29 = 88)
    expect(giornoDellAnno(new Date(2026, 2, 29, 23, 0, 0))).toBe(88);
    expect(giornoDellAnno(new Date(2026, 11, 31, 12, 0, 0))).toBe(365);
    expect(giornoDellAnno(new Date(2024, 11, 31, 12, 0, 0))).toBe(366);
  });

  it('supporta tutte le 5 colture arboree fenologiche e gestisce colture sconosciute', () => {
    expect(getFasiPerColtura('vigneto')?.length).toBeGreaterThanOrEqual(5);
    expect(getFasiPerColtura('uliveto')?.length).toBeGreaterThanOrEqual(5);
    expect(getFasiPerColtura('frutteto')?.length).toBeGreaterThanOrEqual(5);
    expect(getFasiPerColtura('agrumeto')?.length).toBeGreaterThanOrEqual(4);
    expect(getFasiPerColtura('frutta_guscio')?.length).toBeGreaterThanOrEqual(4);
    expect(getFasiPerColtura('seminativo_inesistente')).toBeNull();
  });

  it('calibra ciclo vitale per latitudine e osservazioni di campagna confermate', () => {
    const terrenoSud: Terreno = {
      id: 't_sud',
      proprietarioId: 'p1',
      nome: 'Pescheto Etna',
      colturaId: 'frutteto',
      superficieHa: 1.5,
      lat: 37.6,
      isDemo: false,
      deletedAt: null,
    };
    const varietaMedia: VarietaColturale = {
      id: 'var_m',
      colturaId: 'frutteto',
      nome: 'Nettarina',
      epocaMaturazione: 'media',
      noteAgronomiche: '',
      sensibilitaPrincipali: [],
    };
    const statoSud = calcolaStatoCicloVitale({
      terreno: terrenoSud,
      varieta: varietaMedia,
      dataRiferimento: new Date('2026-05-15T10:00:00'),
    });
    expect(statoSud).not.toBeNull();
    expect(statoSud!.scostamentoGiorni).toBe(-8);

    const terrenoVigna: Terreno = {
      id: 't_v',
      proprietarioId: 'p1',
      nome: 'Vigna Chianti',
      colturaId: 'vigneto',
      superficieHa: 1.4,
      lat: 43.4,
      isDemo: false,
      deletedAt: null,
    };
    const varietaVigna: VarietaColturale = {
      id: 'sangiovese',
      colturaId: 'vigneto',
      nome: 'Sangiovese',
      epocaMaturazione: 'medio_tardiva',
      giorniInvaiaturaMaturazione: 45,
      noteAgronomiche: '',
      sensibilitaPrincipali: [],
    };
    const campagnaConInvaiatura: Campagna = {
      id: 'c_2026',
      terrenoId: 't_v',
      anno: 2026,
      nome: 'Campagna 2026',
      dataInizio: '2026-01-01',
      dataFine: '2026-12-31',
      fasiOsservate: [
        { faseId: 'invaiatura', dataOsservata: '2026-08-05' },
      ],
      isDemo: false,
      deletedAt: null,
    };
    const statoVigna = calcolaStatoCicloVitale({
      terreno: terrenoVigna,
      varieta: varietaVigna,
      campagna: campagnaConInvaiatura,
      dataRiferimento: new Date('2026-08-10T10:00:00'),
    });
    expect(statoVigna!.faseConfermataManualmente).toBe(true);
    expect(statoVigna!.dataRaccoltaStimata).toBe('2026-09-19'); // 2026-08-05 + 45 gg
  });
});
