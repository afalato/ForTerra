// SPDX-License-Identifier: AGPL-3.0-or-later
import Dexie, { type Table } from 'dexie';
import {
  Coltura,
  VarietaColturale,
  Attivita,
  Strumento,
  Avversita,
  Prodotto,
  CicloTrattamento,
  VocePrezziario,
  Impostazione,
  Proprietario,
  Terreno,
  Campagna,
  Persona,
  Squadra,
  Gruppo,
  GruppoPersona,
  Lavoro,
  LavoroPersona,
  Trattamento,
  TrattamentoPersona,
  LottoMagazzino,
  Raccolto,
  AnalisiMaturazione,
  RilievoCampo,
  MeteoTerrenoCache,
  Promemoria,
  SeedMeta,
  SpesaTerreno,
  MaterialeCatalogo
} from '../domain/types';

export class ForTerraDatabase extends Dexie {
  colture!: Table<Coltura, string>;
  varietaColturali!: Table<VarietaColturale, string>;
  attivita!: Table<Attivita, string>;
  strumenti!: Table<Strumento, string>;
  avversita!: Table<Avversita, string>;
  prodotti!: Table<Prodotto, string>;
  cicliTrattamento!: Table<CicloTrattamento, string>;
  prezziario!: Table<VocePrezziario, string>;
  tariffe!: Table<VocePrezziario, string>;
  impostazioni!: Table<Impostazione, string>;
  proprietari!: Table<Proprietario, string>;
  terreni!: Table<Terreno, string>;
  campagne!: Table<Campagna, string>;
  persone!: Table<Persona, string>;
  squadre!: Table<Squadra, string>;
  gruppi!: Table<Gruppo, string>;
  gruppoPersone!: Table<GruppoPersona, string>;
  lavori!: Table<Lavoro, string>;
  lavoroPersone!: Table<LavoroPersona, string>;
  trattamenti!: Table<Trattamento, string>;
  trattamentoPersone!: Table<TrattamentoPersona, string>;
  magazzino!: Table<LottoMagazzino, string>;
  raccolti!: Table<Raccolto, string>;
  analisiMaturazione!: Table<AnalisiMaturazione, string>;
  rilieviCampo!: Table<RilievoCampo, string>;
  meteoCache!: Table<MeteoTerrenoCache, string>;
  promemoria!: Table<Promemoria, string>;
  seedMeta!: Table<SeedMeta, string>;
  speseTerreno!: Table<SpesaTerreno, string>;
  materialiCatalogo!: Table<MaterialeCatalogo, string>;

  constructor() {
    super('ForTerraDB');

    // Schema v1 iniziale
    this.version(1).stores({
      colture: 'id, seedId, nome',
      attivita: 'id, seedId, nome, categoria',
      strumenti: 'id, seedId, nome, categoria',
      avversita: 'id, seedId, nome',
      prodotti: 'id, seedId, nome',
      cicliTrattamento: 'id, seedId, nome',
      tariffe: 'id, seedId, attivitaId, colturaId, strumentoId, [attivitaId+colturaId+strumentoId]',
      impostazioni: 'chiave',
      proprietari: 'id, nome, deletedAt',
      terreni: 'id, proprietarioId, nome, deletedAt',
      campagne: 'id, terrenoId, anno, deletedAt',
      persone: 'id, nome, deletedAt',
      gruppi: 'id, nome',
      gruppoPersone: 'id, gruppoId, personaId',
      lavori: 'id, data, terrenoId, campagnaId, proprietarioId, tipo, deletedAt',
      lavoroPersone: 'id, lavoroId, personaId',
      trattamenti: 'id, dataFatto, terrenoId, campagnaId, stato, prossimoData, deletedAt',
      trattamentoPersone: 'id, trattamentoId, personaId',
      raccolti: 'id, campagnaId, terrenoId, anno, deletedAt',
      promemoria: 'id, dataOra, completato',
      seedMeta: 'chiave',
    });

    // Schema v2 con migrazione sicura
    this.version(2).stores({
      colture: 'id, seedId, nome',
      varietaColturali: 'id, seedId, colturaId, nome',
      attivita: 'id, seedId, nome, categoria',
      strumenti: 'id, seedId, nome, categoria',
      avversita: 'id, seedId, nome',
      prodotti: 'id, seedId, nome, ammessoBio, revocatoUE',
      cicliTrattamento: 'id, seedId, nome',
      prezziario: 'id, seedId, attivitaId, colturaId, strumentoId, validaAl, [attivitaId+colturaId+strumentoId]',
      tariffe: 'id, seedId, attivitaId, colturaId, strumentoId',
      impostazioni: 'chiave',
      proprietari: 'id, nome, tipo, deletedAt',
      terreni: 'id, proprietarioId, colturaId, nome, deletedAt',
      campagne: 'id, terrenoId, anno, deletedAt',
      persone: 'id, nome, deletedAt',
      squadre: 'id, nome, deletedAt',
      gruppi: 'id, nome',
      gruppoPersone: 'id, gruppoId, personaId',
      lavori: 'id, data, terrenoId, campagnaId, proprietarioId, squadraId, tipo, statoPagamento, deletedAt',
      lavoroPersone: 'id, lavoroId, personaId',
      trattamenti: 'id, dataFatto, terrenoId, campagnaId, stato, prossimoData, deletedAt',
      trattamentoPersone: 'id, trattamentoId, personaId',
      magazzino: 'id, prodottoId, deletedAt',
      raccolti: 'id, campagnaId, terrenoId, anno, deletedAt',
      analisiMaturazione: 'id, terrenoId, campagnaId, data',
      rilieviCampo: 'id, terrenoId, campagnaId, data, tipo',
      meteoCache: 'terrenoId, updatedAt',
      promemoria: 'id, dataOra, completato',
      seedMeta: 'chiave',
    }).upgrade(async (tx) => {
      // 1. Converte vecchie tariffe v1 nel nuovo Prezziario Unico
      const vecchieTariffe = await tx.table('tariffe').toArray().catch(() => []);
      const chiaviMigrate = new Set<string>();
      for (const t of vecchieTariffe) {
        if ((t as any).tipo === 'costo') continue;
        const k = `${t.attivitaId}_${t.colturaId}_${t.strumentoId}_${t.validaDal}`;
        if (chiaviMigrate.has(k)) continue;
        chiaviMigrate.add(k);
        await tx.table('prezziario').put({
          ...t,
          modalitaCalcolo: (t.importoPerEttaro && t.importoPerEttaro > 0) ? 'per_ettaro' : 'per_persona',
        });
      }

      // 2. Converte vecchie ore in quotaGiornata (<= 4h -> 0.5, > 4h -> 1)
      const lpList = await tx.table('lavoroPersone').toArray().catch(() => []);
      const quoteMap = new Map<string, (1 | 0.5)[]>();
      for (const lp of lpList) {
        const ore = (lp as any).ore ?? 8;
        const quota: 1 | 0.5 = ore <= 4 ? 0.5 : 1;
        await tx.table('lavoroPersone').update(lp.id, { quotaGiornata: quota });
        const arr = quoteMap.get(lp.lavoroId) || [];
        arr.push(quota);
        quoteMap.set(lp.lavoroId, arr);
      }

      // 3. Aggiorna i lavori esistenti
      await tx.table('lavori').toCollection().modify((lav: any) => {
        const quote = quoteMap.get(lav.id) || [1];
        lav.durataCantiere = quote.some((q) => q === 1) ? 1 : 0.5;
        lav.giornateUomoTotali = quote.reduce((s, q) => s + q, 0);
        lav.vocePrezziarioId = lav.tariffaId || null;
        lav.prezzoCalcolato = lav.prezzoCalcolato ?? 0;
        lav.prezzoFinale = lav.prezzoCalcolato ?? 0;
        lav.statoPagamento = lav.tipo === 'terzi' ? 'da_saldare' : 'non_applicabile';
      });

      // 4. Migra gruppi in squadre se presenti
      const vecchiGruppi = await tx.table('gruppi').toArray().catch(() => []);
      const vecchiGruppiPersone = await tx.table('gruppoPersone').toArray().catch(() => []);
      for (const g of vecchiGruppi) {
        const pIds = vecchiGruppiPersone.filter(gp => gp.gruppoId === g.id).map(gp => gp.personaId);
        await tx.table('squadre').put({
          id: g.id,
          nome: g.nome,
          personaIds: pIds,
          isDemo: g.isDemo ?? false,
          deletedAt: null,
        });
      }
    });

    // Schema v3: Aggiunta tabella speseTerreno e supporto nuovo impianto / carburante
    this.version(3).stores({
      colture: 'id, seedId, nome',
      varietaColturali: 'id, seedId, colturaId, nome',
      attivita: 'id, seedId, nome, categoria',
      strumenti: 'id, seedId, nome, categoria',
      avversita: 'id, seedId, nome',
      prodotti: 'id, seedId, nome, ammessoBio, revocatoUE',
      cicliTrattamento: 'id, seedId, nome',
      prezziario: 'id, seedId, attivitaId, colturaId, strumentoId, validaAl, [attivitaId+colturaId+strumentoId]',
      tariffe: 'id, seedId, attivitaId, colturaId, strumentoId',
      impostazioni: 'chiave',
      proprietari: 'id, nome, tipo, deletedAt',
      terreni: 'id, proprietarioId, colturaId, nome, deletedAt',
      campagne: 'id, terrenoId, anno, deletedAt',
      persone: 'id, nome, deletedAt',
      squadre: 'id, nome, deletedAt',
      gruppi: 'id, nome',
      gruppoPersone: 'id, gruppoId, personaId',
      lavori: 'id, data, terrenoId, campagnaId, proprietarioId, squadraId, tipo, statoPagamento, deletedAt',
      lavoroPersone: 'id, lavoroId, personaId',
      trattamenti: 'id, dataFatto, terrenoId, campagnaId, stato, prossimoData, deletedAt',
      trattamentoPersone: 'id, trattamentoId, personaId',
      magazzino: 'id, prodottoId, deletedAt',
      raccolti: 'id, campagnaId, terrenoId, anno, deletedAt',
      analisiMaturazione: 'id, terrenoId, campagnaId, data',
      rilieviCampo: 'id, terrenoId, campagnaId, data, tipo',
      meteoCache: 'terrenoId, updatedAt',
      promemoria: 'id, dataOra, completato',
      seedMeta: 'chiave',
      speseTerreno: 'id, terrenoId, campagnaId, data, categoria, deletedAt',
    });

    // Schema v4: Aggiunta base dati modificabile Materiali & Costi
    this.version(4).stores({
      colture: 'id, seedId, nome',
      varietaColturali: 'id, seedId, colturaId, nome',
      attivita: 'id, seedId, nome, categoria',
      strumenti: 'id, seedId, nome, categoria',
      avversita: 'id, seedId, nome',
      prodotti: 'id, seedId, nome, ammessoBio, revocatoUE',
      cicliTrattamento: 'id, seedId, nome',
      prezziario: 'id, seedId, attivitaId, colturaId, strumentoId, validaAl, [attivitaId+colturaId+strumentoId]',
      tariffe: 'id, seedId, attivitaId, colturaId, strumentoId',
      impostazioni: 'chiave',
      proprietari: 'id, nome, tipo, deletedAt',
      terreni: 'id, proprietarioId, colturaId, nome, deletedAt',
      campagne: 'id, terrenoId, anno, deletedAt',
      persone: 'id, nome, deletedAt',
      squadre: 'id, nome, deletedAt',
      gruppi: 'id, nome',
      gruppoPersone: 'id, gruppoId, personaId',
      lavori: 'id, data, terrenoId, campagnaId, proprietarioId, squadraId, tipo, statoPagamento, deletedAt',
      lavoroPersone: 'id, lavoroId, personaId',
      trattamenti: 'id, dataFatto, terrenoId, campagnaId, stato, prossimoData, deletedAt',
      trattamentoPersone: 'id, trattamentoId, personaId',
      magazzino: 'id, prodottoId, deletedAt',
      raccolti: 'id, campagnaId, terrenoId, anno, deletedAt',
      analisiMaturazione: 'id, terrenoId, campagnaId, data',
      rilieviCampo: 'id, terrenoId, campagnaId, data, tipo',
      meteoCache: 'terrenoId, updatedAt',
      promemoria: 'id, dataOra, completato',
      seedMeta: 'chiave',
      speseTerreno: 'id, terrenoId, campagnaId, data, categoria, deletedAt',
      materialiCatalogo: 'id, seedId, categoria, nome, codiceUsoCad, deletedAt',
    });
  }
}

export const db = new ForTerraDatabase();
