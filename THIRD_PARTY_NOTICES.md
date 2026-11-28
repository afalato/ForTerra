# Note sui Componenti di Terze Parti e Fonti Dati (Third-Party Notices)

**ForTerra** è distribuito sotto licenza **GNU Affero General Public License v3.0 o successiva (`AGPL-3.0-or-later`)** (vedi file [`LICENSE`](LICENSE)).

Di seguito sono elencati le librerie software open-source, i caratteri tipografici inclusi nel progetto e i servizi esterni interrogati opzionalmente lato client. Tutte le dipendenze incluse risultano compatibili con la licenza GNU AGPLv3.

---

## Librerie Software (Runtime, Serverless & Build)

| Pacchetto | Licenza | Utilizzo |
|---|---|---|
| React & React DOM | MIT | Rendering dell'interfaccia utente |
| Dexie.js & dexie-react-hooks | Apache-2.0 | Database locale IndexedDB offline-first |
| Tailwind CSS (`tailwindcss`, `@tailwindcss/vite`) | MIT | Design system e utility CSS |
| Lucide React (`lucide-react`) | ISC | Iconografia vettoriale SVG |
| Leaflet (`leaflet`) | BSD-2-Clause | Mappe interattive e progettazione topografica CAD |
| Recharts (`recharts`) | MIT | Grafici curve di maturazione e statistiche |
| jsPDF & jsPDF-AutoTable | MIT | Generazione lato client di Quaderno di Campagna, Rendiconti e Piani CAD in PDF |
| PapaParse (`papaparse`) | MIT | Esportazione dati in formato CSV |
| date-fns (`date-fns`) | MIT | Calcoli e formattazione date (locale `it`) |
| Vite, `vite-plugin-pwa` & Workbox | MIT | Build system, precaching e Service Worker offline |
| Capacitor (`@capacitor/core`, `@capacitor/android`, `@capacitor/cli`) | MIT | Packaging opzionale applicazione nativa Android |
| `@netlify/functions` & `@netlify/blobs` | MIT | Funzioni serverless opzionali per contatori aggregati cookieless su Netlify |
| Vitest, jsdom, fake-indexeddb, oxlint | MIT / Apache-2.0 | Test automatizzati e analisi statica in sviluppo |

---

## Caratteri Tipografici Self-Hosted (`public/fonts/`)

- **Fraunces** (Undercase Type — Phaedra Charles & Flavia Zimbardi) — Licenza **SIL Open Font License 1.1 (OFL-1.1)**, ospitato localmente in formato WOFF2 variabile per funzionamento 100% offline e zero richieste verso CDN di terze parti.

---

## Fonti Dati & Servizi Cartografici Esterni (Facoltativi)

- **Open-Meteo (`api.open-meteo.com`, `geocoding-api.open-meteo.com`)** — Dati meteorologici distribuiti sotto licenza **CC BY 4.0** (https://open-meteo.com). Interrogato solo quando il dispositivo è connesso per aggiornare previsioni agronomiche a 7 giorni e ricerca coordinate comunali, con salvataggio in cache locale per la consultazione offline.
- **OpenStreetMap (`tile.openstreetmap.org`, `nominatim.openstreetmap.org`)** — Dati cartografici sotto licenza **ODbL** (© OpenStreetMap contributors).
- **Esri World Imagery (`server.arcgisonline.com`)** — Ortofoto satellitari di sfondo nella vista Mappa del progettista impianti (© Esri, Maxar, Earthstar Geographics, and the GIS User Community).
