# ForTerra v1.0.0 — Quaderno di Campagna e Gestionale Agronomico Offline-First

> **Versione:** `v1.0.0` · **Sito ufficiale & App PWA:** [https://forterra.it](https://forterra.it) · **Demo immediata:** [https://forterra.it/app?mode=demo](https://forterra.it/app?mode=demo)  
> *Vigneto · Uliveto · Frutteto · Agrumeto · Frutta a guscio · Kiwi · Conto Terzi*  
> **Licenza:** GNU Affero General Public License v3.0 o successiva (`AGPL-3.0-or-later`)

**ForTerra** è un'applicazione web progressiva (PWA) e Android gratuita, progettata per lavorare direttamente in campagna **anche senza connessione internet**, senza registrazione obbligatoria, senza abbonamenti e mantenendo l'intero archivio aziendale nella memoria del dispositivo dell'agricoltore (`IndexedDB`).

---

## Caratteristiche Principali

### 1. Cruscotto Giornaliero «Oggi» & Calcolatore Botte
- **Semaforo di trattabilità meteo** per singolo appezzamento (vento, raffiche, pioggia cumulata e finestra oraria ottimale via Open-Meteo con cache locale offline e fuso `Europe/Rome`).
- **Calcolatore rapido botte e dosi**: calcolo istantaneo di botti piene, eventuale residuo finale e chilogrammi/litri esatti di prodotto per ettaro o per ettolitro.
- Scadenze trattamenti, tempi di carenza attivi e promemoria operativi in un solo colpo d'occhio.

### 2. Appezzamenti, Ciclo Fenologico & Progettista Impianti CAD Satellitare
- Supporto nativo multi-coltura per **Vigneto** (Spalliera Guyot/Cordone, Pergola/Tendone, Quinconce), **Uliveto** (Tradizionale, Intensivo, Superintensivo a siepe), **Frutteto** (Fusetto con rete antigrandine, Vaso), **Agrumeto**, **Frutta a guscio** e **Kiwi / Actinidia**.
- **Progettista CAD 2D e su Mappa Satellitare** (Leaflet + Esri World Imagery / OpenStreetMap):
  - Tracciamento perimetro reale del campo (anche da GPS in campo), strade carraie interne e tare/ostacoli esclusi automaticamente dal calcolo piante.
  - Ottimizzazione angolo di orientamento filari, calcolo file, pali di testata/intermedi, ancore, fili portanti, ala gocciolante e reti antigrandine.
  - Preventivo costi collegato al catalogo materiali aziendale, invio diretto al centro di costo del terreno ed esportazione **PDF Piano di Squadro e Distinta Base**.
- **Ciclo vitale fenologico** in 8 fasi per ciascuna coltura, registro rilievi georeferenziati in campo e curve di maturazione.

### 3. Giornale Lavori, Conto Terzi, Trattamenti & Raccolti (`Registra`)
- **Lavorazioni aziendali e Conto Terzi** a giornata, mezza giornata, ettaro, forfait o misto, con **Prezziario Unico** personalizzabile, gestione squadre/operatori e stima consumo gasolio agricolo UMA.
- **Trattamenti fitosanitari e nutrizionali** con scarico automatico dei lotti da magazzino (e ripristino automatico in caso di annullo/modifica).
- **Raccolti specializzati per coltura**: gradi °Babo, acidità e pH per la vendemmia; resa al frantoio e molitura per l'uliveto; calibri, bins/casse e cella frigo per frutta, agrumi e guscio.

### 4. Difesa, Magazzino & Quaderno di Campagna PAN (`Colture`)
- Esportazione **PDF e CSV del Registro dei Trattamenti** con i campi richiesti dal D.Lgs. 150/2012 (PAN).
- Controllo automatico dei **tempi di carenza** specifici per coltura e del **bilancio annuo Rame metallo** (soglia UE `4,0 kg/ha/anno`).
- Cicli di difesa riutilizzabili ed esportazione promemoria calendario `.ics`.

### 5. Rendicontazione, Materiali & Sovranità dei Dati (`Gestione`)
- **Estratti conto lavorazioni conto terzi** e presenze operatori con filtri mensili/annuali, stato incassi ed esportazione PDF/CSV personalizzabile.
- **Catalogo Materiali & Costi d'Impianto** modificabile con adeguamento percentuale massivo e ripristino valori medi nazionali.
- **Backup e ripristino completo in JSON** per trasferire o archiviare i dati in locale in qualsiasi momento, incluso salvataggio d'emergenza da `ErrorBoundary`.

---

## Architettura Tecnica

```text
ForTerra/
├── src/
│   ├── landing/        # Sito esplicativo su "/" ( tipografia Fraunces self-hosted, zero dipendenze CDN )
│   ├── pages/          # 5 sezioni operative dell'app "/app" (Oggi, Terreni, Registra, Colture, Gestione)
│   ├── components/     # UI mobile-first (safe-area iOS/Android), CAD Leaflet/Canvas, Modali e Grafici
│   ├── domain/         # Logica agronomica pura (sesto d'impianto, prezziario, sicurezza rame/carenze, meteo)
│   ├── db/             # Schema Dexie v4 (IndexedDB), query transazionali e cataloghi agronomici/demo
│   ├── export/         # Generatori lato client PDF (jsPDF), CSV (PapaParse) e Backup JSON
│   ├── owner/          # Console metriche privata opzionale caricata in lazy-loading
│   └── __tests__/      # Suite di test Vitest + fake-indexeddb
├── netlify/functions/  # Endpoint serverless opzionali per metriche aggregate anonime e cookieless
├── public/             # Asset PWA, font WOFF2 self-hosted, icone e fotografie responsive AVIF/WebP/JPG
└── android/            # Progetto Capacitor Android per build APK/AAB nativa offline
```

- **Zero account, zero cloud per i dati agricoli**: terreni, clienti, tariffe, lavori, magazzino e raccolti risiedono esclusivamente nell'`IndexedDB` locale del dispositivo.
- **Telemetria aggregata cookieless (opzionale su Netlify)**: in produzione su Netlify, `netlify/functions/pulse.mts` raccoglie unicamente contatori anonimi aggregati di utilizzo senza cookie, senza salvare indirizzi IP e senza trasmettere alcun dato aziendale o personale. In sviluppo locale (`localhost` / LAN) è disattivata automaticamente.

---

## Installazione e Sviluppo Locale

### Requisiti
- **Node.js** `>= 20` (consigliato Node 22 LTS) e **npm**

### Comandi Principali

```bash
# 1. Installa le dipendenze
npm install

# 2. Avvia il server di sviluppo (http://localhost:5173)
npm run dev

# 3. Controllo statico del codice (oxlint — 0 warning, 0 errori)
npm run lint

# 4. Esegui la suite di test automatizzati (Vitest)
npm test

# 5. Compila la build di produzione PWA in dist/
npm run build

# 6. Anteprima locale della build di produzione
npm run preview
```

### Build Android (Capacitor)

```bash
# Compila il bundle web e sincronizza gli asset nativi Android
npm run build:android

# Apri il progetto in Android Studio
npm run cap:open
```

---

## Deploy su Netlify / Self-Hosting

ForTerra può essere ospitato su qualsiasi server statico (configurando il fallback SPA `/* -> /index.html`) oppure direttamente su **Netlify** tramite il file [`netlify.toml`](netlify.toml) già incluso:

- **Build command:** `npm run build`
- **Publish directory:** `dist`
- **Header di sicurezza e cache PWA:** `Cache-Control: immutable` su `/assets/*` e `/fonts/*`, `no-store` su `/sw.js`, `/manifest.webmanifest` e `/index.html`, più Content-Security-Policy dedicata.
- **Variabile d'ambiente opzionale (`.env.example`):** impostando `FORTERRA_OWNER_KEY` nelle *Secret Environment Variables* di Netlify (stringa casuale `>= 32` caratteri) si abilita la lettura privata dei contatori anonimi aggregati; se omessa, l'endpoint `/api/owner-metrics` resta disattivato e risponde `404`.

---

## Esclusione di Responsabilità (Uso Fitosanitario e Normativa PAN)

Tutti i cataloghi fitosanitari, le dosi indicative, le fasi fenologiche e i tempi di carenza presenti in ForTerra hanno **finalità esclusivamente gestionale, illustrativa e di autocontrollo**. Il software non fornisce consulenza o prescrizione agronomica: prima di qualsiasi acquisto o trattamento in campo, l'operatore abilitato è tenuto a verificare e rispettare rigorosamente **l'etichetta ministeriale autorizzata** del prodotto fitosanitario impiegato e i disciplinari regionali vigenti.

---

## Autore e Licenza

Ideato e realizzato da **[Annibale Falato](https://it.linkedin.com/in/annibale-falato-05376b17a)**.

Distribuito come software libero sotto licenza **GNU Affero General Public License v3.0 o successiva (`AGPL-3.0-or-later`)**.  
Consulta [`LICENSE`](LICENSE) per il testo integrale della licenza e [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md) per le attribuzioni dei componenti open-source e delle fonti cartografiche/meteo.
