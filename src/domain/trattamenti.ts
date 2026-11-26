import { format, addDays, parseISO, isBefore, startOfDay } from 'date-fns';
import { Trattamento, CicloTrattamento, StatoTrattamento } from './types';

/**
 * Calcola la data del prossimo trattamento a partire dalla data di esecuzione e dall'intervallo in giorni.
 */
export function calcolaProssimoData(dataFatto: string, intervalloGiorni: number): string {
  try {
    const data = parseISO(dataFatto);
    const prossimo = addDays(data, intervalloGiorni);
    return format(prossimo, 'yyyy-MM-dd');
  } catch {
    return '';
  }
}

/**
 * Calcola lo stato effettivo di un trattamento considerando la data attuale:
 * se è pianificato e la data prevista è passata, ritorna 'in_ritardo'.
 */
export function determinaStatoTrattamento(trattamento: Trattamento, oggi: Date = new Date()): StatoTrattamento {
  if (trattamento.stato === 'fatto' || trattamento.stato === 'annullato') {
    return trattamento.stato;
  }

  const dataRiferimento = trattamento.prossimoData || trattamento.dataFatto;
  if (!dataRiferimento) return 'pianificato';

  try {
    const dataTarget = startOfDay(parseISO(dataRiferimento));
    const oggiInizio = startOfDay(oggi);

    if (isBefore(dataTarget, oggiInizio)) {
      return 'in_ritardo';
    }
    return 'pianificato';
  } catch {
    return trattamento.stato;
  }
}

/**
 * Genera l'elenco di trattamenti pianificati partendo da un ciclo predefinito e una data iniziale.
 */
export function espandiCicloTrattamento(
  ciclo: CicloTrattamento,
  terrenoId: string,
  campagnaId: string,
  dataInizio: string
): Omit<Trattamento, 'id' | 'createdAt' | 'updatedAt' | 'deletedAt'>[] {
  const dataBase = parseISO(dataInizio);

  return ciclo.passi.map((passo, index) => {
    const dataPasso = format(addDays(dataBase, passo.giorno), 'yyyy-MM-dd');
    
    // Il prossimo passo definisce l'intervallo
    const prossimoPasso = ciclo.passi[index + 1];
    const intervallo = prossimoPasso ? prossimoPasso.giorno - passo.giorno : null;
    const prossimoData = prossimoPasso ? format(addDays(dataBase, prossimoPasso.giorno), 'yyyy-MM-dd') : null;

    return {
      dataFatto: dataPasso,
      tipo: 'fitosanitario',
      prodottoId: passo.prodottoSeedId,
      dose: passo.doseConsigliata || undefined,
      avversitaIds: passo.avversitaSeedId ? [passo.avversitaSeedId] : [],
      terrenoId,
      campagnaId,
      prossimoData,
      prossimoIntervalloGiorni: intervallo,
      notificaAnticipoGiorni: 1,
      stato: index === 0 ? 'pianificato' : 'pianificato',
      isDemo: false,
      note: `Da ciclo: ${ciclo.nome} (Passo ${index + 1})`
    };
  });
}
