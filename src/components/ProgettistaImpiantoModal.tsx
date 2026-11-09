import React, { useState, useEffect, useRef, useMemo } from 'react';
import L from 'leaflet';
import {
  X,
  Sparkles,
  Ruler,
  Compass,
  FileDown,
  Trash2,
  Plus,
  RotateCw,
  Coins,
  Footprints
} from 'lucide-react';
import {
  CoordinatePunto,
  OstacoloEscluso,
  ProgettoImpiantoTerreno,
  TipoFormaImpianto
} from '../domain/types';
import {
  calcolaProgettoImpianto,
  trovaOrientamentiOttimali,
  wgs84ToMetri,
  metriToWgs84,
  calcolaAreaPoligonoM2,
  calcolaPerimetroM,
  calcolaCentroide,
  InputCalcoloImpianto
} from '../domain/progettazioneImpianto';
import { generaPdfProgettoImpianto } from '../export/pdf';
import { useToast } from './Toast';

export interface ProgettistaImpiantoModalProps {
  isOpen: boolean;
  onClose: () => void;
  terrenoNome?: string;
  latIniziale?: number;
  lngIniziale?: number;
  progettoIniziale?: ProgettoImpiantoTerreno;
  onSalvaProgetto: (progetto: ProgettoImpiantoTerreno, creaSpeseMateriali: boolean) => void;
}

export const ProgettistaImpiantoModal: React.FC<ProgettistaImpiantoModalProps> = ({
  isOpen,
  onClose,
  terrenoNome,
  latIniziale = 40.85,
  lngIniziale = 14.26,
  progettoIniziale,
  onSalvaProgetto
}) => {
  const { mostraToast } = useToast();

  // Tab di visualizzazione primaria
  const [modalitaVista, setModalitaVista] = useState<'cad' | 'mappa'>('cad');

  // Parametri di progetto
  const [tipoForma, setTipoForma] = useState<TipoFormaImpianto>(progettoIniziale?.tipoForma || 'filare');
  const [distanzaInterfilaM, setDistanzaInterfilaM] = useState<number>(progettoIniziale?.distanzaInterfilaM || 2.4);
  const [distanzaFilaM, setDistanzaFilaM] = useState<number>(progettoIniziale?.distanzaFilaM || 0.9);
  const [ceppiPerPosta, setCeppiPerPosta] = useState<number>(progettoIniziale?.ceppiPerPosta || 1);
  const [distanzaPaliIntermediM, setDistanzaPaliIntermediM] = useState<number>(progettoIniziale?.distanzaPaliIntermediM || 5.0);
  const [coppieFiliContenimento, setCoppieFiliContenimento] = useState<number>(progettoIniziale?.coppieFiliContenimento || 2);
  const [angoloGradi, setAngoloGradi] = useState<number>(progettoIniziale?.angoloGradi || 0);
  const [capezzagnaTestataM, setCapezzagnaTestataM] = useState<number>(progettoIniziale?.capezzagnaTestataM || 4.5);
  const [capezzagnaLateraleM, setCapezzagnaLateraleM] = useState<number>(progettoIniziale?.capezzagnaLateraleM || 1.5);
  const [scartoVitiPct, setScartoVitiPct] = useState<number>(progettoIniziale?.scartoVitiPercentuale || 3);

  // Perimetro (coordinate metriche con lat/lng opzionali)
  const defaultVertici: CoordinatePunto[] = useMemo(() => {
    if (progettoIniziale?.verticiPerimetro && progettoIniziale.verticiPerimetro.length >= 3) {
      return progettoIniziale.verticiPerimetro;
    }
    // Default 100m x 80m quadrilatero
    return [
      { x: 0, y: 0, ...metriToWgs84(0, 0, latIniziale, lngIniziale) },
      { x: 100, y: 0, ...metriToWgs84(100, 0, latIniziale, lngIniziale) },
      { x: 95, y: 80, ...metriToWgs84(95, 80, latIniziale, lngIniziale) },
      { x: 10, y: 80, ...metriToWgs84(10, 80, latIniziale, lngIniziale) }
    ];
  }, [progettoIniziale, latIniziale, lngIniziale]);

  const [vertici, setVertici] = useState<CoordinatePunto[]>(defaultVertici);
  const [ostacoli, setOstacoli] = useState<OstacoloEscluso[]>(progettoIniziale?.ostacoli || []);

  // Modalità aggiunta ostacoli
  const [modalitaAggiunta, setModalitaAggiunta] = useState<'nessuna' | 'vertice_perimetro' | 'strada' | 'rudere'>('nessuna');
  const [ostacoloInCorso, setOstacoloInCorso] = useState<CoordinatePunto[]>([]);

  // Scheda pannello destro
  const [tabDettaglio, setTabDettaglio] = useState<'parametri' | 'squadro' | 'materiali' | 'ottimizzatore'>('parametri');

  // Mappa Leaflet refs
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const markersRef = useRef<L.Marker[]>([]);
  const polygonLayerRef = useRef<L.Polygon | null>(null);
  const filariLayerGroupRef = useRef<L.LayerGroup | null>(null);

  // Calcolo dinamico reattivo
  const progettoCalcolato = useMemo(() => {
    if (vertici.length < 3) return null;
    const input: InputCalcoloImpianto = {
      verticiPerimetro: vertici,
      ostacoli,
      tipoForma,
      distanzaInterfilaM,
      distanzaFilaM,
      ceppiPerPosta,
      distanzaPaliIntermediM,
      coppieFiliContenimento,
      angoloGradi,
      capezzagnaTestataM,
      capezzagnaLateraleM,
      scartoVitiPercentuale: scartoVitiPct
    };
    return calcolaProgettoImpianto(input);
  }, [
    vertici,
    ostacoli,
    tipoForma,
    distanzaInterfilaM,
    distanzaFilaM,
    ceppiPerPosta,
    distanzaPaliIntermediM,
    coppieFiliContenimento,
    angoloGradi,
    capezzagnaTestataM,
    capezzagnaLateraleM,
    scartoVitiPct
  ]);

  // Proposte auto-ottimizzatore
  const proposteOrientamento = useMemo(() => {
    if (vertici.length < 3) return [];
    return trovaOrientamentiOttimali({
      verticiPerimetro: vertici,
      ostacoli,
      tipoForma,
      distanzaInterfilaM,
      distanzaFilaM,
      ceppiPerPosta,
      distanzaPaliIntermediM,
      coppieFiliContenimento,
      capezzagnaTestataM,
      capezzagnaLateraleM,
      scartoVitiPercentuale: scartoVitiPct
    });
  }, [vertici, ostacoli, tipoForma, distanzaInterfilaM, distanzaFilaM, ceppiPerPosta, distanzaPaliIntermediM, coppieFiliContenimento, capezzagnaTestataM, capezzagnaLateraleM, scartoVitiPct]);

  // Gestione Mappa Leaflet (quando attiva)
  useEffect(() => {
    if (!isOpen || modalitaVista !== 'mappa') {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
      return;
    }

    const timer = setTimeout(() => {
      if (!mapContainerRef.current || mapInstanceRef.current) return;

      const map = L.map(mapContainerRef.current, {
        center: [latIniziale, lngIniziale],
        zoom: 17,
        zoomControl: true
      });

      // Layer 1: OpenStreetMap Standard
      const osm = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '&copy; OpenStreetMap'
      });

      // Layer 2: ESRI World Imagery (Satellite gratuito ad alta risoluzione)
      const satellite = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
        maxZoom: 19,
        attribution: '&copy; ESRI World Imagery'
      });

      // Layer 3: Catasto Agenzia delle Entrate (WMS Ufficiale Italiano Free)
      const wmsCatasto = L.tileLayer.wms('https://wms.cartografia.agenziaentrate.gov.it/inspire/wms/ows01.php', {
        layers: 'CP.CadastralParcel,vestizioni',
        format: 'image/png',
        transparent: true,
        version: '1.3.0',
        attribution: '&copy; Agenzia delle Entrate'
      });

      satellite.addTo(map);

      const baseMaps = {
        '🛰️ Satellitare ESRI': satellite,
        '🗺️ Stradale OSM': osm
      };
      const overlayMaps = {
        '📜 Confini Catastali (AdE)': wmsCatasto
      };
      L.control.layers(baseMaps, overlayMaps, { position: 'topright' }).addTo(map);

      filariLayerGroupRef.current = L.layerGroup().addTo(map);

      mapInstanceRef.current = map;

      // Evento click su mappa per aggiungere vertice o ostacolo
      map.on('click', (e: L.LeafletMouseEvent) => {
        const nLat = Number(e.latlng.lat.toFixed(6));
        const nLng = Number(e.latlng.lng.toFixed(6));
        const m = wgs84ToMetri(nLat, nLng, latIniziale, lngIniziale);
        const pt: CoordinatePunto = { x: m.x, y: m.y, lat: nLat, lng: nLng };

        if (modalitaAggiunta === 'vertice_perimetro') {
          setVertici((prev) => [...prev, pt]);
        } else if (modalitaAggiunta === 'strada' || modalitaAggiunta === 'rudere') {
          setOstacoloInCorso((prev) => [...prev, pt]);
        }
      });
    }, 100);

    return () => {
      clearTimeout(timer);
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
    };
  }, [isOpen, modalitaVista, latIniziale, lngIniziale, modalitaAggiunta]);

  // Aggiorna layer vettoriali sulla mappa Leaflet
  useEffect(() => {
    if (!mapInstanceRef.current || modalitaVista !== 'mappa') return;

    // Pulisci vecchi markers e layer
    markersRef.current.forEach((m) => m.remove());
    markersRef.current = [];
    if (polygonLayerRef.current) polygonLayerRef.current.remove();
    if (filariLayerGroupRef.current) filariLayerGroupRef.current.clearLayers();

    const latLngs = vertici.map((v) => {
      const w = metriToWgs84(v.x, v.y, latIniziale, lngIniziale);
      return [w.lat, w.lng] as [number, number];
    });

    if (latLngs.length >= 3) {
      polygonLayerRef.current = L.polygon(latLngs, {
        color: '#244235',
        weight: 3,
        fillColor: '#244235',
        fillOpacity: 0.15
      }).addTo(mapInstanceRef.current);

      mapInstanceRef.current.fitBounds(polygonLayerRef.current.getBounds(), { padding: [25, 25] });
    }

    // Aggiungi markers trascinabili per ciascun vertice
    vertici.forEach((v, idx) => {
      const w = metriToWgs84(v.x, v.y, latIniziale, lngIniziale);
      const m = L.marker([w.lat, w.lng], {
        draggable: true,
        icon: L.divIcon({
          className: 'custom-cad-vertex',
          html: `<div style="background-color:#244235; border:2px solid #ffffff; width:18px; height:18px; border-radius:50%; box-shadow:0 2px 6px rgba(0,0,0,0.3); display:flex; align-items:center; justify-content:center; color:#fff; font-size:9px; font-weight:bold;">${idx + 1}</div>`,
          iconSize: [18, 18],
          iconAnchor: [9, 9]
        })
      }).addTo(mapInstanceRef.current!);

      m.on('dragend', () => {
        const pos = m.getLatLng();
        const met = wgs84ToMetri(pos.lat, pos.lng, latIniziale, lngIniziale);
        setVertici((prev) => {
          const next = [...prev];
          next[idx] = { x: met.x, y: met.y, lat: pos.lat, lng: pos.lng };
          return next;
        });
      });

      markersRef.current.push(m);
    });

    // Disegna filari calcolati sulla mappa
    if (progettoCalcolato && filariLayerGroupRef.current) {
      progettoCalcolato.filariDettaglio.forEach((f) => {
        const w1 = metriToWgs84(f.p1.x, f.p1.y, latIniziale, lngIniziale);
        const w2 = metriToWgs84(f.p2.x, f.p2.y, latIniziale, lngIniziale);
        L.polyline([[w1.lat, w1.lng], [w2.lat, w2.lng]], {
          color: '#881337', // Vinaccia
          weight: 2,
          opacity: 0.8
        }).addTo(filariLayerGroupRef.current!);
      });
    }
  }, [vertici, modalitaVista, latIniziale, lngIniziale, progettoCalcolato]);

  if (!isOpen) return null;

  // Calcolo quote e proporzioni per Canvas 2D
  const bbox = vertici.reduce(
    (acc, v) => ({
      minX: Math.min(acc.minX, v.x),
      maxX: Math.max(acc.maxX, v.x),
      minY: Math.min(acc.minY, v.y),
      maxY: Math.max(acc.maxY, v.y)
    }),
    { minX: Infinity, maxX: -Infinity, minY: Infinity, maxY: -Infinity }
  );

  const wTotal = Math.max(20, bbox.maxX - bbox.minX);
  const hTotal = Math.max(20, bbox.maxY - bbox.minY);
  const paddingM = 15;
  const viewBoxStr = `${bbox.minX - paddingM} ${bbox.minY - paddingM} ${wTotal + paddingM * 2} ${hTotal + paddingM * 2}`;

  const handleAcquisisciGps = () => {
    if (!navigator.geolocation) {
      mostraToast({ messaggio: 'Geolocalizzazione non supportata su questo browser', tipo: 'warning' });
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const nLat = Number(pos.coords.latitude.toFixed(6));
        const nLng = Number(pos.coords.longitude.toFixed(6));
        const met = wgs84ToMetri(nLat, nLng, latIniziale, lngIniziale);
        setVertici((prev) => [...prev, { x: met.x, y: met.y, lat: nLat, lng: nLng }]);
        mostraToast({ messaggio: `Vertice aggiunto da GPS (±${Math.round(pos.coords.accuracy)}m)`, tipo: 'success' });
      },
      (err) => {
        mostraToast({ messaggio: 'Errore rilevamento GPS: ' + err.message, tipo: 'error' });
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const handleSalva = (creaSpese: boolean) => {
    if (!progettoCalcolato) {
      mostraToast({ messaggio: 'Definisci almeno 3 vertici per chiudere il poligono', tipo: 'warning' });
      return;
    }
    onSalvaProgetto(progettoCalcolato, creaSpese);
    mostraToast({
      messaggio: creaSpese
        ? 'Impianto e Distinta Materiali salvati nel centro di costo del terreno!'
        : 'Geometria impianto salvata con successo!',
      tipo: 'success'
    });
    onClose();
  };

  const scaricaPdfSquadro = () => {
    if (!progettoCalcolato) return;
    generaPdfProgettoImpianto({
      aziendaNome: 'ForTerra',
      nomeProgetto: terrenoNome ? `Impianto ${terrenoNome}` : 'Nuovo Impianto Vigneto',
      nomeTerreno: terrenoNome,
      data: new Date().toISOString(),
      tipoForma,
      superficieLordaHa: progettoCalcolato.superficieLordaHa,
      superficieNettaVitataHa: progettoCalcolato.superficieNettaVitataHa,
      superficieOstacoliHa: progettoCalcolato.superficieOstacoliHa,
      perimetroTotaleM: progettoCalcolato.perimetroTotaleM,
      distanzaInterfilaM,
      distanzaFilaM,
      angoloGradi,
      numeroFilariTotali: progettoCalcolato.numeroFilariTotali,
      numeroVitiTotali: progettoCalcolato.numeroVitiTotali,
      vitiTotaliConScarto: progettoCalcolato.vitiTotaliConScarto,
      scartoVitiPercentuale: scartoVitiPct,
      numeroPaliTestata: progettoCalcolato.numeroPaliTestata,
      numeroPaliIntermedi: progettoCalcolato.numeroPaliIntermedi,
      numeroAncoraggi: progettoCalcolato.numeroAncoraggi,
      metriLineariFilariTotali: progettoCalcolato.metriLineariFilariTotali,
      metriFiloTotali: progettoCalcolato.metriFiloTotali,
      kgFiloStimati: progettoCalcolato.kgFiloStimati,
      metriAlaGocciolanteTotali: progettoCalcolato.metriAlaGocciolanteTotali,
      costoTotaleStimatoEuro: progettoCalcolato.costoTotaleStimatoEuro,
      filariDettaglio: progettoCalcolato.filariDettaglio.map((f) => ({
        numero: f.filareNumero,
        sub: f.subIndice,
        lunghezzaM: f.lunghezzaM,
        numeroViti: f.numeroViti,
        numeroPaliIntermedi: f.numeroPaliIntermedi
      }))
    });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-[70] flex items-center justify-center p-2 sm:p-4 bg-stone-900/70 backdrop-blur-xs animate-fade-in"
    >
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-7xl h-[94vh] flex flex-col overflow-hidden border border-stone-200">
        {/* Intestazione Barra Superiore */}
        <div className="px-5 py-3 border-b border-stone-200 bg-stone-50 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#244235] text-white flex items-center justify-center shadow-xs">
              <Ruler className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold text-stone-900">
                  CAD Agronomico & Calcolatore Viti
                </h3>
                <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-[#DCFCE7] text-[#166534]">
                  Poligono N Lati
                </span>
              </div>
              <p className="text-xs text-stone-500">
                {terrenoNome ? `Progettazione per "${terrenoNome}"` : 'Simulatore geometrico nuovo impianto da campo'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Toggle Vista: CAD 2D vs Mappa Satellitare */}
            <div className="flex items-center bg-stone-200/80 p-0.5 rounded-lg text-xs font-semibold">
              <button
                type="button"
                onClick={() => setModalitaVista('cad')}
                className={`px-3 py-1.5 rounded-md transition-colors ${
                  modalitaVista === 'cad' ? 'bg-white text-stone-900 shadow-xs' : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                📐 Griglia CAD 2D
              </button>
              <button
                type="button"
                onClick={() => setModalitaVista('mappa')}
                className={`px-3 py-1.5 rounded-md transition-colors ${
                  modalitaVista === 'mappa' ? 'bg-white text-stone-900 shadow-xs' : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                🛰️ Mappa & Catasto
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="w-9 h-9 rounded-lg hover:bg-stone-200 text-stone-500 hover:text-stone-800 flex items-center justify-center cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Corpo Centrale: Area Disegno (Sinistra) + Pannello Controlli (Destra) */}
        <div className="flex-1 flex flex-col lg:flex-row overflow-hidden">
          {/* AREA GRAFICA (CAD o Mappa) */}
          <div className="flex-1 relative bg-stone-100 flex flex-col overflow-hidden min-h-[350px]">
            {/* Barra strumenti di disegno veloce */}
            <div className="absolute top-3 left-3 z-30 flex items-center gap-1.5 bg-white/95 backdrop-blur-xs p-1 rounded-xl shadow-md border border-stone-200 text-xs font-medium">
              <button
                type="button"
                onClick={handleAcquisisciGps}
                className="px-2.5 py-1.5 rounded-lg hover:bg-stone-100 text-[#244235] font-semibold flex items-center gap-1.5 cursor-pointer"
                title="Aggiungi vertice dove ti trovi adesso con il telefono"
              >
                <Footprints className="w-3.5 h-3.5" />
                <span>+ Vertice GPS</span>
              </button>

              <div className="w-px h-4 bg-stone-200 my-auto" />

              <button
                type="button"
                onClick={() => {
                  // Aggiunge un vertice offset
                  const last = vertici[vertici.length - 1] || { x: 0, y: 0 };
                  setVertici((prev) => [...prev, { x: last.x + 20, y: last.y + 10 }]);
                }}
                className="px-2.5 py-1.5 rounded-lg hover:bg-stone-100 text-stone-700 flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Aggiungi Vertice</span>
              </button>

              <button
                type="button"
                disabled={vertici.length <= 3}
                onClick={() => setVertici((prev) => prev.slice(0, -1))}
                className="px-2.5 py-1.5 rounded-lg hover:bg-stone-100 text-rose-700 disabled:opacity-30 flex items-center gap-1 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Rimuovi Ultimo</span>
              </button>
            </div>

            {/* Badge Indicatori Chiave Fluttuanti */}
            {progettoCalcolato && (
              <div className="absolute bottom-3 left-3 z-30 flex flex-wrap items-center gap-2 bg-white/95 backdrop-blur-xs px-3 py-2 rounded-xl shadow-md border border-stone-200 text-xs">
                <span className="font-bold text-[#244235]">
                  🌿 {progettoCalcolato.numeroVitiTotali.toLocaleString('it-IT')} viti
                </span>
                <span className="text-stone-300">•</span>
                <span className="text-stone-700 font-semibold">
                  {progettoCalcolato.numeroFilariTotali} filari ({progettoCalcolato.metriLineariFilariTotali} m)
                </span>
                <span className="text-stone-300">•</span>
                <span className="text-stone-600">
                  {progettoCalcolato.superficieNettaVitataHa} ha netti
                </span>
              </div>
            )}

            {/* Canvas CAD 2D Vettoriale */}
            {modalitaVista === 'cad' ? (
              <div className="flex-1 w-full h-full relative overflow-hidden flex items-center justify-center p-4">
                <svg
                  viewBox={viewBoxStr}
                  className="w-full h-full max-h-[70vh] drop-shadow-sm select-none"
                  style={{ transform: 'scaleY(-1)' }} // Inverte asse Y per orientamento cartesiano classico
                >
                  <defs>
                    <pattern id="cadGrid" width="10" height="10" patternUnits="userSpaceOnUse">
                      <path d="M 10 0 L 0 0 0 10" fill="none" stroke="#E7E5E4" strokeWidth="0.5" />
                    </pattern>
                  </defs>
                  <rect x={bbox.minX - paddingM} y={bbox.minY - paddingM} width={wTotal + paddingM * 2} height={hTotal + paddingM * 2} fill="url(#cadGrid)" />

                  {/* Poligono Perimetro Principale */}
                  {vertici.length >= 3 && (
                    <polygon
                      points={vertici.map((v) => `${v.x},${v.y}`).join(' ')}
                      fill="#244235"
                      fillOpacity="0.08"
                      stroke="#244235"
                      strokeWidth="1.5"
                    />
                  )}

                  {/* Filari Disegnati */}
                  {progettoCalcolato?.filariDettaglio.map((f) => (
                    <g key={f.id}>
                      <line
                        x1={f.p1.x}
                        y1={f.p1.y}
                        x2={f.p2.x}
                        y2={f.p2.y}
                        stroke="#881337"
                        strokeWidth="1.2"
                        strokeDasharray={f.subIndice ? '3,1' : undefined}
                      />
                      {/* Pali di testata */}
                      <circle cx={f.p1.x} cy={f.p1.y} r="1.2" fill="#1C1917" stroke="#FFFFFF" strokeWidth="0.4" />
                      <circle cx={f.p2.x} cy={f.p2.y} r="1.2" fill="#1C1917" stroke="#FFFFFF" strokeWidth="0.4" />
                      {/* Viti lungo il filare */}
                      {f.coordinateViti.map((v, vi) => (
                        <circle key={vi} cx={v.x} cy={v.y} r="0.6" fill="#15803D" />
                      ))}
                    </g>
                  ))}

                  {/* Vertici interattivi con quota lati */}
                  {vertici.map((v, idx) => {
                    const next = vertici[(idx + 1) % vertici.length];
                    const distL = Math.hypot(next.x - v.x, next.y - v.y);
                    const midX = (v.x + next.x) / 2;
                    const midY = (v.y + next.y) / 2;

                    return (
                      <g key={idx}>
                        <circle cx={v.x} cy={v.y} r="2.2" fill="#244235" stroke="#FFFFFF" strokeWidth="0.8" />
                        {/* Etichetta lunghezza lato */}
                        <text
                          x={midX}
                          y={midY}
                          fill="#44403C"
                          fontSize="3"
                          fontWeight="bold"
                          textAnchor="middle"
                          style={{ transform: `scaleY(-1)`, transformOrigin: `${midX}px ${midY}px` }}
                        >
                          {distL.toFixed(1)}m
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </div>
            ) : (
              // Mappa Leaflet
              <div ref={mapContainerRef} className="flex-1 w-full h-full z-10" />
            )}
          </div>

          {/* PANNELLO LATERALE: Parametri, Squadro, Materiali, Ottimizzatore */}
          <div className="w-full lg:w-[420px] bg-white border-t lg:border-t-0 lg:border-l border-stone-200 flex flex-col overflow-hidden shrink-0">
            {/* Tabs pannello */}
            <div className="flex items-center border-b border-stone-200 bg-stone-50 p-1 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setTabDettaglio('parametri')}
                className={`flex-1 py-2 text-center rounded-lg transition-colors ${
                  tabDettaglio === 'parametri' ? 'bg-white text-stone-900 shadow-xs' : 'text-stone-500 hover:text-stone-800'
                }`}
              >
                ⚙️ Sesto & Angolo
              </button>
              <button
                type="button"
                onClick={() => setTabDettaglio('ottimizzatore')}
                className={`flex-1 py-2 text-center rounded-lg transition-colors flex items-center justify-center gap-1 ${
                  tabDettaglio === 'ottimizzatore' ? 'bg-white text-[#166534] shadow-xs' : 'text-stone-500 hover:text-stone-800'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                <span>Ottimizza</span>
              </button>
              <button
                type="button"
                onClick={() => setTabDettaglio('materiali')}
                className={`flex-1 py-2 text-center rounded-lg transition-colors ${
                  tabDettaglio === 'materiali' ? 'bg-white text-stone-900 shadow-xs' : 'text-stone-500 hover:text-stone-800'
                }`}
              >
                📦 Materiali
              </button>
              <button
                type="button"
                onClick={() => setTabDettaglio('squadro')}
                className={`flex-1 py-2 text-center rounded-lg transition-colors ${
                  tabDettaglio === 'squadro' ? 'bg-white text-stone-900 shadow-xs' : 'text-stone-500 hover:text-stone-800'
                }`}
              >
                📋 Filari ({progettoCalcolato?.numeroFilariTotali || 0})
              </button>
            </div>

            {/* Contenuto Schede Scrollabile */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {/* SCHEDA 1: PARAMETRI E SESTO */}
              {tabDettaglio === 'parametri' && (
                <div className="space-y-4 text-xs">
                  <div>
                    <label className="block text-stone-700 font-bold mb-1.5">
                      Sistema di Allevamento
                    </label>
                    <div className="grid grid-cols-3 gap-2">
                      <button
                        type="button"
                        onClick={() => setTipoForma('filare')}
                        className={`p-2.5 rounded-xl border text-center font-semibold cursor-pointer ${
                          tipoForma === 'filare'
                            ? 'border-[#244235] bg-[#DCFCE7]/40 text-[#166534]'
                            : 'border-stone-200 text-stone-600 hover:bg-stone-50'
                        }`}
                      >
                        🍇 A Filare
                        <div className="text-[10px] text-stone-500 font-normal">Guyot / Cordone</div>
                      </button>
                      <button
                        type="button"
                        onClick={() => setTipoForma('tendone')}
                        className={`p-2.5 rounded-xl border text-center font-semibold cursor-pointer ${
                          tipoForma === 'tendone'
                            ? 'border-[#244235] bg-[#DCFCE7]/40 text-[#166534]'
                            : 'border-stone-200 text-stone-600 hover:bg-stone-50'
                        }`}
                      >
                        🏛️ A Tendone
                        <div className="text-[10px] text-stone-500 font-normal">Pergola / Maglia</div>
                      </button>
                      <button
                        type="button"
                        onClick={() => setTipoForma('quinconce')}
                        className={`p-2.5 rounded-xl border text-center font-semibold cursor-pointer ${
                          tipoForma === 'quinconce'
                            ? 'border-[#244235] bg-[#DCFCE7]/40 text-[#166534]'
                            : 'border-stone-200 text-stone-600 hover:bg-stone-50'
                        }`}
                      >
                        🔺 Quinconce
                        <div className="text-[10px] text-stone-500 font-normal">Triangolare</div>
                      </button>
                    </div>
                  </div>

                  {/* Sesto d'impianto */}
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-stone-700 font-bold mb-1">
                        Interfila (m)
                      </label>
                      <input
                        type="number"
                        step="0.05"
                        min="1.0"
                        max="6.0"
                        value={distanzaInterfilaM}
                        onChange={(e) => setDistanzaInterfilaM(parseFloat(e.target.value) || 2.4)}
                        className="w-full h-10 px-3 border border-stone-300 rounded-lg text-sm font-semibold focus:ring-1 focus:ring-[#244235]"
                      />
                      <span className="text-[10px] text-stone-500">Distanza tra le file</span>
                    </div>

                    <div>
                      <label className="block text-stone-700 font-bold mb-1">
                        Sulla Fila (m)
                      </label>
                      <input
                        type="number"
                        step="0.05"
                        min="0.4"
                        max="3.0"
                        value={distanzaFilaM}
                        onChange={(e) => setDistanzaFilaM(parseFloat(e.target.value) || 0.9)}
                        className="w-full h-10 px-3 border border-stone-300 rounded-lg text-sm font-semibold focus:ring-1 focus:ring-[#244235]"
                      />
                      <span className="text-[10px] text-stone-500">Distanza tra i ceppi</span>
                    </div>
                  </div>

                  {/* Slider Orientamento Filari */}
                  <div className="p-3 bg-stone-50 rounded-xl border border-stone-200 space-y-2">
                    <div className="flex items-center justify-between">
                      <label className="text-stone-800 font-bold flex items-center gap-1.5">
                        <Compass className="w-4 h-4 text-[#244235]" />
                        <span>Orientamento Filari: {angoloGradi}°</span>
                      </label>
                      <button
                        type="button"
                        onClick={() => setAngoloGradi((prev) => (prev + 15) % 180)}
                        className="text-[11px] font-semibold text-[#244235] hover:underline flex items-center gap-1 cursor-pointer"
                      >
                        <RotateCw className="w-3 h-3" />
                        <span>+15°</span>
                      </button>
                    </div>

                    <input
                      type="range"
                      min="0"
                      max="179"
                      value={angoloGradi}
                      onChange={(e) => setAngoloGradi(parseInt(e.target.value))}
                      className="w-full accent-[#244235] cursor-pointer"
                    />
                    <div className="flex justify-between text-[10px] text-stone-500 font-mono">
                      <span>0° (Nord-Sud)</span>
                      <span>90° (Est-Ovest)</span>
                      <span>179°</span>
                    </div>
                  </div>

                  {/* Capezzagne e manovre */}
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-stone-700 font-bold mb-1">
                        Capezzagna Testata (m)
                      </label>
                      <input
                        type="number"
                        step="0.5"
                        min="2.0"
                        max="10.0"
                        value={capezzagnaTestataM}
                        onChange={(e) => setCapezzagnaTestataM(parseFloat(e.target.value) || 4.5)}
                        className="w-full h-9 px-3 border border-stone-300 rounded-lg text-xs font-semibold"
                      />
                      <span className="text-[10px] text-stone-500">Svolta trattore</span>
                    </div>

                    <div>
                      <label className="block text-stone-700 font-bold mb-1">
                        Franco Laterale (m)
                      </label>
                      <input
                        type="number"
                        step="0.5"
                        min="0.5"
                        max="5.0"
                        value={capezzagnaLateraleM}
                        onChange={(e) => setCapezzagnaLateraleM(parseFloat(e.target.value) || 1.5)}
                        className="w-full h-9 px-3 border border-stone-300 rounded-lg text-xs font-semibold"
                      />
                      <span className="text-[10px] text-stone-500">Bordi di confine</span>
                    </div>
                  </div>

                  {/* Tabella Lati Editabile */}
                  <div className="pt-2 border-t border-stone-200">
                    <label className="block text-stone-700 font-bold mb-2">
                      Misure Lati Poligono ({vertici.length} vertici)
                    </label>
                    <div className="space-y-1.5 max-h-36 overflow-y-auto font-mono text-xs">
                      {vertici.map((v, i) => {
                        const next = vertici[(i + 1) % vertici.length];
                        const dist = Math.hypot(next.x - v.x, next.y - v.y);
                        return (
                          <div key={i} className="flex items-center justify-between p-1.5 bg-stone-50 rounded-lg border border-stone-200">
                            <span className="text-stone-600 font-semibold">Lato {i + 1} ➔ {((i + 1) % vertici.length) + 1}</span>
                            <span className="font-bold text-stone-900">{dist.toFixed(1)} metri</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {/* SCHEDA 2: AUTO-OTTIMIZZATORE SPECIALE */}
              {tabDettaglio === 'ottimizzatore' && (
                <div className="space-y-3 text-xs">
                  <div className="p-3 bg-amber-50 rounded-xl border border-amber-200 text-amber-900 space-y-1">
                    <div className="font-bold flex items-center gap-1.5">
                      <Sparkles className="w-4 h-4 text-amber-600" />
                      <span>Ottimizzazione Automatica Orientamento</span>
                    </div>
                    <p className="text-[11px] text-amber-800">
                      Simulazione a 360° per calcolare l'inclinazione più efficiente in base a capienza o manovrabilità.
                    </p>
                  </div>

                  <div className="space-y-2">
                    {proposteOrientamento.map((p, idx) => (
                      <div
                        key={idx}
                        className={`p-3 rounded-xl border transition-all ${
                          angoloGradi === p.angoloGradi
                            ? 'border-[#244235] bg-[#DCFCE7]/40 shadow-xs'
                            : 'border-stone-200 bg-white hover:border-stone-300'
                        }`}
                      >
                        <div className="flex items-center justify-between mb-1">
                          <span className="font-bold text-stone-900">{p.etichetta}</span>
                          <button
                            type="button"
                            onClick={() => setAngoloGradi(p.angoloGradi)}
                            className={`px-3 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                              angoloGradi === p.angoloGradi
                                ? 'bg-[#244235] text-white'
                                : 'bg-stone-100 hover:bg-stone-200 text-stone-700'
                            }`}
                          >
                            {angoloGradi === p.angoloGradi ? 'Attivo' : 'Applica'}
                          </button>
                        </div>
                        <p className="text-[11px] text-stone-600">{p.motivo}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* SCHEDA 3: DISTINTA MATERIALI (BOM) & PREVENTIVO */}
              {tabDettaglio === 'materiali' && progettoCalcolato && (
                <div className="space-y-3 text-xs">
                  <div className="p-3 bg-[#244235] text-white rounded-xl shadow-xs space-y-1">
                    <span className="text-[11px] text-emerald-200">Preventivo Stimato Materiali Impianto</span>
                    <div className="text-xl font-black">
                      € {progettoCalcolato.costoTotaleStimatoEuro?.toLocaleString('it-IT', { minimumFractionDigits: 2 })}
                    </div>
                    <span className="text-[10px] text-stone-300">
                      (~€ {Math.round((progettoCalcolato.costoTotaleStimatoEuro || 0) / (progettoCalcolato.superficieNettaVitataHa || 1)).toLocaleString('it-IT')} / ettaro)
                    </span>
                  </div>

                  <div className="divide-y divide-stone-100 border border-stone-200 rounded-xl overflow-hidden bg-white">
                    <div className="p-2.5 flex items-center justify-between">
                      <div>
                        <div className="font-bold text-stone-900">Barbatelle / Viti</div>
                        <div className="text-[10px] text-stone-500">Incluso scarto +{scartoVitiPct}%</div>
                      </div>
                      <span className="font-bold text-stone-900">{progettoCalcolato.vitiTotaliConScarto.toLocaleString('it-IT')} pz</span>
                    </div>

                    <div className="p-2.5 flex items-center justify-between">
                      <div>
                        <div className="font-bold text-stone-900">Pali di Testata</div>
                        <div className="text-[10px] text-stone-500">2 per ciascun filare</div>
                      </div>
                      <span className="font-bold text-stone-900">{progettoCalcolato.numeroPaliTestata} pz</span>
                    </div>

                    <div className="p-2.5 flex items-center justify-between">
                      <div>
                        <div className="font-bold text-stone-900">Pali Intermedi</div>
                        <div className="text-[10px] text-stone-500">Ogni {distanzaPaliIntermediM}m sulla fila</div>
                      </div>
                      <span className="font-bold text-stone-900">{progettoCalcolato.numeroPaliIntermedi} pz</span>
                    </div>

                    <div className="p-2.5 flex items-center justify-between">
                      <div>
                        <div className="font-bold text-stone-900">Ancore / Eliche</div>
                        <div className="text-[10px] text-stone-500">Tirafili alle testate</div>
                      </div>
                      <span className="font-bold text-stone-900">{progettoCalcolato.numeroAncoraggi} pz</span>
                    </div>

                    <div className="p-2.5 flex items-center justify-between">
                      <div>
                        <div className="font-bold text-stone-900">Filo di Ferro Zincato</div>
                        <div className="text-[10px] text-stone-500">{1 + coppieFiliContenimento * 2} fili per filare</div>
                      </div>
                      <span className="font-bold text-stone-900">{progettoCalcolato.metriFiloTotali.toLocaleString('it-IT')} m (~{progettoCalcolato.kgFiloStimati} kg)</span>
                    </div>

                    <div className="p-2.5 flex items-center justify-between">
                      <div>
                        <div className="font-bold text-stone-900">Ala Gocciolante</div>
                        <div className="text-[10px] text-stone-500">Metri lineari filari</div>
                      </div>
                      <span className="font-bold text-stone-900">{progettoCalcolato.metriAlaGocciolanteTotali.toLocaleString('it-IT')} m</span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={scaricaPdfSquadro}
                    className="w-full py-2.5 px-3 rounded-xl border border-stone-300 hover:bg-stone-50 text-stone-800 font-bold flex items-center justify-center gap-2 cursor-pointer shadow-xs"
                  >
                    <FileDown className="w-4 h-4 text-[#244235]" />
                    <span>Scarica PDF Piano di Squadro & Preventivo</span>
                  </button>
                </div>
              )}

              {/* SCHEDA 4: TABELLA FILARI & SQUADRO */}
              {tabDettaglio === 'squadro' && progettoCalcolato && (
                <div className="space-y-2 text-xs">
                  <div className="text-stone-500 text-[11px] mb-2">
                    Picchettamento dal vivo: lunghezza e ceppi per ogni singolo filare.
                  </div>
                  <div className="space-y-1.5 max-h-[50vh] overflow-y-auto">
                    {progettoCalcolato.filariDettaglio.map((f) => (
                      <div
                        key={f.id}
                        className="p-2.5 bg-stone-50 hover:bg-stone-100 rounded-xl border border-stone-200 flex items-center justify-between font-mono"
                      >
                        <div>
                          <div className="font-bold text-stone-900 font-sans">
                            Filare #{f.filareNumero} {f.subIndice ? `(${f.subIndice})` : ''}
                          </div>
                          <div className="text-[10px] text-stone-500 font-sans">
                            {f.numeroPaliIntermedi} pali intermedi • 2 testate
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="font-bold text-[#881337]">{f.lunghezzaM.toFixed(1)} m</div>
                          <div className="text-[10px] text-[#15803D] font-bold">{f.numeroViti} viti</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Barra Inferiore Azioni di Chiusura */}
            <div className="p-3 border-t border-stone-200 bg-stone-50 flex flex-col gap-2 shrink-0">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => handleSalva(false)}
                  className="w-full py-2.5 rounded-xl border border-stone-300 hover:bg-stone-100 text-stone-700 text-xs font-bold cursor-pointer"
                >
                  Salva solo Geometria
                </button>
                <button
                  type="button"
                  onClick={() => handleSalva(true)}
                  className="w-full py-2.5 rounded-xl bg-[#244235] hover:bg-[#1B3328] text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer shadow-xs"
                >
                  <Coins className="w-4 h-4 text-emerald-300" />
                  <span>Invia a Spese Terreno</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
