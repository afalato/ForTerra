import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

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

  // Intestazione sobria
  doc.setFontSize(16);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(28, 25, 23); // stone-900
  doc.text(azienda.nome || 'ForTerra - Gestione Agricola', 14, 18);

  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(87, 83, 78); // stone-600
  let y = 23;
  if (azienda.indirizzo) {
    doc.text(azienda.indirizzo, 14, y);
    y += 5;
  }
  if (azienda.pIva) {
    doc.text(`P.IVA / C.F.: ${azienda.pIva}`, 14, y);
    y += 5;
  }

  // Titolo rendiconto
  y += 4;
  doc.setFontSize(13);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(36, 66, 53); // oliva profondo #244235
  doc.text(titoloReport, 14, y);

  y += 5;
  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(87, 83, 78);
  doc.text(sottotitoloFiltri, 14, y);

  // Riquadro riassuntivo pulito
  y += 5;
  doc.setFillColor(245, 244, 239); // pietra #F5F4EF
  doc.setDrawColor(214, 211, 201); // #D6D3C9
  doc.roundedRect(14, y, 182, 14, 1.5, 1.5, 'FD');

  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(28, 25, 23);
  doc.text(`Lavori: ${totali.lavoriCount}`, 20, y + 9);
  doc.text(`Giornate totali: ${totali.giornateUomoTotali} gg`, 65, y + 9);

  if (opzioni.mostraPrezzi && totali.importoTotaleEuro !== undefined) {
    doc.text(`Importo complessivo: ${totali.importoTotaleEuro.toFixed(2)} €`, 125, y + 9);
  }

  // Definizione dinamica delle colonne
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
    head: [headers],
    body: rows,
    theme: 'plain',
    headStyles: {
      fillColor: [36, 66, 53], // #244235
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
      const pageHeight = doc.internal.pageSize.getHeight();
      doc.setFontSize(6.5);
      doc.setFont('helvetica', 'italic');
      doc.setTextColor(120, 113, 108);
      doc.text(
        'Dichiarazione & Esclusione di Responsabilità: Il presente registro è compilato dall\'azienda agricola ad esclusivo uso gestionale e di autocontrollo. I dati dei formulati commerciali fanno esclusivo riferimento all\'etichetta ministeriale autorizzata dal Ministero della Salute e alle registrazioni dell\'utilizzatore. ForTerra non fornisce prescrizioni o consulenze agronomiche e declina ogni responsabilità per l\'impiego dei prodotti.',
        14,
        pageHeight - 6
      );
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

  // Testata ufficiale PAN
  doc.setFontSize(15);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(36, 66, 53);
  doc.text('REGISTRO DEI TRATTAMENTI CON PRODOTTI FITOSANITARI', 14, 16);

  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(87, 83, 78);
  doc.text(`Quaderno di Campagna — Annata Agraria ${anno} (D.Lgs. 150/2012 - Piano di Azione Nazionale PAN)`, 14, 22);

  let y = 28;
  doc.setFontSize(9);
  doc.setTextColor(28, 25, 23);
  doc.text(`Azienda: ${azienda.nome || '-'}`, 14, y);
  if (azienda.pIva) doc.text(`C.F. / P.IVA: ${azienda.pIva}`, 120, y);
  if (azienda.patentinoFito) doc.text(`Patentino Fitosanitario: ${azienda.patentinoFito}`, 200, y);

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
    startY: y + 6,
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
      const pageHeight = doc.internal.pageSize.getHeight();
      doc.setFontSize(6.5);
      doc.setFont('helvetica', 'italic');
      doc.setTextColor(120, 113, 108);
      doc.text(
        'Dichiarazione & Esclusione di Responsabilità: Il presente registro è compilato dall\'azienda agricola ad esclusivo uso gestionale e di autocontrollo. I dati dei formulati commerciali fanno esclusivo riferimento all\'etichetta ministeriale autorizzata dal Ministero della Salute e alle registrazioni dell\'utilizzatore. ForTerra non fornisce prescrizioni o consulenze agronomiche e declina ogni responsabilità per l\'impiego dei prodotti.',
        14,
        pageHeight - 6
      );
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
  costoTotaleStimatoEuro?: number;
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

  // Intestazione
  doc.setFontSize(16);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(36, 66, 53); // #244235 verde bosco
  doc.text(dati.aziendaNome || 'ForTerra - Gestione Agronomica', 14, 18);

  doc.setFontSize(13);
  doc.setTextColor(28, 25, 23);
  doc.text(`Piano di Squadro & Preventivo: ${dati.nomeProgetto}`, 14, 26);

  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(87, 83, 78);
  const dataStampa = new Date().toLocaleDateString('it-IT');
  doc.text(`Data calcolo: ${dataStampa} | Appezzamento: ${dati.nomeTerreno || 'Nuovo Terreno'}`, 14, 32);

  // Linea separatrice
  doc.setDrawColor(214, 211, 209);
  doc.line(14, 35, 196, 35);

  // Quadro sinottico riepilogativo
  autoTable(doc, {
    startY: 38,
    theme: 'grid',
    head: [['Parametro Agronomico', 'Valore', 'Parametro Tecnico', 'Valore']],
    body: [
      [
        'Forma di Allevamento', dati.tipoForma.toUpperCase(),
        'Superficie Netta Vitata', `${dati.superficieNettaVitataHa} ha (${dati.superficieLordaHa} lorda)`
      ],
      [
        'Sesto d\'Impianto', `${dati.distanzaInterfilaM.toFixed(2)} m x ${dati.distanzaFilaM.toFixed(2)} m`,
        'Orientamento Filari', `${dati.angoloGradi}°`
      ],
      [
        'Totale Filari / Tronconi', `${dati.numeroFilariTotali}`,
        'Sviluppo Lineare Filari', `${dati.metriLineariFilariTotali.toLocaleString('it-IT')} m`
      ],
      [
        'Barbatelle Nette', `${dati.numeroVitiTotali.toLocaleString('it-IT')} ceppi`,
        `Fabbisogno con Scarto (+${dati.scartoVitiPercentuale}%)`, `${dati.vitiTotaliConScarto.toLocaleString('it-IT')} barbatelle`
      ],
      [
        'Pali di Testata', `${dati.numeroPaliTestata} pz`,
        'Pali Intermedi', `${dati.numeroPaliIntermedi} pz`
      ],
      [
        'Ancoraggi / Eliche', `${dati.numeroAncoraggi} pz`,
        'Filo Contenimento & Banchina', `${dati.metriFiloTotali.toLocaleString('it-IT')} m (~${dati.kgFiloStimati} kg)`
      ],
      [
        'Ala Gocciolante', `${dati.metriAlaGocciolanteTotali.toLocaleString('it-IT')} m`,
        'Costo Stimato Materiali', dati.costoTotaleStimatoEuro ? `€ ${dati.costoTotaleStimatoEuro.toLocaleString('it-IT', { minimumFractionDigits: 2 })}` : 'N.D.'
      ]
    ],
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

  const finalY = (doc as any).lastAutoTable?.finalY || 100;

  // Tabella Dettagliata Filare per Filare (Squadro in campo)
  doc.setFontSize(11);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(36, 66, 53);
  doc.text('Tabella di Picchettamento e Squadro Filare per Filare', 14, finalY + 8);

  const righeFilari = dati.filariDettaglio.map((f) => [
    `Filare #${f.numero}${f.sub ? ` (${f.sub})` : ''}`,
    `${f.lunghezzaM.toFixed(1)} m`,
    `${f.numeroViti} viti`,
    `${f.numeroPaliIntermedi} pali`,
    '2 testate + 2 ancore'
  ]);

  autoTable(doc, {
    startY: finalY + 12,
    theme: 'striped',
    head: [['Identificativo Filare', 'Lunghezza Reale', 'Ceppi / Viti', 'Pali Intermedi', 'Testate & Ancoraggi']],
    body: righeFilari,
    headStyles: {
      fillColor: [68, 64, 60], // stone-700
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

  // Footer di certificazione
  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setFontSize(7);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(120, 113, 108);
    doc.text(
      `ForTerra v2.1 — Software Agronomico Locale — Pagina ${i} di ${pageCount}`,
      14,
      doc.internal.pageSize.height - 8
    );
  }

  doc.save(`Progetto_Impianto_${dati.nomeProgetto.replace(/\s+/g, '_')}_${dataStampa.replace(/\//g, '-')}.pdf`);
}
