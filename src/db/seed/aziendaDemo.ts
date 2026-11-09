import {
  Proprietario,
  Terreno,
  Campagna,
  Persona,
  Squadra,
  Lavoro,
  LavoroPersona,
  Trattamento,
  TrattamentoPersona,
  Raccolto
} from '../../domain/types';

export const DEMO_PROPRIETARIO: Proprietario = {
  id: 'demo_proprietario_giuseppe',
  nome: 'Azienda Agricola Giuseppe',
  tipo: 'io',
  codiceFiscalePIva: '01847290521',
  indirizzo: 'Loc. San Giorgio 14, 53011 Castellina in Chianti (SI)',
  telefono: '333 1234567',
  email: 'giuseppe@agricolademo.it',
  note: 'Azienda biologica vitivinicola e olivicola',
  isDemo: true,
  deletedAt: null
};

export const DEMO_CLIENTE_TERZO: Proprietario = {
  id: 'demo_cliente_colle_aperto',
  nome: 'Tenuta Colle Aperto (Committente)',
  tipo: 'terzo',
  codiceFiscalePIva: '02381920524',
  indirizzo: 'Strada del Vino 22, Castellina in Chianti (SI)',
  telefono: '0577 740112',
  email: 'amministrazione@colleaperto.it',
  adeguamentoPrezziarioPct: 0,
  note: 'Lavorazioni stagionali conto terzi: potatura, trattamenti e trinciatura.',
  isDemo: true,
  deletedAt: null
};

export const DEMO_TERRENI: Terreno[] = [
  {
    id: 'demo_terreno_vigna_alta',
    proprietarioId: DEMO_PROPRIETARIO.id,
    nome: 'Vigna Alta',
    colturaId: 'vigneto',
    varietaPrincipaleId: 'sangiovese',
    superficieHa: 1.4,
    comuneNome: 'Castellina in Chianti',
    lat: 43.4612,
    lng: 11.3120,
    conduzioneBio: true,
    formaAllevamento: 'Guyot bilaterale',
    annoImpianto: 2012,
    particelleCatastali: [
      { comune: 'Castellina in Chianti', foglio: '24', particella: '118', superficieHa: 1.4 }
    ],
    unitaColturali: [
      { id: 'uc_1', nome: 'Filari Sangiovese 1-28', varietaNome: 'Sangiovese', superficieHa: 1.1, formaAllevamento: 'Guyot' },
      { id: 'uc_2', nome: 'Filari Ciliegiolo 29-35', varietaNome: 'Ciliegiolo', superficieHa: 0.3, formaAllevamento: 'Guyot' },
    ],
    note: 'Esposizione Sud-Ovest, terreno galestroso ben drenato.',
    isDemo: true,
    deletedAt: null
  },
  {
    id: 'demo_terreno_uliveto_vecchio',
    proprietarioId: DEMO_PROPRIETARIO.id,
    nome: 'Uliveto Vecchio',
    colturaId: 'uliveto',
    varietaPrincipaleId: 'frantoio',
    superficieHa: 1.1,
    comuneNome: 'Castellina in Chianti',
    lat: 43.4645,
    lng: 11.3150,
    conduzioneBio: true,
    formaAllevamento: 'Vaso policonico',
    annoImpianto: 1988,
    particelleCatastali: [
      { comune: 'Castellina in Chianti', foglio: '24', particella: '135', superficieHa: 1.1 }
    ],
    unitaColturali: [
      { id: 'uc_3', nome: 'Settore Frantoio e Moraiolo', varietaNome: 'Frantoio (80%), Moraiolo (20%)', superficieHa: 1.1, sestoImpianto: '6x6 m' }
    ],
    note: '180 piante adulte in produzione, pendenza 12%.',
    isDemo: true,
    deletedAt: null
  },
  {
    id: 'demo_terreno_cliente_poggio',
    proprietarioId: DEMO_CLIENTE_TERZO.id,
    nome: 'Poggio ai Sassi (Conto terzi)',
    colturaId: 'vigneto',
    varietaPrincipaleId: 'merlot',
    superficieHa: 2.2,
    comuneNome: 'Castellina in Chianti',
    lat: 43.4720,
    lng: 11.3210,
    conduzioneBio: false,
    formaAllevamento: 'Cordone speronato',
    note: 'Appezzamento del committente Tenuta Colle Aperto.',
    isDemo: true,
    deletedAt: null
  }
];

export const DEMO_CAMPAGNE: Campagna[] = [
  {
    id: 'demo_campagna_vigna_2026',
    terrenoId: 'demo_terreno_vigna_alta',
    nome: 'Campagna 2026',
    anno: 2026,
    dataInizio: '2026-01-01',
    dataFine: '2026-12-31',
    dataRaccoltaStimata: '2026-09-28',
    fasiOsservate: [
      { faseId: 'invaiatura', dataOsservata: '2026-08-05' }
    ],
    isDemo: true,
    deletedAt: null
  },
  {
    id: 'demo_campagna_uliveto_2026',
    terrenoId: 'demo_terreno_uliveto_vecchio',
    nome: 'Campagna 2026',
    anno: 2026,
    dataInizio: '2026-01-01',
    dataFine: '2026-12-31',
    dataRaccoltaStimata: '2026-11-05',
    fasiOsservate: [
      { faseId: 'indurimento_nocciolo', dataOsservata: '2026-07-18' }
    ],
    isDemo: true,
    deletedAt: null
  },
  {
    id: 'demo_campagna_cliente_2026',
    terrenoId: 'demo_terreno_cliente_poggio',
    nome: 'Campagna 2026',
    anno: 2026,
    dataInizio: '2026-01-01',
    dataFine: '2026-12-31',
    dataRaccoltaStimata: '2026-09-20',
    isDemo: true,
    deletedAt: null
  }
];

export const DEMO_PERSONE: Persona[] = [
  {
    id: 'demo_persona_giuseppe',
    nome: 'Giuseppe B.',
    ruolo: 'Titolare',
    telefono: '333 1234567',
    patentinoFitoNumero: 'TOS-2023-8941',
    patentinoScadenza: '2028-05-14',
    isDemo: true,
    deletedAt: null
  },
  {
    id: 'demo_persona_antonella',
    nome: 'Antonella M.',
    ruolo: 'Coadiuvante',
    telefono: '338 7654321',
    isDemo: true,
    deletedAt: null
  },
  {
    id: 'demo_persona_marco',
    nome: 'Marco T.',
    ruolo: 'Operaio specializzato',
    telefono: '347 5558899',
    patentinoFitoNumero: 'TOS-2024-3112',
    patentinoScadenza: '2029-03-20',
    isDemo: true,
    deletedAt: null
  }
];

export const DEMO_SQUADRE: Squadra[] = [
  {
    id: 'demo_squadra_potatori',
    nome: 'Squadra Potatura e Trattamenti',
    personaIds: ['demo_persona_giuseppe', 'demo_persona_marco'],
    isDemo: true,
    deletedAt: null
  },
  {
    id: 'demo_squadra_raccolta',
    nome: 'Squadra Raccolta Completa',
    personaIds: ['demo_persona_giuseppe', 'demo_persona_antonella', 'demo_persona_marco'],
    isDemo: true,
    deletedAt: null
  }
];

// Compatibilità v1
export const DEMO_GRUPPI = DEMO_SQUADRE;
export const DEMO_GRUPPO_PERSONE = [
  { id: 'dgp_1', gruppoId: 'demo_squadra_potatori', personaId: 'demo_persona_giuseppe' },
  { id: 'dgp_2', gruppoId: 'demo_squadra_potatori', personaId: 'demo_persona_marco' },
];

export const DEMO_LAVORI: Lavoro[] = [
  // 1. Potatura secca vigneto proprio
  {
    id: 'demo_lav_01',
    data: '2026-02-18',
    tipo: 'proprio',
    proprietarioId: DEMO_PROPRIETARIO.id,
    terrenoId: 'demo_terreno_vigna_alta',
    campagnaId: 'demo_campagna_vigna_2026',
    squadraId: 'demo_squadra_potatori',
    attivitaId: 'potatura_secca',
    modalita: 'elettrico',
    strumentoId: 'cesoie_elettriche',
    durataCantiere: 1,
    giornateUomoTotali: 2,
    vocePrezziarioId: 'prez_vigneto_potatura_secca_cesoie_elettriche',
    prezzoCalcolato: 270,
    prezzoFinale: 270,
    statoPagamento: 'non_applicabile',
    note: 'Potatura Guyot a 8-10 gemme; tralci sani.',
    isDemo: true,
    createdAt: '2026-02-18T17:30:00Z',
    updatedAt: '2026-02-18T17:30:00Z',
    deletedAt: null
  },
  // 2. Trinciatura vigneto proprio
  {
    id: 'demo_lav_02',
    data: '2026-04-10',
    tipo: 'proprio',
    proprietarioId: DEMO_PROPRIETARIO.id,
    terrenoId: 'demo_terreno_vigna_alta',
    campagnaId: 'demo_campagna_vigna_2026',
    attivitaId: 'trinciatura',
    modalita: 'mezzo',
    strumentoId: 'trincia',
    superficieLavorataHa: 1.4,
    durataCantiere: 0.5,
    giornateUomoTotali: 0.5,
    vocePrezziarioId: 'prez_vigneto_trinciatura_trincia',
    prezzoCalcolato: 105,
    prezzoFinale: 105,
    statoPagamento: 'non_applicabile',
    note: 'Trinciatura sarmenti e sfalcio cotico interfilare.',
    isDemo: true,
    createdAt: '2026-04-10T12:00:00Z',
    updatedAt: '2026-04-10T12:00:00Z',
    deletedAt: null
  },
  // 3. Potatura uliveto proprio
  {
    id: 'demo_lav_03',
    data: '2026-03-24',
    tipo: 'proprio',
    proprietarioId: DEMO_PROPRIETARIO.id,
    terrenoId: 'demo_terreno_uliveto_vecchio',
    campagnaId: 'demo_campagna_uliveto_2026',
    squadraId: 'demo_squadra_potatori',
    attivitaId: 'potatura_ulivo',
    modalita: 'elettrico',
    strumentoId: 'cesoie_elettriche',
    durataCantiere: 1,
    giornateUomoTotali: 1.5,
    vocePrezziarioId: 'prez_uliveto_potatura_ulivo_cesoie_elettriche',
    prezzoCalcolato: 215,
    prezzoFinale: 215,
    statoPagamento: 'non_applicabile',
    note: 'Sfoltimento chiome e rimozione succhioni.',
    isDemo: true,
    createdAt: '2026-03-24T18:00:00Z',
    updatedAt: '2026-03-24T18:00:00Z',
    deletedAt: null
  },
  // 4. CONTO TERZI: Trinciatura su terreno cliente
  {
    id: 'demo_lav_terzi_01',
    data: '2026-10-12',
    tipo: 'terzi',
    proprietarioId: DEMO_CLIENTE_TERZO.id,
    terrenoId: 'demo_terreno_cliente_poggio',
    campagnaId: 'demo_campagna_cliente_2026',
    attivitaId: 'trinciatura',
    modalita: 'mezzo',
    strumentoId: 'trincia',
    superficieLavorataHa: 2.2,
    durataCantiere: 1,
    giornateUomoTotali: 1,
    vocePrezziarioId: 'prez_vigneto_trinciatura_trincia',
    prezzoCalcolato: 165,
    prezzoFinale: 165,
    statoPagamento: 'da_saldare',
    note: 'Trinciatura post-vendemmia interfilare.',
    isDemo: true,
    createdAt: '2026-10-12T17:00:00Z',
    updatedAt: '2026-10-12T17:00:00Z',
    deletedAt: null
  },
  // 5. CONTO TERZI: Potatura secca (squadra 2 persone)
  {
    id: 'demo_lav_terzi_02',
    data: '2026-10-18',
    tipo: 'terzi',
    proprietarioId: DEMO_CLIENTE_TERZO.id,
    terrenoId: 'demo_terreno_cliente_poggio',
    campagnaId: 'demo_campagna_cliente_2026',
    squadraId: 'demo_squadra_potatori',
    attivitaId: 'potatura_secca',
    modalita: 'elettrico',
    strumentoId: 'cesoie_elettriche',
    durataCantiere: 1,
    giornateUomoTotali: 2,
    vocePrezziarioId: 'prez_vigneto_potatura_secca_cesoie_elettriche',
    prezzoCalcolato: 270,
    prezzoFinale: 270,
    statoPagamento: 'da_saldare',
    note: 'Avvio potatura precoce varietà Merlot.',
    isDemo: true,
    createdAt: '2026-10-18T17:30:00Z',
    updatedAt: '2026-10-18T17:30:00Z',
    deletedAt: null
  },
  // 6. CONTO TERZI: Mezza giornata rifinitura
  {
    id: 'demo_lav_terzi_03',
    data: '2026-10-22',
    tipo: 'terzi',
    proprietarioId: DEMO_CLIENTE_TERZO.id,
    terrenoId: 'demo_terreno_cliente_poggio',
    campagnaId: 'demo_campagna_cliente_2026',
    attivitaId: 'pulizia_fossi',
    modalita: 'elettrico',
    strumentoId: 'decespugliatore',
    durataCantiere: 0.5,
    giornateUomoTotali: 0.5,
    vocePrezziarioId: 'prez_*_pulizia_fossi_decespugliatore',
    prezzoCalcolato: 70,
    prezzoFinale: 70,
    statoPagamento: 'da_saldare',
    note: 'Pulizia canalette di scolo prima delle piogge autunnali.',
    isDemo: true,
    createdAt: '2026-10-22T13:00:00Z',
    updatedAt: '2026-10-22T13:00:00Z',
    deletedAt: null
  }
];

export const DEMO_LAVORO_PERSONE: LavoroPersona[] = [
  // lav 01 (Giuseppe 1 gg, Marco 1 gg)
  { id: 'demo_lp_01_a', lavoroId: 'demo_lav_01', personaId: 'demo_persona_giuseppe', quotaGiornata: 1 },
  { id: 'demo_lp_01_b', lavoroId: 'demo_lav_01', personaId: 'demo_persona_marco', quotaGiornata: 1 },

  // lav 02 (Giuseppe 0.5 gg)
  { id: 'demo_lp_02_a', lavoroId: 'demo_lav_02', personaId: 'demo_persona_giuseppe', quotaGiornata: 0.5 },

  // lav 03 (Giuseppe 1 gg, Antonella 0.5 gg)
  { id: 'demo_lp_03_a', lavoroId: 'demo_lav_03', personaId: 'demo_persona_giuseppe', quotaGiornata: 1 },
  { id: 'demo_lp_03_b', lavoroId: 'demo_lav_03', personaId: 'demo_persona_antonella', quotaGiornata: 0.5 },

  // lav terzi 01 (Marco 1 gg)
  { id: 'demo_lp_t1_a', lavoroId: 'demo_lav_terzi_01', personaId: 'demo_persona_marco', quotaGiornata: 1 },

  // lav terzi 02 (Giuseppe 1 gg, Marco 1 gg)
  { id: 'demo_lp_t2_a', lavoroId: 'demo_lav_terzi_02', personaId: 'demo_persona_giuseppe', quotaGiornata: 1 },
  { id: 'demo_lp_t2_b', lavoroId: 'demo_lav_terzi_02', personaId: 'demo_persona_marco', quotaGiornata: 1 },

  // lav terzi 03 (Marco 0.5 gg)
  { id: 'demo_lp_t3_a', lavoroId: 'demo_lav_terzi_03', personaId: 'demo_persona_marco', quotaGiornata: 0.5 },
];

export const DEMO_TRATTAMENTI: Trattamento[] = [
  {
    id: 'demo_trat_01',
    dataFatto: '2026-05-14',
    oraInizio: '07:30',
    tipo: 'fitosanitario',
    prodottoId: 'rame_ossicloruro',
    doseValore: 2.5,
    doseUnita: 'kg/ha',
    dose: '2,5 kg/ha',
    volumeAcquaLHa: 400,
    superficieTrattataHa: 1.4,
    quantitaTotaleProdotto: 3.5,
    unitaTotaleProdotto: 'kg',
    rameMetalloKgHa: 0.75, // 2.5 kg * 30% Cu
    faseFenologica: 'Germogliamento (grappolini visibili)',
    avversitaIds: ['peronospora'],
    terrenoId: 'demo_terreno_vigna_alta',
    campagnaId: 'demo_campagna_vigna_2026',
    operatorePersonaId: 'demo_persona_giuseppe',
    mezzoStrumentoId: 'atomizzatore',
    prossimoData: '2026-05-28',
    prossimoIntervalloGiorni: 14,
    notificaAnticipoGiorni: 2,
    stato: 'fatto',
    note: 'Copertura preventiva prima delle piogge previste.',
    isDemo: true,
    createdAt: '2026-05-14T10:00:00Z',
    updatedAt: '2026-05-14T10:00:00Z',
    deletedAt: null
  },
  {
    id: 'demo_trat_02',
    dataFatto: '2026-06-04',
    oraInizio: '07:00',
    tipo: 'fitosanitario',
    prodottoId: 'zolfo',
    doseValore: 3.0,
    doseUnita: 'kg/ha',
    dose: '3,0 kg/ha',
    volumeAcquaLHa: 450,
    superficieTrattataHa: 1.4,
    quantitaTotaleProdotto: 4.2,
    unitaTotaleProdotto: 'kg',
    faseFenologica: 'Pre-fioritura',
    avversitaIds: ['oidio'],
    terrenoId: 'demo_terreno_vigna_alta',
    campagnaId: 'demo_campagna_vigna_2026',
    operatorePersonaId: 'demo_persona_giuseppe',
    mezzoStrumentoId: 'atomizzatore',
    prossimoData: '2026-06-18',
    prossimoIntervalloGiorni: 14,
    notificaAnticipoGiorni: 2,
    stato: 'fatto',
    note: 'Intervento antioidico tempestivo.',
    isDemo: true,
    createdAt: '2026-06-04T09:30:00Z',
    updatedAt: '2026-06-04T09:30:00Z',
    deletedAt: null
  },
  {
    id: 'demo_trat_03',
    dataFatto: '2026-07-22',
    oraInizio: '06:30',
    tipo: 'fitosanitario',
    prodottoId: 'caolino',
    doseValore: 25,
    doseUnita: 'kg/ha',
    dose: '25 kg/ha',
    volumeAcquaLHa: 600,
    superficieTrattataHa: 1.1,
    quantitaTotaleProdotto: 27.5,
    unitaTotaleProdotto: 'kg',
    faseFenologica: 'Allegagione e indurimento nocciolo',
    avversitaIds: ['mosca_olearia'],
    terrenoId: 'demo_terreno_uliveto_vecchio',
    campagnaId: 'demo_campagna_uliveto_2026',
    operatorePersonaId: 'demo_persona_marco',
    mezzoStrumentoId: 'atomizzatore',
    prossimoData: '2026-08-15',
    prossimoIntervalloGiorni: 24,
    notificaAnticipoGiorni: 3,
    stato: 'fatto',
    note: 'Copertura bianca antideponente contro punture mosca olearia.',
    isDemo: true,
    createdAt: '2026-07-22T08:30:00Z',
    updatedAt: '2026-07-22T08:30:00Z',
    deletedAt: null
  }
];

export const DEMO_TRATTAMENTO_PERSONE: TrattamentoPersona[] = [
  { id: 'demo_tp_01', trattamentoId: 'demo_trat_01', personaId: 'demo_persona_giuseppe', quotaGiornata: 0.5 },
  { id: 'demo_tp_02', trattamentoId: 'demo_trat_02', personaId: 'demo_persona_giuseppe', quotaGiornata: 0.5 },
  { id: 'demo_tp_03', trattamentoId: 'demo_trat_03', personaId: 'demo_persona_marco', quotaGiornata: 0.5 },
];

export const DEMO_RACCOLTI: Raccolto[] = [
  {
    id: 'demo_rac_01',
    campagnaId: 'demo_campagna_vigna_2026',
    terrenoId: 'demo_terreno_vigna_alta',
    anno: 2026,
    dataInizio: '2026-09-28',
    dataFine: '2026-09-29',
    quantita: 78.5,
    unita: 'q',
    destinazione: 'conferimento',
    prezzoUnitario: 95,
    resa: null,
    gradiBrix: 23.4,
    gradiBabo: 19.8,
    aciditaTotaleGL: 6.8,
    pH: 3.32,
    cantinaNome: 'Cantina Cooperativa del Chianti',
    bollaConferimento: 'BL-2026-084',
    note: 'Uve sane con ottimo equilibrio zuccheri/acidità.',
    isDemo: true,
    deletedAt: null
  },
  {
    id: 'demo_rac_02',
    campagnaId: 'demo_campagna_uliveto_2026',
    terrenoId: 'demo_terreno_uliveto_vecchio',
    anno: 2026,
    dataInizio: '2026-11-05',
    dataFine: '2026-11-06',
    quantita: 2450,
    unita: 'kg',
    destinazione: 'trasformazione',
    prezzoUnitario: null,
    resa: 15.2, // 15.2% resa in peso
    frantoioNome: 'Frantoio Sociale San Giorgio',
    litriOlioOttenuti: 405,
    kgOlioOttenuti: 372.4,
    aciditaOlioPct: 0.18,
    perossidiMeqO2: 6.4,
    polifenoliMgKg: 490,
    costoMolituraEuro: 390,
    lottoOlio: 'EVO-2026-01',
    note: 'Olio extra vergine estratto a freddo entro 18 ore dalla raccolta.',
    isDemo: true,
    deletedAt: null
  }
];
