// SPDX-License-Identifier: AGPL-3.0-or-later
import React, { useState } from 'react';
import {
  ArrowRight,
  ShieldCheck,
  Database,
  Ruler,
  Layers,
  CloudOff,
  FileSpreadsheet,
  Sprout,
  Smartphone,
  Monitor,
  Code2,
  ChevronDown,
  ChevronUp,
  Coins,
  Leaf,
  CheckCircle2,
  Download
} from 'lucide-react';

interface LandingPageProps {
  onApriApp: (targetPath?: string) => void;
}

const MODULI_APP = [
  {
    icon: CheckCircle2,
    titolo: 'Cruscotto "Oggi" & Calcolatore Botte',
    descrizione:
      'Vedi subito semaforo trattabilità meteo, interventi programmati e carenze. Calcola botti piene, mezze botti e dosi per ettaro o ettolitro con zero errori.',
  },
  {
    icon: Ruler,
    titolo: 'Progettista CAD Multi-Coltura & Mappa',
    descrizione:
      'Disegna o modifica il perimetro del campo su griglia CAD o mappa satellitare, escludi strade e tare, ruota i filari a 360° e genera il piano di picchettamento in PDF.',
  },
  {
    icon: Coins,
    titolo: 'Listino Materiali & Costi Modificabile',
    descrizione:
      'Base dati precaricata con prezzi medi nazionali per pali, piante vivaio, fili, reti antigrandine e irrigazione. Modifica i costi in riga, applica aumenti % e calcola la distinta.',
  },
  {
    icon: FileSpreadsheet,
    titolo: 'Giornale Lavori & Rendiconti Conto Terzi',
    descrizione:
      'Registra giornate e mezze giornate con Prezziario Unico configurabile, tariffe a forfait o per ettaro, carburante UMA ed export PDF/CSV con filtri privacy per cliente.',
  },
  {
    icon: ShieldCheck,
    titolo: 'Quaderno di Campagna PAN & Magazzino',
    descrizione:
      'Tracciamento lotti fitofarmaci con scarico automatico, limite Rame metallo 4 kg/ha, blocco raccolta se tempo di carenza non trascorso, promemoria iCal (.ics).',
  },
  {
    icon: Layers,
    titolo: 'Fenologia, Gradi Babo & Bilancio Campo',
    descrizione:
      'Cicli vitali calibrabili per Vite, Olivo, Frutteto, Agrumeto e Frutta a guscio, rilievi GPS di campo, curve °Babo/alcol potenziale e conto economico annuale per terreno.',
  },
];

const COLTURE_SUPPORTATE = [
  {
    nome: 'Vigneto',
    badge: 'Spalliera · Tendone · Quinconce',
    dettagli: 'Guyot, Cordone speronato, Pergola; Gradi Babo, stima alcol potenziale, conferimento cantina.',
  },
  {
    nome: 'Uliveto',
    badge: 'Tradizionale · Intensivo · Superintensivo',
    dettagli: 'Dal vaso policonico classico 6×6 m fino alla siepe meccanizzata 4×1,5 m; resa frantoio e acidità olio.',
  },
  {
    nome: 'Frutteto',
    badge: 'Fusetto / Antigrandine · Vaso Classico',
    dettagli: 'Melo, Pero, Pesco, Albicocco con pali alti in cemento, reti antigrandine e tracking casse/bins e calibro.',
  },
  {
    nome: 'Agrumeto',
    badge: 'Arancio · Limone · Clementine',
    dettagli: 'Sesti dedicati 5×4 m, tutori in legno e kit microjet singoli integrati nella distinta base.',
  },
  {
    nome: 'Frutta a Guscio',
    badge: 'Nocciolo · Mandorlo · Noce',
    dettagli: 'Ciclo fenologico dedicato (fioritura precoce, riempimento seme, deiscenza mallo) e bilanci annuali.',
  },
  {
    nome: 'Kiwi / Actinidia',
    badge: 'Pergola / Tendone con Rete',
    dettagli: 'Struttura portante rinforzata, cavi trasversali ortogonali, quota impollinatori e copertura protettiva.',
  },
];

const FAQ_ITEMS = [
  {
    domanda: 'I miei dati aziendali vengono salvati su un server o sul cloud?',
    risposta:
      'No. ForTerra è un software 100% local-first: tutte le informazioni (terreni, tariffe, listino materiali, lavori, trattamenti e rendiconti) restano esclusivamente nel database IndexedDB del tuo browser o dispositivo. Puoi esportare e ripristinare in ogni momento un backup completo in JSON.',
  },
  {
    domanda: 'Funziona davvero in campagna senza connessione internet?',
    risposta:
      'Sì. Una volta aperta l’app (/app), il Service Worker salva in cache l’intera applicazione. Puoi registrare lavori, trattamenti, raccolti, calcoli CAD e generare PDF anche in modalità aereo. Solo le mappe satellitari live e l’aggiornamento previsioni meteo Open-Meteo usano la rete quando disponibile, salvando l’ultima previsione nella cache locale.',
  },
  {
    domanda: 'Come posso modificare i costi dei materiali per i preventivi d’impianto?',
    risposta:
      'In App → Gestione → Materiali & Costi trovi il catalogo con i prezzi medi nazionali precaricati (barbatelle, piantoni, pali zincati/castagno/cemento, fili, reti antigrandine, ala gocciolante). Puoi cambiare ogni prezzo direttamente in tabella, aggiungere voci personalizzate o applicare un adeguamento percentuale massivo.',
  },
  {
    domanda: 'ForTerra sostituisce il consulente agronomico o l’etichetta dei fitofarmaci?',
    risposta:
      'Assolutamente no. ForTerra è uno strumento gestionale e di autocontrollo (D.Lgs. 150/2012 - PAN). I dati su prodotti, dosi e tempi di carenza sono puramente indicativi a supporto del registro: l’operatore è sempre tenuto a verificare l’etichetta ministeriale autorizzata e i bollettini ufficiali.',
  },
  {
    domanda: 'Posso usarla sia su PC desktop che su smartphone in campo?',
    risposta:
      'Sì. L’interfaccia è progettata mobile-first con barre inferiori comode e tasti ad alta leggibilità per lavorare in campo, ma su desktop espande tabelle ad alta densità, doppia vista CAD/parametri affiancati e esportazioni dirette.',
  },
  {
    domanda: 'Cosa significa che ForTerra è rilasciato con licenza GNU AGPLv3?',
    risposta:
      'Significa che ForTerra è Software Libero: puoi usarlo, studiarlo, modificarlo e installarlo liberamente anche nella tua azienda. Se qualcuno modifica il codice e lo redistribuisce o lo espone come servizio web in rete, è tenuto a condividere le modifiche sotto la stessa licenza AGPLv3.',
  },
];

export const LandingPage: React.FC<LandingPageProps> = ({ onApriApp }) => {
  const [annoCorrente] = useState(() => new Date().getFullYear());
  const [faqAperta, setFaqAperta] = useState<number | null>(0);
  const [guidaPwaTab, setGuidaPwaTab] = useState<'android' | 'ios' | 'desktop'>('android');

  const vaiAdApp = (e: React.MouseEvent, target: string) => {
    e.preventDefault();
    onApriApp(target);
  };

  return (
    <div className="min-h-screen bg-[#F7F6F2] text-[#1C1917] flex flex-col antialiased selection:bg-[#DCFCE7] selection:text-[#166534]">
      {/* HEADER STICKY */}
      <header className="sticky top-0 z-40 bg-[#F7F6F2]/95 backdrop-blur-md border-b border-[#D6D3C9]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <a href="/" className="flex items-center gap-2.5 shrink-0">
            <img src="/favicon.svg" alt="Logo ForTerra" className="w-9 h-9 rounded-xl shadow-xs" />
            <div className="leading-tight">
              <span className="font-extrabold text-lg tracking-tight text-stone-900 block">ForTerra</span>
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#244235] block">
                Offline · AGPLv3
              </span>
            </div>
          </a>

          <nav className="hidden md:flex items-center gap-6 text-xs font-semibold text-stone-700">
            <a href="#funzionalita" className="hover:text-[#244235] transition-colors">
              Funzionalità
            </a>
            <a href="#impianti" className="hover:text-[#244235] transition-colors">
              Impianti &amp; Costi
            </a>
            <a href="#offline" className="hover:text-[#244235] transition-colors">
              Offline &amp; Privacy
            </a>
            <a href="#installa" className="hover:text-[#244235] transition-colors">
              Installa PWA
            </a>
            <a href="#faq" className="hover:text-[#244235] transition-colors">
              FAQ
            </a>
          </nav>

          <div className="flex items-center gap-2">
            <a
              href="/app?mode=demo"
              onClick={(e) => vaiAdApp(e, '/app?mode=demo')}
              className="hidden sm:inline-flex h-9 px-3.5 rounded-lg border border-[#244235]/30 text-[#244235] hover:bg-[#E7EFEA] text-xs font-bold items-center transition-colors"
            >
              Prova Demo
            </a>
            <a
              href="/app"
              onClick={(e) => vaiAdApp(e, '/app')}
              className="h-9 px-4 rounded-lg bg-[#244235] hover:bg-[#1B3328] text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-xs transition-colors"
            >
              <span>Apri l&apos;App</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>
      </header>

      {/* HERO SECTION */}
      <main className="flex-1">
        <section className="max-w-6xl mx-auto px-4 sm:px-6 pt-10 sm:pt-16 pb-12 sm:pb-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
            <div className="lg:col-span-7 space-y-5">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#E7EFEA] border border-[#BFD5C8] text-[#244235] text-xs font-bold">
                <Leaf className="w-3.5 h-3.5" />
                <span>Gestionale Agricolo · Offline-First PWA · GNU AGPLv3</span>
              </div>

              <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-stone-900 leading-[1.12]">
                Dalla progettazione d&apos;impianto al Quaderno di Campagna,{' '}
                <span className="text-[#244235]">direttamente tra i filari.</span>
              </h1>

              <p className="text-sm sm:text-base text-stone-600 leading-relaxed max-w-2xl">
                <strong>ForTerra</strong> unisce registro trattamenti PAN, lavori conto terzi, rilievi GPS, progettista CAD multi-coltura (Vigneto, Uliveto, Frutteto, Agrumeto, Frutta a guscio, Kiwi) e base dati materiali editabile in un&apos;unica app veloce che salva i tuoi dati <strong>esclusivamente sul tuo dispositivo</strong>.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <a
                  href="/app"
                  onClick={(e) => vaiAdApp(e, '/app')}
                  className="h-12 px-6 rounded-xl bg-[#244235] hover:bg-[#1B3328] text-white text-sm font-bold inline-flex items-center gap-2 shadow-md transition-colors"
                >
                  <span>Inizia gratis offline</span>
                  <ArrowRight className="w-4 h-4" />
                </a>

                <a
                  href="/app?mode=demo"
                  onClick={(e) => vaiAdApp(e, '/app?mode=demo')}
                  className="h-12 px-5 rounded-xl bg-white hover:bg-stone-50 border border-[#D6D3C9] text-stone-800 text-sm font-bold inline-flex items-center gap-2 shadow-2xs transition-colors"
                >
                  <Sprout className="w-4 h-4 text-[#244235]" />
                  <span>Esplora con Azienda Demo</span>
                </a>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-2 text-xs">
                <div className="bg-white border border-[#D6D3C9] rounded-lg px-3 py-2 font-semibold text-stone-800 flex items-center gap-1.5">
                  <CloudOff className="w-3.5 h-3.5 text-[#244235] shrink-0" />
                  <span>100% Offline</span>
                </div>
                <div className="bg-white border border-[#D6D3C9] rounded-lg px-3 py-2 font-semibold text-stone-800 flex items-center gap-1.5">
                  <Database className="w-3.5 h-3.5 text-[#244235] shrink-0" />
                  <span>Zero Cloud</span>
                </div>
                <div className="bg-white border border-[#D6D3C9] rounded-lg px-3 py-2 font-semibold text-stone-800 flex items-center gap-1.5">
                  <Code2 className="w-3.5 h-3.5 text-[#244235] shrink-0" />
                  <span>GNU AGPLv3</span>
                </div>
                <div className="bg-white border border-[#D6D3C9] rounded-lg px-3 py-2 font-semibold text-stone-800 flex items-center gap-1.5">
                  <Smartphone className="w-3.5 h-3.5 text-[#244235] shrink-0" />
                  <span>PC &amp; Mobile</span>
                </div>
              </div>
            </div>

            {/* Riquadro Anteprima Tecnica */}
            <div className="lg:col-span-5">
              <div className="bg-white rounded-2xl border border-[#D6D3C9] shadow-lg overflow-hidden">
                <div className="bg-[#244235] text-white px-4 py-3 flex items-center justify-between text-xs font-semibold">
                  <span>ForTerra v2.1 · Campo &amp; CAD</span>
                  <span className="px-2 py-0.5 rounded bg-white/15 text-[10px] font-bold">
                    PWA Local-First
                  </span>
                </div>
                <div className="p-4 sm:p-5 space-y-3 text-xs">
                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="p-3 rounded-xl bg-[#F7F6F2] border border-[#D6D3C9]">
                      <div className="text-[10px] uppercase font-bold text-stone-500">Sesto Multi-Coltura</div>
                      <div className="font-extrabold text-stone-900 text-sm mt-0.5">12 Modelli CAD</div>
                      <div className="text-[11px] text-stone-600 mt-0.5">
                        Spalliera, Tendone, Quinconce, Superintensivo, Fusetto
                      </div>
                    </div>
                    <div className="p-3 rounded-xl bg-[#F7F6F2] border border-[#D6D3C9]">
                      <div className="text-[10px] uppercase font-bold text-stone-500">Preventivi Impianto</div>
                      <div className="font-extrabold text-[#244235] text-sm mt-0.5">26 Voci Materiali</div>
                      <div className="text-[11px] text-stone-600 mt-0.5">
                        Prezzi medi nazionali modificabili in tempo reale
                      </div>
                    </div>
                  </div>

                  <div className="p-3 rounded-xl bg-[#E7EFEA] border border-[#BFD5C8] space-y-1.5">
                    <div className="font-bold text-[#244235] flex items-center justify-between">
                      <span>Sicurezza &amp; Conformità D.Lgs. 150/2012</span>
                      <ShieldCheck className="w-4 h-4 shrink-0" />
                    </div>
                    <ul className="text-[11px] text-stone-700 space-y-1">
                      <li>• Controllo automatico limite Rame metallo 4 kg/ha/anno</li>
                      <li>• Blocco raccolta per tempi di carenza (PHI) per singola coltura</li>
                      <li>• Export PDF Quaderno PAN, Rendiconti e Backup JSON</li>
                    </ul>
                  </div>

                  <a
                    href="/app?mode=demo"
                    onClick={(e) => vaiAdApp(e, '/app?mode=demo')}
                    className="w-full h-10 rounded-lg bg-[#1B3328] hover:bg-[#142A20] text-white font-bold flex items-center justify-center gap-2 transition-colors"
                  >
                    <span>Apri Tenuta Poggio al Sole (Demo)</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </a>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* MODULI OPERATIVI */}
        <section id="funzionalita" className="bg-white border-y border-[#D6D3C9] py-12 sm:py-16">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-8">
            <div className="max-w-2xl space-y-2">
              <h2 className="text-2xl sm:text-3xl font-extrabold text-stone-900 tracking-tight">
                Progettata per il lavoro reale in azienda agricola
              </h2>
              <p className="text-sm text-stone-600">
                Nessun modulo superfluo o menu dispersivo: cinque aree operative integrate che parlano la lingua tecnica dell&apos;agricoltore e del contoterzista.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
              {MODULI_APP.map((mod) => {
                const Icon = mod.icon;
                return (
                  <div
                    key={mod.titolo}
                    className="bg-[#F7F6F2] rounded-xl border border-[#D6D3C9] p-5 space-y-2.5"
                  >
                    <div className="w-9 h-9 rounded-lg bg-[#244235] text-white flex items-center justify-center">
                      <Icon className="w-4.5 h-4.5" />
                    </div>
                    <h3 className="font-bold text-base text-stone-900">{mod.titolo}</h3>
                    <p className="text-xs sm:text-sm text-stone-600 leading-relaxed">
                      {mod.descrizione}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* PROGETTAZIONE MULTI-COLTURA & BASE DATI COSTI */}
        <section id="impianti" className="max-w-6xl mx-auto px-4 sm:px-6 py-12 sm:py-16 space-y-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="max-w-2xl space-y-2">
              <h2 className="text-2xl sm:text-3xl font-extrabold text-stone-900 tracking-tight">
                Nuovi Impianti Multi-Coltura &amp; Listino Materiali
              </h2>
              <p className="text-sm text-stone-600">
                Dalla vite all&apos;uliveto superintensivo, dai frutteti con reti antigrandine fino ad agrumeti, noccioli e kiwi: imposta sesto, escludi strade o tare e invia l&apos;esatto fabbisogno al bilancio del campo.
              </p>
            </div>
            <a
              href="/app"
              onClick={(e) => vaiAdApp(e, '/app')}
              className="text-xs font-bold text-[#244235] hover:underline inline-flex items-center gap-1 shrink-0"
            >
              <span>Prova il Progettista CAD nell&apos;App</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </a>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {COLTURE_SUPPORTATE.map((colt) => (
              <div
                key={colt.nome}
                className="bg-white rounded-xl border border-[#D6D3C9] p-4 sm:p-5 space-y-2 shadow-2xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-bold text-base text-stone-900">{colt.nome}</h3>
                </div>
                <span className="inline-block text-[11px] font-bold px-2 py-0.5 rounded bg-[#E7EFEA] text-[#244235]">
                  {colt.badge}
                </span>
                <p className="text-xs text-stone-600 leading-relaxed">{colt.dettagli}</p>
              </div>
            ))}
          </div>
        </section>

        {/* OFFLINE PRIVACY & INSTALLAZIONE PWA */}
        <section id="offline" className="bg-white border-y border-[#D6D3C9] py-12 sm:py-16">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-2 gap-8">
            <div className="space-y-4">
              <h2 className="text-2xl font-extrabold text-stone-900 tracking-tight">
                Privacy &amp; Controllo Totale dei Dati
              </h2>
              <p className="text-sm text-stone-600 leading-relaxed">
                ForTerra non richiede registrazione, non installa cookie di profilazione né trasmette bilanci aziendali a server esterni. I dati vengono memorizzati localmente sul dispositivo con <strong>IndexedDB</strong>.
              </p>
              <ul className="space-y-2.5 text-xs sm:text-sm text-stone-700">
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#244235] shrink-0 mt-0.5" />
                  <span>
                    <strong>Backup JSON completo:</strong> esporta e ripristina in un clic tutte le tabelle, tariffe e progetti CAD.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#244235] shrink-0 mt-0.5" />
                  <span>
                    <strong>Stampe professionali pronte all&apos;uso:</strong> PDF Quaderno di Campagna PAN, Piano di Squadro CAD ed Estratti Conto Terzi generati 100% lato client.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#244235] shrink-0 mt-0.5" />
                  <span>
                    <strong>Chiamate esterne trasparenti:</strong> solo Open-Meteo (previsioni meteo/geocoding) e mappe OpenStreetMap/Esri quando richieste e in presenza di rete.
                  </span>
                </li>
              </ul>
            </div>

            {/* Guida installazione PWA */}
            <div id="installa" className="bg-[#F7F6F2] rounded-2xl border border-[#D6D3C9] p-5 space-y-4">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <h3 className="font-bold text-base text-stone-900 flex items-center gap-2">
                  <Download className="w-4 h-4 text-[#244235]" />
                  <span>Installa come App (PWA)</span>
                </h3>
                <div className="inline-flex bg-white p-1 rounded-lg border border-[#D6D3C9] text-xs font-bold">
                  <button
                    type="button"
                    onClick={() => setGuidaPwaTab('android')}
                    className={`px-2.5 py-1 rounded cursor-pointer ${
                      guidaPwaTab === 'android' ? 'bg-[#244235] text-white' : 'text-stone-600'
                    }`}
                  >
                    Android
                  </button>
                  <button
                    type="button"
                    onClick={() => setGuidaPwaTab('ios')}
                    className={`px-2.5 py-1 rounded cursor-pointer ${
                      guidaPwaTab === 'ios' ? 'bg-[#244235] text-white' : 'text-stone-600'
                    }`}
                  >
                    iPhone / iPad
                  </button>
                  <button
                    type="button"
                    onClick={() => setGuidaPwaTab('desktop')}
                    className={`px-2.5 py-1 rounded cursor-pointer ${
                      guidaPwaTab === 'desktop' ? 'bg-[#244235] text-white' : 'text-stone-600'
                    }`}
                  >
                    PC
                  </button>
                </div>
              </div>

              {guidaPwaTab === 'android' && (
                <ol className="text-xs sm:text-sm text-stone-700 space-y-2 list-decimal pl-5 leading-relaxed">
                  <li>Apri <strong>/app</strong> in Google Chrome sul tuo smartphone Android.</li>
                  <li>Tocca il menu <strong>⋮</strong> in alto a destra e seleziona <strong>Installa app</strong> (o <em>Aggiungi a schermata Home</em>).</li>
                  <li>Avvia ForTerra dalla schermata Home: funzionerà a tutto schermo anche offline in campo.</li>
                </ol>
              )}

              {guidaPwaTab === 'ios' && (
                <ol className="text-xs sm:text-sm text-stone-700 space-y-2 list-decimal pl-5 leading-relaxed">
                  <li>Apri <strong>/app</strong> in <strong>Safari</strong> su iPhone o iPad.</li>
                  <li>Tocca l&apos;icona <strong>Condividi</strong> in basso (quadrato con freccia verso l&apos;alto).</li>
                  <li>Scorri e tocca <strong>Aggiungi alla schermata Home</strong>, quindi conferma.</li>
                </ol>
              )}

              {guidaPwaTab === 'desktop' && (
                <ol className="text-xs sm:text-sm text-stone-700 space-y-2 list-decimal pl-5 leading-relaxed">
                  <li>Apri <strong>/app</strong> su Chrome, Edge o Brave su Windows, macOS o Linux.</li>
                  <li>Clicca sull&apos;icona <strong>Installa ForTerra</strong> nella barra degli indirizzi in alto a destra.</li>
                  <li>L&apos;app avrà una finestra dedicata veloce con aggiornamento automatico.</li>
                </ol>
              )}

              <div className="pt-1 flex items-center gap-2 text-xs text-stone-600">
                <Monitor className="w-4 h-4 text-[#244235] shrink-0" />
                <span>Suggerimento: esegui periodicamente un backup JSON da Gestione → Azienda.</span>
              </div>
            </div>
          </div>
        </section>

        {/* OPEN SOURCE AGPLv3 & DISCLAIMER NORMATIVO */}
        <section className="max-w-6xl mx-auto px-4 sm:px-6 py-12 space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="bg-white rounded-xl border border-[#D6D3C9] p-5 space-y-2.5">
              <div className="flex items-center gap-2 text-[#244235] font-bold text-sm">
                <Code2 className="w-4 h-4" />
                <span>Software Libero GNU AGPLv3</span>
              </div>
              <p className="text-xs sm:text-sm text-stone-600 leading-relaxed">
                ForTerra è distribuito con licenza <strong>GNU Affero General Public License v3.0 (AGPL-3.0-or-later)</strong>. Chiunque può utilizzare l&apos;applicazione gratuitamente, ispezionare il codice sorgente ed eseguire istanze private o comunitarie garantendo le stesse libertà agli utilizzatori in rete.
              </p>
            </div>

            <div className="bg-amber-50/90 rounded-xl border border-amber-300 p-5 space-y-2.5">
              <div className="flex items-center gap-2 text-amber-900 font-bold text-sm">
                <ShieldCheck className="w-4 h-4" />
                <span>Avviso Fitosanitario &amp; PAN (D.Lgs. 150/2012)</span>
              </div>
              <p className="text-xs sm:text-sm text-amber-950/90 leading-relaxed">
                I cataloghi prodotti, dosi, avversità, tempi di carenza e cicli hanno esclusiva funzione di registro aziendale e autocontrollo: <strong>non costituiscono prescrizioni agronomiche</strong>. L&apos;utilizzatore professionale è tenuto a rispettare l&apos;etichetta ministeriale del formulato impiegato.
              </p>
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className="max-w-4xl mx-auto px-4 sm:px-6 pb-16 space-y-5">
          <h2 className="text-2xl font-extrabold text-stone-900 tracking-tight text-center">
            Domande Frequenti
          </h2>
          <div className="space-y-2.5">
            {FAQ_ITEMS.map((item, idx) => {
              const aperta = faqAperta === idx;
              return (
                <div
                  key={item.domanda}
                  className="bg-white rounded-xl border border-[#D6D3C9] overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => setFaqAperta(aperta ? null : idx)}
                    className="w-full px-4 py-3.5 text-left flex items-center justify-between gap-3 font-bold text-xs sm:text-sm text-stone-900 hover:bg-stone-50 cursor-pointer"
                  >
                    <span>{item.domanda}</span>
                    {aperta ? (
                      <ChevronUp className="w-4 h-4 text-stone-500 shrink-0" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-stone-500 shrink-0" />
                    )}
                  </button>
                  {aperta && (
                    <div className="px-4 pb-4 text-xs sm:text-sm text-stone-600 leading-relaxed border-t border-stone-100 pt-2.5">
                      {item.risposta}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      </main>

      {/* FOOTER */}
      <footer className="bg-[#1B3328] text-stone-200 py-8 px-4 sm:px-6 border-t border-[#142A20]">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs">
          <div className="space-y-1">
            <div className="font-bold text-white text-sm">
              ForTerra v2.1 · Copyright © {annoCorrente} Contributori ForTerra
            </div>
            <div className="text-stone-300/90">
              Licenza GNU AGPLv3 (<code>AGPL-3.0-or-later</code>) · Dati meteo Open-Meteo (CC BY 4.0) · Mappe OSM &amp; Esri
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <a
              href="/app"
              onClick={(e) => vaiAdApp(e, '/app')}
              className="px-4 py-2 rounded-lg bg-white text-[#1B3328] font-bold hover:bg-stone-100 transition-colors"
            >
              Apri App (/app)
            </a>
            <a
              href="/app?mode=demo"
              onClick={(e) => vaiAdApp(e, '/app?mode=demo')}
              className="px-4 py-2 rounded-lg border border-white/25 text-white font-semibold hover:bg-white/10 transition-colors"
            >
              Azienda Demo
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
};
