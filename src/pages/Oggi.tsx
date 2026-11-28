// SPDX-License-Identifier: AGPL-3.0-or-later
import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { format } from 'date-fns';
import { it } from 'date-fns/locale';
import {
  Check,
  Wind,
  ArrowRight,
  Sun,
  CloudSun,
  Cloud,
  CloudRain,
  CloudLightning,
  Clock,
  ShieldAlert,
  ShieldCheck,
  Calculator,
  Trash2,
  Edit2,
  Calendar,
  AlertTriangle,
} from 'lucide-react';
import { db } from '../db/schema';
import { tracciaEventoAnonimo } from '../utils/telemetry';
import {
  getLavoriAttivi,
  segnaTrattamentoEseguito,
  softDeleteLavoro,
  toggleRisoltoRilievo,
} from '../db/queries';
import { Lavoro, Terreno, Trattamento } from '../domain/types';
import { calcolaStatoCicloVitale } from '../domain/cicloVitale';
import { getMeteoPerTerreno, DatiMeteoSintetici, tipoIconaMeteo } from '../domain/meteoAgronomico';
import { getGradiBaboAnalisi } from '../domain/raccolti';
import { determinaStatoTrattamento } from '../domain/trattamenti';
import { Badge } from '../components/Badge';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { useToast } from '../components/toastContext';
import { CalcolatoreBotteModal } from '../components/CalcolatoreBotteModal';
import { EmptyState } from '../components/EmptyState';
import { ResponsivePicture } from '../components/ResponsivePicture';
import { getColturaVisualMeta } from '../utils/coltureMedia';
import { EMPTY_ARRAY } from '../utils/empty';

interface OggiProps {
  onNavigaA: (sezione: 'terreni' | 'registra' | 'colture' | 'gestione', params?: any) => void;
}

export const Oggi: React.FC<OggiProps> = ({ onNavigaA }) => {
  const { mostraToast } = useToast();
  const [oggiDate] = useState(() => new Date());
  const annoCorrente = oggiDate.getFullYear();

  const terreni = useLiveQuery(() => db.terreni.filter((t) => !t.deletedAt).toArray(), []) ?? EMPTY_ARRAY;
  const campagne = useLiveQuery(() => db.campagne.filter((c) => !c.deletedAt).toArray(), []) ?? EMPTY_ARRAY;
  const varietaList = useLiveQuery(() => db.varietaColturali.toArray(), []) ?? EMPTY_ARRAY;
  const attivitaList = useLiveQuery(() => db.attivita.toArray(), []) ?? EMPTY_ARRAY;
  const lavori = useLiveQuery(() => getLavoriAttivi(), []) ?? EMPTY_ARRAY;
  const trattamenti = useLiveQuery(() => db.trattamenti.filter((t) => !t.deletedAt).toArray(), []) ?? EMPTY_ARRAY;
  const prodotti = useLiveQuery(() => db.prodotti.toArray(), []) ?? EMPTY_ARRAY;
  const analisiMaturazione = useLiveQuery(() => db.analisiMaturazione.toArray(), []) ?? EMPTY_ARRAY;
  const rilieviCampo = useLiveQuery(() => db.rilieviCampo.toArray(), []) ?? EMPTY_ARRAY;
  const nomeAzienda =
    useLiveQuery(async () => (await db.impostazioni.get('nomeAzienda'))?.valore, []) ||
    'Azienda Agricola';

  const salutoGiorno = useMemo(() => {
    const h = oggiDate.getHours();
    if (h < 13) return 'Buongiorno';
    if (h < 18) return 'Buon pomeriggio';
    return 'Buonasera';
  }, [oggiDate]);

  const colturaPrincipaleMeta = useMemo(() => {
    if (terreni.length === 0) return getColturaVisualMeta('vigneto');
    const perColtura = new Map<string, { ha: number; forma?: string }>();
    for (const t of terreni) {
      const prev = perColtura.get(t.colturaId) || { ha: 0, forma: t.formaAllevamento };
      perColtura.set(t.colturaId, { ha: prev.ha + (t.superficieHa || 0), forma: prev.forma || t.formaAllevamento });
    }
    let topId = terreni[0].colturaId;
    let topHa = -1;
    let topForma: string | undefined;
    for (const [cid, info] of perColtura.entries()) {
      if (info.ha > topHa) {
        topHa = info.ha;
        topId = cid;
        topForma = info.forma;
      }
    }
    return getColturaVisualMeta(topId, topForma);
  }, [terreni]);

  // Mappe veloci
  const terreniMap = useMemo(() => new Map<string, Terreno>(terreni.map((t) => [t.id, t])), [terreni]);
  const attivitaMap = useMemo(() => new Map(attivitaList.map((a) => [a.id, a])), [attivitaList]);
  const varietaMap = useMemo(() => new Map(varietaList.map((v) => [v.id, v])), [varietaList]);
  const prodottiMap = useMemo(() => new Map(prodotti.map((p) => [p.id, p])), [prodotti]);

  // Segnalazioni in campo ancora da gestire raggruppate per cluster (Terreno + Tipologia di anomalia)
  const clusterRilieviDaGestire = useMemo(() => {
    const aperti = rilieviCampo.filter((r) => !r.risolto);
    const gruppi = new Map<string, {
      chiave: string;
      terrenoId: string;
      tipo: string;
      rilievi: typeof aperti;
      dataPiuRecente: string;
      prioritaMassima: 'alta' | 'media' | 'bassa';
      noteAggregate: string[];
    }>();

    for (const r of aperti) {
      const key = `${r.terrenoId}_${r.tipo}`;
      let grp = gruppi.get(key);
      if (!grp) {
        grp = {
          chiave: key,
          terrenoId: r.terrenoId,
          tipo: r.tipo,
          rilievi: [],
          dataPiuRecente: r.data,
          prioritaMassima: r.priorita || 'media',
          noteAggregate: [],
        };
        gruppi.set(key, grp);
      }
      grp.rilievi.push(r);
      if (r.data > grp.dataPiuRecente) {
        grp.dataPiuRecente = r.data;
      }
      if (r.priorita === 'alta' || (r.priorita === 'media' && grp.prioritaMassima === 'bassa')) {
        grp.prioritaMassima = r.priorita;
      }
      if (r.note && r.note.trim()) {
        grp.noteAggregate.push(r.note.trim());
      }
    }

    return Array.from(gruppi.values()).sort((a, b) => {
      // Priorità prima: alta > media > bassa, poi data più recente
      const pesoPriorita = { alta: 3, media: 2, bassa: 1 };
      const diffPrio = (pesoPriorita[b.prioritaMassima] || 2) - (pesoPriorita[a.prioritaMassima] || 2);
      if (diffPrio !== 0) return diffPrio;
      return b.dataPiuRecente.localeCompare(a.dataPiuRecente);
    });
  }, [rilieviCampo]);

  // Conteggio totale segnalazioni aperte
  const totaleRilieviAperti = useMemo(() => {
    return rilieviCampo.filter((r) => !r.risolto).length;
  }, [rilieviCampo]);

  const getEtichettaTipoRilievo = (tipo: string) => {
    switch (tipo) {
      case 'vite_secca':
        return 'Vite secca';
      case 'ceppo_malato':
        return 'Ceppo malato';
      case 'trappola':
        return 'Trappola feromoni';
      case 'campione_drupe_grappoli':
        return 'Controllo grappoli';
      case 'punto_critico_gps':
        return 'Punto critico GPS';
      default:
        return 'Segnalazione';
    }
  };

  // Meteo cache per terreni (chiave memoizzata per evitare fetch ad ogni re-render)
  const [meteoMappe, setMeteoMappe] = useState<Record<string, DatiMeteoSintetici>>({});
  const meteoContextRef = useRef({ terreni, trattamenti });
  useEffect(() => {
    meteoContextRef.current = { terreni, trattamenti };
  }, [terreni, trattamenti]);

  const meteoDepsKey = useMemo(() => {
    return terreni
      .filter((t) => typeof t.lat === 'number' && typeof t.lng === 'number' && t.lat !== 0 && t.lng !== 0)
      .map((t) => {
        const trat = trattamenti
          .filter((tr) => tr.terrenoId === t.id && tr.stato === 'fatto')
          .sort((a, b) => b.dataFatto.localeCompare(a.dataFatto))[0];
        return `${t.id}:${t.lat}:${t.lng}:${trat?.dataFatto || ''}`;
      })
      .join('|');
  }, [terreni, trattamenti]);

  useEffect(() => {
    if (!meteoDepsKey) return;
    let isMounted = true;
    async function caricaMeteo() {
      const { terreni: tList, trattamenti: trList } = meteoContextRef.current;
      const terreniValidi = tList.filter(
        (t) => typeof t.lat === 'number' && typeof t.lng === 'number' && t.lat !== 0 && t.lng !== 0
      );

      const promesse = terreniValidi.map(async (t) => {
        const tratTerreno = trList
          .filter((tr) => tr.terrenoId === t.id && tr.stato === 'fatto')
          .sort((a, b) => b.dataFatto.localeCompare(a.dataFatto))[0];
        const m = await getMeteoPerTerreno(t, tratTerreno?.dataFatto);
        return { id: t.id, meteo: m };
      });

      const esiti = await Promise.allSettled(promesse);
      if (!isMounted) return;

      const nuoviDati: Record<string, DatiMeteoSintetici> = {};
      esiti.forEach((esito) => {
        if (esito.status === 'fulfilled' && esito.value.meteo) {
          nuoviDati[esito.value.id] = esito.value.meteo;
        }
      });
      setMeteoMappe(nuoviDati);
    }
    caricaMeteo();
    return () => {
      isMounted = false;
    };
  }, [meteoDepsKey]);

  // Modale Calcolatore Botte
  const [modalBotteAperto, setModalBotteAperto] = useState(false);

  // Eliminazione rapida lavoro recente
  const [lavoroDaEliminare, setLavoroDaEliminare] = useState<Lavoro | null>(null);

  const handleConfermaEliminaLavoro = async () => {
    if (!lavoroDaEliminare) return;
    await softDeleteLavoro(lavoroDaEliminare.id);
    setLavoroDaEliminare(null);
    mostraToast({ messaggio: 'Registrazione lavoro eliminata', tipo: 'success' });
  };

  // Trattamenti da eseguire o in ritardo
  const oggiStr = format(oggiDate, 'yyyy-MM-dd');
  const trattamentiDaFare = useMemo(() => {
    return trattamenti
      .filter((t) => {
        const stato = determinaStatoTrattamento(t, oggiDate);
        return stato === 'pianificato' || stato === 'in_ritardo';
      })
      .sort((a, b) => {
        const da = a.prossimoData || a.dataFatto;
        const db = b.prossimoData || b.dataFatto;
        return da.localeCompare(db);
      })
      .slice(0, 4);
  }, [trattamenti, oggiDate]);

  const eseguiRapidoTrattamento = async (trattamento: Trattamento) => {
    await segnaTrattamentoEseguito(trattamento.id, oggiStr);
    mostraToast({
      messaggio: 'Trattamento segnato come eseguito',
      tipo: 'success',
    });
  };

  // Riepilogo mese corrente
  const meseCorrenteStr = format(oggiDate, 'yyyy-MM');
  const lavoriMese = useMemo(() => {
    return lavori.filter((l) => l.data.startsWith(meseCorrenteStr));
  }, [lavori, meseCorrenteStr]);

  const riepilogoMese = useMemo(() => {
    let ggProprio = 0;
    let ggTerzi = 0;
    let maturatoTerzi = 0;

    for (const l of lavoriMese) {
      if (l.tipo === 'terzi') {
        ggTerzi += l.giornateUomoTotali;
        maturatoTerzi += l.prezzoFinale;
      } else {
        ggProprio += l.giornateUomoTotali;
      }
    }

    return {
      ggProprio: Number(ggProprio.toFixed(1)),
      ggTerzi: Number(ggTerzi.toFixed(1)),
      ggTotali: Number((ggProprio + ggTerzi).toFixed(1)),
      maturatoTerzi: Number(maturatoTerzi.toFixed(2)),
    };
  }, [lavoriMese]);

  const sintesiMeteoOggi = useMemo(() => {
    const lista = terreni
      .map((t) => ({ terreno: t, meteo: meteoMappe[t.id] }))
      .filter((x): x is { terreno: Terreno; meteo: DatiMeteoSintetici } => Boolean(x.meteo));
    if (lista.length === 0) return null;
    const ref = lista[0];
    const trattabili = lista.filter((x) => x.meteo.trattabilitaStato === 'ottimale').length;
    const attenzione = lista.filter((x) => x.meteo.trattabilitaStato === 'attenzione').length;
    return {
      terrenoRef: ref.terreno,
      meteoRef: ref.meteo,
      totaleConMeteo: lista.length,
      trattabili,
      attenzione,
    };
  }, [terreni, meteoMappe]);

  return (
    <div className="space-y-6 pb-[calc(6rem+env(safe-area-inset-bottom,0px))] md:pb-12 max-w-7xl mx-auto pl-[max(1rem,env(safe-area-inset-left,0px))] pr-[max(1rem,env(safe-area-inset-right,0px))] sm:px-6 pt-4">
      {/* Intestazione con saluto, data, meteo in evidenza e foto coltura principale */}
      <div className="relative bg-white rounded-[16px] border border-[#D8D4C8] shadow-[var(--ft-shadow-card)] overflow-hidden ft-furrow-pattern">
        <div className="hidden sm:block absolute inset-y-0 right-0 w-72 lg:w-96 pointer-events-none select-none">
          <ResponsivePicture
            basePath={colturaPrincipaleMeta.photoBasePath}
            alt=""
            width={640}
            height={480}
            sizes="384px"
            widths={[640, 1280]}
            className="w-full h-full object-cover opacity-30"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-white via-white/80 to-white/25" />
        </div>

        <div className="relative p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#57534E]">
              <span className="inline-block w-2 h-2 rounded-full bg-[#C98B3C]" />
              <span>{salutoGiorno} · {String(nomeAzienda)}</span>
              <span className="text-stone-300">•</span>
              <span className="tabular-nums">{lavoriMese.length} registrazioni nel mese</span>
            </div>
            <h1 className="font-display text-2xl sm:text-[28px] font-semibold text-[#1C1917] tracking-tight capitalize leading-tight">
              {format(oggiDate, 'EEEE d MMMM yyyy', { locale: it })}
            </h1>
            <p className="text-xs sm:text-sm text-[#57534E]">
              Situazione campi, trattabilità meteo e scadenze della giornata
            </p>
          </div>

          {sintesiMeteoOggi && (
            <div className="flex flex-wrap sm:flex-nowrap items-center gap-3 bg-[#F7F6F2]/95 backdrop-blur-xs border border-[#D8D4C8] rounded-[12px] p-3 shrink-0">
              <div className="flex items-center gap-2.5 pr-3 border-r border-[#D8D4C8]">
                <div className="w-9 h-9 rounded-[10px] bg-white border border-[#D8D4C8] flex items-center justify-center shrink-0">
                  {(() => {
                    const codice = sintesiMeteoOggi.meteoRef.giorniPrevisione[0]?.codiceMeteo ?? 0;
                    const t = tipoIconaMeteo(codice);
                    if (t === 'sereno') return <Sun className="w-5 h-5 text-[#C98B3C]" />;
                    if (t === 'parz_nuvoloso') return <CloudSun className="w-5 h-5 text-[#57534E]" />;
                    if (t === 'temporale') return <CloudLightning className="w-5 h-5 text-[#9E6822]" />;
                    if (t === 'coperto') return <Cloud className="w-5 h-5 text-stone-400" />;
                    return <CloudRain className="w-5 h-5 text-sky-600" />;
                  })()}
                </div>
                <div>
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-base font-extrabold text-[#1C1917] tabular-nums">
                      {sintesiMeteoOggi.meteoRef.temperaturaAttuale}°C
                    </span>
                    <span className="text-xs text-[#57534E] tabular-nums flex items-center gap-0.5">
                      <Wind className="w-3 h-3" />
                      {sintesiMeteoOggi.meteoRef.ventoAttualeKmH} km/h
                    </span>
                  </div>
                  <div className="text-[11px] text-[#57534E] truncate max-w-[140px]">
                    {sintesiMeteoOggi.terrenoRef.comuneNome || sintesiMeteoOggi.terrenoRef.nome}
                  </div>
                </div>
              </div>

              <div className="space-y-0.5">
                <div className="text-[10px] uppercase tracking-wider font-bold text-[#57534E]">
                  Posso trattare ora?
                </div>
                <div className="flex items-center gap-1.5">
                  <span
                    className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                      sintesiMeteoOggi.trattabili === sintesiMeteoOggi.totaleConMeteo
                        ? 'bg-[#2E5B45]'
                        : sintesiMeteoOggi.trattabili > 0 || sintesiMeteoOggi.attenzione > 0
                        ? 'bg-[#C98B3C]'
                        : 'bg-rose-600'
                    }`}
                  />
                  <span className="text-xs font-bold text-[#1C1917]">
                    {sintesiMeteoOggi.trattabili === sintesiMeteoOggi.totaleConMeteo
                      ? `Sì, ${sintesiMeteoOggi.trattabili}/${sintesiMeteoOggi.totaleConMeteo} campi idonei`
                      : sintesiMeteoOggi.trattabili > 0
                      ? `${sintesiMeteoOggi.trattabili}/${sintesiMeteoOggi.totaleConMeteo} idonei · verifica vento`
                      : sintesiMeteoOggi.attenzione > 0
                      ? 'Cautela per vento o caldo'
                      : 'Sconsigliato in questa fascia'}
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* STRUMENTI RAPIDI IN PRIMO PIANO */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 sm:gap-3">
        {/* Pulsante 1: Registra Lavoro a tutta larghezza su mobile */}
        <button
          type="button"
          onClick={() => onNavigaA('registra', { tab: 'lavoro' })}
          className="col-span-2 sm:col-span-1 min-h-[64px] p-3 sm:p-3.5 bg-[#244235] hover:bg-[#1A3127] text-white rounded-[14px] shadow-2xs border border-[#1A3127] flex items-center gap-3 transition-all cursor-pointer group text-left"
        >
          <div className="w-10 h-10 rounded-[10px] bg-white/10 flex items-center justify-center text-[#E8CFA8] group-hover:scale-105 transition-transform shrink-0 border border-white/10">
            <Calendar className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-xs sm:text-sm font-bold text-white leading-tight">
              Registra Lavoro
            </div>
            <div className="text-[11px] text-[#E7EFEA]/85 truncate leading-tight mt-0.5">
              1 gg / ½ gg o squadre
            </div>
          </div>
        </button>

        {/* Pulsante 2: Calcolo Botte e Dosi */}
        <button
          type="button"
          onClick={() => {
            tracciaEventoAnonimo('botte_usata', 'botte_usata');
            setModalBotteAperto(true);
          }}
          className="min-h-[64px] p-3 sm:p-3.5 bg-white hover:bg-[#FAF2E6]/40 border border-[#D8D4C8] border-l-4 border-l-[#C98B3C] rounded-[14px] shadow-2xs flex items-center gap-2.5 sm:gap-3 transition-all cursor-pointer group text-left"
        >
          <div className="w-9 h-9 rounded-[10px] bg-[#FAF2E6] flex items-center justify-center text-[#9E6822] group-hover:scale-105 transition-transform shrink-0">
            <Calculator className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="text-xs sm:text-sm font-bold text-[#1C1917] leading-tight">
              Calcolo Botte e Dosi
            </div>
            <div className="text-[11px] text-[#57534E] truncate leading-tight mt-0.5">
              Miscela atomizzatore, acqua e rame
            </div>
          </div>
        </button>

        {/* Pulsante 3: Nuovo Trattamento */}
        <button
          type="button"
          onClick={() => onNavigaA('registra', { tab: 'trattamento' })}
          className="min-h-[64px] p-3 sm:p-3.5 bg-white hover:bg-[#E7EFEA]/40 border border-[#D8D4C8] border-l-4 border-l-[#244235] rounded-[14px] shadow-2xs flex items-center gap-2.5 sm:gap-3 transition-all cursor-pointer group text-left"
        >
          <div className="w-9 h-9 rounded-[10px] bg-[#E7EFEA] flex items-center justify-center text-[#244235] group-hover:scale-105 transition-transform shrink-0">
            <ShieldCheck className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="text-xs sm:text-sm font-bold text-[#1C1917] leading-tight">
              Nuovo Trattamento
            </div>
            <div className="text-[11px] text-[#57534E] truncate leading-tight mt-0.5">
              Registro fitosanitario PAN
            </div>
          </div>
        </button>
      </div>

      {/* ALERT SEGNALAZIONI E ANOMALIE IN CAMPO DA GESTIRE (RAGGRUPPATE PER CLUSTER TERRENO + TIPO) */}
      {totaleRilieviAperti > 0 && (
        <div className="bg-[#FAF2E6]/90 border-2 border-[#E8CFA8] rounded-2xl p-4 sm:p-5 shadow-xs space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#E8CFA8] pb-2.5">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-[#9E6822] text-white flex items-center justify-center shrink-0 shadow-2xs">
                <AlertTriangle className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm sm:text-base font-extrabold text-[#5C3B10] flex items-center gap-2">
                  <span>Segnalazioni in campo da gestire</span>
                  <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-[#9E6822] text-white tabular-nums">
                    {totaleRilieviAperti}
                  </span>
                </h3>
                <p className="text-xs text-[#7C5018]">
                  {clusterRilieviDaGestire.length} cluster su {new Set(clusterRilieviDaGestire.map(c => c.terrenoId)).size} appezzamenti
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onNavigaA('terreni', { terrenoId: clusterRilieviDaGestire[0]?.terrenoId, sottoTab: 'rilievi' })}
              className="self-start sm:self-auto text-xs font-bold text-[#7C5018] hover:text-[#4A2F0C] underline inline-flex items-center gap-1 cursor-pointer"
            >
              <span>Gestisci nel terreno</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 pt-0.5">
            {clusterRilieviDaGestire.slice(0, 4).map((cluster) => {
              const terr = terreniMap.get(cluster.terrenoId);
              const count = cluster.rilievi.length;
              const etichetta = getEtichettaTipoRilievo(cluster.tipo);

              return (
                <div
                  key={cluster.chiave}
                  className="bg-white rounded-xl p-3 border border-[#E8CFA8] shadow-2xs flex flex-col justify-between gap-2 hover:border-[#C98B3C] transition-colors"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="w-2 h-2 rounded-full bg-[#C98B3C] shrink-0 animate-pulse" />
                        <span className="text-xs font-bold text-stone-900 truncate">
                          {terr?.nome || 'Appezzamento'}
                        </span>
                      </div>
                      <span className="text-[10px] font-semibold text-stone-500 tabular-nums shrink-0">
                        {cluster.dataPiuRecente}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-[#FAF2E6] text-[#5C3B10] border border-[#E8CFA8] inline-flex items-center gap-1.5">
                        <span>{etichetta}</span>
                        {count > 1 && (
                          <span className="bg-[#9E6822] text-white text-[10px] px-1.5 py-0.2 rounded-full font-extrabold tabular-nums">
                            {count} segnalazioni
                          </span>
                        )}
                      </span>
                      {cluster.prioritaMassima === 'alta' && (
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-rose-100 text-rose-800 border border-rose-200">
                          Priorità Alta
                        </span>
                      )}
                    </div>

                    {cluster.noteAggregate.length > 0 && (
                      <p className="text-xs text-stone-600 line-clamp-2 italic">
                        "{cluster.noteAggregate[0]}"
                        {cluster.noteAggregate.length > 1 && (
                          <span className="not-italic text-[10px] text-stone-400 ml-1">
                            (+ altre {cluster.noteAggregate.length - 1})
                          </span>
                        )}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-stone-100 text-xs">
                    <button
                      type="button"
                      onClick={() => onNavigaA('terreni', { terrenoId: cluster.terrenoId, sottoTab: 'rilievi' })}
                      className="text-[#244235] hover:underline font-semibold text-[11px] cursor-pointer"
                    >
                      Dettaglio appezzamento
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        for (const r of cluster.rilievi) {
                          await toggleRisoltoRilievo(r.id, true);
                        }
                        mostraToast({
                          messaggio: count > 1
                            ? `${count} segnalazioni archiviate come gestite`
                            : 'Segnalazione archiviata come gestita',
                          tipo: 'success'
                        });
                      }}
                      className="px-2.5 py-1 rounded-md bg-stone-100 hover:bg-[#244235] hover:text-white text-stone-700 text-[11px] font-semibold border border-stone-200 transition-colors cursor-pointer flex items-center gap-1"
                      title={count > 1 ? `Segna tutte le ${count} segnalazioni come gestite` : 'Segna gestito'}
                    >
                      <Check className="w-3 h-3" />
                      <span>{count > 1 ? `Segna tutti (${count})` : 'Segna gestito'}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 1. SITUAZIONE CAMPI: COMPATTA E LEGGIBILE */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-semibold text-[#1C1917]">
            Situazione campi e trattabilità
          </h2>
          <button
            type="button"
            onClick={() => onNavigaA('terreni')}
            className="text-xs font-semibold text-[#244235] hover:underline inline-flex items-center gap-1 cursor-pointer"
          >
            <span>Tutti i terreni</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {terreni.length === 0 ? (
          <EmptyState
            kind="terreni"
            title="Nessun appezzamento registrato"
            description="Aggiungi i tuoi campi per vedere qui meteo orario, semaforo trattabilità e fasi fenologiche."
            actionLabel="Vai agli appezzamenti"
            onAction={() => onNavigaA('terreni')}
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {terreni.map((terreno) => {
              const varieta = terreno.varietaPrincipaleId
                ? varietaMap.get(terreno.varietaPrincipaleId)
                : null;
              const campagna = campagne.find(
                (c) => c.terrenoId === terreno.id && c.anno === annoCorrente
              );
              const ciclo = calcolaStatoCicloVitale({ terreno, varieta, campagna, dataRiferimento: oggiDate });
              const meteo = meteoMappe[terreno.id];
              const coltMeta = getColturaVisualMeta(terreno.colturaId, terreno.formaAllevamento);
              const ColtIcon = coltMeta.Icon;

              const isVite = terreno.colturaId === 'vigneto';

              // Ultimo rilievo Gradi Babo per vigneto
              let ultimoBabo: number | null = null;
              if (isVite) {
                const rilieviTerreno = analisiMaturazione
                  .filter((a) => a.terrenoId === terreno.id)
                  .sort((a, b) => b.data.localeCompare(a.data));
                if (rilieviTerreno.length > 0) {
                  ultimoBabo = getGradiBaboAnalisi(rilieviTerreno[0]);
                }
              }

              return (
                <div
                  key={terreno.id}
                  onClick={() => onNavigaA('terreni', { terrenoId: terreno.id })}
                  className={`bg-white rounded-[14px] border border-[#D8D4C8] p-3.5 space-y-3 hover:border-[#244235]/50 transition-all cursor-pointer shadow-2xs border-l-4 ${coltMeta.accentBorderClass}`}
                >
                  {/* Intestazione card terreno con miniatura foto coltura */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="relative w-11 h-11 rounded-[10px] overflow-hidden border border-[#D8D4C8] shrink-0 bg-[#EFECE4]">
                        <ResponsivePicture
                          basePath={coltMeta.photoBasePath}
                          alt={coltMeta.photoAlt}
                          width={88}
                          height={88}
                          sizes="44px"
                          widths={[640]}
                          className="w-full h-full object-cover"
                        />
                        <span
                          className={`absolute bottom-0.5 right-0.5 w-4.5 h-4.5 rounded-md flex items-center justify-center border shadow-2xs ${coltMeta.iconBgClass}`}
                        >
                          <ColtIcon className="w-2.5 h-2.5" />
                        </span>
                      </div>
                      <div className="min-w-0">
                        <div className="font-display font-semibold text-[#1C1917] text-base leading-snug truncate">
                          {terreno.nome}
                        </div>
                        <div className="text-xs text-[#57534E] truncate">
                          {coltMeta.label}
                          {varieta && ` · ${varieta.nome}`}
                          {` · ${terreno.superficieHa.toFixed(2)} ha`}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      {ultimoBabo !== null && (
                        <span
                          className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-[#F7ECEF] text-[#6B2D3A] border border-[#E2C2CA] tabular-nums"
                          title="Ultimo rilievo mostimetrico"
                        >
                          {ultimoBabo} °Babo
                        </span>
                      )}
                      <Badge variant={coltMeta.badgeVariant} size="sm">
                        {coltMeta.label}
                      </Badge>
                    </div>
                  </div>

                  {/* Fase fenologica corrente compatta */}
                  {ciclo?.faseAttuale && (
                    <div className="bg-[#F7F6F2] rounded-[10px] p-2.5 border border-[#D8D4C8]/80 space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <div className="font-semibold text-[#1C1917] truncate">
                          {ciclo.faseAttuale.nome}
                        </div>
                        <span className="text-[10px] font-semibold text-[#57534E] shrink-0 tabular-nums">
                          {ciclo.percentualeAnno}%
                        </span>
                      </div>

                      <div className="h-1.5 w-full bg-[#EFECE4] rounded-full overflow-hidden">
                        <div
                          className="h-full bg-[#244235] rounded-full transition-all"
                          style={{ width: `${ciclo.percentualeAnno}%` }}
                        />
                      </div>
                    </div>
                  )}

                  {/* Card trattabilità visiva con semaforo e parametri */}
                  {meteo ? (
                    <div
                      className={`rounded-[10px] px-2.5 py-2 border space-y-1 ${
                        meteo.trattabilitaStato === 'ottimale'
                          ? 'bg-[#E7EFEA]/65 border-[#BFD5C8]'
                          : meteo.trattabilitaStato === 'attenzione'
                          ? 'bg-[#FAF2E6]/80 border-[#E8CFA8]'
                          : 'bg-[#FCEAEA]/70 border-[#F5C2C2]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <div className="flex items-center gap-2">
                          <span
                            className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                              meteo.trattabilitaStato === 'ottimale'
                                ? 'bg-[#2E5B45]'
                                : meteo.trattabilitaStato === 'attenzione'
                                ? 'bg-[#C98B3C]'
                                : 'bg-rose-600'
                            }`}
                          />
                          <span className="font-bold text-[#1C1917]">
                            {meteo.trattabilitaStato === 'ottimale'
                              ? 'Trattabile ora'
                              : meteo.trattabilitaStato === 'attenzione'
                              ? 'Cautela vento/caldo'
                              : 'Non trattabile'}
                          </span>
                        </div>

                        <div className="flex items-center gap-2 text-[11px] tabular-nums font-semibold text-[#1C1917]">
                          <span>{meteo.temperaturaAttuale}°C</span>
                          <span className="text-stone-400">·</span>
                          <span className={`flex items-center gap-0.5 ${meteo.ventoAttualeKmH > 18 ? 'text-rose-700 font-bold' : 'text-[#57534E]'}`}>
                            <Wind className="w-3 h-3" />
                            {meteo.ventoAttualeKmH} km/h
                          </span>
                        </div>
                      </div>

                      {meteo.pioggiaDallUltimoTrattamentoMm >= 22 ? (
                        <div className="text-[11px] text-rose-800 font-bold flex items-center gap-1 pt-0.5">
                          <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                          <span>Rame dilavato ({meteo.pioggiaDallUltimoTrattamentoMm} mm pioggia)</span>
                        </div>
                      ) : meteo.prossimaFinestraUtile && meteo.trattabilitaStato !== 'ottimale' ? (
                        <div className="text-[10px] text-[#57534E] flex items-center gap-1 tabular-nums">
                          <Clock className="w-3 h-3 text-[#57534E]" />
                          <span>Finestra favorevole: {meteo.prossimaFinestraUtile}</span>
                        </div>
                      ) : null}
                    </div>
                  ) : (
                    <div className="text-xs text-[#57534E] pt-1 border-t border-stone-100 flex items-center gap-1">
                      <span>Posizione GPS non configurata per il meteo</span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 3. SCADENZE E TRATTAMENTI */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-semibold text-[#1C1917]">Trattamenti in scadenza</h2>
          <button
            type="button"
            onClick={() => onNavigaA('colture', { scheda: 'difesa' })}
            className="text-xs font-semibold text-[#244235] hover:underline inline-flex items-center gap-1 cursor-pointer"
          >
            <span>Quaderno di campagna</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {trattamentiDaFare.length === 0 ? (
          <EmptyState
            kind="trattamenti"
            compact
            title="Nessun trattamento in scadenza"
            description="Non risultano interventi fitosanitari in ritardo o pianificati per i prossimi giorni."
            actionLabel="Registra trattamento"
            onAction={() => onNavigaA('registra', { tab: 'trattamento' })}
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {trattamentiDaFare.map((trat) => {
              const dataPrevista = trat.prossimoData || trat.dataFatto;
              const isRitardo = determinaStatoTrattamento(trat, oggiDate) === 'in_ritardo' || (Boolean(dataPrevista) && dataPrevista < oggiStr);
              const prod = trat.prodottoId ? prodottiMap.get(trat.prodottoId) : null;
              const terr = terreniMap.get(trat.terrenoId);

              return (
                <div
                  key={trat.id}
                  className={`bg-white rounded-xl border p-4 flex items-center justify-between gap-3 shadow-2xs ${
                    isRitardo ? 'border-[#FECACA] bg-[#FEF2F2]/30' : 'border-[#D6D3C9]'
                  }`}
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <Badge variant={isRitardo ? 'danger' : 'warning'} size="sm">
                        {isRitardo ? 'In ritardo' : 'Pianificato'}
                      </Badge>
                      <span className="text-xs text-stone-600 tabular-nums">
                        Previsto: {dataPrevista}
                      </span>
                    </div>
                    <div className="text-sm font-bold text-stone-900 truncate">
                      {prod ? prod.nome : trat.prodottoLibero || 'Trattamento'}
                    </div>
                    <div className="text-xs text-stone-600 truncate">
                      {terr?.nome || 'Appezzamento'}
                      {trat.dose && ` · Dose: ${trat.dose}`}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => eseguiRapidoTrattamento(trat)}
                    className="h-11 px-3.5 rounded-lg bg-[#244235] hover:bg-[#1A3127] text-white text-xs font-semibold transition-colors flex items-center gap-1.5 shrink-0 cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5" strokeWidth={2.5} />
                    <span>Segna eseguito</span>
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 4. RIEPILOGO MESE IN CORSO */}
      <div className="bg-white rounded-[14px] border border-[#D8D4C8] p-5 shadow-2xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#EFECE4] pb-3">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#1C1917] capitalize">
              Riepilogo mese di {format(oggiDate, 'MMMM yyyy', { locale: it })}
            </h2>
            <p className="text-xs text-[#57534E]">Presenze ed estratti lavorazioni</p>
          </div>
          <button
            type="button"
            onClick={() => onNavigaA('gestione', { scheda: 'rendiconti' })}
            className="text-xs font-semibold text-[#244235] hover:underline inline-flex items-center gap-1 cursor-pointer self-start sm:self-auto"
          >
            <span>Estrai rendiconto completo</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5 text-center">
          <div className="p-3 bg-[#F7F6F2] rounded-[10px] border border-[#D8D4C8]/80">
            <div className="text-xs text-[#57534E] font-medium">Giornate totali</div>
            <div className="text-xl font-bold text-[#1C1917] tabular-nums mt-0.5">
              {riepilogoMese.ggTotali} <span className="text-xs font-normal">gg</span>
            </div>
          </div>
          <div className="p-3 bg-[#F7F6F2] rounded-[10px] border border-[#D8D4C8]/80">
            <div className="text-xs text-[#57534E] font-medium">Terreni propri</div>
            <div className="text-xl font-bold text-[#1C1917] tabular-nums mt-0.5">
              {riepilogoMese.ggProprio} <span className="text-xs font-normal">gg</span>
            </div>
          </div>
          <div className="p-3 bg-[#F7F6F2] rounded-[10px] border border-[#D8D4C8]/80">
            <div className="text-xs text-[#57534E] font-medium">Conto terzi</div>
            <div className="text-xl font-bold text-[#1C1917] tabular-nums mt-0.5">
              {riepilogoMese.ggTerzi} <span className="text-xs font-normal">gg</span>
            </div>
          </div>
          <div className="p-3 bg-[#FAF2E6]/70 rounded-[10px] border border-[#E8CFA8]">
            <div className="text-xs text-[#7C5018] font-semibold">Maturato terzi</div>
            <div className="text-xl font-bold text-[#7C5018] tabular-nums mt-0.5">
              {riepilogoMese.maturatoTerzi.toFixed(2)} €
            </div>
          </div>
        </div>

        {/* Ultimi lavori con gestione rapida e cancellazione */}
        <div className="space-y-2 pt-2">
          <div className="flex items-center justify-between">
            <div className="text-xs font-semibold text-[#57534E] uppercase tracking-wider">
              Ultime lavorazioni registrate
            </div>
            <span className="text-xs text-[#57534E] tabular-nums">
              Mostrati {Math.min(lavori.length, 8)} di {lavori.length}
            </span>
          </div>
          {lavori.length === 0 ? (
            <EmptyState
              kind="lavori"
              compact
              title="Nessuna lavorazione registrata"
              description="Registra una giornata o mezza giornata di lavoro per iniziare a calcolare ore e rendiconti."
              actionLabel="Registra primo lavoro"
              onAction={() => onNavigaA('registra', { tab: 'lavoro' })}
            />
          ) : (
            <div className="divide-y divide-stone-100 border border-stone-200 rounded-lg overflow-hidden bg-white">
              {lavori.slice(0, 8).map((lav) => (
                <div key={lav.id} className="p-3 flex items-center justify-between gap-3 text-xs sm:text-sm hover:bg-stone-50 transition-colors">
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold text-stone-900 truncate">
                      {attivitaMap.get(lav.attivitaId)?.nome || lav.attivitaId}
                      {' · '}
                      <span className="text-stone-700 font-normal">
                        {terreniMap.get(lav.terrenoId)?.nome || 'Appezzamento'}
                      </span>
                    </div>
                    <div className="text-xs text-stone-600 tabular-nums">
                      {lav.data} · {lav.durataCantiere === 1 ? '1 giornata' : '½ giornata'} ({lav.giornateUomoTotali} gg persona)
                      {lav.note ? ` · ${lav.note}` : ''}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <div className="text-right">
                      <div className="font-bold text-stone-900 tabular-nums">
                        {lav.prezzoFinale.toFixed(2)} €
                      </div>
                      <Badge variant={lav.tipo === 'terzi' ? (lav.statoPagamento === 'saldato' ? 'success' : 'warning') : 'neutral'} size="sm">
                        {lav.tipo === 'terzi' ? (lav.statoPagamento === 'saldato' ? 'Saldato' : 'Da incassare') : 'Interno'}
                      </Badge>
                    </div>
                    <button
                      type="button"
                      onClick={() => onNavigaA('gestione', { scheda: 'rendiconti' })}
                      className="p-1.5 rounded-md text-stone-500 hover:text-stone-800 hover:bg-stone-100 transition-colors cursor-pointer"
                      title="Vedi nei rendiconti"
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setLavoroDaEliminare(lav)}
                      className="p-1.5 rounded-md text-stone-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                      title="Elimina registrazione"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* MODALE CALCOLATORE BOTTE STANDALONE */}
      <CalcolatoreBotteModal
        isOpen={modalBotteAperto}
        onClose={() => setModalBotteAperto(false)}
        terreni={terreni}
        prodotti={prodotti}
      />

      {/* CONFERMA ELIMINAZIONE LAVORO RECENTE */}
      <ConfirmDialog
        isOpen={lavoroDaEliminare !== null}
        titolo="Eliminare registrazione lavoro?"
        messaggio={`Confermi di voler eliminare la registrazione di ${
          lavoroDaEliminare
            ? (attivitaMap.get(lavoroDaEliminare.attivitaId)?.nome || lavoroDaEliminare.attivitaId) +
              ' del ' +
              lavoroDaEliminare.data
            : 'questo lavoro'
        }? La rimozione aggiornerà subito i totali del mese.`}
        testoConferma="Elimina lavoro"
        variante="danger"
        onConfirm={handleConfermaEliminaLavoro}
        onClose={() => setLavoroDaEliminare(null)}
      />
    </div>
  );
};
