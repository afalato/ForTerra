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
import {
  DEMO_PROPRIETARIO,
  DEMO_CLIENTE_TERZO,
  DEMO_TERRENI,
  DEMO_CAMPAGNE,
  DEMO_PERSONE,
  DEMO_SQUADRE,
  DEMO_GRUPPI,
  DEMO_GRUPPO_PERSONE,
  DEMO_LAVORI,
  DEMO_LAVORO_PERSONE,
  DEMO_TRATTAMENTI,
  DEMO_TRATTAMENTO_PERSONE,
  DEMO_RACCOLTI
} from './aziendaDemo';

export const VERSIONE_CATALOGO_ATTUALE = 4;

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
          id: esistente.id // mantieni ID originale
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
 * Esegue il seed completo di sistema v2 (Cataloghi e Prezziario Unico)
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
  // Mantieni compatibilità tabella tariffe se aperta da vecchie query
  await riconciliaTabella(db.tariffe, SEED_PREZZIARIO);

  // Impostazioni base
  for (const imp of SEED_IMPOSTAZIONI) {
    const esistente = await db.impostazioni.get(imp.chiave);
    if (!esistente) {
      await db.impostazioni.put(imp);
    }
  }

  // Assicura che esista sempre almeno il proprietario aziendale predefinito ('io')
  const proprietarioIo = await db.proprietari.filter(p => !p.deletedAt && p.tipo === 'io').first();
  if (!proprietarioIo) {
    const nomeAziendaImp = await db.impostazioni.get('nomeAzienda');
    await db.proprietari.put({
      id: 'prop_azienda_io',
      nome: (nomeAziendaImp?.valore as string) || 'Azienda Agricola',
      tipo: 'io',
      isDemo: false,
      deletedAt: null
    });
  }

  // Registra metadati seed
  await db.seedMeta.put({
    chiave: 'catalogo_sistema',
    versioneCorrente: VERSIONE_CATALOGO_ATTUALE,
    ultimoAggiornamento: new Date().toISOString()
  });
}

/**
 * Carica l'azienda demo aggiornata v2
 */
export async function caricaAziendaDemo(): Promise<void> {
  // Proprietario e cliente conto terzi
  await db.proprietari.put(DEMO_PROPRIETARIO);
  await db.proprietari.put(DEMO_CLIENTE_TERZO);

  // Terreni
  for (const t of DEMO_TERRENI) {
    await db.terreni.put(t);
  }

  // Campagne
  for (const c of DEMO_CAMPAGNE) {
    await db.campagne.put(c);
  }

  // Persone e Squadre
  for (const p of DEMO_PERSONE) {
    await db.persone.put(p);
  }
  for (const s of DEMO_SQUADRE) {
    await db.squadre.put(s);
  }
  for (const g of DEMO_GRUPPI) {
    await db.gruppi.put(g);
  }
  for (const gp of DEMO_GRUPPO_PERSONE) {
    await db.gruppoPersone.put(gp);
  }

  // Lavori e persone collegate (quote giornata 1 o 0.5)
  for (const l of DEMO_LAVORI) {
    await db.lavori.put(l);
  }
  for (const lp of DEMO_LAVORO_PERSONE) {
    await db.lavoroPersone.put(lp);
  }

  // Trattamenti
  for (const tr of DEMO_TRATTAMENTI) {
    await db.trattamenti.put(tr);
  }
  for (const tp of DEMO_TRATTAMENTO_PERSONE) {
    await db.trattamentoPersone.put(tp);
  }

  // Raccolti
  for (const r of DEMO_RACCOLTI) {
    await db.raccolti.put(r);
  }

  // Aggiorna stato impostazioni
  await db.impostazioni.put({
    chiave: 'haDatiDemo',
    valore: true,
    isSistema: true,
    modificataDallUtente: false
  });
}

/**
 * Rimuove tutti i dati demo con un tap
 */
export async function rimuoviAziendaDemo(): Promise<number> {
  let count = 0;

  await db.transaction('rw', db.tables, async () => {
    // Lavori
    const demoLavori = await db.lavori.filter(l => l.isDemo).toArray();
    for (const l of demoLavori) {
      await db.lavoroPersone.where('lavoroId').equals(l.id).delete();
      await db.lavori.delete(l.id);
      count++;
    }

    // Trattamenti
    const demoTrattamenti = await db.trattamenti.filter(t => t.isDemo).toArray();
    for (const t of demoTrattamenti) {
      await db.trattamentoPersone.where('trattamentoId').equals(t.id).delete();
      await db.trattamenti.delete(t.id);
      count++;
    }

    // Raccolti
    const demoRaccolti = await db.raccolti.filter(r => r.isDemo).toArray();
    for (const r of demoRaccolti) {
      await db.raccolti.delete(r.id);
      count++;
    }

    // Campagne
    const demoCampagne = await db.campagne.filter(c => c.isDemo).toArray();
    for (const c of demoCampagne) {
      await db.campagne.delete(c.id);
      count++;
    }

    // Terreni
    const demoTerreni = await db.terreni.filter(t => t.isDemo).toArray();
    for (const t of demoTerreni) {
      await db.meteoCache.delete(t.id);
      await db.analisiMaturazione.where('terrenoId').equals(t.id).delete();
      await db.rilieviCampo.where('terrenoId').equals(t.id).delete();
      await db.terreni.delete(t.id);
      count++;
    }

    // Persone e Squadre demo
    const demoPersone = await db.persone.filter(p => p.isDemo).toArray();
    for (const p of demoPersone) {
      await db.persone.delete(p.id);
      count++;
    }

    const demoSquadre = await db.squadre.filter(s => s.isDemo).toArray();
    for (const s of demoSquadre) {
      await db.squadre.delete(s.id);
      count++;
    }

    const demoGruppi = await db.gruppi.filter(g => g.isDemo).toArray();
    for (const g of demoGruppi) {
      await db.gruppoPersone.where('gruppoId').equals(g.id).delete();
      await db.gruppi.delete(g.id);
      count++;
    }

    // Spese terreno e promemoria demo
    const demoSpese = await db.speseTerreno.filter(s => s.isDemo).toArray();
    for (const sp of demoSpese) {
      await db.speseTerreno.delete(sp.id);
      count++;
    }

    const demoPromemoria = await db.promemoria.filter(p => p.isDemo).toArray();
    for (const pr of demoPromemoria) {
      await db.promemoria.delete(pr.id);
      count++;
    }

    // Proprietari demo
    const demoProprietari = await db.proprietari.filter(p => p.isDemo).toArray();
    for (const p of demoProprietari) {
      await db.proprietari.delete(p.id);
      count++;
    }

    // Assicura che esista sempre almeno un proprietario aziendale 'io'
    const esisteIo = await db.proprietari.filter(p => !p.deletedAt && p.tipo === 'io').first();
    if (!esisteIo) {
      const nomeAziendaImp = await db.impostazioni.get('nomeAzienda');
      await db.proprietari.put({
        id: 'prop_azienda_io',
        nome: (nomeAziendaImp?.valore as string) || 'Azienda Agricola',
        tipo: 'io',
        isDemo: false,
        deletedAt: null
      });
    }

    // Aggiorna stato impostazioni
    await db.impostazioni.put({
      chiave: 'haDatiDemo',
      valore: false,
      isSistema: true,
      modificataDallUtente: false
    });
  });

  return count;
}

/**
 * Controlla se il DB necessita di inizializzazione o seed incrementale
 */
export async function inizializzaDatabaseSeNecessario(opzione?: 'demo' | 'zero', nomeAzienda?: string): Promise<boolean> {
  const meta = await db.seedMeta.get('catalogo_sistema');
  
  if (!meta) {
    // Primo avvio
    await eseguiSeedSistema();

    if (nomeAzienda) {
      await db.impostazioni.put({
        chiave: 'nomeAzienda',
        valore: nomeAzienda,
        isSistema: true,
        modificataDallUtente: true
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
      modificataDallUtente: false
    });

    return true;
  } else if (meta.versioneCorrente < VERSIONE_CATALOGO_ATTUALE) {
    // Aggiornamento catalogo incrementale
    await eseguiSeedSistema();
    return true;
  }

  return false;
}
