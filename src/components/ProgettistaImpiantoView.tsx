// SPDX-License-Identifier: AGPL-3.0-or-later
import React, { useState, useEffect, useRef, useMemo } from 'react';
import L from 'leaflet';
import {
  ArrowLeft,
  Sparkles,
  Ruler,
  Compass,
  FileDown,
  Trash2,
  Plus,
  RotateCw,
  RotateCcw,
  Coins,
  Footprints,
  Settings2,
  Package,
  ListOrdered,
  Crosshair,
  Undo2,
  DraftingCompass
} from 'lucide-react';
import {
  ColturaImpianto,
  CoordinatePunto,
  MaterialeCatalogo,
  OstacoloEscluso,
  ProgettoImpiantoTerreno,
  TipoFormaImpianto
} from '../domain/types';
import {
  PRESET_IMPIANTI,
  getPresetById,
  getDefaultPresetForColtura,
  calcolaProgettoImpianto,
  trovaOrientamentiOttimali,
  wgs84ToMetri,
  metriToWgs84,
  InputCalcoloImpianto
} from '../domain/progettazioneImpianto';
import { useToast } from './toastContext';
import { Modal } from './Modal';
import { ConfirmDialog } from './ConfirmDialog';

export interface ProgettistaImpiantoViewProps {
  terrenoNome?: string;
  colturaIniziale?: string;
  materialiCatalogo?: MaterialeCatalogo[];
  aziendaNome?: string;
  latIniziale?: number;
  lngIniziale?: number;
  progettoIniziale?: ProgettoImpiantoTerreno;
  onSalvaProgetto: (progetto: ProgettoImpiantoTerreno, creaSpeseMateriali: boolean) => void;
  onChiudi: () => void;
}

type PanelTab = 'parametri' | 'ottimizza' | 'materiali' | 'filari';
type MobileTab = 'disegno' | PanelTab;

const COLTURE_CAD_LABELS: { id: ColturaImpianto; label: string }[] = [
  { id: 'vigneto', label: 'Vigneto' },
  { id: 'uliveto', label: 'Uliveto' },
  { id: 'frutteto', label: 'Frutteto' },
  { id: 'agrumeto', label: 'Agrumeto' },
  { id: 'frutta_guscio', label: 'Frutta a guscio' },
  { id: 'actinidia', label: 'Kiwi / Actinidia' },
  { id: 'generico', label: 'Altro impianto' },
];

type ConfermaCadAction =
  | { tipo: 'azzera_tutto' }
  | { tipo: 'elimina_ostacolo'; id: string; nome: string }
  | { tipo: 'elimina_tutti_ostacoli' }
  | null;

export const ProgettistaImpiantoView: React.FC<ProgettistaImpiantoViewProps> = ({
  terrenoNome,
  colturaIniziale,
  materialiCatalogo,
  aziendaNome = 'ForTerra',
  latIniziale = 40.85,
  lngIniziale = 14.26,
  progettoIniziale,
  onSalvaProgetto,
  onChiudi
}) => {
  const { mostraToast } = useToast();

  const initialPreset = useMemo(() => {
    const byId = getPresetById(progettoIniziale?.presetId);
    if (byId) return byId;
    return getDefaultPresetForColtura(progettoIniziale?.colturaImpianto || colturaIniziale);
  }, [progettoIniziale?.presetId, progettoIniziale?.colturaImpianto, colturaIniziale]);

  // Stato unificato tab: su mobile mostra tutte e 5; su desktop mostra Disegno a sx + 4 tab a dx
  const [mobileTab, setMobileTab] = useState<MobileTab>('disegno');
  const activePanelTab: PanelTab = mobileTab === 'disegno' ? 'parametri' : mobileTab;

  // Vista grafica: se online apre subito la Mappa Satellitare (con fallback immediato al CAD 2D offline)
  const [modalitaVista, setModalitaVista] = useState<'cad' | 'mappa'>(() =>
    typeof navigator !== 'undefined' && navigator.onLine ? 'mappa' : 'cad'
  );

  // Parametri coltura, preset e struttura
  const [colturaImpianto, setColturaImpianto] = useState<ColturaImpianto>(
    progettoIniziale?.colturaImpianto || initialPreset.coltura
  );
  const [presetId, setPresetId] = useState<string>(
    progettoIniziale?.presetId || initialPreset.id
  );
  const [tipoForma, setTipoForma] = useState<TipoFormaImpianto>(
    progettoIniziale?.tipoForma || initialPreset.tipoForma
  );
  const [distanzaInterfilaM, setDistanzaInterfilaM] = useState<number>(
    progettoIniziale?.distanzaInterfilaM ?? initialPreset.distanzaInterfilaM
  );
  const [distanzaFilaM, setDistanzaFilaM] = useState<number>(
    progettoIniziale?.distanzaFilaM ?? initialPreset.distanzaFilaM
  );
  const [ceppiPerPosta, setCeppiPerPosta] = useState<number>(
    progettoIniziale?.ceppiPerPosta ?? initialPreset.ceppiPerPosta
  );
  const [distanzaPaliIntermediM, setDistanzaPaliIntermediM] = useState<number>(
    progettoIniziale?.distanzaPaliIntermediM ?? initialPreset.distanzaPaliIntermediM
  );
  const [coppieFiliContenimento, setCoppieFiliContenimento] = useState<number>(
    progettoIniziale?.coppieFiliContenimento ?? initialPreset.coppieFiliContenimento
  );
  const [angoloGradi, setAngoloGradi] = useState<number>(progettoIniziale?.angoloGradi ?? 0);
  const [capezzagnaTestataM, setCapezzagnaTestataM] = useState<number>(
    progettoIniziale?.capezzagnaTestataM ?? initialPreset.capezzagnaTestataM
  );
  const [capezzagnaLateraleM, setCapezzagnaLateraleM] = useState<number>(
    progettoIniziale?.capezzagnaLateraleM ?? initialPreset.capezzagnaLateraleM
  );
  const [scartoVitiPct, setScartoVitiPct] = useState<number>(
    progettoIniziale?.scartoVitiPercentuale ?? 3
  );
  const [magliaX, setMagliaX] = useState<number>(
    progettoIniziale?.magliaX_M ?? initialPreset.magliaX_M ?? 2.5
  );
  const [magliaY, setMagliaY] = useState<number>(
    progettoIniziale?.magliaY_M ?? initialPreset.magliaY_M ?? 2.5
  );

  // Opzioni materiali/strutture ed override prezzi unitari
  const [haPalificazione, setHaPalificazione] = useState<boolean>(
    progettoIniziale?.haPalificazione ?? initialPreset.haPalificazione
  );
  const [haFili, setHaFili] = useState<boolean>(initialPreset.haFili);
  const [haIrrigazione, setHaIrrigazione] = useState<boolean>(
    progettoIniziale?.haIrrigazione ?? initialPreset.haIrrigazioneDefault
  );
  const [haReteAntigrandine, setHaReteAntigrandine] = useState<boolean>(
    progettoIniziale?.haReteAntigrandine ?? initialPreset.haReteAntigrandineDefault
  );
  const [haShelter, setHaShelter] = useState<boolean>(
    progettoIniziale?.haShelter ?? initialPreset.haShelterDefault
  );
  const [prezziOverride, setPrezziOverride] = useState<Record<string, number>>({});
  const [confermaAzione, setConfermaAzione] = useState<ConfermaCadAction>(null);

  const applicaPreset = (targetPresetId: string) => {
    const p = getPresetById(targetPresetId);
    if (!p) return;
    setPresetId(p.id);
    setColturaImpianto(p.coltura);
    setTipoForma(p.tipoForma);
    setDistanzaInterfilaM(p.distanzaInterfilaM);
    setDistanzaFilaM(p.distanzaFilaM);
    setCeppiPerPosta(p.ceppiPerPosta);
    setDistanzaPaliIntermediM(p.distanzaPaliIntermediM);
    setCoppieFiliContenimento(p.coppieFiliContenimento);
    setCapezzagnaTestataM(p.capezzagnaTestataM);
    setCapezzagnaLateraleM(p.capezzagnaLateraleM);
    setMagliaX(p.magliaX_M || p.distanzaInterfilaM);
    setMagliaY(p.magliaY_M || p.distanzaFilaM);
    setHaPalificazione(p.haPalificazione);
    setHaFili(p.haFili);
    setHaIrrigazione(p.haIrrigazioneDefault);
    setHaReteAntigrandine(p.haReteAntigrandineDefault);
    setHaShelter(p.haShelterDefault);
    mostraToast({ messaggio: `Preset applicato: ${p.nome}`, tipo: 'info' });
  };

  // Perimetro di default
  const buildDefaultVertici = (lat: number, lng: number): CoordinatePunto[] => [
    { x: 0, y: 0, ...metriToWgs84(0, 0, lat, lng) },
    { x: 100, y: 0, ...metriToWgs84(100, 0, lat, lng) },
    { x: 95, y: 80, ...metriToWgs84(95, 80, lat, lng) },
    { x: 10, y: 80, ...metriToWgs84(10, 80, lat, lng) }
  ];

  const [vertici, setVertici] = useState<CoordinatePunto[]>(() =>
    progettoIniziale?.verticiPerimetro && progettoIniziale.verticiPerimetro.length >= 3
      ? progettoIniziale.verticiPerimetro
      : buildDefaultVertici(latIniziale, lngIniziale)
  );
  const [ostacoli, setOstacoli] = useState<OstacoloEscluso[]>(progettoIniziale?.ostacoli || []);

  // Gestione tasto "Indietro" stabile con ref (nessun pushState multiplo su re-render)
  const onChiudiRef = useRef(onChiudi);
  useEffect(() => {
    onChiudiRef.current = onChiudi;
  }, [onChiudi]);

  useEffect(() => {
    window.history.pushState({ progettista: true }, '');
    const handlePop = () => {
      onChiudiRef.current();
    };
    window.addEventListener('popstate', handlePop);
    return () => {
      window.removeEventListener('popstate', handlePop);
    };
  }, []);

  const chiudiConHistory = () => {
    if (window.history.state?.progettista) {
      window.history.back();
    } else {
      onChiudiRef.current();
    }
  };

  // Modalità aggiunta interattiva (perimetro o ostacoli)
  const [modalitaAggiunta, setModalitaAggiunta] = useState<'nessuna' | 'vertice_perimetro' | 'strada' | 'rudere'>('nessuna');
  const [ostacoloInCorso, setOstacoloInCorso] = useState<CoordinatePunto[]>([]);

  const modalitaAggiuntaRef = useRef(modalitaAggiunta);
  useEffect(() => {
    modalitaAggiuntaRef.current = modalitaAggiunta;
  }, [modalitaAggiunta]);

  // Mappa Leaflet refs
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const markersRef = useRef<L.Marker[]>([]);
  const polygonLayerRef = useRef<L.Polygon | null>(null);
  const filariLayerGroupRef = useRef<L.LayerGroup | null>(null);
  const ostacoliLayerGroupRef = useRef<L.LayerGroup | null>(null);
  const ostacoloInCorsoLayerGroupRef = useRef<L.LayerGroup | null>(null);
  const centerMoveMarkerRef = useRef<L.Marker | null>(null);
  const boundsFittedRef = useRef<boolean>(false);

  // CAD 2D dragging refs & state
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [draggingVertexIdx, setDraggingVertexIdx] = useState<number | null>(null);
  const [isDraggingPolygonCad, setIsDraggingPolygonCad] = useState(false);
  const didDragRef = useRef<boolean>(false);
  const cadDragStartRef = useRef<{
    startCoord: { x: number; y: number };
    startVertici: CoordinatePunto[];
    startOstacoli: OstacoloEscluso[];
  } | null>(null);

  // State per correzione manuale lunghezze lati
  const [modalModificaLati, setModalModificaLati] = useState(false);
  const [latoSelezionatoIdx, setLatoSelezionatoIdx] = useState<number | null>(null);
  const [nuovaLunghezzaInput, setNuovaLunghezzaInput] = useState<string>('');
  const [modalitaAllungamento, setModalitaAllungamento] = useState<'sposta_secondo' | 'sposta_primo' | 'simmetrico'>('sposta_secondo');

  // State per modale gestione/cancellazione ostacoli e strade
  const [modalGestioneOstacoli, setModalGestioneOstacoli] = useState(false);

  // Counter per forzare il rendering immediato dei layer vettoriali sulla mappa
  const [mapReadyTick, setMapReadyTick] = useState(0);

  // Parametri completi di input per motore di calcolo CAD multi-coltura & BOM
  const inputCalcoloCorrente = useMemo<InputCalcoloImpianto>(
    () => ({
      verticiPerimetro: vertici,
      ostacoli,
      colturaImpianto,
      presetId,
      tipoForma,
      distanzaInterfilaM,
      distanzaFilaM,
      ceppiPerPosta,
      distanzaPaliIntermediM,
      coppieFiliContenimento,
      angoloGradi,
      capezzagnaTestataM,
      capezzagnaLateraleM,
      scartoVitiPercentuale: scartoVitiPct,
      magliaX_M: magliaX,
      magliaY_M: magliaY,
      haPalificazione,
      haFili,
      haIrrigazione,
      haReteAntigrandine,
      haShelter,
      materialiCatalogo,
      prezziOverride,
    }),
    [
      vertici,
      ostacoli,
      colturaImpianto,
      presetId,
      tipoForma,
      distanzaInterfilaM,
      distanzaFilaM,
      ceppiPerPosta,
      distanzaPaliIntermediM,
      coppieFiliContenimento,
      angoloGradi,
      capezzagnaTestataM,
      capezzagnaLateraleM,
      scartoVitiPct,
      magliaX,
      magliaY,
      haPalificazione,
      haFili,
      haIrrigazione,
      haReteAntigrandine,
      haShelter,
      materialiCatalogo,
      prezziOverride,
    ]
  );

  // Calcolo reattivo del progetto impianto
  const progettoCalcolato = useMemo(() => {
    if (vertici.length < 3) return null;
    return calcolaProgettoImpianto(inputCalcoloCorrente);
  }, [vertici.length, inputCalcoloCorrente]);

  // Auto-ottimizzatore lazy: eseguito SOLO quando la scheda Ottimizza è attiva
  const proposteOrientamento = useMemo(() => {
    if (activePanelTab !== 'ottimizza' || vertici.length < 3) return [];
    return trovaOrientamentiOttimali(inputCalcoloCorrente);
  }, [activePanelTab, vertici.length, inputCalcoloCorrente]);

  const handleApplicaAutoOrientamento = () => {
    if (vertici.length < 3) return;
    const ott = trovaOrientamentiOttimali(inputCalcoloCorrente);
    if (ott.length > 0) {
      setAngoloGradi(ott[0].angoloGradi);
      mostraToast({
        messaggio: `Orientamento ottimizzato a ${ott[0].angoloGradi}° (${ott[0].numeroViti} piante)`,
        tipo: 'success',
      });
    }
  };

  // Gestione mappa: preferCanvas abilitato nell'effetto di montaggio Leaflet
  useEffect(() => {
    // Non inizializzare se il container non è ancora disponibile o se la mappa esiste già
    if (!mapContainerRef.current || mapInstanceRef.current) return;

    const timer = setTimeout(() => {
      if (!mapContainerRef.current || mapInstanceRef.current) return;

      const map = L.map(mapContainerRef.current, {
        center: [latIniziale, lngIniziale],
        zoom: 17,
        maxZoom: 22,
        zoomControl: true,
        preferCanvas: true,
      });

      const osm = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxNativeZoom: 19,
        maxZoom: 22,
        attribution: '&copy; OpenStreetMap'
      });

      const satellite = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
        maxNativeZoom: 19,
        maxZoom: 22,
        attribution: '&copy; ESRI World Imagery'
      });

      const wmsCatasto = L.tileLayer.wms('https://wms.cartografia.agenziaentrate.gov.it/inspire/wms/ows01.php', {
        layers: 'CP.CadastralParcel,vestizioni',
        format: 'image/png',
        transparent: true,
        version: '1.3.0',
        maxZoom: 22,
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
      ostacoliLayerGroupRef.current = L.layerGroup().addTo(map);
      ostacoloInCorsoLayerGroupRef.current = L.layerGroup().addTo(map);

      mapInstanceRef.current = map;

      map.on('click', (e: L.LeafletMouseEvent) => {
        const nLat = Number(e.latlng.lat.toFixed(6));
        const nLng = Number(e.latlng.lng.toFixed(6));
        const m = wgs84ToMetri(nLat, nLng, latIniziale, lngIniziale);
        const pt: CoordinatePunto = { x: m.x, y: m.y, lat: nLat, lng: nLng };

        const mode = modalitaAggiuntaRef.current;
        if (mode === 'vertice_perimetro') {
          setVertici((prev) => [...prev, pt]);
        } else if (mode === 'strada' || mode === 'rudere') {
          setOstacoloInCorso((prev) => [...prev, pt]);
        }
      });

      // Assicura dimensioni reali container e notifica il rendering dei vettori (poligono, filari, ostacoli)
      map.invalidateSize();
      setMapReadyTick((t) => t + 1);
    }, 60);

    return () => {
      clearTimeout(timer);
    };
  }, [latIniziale, lngIniziale]);

  // Al passaggio a visualizzazione mappa, aggiorna subito il canvas Leaflet e ridisegna i layer
  useEffect(() => {
    if (modalitaVista === 'mappa' && mapInstanceRef.current) {
      setTimeout(() => {
        if (!mapInstanceRef.current) return;
        mapInstanceRef.current.invalidateSize();
        if (polygonLayerRef.current && !boundsFittedRef.current) {
          mapInstanceRef.current.fitBounds(polygonLayerRef.current.getBounds(), { padding: [30, 30] });
          boundsFittedRef.current = true;
        }
      }, 50);
      setMapReadyTick((t) => t + 1);
    }
  }, [modalitaVista, mobileTab]);

  // Pulizia definitiva mappa allo smontaggio
  useEffect(() => {
    return () => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
    };
  }, []);

  // Aggiornamento layer vettoriali su mappa Leaflet
  useEffect(() => {
    if (!mapInstanceRef.current || modalitaVista !== 'mappa') return;

    markersRef.current.forEach((m) => m.remove());
    markersRef.current = [];
    if (centerMoveMarkerRef.current) {
      centerMoveMarkerRef.current.remove();
      centerMoveMarkerRef.current = null;
    }
    if (polygonLayerRef.current) polygonLayerRef.current.remove();
    if (filariLayerGroupRef.current) filariLayerGroupRef.current.clearLayers();
    if (ostacoliLayerGroupRef.current) ostacoliLayerGroupRef.current.clearLayers();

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

      if (!boundsFittedRef.current) {
        mapInstanceRef.current.fitBounds(polygonLayerRef.current.getBounds(), { padding: [30, 30] });
        boundsFittedRef.current = true;
      }

      // Maniglia centrale (centroide) per traslare l'intero impianto (poligono, strade e tare) sulla mappa
      const avgLat = latLngs.reduce((sum, p) => sum + p[0], 0) / latLngs.length;
      const avgLng = latLngs.reduce((sum, p) => sum + p[1], 0) / latLngs.length;

      let dragStartCenter: L.LatLng | null = null;
      let dragStartVerticiMap: CoordinatePunto[] = [];
      let dragStartOstacoliMap: OstacoloEscluso[] = [];

      const centerM = L.marker([avgLat, avgLng], {
        draggable: true,
        icon: L.divIcon({
          className: 'custom-center-move-marker',
          html: `<div title="Trascina per spostare tutto l'impianto (poligono, strade e tare)" style="background-color:#0284C7; border:2px solid #ffffff; width:30px; height:30px; border-radius:50%; box-shadow:0 3px 8px rgba(0,0,0,0.4); display:flex; align-items:center; justify-content:center; color:#fff; font-size:15px; font-weight:bold; cursor:move;">✥</div>`,
          iconSize: [30, 30],
          iconAnchor: [15, 15]
        })
      }).addTo(mapInstanceRef.current!);

      centerM.on('dragstart', () => {
        dragStartCenter = centerM.getLatLng();
        dragStartVerticiMap = [...vertici];
        dragStartOstacoliMap = JSON.parse(JSON.stringify(ostacoli));
      });

      centerM.on('drag', () => {
        if (!dragStartCenter || !polygonLayerRef.current) return;
        const curPos = centerM.getLatLng();
        const dLat = curPos.lat - dragStartCenter.lat;
        const dLng = curPos.lng - dragStartCenter.lng;
        const movedLatLngs = dragStartVerticiMap.map((v) => {
          const w = metriToWgs84(v.x, v.y, latIniziale, lngIniziale);
          return [w.lat + dLat, w.lng + dLng] as [number, number];
        });
        polygonLayerRef.current.setLatLngs(movedLatLngs);
      });

      centerM.on('dragend', () => {
        if (!dragStartCenter) return;
        const endPos = centerM.getLatLng();
        const dLat = endPos.lat - dragStartCenter.lat;
        const dLng = endPos.lng - dragStartCenter.lng;
        setVertici(
          dragStartVerticiMap.map((v) => {
            const w = metriToWgs84(v.x, v.y, latIniziale, lngIniziale);
            const nLat = w.lat + dLat;
            const nLng = w.lng + dLng;
            const m = wgs84ToMetri(nLat, nLng, latIniziale, lngIniziale);
            return { x: m.x, y: m.y, lat: nLat, lng: nLng };
          })
        );
        setOstacoli(
          dragStartOstacoliMap.map((o) => {
            if (o.tipo === 'rudere_tara' && o.vertici) {
              return {
                ...o,
                vertici: o.vertici.map((pt) => {
                  const w = metriToWgs84(pt.x, pt.y, latIniziale, lngIniziale);
                  const nLat = w.lat + dLat;
                  const nLng = w.lng + dLng;
                  const m = wgs84ToMetri(nLat, nLng, latIniziale, lngIniziale);
                  return { x: m.x, y: m.y, lat: nLat, lng: nLng };
                })
              };
            } else if (o.tipo === 'strada_carraia' && o.lineaGuida) {
              return {
                ...o,
                lineaGuida: o.lineaGuida.map((pt) => {
                  const w = metriToWgs84(pt.x, pt.y, latIniziale, lngIniziale);
                  const nLat = w.lat + dLat;
                  const nLng = w.lng + dLng;
                  const m = wgs84ToMetri(nLat, nLng, latIniziale, lngIniziale);
                  return { x: m.x, y: m.y, lat: nLat, lng: nLng };
                })
              };
            }
            return o;
          })
        );
        dragStartCenter = null;
      });

      centerMoveMarkerRef.current = centerM;
    }

    vertici.forEach((v, idx) => {
      const w = metriToWgs84(v.x, v.y, latIniziale, lngIniziale);
      const m = L.marker([w.lat, w.lng], {
        draggable: true,
        icon: L.divIcon({
          className: 'custom-cad-vertex',
          html: `<div style="background-color:#244235; border:2px solid #ffffff; width:24px; height:24px; border-radius:50%; box-shadow:0 2px 6px rgba(0,0,0,0.35); display:flex; align-items:center; justify-content:center; color:#fff; font-size:10px; font-weight:bold;">${idx + 1}</div>`,
          iconSize: [24, 24],
          iconAnchor: [12, 12]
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

    if (progettoCalcolato && filariLayerGroupRef.current) {
      const mostraSingolePianteMappa = progettoCalcolato.numeroVitiTotali <= 1200;

      if (tipoForma === 'tendone') {
        // --- 1. TENDONE (Maglia ortogonale a pergola con cavi incrociati) ---
        progettoCalcolato.filariDettaglio.forEach((f) => {
          const w1 = metriToWgs84(f.p1.x, f.p1.y, latIniziale, lngIniziale);
          const w2 = metriToWgs84(f.p2.x, f.p2.y, latIniziale, lngIniziale);
          L.polyline([[w1.lat, w1.lng], [w2.lat, w2.lng]], {
            color: '#7C5018',
            weight: 2.5,
            opacity: 0.95
          }).addTo(filariLayerGroupRef.current!);

          if (mostraSingolePianteMappa) {
            f.coordinateViti.forEach((v) => {
              const wv = metriToWgs84(v.x, v.y, latIniziale, lngIniziale);
              L.circleMarker([wv.lat, wv.lng], {
                radius: 2,
                fillColor: '#059669',
                fillOpacity: 1,
                color: '#064E3B',
                weight: 0.5
              }).addTo(filariLayerGroupRef.current!);
            });
          }
        });

        // Cavi trasversali ortogonali (crociere tendone)
        progettoCalcolato.caviTrasversaliTendone?.forEach((c) => {
          const wc1 = metriToWgs84(c.p1.x, c.p1.y, latIniziale, lngIniziale);
          const wc2 = metriToWgs84(c.p2.x, c.p2.y, latIniziale, lngIniziale);
          L.polyline([[wc1.lat, wc1.lng], [wc2.lat, wc2.lng]], {
            color: '#9E6822',
            weight: 1.5,
            dashArray: '5, 5',
            opacity: 0.85
          }).addTo(filariLayerGroupRef.current!);
        });

      } else if (tipoForma === 'quinconce') {
        // --- 2. QUINCONCE (Sesto triangolare sfalsato O(N)) ---
        progettoCalcolato.filariDettaglio.forEach((f) => {
          const w1 = metriToWgs84(f.p1.x, f.p1.y, latIniziale, lngIniziale);
          const w2 = metriToWgs84(f.p2.x, f.p2.y, latIniziale, lngIniziale);
          L.polyline([[w1.lat, w1.lng], [w2.lat, w2.lng]], {
            color: '#0D9488',
            weight: 1.5,
            opacity: 0.75,
            dashArray: '4, 2'
          }).addTo(filariLayerGroupRef.current!);

          if (mostraSingolePianteMappa) {
            f.coordinateViti.forEach((v) => {
              const wv = metriToWgs84(v.x, v.y, latIniziale, lngIniziale);
              L.circleMarker([wv.lat, wv.lng], {
                radius: 3,
                fillColor: '#10B981',
                fillOpacity: 1,
                color: '#064E3B',
                weight: 1
              }).addTo(filariLayerGroupRef.current!);
            });
          }
        });

        if (mostraSingolePianteMappa) {
          const filari = progettoCalcolato.filariDettaglio;
          const maxD = (distanzaInterfilaM + distanzaFilaM) * 1.35;
          const rad = (angoloGradi * Math.PI) / 180;
          const ux = Math.sin(rad);
          const uy = Math.cos(rad);
          const proj = (p: CoordinatePunto) => p.x * ux + p.y * uy;

          for (let i = 0; i < filari.length - 1; i++) {
            const listA = filari[i].coordinateViti;
            const listB = filari[i + 1].coordinateViti;
            let bStart = 0;
            for (const vA of listA) {
              const pA = proj(vA);
              while (bStart < listB.length && proj(listB[bStart]) < pA - maxD) {
                bStart++;
              }
              for (let j = bStart; j < listB.length && proj(listB[j]) <= pA + maxD; j++) {
                const vB = listB[j];
                const d = Math.hypot(vB.x - vA.x, vB.y - vA.y);
                if (d > 0.5 && d < maxD) {
                  const wA = metriToWgs84(vA.x, vA.y, latIniziale, lngIniziale);
                  const wB = metriToWgs84(vB.x, vB.y, latIniziale, lngIniziale);
                  L.polyline([[wA.lat, wA.lng], [wB.lat, wB.lng]], {
                    color: '#10B981',
                    weight: 0.8,
                    opacity: 0.35,
                    dashArray: '2, 3'
                  }).addTo(filariLayerGroupRef.current!);
                }
              }
            }
          }
        }

      } else {
        // --- 3. FILARE STANDARD / PARETE / FRUTTETO / SIEPE ---
        progettoCalcolato.filariDettaglio.forEach((f) => {
          const w1 = metriToWgs84(f.p1.x, f.p1.y, latIniziale, lngIniziale);
          const w2 = metriToWgs84(f.p2.x, f.p2.y, latIniziale, lngIniziale);
          L.polyline([[w1.lat, w1.lng], [w2.lat, w2.lng]], {
            color: '#6B2D3A',
            weight: 2,
            opacity: 0.9
          }).addTo(filariLayerGroupRef.current!);

          if (haPalificazione && mostraSingolePianteMappa) {
            [w1, w2].forEach((w) => {
              L.circleMarker([w.lat, w.lng], {
                radius: 3,
                fillColor: '#1C1917',
                fillOpacity: 1,
                color: '#FFFFFF',
                weight: 1
              }).addTo(filariLayerGroupRef.current!);
            });
          }

          if (mostraSingolePianteMappa) {
            f.coordinateViti.forEach((v) => {
              const wv = metriToWgs84(v.x, v.y, latIniziale, lngIniziale);
              L.circleMarker([wv.lat, wv.lng], {
                radius: 2,
                fillColor: '#16A34A',
                fillOpacity: 0.95,
                color: '#14532D',
                weight: 0.5
              }).addTo(filariLayerGroupRef.current!);
            });
          }
        });
      }
    }

    if (ostacoliLayerGroupRef.current) {
      const creaPopupOstacoloDom = (titolo: string, sottotitolo: string, labelBtn: string, onRemove: () => void) => {
        const wrap = document.createElement('div');
        wrap.style.fontFamily = 'system-ui, sans-serif';
        wrap.style.minWidth = '130px';
        wrap.style.textAlign = 'center';
        wrap.style.padding = '2px';

        const titleEl = document.createElement('div');
        titleEl.style.fontWeight = '700';
        titleEl.style.fontSize = '12px';
        titleEl.style.color = '#44403C';
        titleEl.style.marginBottom = '2px';
        titleEl.textContent = titolo;

        const subEl = document.createElement('div');
        subEl.style.fontSize = '10px';
        subEl.style.color = '#78716C';
        subEl.style.marginBottom = '8px';
        subEl.textContent = sottotitolo;

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.style.background = '#E11D48';
        btn.style.color = '#fff';
        btn.style.border = 'none';
        btn.style.padding = '5px 10px';
        btn.style.borderRadius = '6px';
        btn.style.fontWeight = '700';
        btn.style.fontSize = '11px';
        btn.style.cursor = 'pointer';
        btn.style.width = '100%';
        btn.textContent = labelBtn;
        btn.addEventListener('click', onRemove);

        wrap.appendChild(titleEl);
        wrap.appendChild(subEl);
        wrap.appendChild(btn);
        return wrap;
      };

      ostacoli.forEach((o) => {
        if (o.tipo === 'rudere_tara' && o.vertici && o.vertici.length >= 3) {
          const pts = o.vertici.map((pt) => {
            const w = metriToWgs84(pt.x, pt.y, latIniziale, lngIniziale);
            return [w.lat, w.lng] as [number, number];
          });
          const poly = L.polygon(pts, {
            color: '#7C5018',
            fillColor: '#C98B3C',
            fillOpacity: 0.35,
            weight: 2
          }).addTo(ostacoliLayerGroupRef.current!);

          const popupEl = creaPopupOstacoloDom(
            `Tara: ${o.nome}`,
            'Tara / Rudere escluso',
            'Elimina Tara',
            () => {
              setOstacoli((prev) => prev.filter((item) => item.id !== o.id));
              mostraToast({ messaggio: `${o.nome} rimossa`, tipo: 'info' });
            }
          );
          poly.bindPopup(popupEl);

        } else if (o.tipo === 'strada_carraia' && o.lineaGuida && o.lineaGuida.length >= 2) {
          const pts = o.lineaGuida.map((pt) => {
            const w = metriToWgs84(pt.x, pt.y, latIniziale, lngIniziale);
            return [w.lat, w.lng] as [number, number];
          });
          const line = L.polyline(pts, {
            color: '#44403C',
            weight: 4,
            dashArray: '5, 5'
          }).addTo(ostacoliLayerGroupRef.current!);

          const popupEl = creaPopupOstacoloDom(
            `Strada: ${o.nome}`,
            `Strada carraia (${o.larghezzaStradaM || 3.5}m)`,
            'Elimina Strada',
            () => {
              setOstacoli((prev) => prev.filter((item) => item.id !== o.id));
              mostraToast({ messaggio: `${o.nome} rimossa`, tipo: 'info' });
            }
          );
          line.bindPopup(popupEl);
        }
      });
    }
  }, [vertici, ostacoli, modalitaVista, latIniziale, lngIniziale, progettoCalcolato, tipoForma, distanzaInterfilaM, distanzaFilaM, angoloGradi, haPalificazione, mapReadyTick, mostraToast]);

  // Disegno dinamico ostacolo in corso (strada / tara) su Leaflet in tempo reale
  useEffect(() => {
    if (!mapInstanceRef.current || !ostacoloInCorsoLayerGroupRef.current) return;
    ostacoloInCorsoLayerGroupRef.current.clearLayers();

    if (ostacoloInCorso.length === 0) return;

    const latLngs = ostacoloInCorso.map((pt) => {
      const w = metriToWgs84(pt.x, pt.y, latIniziale, lngIniziale);
      return [w.lat, w.lng] as [number, number];
    });

    latLngs.forEach((ll, i) => {
      L.marker(ll, {
        icon: L.divIcon({
          className: 'custom-temp-ostacolo-point',
          html: `<div style="background-color:#9E6822; border:2px solid #ffffff; width:22px; height:22px; border-radius:50%; box-shadow:0 2px 6px rgba(0,0,0,0.35); display:flex; align-items:center; justify-content:center; color:#fff; font-size:11px; font-weight:bold;">${i + 1}</div>`,
          iconSize: [22, 22],
          iconAnchor: [11, 11]
        })
      }).addTo(ostacoloInCorsoLayerGroupRef.current!);
    });

    if (modalitaAggiunta === 'strada' && latLngs.length >= 2) {
      L.polyline(latLngs, {
        color: '#9E6822',
        weight: 4,
        dashArray: '6, 6',
        opacity: 0.95
      }).addTo(ostacoloInCorsoLayerGroupRef.current!);
    } else if (modalitaAggiunta === 'rudere') {
      if (latLngs.length >= 3) {
        L.polygon(latLngs, {
          color: '#9E6822',
          fillColor: '#C98B3C',
          fillOpacity: 0.35,
          weight: 2,
          dashArray: '4, 4'
        }).addTo(ostacoloInCorsoLayerGroupRef.current!);
      } else if (latLngs.length === 2) {
        L.polyline(latLngs, {
          color: '#9E6822',
          weight: 3,
          dashArray: '4, 4',
          opacity: 0.85
        }).addTo(ostacoloInCorsoLayerGroupRef.current!);
      }
    }
  }, [ostacoloInCorso, modalitaAggiunta, latIniziale, lngIniziale]);

  // Dimensioni e coordinate CAD 2D che includono l'intero perimetro e tutti gli ostacoli (strade/tare)
  const bbox = useMemo(() => {
    const tuttiPunti: { x: number; y: number }[] = [...vertici];
    ostacoli.forEach((o) => {
      if (o.tipo === 'rudere_tara' && o.vertici) tuttiPunti.push(...o.vertici);
      if (o.tipo === 'strada_carraia' && o.lineaGuida) tuttiPunti.push(...o.lineaGuida);
    });

    if (tuttiPunti.length === 0) {
      return { minX: -20, maxX: 20, minY: -20, maxY: 20 };
    }
    return tuttiPunti.reduce(
      (acc, v) => ({
        minX: Math.min(acc.minX, v.x),
        maxX: Math.max(acc.maxX, v.x),
        minY: Math.min(acc.minY, v.y),
        maxY: Math.max(acc.maxY, v.y)
      }),
      { minX: Infinity, maxX: -Infinity, minY: Infinity, maxY: -Infinity }
    );
  }, [vertici, ostacoli]);

  const wTotal = Math.max(20, bbox.maxX - bbox.minX);
  const hTotal = Math.max(20, bbox.maxY - bbox.minY);
  const maxDim = Math.max(wTotal, hTotal);
  const paddingM = Math.max(10, maxDim * 0.14);
  const viewBoxStr = `${bbox.minX - paddingM} ${-bbox.maxY - paddingM} ${wTotal + paddingM * 2} ${hTotal + paddingM * 2}`;
  const fontSizeQuota = Math.max(2.2, maxDim * 0.032);

  // Gestione trascinamento punti e poligono in CAD 2D
  const getSvgCoordinates = (e: { clientX: number; clientY: number }) => {
    if (!svgRef.current) return null;
    const svg = svgRef.current;
    const pt = svg.createSVGPoint();
    pt.x = e.clientX;
    pt.y = e.clientY;
    const ctm = svg.getScreenCTM();
    if (!ctm) return null;
    const svgPt = pt.matrixTransform(ctm.inverse());
    return {
      x: svgPt.x,
      y: -svgPt.y
    };
  };

  const handleVertexPointerDown = (e: React.PointerEvent, idx: number) => {
    e.stopPropagation();
    didDragRef.current = false;
    try {
      (e.target as Element).setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    setDraggingVertexIdx(idx);
  };

  const handlePolygonPointerDown = (e: React.PointerEvent) => {
    e.stopPropagation();
    didDragRef.current = false;
    const coord = getSvgCoordinates(e);
    if (!coord) return;
    try {
      (e.target as Element).setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    setIsDraggingPolygonCad(true);
    cadDragStartRef.current = {
      startCoord: coord,
      startVertici: [...vertici],
      startOstacoli: JSON.parse(JSON.stringify(ostacoli))
    };
  };

  const handleSvgPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (draggingVertexIdx !== null) {
      didDragRef.current = true;
      const coord = getSvgCoordinates(e);
      if (!coord) return;
      const nx = Number(coord.x.toFixed(2));
      const ny = Number(coord.y.toFixed(2));
      const w = metriToWgs84(nx, ny, latIniziale, lngIniziale);
      setVertici((prev) => {
        const next = [...prev];
        next[draggingVertexIdx] = { x: nx, y: ny, lat: w.lat, lng: w.lng };
        return next;
      });
    } else if (isDraggingPolygonCad && cadDragStartRef.current) {
      didDragRef.current = true;
      const coord = getSvgCoordinates(e);
      if (!coord) return;
      const dx = coord.x - cadDragStartRef.current.startCoord.x;
      const dy = coord.y - cadDragStartRef.current.startCoord.y;
      setVertici(
        cadDragStartRef.current.startVertici.map((v) => {
          const nx = Number((v.x + dx).toFixed(2));
          const ny = Number((v.y + dy).toFixed(2));
          const w = metriToWgs84(nx, ny, latIniziale, lngIniziale);
          return { x: nx, y: ny, lat: w.lat, lng: w.lng };
        })
      );
      setOstacoli(
        cadDragStartRef.current.startOstacoli.map((o) => {
          if (o.tipo === 'rudere_tara' && o.vertici) {
            return {
              ...o,
              vertici: o.vertici.map((pt) => {
                const nx = Number((pt.x + dx).toFixed(2));
                const ny = Number((pt.y + dy).toFixed(2));
                const w = metriToWgs84(nx, ny, latIniziale, lngIniziale);
                return { x: nx, y: ny, lat: w.lat, lng: w.lng };
              })
            };
          } else if (o.tipo === 'strada_carraia' && o.lineaGuida) {
            return {
              ...o,
              lineaGuida: o.lineaGuida.map((pt) => {
                const nx = Number((pt.x + dx).toFixed(2));
                const ny = Number((pt.y + dy).toFixed(2));
                const w = metriToWgs84(nx, ny, latIniziale, lngIniziale);
                return { x: nx, y: ny, lat: w.lat, lng: w.lng };
              })
            };
          }
          return o;
        })
      );
    }
  };

  const handleSvgPointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    if (draggingVertexIdx !== null || isDraggingPolygonCad) {
      try {
        (e.target as Element).releasePointerCapture?.(e.pointerId);
      } catch {
        // ignore
      }
      setDraggingVertexIdx(null);
      setIsDraggingPolygonCad(false);
      cadDragStartRef.current = null;
    }
  };

  const handleSvgClick = (e: React.MouseEvent<SVGSVGElement>) => {
    if (didDragRef.current) {
      didDragRef.current = false;
      return;
    }
    const mode = modalitaAggiuntaRef.current;
    if (mode === 'nessuna') return;

    const coord = getSvgCoordinates(e);
    if (!coord) return;

    const nx = Number(coord.x.toFixed(2));
    const ny = Number(coord.y.toFixed(2));
    const w = metriToWgs84(nx, ny, latIniziale, lngIniziale);
    const pt: CoordinatePunto = {
      x: nx,
      y: ny,
      lat: Number(w.lat.toFixed(6)),
      lng: Number(w.lng.toFixed(6))
    };

    if (mode === 'vertice_perimetro') {
      setVertici((prev) => [...prev, pt]);
    } else if (mode === 'strada' || mode === 'rudere') {
      setOstacoloInCorso((prev) => [...prev, pt]);
    }
  };

  // Applicazione della correzione manuale lunghezza lato
  const handleApplicaLunghezzaLato = () => {
    if (latoSelezionatoIdx === null || vertici.length < 2) return;
    const lNew = parseFloat(nuovaLunghezzaInput);
    if (isNaN(lNew) || lNew <= 0) {
      mostraToast({ messaggio: 'Inserisci una lunghezza valida in metri (maggiore di 0)', tipo: 'warning' });
      return;
    }

    const i = latoSelezionatoIdx;
    const j = (i + 1) % vertici.length;
    const vi = vertici[i];
    const vj = vertici[j];
    const lCur = Math.hypot(vj.x - vi.x, vj.y - vi.y);

    if (lCur < 0.001) {
      mostraToast({ messaggio: 'I due vertici sono sovrapposti', tipo: 'warning' });
      return;
    }

    const ux = (vj.x - vi.x) / lCur;
    const uy = (vj.y - vi.y) / lCur;

    setVertici((prev) => {
      const next = [...prev];
      if (modalitaAllungamento === 'sposta_secondo') {
        const nx = Number((vi.x + ux * lNew).toFixed(2));
        const ny = Number((vi.y + uy * lNew).toFixed(2));
        const w = metriToWgs84(nx, ny, latIniziale, lngIniziale);
        next[j] = { x: nx, y: ny, lat: w.lat, lng: w.lng };
      } else if (modalitaAllungamento === 'sposta_primo') {
        const nx = Number((vj.x - ux * lNew).toFixed(2));
        const ny = Number((vj.y - uy * lNew).toFixed(2));
        const w = metriToWgs84(nx, ny, latIniziale, lngIniziale);
        next[i] = { x: nx, y: ny, lat: w.lat, lng: w.lng };
      } else {
        // Simmetrico dal centroide del lato
        const mx = (vi.x + vj.x) / 2;
        const my = (vi.y + vj.y) / 2;
        const half = lNew / 2;
        const nxi = Number((mx - ux * half).toFixed(2));
        const nyi = Number((my - uy * half).toFixed(2));
        const nxj = Number((mx + ux * half).toFixed(2));
        const nyj = Number((my + uy * half).toFixed(2));
        const wi = metriToWgs84(nxi, nyi, latIniziale, lngIniziale);
        const wj = metriToWgs84(nxj, nyj, latIniziale, lngIniziale);
        next[i] = { x: nxi, y: nyi, lat: wi.lat, lng: wi.lng };
        next[j] = { x: nxj, y: nyj, lat: wj.lat, lng: wj.lng };
      }
      return next;
    });

    mostraToast({ messaggio: `Lato ${i + 1}-${j + 1} impostato a ${lNew.toFixed(1)} m`, tipo: 'success' });
    setLatoSelezionatoIdx(null);
  };

  const handleRicentraMappa = () => {
    if (mapInstanceRef.current && polygonLayerRef.current) {
      mapInstanceRef.current.fitBounds(polygonLayerRef.current.getBounds(), { padding: [30, 30] });
    }
  };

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
      mostraToast({ messaggio: 'Definisci almeno 3 vertici per chiudere il perimetro', tipo: 'warning' });
      return;
    }
    onSalvaProgetto(progettoCalcolato, creaSpese);
    mostraToast({
      messaggio: creaSpese
        ? 'Impianto e Distinta Materiali registrati nel centro di costo!'
        : 'Geometria impianto aggiornata con successo!',
      tipo: 'success'
    });
    chiudiConHistory();
  };

  const handleConcludiOstacolo = () => {
    const minPunti = modalitaAggiunta === 'rudere' ? 3 : 2;
    if (ostacoloInCorso.length < minPunti) {
      mostraToast({
        messaggio: `Servono almeno ${minPunti} punti per completare ${modalitaAggiunta === 'strada' ? 'la strada' : 'il rudere/tara'}`,
        tipo: 'warning'
      });
      return;
    }
    const nuovo: OstacoloEscluso = {
      id: `ost_${Date.now()}`,
      tipo: modalitaAggiunta === 'strada' ? 'strada_carraia' : 'rudere_tara',
      nome: modalitaAggiunta === 'strada' ? `Strada interna #${ostacoli.length + 1}` : `Rudere/Tara #${ostacoli.length + 1}`,
      lineaGuida: modalitaAggiunta === 'strada' ? ostacoloInCorso : undefined,
      vertici: modalitaAggiunta === 'rudere' ? ostacoloInCorso : undefined,
      larghezzaStradaM: 3.5,
      francoRispettoM: 1.5
    };
    setOstacoli((prev) => [...prev, nuovo]);
    setOstacoloInCorso([]);
    setModalitaAggiunta('nessuna');
    mostraToast({ messaggio: 'Ostacolo registrato: i filari sono stati ricalcolati', tipo: 'success' });
  };

  const scaricaPdfSquadro = async () => {
    if (!progettoCalcolato) return;
    const { generaPdfProgettoImpianto } = await import('../export/pdf');
    const colturaObj = COLTURE_CAD_LABELS.find((c) => c.id === colturaImpianto);
    generaPdfProgettoImpianto({
      aziendaNome,
      nomeProgetto: terrenoNome ? `Impianto ${terrenoNome}` : progettoCalcolato.nome || 'Nuovo Impianto',
      nomeTerreno: terrenoNome,
      colturaLabel: colturaObj?.label || colturaImpianto,
      etichettaPianta: progettoCalcolato.etichettaPianta,
      haPalificazione,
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
      superficieReteAntigrandineMq: progettoCalcolato.superficieReteAntigrandineMq,
      costoTotaleStimatoEuro: progettoCalcolato.costoTotaleStimatoEuro,
      distintaMateriali: progettoCalcolato.distintaMateriali,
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
    <div className="fixed inset-0 z-50 bg-[#F7F6F2] flex flex-col overflow-hidden animate-fade-in">
      {/* 1. HEADER DEDICATO FULL SCREEN CON SAFE-AREA NOTCH / DYNAMIC ISLAND */}
      <header className="bg-[#F7F6F2] text-[#1C1917] sm:bg-[#244235] sm:text-white pt-[max(0.625rem,env(safe-area-inset-top,0px))] pb-2.5 pl-[max(0.875rem,env(safe-area-inset-left,0px))] pr-[max(0.875rem,env(safe-area-inset-right,0px))] sm:px-6 flex items-center justify-between border-b border-[#D8D4C8] sm:border-b-2 sm:border-[#C98B3C] shadow-2xs shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={chiudiConHistory}
            className="w-9 h-9 rounded-[10px] bg-[#EFECE4] hover:bg-[#D8D4C8] text-[#1C1917] sm:bg-white/10 sm:hover:bg-white/20 sm:text-white flex items-center justify-center cursor-pointer transition-colors shrink-0"
            aria-label="Torna indietro"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div className="min-w-0">
            <h1 className="font-display text-sm sm:text-base font-semibold truncate leading-tight text-[#1C1917] sm:text-[#F7F6F2]">
              Progetta Impianto {terrenoNome ? `· ${terrenoNome}` : ''}
            </h1>
            <p className="text-[11px] text-[#57534E] sm:text-[#BFD5C8] truncate leading-tight">
              {COLTURE_CAD_LABELS.find((c) => c.id === colturaImpianto)?.label || colturaImpianto} · Sesto, orientamento e distinta materiali
            </p>
          </div>
        </div>

        {/* KPI Essenziali sempre visibili */}
        {progettoCalcolato && (
          <div className="text-right shrink-0 pl-2">
            <div className="text-xs sm:text-sm font-extrabold text-[#244235] sm:text-[#E8CFA8] tabular-nums leading-none">
              {progettoCalcolato.numeroVitiTotali.toLocaleString('it-IT')}{' '}
              {(progettoCalcolato.etichettaPianta || 'Piante').split('/')[0].trim().toLowerCase()}
            </div>
            <div className="text-[10px] text-[#57534E] sm:text-[#BFD5C8] tabular-nums mt-0.5">
              {progettoCalcolato.numeroFilariTotali} file · {progettoCalcolato.superficieNettaVitataHa} ha
            </div>
          </div>
        )}
      </header>

      {/* 2. TAB BAR MOBILE (< lg) — 5 tab chiare e scorrevoli */}
      <div className="lg:hidden bg-white border-b border-stone-200 px-2 py-1.5 flex items-center gap-1 overflow-x-auto no-scrollbar shrink-0">
        {(
          [
            { id: 'disegno', label: 'Disegno', icon: Ruler },
            { id: 'parametri', label: 'Parametri', icon: Settings2 },
            { id: 'ottimizza', label: 'Ottimizza', icon: Sparkles },
            { id: 'materiali', label: 'Materiali', icon: Package },
            { id: 'filari', label: 'Filari', icon: ListOrdered }
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = mobileTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setMobileTab(tab.id)}
              className={`px-3 py-2 text-xs font-bold rounded-lg flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer shrink-0 ${
                active ? 'bg-[#244235] text-white shadow-xs' : 'text-stone-600 hover:bg-stone-100'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* 3. CORPO CENTRALE RESPONSIVE */}
      <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
        {/* VISTA 1: AREA GRAFICA (CAD / Mappa) - relative ancora la barra galleggiante dentro questa vista */}
        <div
          className={`relative flex-1 min-h-0 flex-col overflow-hidden bg-stone-100 ${
            mobileTab === 'disegno' ? 'flex' : 'hidden lg:flex'
          }`}
        >
          {/* Toolbar Statica sopra l'area di disegno (NON copre i controlli Leaflet) */}
          <div className="bg-white border-b border-stone-200 px-3 py-2 flex flex-wrap items-center gap-1.5 text-xs shrink-0">
            {/* Toggle CAD vs Mappa */}
            <div className="inline-flex bg-stone-100 p-0.5 rounded-lg font-semibold">
              <button
                type="button"
                onClick={() => {
                  setModalitaVista('cad');
                  setModalitaAggiunta('nessuna');
                  setOstacoloInCorso([]);
                }}
                className={`px-2.5 py-1.5 rounded-md text-[11px] transition-colors cursor-pointer ${
                  modalitaVista === 'cad' ? 'bg-white text-stone-900 shadow-xs' : 'text-stone-600'
                }`}
              >
                📐 CAD 2D
              </button>
              <button
                type="button"
                onClick={() => setModalitaVista('mappa')}
                className={`px-2.5 py-1.5 rounded-md text-[11px] transition-colors cursor-pointer ${
                  modalitaVista === 'mappa' ? 'bg-white text-stone-900 shadow-xs' : 'text-stone-600'
                }`}
              >
                🛰️ Mappa
              </button>
            </div>

            <button
              type="button"
              onClick={handleAcquisisciGps}
              className="px-2.5 py-1.5 rounded-lg bg-[#E7EFEA] hover:bg-[#DCE8E0] text-[#244235] border border-[#BFD5C8] font-bold flex items-center gap-1 cursor-pointer"
              title="Aggiungi vertice alla tua posizione GPS attuale"
            >
              <Footprints className="w-3.5 h-3.5" />
              <span>+ GPS</span>
            </button>

            <button
              type="button"
              onClick={() => {
                const last = vertici[vertici.length - 1] || { x: 0, y: 0 };
                setVertici((prev) => [...prev, { x: last.x + 20, y: last.y + 10 }]);
              }}
              className="px-2.5 py-1.5 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-800 font-semibold flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Vertice</span>
            </button>

            <button
              type="button"
              disabled={vertici.length < 2}
              onClick={() => {
                setLatoSelezionatoIdx(0);
                if (vertici.length >= 2) {
                  const d = Math.hypot(vertici[1].x - vertici[0].x, vertici[1].y - vertici[0].y);
                  setNuovaLunghezzaInput(d.toFixed(1));
                }
                setModalModificaLati(true);
              }}
              className="px-2.5 py-1.5 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-800 font-semibold flex items-center gap-1 cursor-pointer disabled:opacity-30"
              title="Misura e correggi manualmente la lunghezza dei lati"
            >
              <Ruler className="w-3.5 h-3.5 text-[#244235]" />
              <span>Lati</span>
            </button>

            <button
              type="button"
              onClick={() => {
                if (modalitaAggiunta === 'vertice_perimetro') {
                  setModalitaAggiunta('nessuna');
                } else {
                  setModalitaAggiunta('vertice_perimetro');
                  setOstacoloInCorso([]);
                  mostraToast({ messaggio: 'Tocca lo schermo (mappa o CAD) per aggiungere vertici al perimetro', tipo: 'info' });
                }
              }}
              className={`px-2.5 py-1.5 rounded-lg font-semibold cursor-pointer ${
                modalitaAggiunta === 'vertice_perimetro'
                  ? 'bg-[#244235] text-white'
                  : 'bg-stone-100 hover:bg-stone-200 text-stone-700'
              }`}
              title="Aggiungi punti al perimetro toccando lo schermo"
            >
              Tocca Schermo
            </button>

            <button
              type="button"
              onClick={() => {
                if (modalitaAggiunta === 'strada') {
                  setModalitaAggiunta('nessuna');
                  setOstacoloInCorso([]);
                } else {
                  setModalitaAggiunta('strada');
                  setOstacoloInCorso([]);
                  mostraToast({ messaggio: 'Tocca i punti della strada (su mappa o CAD 2D)', tipo: 'info' });
                }
              }}
              className={`px-2.5 py-1.5 rounded-lg font-semibold cursor-pointer ${
                modalitaAggiunta === 'strada'
                  ? 'bg-[#9E6822] text-white'
                  : 'bg-stone-100 hover:bg-stone-200 text-stone-700'
              }`}
              title="Aggiungi una strada interna carraia"
            >
              + Strada
            </button>

            <button
              type="button"
              onClick={() => {
                if (modalitaAggiunta === 'rudere') {
                  setModalitaAggiunta('nessuna');
                  setOstacoloInCorso([]);
                } else {
                  setModalitaAggiunta('rudere');
                  setOstacoloInCorso([]);
                  mostraToast({ messaggio: 'Tocca i vertici del rudere/tara (su mappa o CAD 2D)', tipo: 'info' });
                }
              }}
              className={`px-2.5 py-1.5 rounded-lg font-semibold cursor-pointer ${
                modalitaAggiunta === 'rudere'
                  ? 'bg-[#9E6822] text-white'
                  : 'bg-stone-100 hover:bg-stone-200 text-stone-700'
              }`}
              title="Aggiungi una tara o rudere escluso"
            >
              + Tara
            </button>

            {/* Gestione / Cancellazione Ostacoli */}
            <button
              type="button"
              onClick={() => setModalGestioneOstacoli(true)}
              className={`px-2.5 py-1.5 rounded-lg font-semibold flex items-center gap-1.5 cursor-pointer transition-colors ${
                ostacoli.length > 0
                  ? 'bg-[#FAF2E6] hover:bg-[#EED9B9] text-[#7C5018] border border-[#E8CFA8]'
                  : 'bg-stone-100 hover:bg-stone-200 text-stone-600'
              }`}
              title="Visualizza e gestisci le strade e le tare escluse"
            >
              <span>🏚️ Ostacoli</span>
              <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-[#9E6822] text-white font-bold leading-none">
                {ostacoli.length}
              </span>
            </button>

            {modalitaVista === 'mappa' && (
              <button
                type="button"
                onClick={handleRicentraMappa}
                className="p-1.5 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-700 cursor-pointer"
                title="Centra mappa sul terreno"
              >
                <Crosshair className="w-4 h-4" />
              </button>
            )}

            {/* Annulla ultimo vertice */}
            <button
              type="button"
              disabled={vertici.length === 0}
              onClick={() => setVertici((prev) => prev.slice(0, -1))}
              className="px-2 py-1.5 rounded-lg hover:bg-stone-100 text-stone-700 disabled:opacity-30 flex items-center gap-1 cursor-pointer"
              title="Rimuovi l'ultimo vertice del perimetro"
            >
              <Undo2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Annulla</span>
            </button>

            {/* Elimina tutti i vertici */}
            <button
              type="button"
              disabled={vertici.length === 0}
              onClick={() => setConfermaAzione({ tipo: 'azzera_tutto' })}
              className="px-2 py-1.5 rounded-lg hover:bg-rose-50 text-rose-700 disabled:opacity-30 flex items-center gap-1 cursor-pointer ml-auto"
              title="Elimina tutti i vertici (azzera perimetro e ostacoli)"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Azzera Tutto</span>
            </button>
          </div>

          {/* Banner stato aggiunta ostacolo */}
          {(modalitaAggiunta === 'strada' || modalitaAggiunta === 'rudere') && (
            <div className="bg-[#FAF2E6] border-b border-[#E8CFA8] px-3 py-2 flex items-center justify-between gap-2 text-xs text-[#7C5018] shrink-0">
              <span className="font-semibold">
                {modalitaAggiunta === 'strada' ? 'Strada:' : 'Tara/Rudere:'} {ostacoloInCorso.length} punti inseriti
              </span>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  disabled={ostacoloInCorso.length === 0}
                  onClick={() => setOstacoloInCorso((prev) => prev.slice(0, -1))}
                  className="px-2 py-1 rounded-lg bg-white border border-stone-200 text-stone-700 font-semibold disabled:opacity-40 cursor-pointer"
                  title="Annulla l'ultimo punto tracciato per questo ostacolo"
                >
                  Annulla Ultimo
                </button>
                <button
                  type="button"
                  onClick={handleConcludiOstacolo}
                  disabled={ostacoloInCorso.length < (modalitaAggiunta === 'rudere' ? 3 : 2)}
                  className="px-2.5 py-1 rounded-lg bg-[#9E6822] text-white font-bold disabled:opacity-40 cursor-pointer shadow-xs"
                >
                  Concludi
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setModalitaAggiunta('nessuna');
                    setOstacoloInCorso([]);
                  }}
                  className="px-2.5 py-1 rounded-lg bg-stone-200 text-stone-700 font-semibold cursor-pointer"
                >
                  Annulla Tutto
                </button>
              </div>
            </div>
          )}

          {/* Canvas CAD 2D */}
          <div className={`flex-1 min-h-0 w-full relative overflow-hidden items-center justify-center p-3 sm:p-6 select-none bg-stone-50 ${modalitaVista === 'cad' ? 'flex' : 'hidden'}`}>
              {/* Helper badge CAD 2D */}
              {vertici.length > 0 && (
                <div className="absolute top-2 left-2 z-10 bg-white/90 backdrop-blur-xs border border-stone-200 text-[10px] text-stone-600 px-2.5 py-1 rounded-full shadow-xs flex items-center gap-1.5 pointer-events-none">
                  <span>💡 Trascina i cerchi per spostare i singoli punti, o l'interno per muovere tutto il poligono</span>
                </div>
              )}

              {vertici.length === 0 && (
                <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center text-stone-500 bg-stone-50/90 z-20">
                  <div className="w-12 h-12 rounded-full bg-stone-200/80 flex items-center justify-center mb-2.5 text-stone-600">
                    <DraftingCompass className="w-6 h-6" />
                  </div>
                  <p className="font-bold text-stone-800 text-sm">Nessun vertice presente</p>
                  <p className="text-xs text-stone-500 max-w-xs mt-1">
                    Tocca "Tocca Schermo" o "+ Vertice" in alto o passa su "🛰️ Mappa" per tracciare il perimetro del terreno.
                  </p>
                </div>
              )}

              <svg
                ref={svgRef}
                viewBox={viewBoxStr}
                className="w-full h-full drop-shadow-sm touch-none"
                onClick={handleSvgClick}
                onPointerMove={handleSvgPointerMove}
                onPointerUp={handleSvgPointerUp}
                onPointerLeave={handleSvgPointerUp}
              >
                <defs>
                  <pattern id="cadGrid" width="10" height="10" patternUnits="userSpaceOnUse">
                    <path d="M 10 0 L 0 0 0 10" fill="none" stroke="#E7E5E4" strokeWidth="0.5" />
                  </pattern>
                </defs>
                <rect
                  x={bbox.minX - paddingM}
                  y={-bbox.maxY - paddingM}
                  width={wTotal + paddingM * 2}
                  height={hTotal + paddingM * 2}
                  fill="url(#cadGrid)"
                />

                {/* Poligono Perimetro Principale - Trascinabile per muovere tutto il poligono */}
                {vertici.length >= 3 && (
                  <polygon
                    points={vertici.map((v) => `${v.x},${-v.y}`).join(' ')}
                    fill="#244235"
                    fillOpacity={isDraggingPolygonCad ? '0.18' : '0.08'}
                    stroke="#244235"
                    strokeWidth="1.5"
                    className="cursor-move touch-none"
                    onPointerDown={handlePolygonPointerDown}
                  >
                    <title>Trascina per muovere tutto il poligono</title>
                  </polygon>
                )}

                {/* Ostacolo in corso (strada / tara) in CAD */}
                {ostacoloInCorso.length > 0 && (
                  <g className="pointer-events-none">
                    {modalitaAggiunta === 'strada' && ostacoloInCorso.length >= 2 && (
                      <polyline
                        points={ostacoloInCorso.map((pt) => `${pt.x},${-pt.y}`).join(' ')}
                        fill="none"
                        stroke="#9E6822"
                        strokeWidth="3.5"
                        strokeDasharray="4,3"
                      />
                    )}
                    {modalitaAggiunta === 'rudere' && ostacoloInCorso.length >= 3 && (
                      <polygon
                        points={ostacoloInCorso.map((pt) => `${pt.x},${-pt.y}`).join(' ')}
                        fill="#C98B3C"
                        fillOpacity="0.35"
                        stroke="#9E6822"
                        strokeWidth="2"
                        strokeDasharray="4,4"
                      />
                    )}
                    {modalitaAggiunta === 'rudere' && ostacoloInCorso.length === 2 && (
                      <line
                        x1={ostacoloInCorso[0].x}
                        y1={-ostacoloInCorso[0].y}
                        x2={ostacoloInCorso[1].x}
                        y2={-ostacoloInCorso[1].y}
                        stroke="#9E6822"
                        strokeWidth="2"
                        strokeDasharray="4,4"
                      />
                    )}
                    {ostacoloInCorso.map((pt, i) => (
                      <g key={`ost-cad-${i}`}>
                        <circle
                          cx={pt.x}
                          cy={-pt.y}
                          r={maxDim * 0.015 + 1.8}
                          fill="#9E6822"
                          stroke="#FFFFFF"
                          strokeWidth="0.8"
                        />
                        <text
                          x={pt.x}
                          y={-pt.y}
                          fill="#FFFFFF"
                          fontSize={fontSizeQuota * 0.7}
                          fontWeight="bold"
                          textAnchor="middle"
                          dominantBaseline="central"
                        >
                          {i + 1}
                        </text>
                      </g>
                    ))}
                  </g>
                )}

                {/* Ostacoli disegnati in CAD con eliminazione al click */}
                {ostacoli.map((o) => {
                  if (o.tipo === 'rudere_tara' && o.vertici && o.vertici.length >= 3) {
                    return (
                      <g
                        key={o.id}
                        className="cursor-pointer group"
                        onClick={(e) => {
                          e.stopPropagation();
                          setConfermaAzione({ tipo: 'elimina_ostacolo', id: o.id, nome: o.nome });
                        }}
                      >
                        <title>Tocca per eliminare {o.nome}</title>
                        <polygon
                          points={o.vertici.map((v) => `${v.x},${-v.y}`).join(' ')}
                          fill="#C98B3C"
                          fillOpacity="0.35"
                          stroke="#7C5018"
                          strokeWidth="1.2"
                          className="transition-colors group-hover:fill-rose-500/40 group-hover:stroke-rose-600"
                        />
                        <text
                          x={o.vertici[0].x}
                          y={-o.vertici[0].y - fontSizeQuota * 0.4}
                          fill="#7C5018"
                          fontSize={fontSizeQuota * 0.65}
                          fontWeight="bold"
                          className="pointer-events-none"
                        >
                          🏚️ {o.nome} (tocca x elimina)
                        </text>
                      </g>
                    );
                  }
                  if (o.tipo === 'strada_carraia' && o.lineaGuida && o.lineaGuida.length >= 2) {
                    return (
                      <g
                        key={o.id}
                        className="cursor-pointer group"
                        onClick={(e) => {
                          e.stopPropagation();
                          setConfermaAzione({ tipo: 'elimina_ostacolo', id: o.id, nome: o.nome });
                        }}
                      >
                        <title>Tocca per eliminare {o.nome}</title>
                        <polyline
                          points={o.lineaGuida.map((v) => `${v.x},${-v.y}`).join(' ')}
                          fill="none"
                          stroke="#44403C"
                          strokeWidth="3.5"
                          strokeDasharray="3,2"
                          className="transition-colors group-hover:stroke-rose-600"
                        />
                        <text
                          x={o.lineaGuida[0].x}
                          y={-o.lineaGuida[0].y - fontSizeQuota * 0.4}
                          fill="#44403C"
                          fontSize={fontSizeQuota * 0.65}
                          fontWeight="bold"
                          className="pointer-events-none"
                        >
                          🛣️ {o.nome} (tocca x elimina)
                        </text>
                      </g>
                    );
                  }
                  return null;
                })}

                {/* Filari e Geometria Allevamento in CAD (cap SVG <= 1500 piante per 60fps mobile) */}
                {(() => {
                  const mostraPianteSvg = (progettoCalcolato?.numeroVitiTotali || 0) <= 1500;
                  if (tipoForma === 'tendone') {
                    return (
                      <g>
                        {progettoCalcolato?.filariDettaglio.map((f) => (
                          <g key={f.id}>
                            <line
                              x1={f.p1.x}
                              y1={-f.p1.y}
                              x2={f.p2.x}
                              y2={-f.p2.y}
                              stroke="#7C5018"
                              strokeWidth="1.4"
                            />
                            {mostraPianteSvg &&
                              f.coordinateViti.map((v, vi) => (
                                <circle key={vi} cx={v.x} cy={-v.y} r="0.65" fill="#244235" />
                              ))}
                          </g>
                        ))}
                        {progettoCalcolato?.caviTrasversaliTendone?.map((c, ci) => (
                          <line
                            key={`cavo-trans-${ci}`}
                            x1={c.p1.x}
                            y1={-c.p1.y}
                            x2={c.p2.x}
                            y2={-c.p2.y}
                            stroke="#9E6822"
                            strokeWidth="0.9"
                            strokeDasharray="2.5,2.5"
                          />
                        ))}
                      </g>
                    );
                  }

                  if (tipoForma === 'quinconce') {
                    const filari = progettoCalcolato?.filariDettaglio || [];
                    const maxD = (distanzaInterfilaM + distanzaFilaM) * 1.35;
                    const rad = (angoloGradi * Math.PI) / 180;
                    const ux = Math.sin(rad);
                    const uy = Math.cos(rad);
                    const proj = (p: CoordinatePunto) => p.x * ux + p.y * uy;

                    return (
                      <g>
                        {mostraPianteSvg &&
                          filari.map((fA, i) => {
                            if (i >= filari.length - 1) return null;
                            const fB = filari[i + 1];
                            const segs: Array<{ x1: number; y1: number; x2: number; y2: number }> = [];
                            let bStart = 0;
                            for (const vA of fA.coordinateViti) {
                              const pA = proj(vA);
                              while (bStart < fB.coordinateViti.length && proj(fB.coordinateViti[bStart]) < pA - maxD) {
                                bStart++;
                              }
                              for (let j = bStart; j < fB.coordinateViti.length && proj(fB.coordinateViti[j]) <= pA + maxD; j++) {
                                const vB = fB.coordinateViti[j];
                                const d = Math.hypot(vB.x - vA.x, vB.y - vA.y);
                                if (d > 0.5 && d < maxD) {
                                  segs.push({ x1: vA.x, y1: -vA.y, x2: vB.x, y2: -vB.y });
                                }
                              }
                            }
                            return (
                              <g key={`diag-${i}`}>
                                {segs.map((s, si) => (
                                  <line
                                    key={si}
                                    x1={s.x1}
                                    y1={s.y1}
                                    x2={s.x2}
                                    y2={s.y2}
                                    stroke="#10B981"
                                    strokeWidth="0.4"
                                    strokeOpacity="0.35"
                                    strokeDasharray="1.5,1.5"
                                  />
                                ))}
                              </g>
                            );
                          })}
                        {filari.map((f) => (
                          <g key={f.id}>
                            <line
                              x1={f.p1.x}
                              y1={-f.p1.y}
                              x2={f.p2.x}
                              y2={-f.p2.y}
                              stroke="#0D9488"
                              strokeWidth="1.0"
                              strokeDasharray="3,1.5"
                            />
                            {mostraPianteSvg &&
                              f.coordinateViti.map((v, vi) => (
                                <circle
                                  key={vi}
                                  cx={v.x}
                                  cy={-v.y}
                                  r="0.75"
                                  fill="#10B981"
                                  stroke="#064E3B"
                                  strokeWidth="0.25"
                                />
                              ))}
                          </g>
                        ))}
                      </g>
                    );
                  }

                  return progettoCalcolato?.filariDettaglio.map((f) => (
                    <g key={f.id}>
                      <line
                        x1={f.p1.x}
                        y1={-f.p1.y}
                        x2={f.p2.x}
                        y2={-f.p2.y}
                        stroke="#6B2D3A"
                        strokeWidth="1.2"
                        strokeDasharray={f.subIndice ? '3,1' : undefined}
                      />
                      {haPalificazione && (
                        <>
                          <circle cx={f.p1.x} cy={-f.p1.y} r="1.2" fill="#1C1917" stroke="#FFFFFF" strokeWidth="0.4" />
                          <circle cx={f.p2.x} cy={-f.p2.y} r="1.2" fill="#1C1917" stroke="#FFFFFF" strokeWidth="0.4" />
                        </>
                      )}
                      {mostraPianteSvg &&
                        f.coordinateViti.map((v, vi) => (
                          <circle key={vi} cx={v.x} cy={-v.y} r="0.6" fill="#244235" />
                        ))}
                    </g>
                  ));
                })()}

                {/* Vertici con quota lati proporzionale e trascinabili */}
                {vertici.map((v, idx) => {
                  const next = vertici[(idx + 1) % vertici.length];
                  const distL = Math.hypot(next.x - v.x, next.y - v.y);
                  const midX = (v.x + next.x) / 2;
                  const midY = (-v.y + -next.y) / 2;
                  const isDragging = draggingVertexIdx === idx;
                  const rVisibile = maxDim * 0.016 + 2;
                  const rTouch = Math.max(10, maxDim * 0.045);

                  return (
                    <g key={idx}>
                      {/* Maniglia touch invisibile più ampia per il trascinamento su smartphone */}
                      <circle
                        cx={v.x}
                        cy={-v.y}
                        r={rTouch}
                        fill="transparent"
                        className="cursor-grab active:cursor-grabbing touch-none"
                        onPointerDown={(e) => handleVertexPointerDown(e, idx)}
                      />
                      <circle
                        cx={v.x}
                        cy={-v.y}
                        r={rVisibile}
                        fill={isDragging ? '#244235' : '#244235'}
                        stroke="#FFFFFF"
                        strokeWidth={isDragging ? '1.5' : '0.8'}
                        className="pointer-events-none"
                      />
                      <text
                        x={v.x}
                        y={-v.y}
                        fill="#FFFFFF"
                        fontSize={fontSizeQuota * 0.7}
                        fontWeight="bold"
                        textAnchor="middle"
                        dominantBaseline="central"
                        className="pointer-events-none"
                      >
                        {idx + 1}
                      </text>
                      {vertici.length > 1 && (
                        <g
                          className="cursor-pointer"
                          onClick={() => {
                            setLatoSelezionatoIdx(idx);
                            setNuovaLunghezzaInput(distL.toFixed(1));
                            setModalModificaLati(true);
                          }}
                        >
                          <rect
                            x={midX - fontSizeQuota * 1.8}
                            y={midY - fontSizeQuota * 1.6}
                            width={fontSizeQuota * 3.6}
                            height={fontSizeQuota * 1.4}
                            rx={fontSizeQuota * 0.3}
                            fill="#FFFFFF"
                            fillOpacity="0.95"
                            stroke="#D6D3D1"
                            strokeWidth="0.4"
                          />
                          <text
                            x={midX}
                            y={midY - fontSizeQuota * 0.85}
                            fill="#244235"
                            fontSize={fontSizeQuota * 0.85}
                            fontWeight="bold"
                            textAnchor="middle"
                            dominantBaseline="central"
                          >
                            {distL.toFixed(1)}m ✏️
                          </text>
                        </g>
                      )}
                    </g>
                  );
                })}
              </svg>
            </div>

            {/* Mappa Leaflet permanente nel DOM (nessuna perdita di istanza o poligono scomparso al cambio vista) */}
            <div className={`flex-1 min-h-0 w-full relative ${modalitaVista === 'mappa' ? 'flex flex-col' : 'hidden'}`}>
              {vertici.length === 0 && (
                <div className="absolute top-3 left-1/2 -translate-x-1/2 z-20 bg-white/95 backdrop-blur-xs border border-[#BFD5C8] shadow-md rounded-xl px-4 py-2 flex items-center gap-2 text-xs text-[#244235] font-medium pointer-events-none">
                  <span>📍 <strong>Tocca sulla mappa</strong> o usa <strong>+ GPS</strong> per inserire i vertici del perimetro</span>
                </div>
              )}
              <div ref={mapContainerRef} className="w-full h-full z-10" />
            </div>

            {/* BARRA LEGGERA GALLEGGIANTE: REGOLAZIONE RAPIDA ORIENTAMENTO FILARI */}
            {vertici.length >= 3 && (
              <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-30 bg-white/92 backdrop-blur-md border border-stone-300/90 shadow-md rounded-full px-3 py-1.5 flex items-center gap-2.5 text-stone-800 text-xs pointer-events-auto max-w-[94vw] select-none">
                {/* Bussola compatta con rotazione live */}
                <button
                  type="button"
                  onClick={() => setAngoloGradi((prev) => (prev + 15) % 180)}
                  className="flex items-center gap-1.5 px-2 py-0.5 rounded-full hover:bg-stone-100 font-bold font-mono text-stone-900 cursor-pointer shrink-0 transition-colors"
                  title="Tocca per avanzare di +15°"
                >
                  <span
                    className="inline-block text-sm transition-transform duration-150"
                    style={{ transform: `rotate(${angoloGradi}deg)` }}
                  >
                    🧭
                  </span>
                  <span>{angoloGradi}°</span>
                  <span className="text-[10px] text-stone-400 font-normal">
                    {angoloGradi === 0 ? 'N-S' : angoloGradi === 90 ? 'E-O' : ''}
                  </span>
                </button>

                {/* Slider orizzontale continuo */}
                <input
                  type="range"
                  min="0"
                  max="179"
                  value={angoloGradi}
                  onChange={(e) => setAngoloGradi(parseInt(e.target.value))}
                  className="w-20 sm:w-28 h-1.5 accent-[#244235] cursor-pointer shrink-0"
                  title={`Angolo filari: ${angoloGradi}°`}
                />

                {/* Micro-regolazione -5° e +5° */}
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => setAngoloGradi((prev) => (prev - 5 + 180) % 180)}
                    className="w-6 h-6 rounded-full bg-stone-100 hover:bg-stone-200 text-[10px] font-bold text-stone-700 flex items-center justify-center cursor-pointer transition-colors"
                    title="Ruota -5°"
                  >
                    -5°
                  </button>
                  <button
                    type="button"
                    onClick={() => setAngoloGradi((prev) => (prev + 5) % 180)}
                    className="w-6 h-6 rounded-full bg-stone-100 hover:bg-stone-200 text-[10px] font-bold text-stone-700 flex items-center justify-center cursor-pointer transition-colors"
                    title="Ruota +5°"
                  >
                    +5°
                  </button>
                </div>

                {/* Allineamento automatico ottimale (calcolato solo on-demand al tap) */}
                {vertici.length >= 3 && (
                  <button
                    type="button"
                    onClick={handleApplicaAutoOrientamento}
                    className="px-2 py-0.5 rounded-full text-[10px] font-bold flex items-center gap-1 cursor-pointer shrink-0 transition-colors bg-[#FAF2E6] text-[#7C5018] hover:bg-[#EED9B9]"
                    title="Calcola e applica l'angolo ottimale"
                  >
                    <span>⭐</span>
                    <span className="hidden sm:inline">Auto</span>
                  </button>
                )}
              </div>
            )}
        </div>

        {/* VISTA 2: PANNELLO CONTROLLI / PARAMETRI / OTTIMIZZA / MATERIALI / FILARI */}
        <div
          className={`flex-1 lg:flex-initial min-h-0 w-full lg:w-[430px] bg-white border-t lg:border-t-0 lg:border-l border-stone-200 flex-col overflow-hidden ${
            mobileTab === 'disegno' ? 'hidden lg:flex' : 'flex'
          }`}
        >
          {/* Tab pannello desktop */}
          <div className="hidden lg:flex items-center border-b border-stone-200 bg-stone-50 p-1 text-xs font-semibold shrink-0">
            <button
              type="button"
              onClick={() => setMobileTab('parametri')}
              className={`flex-1 py-2 text-center rounded-lg transition-colors cursor-pointer ${
                activePanelTab === 'parametri' ? 'bg-white text-stone-900 shadow-xs' : 'text-stone-500 hover:text-stone-800'
              }`}
            >
              ⚙️ Sesto
            </button>
            <button
              type="button"
              onClick={() => setMobileTab('ottimizza')}
              className={`flex-1 py-2 text-center rounded-lg transition-colors flex items-center justify-center gap-1 cursor-pointer ${
                activePanelTab === 'ottimizza' ? 'bg-white text-[#244235] shadow-xs' : 'text-stone-500 hover:text-stone-800'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5 text-[#C98B3C]" />
              <span>Ottimizza</span>
            </button>
            <button
              type="button"
              onClick={() => setMobileTab('materiali')}
              className={`flex-1 py-2 text-center rounded-lg transition-colors cursor-pointer ${
                activePanelTab === 'materiali' ? 'bg-white text-stone-900 shadow-xs' : 'text-stone-500 hover:text-stone-800'
              }`}
            >
              📦 Materiali
            </button>
            <button
              type="button"
              onClick={() => setMobileTab('filari')}
              className={`flex-1 py-2 text-center rounded-lg transition-colors cursor-pointer ${
                activePanelTab === 'filari' ? 'bg-white text-stone-900 shadow-xs' : 'text-stone-500 hover:text-stone-800'
              }`}
            >
              📋 Filari
            </button>
          </div>

          {/* Area Contenuto Scrollabile */}
          <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-4">
            {/* SCHEDA 1: COLTURA, PRESET, FORMA, PARAMETRI & SESTO */}
            {activePanelTab === 'parametri' && (
              <div className="space-y-4 text-xs">
                {/* Selettore Coltura */}
                <div className="space-y-2">
                  <label className="block text-stone-700 font-bold">Coltura &amp; Specie</label>
                  <div className="flex flex-wrap gap-1.5">
                    {COLTURE_CAD_LABELS.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => applicaPreset(getDefaultPresetForColtura(c.id).id)}
                        className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-bold cursor-pointer transition-colors ${
                          colturaImpianto === c.id
                            ? 'bg-[#244235] text-white border-[#244235] shadow-xs'
                            : 'bg-stone-50 text-stone-700 border-stone-200 hover:bg-stone-100'
                        }`}
                      >
                        {c.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Preset Impianto consigliato */}
                <div className="bg-stone-50 p-3 rounded-xl border border-stone-200 space-y-1.5">
                  <label className="block text-stone-700 font-bold">Sistema / Modello Impianto</label>
                  <select
                    value={presetId}
                    onChange={(e) => applicaPreset(e.target.value)}
                    className="w-full h-10 px-2.5 text-xs bg-white border border-stone-300 rounded-lg font-semibold text-stone-900"
                  >
                    {PRESET_IMPIANTI.filter((p) => p.coltura === colturaImpianto || p.id === presetId).map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.nome}
                      </option>
                    ))}
                    <optgroup label="Tutti i modelli">
                      {PRESET_IMPIANTI.filter((p) => p.coltura !== colturaImpianto).map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.nome}
                        </option>
                      ))}
                    </optgroup>
                  </select>
                  {getPresetById(presetId)?.descrizione && (
                    <p className="text-[11px] text-stone-500 leading-relaxed">
                      {getPresetById(presetId)?.descrizione}
                    </p>
                  )}
                </div>

                {/* Geometria / Distribuzione piante */}
                <div>
                  <label className="block text-stone-700 font-bold mb-1.5">
                    Geometria di Squadro
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={() => setTipoForma('filare')}
                      className={`p-2 rounded-xl border text-center font-semibold cursor-pointer transition-all ${
                        tipoForma === 'filare' || tipoForma === 'fusetto_antigrandine' || tipoForma === 'siepe_superintensiva' || tipoForma === 'quadro_rettangolo' || tipoForma === 'vaso_libero'
                          ? 'border-[#244235] bg-[#E7EFEA] text-[#244235]'
                          : 'border-stone-200 text-stone-600 hover:bg-stone-50'
                      }`}
                    >
                      🌱 A File
                      <div className="text-[10px] text-stone-500 font-normal">Lineare / Quadro</div>
                    </button>
                    <button
                      type="button"
                      onClick={() => setTipoForma('tendone')}
                      className={`p-2 rounded-xl border text-center font-semibold cursor-pointer transition-all ${
                        tipoForma === 'tendone'
                          ? 'border-[#244235] bg-[#E7EFEA] text-[#244235]'
                          : 'border-stone-200 text-stone-600 hover:bg-stone-50'
                      }`}
                    >
                      🏛️ Pergola / Griglia
                      <div className="text-[10px] text-stone-500 font-normal">Tendone / Kiwi</div>
                    </button>
                    <button
                      type="button"
                      onClick={() => setTipoForma('quinconce')}
                      className={`p-2 rounded-xl border text-center font-semibold cursor-pointer transition-all ${
                        tipoForma === 'quinconce'
                          ? 'border-[#244235] bg-[#E7EFEA] text-[#244235]'
                          : 'border-stone-200 text-stone-600 hover:bg-stone-50'
                      }`}
                    >
                      🔺 Quinconce
                      <div className="text-[10px] text-stone-500 font-normal">Setto sfalsato</div>
                    </button>
                  </div>
                </div>

                {/* Sesto d'impianto o Maglia tendone */}
                {tipoForma === 'tendone' ? (
                  <div className="grid grid-cols-2 gap-3 bg-stone-50 p-3 rounded-xl border border-stone-200">
                    <div>
                      <label className="block text-stone-700 font-bold mb-1">Maglia X (m)</label>
                      <input
                        key={`mx_${presetId}`}
                        type="number"
                        step="0.1"
                        min="0.5"
                        max="12.0"
                        defaultValue={magliaX}
                        onChange={(e) => {
                          const v = parseFloat(e.target.value.replace(',', '.'));
                          if (Number.isFinite(v) && v >= 0.5) setMagliaX(v);
                        }}
                        onBlur={(e) => {
                          const v = parseFloat(e.target.value.replace(',', '.'));
                          const safe = Number.isFinite(v) && v >= 0.5 ? Math.min(12, v) : 2.5;
                          setMagliaX(safe);
                          e.target.value = String(safe);
                        }}
                        className="w-full h-10 px-3 border border-stone-300 rounded-lg text-sm font-semibold bg-white"
                      />
                    </div>
                    <div>
                      <label className="block text-stone-700 font-bold mb-1">Maglia Y (m)</label>
                      <input
                        key={`my_${presetId}`}
                        type="number"
                        step="0.1"
                        min="0.5"
                        max="12.0"
                        defaultValue={magliaY}
                        onChange={(e) => {
                          const v = parseFloat(e.target.value.replace(',', '.'));
                          if (Number.isFinite(v) && v >= 0.5) setMagliaY(v);
                        }}
                        onBlur={(e) => {
                          const v = parseFloat(e.target.value.replace(',', '.'));
                          const safe = Number.isFinite(v) && v >= 0.5 ? Math.min(12, v) : 2.5;
                          setMagliaY(safe);
                          e.target.value = String(safe);
                        }}
                        className="w-full h-10 px-3 border border-stone-300 rounded-lg text-sm font-semibold bg-white"
                      />
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-stone-700 font-bold mb-1">Interfila (m)</label>
                      <input
                        key={`int_${presetId}`}
                        type="number"
                        step="0.1"
                        min="0.8"
                        max="15.0"
                        defaultValue={distanzaInterfilaM}
                        onChange={(e) => {
                          const v = parseFloat(e.target.value.replace(',', '.'));
                          if (Number.isFinite(v) && v >= 0.8) setDistanzaInterfilaM(v);
                        }}
                        onBlur={(e) => {
                          const v = parseFloat(e.target.value.replace(',', '.'));
                          const safe = Number.isFinite(v) && v >= 0.8 ? Math.min(15, v) : 2.4;
                          setDistanzaInterfilaM(safe);
                          e.target.value = String(safe);
                        }}
                        className="w-full h-10 px-3 border border-stone-300 rounded-lg text-sm font-semibold focus:ring-1 focus:ring-[#244235]"
                      />
                      <span className="text-[10px] text-stone-500">Distanza tra le file</span>
                    </div>

                    <div>
                      <label className="block text-stone-700 font-bold mb-1">Sulla Fila (m)</label>
                      <input
                        key={`fil_${presetId}`}
                        type="number"
                        step="0.1"
                        min="0.3"
                        max="15.0"
                        defaultValue={distanzaFilaM}
                        onChange={(e) => {
                          const v = parseFloat(e.target.value.replace(',', '.'));
                          if (Number.isFinite(v) && v >= 0.3) setDistanzaFilaM(v);
                        }}
                        onBlur={(e) => {
                          const v = parseFloat(e.target.value.replace(',', '.'));
                          const safe = Number.isFinite(v) && v >= 0.3 ? Math.min(15, v) : 0.9;
                          setDistanzaFilaM(safe);
                          e.target.value = String(safe);
                        }}
                        className="w-full h-10 px-3 border border-stone-300 rounded-lg text-sm font-semibold focus:ring-1 focus:ring-[#244235]"
                      />
                      <span className="text-[10px] text-stone-500">Distanza tra piante</span>
                    </div>
                  </div>
                )}

                {/* Strutture e Dotazioni Materiali */}
                <div className="p-3 bg-stone-50 rounded-xl border border-stone-200 space-y-2">
                  <label className="block text-stone-800 font-bold">Strutture &amp; Dotazioni in Distinta</label>
                  <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                    <label className="flex items-center gap-1.5 bg-white p-2 rounded-lg border border-stone-200 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={haPalificazione}
                        onChange={(e) => setHaPalificazione(e.target.checked)}
                        className="w-3.5 h-3.5 accent-[#244235]"
                      />
                      <span className="font-semibold text-stone-800">Palificazione</span>
                    </label>
                    <label className="flex items-center gap-1.5 bg-white p-2 rounded-lg border border-stone-200 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={haFili}
                        onChange={(e) => setHaFili(e.target.checked)}
                        className="w-3.5 h-3.5 accent-[#244235]"
                      />
                      <span className="font-semibold text-stone-800">Fili portanti</span>
                    </label>
                    <label className="flex items-center gap-1.5 bg-white p-2 rounded-lg border border-stone-200 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={haIrrigazione}
                        onChange={(e) => setHaIrrigazione(e.target.checked)}
                        className="w-3.5 h-3.5 accent-[#244235]"
                      />
                      <span className="font-semibold text-stone-800">Irrigazione</span>
                    </label>
                    <label className="flex items-center gap-1.5 bg-white p-2 rounded-lg border border-stone-200 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={haReteAntigrandine}
                        onChange={(e) => setHaReteAntigrandine(e.target.checked)}
                        className="w-3.5 h-3.5 accent-[#244235]"
                      />
                      <span className="font-semibold text-stone-800">Rete antigrandine</span>
                    </label>
                    <label className="flex items-center gap-1.5 bg-white p-2 rounded-lg border border-stone-200 cursor-pointer col-span-2">
                      <input
                        type="checkbox"
                        checked={haShelter}
                        onChange={(e) => setHaShelter(e.target.checked)}
                        className="w-3.5 h-3.5 accent-[#244235]"
                      />
                      <span className="font-semibold text-stone-800">Shelter / Protezioni singole tronco</span>
                    </label>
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
                      className="text-[11px] font-bold text-[#244235] hover:underline flex items-center gap-1 cursor-pointer"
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
                    onChange={(e) => setAngoloGradi(parseInt(e.target.value, 10))}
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
                    <label className="block text-stone-700 font-bold mb-1">Capezzagna Testata (m)</label>
                    <input
                      key={`ct_${presetId}`}
                      type="number"
                      step="0.5"
                      min="0"
                      max="15.0"
                      defaultValue={capezzagnaTestataM}
                      onChange={(e) => {
                        const v = parseFloat(e.target.value.replace(',', '.'));
                        if (Number.isFinite(v) && v >= 0) setCapezzagnaTestataM(v);
                      }}
                      onBlur={(e) => {
                        const v = parseFloat(e.target.value.replace(',', '.'));
                        const safe = Number.isFinite(v) && v >= 0 ? Math.min(15, v) : 4.5;
                        setCapezzagnaTestataM(safe);
                        e.target.value = String(safe);
                      }}
                      className="w-full h-10 px-3 border border-stone-300 rounded-lg text-xs font-semibold"
                    />
                    <span className="text-[10px] text-stone-500">Spazio svolta trattore</span>
                  </div>

                  <div>
                    <label className="block text-stone-700 font-bold mb-1">Franco Laterale (m)</label>
                    <input
                      key={`cl_${presetId}`}
                      type="number"
                      step="0.5"
                      min="0"
                      max="10.0"
                      defaultValue={capezzagnaLateraleM}
                      onChange={(e) => {
                        const v = parseFloat(e.target.value.replace(',', '.'));
                        if (Number.isFinite(v) && v >= 0) setCapezzagnaLateraleM(v);
                      }}
                      onBlur={(e) => {
                        const v = parseFloat(e.target.value.replace(',', '.'));
                        const safe = Number.isFinite(v) && v >= 0 ? Math.min(10, v) : 1.5;
                        setCapezzagnaLateraleM(safe);
                        e.target.value = String(safe);
                      }}
                      className="w-full h-10 px-3 border border-stone-300 rounded-lg text-xs font-semibold"
                    />
                    <span className="text-[10px] text-stone-500">Bordi di confine</span>
                  </div>
                </div>

                {/* Parametri avanzati */}
                <div className="pt-2 border-t border-stone-200 grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <div>
                    <label className="block text-stone-700 font-semibold mb-1">Piante/Posta</label>
                    <input
                      key={`cpp_${presetId}`}
                      type="number"
                      min="1"
                      max="4"
                      defaultValue={ceppiPerPosta}
                      onChange={(e) => {
                        const v = parseInt(e.target.value, 10);
                        if (Number.isFinite(v) && v >= 1) setCeppiPerPosta(v);
                      }}
                      onBlur={(e) => {
                        const v = parseInt(e.target.value, 10);
                        const safe = Number.isFinite(v) && v >= 1 ? Math.min(4, v) : 1;
                        setCeppiPerPosta(safe);
                        e.target.value = String(safe);
                      }}
                      className="w-full h-9 px-2 border border-stone-300 rounded-md text-xs font-semibold"
                    />
                  </div>
                  <div>
                    <label className="block text-stone-700 font-semibold mb-1">Passo Pali (m)</label>
                    <input
                      key={`ppi_${presetId}`}
                      type="number"
                      step="0.5"
                      min="2.0"
                      max="15.0"
                      defaultValue={distanzaPaliIntermediM}
                      onChange={(e) => {
                        const v = parseFloat(e.target.value.replace(',', '.'));
                        if (Number.isFinite(v) && v >= 2) setDistanzaPaliIntermediM(v);
                      }}
                      onBlur={(e) => {
                        const v = parseFloat(e.target.value.replace(',', '.'));
                        const safe = Number.isFinite(v) && v >= 2 ? Math.min(15, v) : 5.0;
                        setDistanzaPaliIntermediM(safe);
                        e.target.value = String(safe);
                      }}
                      className="w-full h-9 px-2 border border-stone-300 rounded-md text-xs font-semibold"
                    />
                  </div>
                  <div>
                    <label className="block text-stone-700 font-semibold mb-1">Coppie Fili</label>
                    <input
                      key={`cf_${presetId}`}
                      type="number"
                      min="0"
                      max="5"
                      defaultValue={coppieFiliContenimento}
                      onChange={(e) => {
                        const v = parseInt(e.target.value, 10);
                        if (Number.isFinite(v) && v >= 0) setCoppieFiliContenimento(v);
                      }}
                      onBlur={(e) => {
                        const v = parseInt(e.target.value, 10);
                        const safe = Number.isFinite(v) && v >= 0 ? Math.min(5, v) : 0;
                        setCoppieFiliContenimento(safe);
                        e.target.value = String(safe);
                      }}
                      className="w-full h-9 px-2 border border-stone-300 rounded-md text-xs font-semibold"
                    />
                  </div>
                  <div>
                    <label className="block text-stone-700 font-semibold mb-1">Scarto (%)</label>
                    <input
                      type="number"
                      min="0"
                      max="20"
                      value={scartoVitiPct}
                      onChange={(e) => {
                        if (e.target.value === '') {
                          setScartoVitiPct(0);
                          return;
                        }
                        const v = parseInt(e.target.value, 10);
                        if (Number.isFinite(v) && v >= 0) setScartoVitiPct(Math.min(20, v));
                      }}
                      className="w-full h-9 px-2 border border-stone-300 rounded-md text-xs font-semibold"
                    />
                  </div>
                </div>

                {/* Ostacoli ed esclusioni registrate */}
                {ostacoli.length > 0 && (
                  <div className="pt-2 border-t border-stone-200">
                    <label className="block text-stone-700 font-bold mb-1.5">
                      Ostacoli ed Esclusioni ({ostacoli.length})
                    </label>
                    <div className="space-y-1.5">
                      {ostacoli.map((o) => (
                        <div key={o.id} className="flex items-center justify-between p-2 bg-stone-50 rounded-lg border border-stone-200 text-xs">
                          <span className="font-semibold text-stone-800">
                            {o.tipo === 'strada_carraia' ? '🛣️' : '🏚️'} {o.nome}
                          </span>
                          <button
                            type="button"
                            onClick={() => setOstacoli((prev) => prev.filter((item) => item.id !== o.id))}
                            className="text-rose-600 hover:text-rose-800 p-1 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Misure Lati Poligono */}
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
                          <span className="font-bold text-stone-900">{dist.toFixed(1)} m</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* SCHEDA 2: AUTO-OTTIMIZZATORE */}
            {activePanelTab === 'ottimizza' && (
              <div className="space-y-3 text-xs">
                <div className="p-3 bg-[#FAF2E6] rounded-xl border border-[#E8CFA8] text-[#7C5018] space-y-1">
                  <div className="font-bold flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-[#9E6822]" />
                    <span>Ottimizzazione Automatica Orientamento</span>
                  </div>
                  <p className="text-[11px] text-[#7C5018]">
                    Simulazione a 360° per calcolare l'inclinazione più efficiente in base a capienza o manovrabilità.
                  </p>
                </div>

                <div className="space-y-2">
                  {proposteOrientamento.map((p, idx) => (
                    <div
                      key={idx}
                      className={`p-3 rounded-xl border transition-all ${
                        angoloGradi === p.angoloGradi
                          ? 'border-[#244235] bg-[#E7EFEA]/80 shadow-xs'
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

            {/* SCHEDA 3: DISTINTA MATERIALI DINAMICA (BOM) & PREVENTIVO */}
            {activePanelTab === 'materiali' && progettoCalcolato && (
              <div className="space-y-3 text-xs">
                <div className="p-3.5 bg-[#244235] text-white rounded-xl shadow-xs space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] text-[#BFD5C8]">Preventivo Stimato Materiali Impianto</span>
                    {Object.keys(prezziOverride).length > 0 && (
                      <button
                        type="button"
                        onClick={() => setPrezziOverride({})}
                        className="text-[10px] font-bold text-[#E8CFA8] hover:text-white flex items-center gap-1 cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>Ripristina prezzi</span>
                      </button>
                    )}
                  </div>
                  <div className="text-xl font-black tabular-nums">
                    € {progettoCalcolato.costoTotaleStimatoEuro?.toLocaleString('it-IT', { minimumFractionDigits: 2 })}
                  </div>
                  <span className="text-[10px] text-stone-300">
                    (~€ {Math.round((progettoCalcolato.costoTotaleStimatoEuro || 0) / (progettoCalcolato.superficieNettaVitataHa || 1)).toLocaleString('it-IT')} / ettaro · {progettoCalcolato.superficieNettaVitataHa} ha netti)
                  </span>
                </div>

                {(!progettoCalcolato.distintaMateriali || progettoCalcolato.distintaMateriali.length === 0) ? (
                  <div className="p-4 text-center text-stone-500 border border-stone-200 rounded-xl bg-stone-50">
                    Disegna almeno 3 vertici validi per calcolare la distinta materiali.
                  </div>
                ) : (
                  <div className="divide-y divide-stone-100 border border-stone-200 rounded-xl overflow-hidden bg-white">
                    {progettoCalcolato.distintaMateriali.map((voce) => {
                      const hasOverride = prezziOverride[voce.codice] !== undefined;
                      return (
                        <div key={voce.codice} className="p-2.5 space-y-1.5">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="font-bold text-stone-900 leading-tight">{voce.nome}</div>
                              {voce.nota && <div className="text-[10px] text-stone-500">{voce.nota}</div>}
                            </div>
                            <span className="font-bold text-stone-900 tabular-nums shrink-0">
                              {voce.quantita.toLocaleString('it-IT')} {voce.unita}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-2 text-[11px] bg-stone-50 px-2 py-1 rounded-lg border border-stone-200/70">
                            <div className="flex items-center gap-1.5">
                              <span className="text-stone-500">Prezzo/{voce.unita}: €</span>
                              <input
                                key={`${voce.codice}_${hasOverride ? 'ov' : voce.costoUnitarioEuro}`}
                                type="number"
                                step="0.05"
                                min="0"
                                defaultValue={voce.costoUnitarioEuro}
                                onBlur={(e) => {
                                  const v = parseFloat(e.target.value.replace(',', '.'));
                                  if (Number.isFinite(v) && v >= 0 && v !== voce.costoUnitarioEuro) {
                                    setPrezziOverride((prev) => ({
                                      ...prev,
                                      [voce.codice]: Math.round(v * 100) / 100,
                                    }));
                                  }
                                }}
                                aria-label={`Prezzo ${voce.nome}`}
                                className={`w-16 h-6 px-1.5 text-right font-bold tabular-nums bg-white border rounded ${
                                  hasOverride ? 'border-[#C98B3C] text-[#7C5018]' : 'border-stone-300 text-stone-900'
                                }`}
                              />
                            </div>
                            <span className="font-extrabold text-[#244235] tabular-nums">
                              € {voce.costoTotaleEuro.toLocaleString('it-IT', { minimumFractionDigits: 2 })}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                <button
                  type="button"
                  onClick={scaricaPdfSquadro}
                  className="w-full py-2.5 px-3 rounded-xl border border-stone-300 hover:bg-stone-50 text-stone-800 font-bold flex items-center justify-center gap-2 cursor-pointer shadow-xs"
                >
                  <FileDown className="w-4 h-4 text-[#244235]" />
                  <span>Scarica PDF Piano di Squadro &amp; Preventivo</span>
                </button>
              </div>
            )}

            {/* SCHEDA 4: TABELLA FILARI & SQUADRO */}
            {activePanelTab === 'filari' && progettoCalcolato && (
              <div className="space-y-2 text-xs">
                <div className="text-stone-500 text-[11px] mb-2">
                  Picchettamento dal vivo: lunghezza e piante per ogni singola fila.
                </div>
                <div className="space-y-1.5">
                  {progettoCalcolato.filariDettaglio.map((f) => {
                    const singolare = (progettoCalcolato.etichettaPianta || 'Piante').split('/')[0].trim().toLowerCase();
                    return (
                      <div
                        key={f.id}
                        className="p-2.5 bg-stone-50 hover:bg-stone-100 rounded-xl border border-stone-200 flex items-center justify-between font-mono"
                      >
                        <div>
                          <div className="font-bold text-stone-900 font-sans">
                            Fila #{f.filareNumero} {f.subIndice ? `(${f.subIndice})` : ''}
                          </div>
                          <div className="text-[10px] text-stone-500 font-sans">
                            {haPalificazione
                              ? `${f.numeroPaliIntermedi} pali intermedi • 2 testate`
                              : 'Nessuna palificazione'}
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="font-bold text-[#6B2D3A]">{f.lunghezzaM.toFixed(1)} m</div>
                          <div className="text-[10px] text-[#244235] font-bold">
                            {f.numeroViti} {singolare}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 4. FOOTER AZIONI SEMPRE VISIBILE CON SAFE-AREA INFERIORE */}
      <footer className="pt-3 pl-[max(0.75rem,env(safe-area-inset-left,0px))] pr-[max(0.75rem,env(safe-area-inset-right,0px))] pb-[max(0.75rem,env(safe-area-inset-bottom,0px))] border-t border-stone-200 bg-white shrink-0 shadow-sm">
        <div className="max-w-7xl mx-auto grid grid-cols-2 gap-2">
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
            className="w-full py-2.5 rounded-xl bg-[#244235] hover:bg-[#1A3127] text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer shadow-xs"
          >
            <Coins className="w-4 h-4 text-[#E8CFA8]" />
            <span>Invia a Spese Terreno</span>
          </button>
        </div>
      </footer>
      {/* Modal correzione manuale lunghezze lati */}
      <Modal
        isOpen={modalModificaLati}
        onClose={() => {
          setModalModificaLati(false);
          setLatoSelezionatoIdx(null);
        }}
        title="Misura e Correggi Lati del Terreno"
        maxWidth="md"
      >
        <div className="space-y-4">
          <p className="text-xs text-stone-600">
            Seleziona un lato e imposta la lunghezza esatta rilevata con metro o rullina metrica. L'angolo di orientamento del lato verrà preservato.
          </p>

          {/* Elenco lati del perimetro */}
          <div className="space-y-2">
            {vertici.map((v, i) => {
              if (vertici.length < 2) return null;
              const nextIdx = (i + 1) % vertici.length;
              const next = vertici[nextIdx];
              const dist = Math.hypot(next.x - v.x, next.y - v.y);
              const isSelected = latoSelezionatoIdx === i;

              return (
                <div
                  key={i}
                  onClick={() => {
                    setLatoSelezionatoIdx(i);
                    setNuovaLunghezzaInput(dist.toFixed(1));
                  }}
                  className={`p-3 rounded-xl border transition-all cursor-pointer flex items-center justify-between ${
                    isSelected
                      ? 'border-[#244235] bg-[#E7EFEA]/70 shadow-xs ring-1 ring-[#244235]'
                      : 'border-stone-200 hover:border-stone-300 bg-white'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <span className="w-6 h-6 rounded-full bg-[#244235] text-white text-[11px] font-bold flex items-center justify-center shrink-0">
                      {i + 1}
                    </span>
                    <span className="text-xs font-semibold text-stone-400">➔</span>
                    <span className="w-6 h-6 rounded-full bg-[#244235] text-white text-[11px] font-bold flex items-center justify-center shrink-0">
                      {nextIdx + 1}
                    </span>
                    <span className="text-xs font-medium text-stone-700 ml-1">
                      Lato {i + 1}-{nextIdx + 1}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-stone-900 font-mono">
                      {dist.toFixed(1)} m
                    </span>
                    <span className={`px-2 py-0.5 text-[11px] rounded-lg font-semibold ${
                      isSelected ? 'bg-[#244235] text-white' : 'bg-stone-100 text-stone-700'
                    }`}>
                      {isSelected ? 'Attivo' : 'Scegli'}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Editor lato selezionato */}
          {latoSelezionatoIdx !== null && (
            <div className="p-4 bg-stone-50 border border-stone-200 rounded-2xl space-y-3.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-stone-800 flex items-center gap-1.5">
                  <Ruler className="w-3.5 h-3.5 text-[#244235]" />
                  Modifica Lato {latoSelezionatoIdx + 1} ➔ {((latoSelezionatoIdx + 1) % vertici.length) + 1}
                </span>
                <span className="text-[11px] text-stone-500">
                  Attuale: {Math.hypot(
                    vertici[((latoSelezionatoIdx + 1) % vertici.length)].x - vertici[latoSelezionatoIdx].x,
                    vertici[((latoSelezionatoIdx + 1) % vertici.length)].y - vertici[latoSelezionatoIdx].y
                  ).toFixed(1)} m
                </span>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-stone-700 mb-1">
                  Nuova lunghezza desiderata (metri):
                </label>
                <div className="relative">
                  <input
                    type="number"
                    step="0.1"
                    min="1"
                    max="5000"
                    value={nuovaLunghezzaInput}
                    onChange={(e) => setNuovaLunghezzaInput(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-stone-300 rounded-xl text-base font-bold text-stone-900 focus:outline-hidden focus:ring-2 focus:ring-[#244235]"
                    placeholder="Es. 52.5"
                    autoFocus
                  />
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-stone-400">
                    metri
                  </span>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-stone-700 mb-1.5">
                  Come allungare / accorciare il lato:
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5 text-xs">
                  <button
                    type="button"
                    onClick={() => setModalitaAllungamento('sposta_secondo')}
                    className={`p-2 rounded-xl border text-left transition-all cursor-pointer ${
                      modalitaAllungamento === 'sposta_secondo'
                        ? 'border-[#244235] bg-white font-bold text-stone-900 shadow-xs ring-1 ring-[#244235]'
                        : 'border-stone-200 bg-stone-100/60 text-stone-600'
                    }`}
                  >
                    <div className="font-semibold">Verso V{((latoSelezionatoIdx + 1) % vertici.length) + 1}</div>
                    <div className="text-[10px] text-stone-500 font-normal">Sposta V{((latoSelezionatoIdx + 1) % vertici.length) + 1}, V{latoSelezionatoIdx + 1} fermo</div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setModalitaAllungamento('sposta_primo')}
                    className={`p-2 rounded-xl border text-left transition-all cursor-pointer ${
                      modalitaAllungamento === 'sposta_primo'
                        ? 'border-[#244235] bg-white font-bold text-stone-900 shadow-xs ring-1 ring-[#244235]'
                        : 'border-stone-200 bg-stone-100/60 text-stone-600'
                    }`}
                  >
                    <div className="font-semibold">Verso V{latoSelezionatoIdx + 1}</div>
                    <div className="text-[10px] text-stone-500 font-normal">Sposta V{latoSelezionatoIdx + 1}, V{((latoSelezionatoIdx + 1) % vertici.length) + 1} fermo</div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setModalitaAllungamento('simmetrico')}
                    className={`p-2 rounded-xl border text-left transition-all cursor-pointer ${
                      modalitaAllungamento === 'simmetrico'
                        ? 'border-[#244235] bg-white font-bold text-stone-900 shadow-xs ring-1 ring-[#244235]'
                        : 'border-stone-200 bg-stone-100/60 text-stone-600'
                    }`}
                  >
                    <div className="font-semibold">Simmetrico</div>
                    <div className="text-[10px] text-stone-500 font-normal">Allunga dal centro</div>
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setLatoSelezionatoIdx(null)}
                  className="px-3 py-1.5 rounded-xl border border-stone-200 bg-white hover:bg-stone-50 text-xs font-semibold text-stone-700 cursor-pointer"
                >
                  Annulla
                </button>
                <button
                  type="button"
                  onClick={handleApplicaLunghezzaLato}
                  className="px-4 py-1.5 rounded-xl bg-[#244235] hover:bg-[#1A3127] text-white text-xs font-bold shadow-xs cursor-pointer"
                >
                  Applica Misura
                </button>
              </div>
            </div>
          )}
        </div>
      </Modal>

      {/* Modal Gestione ed Eliminazione Ostacoli (Strade e Tare) */}
      <Modal
        isOpen={modalGestioneOstacoli}
        onClose={() => setModalGestioneOstacoli(false)}
        title={`Strade e Tare Escluse (${ostacoli.length})`}
        maxWidth="md"
      >
        <div className="space-y-4">
          <p className="text-xs text-stone-600">
            Le strade carraie e le tare (ruderi, rocce o zone non vitate) vengono escluse automaticamente dal computo dei filari, delle viti e dei materiali.
          </p>

          {ostacoli.length === 0 ? (
            <div className="p-8 text-center bg-stone-50 border border-stone-200 rounded-2xl">
              <div className="w-10 h-10 rounded-full bg-stone-200 flex items-center justify-center mx-auto mb-2 text-stone-500">
                <Trash2 className="w-5 h-5" />
              </div>
              <p className="text-xs font-bold text-stone-700">Nessun ostacolo registrato</p>
              <p className="text-[11px] text-stone-500 mt-1 max-w-xs mx-auto">
                Usa i pulsanti <strong>+ Strada</strong> o <strong>+ Tara</strong> nella barra strumenti per tracciare strade o tare direttamente sulla mappa o sul CAD.
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {ostacoli.map((o) => (
                <div
                  key={o.id}
                  className="p-3 bg-stone-50 border border-stone-200 rounded-xl flex items-center justify-between gap-3"
                >
                  <div className="min-w-0 flex items-center gap-2.5">
                    <span className="text-xl shrink-0">
                      {o.tipo === 'strada_carraia' ? '🛣️' : '🏚️'}
                    </span>
                    <div className="min-w-0">
                      <div className="font-bold text-stone-800 text-xs truncate">{o.nome}</div>
                      <div className="text-[11px] text-stone-500">
                        {o.tipo === 'strada_carraia'
                          ? `Strada carraia (${o.lineaGuida?.length || 0} punti · larghezza ${o.larghezzaStradaM || 3.5}m)`
                          : `Tara / Rudere (${o.vertici?.length || 0} vertici · franco ${o.francoRispettoM || 1.5}m)`}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setOstacoli((prev) => prev.filter((item) => item.id !== o.id));
                      mostraToast({ messaggio: `${o.nome} eliminata`, tipo: 'info' });
                    }}
                    className="px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 font-semibold text-xs flex items-center gap-1 shrink-0 cursor-pointer transition-colors"
                    title="Elimina questo ostacolo"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Elimina</span>
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className="flex items-center justify-between pt-2 border-t border-stone-200">
            {ostacoli.length > 0 ? (
              <button
                type="button"
                onClick={() => setConfermaAzione({ tipo: 'elimina_tutti_ostacoli' })}
                className="px-3 py-1.5 rounded-xl border border-rose-200 hover:bg-rose-50 text-rose-700 text-xs font-semibold flex items-center gap-1 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Elimina Tutti</span>
              </button>
            ) : <div />}

            <button
              type="button"
              onClick={() => setModalGestioneOstacoli(false)}
              className="px-4 py-1.5 rounded-xl bg-stone-800 hover:bg-stone-900 text-white text-xs font-bold cursor-pointer"
            >
              Chiudi
            </button>
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        isOpen={confermaAzione !== null}
        onClose={() => setConfermaAzione(null)}
        onConfirm={() => {
          if (!confermaAzione) return;
          if (confermaAzione.tipo === 'azzera_tutto') {
            setVertici([]);
            setOstacoli([]);
            setModalitaAggiunta('vertice_perimetro');
            mostraToast({ messaggio: 'Perimetro e ostacoli azzerati', tipo: 'info' });
          } else if (confermaAzione.tipo === 'elimina_ostacolo') {
            setOstacoli((prev) => prev.filter((item) => item.id !== confermaAzione.id));
            mostraToast({ messaggio: `${confermaAzione.nome} eliminata`, tipo: 'info' });
          } else if (confermaAzione.tipo === 'elimina_tutti_ostacoli') {
            setOstacoli([]);
            mostraToast({ messaggio: 'Tutti gli ostacoli sono stati rimossi', tipo: 'info' });
          }
          setConfermaAzione(null);
        }}
        titolo={
          confermaAzione?.tipo === 'azzera_tutto'
            ? 'Azzera perimetro e ostacoli'
            : confermaAzione?.tipo === 'elimina_tutti_ostacoli'
            ? 'Elimina tutti gli ostacoli'
            : 'Elimina ostacolo'
        }
        messaggio={
          confermaAzione?.tipo === 'azzera_tutto'
            ? ostacoli.length > 0
              ? 'Sei sicuro di voler azzerare il perimetro e tutti gli ostacoli interni (strade e tare)?'
              : 'Sei sicuro di voler eliminare tutti i vertici e ridisegnare il perimetro da zero?'
            : confermaAzione?.tipo === 'elimina_tutti_ostacoli'
            ? 'Vuoi davvero eliminare tutti gli ostacoli (strade e tare)?'
            : `Vuoi eliminare questo ostacolo (${confermaAzione?.nome || ''})?`
        }
        testoConferma="Conferma"
        variante="danger"
      />
    </div>
  );
};
