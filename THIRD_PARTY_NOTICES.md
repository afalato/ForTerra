# Note sui Componenti di Terze Parti e Fonti Dati (Third-Party Notices)

**ForTerra** è distribuito sotto licenza **GNU Affero General Public License v3.0 o successiva (`AGPL-3.0-or-later`)** (vedi file `LICENSE`).

Di seguito sono elencate le librerie software open-source incluse nel bundle applicativo e i servizi dati esterni utilizzati opzionalmente lato client. Tutte le dipendenze JavaScript incluse risultano compatibili con la licenza GNU AGPLv3.

---

## Librerie Software (Runtime & UI)

| Pacchetto | Licenza | Utilizzo |
|---|---|---|
| React & React DOM | MIT | Rendering dell'interfaccia utente |
| Dexie.js & dexie-react-hooks | Apache-2.0 | Database locale IndexedDB offline-first |
| Tailwind CSS | MIT | Utility CSS design system |
| Lucide React | ISC | Iconografia vettoriale SVG |
| Leaflet | BSD-2-Clause | Mappe interattive e progettazione topografica CAD |
| Recharts | MIT | Grafici curva di maturazione e statistiche |
| jsPDF | MIT | Esportazione PDF lato client |
| jsPDF-AutoTable | MIT | Tabelle strutturate per Quaderno di Campagna e Rendiconti PDF |
| PapaParse | MIT | Esportazione dati in formato CSV |
| date-fns | MIT | Formattazione date e calcoli temporali (locale `it`) |
| Vite & vite-plugin-pwa & Workbox | MIT | Build system, Service Worker e supporto PWA |
| Capacitor (`@capacitor/core`, `@capacitor/android`) | MIT | Opzionale packaging Android WebView |
| Vitest, jsdom, fake-indexeddb | MIT / ISC / Apache-2.0 | Suite di test automatizzati in sviluppo |

---

## Fonti Dati & Servizi Esterni (Facoltativi)

- **Open-Meteo (`api.open-meteo.com`, `geocoding-api.open-meteo.com`)** — Licenza dati meteo **CC BY 4.0** (https://open-meteo.com). Utilizzato su richiesta dell'utente per previsioni agronomiche a 7 giorni e ricerca coordinate comunali, con caching locale automatico per consultazione offline.
- **OpenStreetMap (`tile.openstreetmap.org`, Nominatim)** — Dati cartografici **ODbL** (© OpenStreetMap contributors).
- **Esri World Imagery (`server.arcgisonline.com`)** — Immagini satellitari di sfondo nella vista Mappa del progettista impianti (© Esri, Maxar, Earthstar Geographics, and the GIS User Community).
