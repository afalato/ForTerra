// SPDX-License-Identifier: AGPL-3.0-or-later
import { db } from '../db/schema';
import { format } from 'date-fns';
import { scaricaBlob } from './download';
import { SEED_MATERIALI } from '../db/seed/materiali';
import { VERSIONE_CATALOGO_ATTUALE } from '../db/seed';

export interface BackupData {
  versioneApp: string;
  versioneSchema: number;
  dataCreazione: string;
  tables: {
    colture?: any[];
    varietaColturali?: any[];
    attivita?: any[];
    strumenti?: any[];
    avversita?: any[];
    prodotti?: any[];
    cicliTrattamento?: any[];
    prezziario?: any[];
    tariffe?: any[];
    materialiCatalogo?: any[];
    impostazioni?: any[];
    seedMeta?: any[];
    proprietari?: any[];
    terreni?: any[];
    campagne?: any[];
    persone?: any[];
    squadre?: any[];
    gruppi?: any[];
    gruppoPersone?: any[];
    lavori?: any[];
    lavoroPersone?: any[];
    trattamenti?: any[];
    trattamentoPersone?: any[];
    magazzino?: any[];
    raccolti?: any[];
    analisiMaturazione?: any[];
    rilieviCampo?: any[];
    meteoCache?: any[];
    promemoria?: any[];
    speseTerreno?: any[];
  };
}

export async function creaOggettoBackupCompleto(): Promise<BackupData> {
  let tablesData: BackupData['tables'] = {};

  await db.transaction('r', db.tables, async () => {
    tablesData = {
      colture: await db.colture.toArray(),
      varietaColturali: await db.varietaColturali.toArray(),
      attivita: await db.attivita.toArray(),
      strumenti: await db.strumenti.toArray(),
      avversita: await db.avversita.toArray(),
      prodotti: await db.prodotti.toArray(),
      cicliTrattamento: await db.cicliTrattamento.toArray(),
      prezziario: await db.prezziario.toArray(),
      tariffe: await db.tariffe.toArray(),
      materialiCatalogo: await db.materialiCatalogo.toArray(),
      impostazioni: await db.impostazioni.toArray(),
      seedMeta: await db.seedMeta.toArray(),
      proprietari: await db.proprietari.toArray(),
      terreni: await db.terreni.toArray(),
      campagne: await db.campagne.toArray(),
      persone: await db.persone.toArray(),
      squadre: await db.squadre.toArray(),
      gruppi: await db.gruppi.toArray(),
      gruppoPersone: await db.gruppoPersone.toArray(),
      lavori: await db.lavori.toArray(),
      lavoroPersone: await db.lavoroPersone.toArray(),
      trattamenti: await db.trattamenti.toArray(),
      trattamentoPersone: await db.trattamentoPersone.toArray(),
      magazzino: await db.magazzino.toArray(),
      raccolti: await db.raccolti.toArray(),
      analisiMaturazione: await db.analisiMaturazione.toArray(),
      rilieviCampo: await db.rilieviCampo.toArray(),
      meteoCache: await db.meteoCache.toArray(),
      promemoria: await db.promemoria.toArray(),
      speseTerreno: await db.speseTerreno.toArray()
    };
  });

  return {
    versioneApp: '2.1.0',
    versioneSchema: db.verno,
    dataCreazione: new Date().toISOString(),
    tables: tablesData
  };
}

export async function esportaBackupCompleto(): Promise<void> {
  const backup = await creaOggettoBackupCompleto();
  const json = JSON.stringify(backup, null, 2);
  const blob = new Blob([json], { type: 'application/json' });
  const dataStr = format(new Date(), 'yyyy-MM-dd');
  scaricaBlob(blob, `forterra_backup_v2_${dataStr}.json`);
}

export async function ripristinaBackupCompleto(backup: any): Promise<void> {
  if (!backup || typeof backup !== 'object' || !backup.tables || typeof backup.tables !== 'object') {
    throw new Error('Formato backup non valido: struttura tabelle assente');
  }

  if (typeof backup.versioneSchema === 'number' && backup.versioneSchema > db.verno) {
    throw new Error(`Versione schema backup (${backup.versioneSchema}) incompatibile con l'applicazione (${db.verno})`);
  }

  await db.transaction('rw', db.tables, async () => {
    for (const table of db.tables) {
      await table.clear();
    }

    if (Array.isArray(backup.tables.colture) && backup.tables.colture.length > 0) {
      await db.colture.bulkPut(backup.tables.colture);
    }
    if (Array.isArray(backup.tables.varietaColturali) && backup.tables.varietaColturali.length > 0) {
      await db.varietaColturali.bulkPut(backup.tables.varietaColturali);
    }
    if (Array.isArray(backup.tables.attivita) && backup.tables.attivita.length > 0) {
      await db.attivita.bulkPut(backup.tables.attivita);
    }
    if (Array.isArray(backup.tables.strumenti) && backup.tables.strumenti.length > 0) {
      await db.strumenti.bulkPut(backup.tables.strumenti);
    }
    if (Array.isArray(backup.tables.avversita) && backup.tables.avversita.length > 0) {
      await db.avversita.bulkPut(backup.tables.avversita);
    }
    if (Array.isArray(backup.tables.prodotti) && backup.tables.prodotti.length > 0) {
      await db.prodotti.bulkPut(backup.tables.prodotti);
    }
    if (Array.isArray(backup.tables.cicliTrattamento) && backup.tables.cicliTrattamento.length > 0) {
      await db.cicliTrattamento.bulkPut(backup.tables.cicliTrattamento);
    }
    if (Array.isArray(backup.tables.prezziario) && backup.tables.prezziario.length > 0) {
      await db.prezziario.bulkPut(backup.tables.prezziario);
    }
    if (Array.isArray(backup.tables.tariffe) && backup.tables.tariffe.length > 0) {
      await db.tariffe.bulkPut(backup.tables.tariffe);
    }
    if (Array.isArray(backup.tables.materialiCatalogo) && backup.tables.materialiCatalogo.length > 0) {
      await db.materialiCatalogo.bulkPut(backup.tables.materialiCatalogo);
    } else {
      await db.materialiCatalogo.bulkPut(SEED_MATERIALI);
    }
    if (Array.isArray(backup.tables.impostazioni) && backup.tables.impostazioni.length > 0) {
      await db.impostazioni.bulkPut(backup.tables.impostazioni);
    }
    if (Array.isArray(backup.tables.seedMeta) && backup.tables.seedMeta.length > 0) {
      await db.seedMeta.bulkPut(backup.tables.seedMeta);
    } else {
      // Backup legacy senza seedMeta: marca come versione precedente per far riconciliare eventuali nuovi cataloghi al riavvio
      await db.seedMeta.put({
        chiave: 'catalogo_sistema',
        versioneCorrente: Math.min(3, VERSIONE_CATALOGO_ATTUALE),
        ultimoAggiornamento: new Date().toISOString()
      });
    }
    if (Array.isArray(backup.tables.proprietari) && backup.tables.proprietari.length > 0) {
      await db.proprietari.bulkPut(backup.tables.proprietari);
    }
    if (Array.isArray(backup.tables.terreni) && backup.tables.terreni.length > 0) {
      await db.terreni.bulkPut(backup.tables.terreni);
    }
    if (Array.isArray(backup.tables.campagne) && backup.tables.campagne.length > 0) {
      await db.campagne.bulkPut(backup.tables.campagne);
    }
    if (Array.isArray(backup.tables.persone) && backup.tables.persone.length > 0) {
      await db.persone.bulkPut(backup.tables.persone);
    }
    if (Array.isArray(backup.tables.squadre) && backup.tables.squadre.length > 0) {
      await db.squadre.bulkPut(backup.tables.squadre);
    }
    if (Array.isArray(backup.tables.gruppi) && backup.tables.gruppi.length > 0) {
      await db.gruppi.bulkPut(backup.tables.gruppi);
    }
    if (Array.isArray(backup.tables.gruppoPersone) && backup.tables.gruppoPersone.length > 0) {
      await db.gruppoPersone.bulkPut(backup.tables.gruppoPersone);
    }
    if (Array.isArray(backup.tables.lavori) && backup.tables.lavori.length > 0) {
      await db.lavori.bulkPut(backup.tables.lavori);
    }
    if (Array.isArray(backup.tables.lavoroPersone) && backup.tables.lavoroPersone.length > 0) {
      await db.lavoroPersone.bulkPut(backup.tables.lavoroPersone);
    }
    if (Array.isArray(backup.tables.trattamenti) && backup.tables.trattamenti.length > 0) {
      await db.trattamenti.bulkPut(backup.tables.trattamenti);
    }
    if (Array.isArray(backup.tables.trattamentoPersone) && backup.tables.trattamentoPersone.length > 0) {
      await db.trattamentoPersone.bulkPut(backup.tables.trattamentoPersone);
    }
    if (Array.isArray(backup.tables.magazzino) && backup.tables.magazzino.length > 0) {
      await db.magazzino.bulkPut(backup.tables.magazzino);
    }
    if (Array.isArray(backup.tables.raccolti) && backup.tables.raccolti.length > 0) {
      await db.raccolti.bulkPut(backup.tables.raccolti);
    }
    if (Array.isArray(backup.tables.analisiMaturazione) && backup.tables.analisiMaturazione.length > 0) {
      await db.analisiMaturazione.bulkPut(backup.tables.analisiMaturazione);
    }
    if (Array.isArray(backup.tables.rilieviCampo) && backup.tables.rilieviCampo.length > 0) {
      await db.rilieviCampo.bulkPut(backup.tables.rilieviCampo);
    }
    if (Array.isArray(backup.tables.meteoCache) && backup.tables.meteoCache.length > 0) {
      await db.meteoCache.bulkPut(backup.tables.meteoCache);
    }
    if (Array.isArray(backup.tables.promemoria) && backup.tables.promemoria.length > 0) {
      await db.promemoria.bulkPut(backup.tables.promemoria);
    }
    if (Array.isArray(backup.tables.speseTerreno) && backup.tables.speseTerreno.length > 0) {
      await db.speseTerreno.bulkPut(backup.tables.speseTerreno);
    }

    // Garantisce che la schermata WelcomeModal non venga riproposta dopo un ripristino
    await db.impostazioni.put({
      chiave: 'onboardingCompletato',
      valore: true,
      isSistema: true,
      modificataDallUtente: false,
    });
  });
}
