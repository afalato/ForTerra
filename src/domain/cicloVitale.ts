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

function giornoDellAnno(data: Date): number {
  const inizio = new Date(data.getFullYear(), 0, 0);
  return Math.floor((data.getTime() - inizio.getTime()) / (1000 * 60 * 60 * 24));
}

export function calcolaStatoCicloVitale(params: {
  terreno: Terreno;
  varieta?: VarietaColturale | null;
  campagna?: Campagna | null;
  dataRiferimento?: Date;
}) {
  const { terreno, varieta, campagna, dataRiferimento = new Date() } = params;
  const fasi =
    terreno.colturaId === 'vigneto'
      ? FASI_VITE
      : terreno.colturaId === 'uliveto'
      ? FASI_OLIVO
      : null;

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

  // Percentuale avanzamento ciclo nell'annata (0 - 100%)
  const percentualeAnno = Math.min(100, Math.max(0, Math.round((doyNormalizzato / 365) * 100)));

  // Stima finestra raccolta prevista nell'anno corrente
  let dataRaccoltaStimata = campagna?.dataRaccoltaStimata || null;
  if (!dataRaccoltaStimata) {
    const invaiaturaOsservata = campagna?.fasiOsservate?.find((o) => o.faseId === 'invaiatura');
    if (terreno.colturaId === 'vigneto' && invaiaturaOsservata) {
      const ggMat = varieta?.giorniInvaiaturaMaturazione ?? 42;
      dataRaccoltaStimata = format(addDays(parseISO(invaiaturaOsservata.dataOsservata), ggMat), 'yyyy-MM-dd');
    } else {
      const faseRaccolta = fasi[fasi.length - (terreno.colturaId === 'vigneto' ? 2 : 1)];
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
