import Papa from 'papaparse';
import { VoceLavoroPdfV2, OpzioniStampaLavori, VoceQuadernoCampagnaPdf } from './pdf';

export function scaricaCsv(dati: any[], nomeFile: string): void {
  const csv = Papa.unparse(dati, {
    delimiter: ';',
    quotes: true,
  });

  const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', `${nomeFile}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function esportaCsvLavoriV2(
  voci: VoceLavoroPdfV2[],
  opzioni: OpzioniStampaLavori,
  nomeFile: string
): void {
  const righeCsv = voci.map((v) => {
    const obj: Record<string, any> = {
      Data: v.data,
      'Terreno / Committente': v.clienteOTerreno,
      Lavorazione: v.attivita,
    };
    if (opzioni.mostraNoteStrumenti) {
      obj['Strumento / Mezzo'] = v.mezzoOStrumento || '';
    }
    if (opzioni.mostraNomiOperatori) {
      obj.Operatori = v.operatori || '';
    }
    obj['Giornate lavorate'] = typeof v.giornateUomo === 'number'
      ? v.giornateUomo.toFixed(2).replace('.', ',')
      : (v.giornateUomo || '');

    // Includi sempre la colonna per garantire le intestazioni uniformi
    obj['Superficie (ha)'] = v.superficieHa !== undefined && v.superficieHa !== null
      ? Number(v.superficieHa).toFixed(2).replace('.', ',')
      : '';

    if (opzioni.mostraPrezzi) {
      obj['Importo (€)'] = v.importoEuro !== undefined && v.importoEuro !== null
        ? Number(v.importoEuro).toFixed(2).replace('.', ',')
        : '';
    }
    if (opzioni.mostraStatoPagamento) {
      obj['Stato saldo'] = v.statoPagamento || '';
    }
    // Includi sempre la colonna Note
    obj.Note = v.note || '';
    return obj;
  });

  scaricaCsv(righeCsv, nomeFile);
}

export function esportaCsvQuadernoCampagna(
  trattamenti: VoceQuadernoCampagnaPdf[],
  anno: number
): void {
  const righeCsv = trattamenti.map((t) => ({
    Data: t.data,
    Appezzamento: t.appezzamento,
    'Superficie (ha)': typeof t.superficieTrattataHa === 'number'
      ? t.superficieTrattataHa.toFixed(2).replace('.', ',')
      : (t.superficieTrattataHa || ''),
    'Prodotto commerciale': t.prodottoCommerciale,
    'Principio attivo': t.principioAttivo,
    'N. Registrazione': t.numeroRegistrazione || '',
    'Dose distribuita': t.doseDistribuita,
    'Quantità totale distribuita': String(t.quantitaTotaleKgL || '').replace('.', ','),
    'Avversità target': t.avversitaTarget,
    'Tempo di carenza (gg)': t.tempoCarenzaGiorni ?? 0,
    Operatore: t.operatore || ''
  }));

  scaricaCsv(righeCsv, `forterra_quaderno_campagna_${anno}`);
}
