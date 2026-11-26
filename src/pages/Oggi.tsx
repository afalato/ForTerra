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
  Leaf,
  Grape,
  TreeDeciduous,
  Calculator,
  Trash2,
  Edit2,
  Calendar,
  AlertTriangle,
} from 'lucide-react';
import { db } from '../db/schema';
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

  return (
    <div className="space-y-6 pb-24 md:pb-12 max-w-7xl mx-auto px-4 sm:px-6 pt-4">
      {/* Intestazione data */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 border-b border-[#D6D3C9] pb-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-stone-900 tracking-tight capitalize">
            {format(oggiDate, 'EEEE d MMMM yyyy', { locale: it })}
          </h1>
          <p className="text-xs sm:text-sm text-stone-600 font-medium">
            Cruscotto giornaliero delle attività e situazione agronomica
          </p>
        </div>
        <div className="text-xs text-stone-600 tabular-nums">
          {lavoriMese.length} registrazioni nel mese
        </div>
      </div>

      {/* STRUMENTI RAPIDI IN PRIMO PIANO */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 sm:gap-3">
        {/* Pulsante 1: Registra Lavoro a tutta larghezza su mobile */}
        <button
          type="button"
          onClick={() => onNavigaA('registra', { tab: 'lavoro' })}
          className="col-span-2 sm:col-span-1 min-h-[64px] p-3 sm:p-3.5 bg-[#1E3F30] hover:bg-[#142A20] text-white rounded-xl shadow-xs border border-[#142A20] flex items-center gap-3 transition-all cursor-pointer group text-left"
        >
          <div className="w-10 h-10 rounded-lg bg-[#2D5A45] flex items-center justify-center text-emerald-300 group-hover:scale-105 transition-transform shrink-0 border border-white/10">
            <Calendar className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-xs sm:text-sm font-bold text-white leading-tight">
              Registra Lavoro
            </div>
            <div className="text-[11px] text-emerald-200/90 truncate leading-tight mt-0.5">
              1 gg / ½ gg o squadre
            </div>
          </div>
        </button>

        {/* Pulsante 2: Calcolo Botte e Dosi */}
        <button
          type="button"
          onClick={() => setModalBotteAperto(true)}
          className="min-h-[64px] p-3 sm:p-3.5 bg-white hover:bg-stone-50 border border-[#D6D3C9] border-l-4 border-l-[#1E3F30] rounded-xl shadow-2xs flex items-center gap-2.5 sm:gap-3 transition-all cursor-pointer group text-left"
        >
          <div className="w-9 h-9 rounded-lg bg-stone-100 flex items-center justify-center text-[#1E3F30] group-hover:scale-105 transition-transform shrink-0">
            <Calculator className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="text-xs sm:text-sm font-bold text-stone-900 leading-tight">
              Calcolo Botte e Dosi
            </div>
            <div className="text-[11px] text-stone-600 truncate leading-tight mt-0.5">
              Miscela atomizzatore, acqua e rame
            </div>
          </div>
        </button>

        {/* Pulsante 3: Nuovo Trattamento */}
        <button
          type="button"
          onClick={() => onNavigaA('registra', { tab: 'trattamento' })}
          className="min-h-[64px] p-3 sm:p-3.5 bg-white hover:bg-stone-50 border border-[#D6D3C9] border-l-4 border-l-[#0F766E] rounded-xl shadow-2xs flex items-center gap-2.5 sm:gap-3 transition-all cursor-pointer group text-left"
        >
          <div className="w-9 h-9 rounded-lg bg-teal-50 flex items-center justify-center text-[#0F766E] group-hover:scale-105 transition-transform shrink-0">
            <ShieldCheck className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="text-xs sm:text-sm font-bold text-stone-900 leading-tight">
              Nuovo Trattamento
            </div>
            <div className="text-[11px] text-stone-600 truncate leading-tight mt-0.5">
              Registro fitosanitario
            </div>
          </div>
        </button>
      </div>

      {/* ALERT SEGNALAZIONI E ANOMALIE IN CAMPO DA GESTIRE (RAGGRUPPATE PER CLUSTER TERRENO + TIPO) */}
      {totaleRilieviAperti > 0 && (
        <div className="bg-amber-50/90 border-2 border-amber-300 rounded-2xl p-4 sm:p-5 shadow-xs space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-amber-200/80 pb-2.5">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-amber-600 text-white flex items-center justify-center shrink-0 shadow-2xs">
                <AlertTriangle className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm sm:text-base font-extrabold text-amber-950 flex items-center gap-2">
                  <span>Segnalazioni in campo da gestire</span>
                  <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-amber-600 text-white tabular-nums">
                    {totaleRilieviAperti}
                  </span>
                </h3>
                <p className="text-xs text-amber-900/80">
                  {clusterRilieviDaGestire.length} cluster su {new Set(clusterRilieviDaGestire.map(c => c.terrenoId)).size} appezzamenti
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onNavigaA('terreni', { terrenoId: clusterRilieviDaGestire[0]?.terrenoId, sottoTab: 'rilievi' })}
              className="self-start sm:self-auto text-xs font-bold text-amber-900 hover:text-amber-950 underline inline-flex items-center gap-1 cursor-pointer"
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
                  className="bg-white rounded-xl p-3 border border-amber-200/90 shadow-2xs flex flex-col justify-between gap-2 hover:border-amber-400 transition-colors"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="w-2 h-2 rounded-full bg-amber-500 shrink-0 animate-pulse" />
                        <span className="text-xs font-bold text-stone-900 truncate">
                          {terr?.nome || 'Appezzamento'}
                        </span>
                      </div>
                      <span className="text-[10px] font-semibold text-stone-500 tabular-nums shrink-0">
                        {cluster.dataPiuRecente}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-amber-100 text-amber-950 border border-amber-300 inline-flex items-center gap-1.5">
                        <span>{etichetta}</span>
                        {count > 1 && (
                          <span className="bg-amber-600 text-white text-[10px] px-1.5 py-0.2 rounded-full font-extrabold tabular-nums">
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
                      className="text-[#1E3F30] hover:underline font-semibold text-[11px] cursor-pointer"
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
                      className="px-2.5 py-1 rounded-md bg-stone-100 hover:bg-emerald-600 hover:text-white text-stone-700 text-[11px] font-semibold border border-stone-200 transition-colors cursor-pointer flex items-center gap-1"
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
          <h2 className="text-base font-bold text-stone-900">Situazione campi e ciclo vegetativo</h2>
          <button
            onClick={() => onNavigaA('terreni')}
            className="text-xs font-semibold text-[#1E3F30] hover:underline inline-flex items-center gap-1 cursor-pointer"
          >
            <span>Tutti i terreni</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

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

            const isVite = terreno.colturaId === 'vigneto';
            const isOlivo = terreno.colturaId === 'uliveto';
            const isFrutteto = terreno.colturaId === 'frutteto';
            const isAgrumeto = terreno.colturaId === 'agrumeto';
            const isGuscio = terreno.colturaId === 'frutta_guscio';
            const nomeColturaBadge =
              isVite ? 'Vigneto'
              : isOlivo ? 'Uliveto'
              : isFrutteto ? 'Frutteto'
              : isAgrumeto ? 'Agrumeto'
              : isGuscio ? 'Guscio'
              : terreno.colturaId === 'seminativo' ? 'Seminativo'
              : terreno.colturaId === 'orto' ? 'Orto'
              : terreno.colturaId;
            const badgeVariant =
              isVite ? 'vigneto'
              : isOlivo ? 'uliveto'
              : isFrutteto ? 'frutteto'
              : isAgrumeto ? 'agrumeto'
              : isGuscio ? 'frutta_guscio'
              : 'neutral';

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
                className={`bg-white rounded-xl border border-[#D6D3C9] p-3.5 space-y-2.5 hover:border-stone-400 transition-all cursor-pointer shadow-2xs border-l-4 ${
                  isVite
                    ? 'border-l-[#881337]'
                    : isOlivo
                    ? 'border-l-[#4D7C0F]'
                    : isFrutteto
                    ? 'border-l-[#C2410C]'
                    : isAgrumeto
                    ? 'border-l-[#CA8A04]'
                    : 'border-l-stone-400'
                }`}
              >
                {/* Intestazione card terreno */}
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 border ${
                        isVite
                          ? 'bg-[#FFF1F2] text-[#881337] border-[#FECDD3]'
                          : isOlivo
                          ? 'bg-[#F7FEE7] text-[#4D7C0F] border-[#D9F99D]'
                          : isFrutteto
                          ? 'bg-[#FFF7ED] text-[#C2410C] border-[#FED7AA]'
                          : isAgrumeto
                          ? 'bg-[#FEFCE8] text-[#A16207] border-[#FEF08A]'
                          : 'bg-stone-100 text-stone-700 border-stone-200'
                      }`}
                    >
                      {isVite ? (
                        <Grape className="w-5 h-5" />
                      ) : isOlivo || isFrutteto || isAgrumeto || isGuscio ? (
                        <TreeDeciduous className="w-5 h-5" />
                      ) : (
                        <Leaf className="w-5 h-5" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="font-bold text-stone-900 text-sm sm:text-base truncate">{terreno.nome}</div>
                      <div className="text-xs text-stone-600 truncate capitalize">
                        {nomeColturaBadge}
                        {varieta && ` · ${varieta.nome}`}
                        {` · ${terreno.superficieHa.toFixed(2)} ha`}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    {ultimoBabo !== null && (
                      <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-[#FFF1F2] text-[#881337] border border-[#FECDD3] tabular-nums" title="Ultimo rilievo mostimetrico">
                        {ultimoBabo} °Babo
                      </span>
                    )}
                    <Badge variant={badgeVariant} size="sm">
                      {nomeColturaBadge}
                    </Badge>
                  </div>
                </div>

                {/* Fase fenologica corrente compatta */}
                {ciclo?.faseAttuale && (
                  <div className="bg-[#F5F4EF] rounded-lg p-2.5 border border-[#D6D3C9]/70 space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <div className="font-bold text-stone-900 truncate">
                        {ciclo.faseAttuale.nome}
                      </div>
                      <span className="text-[10px] font-semibold text-stone-600 shrink-0 tabular-nums">
                        {ciclo.percentualeAnno}%
                      </span>
                    </div>

                    <div className="h-1.5 w-full bg-stone-200 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[#1E3F30] rounded-full transition-all"
                        style={{ width: `${ciclo.percentualeAnno}%` }}
                      />
                    </div>
                  </div>
                )}

                {/* Meteo compatto con trattabilità */}
                {meteo ? (
                  <div className="space-y-1 pt-1 border-t border-stone-100">
                    <div className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2">
                        {(() => {
                          const codice = meteo.giorniPrevisione[0]?.codiceMeteo ?? 0;
                          const t = tipoIconaMeteo(codice);
                          if (t === 'sereno') return <Sun className="w-4 h-4 text-amber-500 shrink-0" />;
                          if (t === 'parz_nuvoloso') return <CloudSun className="w-4 h-4 text-stone-500 shrink-0" />;
                          if (t === 'temporale') return <CloudLightning className="w-4 h-4 text-amber-600 shrink-0" />;
                          if (t === 'coperto') return <Cloud className="w-4 h-4 text-stone-400 shrink-0" />;
                          return <CloudRain className="w-4 h-4 text-blue-500 shrink-0" />;
                        })()}

                        <span className="font-bold text-stone-900 tabular-nums">
                          {meteo.temperaturaAttuale} °C
                        </span>

                        <span className="flex items-center gap-0.5 text-stone-600 tabular-nums text-[11px]">
                          <Wind className="w-3 h-3 text-stone-400" />
                          <span className={meteo.ventoAttualeKmH > 18 ? 'text-rose-700 font-bold' : ''}>
                            {meteo.ventoAttualeKmH} km/h
                          </span>
                        </span>
                      </div>

                      <Badge
                        variant={
                          meteo.trattabilitaStato === 'ottimale'
                            ? 'success'
                            : meteo.trattabilitaStato === 'attenzione'
                            ? 'warning'
                            : 'danger'
                        }
                        size="sm"
                      >
                        {meteo.trattabilitaStato === 'ottimale'
                          ? 'Trattabile'
                          : meteo.trattabilitaStato === 'attenzione'
                          ? 'Vento/Caldo'
                          : 'Non trattabile'}
                      </Badge>
                    </div>

                    {meteo.pioggiaDallUltimoTrattamentoMm >= 22 ? (
                      <div className="text-[11px] text-rose-700 font-bold flex items-center gap-1">
                        <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                        <span>Soglia dilavamento rame superata ({meteo.pioggiaDallUltimoTrattamentoMm} mm)</span>
                      </div>
                    ) : meteo.prossimaFinestraUtile && meteo.trattabilitaStato !== 'ottimale' ? (
                      <div className="text-[10px] text-stone-600 flex items-center gap-1 tabular-nums">
                        <Clock className="w-3 h-3 text-stone-400" />
                        <span>Finestra favorevole: {meteo.prossimaFinestraUtile}</span>
                      </div>
                    ) : null}
                  </div>
                ) : (
                  <div className="text-xs text-stone-500 pt-1 border-t border-stone-100 flex items-center gap-1">
                    <span>Posizione meteo non configurata</span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* 3. SCADENZE E TRATTAMENTI */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-stone-900">Trattamenti in scadenza</h2>
          <button
            onClick={() => onNavigaA('colture', { scheda: 'difesa' })}
            className="text-xs font-semibold text-[#1E3F30] hover:underline inline-flex items-center gap-1 cursor-pointer"
          >
            <span>Quaderno di campagna</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {trattamentiDaFare.length === 0 ? (
          <div className="bg-white rounded-xl border border-[#D6D3C9] p-5 text-center text-sm text-stone-600">
            Nessun trattamento pianificato in ritardo o nei prossimi giorni.
          </div>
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
                    className="h-11 px-3.5 rounded-lg bg-[#1E3F30] hover:bg-[#142A20] text-white text-xs font-semibold transition-colors flex items-center gap-1.5 shrink-0 cursor-pointer"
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
      <div className="bg-white rounded-xl border border-[#D6D3C9] p-5 shadow-2xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-stone-200 pb-3">
          <div>
            <h2 className="text-base font-bold text-stone-900">
              Riepilogo mese di {format(oggiDate, 'MMMM yyyy', { locale: it })}
            </h2>
            <p className="text-xs text-stone-600">Presenze ed estratti lavorazioni</p>
          </div>
          <button
            onClick={() => onNavigaA('gestione', { scheda: 'rendiconti' })}
            className="text-xs font-semibold text-[#1E3F30] hover:underline inline-flex items-center gap-1 cursor-pointer self-start sm:self-auto"
          >
            <span>Estrai rendiconto completo</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-center">
          <div className="p-3 bg-stone-50 rounded-lg border border-stone-200/70">
            <div className="text-xs text-stone-600 font-medium">Giornate totali</div>
            <div className="text-xl font-bold text-stone-900 tabular-nums mt-0.5">
              {riepilogoMese.ggTotali} <span className="text-xs font-normal">gg</span>
            </div>
          </div>
          <div className="p-3 bg-stone-50 rounded-lg border border-stone-200/70">
            <div className="text-xs text-stone-600 font-medium">Terreni propri</div>
            <div className="text-xl font-bold text-stone-900 tabular-nums mt-0.5">
              {riepilogoMese.ggProprio} <span className="text-xs font-normal">gg</span>
            </div>
          </div>
          <div className="p-3 bg-stone-50 rounded-lg border border-stone-200/70">
            <div className="text-xs text-stone-600 font-medium">Conto terzi</div>
            <div className="text-xl font-bold text-stone-900 tabular-nums mt-0.5">
              {riepilogoMese.ggTerzi} <span className="text-xs font-normal">gg</span>
            </div>
          </div>
          <div className="p-3 bg-stone-50 rounded-lg border border-stone-200/70">
            <div className="text-xs text-stone-600 font-medium">Maturato terzi</div>
            <div className="text-xl font-bold text-[#1E3F30] tabular-nums mt-0.5">
              {riepilogoMese.maturatoTerzi.toFixed(2)} €
            </div>
          </div>
        </div>

        {/* Ultimi lavori con gestione rapida e cancellazione */}
        <div className="space-y-2 pt-2">
          <div className="flex items-center justify-between">
            <div className="text-xs font-semibold text-stone-600 uppercase tracking-wider">
              Ultime lavorazioni registrate
            </div>
            <span className="text-xs text-stone-600 tabular-nums">
              Mostrati {Math.min(lavori.length, 8)} di {lavori.length}
            </span>
          </div>
          {lavori.length === 0 ? (
            <div className="text-xs text-stone-600 italic p-3 text-center bg-stone-50 rounded-lg">
              Nessun lavoro registrato di recente
            </div>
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
