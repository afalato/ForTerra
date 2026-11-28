// SPDX-License-Identifier: AGPL-3.0-or-later
import React, { useState } from 'react';
import {
  X,
  RefreshCw,
  ShieldCheck,
  Globe,
  Smartphone,
  Activity,
  BarChart3,
  KeyRound,
  LogOut,
  Download,
} from 'lucide-react';

export interface OwnerPeriodSummary {
  landingViews: number;
  uniqueSiteVisitors: number;
  ctaDemo: number;
  ctaApp: number;
  appOpens: number;
  pwaOpens: number;
  uniqueAppUsers: number;
  demoStarts: number;
  realFarmsCreated: number;
  usageActions: number;
}

export interface OwnerDailyPoint {
  date: string;
  landingViews: number;
  uniqueSiteVisitors: number;
  appOpens: number;
  pwaOpens: number;
  uniqueAppUsers: number;
  usageActions: number;
}

export interface OwnerMetricsPayload {
  generatedAt: string;
  environment: string;
  requestedDays: number;
  totalRawEvents: number;
  today: OwnerPeriodSummary;
  last7d: OwnerPeriodSummary;
  period: OwnerPeriodSummary;
  dailySeries: OwnerDailyPoint[];
  features: Record<string, number>;
  sections: Record<string, number>;
  devices: Record<string, number>;
  countries: Array<{ code: string; count: number }>;
}

interface OwnerStatsModalProps {
  ownerKey: string;
  initialData: OwnerMetricsPayload;
  rememberedOnDevice: boolean;
  onToggleRememberDevice: (remember: boolean) => void;
  onForgetAndClose: () => void;
  onClose: () => void;
}

const FEATURE_LABELS: Record<string, string> = {
  lavoro_salvato: 'Lavori registrati',
  trattamento_salvato: 'Trattamenti registrati',
  raccolto_salvato: 'Raccolti registrati',
  botte_usata: 'Calcolatore Botte aperto',
  cad_aperto: 'Progettista CAD aperto',
  export_generato: 'Esportazioni PDF / CSV / Backup',
};

const SECTION_LABELS: Record<string, string> = {
  sez_oggi: 'Oggi (Cruscotto)',
  sez_terreni: 'Terreni & Mappe',
  sez_registra: 'Registra operazioni',
  sez_colture: 'Colture & Difesa',
  sez_gestione: 'Gestione & Rendiconti',
};

const DEVICE_LABELS: Record<string, string> = {
  mobile: 'Browser Mobile',
  desktop: 'Browser Desktop',
  pwa: 'App PWA Installata',
};

function formatShortDay(isoDate: string): string {
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}`;
}

export const OwnerStatsModal: React.FC<OwnerStatsModalProps> = ({
  ownerKey,
  initialData,
  rememberedOnDevice,
  onToggleRememberDevice,
  onForgetAndClose,
  onClose,
}) => {
  const [data, setData] = useState<OwnerMetricsPayload>(initialData);
  const [days, setDays] = useState<number>(initialData.requestedDays || 30);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const fetchMetrics = async (targetDays: number) => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/owner-metrics', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${ownerKey}`,
        },
        body: JSON.stringify({ days: targetDays }),
      });
      if (!res.ok) {
        setErrorMsg('Sessione non valida o connessione assente.');
        return;
      }
      const json = (await res.json()) as OwnerMetricsPayload;
      if (Array.isArray(json?.dailySeries)) {
        setData(json);
        setDays(targetDays);
      }
    } catch {
      setErrorMsg('Impossibile contattare le funzioni Netlify.');
    } finally {
      setLoading(false);
    }
  };

  const maxDailyVal = Math.max(
    1,
    ...data.dailySeries.map((d) => Math.max(d.landingViews, d.appOpens, d.usageActions))
  );

  const featureEntries = Object.entries(FEATURE_LABELS)
    .map(([k, label]) => ({ key: k, label, count: data.features?.[k] || 0 }))
    .sort((a, b) => b.count - a.count);
  const maxFeatureCount = Math.max(1, ...featureEntries.map((f) => f.count));

  const sectionEntries = Object.entries(SECTION_LABELS)
    .map(([k, label]) => ({ key: k, label, count: data.sections?.[k] || 0 }))
    .sort((a, b) => b.count - a.count);
  const maxSectionCount = Math.max(1, ...sectionEntries.map((s) => s.count));

  const totalDevices =
    (data.devices?.mobile || 0) + (data.devices?.desktop || 0) + (data.devices?.pwa || 0);

  const scaricaSnapshotJson = () => {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `forterra-metriche-${data.generatedAt.slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div
      className="fixed inset-0 z-[120] bg-[#1C1917]/65 backdrop-blur-xs flex items-end sm:items-center justify-center sm:p-4 pt-[env(safe-area-inset-top,0px)]"
      role="dialog"
      aria-modal="true"
      aria-label="Console privata proprietario ForTerra"
    >
      <div className="w-full max-w-5xl max-h-[94dvh] sm:max-h-[90dvh] bg-[#F7F6F2] border border-[#D8D4C8] rounded-t-2xl sm:rounded-2xl shadow-2xl flex flex-col overflow-hidden">
        {/* Intestazione riservata */}
        <div className="bg-[#244235] text-[#F7F6F2] px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#1A3127] border border-white/15 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-4 h-4 text-[#E8CFA8]" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="font-display text-base sm:text-lg font-semibold leading-tight truncate">
                  Osservatorio Privato ForTerra
                </h2>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-[#1A3127] text-[#E8CFA8] border border-white/10">
                  {data.environment === 'production' ? 'Produzione' : data.environment}
                </span>
              </div>
              <p className="text-[11px] text-[#E7EFEA]/80 truncate">
                Zero cookie · Zero dati agricoli trasmessi · Accesso esclusivo proprietario
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 ml-auto">
            <div className="inline-flex rounded-lg bg-[#1A3127] p-0.5 border border-white/10">
              {[7, 14, 30, 90].map((d) => (
                <button
                  key={d}
                  type="button"
                  disabled={loading}
                  onClick={() => fetchMetrics(d)}
                  className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                    days === d
                      ? 'bg-[#F7F6F2] text-[#244235]'
                      : 'text-[#E7EFEA]/80 hover:text-white'
                  }`}
                >
                  {d}g
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => fetchMetrics(days)}
              disabled={loading}
              title="Aggiorna metriche"
              className="w-8 h-8 rounded-lg bg-[#1A3127] hover:bg-white/15 border border-white/10 flex items-center justify-center text-[#E7EFEA] cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            </button>

            <button
              type="button"
              onClick={scaricaSnapshotJson}
              title="Esporta JSON metriche"
              className="w-8 h-8 rounded-lg bg-[#1A3127] hover:bg-white/15 border border-white/10 flex items-center justify-center text-[#E8CFA8] cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={onClose}
              title="Chiudi pannello"
              className="w-8 h-8 rounded-lg bg-[#1A3127] hover:bg-white/15 border border-white/10 flex items-center justify-center text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Corpo scorrevole unico */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain [-webkit-overflow-scrolling:touch] p-4 sm:p-6 pb-[max(1.25rem,env(safe-area-inset-bottom,0px))] space-y-5">
          {errorMsg && (
            <div className="p-3 rounded-xl bg-[#F6ECEE] border border-[#6B2D3A]/25 text-xs font-medium text-[#6B2D3A]">
              {errorMsg}
            </div>
          )}

          {/* 4 KPI Principali */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="bg-white border border-[#D8D4C8] border-l-4 border-l-[#244235] rounded-xl p-3.5 shadow-2xs">
              <div className="flex items-center justify-between text-xs font-semibold text-stone-600">
                <span>Visite Sito ({days}g)</span>
                <Globe className="w-3.5 h-3.5 text-[#244235]" />
              </div>
              <div className="mt-1.5 font-display text-2xl font-bold text-[#1C1917]">
                {data.period.landingViews}
              </div>
              <div className="mt-1 text-[11px] text-stone-600">
                <strong className="text-[#244235]">{data.period.uniqueSiteVisitors}</strong> visitatori/gg · Oggi:{' '}
                <strong>{data.today.landingViews}</strong>
              </div>
            </div>

            <div className="bg-white border border-[#D8D4C8] border-l-4 border-l-[#C98B3C] rounded-xl p-3.5 shadow-2xs">
              <div className="flex items-center justify-between text-xs font-semibold text-stone-600">
                <span>Clic verso App ({days}g)</span>
                <BarChart3 className="w-3.5 h-3.5 text-[#9E6822]" />
              </div>
              <div className="mt-1.5 font-display text-2xl font-bold text-[#1C1917]">
                {data.period.ctaDemo + data.period.ctaApp}
              </div>
              <div className="mt-1 text-[11px] text-stone-600">
                Demo: <strong className="text-[#7C5018]">{data.period.ctaDemo}</strong> · Apri App:{' '}
                <strong>{data.period.ctaApp}</strong>
              </div>
            </div>

            <div className="bg-white border border-[#D8D4C8] border-l-4 border-l-[#244235] rounded-xl p-3.5 shadow-2xs">
              <div className="flex items-center justify-between text-xs font-semibold text-stone-600">
                <span>Aperture App ({days}g)</span>
                <Smartphone className="w-3.5 h-3.5 text-[#244235]" />
              </div>
              <div className="mt-1.5 font-display text-2xl font-bold text-[#1C1917]">
                {data.period.appOpens}
              </div>
              <div className="mt-1 text-[11px] text-stone-600">
                <strong className="text-[#244235]">{data.period.uniqueAppUsers}</strong> attivi/gg · PWA:{' '}
                <strong>{data.period.pwaOpens}</strong>
              </div>
            </div>

            <div className="bg-[#FAF2E6]/75 border border-[#E8CFA8] border-l-4 border-l-[#9E6822] rounded-xl p-3.5 shadow-2xs">
              <div className="flex items-center justify-between text-xs font-semibold text-[#7C5018]">
                <span>Aziende & Uso ({days}g)</span>
                <Activity className="w-3.5 h-3.5 text-[#9E6822]" />
              </div>
              <div className="mt-1.5 font-display text-2xl font-bold text-[#1C1917]">
                {data.period.realFarmsCreated}{' '}
                <span className="text-xs font-sans font-semibold text-stone-600">aziende reali</span>
              </div>
              <div className="mt-1 text-[11px] text-stone-700">
                Demo avviate: <strong>{data.period.demoStarts}</strong> · Azioni:{' '}
                <strong>{data.period.usageActions}</strong>
              </div>
            </div>
          </div>

          {/* Tabella sintetica Oggi / 7 giorni / Periodo */}
          <div className="bg-white border border-[#D8D4C8] rounded-xl overflow-hidden shadow-2xs">
            <div className="px-4 py-2.5 bg-[#EFECE4]/70 border-b border-[#D8D4C8] flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-stone-700">
                Riepilogo Orizzonti Temporali
              </h3>
              <span className="text-[11px] text-stone-500">
                Eventi grezzi letti: {data.totalRawEvents}
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="border-b border-stone-200 text-stone-500">
                    <th className="py-2.5 px-4 font-semibold">Metrica</th>
                    <th className="py-2.5 px-3 font-semibold text-right">Oggi</th>
                    <th className="py-2.5 px-3 font-semibold text-right">Ultimi 7 gg</th>
                    <th className="py-2.5 px-4 font-semibold text-right">Ultimi {days} gg</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100 text-[#1C1917]">
                  <tr>
                    <td className="py-2 px-4 font-medium">Visualizzazioni Sito (/)</td>
                    <td className="py-2 px-3 text-right font-semibold">{data.today.landingViews}</td>
                    <td className="py-2 px-3 text-right font-semibold">{data.last7d.landingViews}</td>
                    <td className="py-2 px-4 text-right font-bold text-[#244235]">{data.period.landingViews}</td>
                  </tr>
                  <tr>
                    <td className="py-2 px-4 font-medium">Visitatori unici giornalieri Sito</td>
                    <td className="py-2 px-3 text-right">{data.today.uniqueSiteVisitors}</td>
                    <td className="py-2 px-3 text-right">{data.last7d.uniqueSiteVisitors}</td>
                    <td className="py-2 px-4 text-right font-bold">{data.period.uniqueSiteVisitors}</td>
                  </tr>
                  <tr>
                    <td className="py-2 px-4 font-medium">Aperture App (/app + PWA)</td>
                    <td className="py-2 px-3 text-right font-semibold">{data.today.appOpens}</td>
                    <td className="py-2 px-3 text-right font-semibold">{data.last7d.appOpens}</td>
                    <td className="py-2 px-4 text-right font-bold text-[#244235]">{data.period.appOpens}</td>
                  </tr>
                  <tr>
                    <td className="py-2 px-4 font-medium">Di cui da App PWA installata</td>
                    <td className="py-2 px-3 text-right">{data.today.pwaOpens}</td>
                    <td className="py-2 px-3 text-right">{data.last7d.pwaOpens}</td>
                    <td className="py-2 px-4 text-right font-semibold">{data.period.pwaOpens}</td>
                  </tr>
                  <tr>
                    <td className="py-2 px-4 font-medium">Nuove Aziende Reali inizializzate</td>
                    <td className="py-2 px-3 text-right">{data.today.realFarmsCreated}</td>
                    <td className="py-2 px-3 text-right">{data.last7d.realFarmsCreated}</td>
                    <td className="py-2 px-4 text-right font-bold text-[#7C5018]">{data.period.realFarmsCreated}</td>
                  </tr>
                  <tr>
                    <td className="py-2 px-4 font-medium">Sessioni Demo avviate</td>
                    <td className="py-2 px-3 text-right">{data.today.demoStarts}</td>
                    <td className="py-2 px-3 text-right">{data.last7d.demoStarts}</td>
                    <td className="py-2 px-4 text-right font-semibold">{data.period.demoStarts}</td>
                  </tr>
                  <tr>
                    <td className="py-2 px-4 font-medium">Operazioni e navigazioni in App</td>
                    <td className="py-2 px-3 text-right">{data.today.usageActions}</td>
                    <td className="py-2 px-3 text-right">{data.last7d.usageActions}</td>
                    <td className="py-2 px-4 text-right font-bold">{data.period.usageActions}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          {/* Andamento Giornaliero */}
          <div className="bg-white border border-[#D8D4C8] rounded-xl p-4 shadow-2xs space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-stone-700">
                Andamento Giornaliero ({days} giorni)
              </h3>
              <div className="flex items-center gap-3 text-[11px] font-medium text-stone-600">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs bg-[#BFD5C8]" /> Sito
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs bg-[#244235]" /> App
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs bg-[#C98B3C]" /> Uso App
                </span>
              </div>
            </div>

            <div className="h-36 flex items-end gap-1 pt-2 overflow-x-auto pb-1">
              {data.dailySeries.map((pt) => {
                const siteH = Math.round((pt.landingViews / maxDailyVal) * 100);
                const appH = Math.round((pt.appOpens / maxDailyVal) * 100);
                const useH = Math.round((pt.usageActions / maxDailyVal) * 100);
                return (
                  <div
                    key={pt.date}
                    title={`${pt.date} — Sito: ${pt.landingViews} | App: ${pt.appOpens} | Azioni: ${pt.usageActions}`}
                    className="flex-1 min-w-[16px] h-full flex flex-col justify-end items-center gap-1 group"
                  >
                    <div className="w-full flex-1 flex items-end justify-center gap-[2px]">
                      <div
                        style={{ height: `${Math.max(pt.landingViews > 0 ? 8 : 2, siteH)}%` }}
                        className="w-1.5 rounded-t-xs bg-[#BFD5C8] transition-all"
                      />
                      <div
                        style={{ height: `${Math.max(pt.appOpens > 0 ? 8 : 2, appH)}%` }}
                        className="w-1.5 rounded-t-xs bg-[#244235] transition-all"
                      />
                      <div
                        style={{ height: `${Math.max(pt.usageActions > 0 ? 8 : 2, useH)}%` }}
                        className="w-1.5 rounded-t-xs bg-[#C98B3C] transition-all"
                      />
                    </div>
                    <span className="text-[9px] text-stone-500 tabular-nums">
                      {formatShortDay(pt.date)}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Dettaglio Funzionalità + Sezioni + Dispositivi */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {/* Funzioni più usate */}
            <div className="bg-white border border-[#D8D4C8] rounded-xl p-4 shadow-2xs space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-stone-700">
                Uso Strumenti Operativi
              </h3>
              <div className="space-y-2.5">
                {featureEntries.map((item) => (
                  <div key={item.key} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-stone-700">{item.label}</span>
                      <span className="font-bold text-[#1C1917] tabular-nums">{item.count}</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-[#EFECE4] overflow-hidden">
                      <div
                        style={{ width: `${Math.round((item.count / maxFeatureCount) * 100)}%` }}
                        className="h-full rounded-full bg-[#244235]"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Sezioni App */}
            <div className="bg-white border border-[#D8D4C8] rounded-xl p-4 shadow-2xs space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-stone-700">
                Sezioni App Visitate
              </h3>
              <div className="space-y-2.5">
                {sectionEntries.map((item) => (
                  <div key={item.key} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-stone-700">{item.label}</span>
                      <span className="font-bold text-[#1C1917] tabular-nums">{item.count}</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-[#EFECE4] overflow-hidden">
                      <div
                        style={{ width: `${Math.round((item.count / maxSectionCount) * 100)}%` }}
                        className="h-full rounded-full bg-[#C98B3C]"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Dispositivi & Paesi */}
            <div className="bg-white border border-[#D8D4C8] rounded-xl p-4 shadow-2xs space-y-4">
              <div className="space-y-2.5">
                <h3 className="text-xs font-bold uppercase tracking-wider text-stone-700">
                  Dispositivi
                </h3>
                {Object.entries(DEVICE_LABELS).map(([k, label]) => {
                  const val = data.devices?.[k] || 0;
                  const pct = totalDevices > 0 ? Math.round((val / totalDevices) * 100) : 0;
                  return (
                    <div key={k} className="flex items-center justify-between text-xs">
                      <span className="text-stone-700">{label}</span>
                      <span className="font-semibold text-[#1C1917] tabular-nums">
                        {val} <span className="text-stone-400 font-normal">({pct}%)</span>
                      </span>
                    </div>
                  );
                })}
              </div>

              <div className="pt-3 border-t border-stone-100 space-y-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-stone-700">
                  Provenienza (Paese CDN)
                </h3>
                {data.countries.length === 0 ? (
                  <p className="text-xs text-stone-400">Nessun dato geografico nel periodo.</p>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {data.countries.map((c) => (
                      <span
                        key={c.code}
                        className="px-2 py-1 rounded-md bg-[#EFECE4] text-xs font-semibold text-[#1C1917]"
                      >
                        {c.code}: {c.count}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Controlli sicurezza dispositivo proprietario */}
          <div className="bg-[#EFECE4]/80 border border-[#D8D4C8] rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <label className="flex items-start sm:items-center gap-2.5 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={rememberedOnDevice}
                onChange={(e) => onToggleRememberDevice(e.target.checked)}
                className="mt-0.5 sm:mt-0 w-4 h-4 accent-[#244235] rounded cursor-pointer"
              />
              <span className="text-xs text-stone-700">
                <strong className="text-[#1C1917] inline-flex items-center gap-1">
                  <KeyRound className="w-3.5 h-3.5 text-[#244235]" /> Ricorda chiave su questo dispositivo personale
                </strong>{' '}
                — ti permette di riaprire la console con il semplice segnalibro{' '}
                <code className="px-1 py-0.5 rounded bg-white border border-[#D8D4C8] text-[11px]">
                  forterra.it/#owner
                </code>
              </span>
            </label>

            <button
              type="button"
              onClick={onForgetAndClose}
              className="px-3 py-1.5 rounded-lg bg-[#F6ECEE] hover:bg-[#6B2D3A] text-[#6B2D3A] hover:text-white border border-[#6B2D3A]/25 text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer shrink-0"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Disconnetti e rimuovi chiave</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default OwnerStatsModal;
