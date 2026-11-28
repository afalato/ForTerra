// SPDX-License-Identifier: AGPL-3.0-or-later
import React, { useState } from 'react';
import {
  Sun,
  CloudSun,
  Cloud,
  CloudRain,
  CloudLightning,
  CloudSnow,
  Wind,
  Droplets,
  Thermometer,
  RotateCw,
  AlertTriangle,
  Clock,
  ShieldCheck,
  ShieldAlert,
  MapPin,
  Calendar,
  BookOpen,
  Info,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { format, parseISO } from 'date-fns';
import { it } from 'date-fns/locale';
import {
  DatiMeteoSintetici,
  descriviCodiceMeteo,
  tipoIconaMeteo,
} from '../domain/meteoAgronomico';
import { Terreno } from '../domain/types';
import { Badge } from './Badge';

export interface MeteoAgronomicoCardProps {
  terreno: Terreno;
  meteo: DatiMeteoSintetici | null;
  caricamento?: boolean;
  onAggiornaMeteo?: () => Promise<void> | void;
}

export const MeteoAgronomicoCard: React.FC<MeteoAgronomicoCardProps> = ({
  terreno,
  meteo,
  caricamento = false,
  onAggiornaMeteo,
}) => {
  const [inAggiornamento, setInAggiornamento] = useState(false);
  const [mostraFonti, setMostraFonti] = useState(false);
  const [giornoSelezionato, setGiornoSelezionato] = useState<string | null>(null);

  const handleRefresh = async () => {
    if (!onAggiornaMeteo || inAggiornamento) return;
    setInAggiornamento(true);
    try {
      await onAggiornaMeteo();
    } finally {
      setInAggiornamento(false);
    }
  };

  const renderIconaMeteo = (codice: number, className = 'w-4 h-4') => {
    const tipo = tipoIconaMeteo(codice);
    switch (tipo) {
      case 'sereno':
        return <Sun className={`${className} text-[#C98B3C]`} />;
      case 'parz_nuvoloso':
        return <CloudSun className={`${className} text-stone-500`} />;
      case 'coperto':
        return <Cloud className={`${className} text-stone-400`} />;
      case 'temporale':
        return <CloudLightning className={`${className} text-[#9E6822]`} />;
      case 'neve':
        return <CloudSnow className={`${className} text-sky-400`} />;
      case 'pioggia':
      default:
        return <CloudRain className={`${className} text-blue-500`} />;
    }
  };

  if (!terreno.lat || !terreno.lng) {
    return (
      <div className="bg-white rounded-xl border border-[#D6D3C9] p-5 shadow-2xs space-y-3">
        <div className="flex items-center gap-2 text-stone-900 font-bold">
          <MapPin className="w-4 h-4 text-stone-500" />
          <span>Meteo e Trattabilità</span>
        </div>
        <p className="text-xs text-stone-600 leading-relaxed">
          Nessuna coordinata geografica configurata per questo appezzamento. Modifica il terreno per impostare il comune o la posizione GPS e visualizzare i dati Open-Meteo in tempo reale.
        </p>
      </div>
    );
  }

  if (!meteo) {
    if (caricamento) {
      return (
        <div className="bg-white rounded-xl border border-[#D6D3C9] p-6 shadow-2xs text-center space-y-2">
          <div className="text-sm font-semibold text-stone-800">
            Caricamento dati meteo agronomici...
          </div>
          <p className="text-xs text-stone-500">
            Collegamento a Open-Meteo o consultazione cache offline in corso.
          </p>
        </div>
      );
    }
    return (
      <div className="bg-white rounded-xl border border-[#D6D3C9] p-6 shadow-2xs text-center space-y-3">
        <div className="text-sm font-semibold text-stone-800">
          Dati meteo non disponibili offline
        </div>
        <p className="text-xs text-stone-500 max-w-md mx-auto">
          Nessuna rilevazione Open-Meteo salvata in cache per questo appezzamento e connessione assente.
        </p>
        {onAggiornaMeteo && (
          <button
            type="button"
            onClick={handleRefresh}
            disabled={inAggiornamento}
            className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-[#244235] hover:bg-[#1B3328] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
          >
            <RotateCw className={`w-3.5 h-3.5 ${inAggiornamento ? 'animate-spin' : ''}`} />
            <span>Riprova aggiornamento meteo</span>
          </button>
        )}
      </div>
    );
  }

  // Costanti agronomiche per le barre visive
  const sogliaVentoMassima = 30; // scala max km/h
  const percVento = Math.min(100, (meteo.ventoAttualeKmH / sogliaVentoMassima) * 100);

  const sogliaPioggiaDilavamento = 22; // mm
  const percDilavamento = Math.min(100, (meteo.pioggiaDallUltimoTrattamentoMm / 30) * 100);
  const dilavato = meteo.pioggiaDallUltimoTrattamentoMm >= sogliaPioggiaDilavamento;

  // Calcolo posizione indicatore temperatura su scala 0-40 °C
  const percTemp = Math.min(100, Math.max(0, (meteo.temperaturaAttuale / 40) * 100));

  return (
    <div className="bg-gradient-to-b from-[#F0F9FF]/40 via-white to-white rounded-2xl border border-[#BAE6FD]/80 p-5 sm:p-6 shadow-2xs space-y-5">
      {/* 1. Intestazione con località, cielo e cache badge */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 border-b border-stone-200/80 pb-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs font-bold text-[#0369A1] uppercase tracking-wider">
              Meteo agronomico & idoneità trattamenti
            </span>
            <Badge variant={meteo.daCache ? 'demo' : 'meteo'} size="sm">
              {meteo.daCache ? 'Cache offline' : 'Open-Meteo in tempo reale'}
            </Badge>
          </div>
          <div className="text-lg font-bold text-stone-900 flex items-center gap-2">
            <MapPin className="w-4 h-4 text-[#0369A1]" />
            <span>{terreno.comuneNome || 'Appezzamento'}</span>
            <span className="text-xs text-stone-500 font-normal tabular-nums">
              ({Math.abs(terreno.lat).toFixed(2)}°{terreno.lat >= 0 ? 'N' : 'S'}, {Math.abs(terreno.lng).toFixed(2)}°{terreno.lng >= 0 ? 'E' : 'W'})
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <span className="text-[11px] text-stone-500 tabular-nums">
            Rilevamento:{' '}
            {format(parseISO(meteo.aggiornatoIl), 'HH:mm')}
          </span>
          {onAggiornaMeteo && (
            <button
              type="button"
              onClick={handleRefresh}
              disabled={inAggiornamento || caricamento}
              className="h-8 w-8 rounded-lg border border-stone-300 hover:bg-stone-50 text-stone-600 flex items-center justify-center transition-colors cursor-pointer disabled:opacity-50"
              title="Aggiorna dati meteo"
            >
              <RotateCw className={`w-3.5 h-3.5 ${inAggiornamento ? 'animate-spin' : ''}`} />
            </button>
          )}
        </div>
      </div>

      {/* 2. Banner Principale di Verdetto Trattabilità */}
      <div
        className={`rounded-xl p-4 border transition-colors ${
          meteo.trattabilitaStato === 'ottimale'
            ? 'bg-[#E7EFEA]/70 border-[#BFD5C8] text-[#1C1917]'
            : meteo.trattabilitaStato === 'attenzione'
            ? 'bg-[#FAF2E6]/80 border-[#E8CFA8] text-[#7C5018]'
            : 'bg-rose-50/60 border-rose-200 text-rose-950'
        }`}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              {meteo.trattabilitaStato === 'ottimale' && (
                <ShieldCheck className="w-5 h-5 text-[#244235] shrink-0" />
              )}
              {meteo.trattabilitaStato === 'attenzione' && (
                <AlertTriangle className="w-5 h-5 text-[#9E6822] shrink-0" />
              )}
              {meteo.trattabilitaStato === 'sconsigliato' && (
                <ShieldAlert className="w-5 h-5 text-rose-700 shrink-0" />
              )}

              <span className="text-sm font-bold uppercase tracking-wide">
                {meteo.trattabilitaStato === 'ottimale'
                  ? 'Condizioni favorevoli per il trattamento'
                  : meteo.trattabilitaStato === 'attenzione'
                  ? 'Condizioni borderline · Richiesta cautela'
                  : 'Trattamento sconsigliato o vietato'}
              </span>
            </div>

            <p className="text-xs font-medium leading-relaxed opacity-90 pl-7">
              {meteo.trattabilitaMotivo}
            </p>
          </div>

          {meteo.prossimaFinestraUtile && (
            <div className="shrink-0 bg-white/80 rounded-lg px-3 py-2 border border-stone-200/60 text-xs">
              <span className="text-stone-500 block text-[10px] uppercase font-bold tracking-wider">
                Finestra ottimale prevista
              </span>
              <span className="font-bold text-stone-900 tabular-nums">
                {meteo.prossimaFinestraUtile}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* 3. Cruscotto a 3 indicatori con scale agronomiche e soglie visive */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* VENTO */}
        <div className="bg-stone-50 rounded-xl p-4 border border-stone-200 space-y-2.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-stone-700">
              <Wind className="w-4 h-4 text-stone-600" />
              <span>Vento a 10 metri</span>
            </div>
            <span className="text-sm font-bold text-stone-900 tabular-nums">
              {meteo.ventoAttualeKmH} <span className="text-xs font-normal">km/h</span>
            </span>
          </div>

          {/* Barra con soglie: 0-10 verde bosco, 10-18 ocra, >18 rosso */}
          <div className="space-y-1">
            <div className="relative h-2.5 w-full bg-stone-200 rounded-full overflow-hidden flex">
              <div className="w-[33%] bg-[#3B6E55] h-full" title="0-10 km/h: Ottimale" />
              <div className="w-[27%] bg-[#C98B3C] h-full" title="10-18 km/h: Ugelli anti-deriva" />
              <div className="w-[40%] bg-rose-600 h-full" title=">18 km/h: Sconsigliato" />
            </div>

            {/* Linea indicatore del valore reale */}
            <div className="relative h-2 w-full">
              <div
                className="absolute top-0 -translate-x-1/2 w-0 h-0 border-x-4 border-x-transparent border-t-[6px] border-t-stone-900"
                style={{ left: `${percVento}%` }}
              />
            </div>

            <div className="flex justify-between text-[10px] text-stone-500 pt-0.5">
              <span>0</span>
              <span className="font-semibold text-stone-700">10–18 km/h</span>
              <span>30+</span>
            </div>
          </div>
        </div>

        {/* TEMPERATURA */}
        <div className="bg-stone-50 rounded-xl p-4 border border-stone-200 space-y-2.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-stone-700">
              <Thermometer className="w-4 h-4 text-stone-600" />
              <span>Temperatura a 2m</span>
            </div>
            <span className="text-sm font-bold text-stone-900 tabular-nums">
              {meteo.temperaturaAttuale} <span className="text-xs font-normal">°C</span>
            </span>
          </div>

          {/* Barra con intervallo ottimale [8°C - 28°C] */}
          <div className="space-y-1">
            <div className="relative h-2.5 w-full bg-stone-200 rounded-full overflow-hidden flex">
              <div className="w-[20%] bg-sky-300 h-full" title="<8°C: Rallentamento sistemici" />
              <div className="w-[50%] bg-[#3B6E55] h-full" title="8-28°C: Finestra ideale efficacia" />
              <div className="w-[30%] bg-rose-600 h-full" title=">28°C: Rischio ustioni/evaporazione" />
            </div>

            {/* Linea indicatore del valore reale */}
            <div className="relative h-2 w-full">
              <div
                className="absolute top-0 -translate-x-1/2 w-0 h-0 border-x-4 border-x-transparent border-t-[6px] border-t-stone-900"
                style={{ left: `${percTemp}%` }}
              />
            </div>

            <div className="flex justify-between text-[10px] text-stone-500 pt-0.5">
              <span>0°</span>
              <span className="font-semibold text-stone-700">8–28°C</span>
              <span>40°</span>
            </div>
          </div>
        </div>

        {/* DILAVAMENTO E PIOGGIA */}
        <div className="bg-stone-50 rounded-xl p-4 border border-stone-200 space-y-2.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-stone-700">
              <Droplets className="w-4 h-4 text-stone-600" />
              <span>Dilavamento dall'ultimo tratt.</span>
            </div>
            <span
              className={`text-sm font-bold tabular-nums ${
                dilavato ? 'text-rose-700' : 'text-stone-900'
              }`}
            >
              {meteo.pioggiaDallUltimoTrattamentoMm} <span className="text-xs font-normal">mm</span>
            </span>
          </div>

          {/* Barra di dilavamento verso soglia 22 mm */}
          <div className="space-y-1">
            <div className="relative h-2.5 w-full bg-stone-200 rounded-full overflow-hidden flex">
              <div
                className={`h-full transition-all duration-300 ${
                  dilavato ? 'bg-rose-600' : 'bg-blue-600'
                }`}
                style={{ width: `${percDilavamento}%` }}
              />
            </div>

            <div className="flex justify-between text-[10px] text-stone-500 pt-0.5">
              <span>0 mm</span>
              <span
                className={`font-semibold ${
                  dilavato ? 'text-rose-700 font-bold' : 'text-stone-700'
                }`}
              >
                Soglia rame: 22 mm
              </span>
              <span>30 mm</span>
            </div>
          </div>
        </div>
      </div>

      {/* 4. STRISCIA ORARIA 24 ORE: FINESTRA DI TRATTABILITA' */}
      {(() => {
        const oreVisualizzate = (giornoSelezionato && meteo.previsioneOrariaPerData?.[giornoSelezionato])
          ? meteo.previsioneOrariaPerData[giornoSelezionato]
          : meteo.previsioneOraria24h || [];

        if (oreVisualizzate.length === 0) return null;

        return (
          <div className="space-y-2 pt-1">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-stone-700 uppercase tracking-wider">
                <Clock className="w-3.5 h-3.5 text-stone-500" />
                <span>
                  {giornoSelezionato
                    ? `Previsione oraria: ${format(parseISO(giornoSelezionato), 'EEEE d MMMM', { locale: it })}`
                    : 'Finestre di trattamento prossime 24 ore'}
                </span>
              </div>
              <div className="flex items-center gap-2">
                {giornoSelezionato && (
                  <button
                    type="button"
                    onClick={() => setGiornoSelezionato(null)}
                    className="text-[11px] font-semibold text-sky-700 hover:text-sky-900 bg-sky-50 border border-sky-200 rounded px-2 py-0.5 cursor-pointer transition-colors"
                  >
                    Torna a oggi (prossime 24h)
                  </button>
                )}
                <span className="text-[11px] text-stone-500 hidden sm:inline">
                  Verde = Trattabile · Grigio = Deriva o pioggia
                </span>
              </div>
            </div>

            <div className="overflow-x-auto pb-2 no-scrollbar">
              <div className="flex gap-2 min-w-max">
                {oreVisualizzate.map((h) => {
                  return (
                    <div
                      key={h.dataOraIso}
                      className={`w-20 p-2 rounded-lg border text-center transition-all ${
                        h.trattabile
                          ? 'bg-[#E7EFEA]/65 border-[#BFD5C8] hover:bg-[#E7EFEA]'
                          : 'bg-stone-50 border-stone-200/80 hover:bg-stone-100/60'
                      }`}
                      title={
                        h.trattabile
                          ? `Ore ${h.ora}: Condizioni favorevoli (vento ${h.ventoKmH} km/h, ${h.temp}°C)`
                          : `Ore ${h.ora}: Non idoneo (${h.motivoNonTrattabile || 'deriva o pioggia'})`
                      }
                    >
                      <div className="text-[11px] font-bold text-stone-800 tabular-nums">
                        {h.ora}
                      </div>

                      <div className="my-1.5 flex justify-center">
                        {renderIconaMeteo(h.codiceMeteo, 'w-4 h-4')}
                      </div>

                      <div className="text-xs font-bold text-stone-900 tabular-nums">
                        {h.temp}°
                      </div>

                      <div className="text-[10px] text-stone-600 tabular-nums mt-0.5">
                        {h.ventoKmH} <span className="text-[9px]">km/h</span>
                      </div>

                      {h.pioggiaMm > 0 ? (
                        <div className="text-[10px] text-blue-700 font-bold tabular-nums">
                          {h.pioggiaMm} mm
                        </div>
                      ) : (
                        <div className="text-[10px] text-stone-400 tabular-nums">0 mm</div>
                      )}

                      <div className="mt-1.5 pt-1 border-t border-stone-200/60">
                        {h.trattabile ? (
                          <span className="inline-block px-1.5 py-0.5 text-[9px] font-bold uppercase rounded bg-[#244235] text-white">
                            Idoneo
                          </span>
                        ) : (
                          <span className="inline-block px-1.5 py-0.5 text-[9px] font-semibold uppercase rounded bg-stone-200 text-stone-600">
                            No
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        );
      })()}

      {/* 5. PREVISIONE AGRONOMICA A 7 GIORNI */}
      {meteo.giorniPrevisione && meteo.giorniPrevisione.length > 0 && (
        <div className="space-y-2 pt-2 border-t border-stone-200">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-stone-700 uppercase tracking-wider">
              <Calendar className="w-3.5 h-3.5 text-stone-500" />
              <span>Previsione agronomica 7 giorni</span>
            </div>
            <span className="text-[11px] text-stone-500 hidden sm:inline">
              Tocca un giorno per visualizzare le 24 ore nel dettaglio
            </span>
          </div>

          <div className="flex lg:grid lg:grid-cols-7 gap-2 overflow-x-auto no-scrollbar pb-1">
            {meteo.giorniPrevisione.map((g, idx) => {
              const dataObj = parseISO(g.data);
              const isOggi = idx === 0;
              const isSel = giornoSelezionato === g.data;

              return (
                <button
                  type="button"
                  key={g.data}
                  onClick={() => setGiornoSelezionato((prev) => (prev === g.data ? null : g.data))}
                  className={`min-w-[104px] lg:min-w-0 shrink-0 p-3 rounded-lg border text-center space-y-1.5 cursor-pointer transition-all ${
                    isSel
                      ? 'bg-sky-50/80 border-sky-500 ring-2 ring-sky-300 shadow-xs'
                      : isOggi
                      ? 'bg-stone-100/70 border-stone-300 font-semibold hover:border-stone-400'
                      : 'bg-stone-50 border-stone-200 hover:bg-white hover:border-stone-300'
                  }`}
                  title={`Clicca per vedere le ore di ${format(dataObj, 'EEEE d MMMM', { locale: it })}`}
                >
                  <div className="text-xs font-bold text-stone-900 capitalize flex items-center justify-center gap-1">
                    <span>{format(dataObj, 'eee d', { locale: it })}</span>
                  </div>

                  {isSel && (
                    <span className="inline-block text-[9px] font-bold text-sky-800 bg-sky-100 rounded px-1.5 py-0.5">
                      Ore attive
                    </span>
                  )}

                  <div className="flex justify-center py-1">
                    {renderIconaMeteo(g.codiceMeteo, 'w-5 h-5')}
                  </div>

                  <div className="text-[10px] text-stone-600 truncate" title={descriviCodiceMeteo(g.codiceMeteo)}>
                    {descriviCodiceMeteo(g.codiceMeteo)}
                  </div>

                  <div className="text-xs font-bold text-stone-900 tabular-nums">
                    <span className="text-stone-900">{g.tempMax}°</span>
                    <span className="text-stone-400 font-normal mx-1">/</span>
                    <span className="text-stone-600">{g.tempMin}°</span>
                  </div>

                  <div className="text-[11px] pt-1 border-t border-stone-200/60 flex items-center justify-between text-stone-600">
                    <span className="flex items-center gap-0.5">
                      <Wind className="w-3 h-3 text-stone-400" />
                      <span className="tabular-nums">{g.ventoMaxKmH}</span>
                    </span>
                    {g.pioggiaMm > 0 ? (
                      <span className="font-bold text-blue-700 tabular-nums">
                        {g.pioggiaMm} mm
                      </span>
                    ) : (
                      <span className="text-stone-400 tabular-nums">0 mm</span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* 6. FONTI METEOROLOGICHE E BASI NORMATIVE TRATTABILITÀ */}
      <div className="border-t border-stone-200/80 pt-3">
        <button
          type="button"
          onClick={() => setMostraFonti(!mostraFonti)}
          className="w-full flex items-center justify-between text-xs font-semibold text-stone-600 hover:text-stone-900 py-1.5 cursor-pointer transition-colors"
        >
          <div className="flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-[#244235]" />
            <span>Fonti dati meteo e basi normative trattabilità</span>
          </div>
          <div className="flex items-center gap-1 text-[11px] text-stone-500">
            <span>{mostraFonti ? 'Nascondi' : 'Mostra fonti e regolamenti'}</span>
            {mostraFonti ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </div>
        </button>

        {mostraFonti && (
          <div className="mt-3 bg-stone-50 rounded-xl p-4 border border-stone-200 space-y-3 text-xs text-stone-700 animate-fade-in">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1">
                <div className="font-bold text-stone-900 flex items-center gap-1.5">
                  <Info className="w-3.5 h-3.5 text-[#244235]" />
                  <span>Open-Meteo Weather API (ECMWF & DWD)</span>
                </div>
                <p className="text-[11px] text-stone-600 leading-relaxed">
                  Dati meteorologici numerici ad alta risoluzione senza tracciamento: modelli ECMWF IFS (risoluzione 0.25°) e DWD ICON-EU (7 km), con aggiornamento orario e geocoding geografico.
                </p>
              </div>

              <div className="space-y-1">
                <div className="font-bold text-stone-900 flex items-center gap-1.5">
                  <Info className="w-3.5 h-3.5 text-[#244235]" />
                  <span>Deriva e Vento: D.Lgs. 150/2012 (PAN)</span>
                </div>
                <p className="text-[11px] text-stone-600 leading-relaxed">
                  Piano di Azione Nazionale per l'uso sostenibile dei prodotti fitosanitari (Dir. 2009/128/CE): divieto di trattamenti con vento superiore a 18 km/h (5 m/s); finestra ottimale raccomandata sotto i 10 km/h o con ugelli anti-deriva.
                </p>
              </div>

              <div className="space-y-1">
                <div className="font-bold text-stone-900 flex items-center gap-1.5">
                  <Info className="w-3.5 h-3.5 text-[#244235]" />
                  <span>Dilavamento Rame e Zolfo: Soglia 22 mm</span>
                </div>
                <p className="text-[11px] text-stone-600 leading-relaxed">
                  Linee guida dei Servizi Fitosanitari Regionali per prodotti di copertura: la pellicola protettiva di rame e zolfo subisce dilavamento critico con precipitazioni cumulate comprese tra 20 e 25 mm dall'intervento.
                </p>
              </div>

              <div className="space-y-1">
                <div className="font-bold text-stone-900 flex items-center gap-1.5">
                  <Info className="w-3.5 h-3.5 text-[#244235]" />
                  <span>Tetto Rame Metallo: Regolamento UE 2018/1981</span>
                </div>
                <p className="text-[11px] text-stone-600 leading-relaxed">
                  Tetto normativo europeo inderogabile fissato a 4 kg di rame puro per ettaro all'anno (con compensazione pluriennale di massimo 28 kg/ha nell'arco di 7 anni per la difesa biologica e integrata).
                </p>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
