import { db } from './schema';
import { format } from 'date-fns';
import { SEED_PREZZIARIO } from './seed/prezziario';
import {
  Proprietario,
  Terreno,
  Campagna,
  Persona,
  Squadra,
  Gruppo,
  Lavoro,
  LavoroPersona,
  QuotaGiornata,
  Trattamento,
  TrattamentoPersona,
  Raccolto,
  VocePrezziario,
  Coltura,
  VarietaColturale,
  Attivita,
  Strumento,
  Avversita,
  Prodotto,
  CicloTrattamento,
  LottoMagazzino,
  AnalisiMaturazione,
  RilievoCampo,
  MeteoTerrenoCache,
  SpesaTerreno
} from '../domain/types';

// ======================= ANAGRAFICHE =======================

export async function getProprietariAttivi(): Promise<Proprietario[]> {
  return await db.proprietari.filter(p => !p.deletedAt).toArray();
}

export async function salvaProprietario(proprietario: Proprietario): Promise<void> {
  await db.proprietari.put(proprietario);
}

export async function getOrCreateProprietarioIo(): Promise<Proprietario> {
  const esistente = await db.proprietari.filter(p => !p.deletedAt && p.tipo === 'io').first();
  if (esistente) return esistente;
  const nomeAziendaImp = await db.impostazioni.get('nomeAzienda');
  const nome = (nomeAziendaImp?.valore as string) || 'Azienda Agricola';
  const nuovo: Proprietario = {
    id: 'prop_azienda_io',
    nome,
    tipo: 'io',
    isDemo: false,
    deletedAt: null
  };
  await db.proprietari.put(nuovo);
  return nuovo;
}

export async function getTerreniAttivi(): Promise<Terreno[]> {
  return await db.terreni.filter(t => !t.deletedAt).toArray();
}

export async function getTerreniByProprietario(proprietarioId: string): Promise<Terreno[]> {
  return await db.terreni.filter(t => !t.deletedAt && t.proprietarioId === proprietarioId).toArray();
}

export async function salvaTerreno(terreno: Terreno): Promise<void> {
  await db.terreni.put(terreno);
}

export async function getCampagneAttive(): Promise<Campagna[]> {
  return await db.campagne.filter(c => !c.deletedAt).toArray();
}

export async function getCampagneByTerreno(terrenoId: string): Promise<Campagna[]> {
  return await db.campagne.filter(c => !c.deletedAt && c.terrenoId === terrenoId).toArray();
}

export async function salvaCampagna(campagna: Campagna): Promise<void> {
  await db.campagne.put(campagna);
}

export async function getOrCreateCampagna(terrenoId: string, anno: number): Promise<Campagna> {
  const esistente = await db.campagne.filter(c => !c.deletedAt && c.terrenoId === terrenoId && c.anno === anno).first();
  if (esistente) return esistente;
  const nuova: Campagna = {
    id: `camp_${terrenoId}_${anno}`,
    terrenoId,
    nome: `Campagna ${anno}`,
    anno,
    dataInizio: `${anno}-01-01`,
    dataFine: `${anno}-12-31`,
    fasiOsservate: [],
    isDemo: false,
    deletedAt: null
  };
  await db.campagne.put(nuova);
  return nuova;
}

export async function getPersoneAttive(): Promise<Persona[]> {
  return await db.persone.filter(p => !p.deletedAt).toArray();
}

export async function salvaPersona(persona: Persona): Promise<void> {
  await db.persone.put(persona);
}

// Squadre (v2) e compatibilità Gruppi
export async function getSquadreAttive(): Promise<Squadra[]> {
  return await db.squadre.filter(s => !s.deletedAt).toArray();
}

export async function salvaSquadra(squadra: Squadra): Promise<void> {
  await db.squadre.put(squadra);
}

export async function softDeleteSquadra(id: string): Promise<void> {
  await db.squadre.update(id, { deletedAt: new Date().toISOString() });
}

export async function getGruppi(): Promise<Gruppo[]> {
  return await getSquadreAttive();
}

export async function softDeleteProprietario(id: string): Promise<void> {
  await db.proprietari.update(id, { deletedAt: new Date().toISOString() });
}

export async function softDeleteTerreno(id: string): Promise<void> {
  const now = new Date().toISOString();
  await db.transaction('rw', [db.terreni, db.campagne, db.trattamenti, db.meteoCache], async () => {
    await db.terreni.update(id, { deletedAt: now });
    await db.campagne.where('terrenoId').equals(id).modify({ deletedAt: now });
    await db.trattamenti.where('terrenoId').equals(id).filter(t => t.stato === 'pianificato').modify({ deletedAt: now, updatedAt: now });
    await db.meteoCache.delete(id);
  });
}

export async function softDeleteCampagna(id: string): Promise<void> {
  await db.campagne.update(id, { deletedAt: new Date().toISOString() });
}

export async function softDeletePersona(id: string): Promise<void> {
  const now = new Date().toISOString();
  await db.transaction('rw', [db.persone, db.squadre], async () => {
    await db.persone.update(id, { deletedAt: now });
    const squadreConPersona = await db.squadre.filter(s => !s.deletedAt && s.personaIds && s.personaIds.includes(id)).toArray();
    for (const sq of squadreConPersona) {
      await db.squadre.update(sq.id, {
        personaIds: sq.personaIds.filter(pid => pid !== id)
      });
    }
  });
}

// ======================= CATALOGHI =======================

export async function getColture(): Promise<Coltura[]> {
  return await db.colture.toArray();
}

export async function getVarietaColturali(): Promise<VarietaColturale[]> {
  return await db.varietaColturali.toArray();
}

export async function getVarietaByColtura(colturaId: string): Promise<VarietaColturale[]> {
  return await db.varietaColturali.where('colturaId').equals(colturaId).toArray();
}

export async function getAttivita(): Promise<Attivita[]> {
  return await db.attivita.toArray();
}

export async function getStrumenti(): Promise<Strumento[]> {
  return await db.strumenti.toArray();
}

export async function getAvversita(): Promise<Avversita[]> {
  return await db.avversita.toArray();
}

export async function getProdotti(): Promise<Prodotto[]> {
  return await db.prodotti.toArray();
}

export async function getProdottiAttivi(): Promise<Prodotto[]> {
  return await db.prodotti.filter(p => !p.revocatoUE).toArray();
}

export async function getCicliTrattamento(): Promise<CicloTrattamento[]> {
  return await db.cicliTrattamento.toArray();
}

export async function salvaCicloTrattamento(ciclo: CicloTrattamento): Promise<void> {
  await db.cicliTrattamento.put(ciclo);
}

export async function eliminaCicloTrattamento(id: string): Promise<void> {
  await db.cicliTrattamento.delete(id);
}

// Prezziario Unico
export async function getPrezziario(): Promise<VocePrezziario[]> {
  return await db.prezziario.toArray();
}

export async function salvaVocePrezziario(voce: VocePrezziario): Promise<void> {
  await db.prezziario.put(voce);
  // Mantieni sincrono con tabella tariffe se aperta
  await db.tariffe.put(voce).catch(() => {});
}

export async function eliminaVocePrezziario(id: string): Promise<void> {
  await db.transaction('rw', [db.prezziario, db.tariffe], async () => {
    await db.prezziario.delete(id);
    await db.tariffe.delete(id).catch(() => {});
  });
}

export async function ripristinaPrezziarioNazionale(): Promise<number> {
  await db.transaction('rw', [db.prezziario, db.tariffe], async () => {
    await db.prezziario.clear();
    await db.tariffe.clear().catch(() => {});
    await db.prezziario.bulkPut(SEED_PREZZIARIO);
    await db.tariffe.bulkPut(SEED_PREZZIARIO).catch(() => {});
  });
  return SEED_PREZZIARIO.length;
}

export async function aggiornaPrezziarioMassivo(variazionePct: number): Promise<number> {
  if (isNaN(variazionePct) || variazionePct === 0) return 0;
  // Limita variazione tra -90% e +500%
  const pctSicura = Math.max(-90, Math.min(500, variazionePct));
  let count = 0;
  const moltiplicatore = 1 + (pctSicura / 100);

  await db.transaction('rw', [db.prezziario, db.tariffe], async () => {
    await db.prezziario.toCollection().modify((voce) => {
      voce.importoGiornata = Math.max(0, Math.round(voce.importoGiornata * moltiplicatore * 10) / 10);
      voce.importoMezzaGiornata = Math.max(0, Math.round(voce.importoMezzaGiornata * moltiplicatore * 10) / 10);
      if (voce.importoPerEttaro > 0) {
        voce.importoPerEttaro = Math.max(0, Math.round(voce.importoPerEttaro * moltiplicatore * 10) / 10);
      }
      voce.modificataDallUtente = true;
      count++;
    });
    // Sincronizza tabella legacy
    const voci = await db.prezziario.toArray();
    await db.tariffe.bulkPut(voci).catch(() => {});
  });
  return count;
}

// Compatibilità v1 per getTariffe
export async function getTariffe(): Promise<VocePrezziario[]> {
  return await getPrezziario();
}

// ======================= LAVORI =======================

export async function getLavoriAttivi(): Promise<Lavoro[]> {
  return await db.lavori.filter(l => !l.deletedAt).reverse().sortBy('data');
}

export async function getLavoroPersone(lavoroId: string): Promise<LavoroPersona[]> {
  return await db.lavoroPersone.where('lavoroId').equals(lavoroId).toArray();
}

export async function getLavoroPersoneAll(): Promise<LavoroPersona[]> {
  return await db.lavoroPersone.toArray();
}

export async function salvaLavoroCompleto(
  lavoro: Lavoro,
  personeConQuota: { personaId: string; quotaGiornata?: QuotaGiornata; ore?: number }[]
): Promise<void> {
  await db.transaction('rw', db.lavori, db.lavoroPersone, async () => {
    await db.lavori.put(lavoro);
    await db.lavoroPersone.where('lavoroId').equals(lavoro.id).delete();
    for (const p of personeConQuota) {
      const quota: QuotaGiornata = p.quotaGiornata ?? ((p.ore ?? 8) <= 4 ? 0.5 : 1);
      await db.lavoroPersone.put({
        id: `${lavoro.id}_${p.personaId}`,
        lavoroId: lavoro.id,
        personaId: p.personaId,
        quotaGiornata: quota,
        ore: quota === 1 ? 8 : 4
      });
    }
  });
}

export async function softDeleteLavoro(id: string): Promise<void> {
  await db.lavori.update(id, { deletedAt: new Date().toISOString(), updatedAt: new Date().toISOString() });
}

export async function segnaLavoriSaldati(lavoroIds: string[]): Promise<void> {
  if (!lavoroIds || lavoroIds.length === 0) return;
  const oggi = format(new Date(), 'yyyy-MM-dd');
  const now = new Date().toISOString();
  await db.lavori
    .where('id')
    .anyOf(lavoroIds)
    .filter(l => l.tipo === 'terzi' && l.statoPagamento !== 'saldato')
    .modify({
      statoPagamento: 'saldato',
      dataPagamento: oggi,
      updatedAt: now
    });
}

export async function toggleStatoPagamentoLavoro(id: string): Promise<'saldato' | 'da_saldare' | 'non_applicabile'> {
  const lav = await db.lavori.get(id);
  if (!lav || lav.tipo !== 'terzi') return 'non_applicabile';
  const nuovoStato: 'saldato' | 'da_saldare' = lav.statoPagamento === 'saldato' ? 'da_saldare' : 'saldato';
  await db.lavori.update(id, {
    statoPagamento: nuovoStato,
    dataPagamento: nuovoStato === 'saldato' ? format(new Date(), 'yyyy-MM-dd') : undefined,
    updatedAt: new Date().toISOString()
  });
  return nuovoStato;
}

// ======================= TRATTAMENTI =======================

export async function getTrattamentiAttivi(): Promise<Trattamento[]> {
  return await db.trattamenti.filter(t => !t.deletedAt).reverse().sortBy('dataFatto');
}

export async function getTrattamentoPersone(trattamentoId: string): Promise<TrattamentoPersona[]> {
  return await db.trattamentoPersone.where('trattamentoId').equals(trattamentoId).toArray();
}

export async function salvaTrattamentoCompleto(
  trattamento: Trattamento,
  personeConQuota: { personaId: string; quotaGiornata?: QuotaGiornata; ore?: number }[] = []
): Promise<void> {
  await db.transaction('rw', db.trattamenti, db.trattamentoPersone, db.magazzino, async () => {
    await db.trattamenti.put(trattamento);
    await db.trattamentoPersone.where('trattamentoId').equals(trattamento.id).delete();
    for (const p of personeConQuota) {
      const quota: QuotaGiornata = p.quotaGiornata ?? ((p.ore ?? 8) <= 4 ? 0.5 : 1);
      await db.trattamentoPersone.put({
        id: `${trattamento.id}_${p.personaId}`,
        trattamentoId: trattamento.id,
        personaId: p.personaId,
        quotaGiornata: quota,
        ore: quota === 1 ? 8 : 4
      });
    }

    // Se associato a un lotto magazzino, scarica la quantità distribuita
    if (trattamento.lottoMagazzinoId && trattamento.quantitaTotaleProdotto && trattamento.stato === 'fatto') {
      const lotto = await db.magazzino.get(trattamento.lottoMagazzinoId);
      if (lotto) {
        const residuo = Math.max(0, lotto.quantitaResidua - trattamento.quantitaTotaleProdotto);
        await db.magazzino.update(lotto.id, { quantitaResidua: residuo });
      }
    }
  });
}

export async function segnaTrattamentoEseguito(id: string, dataEsecuzione: string): Promise<void> {
  await db.trattamenti.update(id, {
    stato: 'fatto',
    dataFatto: dataEsecuzione,
    updatedAt: new Date().toISOString()
  });
}

export async function softDeleteTrattamento(id: string): Promise<void> {
  await db.trattamenti.update(id, { deletedAt: new Date().toISOString(), updatedAt: new Date().toISOString() });
}

// ======================= MAGAZZINO FITOFARMACI =======================

export async function getLottiMagazzino(): Promise<LottoMagazzino[]> {
  return await db.magazzino.filter(l => !l.deletedAt).toArray();
}

export async function salvaLottoMagazzino(lotto: LottoMagazzino): Promise<void> {
  await db.magazzino.put(lotto);
}

export async function softDeleteLottoMagazzino(id: string): Promise<void> {
  await db.magazzino.update(id, { deletedAt: new Date().toISOString() });
}

// ======================= RACCOLTI =======================

export async function getRaccoltiAttivi(): Promise<Raccolto[]> {
  return await db.raccolti.filter(r => !r.deletedAt).reverse().sortBy('dataInizio');
}

export async function salvaRaccolto(raccolto: Raccolto): Promise<void> {
  await db.raccolti.put(raccolto);
}

export async function softDeleteRaccolto(id: string): Promise<void> {
  await db.raccolti.update(id, { deletedAt: new Date().toISOString() });
}

// ======================= ANALISI MATURAZIONE & RILIEVI =======================

export async function getAnalisiMaturazioneByTerreno(terrenoId: string): Promise<AnalisiMaturazione[]> {
  return await db.analisiMaturazione.where('terrenoId').equals(terrenoId).reverse().sortBy('data');
}

export async function salvaAnalisiMaturazione(analisi: AnalisiMaturazione): Promise<void> {
  await db.analisiMaturazione.put(analisi);
}

export async function getRilieviCampoByTerreno(terrenoId: string): Promise<RilievoCampo[]> {
  return await db.rilieviCampo.where('terrenoId').equals(terrenoId).reverse().sortBy('data');
}

export async function salvaRilievoCampo(rilievo: RilievoCampo): Promise<void> {
  await db.rilieviCampo.put(rilievo);
}

export async function toggleRisoltoRilievo(id: string, risolto: boolean): Promise<void> {
  await db.rilieviCampo.update(id, { risolto });
}

export async function eliminaRilievoCampo(id: string): Promise<void> {
  await db.rilieviCampo.delete(id);
}

// ======================= METEO CACHE =======================

export async function getMeteoCache(terrenoId: string): Promise<MeteoTerrenoCache | undefined> {
  return await db.meteoCache.get(terrenoId);
}

export async function salvaMeteoCache(cache: MeteoTerrenoCache): Promise<void> {
  await db.meteoCache.put(cache);
}

// ======================= IMPOSTAZIONI =======================

export async function getImpostazione<T = any>(chiave: string, defaultValue?: T): Promise<T> {
  const imp = await db.impostazioni.get(chiave);
  if (!imp) return defaultValue as T;
  return imp.valore as T;
}

export async function setImpostazione(chiave: string, valore: any): Promise<void> {
  const esistente = await db.impostazioni.get(chiave);
  await db.impostazioni.put({
    chiave,
    valore,
    isSistema: esistente ? esistente.isSistema : false,
    modificataDallUtente: true
  });
}

// ======================= SPESE TERRENO & CENTRO DI COSTO =======================

export async function getSpeseByTerreno(terrenoId: string): Promise<SpesaTerreno[]> {
  return await db.speseTerreno
    .where('terrenoId')
    .equals(terrenoId)
    .filter(s => !s.deletedAt)
    .reverse()
    .sortBy('data');
}

export async function salvaSpesaTerreno(spesa: SpesaTerreno): Promise<void> {
  await db.speseTerreno.put(spesa);
}

export async function salvaSpeseTerrenoBatch(spese: SpesaTerreno[]): Promise<void> {
  await db.speseTerreno.bulkPut(spese);
}

export async function softDeleteSpesaTerreno(id: string): Promise<void> {
  await db.speseTerreno.update(id, { deletedAt: new Date().toISOString() });
}
