// SPDX-License-Identifier: AGPL-3.0-or-later
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { VoceDistintaMateriale } from '../domain/types';

export interface ReportDatiAzienda {
  nome: string;
  indirizzo?: string;
  pIva?: string;
  patentinoFito?: string;
}

export interface OpzioniStampaLavori {
  mostraPrezzi: boolean;
  mostraNomiOperatori: boolean;
  mostraNoteStrumenti: boolean;
  mostraStatoPagamento: boolean;
}

export interface VoceLavoroPdfV2 {
  data: string;
  clienteOTerreno: string;
  attivita: string;
  mezzoOStrumento?: string;
  operatori?: string;
  giornateUomo: number;
  superficieHa?: number;
  importoEuro?: number;
  statoPagamento?: string;
  note?: string;
}

const DISCLAIMER_PAN =
  "Dichiarazione & Esclusione di Responsabilita: Il presente registro e compilato dall'azienda agricola ad esclusivo uso gestionale e di autocontrollo. I dati dei formulati commerciali fanno esclusivo riferimento all'etichetta ministeriale autorizzata e alle registrazioni dell'utilizzatore. ForTerra (AGPLv3) non fornisce prescrizioni agronomiche.";

function disegnaFooterWrappato(doc: jsPDF, testo: string): void {
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  doc.setFontSize(6.5);
  doc.setFont('helvetica', 'italic');
  doc.setTextColor(120, 113, 108);
  const righe = doc.splitTextToSize(testo, pageWidth - 28);
  doc.text(righe, 14, pageHeight - 13);
}

export function generaPdfRendicontoLavori(params: {
  azienda: ReportDatiAzienda;
  titoloReport: string;
  sottotitoloFiltri: string;
  opzioni: OpzioniStampaLavori;
  voci: VoceLavoroPdfV2[];
  totali: {
    giornateUomoTotali: number;
    importoTotaleEuro?: number;
    daSaldareEuro?: number;
    lavoriCount: number;
  };
}): void {
  const { azienda, titoloReport, sottotitoloFiltri, opzioni, voci, totali } = params;
  const doc = new jsPDF({ orientation: 'portrait' });

  doc.setFontSize(16);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(28, 25, 23);
  doc.text(azienda.nome || 'ForTerra - Gestione Agricola', 14, 18);

  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(87, 83, 78);
  let y = 23;
  if (azienda.indirizzo) {
    doc.text(azienda.indirizzo, 14, y);
    y += 5;
  }
  if (azienda.pIva) {
    doc.text(`P.IVA / C.F.: ${azienda.pIva}`, 14, y);
    y += 5;
  }

  y += 4;
  doc.setFontSize(13);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(36, 66, 53);
  doc.text(titoloReport, 14, y);

  y += 5;
  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(87, 83, 78);
  const filtriRighe = doc.splitTextToSize(sottotitoloFiltri, 182);
  doc.text(filtriRighe, 14, y);
  y += Math.max(1, filtriRighe.length) * 4;

  y += 2;
  doc.setFillColor(245, 244, 239);
  doc.setDrawColor(214, 211, 201);
  doc.roundedRect(14, y, 182, 14, 1.5, 1.5, 'FD');

  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(28, 25, 23);
  doc.text(`Lavori: ${totali.lavoriCount}`, 20, y + 9);
  doc.text(`Giornate totali: ${totali.giornateUomoTotali} gg`, 65, y + 9);

  if (opzioni.mostraPrezzi && totali.importoTotaleEuro !== undefined) {
    doc.text(`Importo complessivo: ${totali.importoTotaleEuro.toFixed(2)} €`, 125, y + 9);
  }

  const headers: string[] = ['Data', 'Terreno / Committente', 'Lavorazione'];
  if (opzioni.mostraNoteStrumenti) headers.push('Mezzo');
  if (opzioni.mostraNomiOperatori) headers.push('Operatori');
  headers.push('Giornate');
  if (opzioni.mostraPrezzi) headers.push('Importo');
  if (opzioni.mostraStatoPagamento) headers.push('Stato');

  const rows = voci.map((v) => {
    const r: string[] = [v.data, v.clienteOTerreno, v.attivita];
    if (opzioni.mostraNoteStrumenti) r.push(v.mezzoOStrumento || '-');
    if (opzioni.mostraNomiOperatori) r.push(v.operatori || '-');
    r.push(`${v.giornateUomo} gg`);
    if (opzioni.mostraPrezzi) r.push(v.importoEuro !== undefined ? `${v.importoEuro.toFixed(2)} €` : '-');
    if (opzioni.mostraStatoPagamento) r.push(v.statoPagamento || '-');
    return r;
  });

  autoTable(doc, {
    startY: y + 19,
    margin: { bottom: 20 },
    head: [headers],
    body: rows,
    theme: 'plain',
    headStyles: {
      fillColor: [36, 66, 53],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 8.5
    },
    styles: {
      fontSize: 8,
      cellPadding: 2.5,
      textColor: [28, 25, 23],
      lineColor: [214, 211, 201],
      lineWidth: 0.2
    },
    alternateRowStyles: {
      fillColor: [250, 249, 246]
    },
    didDrawPage: () => {
      disegnaFooterWrappato(doc, DISCLAIMER_PAN);
    }
  });

  const filename = `${titoloReport.toLowerCase().replace(/[^a-z0-9]/g, '_')}_${new Date().toISOString().slice(0, 10)}.pdf`;
  doc.save(filename);
}

export interface VoceQuadernoCampagnaPdf {
  data: string;
  appezzamento: string;
  superficieTrattataHa: number;
  prodottoCommerciale: string;
  principioAttivo: string;
  numeroRegistrazione?: string;
  doseDistribuita: string;
  quantitaTotaleKgL: string;
  avversitaTarget: string;
  tempoCarenzaGiorni: number;
  operatore: string;
}

export function generaPdfQuadernoCampagna(params: {
  azienda: ReportDatiAzienda;
  anno: number;
  trattamenti: VoceQuadernoCampagnaPdf[];
}): void {
  const { azienda, anno, trattamenti } = params;
  const doc = new jsPDF({ orientation: 'landscape' });

  doc.setFontSize(15);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(36, 66, 53);
  doc.text('REGISTRO DEI TRATTAMENTI CON PRODOTTI FITOSANITARI', 14, 16);

  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(87, 83, 78);
  doc.text(`Quaderno di Campagna — Annata Agraria ${anno} (D.Lgs. 150/2012 - Piano di Azione Nazionale PAN)`, 14, 22);

  const y = 28;
  doc.setFontSize(9);
  doc.setTextColor(28, 25, 23);
  doc.text(`Azienda: ${azienda.nome || '-'}`, 14, y);
  if (azienda.pIva) doc.text(`C.F. / P.IVA: ${azienda.pIva}`, 115, y);
  if (azienda.patentinoFito) doc.text(`Patentino Fitosanitario: ${azienda.patentinoFito}`, 200, y);

  let startTableY = y + 6;
  if (azienda.indirizzo) {
    doc.setFontSize(8.5);
    doc.setTextColor(87, 83, 78);
    doc.text(`Sede: ${azienda.indirizzo}`, 14, y + 5);
    startTableY = y + 10;
  }

  const rows = trattamenti.map((t) => [
    t.data,
    t.appezzamento,
    `${t.superficieTrattataHa} ha`,
    `${t.prodottoCommerciale}\n(${t.principioAttivo}${t.numeroRegistrazione ? ' - Reg. ' + t.numeroRegistrazione : ''})`,
    t.doseDistribuita,
    t.quantitaTotaleKgL,
    t.avversitaTarget,
    `${t.tempoCarenzaGiorni} gg`,
    t.operatore
  ]);

  autoTable(doc, {
    startY: startTableY,
    margin: { bottom: 20 },
    head: [[
      'Data',
      'Appezzamento',
      'Sup. (ha)',
      'Prodotto fitosanitario e P.A.',
      'Dose / ha',
      'Quantità tot.',
      'Avversità target',
      'Carenza',
      'Operatore'
    ]],
    body: rows,
    theme: 'plain',
    headStyles: {
      fillColor: [36, 66, 53],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 8
    },
    styles: {
      fontSize: 7.5,
      cellPadding: 2.2,
      textColor: [28, 25, 23],
      lineColor: [214, 211, 201],
      lineWidth: 0.2
    },
    alternateRowStyles: {
      fillColor: [250, 249, 246]
    },
    didDrawPage: () => {
      disegnaFooterWrappato(doc, DISCLAIMER_PAN);
    }
  });

  doc.save(`quaderno_trattamenti_${anno}_${new Date().toISOString().slice(0, 10)}.pdf`);
}

// Compatibilità v1 legacy
export function generaPdfLavori(
  azienda: ReportDatiAzienda,
  titoloReport: string,
  filtriInfo: string,
  voci: any[],
  totali: any
): void {
  generaPdfRendicontoLavori({
    azienda,
    titoloReport,
    sottotitoloFiltri: filtriInfo,
    opzioni: {
      mostraPrezzi: true,
      mostraNomiOperatori: true,
      mostraNoteStrumenti: true,
      mostraStatoPagamento: true
    },
    voci: voci.map((v) => ({
      data: v.data,
      clienteOTerreno: v.terreno,
      attivita: v.attivita,
      mezzoOStrumento: v.modalita,
      giornateUomo: v.giornate || 1,
      importoEuro: v.prezzo
    })),
    totali: {
      lavoriCount: voci.length,
      giornateUomoTotali: totali.giornate || 0,
      importoTotaleEuro: totali.prezzoTotale || 0
    }
  });
}

export function generaPdfQuadernoTrattamenti(
  azienda: ReportDatiAzienda,
  anno: number,
  trattamenti: any[]
): void {
  generaPdfQuadernoCampagna({
    azienda,
    anno,
    trattamenti: trattamenti.map((t) => ({
      data: t.data,
      appezzamento: t.terreno,
      superficieTrattataHa: t.superficieHa || 1,
      prodottoCommerciale: t.prodotto,
      principioAttivo: t.principioAttivo || 'Rame/Zolfo',
      doseDistribuita: t.dose || '-',
      quantitaTotaleKgL: t.quantitaTotale || '-',
      avversitaTarget: t.avversita,
      tempoCarenzaGiorni: t.tempoCarenza || 0,
      operatore: t.operatore || 'Titolare'
    }))
  });
}

// ======================= PDF PROGETTO NUOVO IMPIANTO =======================

export interface ProgettoPdfDati {
  aziendaNome: string;
  nomeProgetto: string;
  nomeTerreno?: string;
  colturaLabel?: string;
  etichettaPianta?: string;
  haPalificazione?: boolean;
  data: string;
  tipoForma: string;
  superficieLordaHa: number;
  superficieNettaVitataHa: number;
  superficieOstacoliHa: number;
  perimetroTotaleM: number;
  distanzaInterfilaM: number;
  distanzaFilaM: number;
  angoloGradi: number;
  numeroFilariTotali: number;
  numeroVitiTotali: number;
  vitiTotaliConScarto: number;
  scartoVitiPercentuale: number;
  numeroPaliTestata: number;
  numeroPaliIntermedi: number;
  numeroAncoraggi: number;
  metriLineariFilariTotali: number;
  metriFiloTotali: number;
  kgFiloStimati: number;
  metriAlaGocciolanteTotali: number;
  superficieReteAntigrandineMq?: number;
  costoTotaleStimatoEuro?: number;
  distintaMateriali?: VoceDistintaMateriale[];
  filariDettaglio: Array<{
    numero: number;
    sub?: string;
    lunghezzaM: number;
    numeroViti: number;
    numeroPaliIntermedi: number;
  }>;
}

export function generaPdfProgettoImpianto(dati: ProgettoPdfDati): void {
  const doc = new jsPDF({ orientation: 'portrait' });
  const etichettaPianta = dati.etichettaPianta || 'Piante / Ceppi';
  const conPalificazione = dati.haPalificazione ?? dati.numeroPaliTestata > 0;

  doc.setFontSize(16);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(36, 66, 53);
  doc.text(dati.aziendaNome || 'ForTerra - Gestione Agronomica', 14, 18);

  doc.setFontSize(13);
  doc.setTextColor(28, 25, 23);
  doc.text(`Piano di Squadro & Preventivo: ${dati.nomeProgetto}`, 14, 26);

  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(87, 83, 78);
  const dataStampa = new Date().toLocaleDateString('it-IT');
  const colturaInfo = dati.colturaLabel ? ` | Coltura: ${dati.colturaLabel}` : '';
  doc.text(
    `Data calcolo: ${dataStampa} | Appezzamento: ${dati.nomeTerreno || 'Nuovo Terreno'}${colturaInfo}`,
    14,
    32
  );

  doc.setDrawColor(214, 211, 209);
  doc.line(14, 35, 196, 35);

  const sinotticoBody: string[][] = [
    [
      'Sistema di Allevamento', dati.tipoForma.replace(/_/g, ' ').toUpperCase(),
      'Superficie Netta Utile', `${dati.superficieNettaVitataHa} ha (${dati.superficieLordaHa} lorda)`
    ],
    [
      'Sesto d\'Impianto', `${dati.distanzaInterfilaM.toFixed(2)} m × ${dati.distanzaFilaM.toFixed(2)} m`,
      'Orientamento File', `${dati.angoloGradi}°`
    ],
    [
      'Totale File / Tronconi', `${dati.numeroFilariTotali}`,
      'Sviluppo Lineare File', `${dati.metriLineariFilariTotali.toLocaleString('it-IT')} m`
    ],
    [
      `${etichettaPianta} Nette`, `${dati.numeroVitiTotali.toLocaleString('it-IT')} pz`,
      `Fabbisogno con Scarto (+${dati.scartoVitiPercentuale}%)`, `${dati.vitiTotaliConScarto.toLocaleString('it-IT')} pz`
    ],
  ];

  if (conPalificazione) {
    sinotticoBody.push(
      [
        'Pali di Testata', `${dati.numeroPaliTestata} pz`,
        'Pali Intermedi', `${dati.numeroPaliIntermedi} pz`
      ],
      [
        'Ancoraggi / Eliche', `${dati.numeroAncoraggi} pz`,
        'Filo / Cavi', `${dati.metriFiloTotali.toLocaleString('it-IT')} m (~${dati.kgFiloStimati} kg)`
      ]
    );
  }

  sinotticoBody.push([
    'Irrigazione / Ala Goccia',
    dati.metriAlaGocciolanteTotali > 0 ? `${dati.metriAlaGocciolanteTotali.toLocaleString('it-IT')} m` : 'Non prevista',
    dati.superficieReteAntigrandineMq && dati.superficieReteAntigrandineMq > 0
      ? 'Rete Antigrandine'
      : 'Costo Stimato Materiali',
    dati.superficieReteAntigrandineMq && dati.superficieReteAntigrandineMq > 0
      ? `${dati.superficieReteAntigrandineMq.toLocaleString('it-IT')} mq`
      : (dati.costoTotaleStimatoEuro ? `€ ${dati.costoTotaleStimatoEuro.toLocaleString('it-IT', { minimumFractionDigits: 2 })}` : 'N.D.')
  ]);

  if (dati.superficieReteAntigrandineMq && dati.superficieReteAntigrandineMq > 0) {
    sinotticoBody.push([
      'Costo Stimato Materiali',
      dati.costoTotaleStimatoEuro ? `€ ${dati.costoTotaleStimatoEuro.toLocaleString('it-IT', { minimumFractionDigits: 2 })}` : 'N.D.',
      'Superficie Tare / Strade',
      `${dati.superficieOstacoliHa} ha`
    ]);
  }

  autoTable(doc, {
    startY: 38,
    margin: { bottom: 20 },
    theme: 'grid',
    head: [['Parametro Agronomico', 'Valore', 'Parametro Tecnico', 'Valore']],
    body: sinotticoBody,
    headStyles: {
      fillColor: [36, 66, 53],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 8
    },
    bodyStyles: {
      fontSize: 8,
      textColor: [28, 25, 23]
    },
    styles: { cellPadding: 2 }
  });

  let nextY = ((doc as any).lastAutoTable?.finalY || 100) + 8;

  // Distinta Materiali & Costi (BOM dal Catalogo Aziendale)
  if (dati.distintaMateriali && dati.distintaMateriali.length > 0) {
    doc.setFontSize(11);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(36, 66, 53);
    doc.text('Distinta Base Materiali e Preventivo Stimato', 14, nextY);

    autoTable(doc, {
      startY: nextY + 3,
      margin: { bottom: 20 },
      theme: 'striped',
      head: [['Materiale / Voce', 'Quantità', 'Unità', 'Prezzo Unit.', 'Totale']],
      body: dati.distintaMateriali.map((m) => [
        m.nota ? `${m.nome}\n(${m.nota})` : m.nome,
        m.quantita.toLocaleString('it-IT'),
        m.unita,
        `€ ${m.costoUnitarioEuro.toFixed(2)}`,
        `€ ${m.costoTotaleEuro.toLocaleString('it-IT', { minimumFractionDigits: 2 })}`
      ]),
      headStyles: {
        fillColor: [36, 66, 53],
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        fontSize: 8
      },
      bodyStyles: {
        fontSize: 7.8,
        textColor: [28, 25, 23]
      },
      styles: { cellPadding: 2 }
    });

    nextY = ((doc as any).lastAutoTable?.finalY || nextY + 30) + 8;
  }

  if (nextY > doc.internal.pageSize.getHeight() - 35) {
    doc.addPage();
    nextY = 18;
  }

  doc.setFontSize(11);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(36, 66, 53);
  doc.text('Tabella di Picchettamento e Squadro Fila per Fila', 14, nextY);

  const headFilari = conPalificazione
    ? [['Identificativo Fila', 'Lunghezza Reale', etichettaPianta, 'Pali Intermedi', 'Testate & Ancoraggi']]
    : [['Identificativo Fila', 'Lunghezza Reale', etichettaPianta, 'Note / Tutori']];

  const righeFilari = dati.filariDettaglio.map((f) =>
    conPalificazione
      ? [
          `Fila #${f.numero}${f.sub ? ` (${f.sub})` : ''}`,
          `${f.lunghezzaM.toFixed(1)} m`,
          `${f.numeroViti} pz`,
          `${f.numeroPaliIntermedi} pali`,
          '2 testate + 2 ancore'
        ]
      : [
          `Fila #${f.numero}${f.sub ? ` (${f.sub})` : ''}`,
          `${f.lunghezzaM.toFixed(1)} m`,
          `${f.numeroViti} pz`,
          'Senza palificazione'
        ]
  );

  autoTable(doc, {
    startY: nextY + 4,
    margin: { bottom: 20 },
    theme: 'striped',
    head: headFilari,
    body: righeFilari,
    headStyles: {
      fillColor: [68, 64, 60],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 8
    },
    bodyStyles: {
      fontSize: 8,
      textColor: [28, 25, 23]
    },
    styles: { cellPadding: 2 }
  });

  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setFontSize(7);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(120, 113, 108);
    doc.text(
      `ForTerra v2.1 (GNU AGPLv3) — Software Agronomico Locale — Pagina ${i} di ${pageCount}`,
      14,
      doc.internal.pageSize.height - 8
    );
  }

  doc.save(`Progetto_Impianto_${dati.nomeProgetto.replace(/\s+/g, '_')}_${dataStampa.replace(/\//g, '-')}.pdf`);
}
