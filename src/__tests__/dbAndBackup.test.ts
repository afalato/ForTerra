// SPDX-License-Identifier: AGPL-3.0-or-later
import { describe, it, expect, beforeEach } from 'vitest';
import { db } from '../db/schema';
import { eseguiSeedSistema, caricaAziendaDemo, rimuoviAziendaDemo } from '../db/seed';
import { SEED_MATERIALI } from '../db/seed/materiali';
import {
  getMaterialiCatalogoAttivi,
  salvaMaterialeCatalogo,
  softDeleteMaterialeCatalogo,
  ripristinaMaterialiMediaNazionale,
  aggiornaMaterialiMassivo,
  salvaTrattamentoCompleto,
  segnaTrattamentoEseguito,
  softDeleteTrattamento,
  sostituisciSpeseDaProgettoImpianto,
  salvaSpeseTerrenoBatch,
  getSpeseByTerreno,
} from '../db/queries';
import { creaOggettoBackupCompleto, ripristinaBackupCompleto } from '../export/backup';
import { Trattamento, SpesaTerreno } from '../domain/types';

describe('dbAndBackup (Dexie v4 + IndexedDB)', () => {
  beforeEach(async () => {
    await db.transaction('rw', db.tables, async () => {
      for (const t of db.tables) {
        await t.clear();
      }
    });
    await eseguiSeedSistema();
  });

  it('inizializza seed sistema multi-coltura e catalogo materiali', async () => {
    const materiali = await getMaterialiCatalogoAttivi();
    const colture = await db.colture.toArray();

    expect(materiali.length).toBeGreaterThanOrEqual(SEED_MATERIALI.length);
    expect(colture.some((c) => c.id === 'frutteto')).toBe(true);
    expect(colture.some((c) => c.id === 'agrumeto')).toBe(true);
    expect(colture.some((c) => c.id === 'frutta_guscio')).toBe(true);
    expect(colture.some((c) => c.id === 'vigneto')).toBe(true);
    expect(colture.some((c) => c.id === 'uliveto')).toBe(true);
    expect(colture.length).toBeGreaterThanOrEqual(10);

    // Verifica idempotenza e rispetto flag modificataDallUtente
    await db.materialiCatalogo.update('mat_barbatella_vite', {
      costoUnitarioEuro: 9.99,
      modificataDallUtente: true,
    });
    await eseguiSeedSistema();
    const afterReconcile = await db.materialiCatalogo.get('mat_barbatella_vite');
    expect(afterReconcile?.costoUnitarioEuro).toBe(9.99);
  });

  it('gestisce CRUD, aggiornamento massivo % e ripristino medie nazionali materiali', async () => {
    await salvaMaterialeCatalogo({
      id: 'mat_custom_1',
      nome: 'Clip legatura bio',
      categoria: 'legatura_tutori',
      unita: 'pz',
      costoUnitarioEuro: 0.5,
      coltureApplicabili: ['vigneto'],
      isSistema: false,
      modificataDallUtente: true,
      deletedAt: null,
    });

    let attivi = await getMaterialiCatalogoAttivi();
    expect(attivi.some((m) => m.id === 'mat_custom_1')).toBe(true);

    await aggiornaMaterialiMassivo(10); // +10% su tutti i materiali attivi
    const paloOriginale = SEED_MATERIALI.find((m) => m.id === 'mat_palo_testata')!.costoUnitarioEuro;
    const paloAggiornato = await db.materialiCatalogo.get('mat_palo_testata');
    expect(paloAggiornato?.costoUnitarioEuro).toBeCloseTo(Number((paloOriginale * 1.1).toFixed(2)), 2);

    await softDeleteMaterialeCatalogo('mat_custom_1');
    attivi = await getMaterialiCatalogoAttivi();
    expect(attivi.some((m) => m.id === 'mat_custom_1')).toBe(false);

    const countRestored = await ripristinaMaterialiMediaNazionale();
    expect(countRestored).toBeGreaterThanOrEqual(SEED_MATERIALI.length);
    const paloRipristinato = await db.materialiCatalogo.get('mat_palo_testata');
    expect(paloRipristinato?.costoUnitarioEuro).toBe(paloOriginale);
  });

  it('scarica e ripristina il magazzino nei trattamenti senza doppio scarico', async () => {
    await db.magazzino.put({
      id: 'lotto_cu_test',
      prodottoId: 'rame_ossicloruro',
      quantitaIniziale: 20,
      quantitaResidua: 20,
      unita: 'kg',
      dataAcquisto: '2026-03-01',
      deletedAt: null,
    });

    const tratPianificato: Trattamento = {
      id: 'tr_mag_1',
      dataFatto: '2026-05-10',
      tipo: 'fitosanitario',
      prodottoId: 'rame_ossicloruro',
      dose: '2 kg/ha',
      lottoMagazzinoId: 'lotto_cu_test',
      quantitaTotaleProdotto: 4,
      avversitaIds: ['peronospora'],
      terrenoId: 'ter_1',
      campagnaId: 'c_1',
      prossimoData: null,
      prossimoIntervalloGiorni: null,
      notificaAnticipoGiorni: 2,
      stato: 'pianificato',
      isDemo: false,
      createdAt: '2026-05-01T10:00:00Z',
      updatedAt: '2026-05-01T10:00:00Z',
      deletedAt: null,
    };

    // Un trattamento pianificato NON deve scaricare il magazzino
    await salvaTrattamentoCompleto(tratPianificato, []);
    expect((await db.magazzino.get('lotto_cu_test'))?.quantitaResidua).toBe(20);

    // Conferma esecuzione -> scarica 4 kg
    await segnaTrattamentoEseguito('tr_mag_1', '2026-05-12');
    expect((await db.magazzino.get('lotto_cu_test'))?.quantitaResidua).toBe(16);

    // Richiamare segnaTrattamentoEseguito su trattamento già eseguito NON deve scaricare di nuovo
    await segnaTrattamentoEseguito('tr_mag_1', '2026-05-12');
    expect((await db.magazzino.get('lotto_cu_test'))?.quantitaResidua).toBe(16);

    // Modifica quantità -> ripristina 4 kg e scarica 6 kg (residuo 14 kg)
    await salvaTrattamentoCompleto(
      { ...tratPianificato, stato: 'fatto', quantitaTotaleProdotto: 6 },
      []
    );
    expect((await db.magazzino.get('lotto_cu_test'))?.quantitaResidua).toBe(14);

    // Eliminazione -> ripristina 6 kg (residuo torna a 20 kg)
    await softDeleteTrattamento('tr_mag_1');
    expect((await db.magazzino.get('lotto_cu_test'))?.quantitaResidua).toBe(20);
  });

  it('sostituisce atomica le spese CAD senza cancellare spese manuali del terreno', async () => {
    const spesaManuale: SpesaTerreno = {
      id: 'sp_manuale',
      terrenoId: 'ter_cad',
      data: '2026-01-15',
      categoria: 'altro',
      descrizione: 'Analisi terreno',
      quantita: 1,
      unita: 'forfait',
      costoUnitarioEuro: 150,
      costoTotaleEuro: 150,
      isDemo: false,
      createdAt: '2026-01-15T10:00:00Z',
      deletedAt: null,
    };
    const spesaCadVecchia: SpesaTerreno = {
      id: 'sp_cad_old',
      terrenoId: 'ter_cad',
      progettoImpiantoId: 'proj_1',
      data: '2026-02-01',
      categoria: 'piante_vivaio',
      descrizione: 'Barbatelle vecchia stima',
      quantita: 100,
      unita: 'pz',
      costoUnitarioEuro: 2,
      costoTotaleEuro: 200,
      isDemo: false,
      createdAt: '2026-02-01T10:00:00Z',
      deletedAt: null,
    };

    await salvaSpeseTerrenoBatch([spesaManuale, spesaCadVecchia]);

    await sostituisciSpeseDaProgettoImpianto('ter_cad', 'proj_1', [
      {
        id: 'sp_cad_new',
        terrenoId: 'ter_cad',
        progettoImpiantoId: 'proj_1',
        data: '2026-03-01',
        categoria: 'piante_vivaio',
        descrizione: 'Barbatelle aggiornate',
        quantita: 150,
        unita: 'pz',
        costoUnitarioEuro: 2.2,
        costoTotaleEuro: 330,
        isDemo: false,
        createdAt: '2026-03-01T10:00:00Z',
        deletedAt: null,
      },
    ]);

    const attive = await getSpeseByTerreno('ter_cad');
    expect(attive.map((s) => s.id).sort()).toEqual(['sp_cad_new', 'sp_manuale']);
  });

  it('esegue backup e ripristino completo preservando materialiCatalogo e seedMeta', async () => {
    await salvaMaterialeCatalogo({
      id: 'mat_backup_test',
      nome: 'Palo castagno extra',
      categoria: 'palificazione',
      unita: 'pz',
      costoUnitarioEuro: 8.5,
      coltureApplicabili: ['vigneto'],
      isSistema: false,
      modificataDallUtente: true,
      deletedAt: null,
    });
    await db.seedMeta.put({
      chiave: 'catalogo_sistema',
      versioneCorrente: 4,
      ultimoAggiornamento: '2026-05-01T10:00:00Z',
    });

    const backup = await creaOggettoBackupCompleto();
    expect(backup.versioneApp).toBe('1.0.0');
    expect(backup.versioneSchema).toBe(db.verno);
    expect(backup.tables.materialiCatalogo?.some((m) => m.id === 'mat_backup_test')).toBe(true);
    expect(backup.tables.seedMeta?.length).toBeGreaterThan(0);

    // Svuota DB e ripristina
    await db.transaction('rw', db.tables, async () => {
      for (const t of db.tables) await t.clear();
    });
    await ripristinaBackupCompleto(backup);

    const restMat = await db.materialiCatalogo.get('mat_backup_test');
    expect(restMat?.costoUnitarioEuro).toBe(8.5);
    expect((await db.seedMeta.get('catalogo_sistema'))?.versioneCorrente).toBe(4);

    // Rifiuta backup con versioneSchema futura incompatibile
    await expect(
      ripristinaBackupCompleto({ ...backup, versioneSchema: db.verno + 10 })
    ).rejects.toThrow();
  });

  it('popola e azzera completamente l’azienda demo v2 con progetti CAD satellitari', async () => {
    await caricaAziendaDemo();

    const terreni = await db.terreni.filter((t) => !t.deletedAt).toArray();
    expect(terreni.length).toBe(6);
    for (const t of terreni) {
      expect(t.progettoImpianto).toBeDefined();
      expect(t.progettoImpianto!.verticiPerimetro.length).toBeGreaterThanOrEqual(4);
      expect(t.progettoImpianto!.numeroVitiTotali).toBeGreaterThan(0);
    }

    expect(await db.lavori.count()).toBeGreaterThanOrEqual(12);
    expect(await db.trattamenti.count()).toBeGreaterThanOrEqual(8);
    expect(await db.magazzino.count()).toBeGreaterThanOrEqual(5);
    expect(await db.analisiMaturazione.count()).toBeGreaterThanOrEqual(8);
    expect(await db.rilieviCampo.count()).toBeGreaterThanOrEqual(7);
    expect(await db.speseTerreno.count()).toBeGreaterThanOrEqual(10);

    await rimuoviAziendaDemo();
    expect(await db.terreni.filter((t) => t.isDemo).count()).toBe(0);
    expect(await db.lavori.filter((l) => l.isDemo).count()).toBe(0);
    expect(await db.speseTerreno.filter((s) => s.isDemo).count()).toBe(0);
    expect(await db.magazzino.filter((m) => m.id.startsWith('demo_')).count()).toBe(0);
  });
});
