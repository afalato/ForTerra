# ForTerra v2.0 — Software Agronomico e Gestionale da Campo

> **PWA Offline-First per Viticoltura da Vino, Olivicoltura e Lavorazioni Conto Terzi**  
> *Zero Server · Zero Cloud · Zero Account · 100% Privacy e Funzionamento in Assenza di Rete*

---

## 🌾 Cos'è ForTerra

**ForTerra** è un'applicazione web progressiva (PWA) progettata per soddisfare le esigenze reali di vignaioli, olivicoltori e contoterzisti italiani direttamente in campo. 

A differenza dei software gestionali tradizionali che richiedono connettività continua, server remoti o abbonamenti cloud, ForTerra segue la filosofia **Local-First**: tutti i dati risiedono esclusivamente nel browser del dispositivo dell'utente tramite **IndexedDB**. L'applicazione funziona al 100% anche in mezzo ai filari o tra gli ulivi dove non c'è copertura di rete cellulare.

---

## 🚀 Punti Chiave dell'Architettura

- **100% Offline-First (IndexedDB + Service Worker):** Motore di persistenza basato su **Dexie.js** con cache locale e aggiornamenti reattivi (`dexie-react-hooks`). I dati rimangono sul dispositivo dell'agricoltore.
- **Nessuna Autenticazione né Tracciamento:** Nessun login, nessuna password, nessun server proprietario. Massima privacy aziendale e contabile.
- **Supporto LAN & Mobile Robusto:** Generazione identificatori ad alta entropia con fallback sicuro compatibile anche su contesti non-HTTPS (reti locali IP / Wi-Fi aziendale).
- **Meteo Agronomico Intelligente:** Unica chiamata esterna facoltativa all'API gratuita Open-Meteo per coordinate comunali e meteo a 7 giorni, con memorizzazione automatica nella tabella `meteoCache` di Dexie per la consultazione offline.
- **Design System Tecnico da Campo:** Interfaccia sobria, priva di orpelli o cliché generativi AI, sviluppata con palette cromatica ispirata alla terra e alla vite (Verde bosco `#1E3F30`, Vinaccia `#881337`, Olivo `#4D7C0F`, Pietra `#F5F4EF`), con target touch ottimizzati per mani con guanti da lavoro.

---

## 📱 Moduli dell'Applicazione

L'applicazione è organizzata in **5 sezioni operative**:

```
┌─────────┐   ┌─────────┐   ┌─────────┐   ┌─────────┐   ┌─────────┐
│ Terreni │   │Registra │   │  Oggi   │   │ Colture │ │Gestione │
│ (Campi) │   │ (Lavori)│   │ (Home)  │   │(Difesa) │ │(Azienda)│
└─────────┘   └─────────┘   └─────────┘   └─────────┘   └─────────┘
```

### 1. `Oggi` (Home Centrale)
- **Calcolatore Botte & Miscela in Tempo Reale:** Calcolo immediato della quantità di principio attivo commerciale da versare nella botte in base al volume d'acqua (L), dose/ettaro o dose/ettolitro e superficie da trattare.
- **Semaforo Trattabilità & Meteo Operativo:** Analisi immediata delle condizioni di vento (km/h), precipitazioni imminenti, temperatura e bagnatura fogliare con indicazione se il trattamento è consentito o sconsigliato.
- **Scorciatoie Rapide:** Accesso a un tocco per registrare lavoro, annotare rilievo, consultare scorte o scaricare registri.

### 2. `Terreni` (Appezzamenti, Disciplinari e Monitoraggio Fenologico)
- **Scheda Principale Compatta ad Alta Densità:** Raggruppa in un layout compatto ed essenziale superficie (ha), anno d'impianto, forma di allevamento, comune, riferimenti catastali (Foglio, Particella, Subalterno), coordinate GPS con link rapido di modifica, conduzione (Bio/Conv) e regime di proprietà, riducendo gli ingombri verticali e integrando tutte le informazioni strutturali senza tab separati.
- **Identificazione e Disciplinari di Produzione:** Supporto e classificazione di denominazione ufficiale (**DOCG, DOC, IGT, DOP, IGP, SQNPI, De.Co.**) con denominazione specifica (es. *Chianti Classico DOCG*, *Toscano IGP*), evidenziata da badge visivi dedicati sia nell'elenco rapido che nella scheda dettagli dell'appezzamento.
- **Rilievi da Campo Mobile-First:** Modale di campionamento e monitoraggio completamente ridisegnato per l'uso tattile da smartphone con guanti da lavoro:
  - *Selettore rapido a tessere visive*: Vite/Pianta secca, Ceppo malato, Gradi Babo, Trappola feromoni/cromotropica, Controllo grappoli/drupe, Punto d'interesse GPS, Altra anomalia.
  - *Calcolo del danno in tempo reale*: percentuale d'attacco su grappoli/drupe calcolata istantaneamente dal rapporto sani/colpiti.
  - *Conteggio trappole*: registrazione immediata del numero di catture e soglia di intervento.
  - *Priorità d'intervento tattile*: 3 ampi bottoni a tocco (🟢 Bassa, 🟡 Media, 🔴 Alta).
  - *Rilevamento GPS in campo con un tocco*: acquisizione coordinate con indicazione della precisione in metri e protezione anti-doppio tocco.
- **Curva di Maturazione Uve (°Babo):** Monitoraggio campionamenti zuccherini con scala enologica italiana (°Babo), stima alcol potenziale (% vol) e brix con tastierino numerico touch ad alta leggibilità, corredata da grafico interattivo Recharts per appezzamento vitato.
- **Ciclo Vitale Dinamico per Varietà/Cultivar:** Algoritmo fenologico calibrato su vitigni italiani (Sangiovese, Nebbiolo, Glera, Primitivo, Trebbiano, ecc.) e cultivar di olivo (Frantoio, Leccino, Moraiolo, Coratina, Taggiasca) con ricalibrazione automatica sulle osservazioni visive segnate in campo.
- **Localizzazione Geografica & GPS:** Acquisizione coordinate direttamente dal GPS dello smartphone o ricerca geografica con mappa interattiva Leaflet.

### 3. `Registra` (Giornale dei Lavori e Trattamenti)
- **Lavoro a Giornata Intera (1 gg) e Mezza Giornata (0.5 gg):** Modello operativo aderente alla realtà agricola italiana, con esclusione dei conteggi orari frammentati.
- **Selezione Squadre ed Operatori:** Assegnazione rapida della squadra con possibilità di variare la quota (intera/mezza) per singolo componente.
- **Trattamenti Fitosanitari & Difesa:** Selezione del lotto di magazzino, calcolo dosi applicate, scarico automatico giacenze e registrazione avversità target.
- **Raccolti & Rese:** Tracciamento dei quantitativi raccolti (quintali/kg), destinazione, lotto prodotto e appezzamento di provenienza.

### 4. `Colture` (Difesa Fitosanitaria, Cicli Personalizzati e Magazzino)
- **Registro Trattamenti & Quaderno di Campagna:** Cronologia puntuale dei trattamenti eseguiti e pianificati, conforme ai requisiti del Piano di Azione Nazionale (PAN) e D.Lgs. 150/2012.
- **Magazzino Agrofarmaci & Lotti:** Tracciamento dei prodotti con numero di lotto, principio attivo, data di acquisto e rimanenze in kg/litri.
- **Cicli di Difesa Predefiniti e Personalizzati:** Protocolli agronomici preconfigurati per Vite da vino e Olivo (Biologico e Lotta Integrata) e creazione libera di **Cicli di Trattamento Personalizzati** dall'utente, specificando coltura, avversità target, cadenza in giorni, prodotti ammessi e dosi per ettaro/ettolitro.

### 5. `Gestione` (Contabilità, Prezziario e Rendiconti)
- **Prezziario Unico Aziendale:** 
  - Inserimento e modifica completa di tariffe con **nome libero personalizzabile** (es. *"Potatura Guyot specializzata"*, *"Trinciatura sarmenti"*), associazione all'attività e attrezzo, coltura e modalità di calcolo (a persona, a cantiere, a ettaro, a forfait).
  - Modifica rapida cella per cella, pulsante di modifica dettagliata ed adeguamento percentuale massivo ISTAT.
  - **Ripristino Media Nazionale:** Tasto dedicato per reimpostare in un tocco l'intero tariffario ai valori medi nazionali di riferimento per le lavorazioni agromeccaniche, protetto da finestra di conferma.
- **Committenti, Squadre e Collaboratori:** Anagrafiche complete con gestione patentini fitosanitari, scadenze, aliquote di sconto/maggiorazione ISTAT per cliente.
- **Estrazioni Mensili Flessibili:** Filtri combinati per mese, cliente, appezzamento, operatore e stato saldo.
- **Esportazione PDF & CSV:** Generazione report con 4 selettori di riservatezza (inclusione/esclusione prezzi, inclusione/esclusione nomi operatori).
- **Backup & Ripristino:** Salvataggio dell'intero database in formato JSON e ripristino istantaneo a prova di crash.

---

## 🛡️ Sicurezza Agronomica e Normativa

- **Controllo Limite Rame Metallo:** Calcolo automatico del rame metallo distribuito (kg/ha/anno) con allerta visiva all'avvicinarsi della soglia massima consentita di 4 kg/ha fissata dai regolamenti europei per l'agricoltura biologica e integrata.
- **Verifica Tempo di Carenza (PHI):** Blocco e notifica visiva qualora si tenti di registrare una raccolta prima che sia trascorso l'intervallo di sicurezza dall'ultimo trattamento fitosanitario eseguito sull'appezzamento.
- **Database Fitofarmaci Aggiornato:** Catalogo di sostanze attive ammesse privo di formulati revocati a livello comunitario.

---

## 🛠️ Stack Tecnologico

| Tecnologia | Versione | Utilizzo |
|---|---|---|
| **React** | 19.3.x | Framework UI dichiarativo |
| **TypeScript** | 7.0.x | Type checking rigido e contratti di dominio |
| **Vite** | 8.3.x | Bundler ultra-rapido con Rolldown e HMR |
| **Tailwind CSS** | 4.3.x | Styling funzionale e design token |
| **Dexie.js** | 4.4.x | Wrapper reattivo per IndexedDB |
| **vite-plugin-pwa** | 2.0.x | Generazione Service Worker e offline cache |
| **Recharts** | 3.10.x | Visualizzazione curve zuccherine e trend |
| **Leaflet** | 1.9.x | Mappe e georeferenziazione appezzamenti |
| **jsPDF & AutoTable** | 4.2.x | Stampa PDF vettoriali client-side |
| **PapaParse** | 5.7.x | Esportazione ed importazione dati CSV |
| **Date-fns** | 4.4.x | Manipolazione e formattazione date (locale `it`) |
| **Lucide React** | 1.63.x | Iconografia tecnica vettoriale |

---

## 📦 Struttura del Progetto

```text
src/
├── components/          # Componenti riutilizzabili dell'interfaccia
│   ├── Badge.tsx               # Indicatori di stato e chip identitari
│   ├── CalcolatoreBotte.tsx    # Calcolatore volumetrico per miscela botte
│   ├── CicloVitaleTimeline.tsx # Timeline fenologica varietale
│   ├── ConfirmDialog.tsx       # Modale di conferma eliminazioni
│   ├── DemoBanner.tsx          # Banner promemoria modalità demo
│   ├── MappaCoordinatePicker.tsx # Selezione geografica coordinate Leaflet
│   ├── MeteoAgronomicoCard.tsx # Previsioni e indice di trattabilità
│   ├── Modal.tsx               # Dialogo modale accessibile e touch-safe
│   ├── Navbar.tsx              # Barra di navigazione responsive (5 tab)
│   ├── SegmentedTabs.tsx       # Selettore a tab per mobile e desktop
│   ├── Toast.tsx               # Notifiche push in-app non bloccanti
│   └── WelcomeModal.tsx        # Configurazione guidata al primo avvio
├── db/                  # Persistenza locale IndexedDB
│   ├── schema.ts               # Schema tabelle, indici e migrazioni Dexie
│   ├── queries.ts              # Funzioni CRUD transazionali e soft-delete
│   └── seed/                   # Dataset iniziale (fitofarmaci, varietà, tariffe, demo)
├── domain/              # Logica di business ed algoritmi agronomici
│   ├── cicloVitale.ts          # Motore fenologico vite e olivo
│   ├── lavori.ts               # Validazioni e logica quote giornate
│   ├── meteoAgronomico.ts      # Client Open-Meteo e calcolo trattabilità
│   ├── prezziario.ts           # Algoritmi prezziario unico ed estrazioni
│   ├── raccolti.ts             # Logica pesate e resa ettaro
│   ├── sicurezzaAgronomica.ts  # Contatore rame e tempi di carenza
│   ├── trattamenti.ts          # Espansione cicli di difesa
│   └── types.ts                # TypeScript interfaces e data types
├── export/              # Generazione stampe ed esportazioni
│   ├── backup.ts               # Backup/Restore JSON completo
│   ├── csv.ts                  # Generazione fogli di calcolo CSV
│   └── pdf.ts                  # Generazione Quaderno Trattamenti e Rendiconti PDF
├── notifications/       # Integrazione calendario
│   └── calendario.ts           # Esportazione eventi .ics standard
├── pages/               # Le 5 schermate principali dell'app
│   ├── Oggi.tsx                # Dashboard giornaliera e botte
│   ├── Terreni.tsx             # Catasto, °Babo e ciclo vitale
│   ├── Registra.tsx            # Inserimento lavori, trattamenti e raccolti
│   ├── Colture.tsx             # Difesa, magazzino e lotti
│   └── Gestione.tsx            # Prezziario, squadre, rendiconti e backup
├── utils/               # Utilità trasversali
│   └── id.ts                   # Generazione ID sicura con fallback mobile
├── App.tsx              # Root component e routing a tab
├── index.css            # Setup Tailwind CSS e font
└── main.tsx             # Entry point applicazione
```

---

## 💻 Installazione ed Esecuzione

### Requisiti
- **Node.js**: versione 18.0 o successiva
- **npm** o gestore pacchetti compatibile

### 1. Installazione Dipendenze
```bash
npm install
```

### 2. Avvio in Modalità Sviluppo
```bash
npm run dev
```
L'applicazione sarà accessibile localmente su `http://localhost:5173`.

Per testarla da uno smartphone connesso alla stessa rete Wi-Fi:
```bash
npm run dev -- --host
```

### 3. Build di Produzione (PWA)
```bash
npm run build
```
Genera i file statici compilati e ottimizzati nella cartella `dist/`, inclusi i manifesti PWA e i Service Worker per il funzionamento offline.

### 4. Verifica Statica del Codice (Linting)
```bash
npm run lint
```

---

## 🔒 Privacy e Gestione dei Dati

- **Nessun cookie di profilazione**: l'applicazione non usa cookie né traccianti di terze parti.
- **Portabilità Totale**: tramite il menu *Gestione → Sicurezza e Dati* è possibile esportare in qualsiasi momento un backup completo in formato `.json` leggibile e ripristinabile in un tocco su qualunque altro computer, tablet o smartphone.

---

## ⚖️ Esclusione di Responsabilità (Disclaimer Fitosanitario e Normativo)

- **Scopo Esclusivamente Gestionale e di Autocontrollo:** Tutte le informazioni relative a prodotti fitosanitari, sostanze attive, avversità bersaglio, dosaggi, volumi di irrorazione, tempi di carenza (PHI) e strategie/cicli di difesa fornite da ForTerra o registrate dall'utente hanno **esclusivo valore informativo e di supporto all'autocontrollo aziendale**.
- **Nessuna Prescrizione o Consulenza Tecnica:** Le informazioni fornite **NON costituiscono in alcun caso consulenza agronomica, suggerimento tecnico, raccomandazione o prescrizione fitosanitaria**.
- **Responsabilità Esclusiva dell'Applicatore:** L'utilizzatore professionale (agricoltore, contoterzista o operatore con patentino fitosanitario) è l'unico responsabile della scelta e dell'esecuzione dei trattamenti in campo. Prima di ogni intervento è fatto obbligo inderogabile di consultare e rispettare l'**etichetta ministeriale autorizzata** apposta sulla confezione del formulato commerciale impiegato, nonché i bollettini fitosanitari regionali e le normative vigenti.
- **Declinazione di Responsabilità:** Si declina formalmente ogni responsabilità diretta o indiretta per eventuali danni a colture, rese agricole, persone, animali o ambiente, nonché per sanzioni derivanti dall'impiego o dall'interpretazione delle informazioni, dei calcoli o dei dati presenti nell'applicazione.

---

## 📄 Licenza

Progetto proprietario ad uso agronomico professionale.
Tutti i diritti riservati.
