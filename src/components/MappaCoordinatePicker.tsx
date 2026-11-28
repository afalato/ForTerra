// SPDX-License-Identifier: AGPL-3.0-or-later
import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { MapPin, Search, Crosshair, Check, X, Loader2 } from 'lucide-react';
import { cercaCoordinateComune, ComuneSearchResult } from '../domain/meteoAgronomico';

export interface MappaCoordinatePickerProps {
  isOpen: boolean;
  onClose: () => void;
  latIniziale?: number;
  lngIniziale?: number;
  nomeTerreno?: string;
  onConfermaCoordinate: (lat: number, lng: number) => void;
}

export const MappaCoordinatePicker: React.FC<MappaCoordinatePickerProps> = ({
  isOpen,
  onClose,
  latIniziale,
  lngIniziale,
  nomeTerreno,
  onConfermaCoordinate,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const searchTimeoutRef = useRef<any>(null);
  const latestQueryRef = useRef<string>('');

  // Coordinate selezionate correnti
  const [latSel, setLatSel] = useState<number>(latIniziale || 40.85);
  const [lngSel, setLngSel] = useState<number>(lngIniziale || 14.26);

  // Ricerca comune
  const [query, setQuery] = useState('');
  const [risultati, setRisultati] = useState<ComuneSearchResult[]>([]);
  const [inRicerca, setInRicerca] = useState(false);
  const [inRilevamentoGps, setInRilevamentoGps] = useState(false);
  const [erroreGps, setErroreGps] = useState<string | null>(null);

  const initCoordsRef = useRef({ latIniziale, lngIniziale });
  useEffect(() => {
    initCoordsRef.current = { latIniziale, lngIniziale };
  }, [latIniziale, lngIniziale]);

  useEffect(() => {
    if (isOpen) {
      queueMicrotask(() => {
        setLatSel(latIniziale || 40.85);
        setLngSel(lngIniziale || 14.26);
        setQuery('');
        setRisultati([]);
        setErroreGps(null);
      });
    }
  }, [isOpen, latIniziale, lngIniziale]);

  useEffect(() => {
    if (!isOpen) {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
        markerRef.current = null;
      }
      return;
    }

    const timer = setTimeout(() => {
      if (!containerRef.current || mapInstanceRef.current) return;

      const { latIniziale: iLat, lngIniziale: iLng } = initCoordsRef.current;
      const defaultLat = iLat || 40.85;
      const defaultLng = iLng || 14.26;
      const initialZoom = iLat && iLng ? 14 : 9;

      const map = L.map(containerRef.current, {
        center: [defaultLat, defaultLng],
        zoom: initialZoom,
        zoomControl: true,
        maxZoom: 22,
      });

      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxNativeZoom: 19,
        maxZoom: 22,
        attribution: '&copy; OpenStreetMap contributors',
      }).addTo(map);

      // Icona personalizzata stile ForTerra
      const customIcon = L.divIcon({
        className: 'custom-map-pin',
        html: `
          <div style="transform: translate(-50%, -100%);">
            <div style="background-color: #244235; border: 2px solid #ffffff; width: 34px; height: 34px; border-radius: 50% 50% 50% 0; transform: rotate(-45deg); display: flex; align-items: center; justify-content: center; box-shadow: 0 4px 10px rgba(0,0,0,0.3);">
              <div style="width: 10px; height: 10px; background-color: #ffffff; border-radius: 50%;"></div>
            </div>
          </div>
        `,
        iconSize: [34, 34],
        iconAnchor: [0, 0],
      });

      const marker = L.marker([defaultLat, defaultLng], {
        icon: customIcon,
        draggable: true,
      }).addTo(map);

      marker.on('dragend', () => {
        const pos = marker.getLatLng();
        const nLat = Number(pos.lat.toFixed(4));
        const nLng = Number(pos.lng.toFixed(4));
        setLatSel(nLat);
        setLngSel(nLng);
      });

      map.on('click', (e: L.LeafletMouseEvent) => {
        const nLat = Number(e.latlng.lat.toFixed(4));
        const nLng = Number(e.latlng.lng.toFixed(4));
        marker.setLatLng([nLat, nLng]);
        setLatSel(nLat);
        setLngSel(nLng);
      });

      mapInstanceRef.current = map;
      markerRef.current = marker;

      setTimeout(() => {
        map.invalidateSize();
      }, 200);
    }, 50);

    return () => {
      clearTimeout(timer);
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
        markerRef.current = null;
      }
    };
  }, [isOpen]);

  const handleCerca = (txt: string) => {
    setQuery(txt);
    latestQueryRef.current = txt;
    if (searchTimeoutRef.current) clearTimeout(searchTimeoutRef.current);

    if (txt.trim().length >= 3) {
      setInRicerca(true);
      searchTimeoutRef.current = setTimeout(async () => {
        try {
          const res = await cercaCoordinateComune(txt);
          if (latestQueryRef.current === txt) {
            setRisultati(res);
          }
        } finally {
          if (latestQueryRef.current === txt) {
            setInRicerca(false);
          }
        }
      }, 300);
    } else {
      setRisultati([]);
      setInRicerca(false);
    }
  };

  const selezionaComune = (c: ComuneSearchResult) => {
    const nLat = Number(c.lat.toFixed(4));
    const nLng = Number(c.lng.toFixed(4));
    setLatSel(nLat);
    setLngSel(nLng);
    setQuery(c.nome);
    setRisultati([]);

    if (mapInstanceRef.current && markerRef.current) {
      mapInstanceRef.current.setView([nLat, nLng], 14, { animate: true });
      markerRef.current.setLatLng([nLat, nLng]);
    }
  };

  const rilevaGps = () => {
    if (!navigator.geolocation) {
      setErroreGps('Geolocalizzazione non supportata su questo dispositivo');
      return;
    }
    setInRilevamentoGps(true);
    setErroreGps(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setInRilevamentoGps(false);
        const nLat = Number(pos.coords.latitude.toFixed(4));
        const nLng = Number(pos.coords.longitude.toFixed(4));
        setLatSel(nLat);
        setLngSel(nLng);
        if (mapInstanceRef.current && markerRef.current) {
          mapInstanceRef.current.setView([nLat, nLng], 15, { animate: true });
          markerRef.current.setLatLng([nLat, nLng]);
        }
      },
      (err) => {
        setInRilevamentoGps(false);
        setErroreGps(err.code === 1 ? 'Permesso GPS negato' : 'Impossibile rilevare la posizione');
      },
      { timeout: 8000, enableHighAccuracy: true }
    );
  };

  if (!isOpen) return null;

  const latLabel = `${Math.abs(latSel).toFixed(4)}°${latSel >= 0 ? 'N' : 'S'}`;
  const lngLabel = `${Math.abs(lngSel).toFixed(4)}°${lngSel >= 0 ? 'E' : 'W'}`;

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center p-0 sm:p-4 pt-[max(0.75rem,env(safe-area-inset-top,0px))] pl-[env(safe-area-inset-left,0px)] pr-[env(safe-area-inset-right,0px)] bg-stone-900/60 backdrop-blur-xs overflow-hidden overscroll-none animate-fade-in"
    >
      <div className="bg-white rounded-t-[20px] sm:rounded-2xl shadow-xl w-full max-w-3xl overflow-hidden flex flex-col max-h-[calc(100dvh-max(0.75rem,env(safe-area-inset-top,0px)))] sm:max-h-[90dvh] border-t sm:border border-stone-200">
        {/* Intestazione */}
        <div className="px-5 py-4 border-b border-stone-200 flex items-center justify-between gap-3 bg-stone-50">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-[#244235] text-white flex items-center justify-center shrink-0">
              <MapPin className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base font-bold text-stone-900">
                Seleziona coordinate dalla mappa
              </h3>
              <p className="text-xs text-stone-500">
                {nomeTerreno ? `Posizionamento di "${nomeTerreno}"` : 'Tocca sulla mappa o trascina il cursore verde'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-10 h-10 rounded-lg hover:bg-stone-200 text-stone-500 hover:text-stone-800 flex items-center justify-center cursor-pointer transition-colors"
            aria-label="Chiudi mappa"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Barra di ricerca e GPS rapido */}
        <div className="relative z-30 p-3 bg-white border-b border-stone-200 flex flex-col sm:flex-row items-center gap-2">
          <div className="relative flex-1 w-full">
            <Search className="w-4 h-4 text-stone-400 absolute left-3 top-3" />
            <input
              type="text"
              placeholder="Cerca comune o località (es. Montalcino, Taurasi, Ischia, Gaeta)..."
              value={query}
              onChange={(e) => handleCerca(e.target.value)}
              className="w-full h-10 pl-9 pr-3 text-xs bg-stone-50 border border-stone-300 rounded-lg focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#244235]"
            />
            {inRicerca && (
              <span className="absolute right-3 top-2.5 text-[11px] text-stone-400">Ricerca...</span>
            )}
            {risultati.length > 0 && (
              <div className="absolute top-11 left-0 right-0 z-50 bg-white border border-stone-300 rounded-lg shadow-lg divide-y divide-stone-100 max-h-48 overflow-y-auto">
                {risultati.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => selezionaComune(r)}
                    className="w-full px-3 py-2.5 text-left text-xs hover:bg-stone-50 flex items-center justify-between cursor-pointer"
                  >
                    <span className="font-semibold text-stone-900">{r.nome}</span>
                    <span className="text-[11px] text-stone-500">
                      {r.regione || r.provincia} ({r.lat.toFixed(2)}, {r.lng.toFixed(2)})
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <button
            type="button"
            disabled={inRilevamentoGps}
            onClick={rilevaGps}
            className="min-h-[44px] px-3.5 rounded-lg border border-stone-300 hover:bg-stone-50 text-stone-700 text-xs font-semibold flex items-center gap-1.5 cursor-pointer shrink-0 w-full sm:w-auto justify-center disabled:opacity-50"
            title="Centra la mappa sulla tua posizione attuale"
          >
            {inRilevamentoGps ? (
              <Loader2 className="w-4 h-4 animate-spin text-[#244235]" />
            ) : (
              <Crosshair className="w-3.5 h-3.5 text-[#244235]" />
            )}
            <span>{inRilevamentoGps ? 'Rilevamento...' : 'La mia posizione GPS'}</span>
          </button>
        </div>

        {erroreGps && (
          <div className="px-4 py-2 bg-[#FAF2E6] text-[#7C5018] text-xs border-b border-[#E8CFA8]">
            {erroreGps}
          </div>
        )}

        {/* Contenitore Mappa Leaflet */}
        <div className="relative flex-1 min-h-[260px] sm:min-h-[420px] w-full bg-stone-100">
          <div ref={containerRef} className="absolute inset-0 w-full h-full z-10" />

          {/* Badge informativo coordinate fluttuante */}
          <div className="absolute bottom-3 left-3 z-20 bg-white/95 backdrop-blur-xs border border-stone-300 rounded-lg px-3 py-1.5 shadow-sm text-xs font-medium flex items-center gap-2">
            <span className="text-stone-500">Coordinate scelte:</span>
            <span className="font-bold text-stone-900 tabular-nums">
              {latLabel}, {lngLabel}
            </span>
          </div>
        </div>

        {/* Barra di chiusura e conferma */}
        <div className="px-4 sm:px-5 pt-3 pb-[max(0.875rem,calc(env(safe-area-inset-bottom,0px)+0.5rem))] border-t border-stone-200 bg-stone-50 flex items-center justify-between gap-3 shrink-0">
          <span className="text-xs text-stone-500 hidden sm:inline">
            Tocca in qualunque punto della mappa per spostare il segnaposto.
          </span>
          <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
            <button
              type="button"
              onClick={onClose}
              className="px-4 min-h-[44px] rounded-lg border border-stone-300 hover:bg-stone-100 text-stone-700 text-xs font-semibold cursor-pointer"
            >
              Annulla
            </button>
            <button
              type="button"
              onClick={() => {
                onConfermaCoordinate(latSel, lngSel);
                onClose();
              }}
              className="px-5 min-h-[44px] rounded-lg bg-[#244235] hover:bg-[#1B3328] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-sm"
            >
              <Check className="w-4 h-4" />
              <span>Conferma coordinate</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
