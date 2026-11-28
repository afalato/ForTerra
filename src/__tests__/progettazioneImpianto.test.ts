// SPDX-License-Identifier: AGPL-3.0-or-later
import { describe, it, expect } from 'vitest';
import {
  PRESET_IMPIANTI,
  getPresetById,
  getDefaultPresetForColtura,
  wgs84ToMetri,
  metriToWgs84,
  calcolaAreaPoligonoM2,
  calcolaPerimetroM,
  calcolaLunghezzaPolilineaM,
  calcolaPoligonoOffsetAnisotropo,
  calcolaProgettoImpianto,
  trovaOrientamentiOttimali,
} from '../domain/progettazioneImpianto';
import { SEED_MATERIALI } from '../db/seed/materiali';
import { CoordinatePunto } from '../domain/types';

const RETTANGOLO_100X80: CoordinatePunto[] = [
  { x: 0, y: 0 },
  { x: 100, y: 0 },
  { x: 100, y: 80 },
  { x: 0, y: 80 },
];

// Poligono concavo a L (100x80 meno quadrante nord-est 40x40 => area 6400 m2)
const POLIGONO_L: CoordinatePunto[] = [
  { x: 0, y: 0 },
  { x: 100, y: 0 },
  { x: 100, y: 40 },
  { x: 60, y: 40 },
  { x: 60, y: 80 },
  { x: 0, y: 80 },
];

describe('progettazioneImpianto', () => {
  it('copre tutte le colture arboree multi-coltura nei preset CAD', () => {
    expect(PRESET_IMPIANTI.length).toBeGreaterThanOrEqual(12);
    const colture = new Set(PRESET_IMPIANTI.map((p) => p.coltura));
    expect(colture.has('vigneto')).toBe(true);
    expect(colture.has('uliveto')).toBe(true);
    expect(colture.has('frutteto')).toBe(true);
    expect(colture.has('agrumeto')).toBe(true);
    expect(colture.has('frutta_guscio')).toBe(true);
    expect(colture.has('actinidia')).toBe(true);

    expect(getPresetById('uliveto_superintensivo')?.tipoForma).toBe('siepe_superintensiva');
    expect(getDefaultPresetForColtura('frutteto').coltura).toBe('frutteto');
  });

  it('converte andata e ritorno WGS84 <-> metri locali con precisione centimetrica', () => {
    const lat0 = 43.4612;
    const lng0 = 11.312;
    const punto = { lat: 43.4621, lng: 11.3135 };
    const metri = wgs84ToMetri(punto.lat, punto.lng, lat0, lng0);
    const back = metriToWgs84(metri.x, metri.y, lat0, lng0);

    expect(back.lat).toBeCloseTo(punto.lat, 6);
    expect(back.lng).toBeCloseTo(punto.lng, 6);
    expect(metri.x).toBeGreaterThan(100);
    expect(metri.y).toBeGreaterThan(80);
  });

  it('calcola area, perimetro e polilinea aperta correttamente', () => {
    expect(calcolaAreaPoligonoM2(RETTANGOLO_100X80)).toBeCloseTo(8000, 1);
    expect(calcolaPerimetroM(RETTANGOLO_100X80)).toBeCloseTo(360, 1);
    expect(calcolaAreaPoligonoM2(POLIGONO_L)).toBeCloseTo(6400, 1);

    const strada: CoordinatePunto[] = [
      { x: 0, y: 10 },
      { x: 30, y: 10 },
      { x: 30, y: 50 },
    ];
    expect(calcolaLunghezzaPolilineaM(strada)).toBeCloseTo(70, 3);
  });

  it('applica offset anisotropo (capezzagna testata vs laterale) e fallback su poligoni stretti', () => {
    const ridotto = calcolaPoligonoOffsetAnisotropo(RETTANGOLO_100X80, 5, 2);
    const minX = Math.min(...ridotto.map((p) => p.x));
    const maxX = Math.max(...ridotto.map((p) => p.x));
    const minY = Math.min(...ridotto.map((p) => p.y));
    const maxY = Math.max(...ridotto.map((p) => p.y));

    expect(maxX - minX).toBeCloseTo(90, 1); // 100 - 2*5
    expect(maxY - minY).toBeCloseTo(76, 1); // 80 - 2*2

    // Margini eccessivi non devono generare poligoni degeneri o NaN
    const fallback = calcolaPoligonoOffsetAnisotropo(
      [
        { x: 0, y: 0 },
        { x: 10, y: 0 },
        { x: 10, y: 10 },
        { x: 0, y: 10 },
      ],
      8,
      8
    );
    expect(fallback.length).toBeGreaterThanOrEqual(3);
  });

  it('sottrae ruderi poligonali e strade carraie a polilinea aperta dal calcolo impianto', () => {
    const base = calcolaProgettoImpianto({
      colturaImpianto: 'vigneto',
      presetId: 'vigneto_spalliera',
      tipoForma: 'filare',
      distanzaInterfilaM: 2.4,
      distanzaFilaM: 0.9,
      verticiPerimetro: POLIGONO_L,
      angoloGradi: 0,
      materialiCatalogo: SEED_MATERIALI,
    });

    const conOstacoli = calcolaProgettoImpianto({
      colturaImpianto: 'vigneto',
      presetId: 'vigneto_spalliera',
      tipoForma: 'filare',
      distanzaInterfilaM: 2.4,
      distanzaFilaM: 0.9,
      verticiPerimetro: POLIGONO_L,
      angoloGradi: 0,
      ostacoli: [
        {
          id: 'ost_rudere',
          tipo: 'rudere_tara',
          nome: 'Annesso rurale',
          vertici: [
            { x: 15, y: 15 },
            { x: 35, y: 15 },
            { x: 35, y: 30 },
            { x: 15, y: 30 },
          ],
        },
        {
          id: 'ost_strada',
          tipo: 'strada_carraia',
          nome: 'Strada poderale',
          larghezzaStradaM: 4,
          lineaGuida: [
            { x: 5, y: 50 },
            { x: 55, y: 50 },
          ],
        },
      ],
      materialiCatalogo: SEED_MATERIALI,
    });

    expect(base.superficieLordaHa).toBeCloseTo(0.64, 3);
    expect(conOstacoli.superficieOstacoliHa).toBeCloseTo(0.05, 3); // 300 m2 rudere + 200 m2 strada
    expect(conOstacoli.numeroVitiTotali).toBeLessThan(base.numeroVitiTotali);
    expect(conOstacoli.superficieNettaVitataHa).toBeLessThan(base.superficieNettaVitataHa);
  });

  it('previene loop infiniti con sesti nulli o negativi grazie alle guardie minime', () => {
    const progetto = calcolaProgettoImpianto({
      colturaImpianto: 'uliveto',
      presetId: 'uliveto_intensivo',
      tipoForma: 'quadro_rettangolo',
      verticiPerimetro: RETTANGOLO_100X80,
      distanzaInterfilaM: 0,
      distanzaFilaM: -2,
      distanzaPaliIntermediM: 0,
      lunghezzaMinimaFilareM: 0,
      materialiCatalogo: SEED_MATERIALI,
    });

    expect(progetto.numeroVitiTotali).toBeGreaterThan(0);
    expect(progetto.filariDettaglio.length).toBeGreaterThan(0);
  });

  it('calcola distinta materiali dinamica da catalogo, override prezzi e flag strutturali', () => {
    const progetto = calcolaProgettoImpianto({
      colturaImpianto: 'frutteto',
      presetId: 'frutteto_fusetto',
      tipoForma: 'fusetto_antigrandine',
      distanzaInterfilaM: 3.8,
      distanzaFilaM: 1.2,
      verticiPerimetro: RETTANGOLO_100X80,
      haPalificazione: true,
      haFili: true,
      haIrrigazione: true,
      haReteAntigrandine: true,
      haShelter: false,
      materialiCatalogo: SEED_MATERIALI,
      prezziOverride: {
        astone_frutteto: 10,
      },
    });

    const distinta = progetto.distintaMateriali ?? [];
    const vocePiante = distinta.find((m) => m.codice === 'astone_frutteto');
    const voceRete = distinta.find((m) => m.codice === 'rete_antigrandine');
    const voceAla = distinta.find((m) => m.codice === 'ala_gocciolante');
    const voceShelter = distinta.find((m) => m.codice === 'shelter_protezione');

    expect(vocePiante).toBeDefined();
    expect(vocePiante!.costoUnitarioEuro).toBe(10);
    expect(vocePiante!.costoTotaleEuro).toBeCloseTo(vocePiante!.quantita * 10, 2);
    expect(voceRete).toBeDefined();
    expect(voceAla).toBeDefined();
    expect(voceShelter).toBeUndefined();

    const sommaDistinta = distinta.reduce((acc, m) => acc + m.costoTotaleEuro, 0);
    expect(progetto.costoTotaleStimatoEuro).toBeCloseTo(sommaDistinta, 1);

    const senzaPalificazione = calcolaProgettoImpianto({
      colturaImpianto: 'uliveto',
      presetId: 'uliveto_tradizionale',
      tipoForma: 'vaso_libero',
      distanzaInterfilaM: 6,
      distanzaFilaM: 6,
      verticiPerimetro: RETTANGOLO_100X80,
      haPalificazione: false,
      haFili: false,
      haIrrigazione: false,
      haReteAntigrandine: false,
      materialiCatalogo: SEED_MATERIALI,
    });
    expect(senzaPalificazione.numeroPaliTestata).toBe(0);
    expect(senzaPalificazione.numeroPaliIntermedi).toBe(0);
  });

  it('trova orientamenti ottimali ordinati per efficienza su vigneto e uliveto superintensivo', () => {
    const vignetoOpt = trovaOrientamentiOttimali({
      colturaImpianto: 'vigneto',
      presetId: 'vigneto_spalliera',
      tipoForma: 'filare',
      distanzaInterfilaM: 2.4,
      distanzaFilaM: 0.9,
      verticiPerimetro: RETTANGOLO_100X80,
      materialiCatalogo: SEED_MATERIALI,
    });
    expect(vignetoOpt.length).toBeGreaterThan(0);
    expect(vignetoOpt[0].numeroViti).toBeGreaterThanOrEqual(vignetoOpt[vignetoOpt.length - 1].numeroViti - 10);

    const ulivetoOpt = trovaOrientamentiOttimali({
      colturaImpianto: 'uliveto',
      presetId: 'uliveto_superintensivo',
      tipoForma: 'siepe_superintensiva',
      distanzaInterfilaM: 3.8,
      distanzaFilaM: 1.5,
      verticiPerimetro: RETTANGOLO_100X80,
      materialiCatalogo: SEED_MATERIALI,
    });
    expect(ulivetoOpt.length).toBeGreaterThan(0);
    expect(ulivetoOpt[0].numeroViti).toBeGreaterThan(0);
  });
});
