import React, { useState, useRef, useEffect } from 'react';
import {
  Check,
  Sprout,
  ShieldAlert,
  Clock,
  SlidersHorizontal,
  Leaf,
  Calendar,
  Activity,
  ArrowRight,
  RotateCcw,
  BookOpen,
  Info,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { FaseFenologicaDef } from '../domain/cicloVitale';
import { Terreno, VarietaColturale } from '../domain/types';
import { Badge } from './Badge';

export interface CicloVitaleTimelineProps {
  terreno: Terreno;
  varieta?: VarietaColturale | null;
  cicloVitale: {
    fasi: FaseFenologicaDef[];
    indiceAttuale: number;
    faseAttuale: FaseFenologicaDef;
    scostamentoGiorni: number;
    faseConfermataManualmente: boolean;
    percentualeAnno: number;
    dataRaccoltaStimata: string | null;
    giorniAllaRaccolta: number | null;
  };
  onApriTaratura?: (faseId: string) => void;
}

// Mappa cromatica botanica per le fasi del ciclo vitale
function getStileFase(id: string, colturaId: string) {
  if (id.includes('riposo')) {
    return { bgNodo: 'bg-stone-600', text: 'text-stone-700', pill: 'bg-stone-100 text-stone-700' };
  }
  if (id.includes('germogliamento') || id.includes('pianto') || id.includes('mignolatura')) {
    return { bgNodo: 'bg-lime-600', text: 'text-lime-800', pill: 'bg-lime-100 text-lime-900' };
  }
  if (id.includes('fioritura')) {
    return { bgNodo: 'bg-amber-500', text: 'text-amber-800', pill: 'bg-amber-100 text-amber-900' };
  }
  if (id.includes('allegagione') || id.includes('indurimento')) {
    return { bgNodo: 'bg-emerald-600', text: 'text-emerald-800', pill: 'bg-emerald-100 text-emerald-900' };
  }
  if (id.includes('invaiatura') || id.includes('inolizione')) {
    return { bgNodo: 'bg-rose-700', text: 'text-rose-900', pill: 'bg-rose-100 text-rose-900' };
  }
  if (id.includes('raccolta') || id.includes('maturazione')) {
    return colturaId === 'vigneto'
      ? { bgNodo: 'bg-[#881337]', text: 'text-[#881337]', pill: 'bg-[#FFF1F2] text-[#881337]' }
      : { bgNodo: 'bg-[#365314]', text: 'text-[#365314]', pill: 'bg-[#F7FEE7] text-[#365314]' };
  }
  return { bgNodo: 'bg-[#244235]', text: 'text-[#244235]', pill: 'bg-stone-100 text-stone-700' };
}

export const CicloVitaleTimeline: React.FC<CicloVitaleTimelineProps> = ({
  terreno,
  varieta,
  cicloVitale,
  onApriTaratura,
}) => {
  const {
    fasi,
    indiceAttuale,
    faseAttuale,
    faseConfermataManualmente,
    percentualeAnno,
    dataRaccoltaStimata,
    giorniAllaRaccolta,
  } = cicloVitale;

  // Fase selezionata dall'utente per consultazione (null => fase attuale in corso)
  const [faseSelezionataId, setFaseSelezionataId] = useState<string | null>(null);
  const faseSelezionata =
    (faseSelezionataId ? fasi.find((f) => f.id === faseSelezionataId) : null) || faseAttuale;
  // Stato visibilità pannello fonti scientifiche
  const [mostraFonti, setMostraFonti] = useState(false);

  // Riferimenti per centrare lo stato attuale su schermi mobili
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const activeNodeRef = useRef<HTMLButtonElement>(null);

  const isFaseSelezionataAttuale = faseSelezionata.id === faseAttuale.id;

  // Funzione per centrare orizzontalmente il nodo attivo nello scroll
  const centraFaseAttuale = (smooth = true) => {
    if (activeNodeRef.current && scrollContainerRef.current) {
      const container = scrollContainerRef.current;
      const node = activeNodeRef.current;
      const nodeRect = node.getBoundingClientRect();
      const containerRect = container.getBoundingClientRect();
      const currentScroll = container.scrollLeft;
      const targetScroll =
        currentScroll + (nodeRect.left - containerRect.left) - containerRect.width / 2 + nodeRect.width / 2;

      container.scrollTo({
        left: Math.max(0, targetScroll),
        behavior: smooth ? 'smooth' : 'auto',
      });
    }
  };

  // Centra automaticamente su mobile al montaggio e ogni volta che cambia fase o terreno
  useEffect(() => {
    const timer = setTimeout(() => {
      centraFaseAttuale(false);
    }, 120);
    return () => clearTimeout(timer);
  }, [indiceAttuale, terreno.id]);

  // Nome coltura formattato
  const nomeColtura =
    terreno.colturaId === 'vigneto'
      ? 'Vite da vino'
      : terreno.colturaId === 'uliveto'
      ? 'Olivo da olio'
      : terreno.colturaId === 'frutteto'
      ? 'Frutteto'
      : terreno.colturaId === 'agrumeto'
      ? 'Agrumeto'
      : terreno.colturaId === 'frutta_guscio'
      ? 'Frutta a guscio'
      : terreno.colturaId;

  return (
    <div className="bg-white rounded-2xl border border-[#D6D3C9] p-5 sm:p-6 shadow-2xs space-y-6">
      {/* 1. TESTATA: COLTURA, METODO E TARATURA */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-stone-200 pb-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#244235] text-white flex items-center justify-center shadow-xs shrink-0">
            <Leaf className="w-5 h-5 text-emerald-300" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-base font-bold text-stone-900 capitalize">
                Ciclo Biologico · {nomeColtura}
              </h2>
              {varieta && (
                <span className="text-xs font-semibold text-stone-600 bg-stone-100 px-2 py-0.5 rounded">
                  Cultivar {varieta.nome} ({varieta.epocaMaturazione.replace('_', ' ')})
                </span>
              )}
            </div>
            <div className="text-xs text-stone-500 mt-0.5 flex items-center gap-2 flex-wrap">
              <span>Scala BBCH con calibrazione termica e rilievi</span>
              {faseConfermataManualmente && (
                <Badge variant="sistema" size="sm">
                  Tarato dal vivo
                </Badge>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          {onApriTaratura && (
            <button
              type="button"
              onClick={() => onApriTaratura(faseAttuale.id)}
              className="h-9 px-3.5 rounded-lg border border-[#244235] text-[#244235] hover:bg-[#244235]/10 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Calibra fase sul campo</span>
            </button>
          )}
        </div>
      </div>

      {/* ======================================================== */}
      {/* 2. STATO ATTUALE AL CENTRO (HERO SPOTLIGHT AD ALTO VIGORE) */}
      {/* ======================================================== */}
      <div className="relative overflow-hidden rounded-2xl border-2 border-[#244235] bg-gradient-to-br from-[#F5F8F5] via-white to-[#EBF3EC] p-5 sm:p-6 shadow-sm">
        {/* Glow botanico di fondo */}
        <div className="absolute -top-16 -right-16 w-56 h-56 rounded-full bg-[#244235]/10 pointer-events-none blur-3xl" />
        <div className="absolute -bottom-16 -left-16 w-56 h-56 rounded-full bg-emerald-500/10 pointer-events-none blur-3xl" />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          {/* Nucleo centrale dello stato corrente */}
          <div className="space-y-3 max-w-2xl">
            {/* Badge con radar animato dal vivo */}
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#244235] text-white text-xs font-semibold tracking-wide shadow-xs">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-300 opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-400" />
              </span>
              <span>STATO ATTUALE IN CORSO</span>
              <span className="text-white/40">•</span>
              <span className="text-emerald-200 tabular-nums">
                Fase {indiceAttuale + 1} di {fasi.length}
              </span>
              <span className="text-white/40">•</span>
              <span className="text-emerald-100 font-bold">{faseAttuale.periodoMese}</span>
            </div>

            {/* Titolo principale compatto */}
            <div>
              <h1 className="text-xl sm:text-2xl lg:text-3xl font-extrabold text-[#1B3328] tracking-tight">
                {faseAttuale.nome}
              </h1>
            </div>
          </div>

          {/* 3 Micro-card indicatori dal vivo al centro-destra */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-1 gap-2.5 shrink-0 lg:w-72">
            {/* Card Avanzamento Stagionale */}
            <div className="bg-white/95 rounded-xl p-3 border border-[#D6D3C9]/80 shadow-2xs space-y-1.5">
              <div className="flex items-center justify-between text-xs text-stone-600">
                <span className="font-semibold flex items-center gap-1">
                  <Activity className="w-3.5 h-3.5 text-[#244235]" />
                  Avanzamento annata
                </span>
                <span className="font-bold text-stone-900 tabular-nums">{percentualeAnno}%</span>
              </div>
              <div className="h-2 w-full bg-stone-100 rounded-full overflow-hidden border border-stone-200">
                <div
                  className="h-full bg-[#244235] rounded-full transition-all duration-700"
                  style={{ width: `${percentualeAnno}%` }}
                />
              </div>
            </div>

            {/* Card Traguardo Raccolta */}
            <div className="bg-white/95 rounded-xl p-3 border border-[#D6D3C9]/80 shadow-2xs space-y-1">
              <div className="flex items-center gap-1 text-xs text-stone-600 font-semibold">
                <Clock className="w-3.5 h-3.5 text-[#244235]" />
                <span>Traguardo raccolta</span>
              </div>
              <div className="flex items-baseline justify-between">
                {giorniAllaRaccolta !== null && giorniAllaRaccolta > 0 ? (
                  <>
                    <span className="text-xl font-extrabold text-[#244235] tabular-nums">
                      {giorniAllaRaccolta}{' '}
                      <span className="text-xs font-medium text-stone-600">giorni</span>
                    </span>
                    <span className="text-[11px] text-stone-500 tabular-nums">
                      {dataRaccoltaStimata}
                    </span>
                  </>
                ) : (
                  <span className="text-xs font-bold text-emerald-800">
                    Epoca di raccolta in corso
                  </span>
                )}
              </div>
            </div>

            {/* Card Prossima Fase */}
            <div className="bg-white/95 rounded-xl p-3 border border-[#D6D3C9]/80 shadow-2xs space-y-1 col-span-2 sm:col-span-1 lg:col-span-1">
              <div className="flex items-center gap-1 text-xs text-stone-600 font-semibold">
                <ArrowRight className="w-3.5 h-3.5 text-[#244235]" />
                <span>Prossima tappa</span>
              </div>
              <div className="text-xs font-bold text-stone-900 truncate">
                {indiceAttuale + 1 < fasi.length
                  ? fasi[indiceAttuale + 1].nome
                  : 'Chiusura annata vegetativa'}
              </div>
              {indiceAttuale + 1 < fasi.length && (
                <div className="text-[10px] text-stone-500">
                  Prevista in: {fasi[indiceAttuale + 1].periodoMese}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* ======================================================== */}
      {/* 3. TIMELINE CONTINUA INTERATTIVA CON CENTRATURA MOBILE */}
      {/* ======================================================== */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs text-stone-600 flex-wrap gap-2">
          <div className="flex items-center gap-1.5 font-bold uppercase tracking-wider text-stone-700">
            <Calendar className="w-3.5 h-3.5 text-[#244235]" />
            <span>Sequenza fenologica annuale</span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => centraFaseAttuale(true)}
              className="text-[11px] font-semibold text-[#244235] bg-[#244235]/10 hover:bg-[#244235]/20 px-2 py-0.5 rounded-full transition-colors flex items-center gap-1 cursor-pointer"
              title="Centra la fase attuale nella sequenza"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Centra stato attuale</span>
            </button>
          </div>
        </div>

        {/* Nastro con scroll orizzontale fluido e ref di scroll */}
        <div
          ref={scrollContainerRef}
          className="overflow-x-auto pb-3 pt-3 no-scrollbar scroll-smooth"
        >
          <div className="min-w-[760px] relative px-4">
            {/* Binario di fondo */}
            <div className="absolute top-6 left-10 right-10 h-1.5 bg-stone-200 rounded-full -z-0" />

            {/* Binario attivo completato */}
            {fasi.length > 1 && (
              <div
                className="absolute top-6 left-10 h-1.5 bg-[#244235] rounded-full -z-0 transition-all duration-500"
                style={{
                  width: `${(indiceAttuale / (fasi.length - 1)) * 100}%`,
                  maxWidth: 'calc(100% - 5rem)',
                }}
              />
            )}

            {/* Griglia nodi responsive dinamica */}
            <div
              className="grid gap-2 relative z-10"
              style={{ gridTemplateColumns: `repeat(${fasi.length}, minmax(0, 1fr))` }}
            >
              {fasi.map((fase, idx) => {
                const isAttuale = idx === indiceAttuale;
                const isPassata = idx < indiceAttuale;
                const isSelezionata = fase.id === faseSelezionata.id;
                const stile = getStileFase(fase.id, terreno.colturaId);

                return (
                  <button
                    key={fase.id}
                    ref={isAttuale ? activeNodeRef : undefined}
                    type="button"
                    onClick={() => setFaseSelezionataId(fase.id)}
                    className={`flex flex-col items-center text-center p-2 rounded-xl transition-all group cursor-pointer focus:outline-none ${
                      isAttuale
                        ? 'bg-[#244235]/8 border-2 border-[#244235]/40 shadow-xs'
                        : isSelezionata
                        ? 'bg-stone-100 border border-stone-300'
                        : 'hover:bg-stone-50'
                    }`}
                  >
                    {/* Cerchio del nodo con identità botanica */}
                    <div
                      className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-xs transition-all ${
                        isAttuale
                          ? `${stile.bgNodo} text-white ring-4 ring-[#244235]/25 shadow-md scale-110`
                          : isPassata
                          ? `${stile.bgNodo} text-white opacity-85 shadow-2xs`
                          : 'bg-white border-2 border-stone-300 text-stone-500 group-hover:border-stone-400'
                      }`}
                    >
                      {isPassata ? (
                        <Check className="w-5 h-5 text-white/90" strokeWidth={2.5} />
                      ) : isAttuale ? (
                        <span className="relative flex h-3 w-3">
                          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-white opacity-75" />
                          <span className="relative inline-flex rounded-full h-3 w-3 bg-white" />
                        </span>
                      ) : (
                        <span className="tabular-nums font-semibold">{idx + 1}</span>
                      )}
                    </div>

                    {/* Badge Mese Periodo */}
                    <span
                      className={`mt-2 text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider transition-colors ${
                        isAttuale
                          ? `${stile.bgNodo} text-white`
                          : isPassata
                          ? stile.pill
                          : 'bg-stone-200/70 text-stone-700'
                      }`}
                    >
                      {fase.periodoMese}
                    </span>

                    {/* Nome della fase */}
                    <span
                      className={`mt-1.5 text-xs leading-tight line-clamp-2 max-w-[95px] transition-colors ${
                        isAttuale
                          ? 'font-extrabold text-[#1B3328]'
                          : isSelezionata
                          ? 'font-bold text-stone-900'
                          : 'font-medium text-stone-700 group-hover:text-stone-900'
                      }`}
                      title={fase.nome}
                    >
                      {fase.nome}
                    </span>

                    {/* Indicatore "IN CORSO" */}
                    {isAttuale && (
                      <span className="mt-1 text-[9px] font-extrabold text-[#244235] uppercase tracking-wider bg-emerald-100 px-1.5 py-0.5 rounded">
                        Attiva
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* ======================================================== */}
      {/* 4. SCHEDA DETTAGLIO QUADERNO (CONSULTAZIONE O FASE ATTIVA) */}
      {/* ======================================================== */}
      <div className="bg-stone-50 rounded-2xl p-5 border border-stone-200 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-stone-200/80 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-3 h-3 rounded-full bg-[#244235]" />
            <h3 className="font-bold text-stone-900 text-base">
              Quaderno Tecnico: {faseSelezionata.nome}
            </h3>
            <span className="text-xs font-semibold text-stone-500">
              ({faseSelezionata.periodoMese})
            </span>
            {isFaseSelezionataAttuale ? (
              <Badge variant="oliva" size="sm">
                Fase attuale in campo
              </Badge>
            ) : (
              <Badge variant="neutral" size="sm">
                Modalità consultazione
              </Badge>
            )}
          </div>

          {!isFaseSelezionataAttuale && (
            <div className="flex items-center gap-2 self-start sm:self-auto">
              <button
                type="button"
                onClick={() => setFaseSelezionataId(null)}
                className="text-xs font-semibold text-stone-600 hover:text-stone-900 flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Torna alla fase attuale</span>
              </button>

              {onApriTaratura && (
                <button
                  type="button"
                  onClick={() => onApriTaratura(faseSelezionata.id)}
                  className="text-xs font-semibold text-[#244235] hover:underline cursor-pointer ml-2"
                >
                  Imposta come fase reale
                </button>
              )}
            </div>
          )}
        </div>

        {/* Due grandi box ben contrastati */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Lavorazioni agronomiche */}
          <div className="bg-white rounded-xl p-4 border border-stone-200 shadow-2xs space-y-2">
            <div className="flex items-center gap-2 text-xs font-bold text-stone-900 uppercase tracking-wide">
              <Sprout className="w-4 h-4 text-[#244235]" />
              <span>Operazioni colturali del periodo</span>
            </div>
            <p className="text-xs sm:text-sm text-stone-700 leading-relaxed">
              {faseSelezionata.operazioniTipiche}
            </p>
          </div>

          {/* Difesa tecnica */}
          <div className="bg-white rounded-xl p-4 border border-stone-200 shadow-2xs space-y-2">
            <div className="flex items-center gap-2 text-xs font-bold text-stone-900 uppercase tracking-wide">
              <ShieldAlert className="w-4 h-4 text-amber-700" />
              <span>Sorveglianza fitosanitaria & patogeni</span>
            </div>
            <p className="text-xs sm:text-sm text-stone-700 leading-relaxed">
              {faseSelezionata.attenzioneTecnica}
            </p>
          </div>
        </div>

        {/* Note varietali */}
        {varieta && (
          <div className="bg-white/80 rounded-xl p-3.5 border border-stone-200/80 text-xs text-stone-700 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <span className="font-bold text-stone-900">
                Comportamento agronomico ({varieta.nome}):
              </span>{' '}
              {varieta.noteAgronomiche}
            </div>
            {dataRaccoltaStimata && (
              <div className="shrink-0 font-semibold text-stone-800 tabular-nums">
                Stacco stimato: <strong>{dataRaccoltaStimata}</strong>
              </div>
            )}
          </div>
        )}
      </div>

      {/* ======================================================== */}
      {/* 5. FONTI DEI DATI E RIFERIMENTI SCIENTIFICI DEL CICLO */}
      {/* ======================================================== */}
      <div className="border-t border-stone-200/80 pt-3">
        <button
          type="button"
          onClick={() => setMostraFonti(!mostraFonti)}
          className="w-full flex items-center justify-between text-xs font-semibold text-stone-600 hover:text-stone-900 py-1.5 cursor-pointer transition-colors"
        >
          <div className="flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-[#244235]" />
            <span>Fonti dei dati e riferimenti scientifico-agronomici</span>
          </div>
          <div className="flex items-center gap-1 text-[11px] text-stone-500">
            <span>{mostraFonti ? 'Nascondi' : 'Mostra standard e modelli'}</span>
            {mostraFonti ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </div>
        </button>

        {mostraFonti && (
          <div className="mt-3 bg-stone-50 rounded-xl p-4 border border-stone-200 space-y-3 text-xs text-stone-700 animate-fade-in">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1">
                <div className="font-bold text-stone-900 flex items-center gap-1.5">
                  <Info className="w-3.5 h-3.5 text-[#244235]" />
                  <span>Scala Fenologica Internazionale BBCH</span>
                </div>
                <p className="text-[11px] text-stone-600 leading-relaxed">
                  Classificazione standardizzata internazionalmente da BBA, BSA e IGCI (adattamento specifico per <em>Vitis vinifera L.</em> Lorenz et al., 1995 e per <em>Olea europaea L.</em> Sanz-Cortés et al., 2002).
                </p>
              </div>

              <div className="space-y-1">
                <div className="font-bold text-stone-900 flex items-center gap-1.5">
                  <Info className="w-3.5 h-3.5 text-[#244235]" />
                  <span>Modello Termoclimatico GDD (Indice di Winkler)</span>
                </div>
                <p className="text-[11px] text-stone-600 leading-relaxed">
                  Somma termica cumulativa a base 10°C (Growing Degree Days) con compensazione bioclimatica latitudinale (+8 gg Nord Italia, -8 gg Sud e Isole) e curve di precocità varietale.
                </p>
              </div>

              <div className="space-y-1">
                <div className="font-bold text-stone-900 flex items-center gap-1.5">
                  <Info className="w-3.5 h-3.5 text-[#244235]" />
                  <span>Disciplinari di Produzione Integrata (DPI) & CREA</span>
                </div>
                <p className="text-[11px] text-stone-600 leading-relaxed">
                  Soglie di intervento, finestre di recettività e patogeni chiave (Peronospora, Oidio, Tignola, Mosca olearia) allineati ai bollettini fitosanitari regionali e protocolli CREA.
                </p>
              </div>

              <div className="space-y-1">
                <div className="font-bold text-stone-900 flex items-center gap-1.5">
                  <Info className="w-3.5 h-3.5 text-[#244235]" />
                  <span>Rilievi Diretti in Campo</span>
                </div>
                <p className="text-[11px] text-stone-600 leading-relaxed">
                  Le date osservate inserite dall'operatore ricalibrano istantaneamente l'intera sequenza stagionale, assorbendo le anomalie meteorologiche dell'annata reale.
                </p>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
