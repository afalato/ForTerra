// SPDX-License-Identifier: AGPL-3.0-or-later
import { addDays, differenceInCalendarDays, format, parseISO } from 'date-fns';
import { Campagna, Terreno, VarietaColturale } from './types';

export interface FaseFenologicaDef {
  id: string;
  nome: string;
  periodoMese: string;
  giornoAnnoInizioBase: number; // Giorno dell'anno (1-365) per varietà media in Centro Italia
  giornoAnnoFineBase: number;
  operazioniTipiche: string;
  attenzioneTecnica: string;
}

export const FASI_VITE: FaseFenologicaDef[] = [
  {
    id: 'riposo',
    nome: 'Riposo invernale',
    periodoMese: 'Dic–Feb',
    giornoAnnoInizioBase: 1,
    giornoAnnoFineBase: 68,
    operazioniTipiche: 'Potatura secca, stralciatura, controllo pali e fili di banchina.',
    attenzioneTecnica: 'Evitare tagli grossi in giornate umide per ridurre ingressi di mal dell’esca.',
  },
  {
    id: 'pianto_rottura',
    nome: 'Pianto e rottura gemme',
    periodoMese: 'Marzo',
    giornoAnnoInizioBase: 69,
    giornoAnnoFineBase: 98,
    operazioniTipiche: 'Chiusura legatura capi a frutto, lavorazione interfilare o trinciatura.',
    attenzioneTecnica: 'Gemme gonfie sensibili a ritorni di freddo nei fondovalle.',
  },
  {
    id: 'germogliamento',
    nome: 'Germogliamento e grappolini',
    periodoMese: 'Apr–Mag',
    giornoAnnoInizioBase: 99,
    giornoAnnoFineBase: 140,
    operazioniTipiche: 'Scacchiatura sul ceppo, spollonatura, avvio difesa antiperonosporica.',
    attenzioneTecnica: 'Con germogli oltre 10 cm e pioggia >= 10 mm parte il rischio infezioni primarie.',
  },
  {
    id: 'fioritura',
    nome: 'Fioritura',
    periodoMese: 'Mag–Giu',
    giornoAnnoInizioBase: 141,
    giornoAnnoFineBase: 162,
    operazioniTipiche: 'Palizzamento germogli nei fili, eventuale cimatura leggera.',
    attenzioneTecnica: 'Sospendere insetticidi; massima delicatezza per non ostacolare l’allegagione.',
  },
  {
    id: 'allegagione_chiusura',
    nome: 'Allegagione e chiusura grappolo',
    periodoMese: 'Giu–Lug',
    giornoAnnoInizioBase: 163,
    giornoAnnoFineBase: 205,
    operazioniTipiche: 'Protezione oidio e peronospora su acino, sfogliatura moderata lato mattina.',
    attenzioneTecnica: 'Ultima finestra utile per raggiungere l’interno del grappolo prima che serri.',
  },
  {
    id: 'invaiatura',
    nome: 'Invaiatura',
    periodoMese: 'Lug–Ago',
    giornoAnnoInizioBase: 206,
    giornoAnnoFineBase: 235,
    operazioniTipiche: 'Eventuale diradamento grappoli in eccesso, controllo integrità sanitaria.',
    attenzioneTecnica: 'Dall’invaiatura mancano circa 35-50 giorni alla raccolta secondo la varietà.',
  },
  {
    id: 'maturazione',
    nome: 'Maturazione e vendemmia',
    periodoMese: 'Ago–Ott',
    giornoAnnoInizioBase: 236,
    giornoAnnoFineBase: 288,
    operazioniTipiche: 'Campionamento zuccheri e acidità, preparazione attrezzatura e raccolta.',
    attenzioneTecnica: 'Verificare sempre la scadenza dei tempi di carenza prima dello stacco.',
  },
  {
    id: 'post_vendemmia',
    nome: 'Caduta foglie e riposo',
    periodoMese: 'Ott–Nov',
    giornoAnnoInizioBase: 289,
    giornoAnnoFineBase: 366,
    operazioniTipiche: 'Concimazione organica autunnale, semina sovescio, sistemazione scoli.',
    attenzioneTecnica: 'Le riserve accumulate nel legno prima della defogliazione nutrono il germogliamento futuro.',
  },
];

export const FASI_OLIVO: FaseFenologicaDef[] = [
  {
    id: 'riposo_olivo',
    nome: 'Riposo invernale',
    periodoMese: 'Dic–Feb',
    giornoAnnoInizioBase: 1,
    giornoAnnoFineBase: 55,
    operazioniTipiche: 'Concimazione organica di fondo, manutenzione scoli e rete viaria.',
    attenzioneTecnica: 'Nelle zone soggette a gelate attendere fine febbraio prima di iniziare la potatura.',
  },
  {
    id: 'potatura_ripresa',
    nome: 'Ripresa vegetativa e potatura',
    periodoMese: 'Feb–Apr',
    giornoAnnoInizioBase: 56,
    giornoAnnoFineBase: 105,
    operazioniTipiche: 'Potatura a vaso policonico, trinciatura sarmenti, trattamento rameico sui tagli.',
    attenzioneTecnica: 'Disinfettare le forbici passando da piante con tubercoli di rogna ad alberi sani.',
  },
  {
    id: 'mignolatura',
    nome: 'Mignolatura',
    periodoMese: 'Apr–Mag',
    giornoAnnoInizioBase: 106,
    giornoAnnoFineBase: 142,
    operazioniTipiche: 'Sfalcio erba, eventuale apporto fogliare di boro e azoto pre-fiorale.',
    attenzioneTecnica: 'Controllare la presenza di cotonello o generazione antofaga della tignola.',
  },
  {
    id: 'fioritura_olivo',
    nome: 'Fioritura',
    periodoMese: 'Mag–Giu',
    giornoAnnoInizioBase: 143,
    giornoAnnoFineBase: 168,
    operazioniTipiche: 'Nessun intervento sulla chioma durante l’apertura dei fiori.',
    attenzioneTecnica: 'L’impollinazione avviene tramite il vento: piogge prolungate o venti torridi riducono l’allegagione.',
  },
  {
    id: 'indurimento_nocciolo',
    nome: 'Allegagione e indurimento nocciolo',
    periodoMese: 'Luglio',
    giornoAnnoInizioBase: 169,
    giornoAnnoFineBase: 212,
    operazioniTipiche: 'Installazione trappole mosca olearia, copertura preventiva con caolino o zeolite.',
    attenzioneTecnica: 'Appena il nocciolo lignifica la drupa diventa recettiva alla puntura della mosca.',
  },
  {
    id: 'inolizione_invaiatura',
    nome: 'Ingrossamento e invaiatura',
    periodoMese: 'Ago–Ott',
    giornoAnnoInizioBase: 213,
    giornoAnnoFineBase: 288,
    operazioniTipiche: 'Rilievi settimanali punture attive su 100 drupe, spollonatura estiva.',
    attenzioneTecnica: 'Intervenire solo al raggiungimento della soglia rispettando i tempi di carenza.',
  },
  {
    id: 'raccolta_olivo',
    nome: 'Maturazione e raccolta',
    periodoMese: 'Ott–Dic',
    giornoAnnoInizioBase: 289,
    giornoAnnoFineBase: 366,
    operazioniTipiche: 'Raccolta a invaiatura ottimale, molitura rapida entro 24 ore.',
    attenzioneTecnica: 'Su varietà sensibili alla rogna valutare copertura rameica subito dopo l’abbacchiatura.',
  },
];

export const FASI_FRUTTETO: FaseFenologicaDef[] = [
  {
    id: 'riposo_frutteto',
    nome: 'Riposo invernale e potatura secca',
    periodoMese: 'Dic–Feb',
    giornoAnnoInizioBase: 1,
    giornoAnnoFineBase: 60,
    operazioniTipiche: 'Potatura secca di produzione, eliminazione rami colpiti da cancri, trattamenti rameici a gemma chiusa.',
    attenzioneTecnica: 'Su pesco e drupacee intervenire prima del rigonfiamento gemme per contenere la bolla.',
  },
  {
    id: 'bottoni_fiorali',
    nome: 'Rottura gemme e bottoni fiorali',
    periodoMese: 'Mar–Apr',
    giornoAnnoInizioBase: 61,
    giornoAnnoFineBase: 95,
    operazioniTipiche: 'Concimazione di ripresa, apertura impianti irrigui, stesura reti antigrandine post-impollinazione.',
    attenzioneTecnica: 'Massima attenzione a gelate tardive e infezioni precoci di ticchiolatura e monilia.',
  },
  {
    id: 'fioritura_frutteto',
    nome: 'Fioritura',
    periodoMese: 'Apr',
    giornoAnnoInizioBase: 96,
    giornoAnnoFineBase: 120,
    operazioniTipiche: 'Tutela pronubi e insetti impollinatori, nessun trattamento insetticida.',
    attenzioneTecnica: 'Piogge persistenti in fioritura aumentano drasticamente il rischio di monilia su drupacee.',
  },
  {
    id: 'allegagione_diradamento',
    nome: 'Scamiciatura, allegagione e diradamento',
    periodoMese: 'Mag–Giu',
    giornoAnnoInizioBase: 121,
    giornoAnnoFineBase: 165,
    operazioniTipiche: 'Diradamento manuale o meccanico dei frutticini, posizionamento trappole carpocapsa/cydia/cimice.',
    attenzioneTecnica: 'Un diradamento tempestivo migliora pezzatura, colore e riduce l’alternanza di produzione.',
  },
  {
    id: 'accrescimento_frutti',
    nome: 'Accrescimento frutti ed invaiatura',
    periodoMese: 'Giu–Lug',
    giornoAnnoInizioBase: 166,
    giornoAnnoFineBase: 215,
    operazioniTipiche: 'Potatura verde/sfemminellatura, gestione irrigua controllata, monitoraggio cimice asiatica e afidi.',
    attenzioneTecnica: 'Mantenere asciutti i colletti e adeguato arieggiamento della chioma.',
  },
  {
    id: 'maturazione_frutteto',
    nome: 'Maturazione e raccolta scalare',
    periodoMese: 'Lug–Ott',
    giornoAnnoInizioBase: 216,
    giornoAnnoFineBase: 295,
    operazioniTipiche: 'Stacco scalare per calibro e gradi °Brix, gestione bins e conferimento/cella frigo.',
    attenzioneTecnica: 'Rispettare scrupolosamente il tempo di carenza di ciascun formulato per ogni stacco.',
  },
  {
    id: 'caduta_foglie_frutteto',
    nome: 'Post-raccolta e caduta foglie',
    periodoMese: 'Ott–Dic',
    giornoAnnoInizioBase: 296,
    giornoAnnoFineBase: 366,
    operazioniTipiche: 'Chiusura reti antigrandine, trinciatura foglie/residui, trattamento rameico alla caduta foglie.',
    attenzioneTecnica: 'La protezione sulle cicatrici fogliari riduce le infezioni batteriche e fungine invernali.',
  },
];

export const FASI_AGRUMETO: FaseFenologicaDef[] = [
  {
    id: 'riposo_raccolta_tardiva',
    nome: 'Riposo invernale e raccolta agrumi',
    periodoMese: 'Dic–Feb',
    giornoAnnoInizioBase: 1,
    giornoAnnoFineBase: 65,
    operazioniTipiche: 'Raccolta arance e limoni invernali, controllo ristagni idrici e danni da freddo.',
    attenzioneTecnica: 'Evitare lavorazioni profonde che danneggiano l’apparato radicale superficiale.',
  },
  {
    id: 'ripresa_potatura_agrumi',
    nome: 'Ripresa vegetativa e potatura',
    periodoMese: 'Mar–Apr',
    giornoAnnoInizioBase: 66,
    giornoAnnoFineBase: 105,
    operazioniTipiche: 'Potatura di sfoltimento chioma, concimazione primaverile e verifica microirrigatori.',
    attenzioneTecnica: 'Su limoni proteggere i tagli grossi con mastice o rame contro il malsecco.',
  },
  {
    id: 'zagara_fioritura',
    nome: 'Zagara (Fioritura)',
    periodoMese: 'Apr–Mag',
    giornoAnnoInizioBase: 106,
    giornoAnnoFineBase: 145,
    operazioniTipiche: 'Tutela api durante l’intensa fioritura, controllo afidi sui nuovi germogli.',
    attenzioneTecnica: 'Sbalzi idrici durante la zagara favoriscono la cascola dei fiorellini.',
  },
  {
    id: 'allegagione_cascola',
    nome: 'Allegagione e cascola fisiologica',
    periodoMese: 'Giu–Lug',
    giornoAnnoInizioBase: 146,
    giornoAnnoFineBase: 205,
    operazioniTipiche: 'Avvio turni irrigui regolari, monitoraggio cocciniglie e ragnetto rosso.',
    attenzioneTecnica: 'L’olio bianco minerale va applicato nelle ore fresche con piante ben idratate.',
  },
  {
    id: 'ingrossamento_agrumi',
    nome: 'Ingrossamento e cambio colore',
    periodoMese: 'Ago–Ott',
    giornoAnnoInizioBase: 206,
    giornoAnnoFineBase: 295,
    operazioniTipiche: 'Monitoraggio mosca mediterranea della frutta con trappole, sfalcio interfila.',
    attenzioneTecnica: 'Attenzione alle piogge autunnali su frutti in maturazione per prevenire marciumi.',
  },
  {
    id: 'raccolta_agrumi',
    nome: 'Maturazione e raccolta',
    periodoMese: 'Nov–Dic',
    giornoAnnoInizioBase: 296,
    giornoAnnoFineBase: 366,
    operazioniTipiche: 'Raccolta con forbici a punta arrotondata per evitare lesioni all’epicarpo.',
    attenzioneTecnica: 'Rispettare tempi di carenza e condizioni asciutte alla raccolta.',
  },
];

export const FASI_FRUTTA_GUSCIO: FaseFenologicaDef[] = [
  {
    id: 'riposo_guscio',
    nome: 'Riposo invernale e fioritura precoce',
    periodoMese: 'Dic–Feb',
    giornoAnnoInizioBase: 1,
    giornoAnnoFineBase: 60,
    operazioniTipiche: 'Potatura secca, spollonatura basale (nocciolo), trinciatura residui di potatura.',
    attenzioneTecnica: 'Mandorlo e nocciolo fioriscono precocemente: attenzione ai ritorni di freddo.',
  },
  {
    id: 'germogliamento_guscio',
    nome: 'Germogliamento e sviluppo chioma',
    periodoMese: 'Mar–Apr',
    giornoAnnoInizioBase: 61,
    giornoAnnoFineBase: 120,
    operazioniTipiche: 'Concimazione azotata frazionata, controllo monilia (mandorlo) e afidi.',
    attenzioneTecnica: 'Livellamento e preparazione del cotico erboso per la futura raccolta a terra.',
  },
  {
    id: 'allegagione_indurimento_guscio',
    nome: 'Allegagione e riempimento seme',
    periodoMese: 'Mag–Lug',
    giornoAnnoInizioBase: 121,
    giornoAnnoFineBase: 205,
    operazioniTipiche: 'Spollonatura estiva nocciolo, monitoraggio cimice asiatica e balanino.',
    attenzioneTecnica: 'Le punture di cimice nella fase di seme lattiginoso causano cimiciato e cascola.',
  },
  {
    id: 'maturazione_raccolta_guscio',
    nome: 'Deiscenza mallo e raccolta',
    periodoMese: 'Ago–Ott',
    giornoAnnoInizioBase: 206,
    giornoAnnoFineBase: 295,
    operazioniTipiche: 'Trinciatura bassa prima della cascola, raccolta meccanica/manuale ed essiccazione rapida.',
    attenzioneTecnica: 'Essiccare sotto il 6% di umidità (nocciole/mandorle) per evitare muffe e micotossine.',
  },
  {
    id: 'post_raccolta_guscio',
    nome: 'Caduta foglie e riposo',
    periodoMese: 'Nov–Dic',
    giornoAnnoInizioBase: 296,
    giornoAnnoFineBase: 366,
    operazioniTipiche: 'Concimazione fosfo-potassica/organica autunnale, pulizia scoli.',
    attenzioneTecnica: 'Interrare o trinciare i ricci/malli infetti per ridurre l’inoculo primaverile.',
  },
];

/**
 * Calcola il giorno dell'anno (1-366) in modo immuni ai cambi dell'ora legale (DST).
 */
export function giornoDellAnno(data: Date): number {
  const utcData = Date.UTC(data.getFullYear(), data.getMonth(), data.getDate());
  const utcInizio = Date.UTC(data.getFullYear(), 0, 0);
  return Math.floor((utcData - utcInizio) / 86400000);
}

export function getFasiPerColtura(colturaId: string): FaseFenologicaDef[] | null {
  switch (colturaId) {
    case 'vigneto':
      return FASI_VITE;
    case 'uliveto':
      return FASI_OLIVO;
    case 'frutteto':
      return FASI_FRUTTETO;
    case 'agrumeto':
      return FASI_AGRUMETO;
    case 'frutta_guscio':
      return FASI_FRUTTA_GUSCIO;
    default:
      return null;
  }
}

export function calcolaStatoCicloVitale(params: {
  terreno: Terreno;
  varieta?: VarietaColturale | null;
  campagna?: Campagna | null;
  dataRiferimento?: Date;
}) {
  const { terreno, varieta, campagna, dataRiferimento = new Date() } = params;
  const fasi = getFasiPerColtura(terreno.colturaId);

  if (!fasi) return null;

  // Scostamento per epoca varietale + latitudine geografica
  const offsetVarieta: Record<string, number> = {
    precoce: -10,
    media: 0,
    medio_tardiva: 8,
    tardiva: 16,
  };
  let scostamentoGiorni = varieta ? offsetVarieta[varieta.epocaMaturazione] || 0 : 0;

  if (typeof terreno.lat === 'number') {
    if (terreno.lat < 41.5) scostamentoGiorni -= 8;       // Sud e Isole: anticipo
    else if (terreno.lat > 44.3) scostamentoGiorni += 8;  // Nord e fascia prealpina: posticipo
  }

  // Se l'agricoltore ha registrato un'osservazione reale in questa campagna, ricalibra lo scostamento
  let faseConfermataManualmente = false;
  if (campagna?.fasiOsservate && campagna.fasiOsservate.length > 0) {
    const ultima = campagna.fasiOsservate[campagna.fasiOsservate.length - 1];
    const def = fasi.find((f) => f.id === ultima.faseId);
    if (def) {
      const doyOsservato = giornoDellAnno(parseISO(ultima.dataOsservata));
      scostamentoGiorni = doyOsservato - def.giornoAnnoInizioBase;
      faseConfermataManualmente = true;
    }
  }

  const doyOggi = giornoDellAnno(dataRiferimento);
  const doyNormalizzato = Math.max(1, Math.min(365, doyOggi - scostamentoGiorni));

  let indiceAttuale = fasi.findIndex(
    (f) => doyNormalizzato >= f.giornoAnnoInizioBase && doyNormalizzato <= f.giornoAnnoFineBase
  );
  if (indiceAttuale === -1) {
    indiceAttuale = doyNormalizzato < fasi[0].giornoAnnoInizioBase ? 0 : fasi.length - 1;
  }
  const faseAttuale = fasi[indiceAttuale];

  const percentualeAnno = Math.min(100, Math.max(0, Math.round((doyNormalizzato / 365) * 100)));

  // Stima finestra raccolta prevista nell'anno corrente
  let dataRaccoltaStimata = campagna?.dataRaccoltaStimata || null;
  if (!dataRaccoltaStimata) {
    const invaiaturaOsservata = campagna?.fasiOsservate?.find((o) => o.faseId === 'invaiatura');
    if (terreno.colturaId === 'vigneto' && invaiaturaOsservata) {
      const ggMat = varieta?.giorniInvaiaturaMaturazione ?? 42;
      dataRaccoltaStimata = format(addDays(parseISO(invaiaturaOsservata.dataOsservata), ggMat), 'yyyy-MM-dd');
    } else {
      const raccoltaMap: Record<string, number> = {
        vigneto: fasi.length - 2,
        uliveto: fasi.length - 1,
        frutteto: fasi.length - 2,
        agrumeto: fasi.length - 1,
        frutta_guscio: fasi.length - 2,
      };
      const idxRaccolta = Math.max(0, raccoltaMap[terreno.colturaId] ?? fasi.length - 1);
      const faseRaccolta = fasi[idxRaccolta];
      const inizioAnno = new Date(dataRiferimento.getFullYear(), 0, 1);
      dataRaccoltaStimata = format(
        addDays(inizioAnno, faseRaccolta.giornoAnnoInizioBase + scostamentoGiorni + 10),
        'yyyy-MM-dd'
      );
    }
  }

  const giorniAllaRaccolta = dataRaccoltaStimata
    ? differenceInCalendarDays(parseISO(dataRaccoltaStimata), dataRiferimento)
    : null;

  return {
    fasi,
    indiceAttuale,
    faseAttuale,
    scostamentoGiorni,
    faseConfermataManualmente,
    percentualeAnno,
    dataRaccoltaStimata,
    giorniAllaRaccolta,
  };
}
