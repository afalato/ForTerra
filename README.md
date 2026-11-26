# ForTerra v2.1 — Software Agronomico e Gestionale da Campo

> **PWA Offline-First & Sito Esplicativo su Dominio Unico (`/` + `/app`)**  
> *Vigneto · Uliveto · Frutteto · Agrumeto · Frutta a guscio · Kiwi · Conto Terzi*  
> **Licenza:** GNU Affero General Public License v3.0 (`AGPL-3.0-or-later`)

---

## Architettura Dominio Unico (`/`, `/app`)

ForTerra è progettato per essere distribuito su **Netlify** (o qualsiasi hosting statico) sotto un unico dominio:
- **`/`** — **Sito esplicativo (`src/landing/LandingPage.tsx`)**: presentazione del progetto, caratteristiche, supporto multi-coltura, guida installazione PWA (Android / iOS / Desktop), informativa privacy IndexedDB e licenza GNU AGPLv3, con accesso diretto all'app (`/app`) e alla modalità demo (`/app?mode=demo`).
- **`/app`** — **Applicazione PWA Offline-First (`src/App.tsx`)**: interfaccia completa da campo con Service Worker Workbox e database locale IndexedDB via Dexie.js (`start_url: '/app'`).

---

## Funzionalità Principali

1. **Cruscotto "Oggi" & Calcolatore Botte**
   - Semaforo trattabilità agronomica basato su vento, precipitazioni e temperatura (Open-Meteo con cache offline e fuso `Europe/Rome`).
   - Calcolo immediato botte piena / residuo e dosi per ettaro o ettolitro.

2. **Appezzamenti & Progettista CAD Multi-Coltura**
   - Supporto nativo per **Vigneto** (Spalliera, Tendone, Quinconce), **Uliveto** (Tradizionale, Intensivo, Superintensivo a siepe), **Frutteto** (Fusetto con rete antigrandine, Vaso classico), **Agrumeto**, **Frutta a guscio** e **Kiwi / Actinidia**.
   - Disegno poligonale su CAD 2D o mappa Leaflet (`preferCanvas`), esclusione precisa di strade e tare/ruderi, auto-ottimizzazione angolo filari su richiesta, esportazione PDF Piano di Squadro & Preventivo.

3. **Base Dati Materiali & Costi Modificabile (`Gestione → Materiali & Costi`)**
   - Tabella `materialiCatalogo` in Dexie v4 con 26 materiali medi nazionali (barbatelle, piantoni, pali zincati/castagno/cemento, fili, cavi, tutori, shelter, ala gocciolante, microjet, reti antigrandine).
   - Modifica prezzi inline, CRUD completo, adeguamento percentuale massivo, ripristino valori medi nazionali e collegamento diretto al preventivatore CAD e al centro di costo del terreno.

4. **Giornale Lavori, Trattamenti & Raccolti (`Registra`)**
   - Lavori a giornata / mezza giornata / a forfait / ettaro / misto con **Prezziario Unico** personalizzabile e costo gasolio UMA configurabile.
   - Scarico automatico lotti fitofarmaci in magazzino (con ripristino sicuro in caso di annullo/cancellazione), selezione avversità per coltura e mezzo distribuzione.
   - Raccolti con parametri specifici per Vigneto (°Babo, acidità, pH), Uliveto (resa frantoio, costo molitura, classificazione EVO) e Frutteto/Agrumi/Frutta a guscio (calibro, casse/bins, cella frigo).

5. **Difesa & Quaderno di Campagna PAN (`Colture`)**
   - Registro trattamenti conforme ai dati richiesti dal D.Lgs. 150/2012 (PAN) con export PDF/CSV, tempi di carenza per coltura (`carenzaPerColtura`), bilancio Rame metallo (limite 4 kg/ha/anno) ed eventi iCal (`.ics`).

6. **Backup & Ripristino Completo**
   - Esportazione e ripristino JSON completo (incluse `seedMeta` e `materialiCatalogo`) con `ErrorBoundary` di emergenza per salvataggio dati anche in caso di errore UI imprevisto.

---

## Sviluppo, Test e Deploy su Netlify

### Requisiti
- Node.js 18+ e npm

### Comandi Principali
```bash
# Installazione dipendenze
npm install

# Server di sviluppo
npm run dev

# Type-checking TypeScript
npx tsc -b --noEmit

# Linting statico (0 errori e 0 warning)
npm run lint

# Test automatizzati (Vitest + fake-indexeddb)
npm test

# Build di produzione (dist/ con PWA & code splitting)
npm run build

# Anteprima build locale
npx vite preview
```

### Deploy su Netlify
Il repository include [`netlify.toml`](netlify.toml) configurato con:
- Build command `npm run build` e publish directory `dist`
- Fallback SPA `/* -> /index.html` (status `200`) per servire `/` e `/app` su dominio unico
- Header `Cache-Control: no-cache` su `/sw.js`, `/manifest.webmanifest` e `/index.html`, cache `immutable` su `/assets/*` e policy CSP compatibile con Open-Meteo e tile OpenStreetMap/Esri.

---

## Esclusione di Responsabilità (PAN / Fitofarmaci)

Tutti i cataloghi fitosanitari, le dosi e i tempi di carenza hanno valore **puramente gestionale e di autocontrollo**. Prima di ogni intervento l'operatore professionale è obbligato a fare esclusivo riferimento all'etichetta ministeriale del formulato utilizzato.

---

## Licenza

Questo programma è software libero distribuito sotto licenza **GNU Affero General Public License v3.0 o successiva (`AGPL-3.0-or-later`)** — vedi [`LICENSE`](LICENSE) e [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md).
