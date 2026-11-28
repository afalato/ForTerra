// SPDX-License-Identifier: AGPL-3.0-or-later
import { db } from '../schema';
import { type Table } from 'dexie';
import { SeedFields } from '../../domain/types';
import { SEED_COLTURE } from './colture';
import { SEED_VARIETA } from './varieta';
import { SEED_ATTIVITA } from './attivita';
import { SEED_STRUMENTI } from './strumenti';
import { SEED_AVVERSITA } from './avversita';
import { SEED_PRODOTTI } from './prodotti';
import { SEED_CICLI_TRATTAMENTO } from './cicliTrattamento';
import { SEED_PREZZIARIO } from './prezziario';
import { SEED_IMPOSTAZIONI } from './impostazioni';
import { SEED_MATERIALI } from './materiali';
import { costruisciDatiAziendaDemo, DEMO_PROPRIETARIO } from './aziendaDemo';

export const VERSIONE_CATALOGO_ATTUALE = 4;
export const VERSIONE_DEMO_ATTUALE = 2;

/**
 * Logica di riconciliazione incrementale per tabelle di catalogo:
 * - Se seedId non esiste -> aggiungi
 * - Se esiste e versioneSeed è più recente E non modificata dall'utente -> aggiorna
 * - Se modificata dall'utente -> mantieni
 */
async function riconciliaTabella<T extends SeedFields & { id: string }>(
  table: Table<T, string>,
  nuoveVoci: T[]
): Promise<{ aggiunti: number; aggiornati: number; ignorati: number }> {
  let aggiunti = 0;
  let aggiornati = 0;
  let ignorati = 0;

  for (const voce of nuoveVoci) {
    if (!voce.seedId) continue;
    const esistente = await table.where('seedId').equals(voce.seedId).first();

    if (!esistente) {
      await table.put(voce);
      aggiunti++;
    } else {
      const versVoce = voce.versioneSeed ?? 1;
      const versEsistente = esistente.versioneSeed ?? 1;
      if (versVoce > versEsistente && !esistente.modificataDallUtente) {
        await table.put({
          ...voce,
          id: esistente.id,
        });
        aggiornati++;
      } else {
        ignorati++;
      }
    }
  }

  return { aggiunti, aggiornati, ignorati };
}

/**
 * Esegue il seed completo di sistema v2/v4 (Cataloghi, Materiali e Prezziario Unico)
 */
export async function eseguiSeedSistema(): Promise<void> {
  // Livello 1: Cataloghi
  await riconciliaTabella(db.colture, SEED_COLTURE);
  await riconciliaTabella(db.varietaColturali, SEED_VARIETA);
  await riconciliaTabella(db.attivita, SEED_ATTIVITA);
  await riconciliaTabella(db.strumenti, SEED_STRUMENTI);
  await riconciliaTabella(db.avversita, SEED_AVVERSITA);
  await riconciliaTabella(db.prodotti, SEED_PRODOTTI);

  // Livello 2: Configurazioni, cicli, materiali e Prezziario Unico
  await riconciliaTabella(db.cicliTrattamento, SEED_CICLI_TRATTAMENTO);
  await riconciliaTabella(db.materialiCatalogo, SEED_MATERIALI);
  await riconciliaTabella(db.prezziario, SEED_PREZZIARIO);
  await riconciliaTabella(db.tariffe, SEED_PREZZIARIO);

  // Impostazioni base
  for (const imp of SEED_IMPOSTAZIONI) {
    const esistente = await db.impostazioni.get(imp.chiave);
    if (!esistente) {
      await db.impostazioni.put(imp);
    }
  }

  // Assicura che esista sempre almeno il proprietario aziendale predefinito ('io')
  const proprietarioIo = await db.proprietari.filter((p) => !p.deletedAt && p.tipo === 'io').first();
  if (!proprietarioIo) {
    const nomeAziendaImp = await db.impostazioni.get('nomeAzienda');
    await db.proprietari.put({
      id: 'prop_azienda_io',
      nome: (nomeAziendaImp?.valore as string) || 'Azienda Agricola',
      tipo: 'io',
      isDemo: false,
      deletedAt: null,
    });
  }

  await db.seedMeta.put({
    chiave: 'catalogo_sistema',
    versioneCorrente: VERSIONE_CATALOGO_ATTUALE,
    ultimoAggiornamento: new Date().toISOString(),
  });
}

/**
 * Carica l'azienda dimostrativa completa "Tenuta Poggio al Sole"
 * (6 terreni con progetti CAD allineati alle foto satellitari ESRI, 2 committenti conto terzi,
 * lavorazioni del mese corrente + annata, trattamenti, magazzino, raccolti, curve Babo, rilievi e spese).
 */
export async function caricaAziendaDemo(): Promise<void> {
  const demo = costruisciDatiAziendaDemo(new Date());

  await db.transaction('rw', db.tables, async () => {
    await db.proprietari.bulkPut(demo.proprietari);
    await db.terreni.bulkPut(demo.terreni);
    await db.campagne.bulkPut(demo.campagne);
    await db.persone.bulkPut(demo.persone);
    await db.squadre.bulkPut(demo.squadre);
    await db.gruppi.bulkPut(demo.squadre);
    await db.gruppoPersone.bulkPut(demo.gruppoPersone);
    await db.lavori.bulkPut(demo.lavori);
    await db.lavoroPersone.bulkPut(demo.lavoroPersone);
    await db.trattamenti.bulkPut(demo.trattamenti);
    await db.trattamentoPersone.bulkPut(demo.trattamentoPersone);
    await db.magazzino.bulkPut(demo.magazzino);
    await db.raccolti.bulkPut(demo.raccolti);
    await db.analisiMaturazione.bulkPut(demo.analisiMaturazione);
    await db.rilieviCampo.bulkPut(demo.rilieviCampo);
    await db.speseTerreno.bulkPut(demo.speseTerreno);
    await db.promemoria.bulkPut(demo.promemoria);

    // Intestazione azienda coerente con Tenuta Poggio al Sole se non personalizzata dall'utente
    const nomeImp = await db.impostazioni.get('nomeAzienda');
    if (!nomeImp || !nomeImp.modificataDallUtente) {
      await db.impostazioni.bulkPut([
        {
          chiave: 'nomeAzienda',
          valore: DEMO_PROPRIETARIO.nome,
          isSistema: true,
          modificataDallUtente: false,
        },
        {
          chiave: 'codiceFiscalePIva',
          valore: DEMO_PROPRIETARIO.codiceFiscalePIva || '',
          isSistema: true,
          modificataDallUtente: false,
        },
        {
          chiave: 'indirizzoAzienda',
          valore: DEMO_PROPRIETARIO.indirizzo || '',
          isSistema: true,
          modificataDallUtente: false,
        },
        {
          chiave: 'patentinoFitoAzienda',
          valore: 'TOS-2023-8941',
          isSistema: true,
          modificataDallUtente: false,
        },
      ]);
    }

    await db.impostazioni.put({
      chiave: 'haDatiDemo',
      valore: true,
      isSistema: true,
      modificataDallUtente: false,
    });

    await db.seedMeta.put({
      chiave: 'azienda_demo',
      versioneCorrente: VERSIONE_DEMO_ATTUALE,
      ultimoAggiornamento: new Date().toISOString(),
    });
  });
}

/**
 * Rimuove tutti i dati demo con un tap lasciando intatti cataloghi, prezziario e dati reali
 */
export async function rimuoviAziendaDemo(): Promise<number> {
  let count = 0;

  await db.transaction('rw', db.tables, async () => {
    const demoLavori = await db.lavori.filter((l) => l.isDemo).toArray();
    for (const l of demoLavori) {
      await db.lavoroPersone.where('lavoroId').equals(l.id).delete();
      await db.lavori.delete(l.id);
      count++;
    }

    const demoTrattamenti = await db.trattamenti.filter((t) => t.isDemo).toArray();
    for (const t of demoTrattamenti) {
      await db.trattamentoPersone.where('trattamentoId').equals(t.id).delete();
      await db.trattamenti.delete(t.id);
      count++;
    }

    const demoMagazzino = await db.magazzino.filter((m) => m.id.startsWith('demo_')).toArray();
    for (const m of demoMagazzino) {
      await db.magazzino.delete(m.id);
      count++;
    }

    const demoRaccolti = await db.raccolti.filter((r) => r.isDemo).toArray();
    for (const r of demoRaccolti) {
      await db.raccolti.delete(r.id);
      count++;
    }

    const demoCampagne = await db.campagne.filter((c) => c.isDemo).toArray();
    for (const c of demoCampagne) {
      await db.campagne.delete(c.id);
      count++;
    }

    const demoTerreni = await db.terreni.filter((t) => t.isDemo).toArray();
    for (const t of demoTerreni) {
      await db.meteoCache.delete(t.id);
      await db.analisiMaturazione.where('terrenoId').equals(t.id).delete();
      await db.rilieviCampo.where('terrenoId').equals(t.id).delete();
      await db.terreni.delete(t.id);
      count++;
    }

    const demoAnalisiRestanti = await db.analisiMaturazione.filter((a) => a.id.startsWith('demo_')).toArray();
    for (const a of demoAnalisiRestanti) {
      await db.analisiMaturazione.delete(a.id);
    }

    const demoRilieviRestanti = await db.rilieviCampo.filter((r) => r.id.startsWith('demo_')).toArray();
    for (const r of demoRilieviRestanti) {
      await db.rilieviCampo.delete(r.id);
    }

    const demoPersone = await db.persone.filter((p) => p.isDemo).toArray();
    for (const p of demoPersone) {
      await db.persone.delete(p.id);
      count++;
    }

    const demoSquadre = await db.squadre.filter((s) => s.isDemo).toArray();
    for (const s of demoSquadre) {
      await db.squadre.delete(s.id);
      count++;
    }

    const demoGruppi = await db.gruppi.filter((g) => g.isDemo).toArray();
    for (const g of demoGruppi) {
      await db.gruppoPersone.where('gruppoId').equals(g.id).delete();
      await db.gruppi.delete(g.id);
      count++;
    }

    const demoSpese = await db.speseTerreno.filter((s) => s.isDemo).toArray();
    for (const sp of demoSpese) {
      await db.speseTerreno.delete(sp.id);
      count++;
    }

    const demoPromemoria = await db.promemoria.filter((p) => p.isDemo).toArray();
    for (const pr of demoPromemoria) {
      await db.promemoria.delete(pr.id);
      count++;
    }

    const demoProprietari = await db.proprietari.filter((p) => p.isDemo).toArray();
    for (const p of demoProprietari) {
      await db.proprietari.delete(p.id);
      count++;
    }

    const nomeImp = await db.impostazioni.get('nomeAzienda');
    if (nomeImp && !nomeImp.modificataDallUtente && nomeImp.valore === DEMO_PROPRIETARIO.nome) {
      await db.impostazioni.bulkPut([
        { chiave: 'nomeAzienda', valore: 'Mia Azienda Agricola', isSistema: true, modificataDallUtente: false },
        { chiave: 'codiceFiscalePIva', valore: '', isSistema: true, modificataDallUtente: false },
        { chiave: 'indirizzoAzienda', valore: '', isSistema: true, modificataDallUtente: false },
        { chiave: 'patentinoFitoAzienda', valore: '', isSistema: true, modificataDallUtente: false },
      ]);
    }

    const esisteIo = await db.proprietari.filter((p) => !p.deletedAt && p.tipo === 'io').first();
    if (!esisteIo) {
      const nomeAziendaImp = await db.impostazioni.get('nomeAzienda');
      await db.proprietari.put({
        id: 'prop_azienda_io',
        nome: (nomeAziendaImp?.valore as string) || 'Mia Azienda Agricola',
        tipo: 'io',
        isDemo: false,
        deletedAt: null,
      });
    }

    await db.impostazioni.put({
      chiave: 'haDatiDemo',
      valore: false,
      isSistema: true,
      modificataDallUtente: false,
    });
  });

  return count;
}

/**
 * Controlla se il DB necessita di inizializzazione o aggiornamento incrementale di cataloghi e demo
 */
export async function inizializzaDatabaseSeNecessario(
  opzione?: 'demo' | 'zero',
  nomeAzienda?: string
): Promise<boolean> {
  const meta = await db.seedMeta.get('catalogo_sistema');

  if (!meta) {
    await eseguiSeedSistema();

    if (nomeAzienda) {
      await db.impostazioni.put({
        chiave: 'nomeAzienda',
        valore: nomeAzienda,
        isSistema: true,
        modificataDallUtente: true,
      });
      const propIo = await db.proprietari.get('prop_azienda_io');
      if (propIo) {
        await db.proprietari.update('prop_azienda_io', { nome: nomeAzienda });
      }
    }

    if (opzione === 'demo' || !opzione) {
      await caricaAziendaDemo();
    }

    await db.impostazioni.put({
      chiave: 'onboardingCompletato',
      valore: true,
      isSistema: true,
      modificataDallUtente: false,
    });

    return true;
  }

  let aggiornato = false;
  if (meta.versioneCorrente < VERSIONE_CATALOGO_ATTUALE) {
    await eseguiSeedSistema();
    aggiornato = true;
  }

  const haDatiDemo = Boolean((await db.impostazioni.get('haDatiDemo'))?.valore);
  const demoMeta = await db.seedMeta.get('azienda_demo');
  const versioneDemoSalvata = demoMeta?.versioneCorrente ?? 1;

  // Se l'utente apre esplicitamente ?mode=demo senza dati demo, oppure aveva la vecchia demo v1 incompleta, aggiorna alla v2 completa
  if (opzione === 'demo' && !haDatiDemo) {
    await caricaAziendaDemo();
    aggiornato = true;
  } else if (haDatiDemo && versioneDemoSalvata < VERSIONE_DEMO_ATTUALE) {
    await rimuoviAziendaDemo();
    await caricaAziendaDemo();
    aggiornato = true;
  }

  return aggiornato;
}
