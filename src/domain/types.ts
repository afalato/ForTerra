// src/domain/types.ts

export interface SeedFields {
  seedId?: string;
  versioneSeed?: number;
  isSistema?: boolean;
  modificataDallUtente?: boolean;
}

export interface Coltura extends SeedFields {
  id: string;
  nome: string;
}

export type EpocaMaturazione = 'precoce' | 'media' | 'medio_tardiva' | 'tardiva';

export interface VarietaColturale extends SeedFields {
  id: string;
  colturaId: 'vigneto' | 'uliveto' | string;
  nome: string;                       // es. "Sangiovese", "Frantoio", "Leccino"
  epocaMaturazione: EpocaMaturazione;
  coloreUva?: 'rossa' | 'bianca';     // Per vigneto: uve a bacca bianca o rossa/nera
  regioneTipica?: string;             // es. "Campania", "Toscana", "Nazionale"
  giorniInvaiaturaMaturazione?: number; // es. 45 per Sangiovese, 35 per Chardonnay
  noteAgronomiche: string;            // es. "Sensibile a rogna e occhio di pavone; alta resa e stabilità"
  sensibilitaPrincipali: string[];    // seedId avversità
}

export type CategoriaAttivita =
  | 'terreno'
  | 'impianto'
  | 'potatura'
  | 'trattamenti'
  | 'raccolta'
  | 'manutenzione'
  | 'trasversali';

export type ModalitaLavoro = 'manuale' | 'elettrico' | 'mezzo';

export interface Attivita extends SeedFields {
  id: string;
  nome: string;
  categoria: CategoriaAttivita;
  modalitaAmmesse: ModalitaLavoro[];
  strumentiSuggeriti: string[];
  coltureAmmesse: string[];
}

export interface Strumento extends SeedFields {
  id: string;
  nome: string;
  categoria: ModalitaLavoro;
  capacitaBotteLitri?: number;
}

export interface Avversita extends SeedFields {
  id: string;
  nome: string;
  coltureTarget: string[];
}

export interface Prodotto extends SeedFields {
  id: string;
  nome: string;
  principioAttivo: string;
  tempoCarenzaGiorni: number;
  carenzaPerColtura?: Record<string, number>;
  numeroRegistrazione?: string;
  percentualeRameMetallo?: number;
  ammessoBio?: boolean;
  revocatoUE?: boolean;
  unitaDefault?: 'kg' | 'L';
}

export interface PassoCiclo {
  giorno: number;
  prodottoSeedId: string;
  avversitaSeedId: string;
  doseConsigliata?: string;
}

export interface CicloTrattamento extends SeedFields {
  id: string;
  nome: string;
  colturaSeedId?: string;
  passi: PassoCiclo[];
}

// PREZZIARIO UNICO AZIENDALE
export type ModalitaCalcoloPrezziario =
  | 'per_persona'
  | 'per_cantiere'
  | 'per_ettaro'
  | 'misto_cantiere_ettaro';

export interface VocePrezziario extends SeedFields {
  id: string;
  nome?: string;                // Nome o etichetta personalizzata della tariffa (es. "Potatura Guyot specializzata")
  attivitaId: string;
  colturaId: string;            // 'vigneto', 'uliveto', ..., oppure '*' per tutte
  strumentoId: string;
  modalitaCalcolo: ModalitaCalcoloPrezziario;
  importoGiornata: number;      // Euro per Giornata Intera (1)
  importoMezzaGiornata: number; // Euro per Mezza Giornata (0.5)
  importoPerEttaro: number;     // Euro per ettaro (0 se non applicabile)
  minimoUscitaEuro?: number;
  validaDal: string;
  validaAl?: string | null;
}

// Tipo retrocompatibile per le chiamate legacy
export type Tariffa = VocePrezziario;

export interface Proprietario {
  id: string;
  nome: string;
  tipo: 'io' | 'terzo' | 'comproprietario';
  codiceFiscalePIva?: string;
  indirizzo?: string;
  telefono?: string;
  email?: string;
  adeguamentoPrezziarioPct?: number; // Sconto (-) o maggiorazione (+) % su prezziario base
  note?: string;
  isDemo: boolean;
  deletedAt: string | null;
}

export interface ParticellaCatastale {
  comune: string;
  foglio: string;
  particella: string;
  subalterno?: string;
  superficieHa?: number;
}

export interface UnitaColturale {
  id: string;
  nome: string;                 // es. "Filari 1-16"
  varietaId?: string;
  varietaNome: string;
  superficieHa: number;
  numeroPiante?: number;
  annoImpianto?: number;
  formaAllevamento?: string;
  sestoImpianto?: string;
}

export interface Terreno {
  id: string;
  proprietarioId: string;
  nome: string;
  colturaId: string;
  varietaPrincipaleId?: string; // Collegamento a VarietaColturale per il Ciclo Vitale
  varietaLibera?: string;
  superficieHa: number;
  comuneNome?: string;
  lat?: number;
  lng?: number;
  conduzioneBio?: boolean;
  disciplinare?: string;        // es. 'DOCG' | 'DOC' | 'IGT' | 'DOP' | 'IGP' | 'SQNPI' | 'convenzionale'
  denominazione?: string;       // es. "Chianti Classico DOCG", "Toscano IGP", "Colline Salernitane DOP"
  irriguo?: boolean;
  formaAllevamento?: string;
  annoImpianto?: number;
  particelleCatastali?: ParticellaCatastale[];
  unitaColturali?: UnitaColturale[];
  note?: string;
  isDemo: boolean;
  deletedAt: string | null;
}

export interface OsservazioneFase {
  faseId: string;               // es. 'invaiatura', 'fioritura', 'indurimento_nocciolo'
  dataOsservata: string;        // YYYY-MM-DD
}

export interface Campagna {
  id: string;
  terrenoId: string;
  nome: string;
  anno: number;
  dataInizio: string;
  dataFine: string;
  dataRaccoltaStimata?: string;
  fasiOsservate?: OsservazioneFase[]; // Taratura dal vivo del ciclo vitale nell'annata
  isDemo: boolean;
  deletedAt: string | null;
}

export interface Persona {
  id: string;
  nome: string;
  ruolo?: string;
  telefono?: string;
  patentinoFitoNumero?: string;
  patentinoScadenza?: string;
  isDemo: boolean;
  deletedAt: string | null;
}

export interface Squadra {
  id: string;
  nome: string;
  personaIds: string[];
  isDemo: boolean;
  deletedAt: string | null;
}

// Retrocompatibilità
export type Gruppo = Squadra;
export interface GruppoPersona {
  id: string;
  gruppoId: string;
  personaId: string;
}

// LAVORI A GIORNATA (1) E MEZZA GIORNATA (0.5)
export type QuotaGiornata = 1 | 0.5;
export type StatoPagamentoTerzi = 'non_applicabile' | 'da_saldare' | 'saldato';

export interface Lavoro {
  id: string;
  data: string;
  tipo: 'proprio' | 'terzi';
  proprietarioId: string;
  terrenoId: string;
  campagnaId: string;
  squadraId?: string | null;
  attivitaId: string;
  modalita: ModalitaLavoro;
  strumentoId: string;
  superficieLavorataHa?: number;
  durataCantiere: QuotaGiornata;
  giornateUomoTotali: number;
  vocePrezziarioId: string | null;
  // Compatibilità v1
  tariffaId?: string | null;
  prezzoCalcolato: number;
  prezzoFinale: number;
  isPrezzoManuale?: boolean;
  dettaglioCalcolo?: string;
  statoPagamento?: StatoPagamentoTerzi;
  dataPagamento?: string;
  note?: string;
  isDemo: boolean;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

export interface LavoroPersona {
  id: string;
  lavoroId: string;
  personaId: string;
  quotaGiornata: QuotaGiornata;
  // Compatibilità facoltativa durante migrazione
  ore?: number;
}

// TRATTAMENTI E SCORTE FITOFARMACI
export type StatoTrattamento = 'pianificato' | 'fatto' | 'annullato' | 'in_ritardo';

export interface Trattamento {
  id: string;
  dataFatto: string;
  oraInizio?: string;
  tipo: 'fitosanitario' | 'concimazione' | 'diserbo';
  prodottoId: string | null;
  prodottoLibero?: string;
  doseValore?: number;
  doseUnita?: 'g/hl' | 'ml/hl' | 'kg/ha' | 'L/ha';
  dose?: string;
  volumeAcquaLHa?: number;
  superficieTrattataHa?: number;
  quantitaTotaleProdotto?: number;
  unitaTotaleProdotto?: 'kg' | 'L';
  rameMetalloKgHa?: number;
  faseFenologica?: string;
  avversitaIds: string[];
  terrenoId: string;
  campagnaId: string;
  operatorePersonaId?: string;
  mezzoStrumentoId?: string;
  lottoMagazzinoId?: string;
  prossimoData: string | null;
  prossimoIntervalloGiorni: number | null;
  notificaAnticipoGiorni: number;
  stato: StatoTrattamento;
  motivoAnnullo?: string;
  note?: string;
  isDemo: boolean;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

export interface TrattamentoPersona {
  id: string;
  trattamentoId: string;
  personaId: string;
  quotaGiornata: QuotaGiornata;
  ore?: number;
}

export interface LottoMagazzino {
  id: string;
  prodottoId: string;
  nomeCommerciale?: string;
  numeroLotto?: string;
  dataAcquisto: string;
  quantitaIniziale: number;
  quantitaResidua: number;
  unita: 'kg' | 'L';
  prezzoTotaleEuro?: number;
  deletedAt: string | null;
}

// RACCOLTI, VENDEMMIA, FRANTOIO E RILIEVI
export type DestinazioneRaccolto = 'vendita' | 'conferimento' | 'autoconsumo' | 'trasformazione' | 'altro';

export interface Raccolto {
  id: string;
  campagnaId: string;
  terrenoId: string;
  anno: number;
  dataInizio: string;
  dataFine: string;
  quantita: number;
  unita: 'kg' | 'q';
  destinazione: DestinazioneRaccolto;
  prezzoUnitario: number | null;
  resa: number | null;
  // Campi opzionali Vendemmia
  gradiBrix?: number;
  gradiBabo?: number;
  aciditaTotaleGL?: number;
  pH?: number;
  cantinaNome?: string;
  bollaConferimento?: string;
  // Campi opzionali Frantoio
  frantoioNome?: string;
  litriOlioOttenuti?: number;
  kgOlioOttenuti?: number;
  aciditaOlioPct?: number;
  perossidiMeqO2?: number;
  polifenoliMgKg?: number;
  costoMolituraEuro?: number;
  lottoOlio?: string;
  note?: string;
  isDemo: boolean;
  deletedAt: string | null;
}

export interface AnalisiMaturazione {
  id: string;
  terrenoId: string;
  campagnaId: string;
  data: string;
  varietaNome?: string;
  gradiBrix: number;
  gradiBabo?: number;
  aciditaTotaleGL?: number;
  pH?: number;
  note?: string;
}

export type TipoRilievoCampo = 
  | 'vite_secca' 
  | 'ceppo_malato' 
  | 'enologico_babo' 
  | 'trappola' 
  | 'campione_drupe_grappoli' 
  | 'punto_critico_gps' 
  | 'anomalia_generica';

export interface RilievoCampo {
  id: string;
  terrenoId: string;
  campagnaId: string;
  data: string;
  tipo: TipoRilievoCampo | string;
  titolo?: string;
  avversitaId?: string;
  catture?: number;
  campioneTotale?: number;
  campioneColpito?: number;
  gradiBabo?: number;
  gradiBrix?: number;
  aciditaTotaleGL?: number;
  lat?: number;
  lng?: number;
  risolto?: boolean;
  priorita?: 'alta' | 'media' | 'bassa';
  note?: string;
  createdAt?: string;
}

export interface MeteoTerrenoCache {
  terrenoId: string;
  lat: number;
  lng: number;
  updatedAt: string;
  datiRaw: any;
}

export interface Impostazione {
  chiave: string;
  valore: any;
  isSistema: boolean;
  modificataDallUtente: boolean;
}

export interface Promemoria {
  id: string;
  dataOra: string;
  testo: string;
  completato: boolean;
  isDemo: boolean;
}

export interface SeedMeta {
  chiave: string;
  versioneCorrente: number;
  ultimoAggiornamento: string;
}
