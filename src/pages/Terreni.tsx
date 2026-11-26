import React, { useState, useEffect, useMemo, useRef, useCallback, lazy, Suspense } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { format, parseISO } from 'date-fns';
import { it } from 'date-fns/locale';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  CartesianGrid,
} from 'recharts';
import {
  MapPin,
  Plus,
  Edit2,
  Trash2,
  Layers,
  ShieldCheck,
  ShieldAlert,
  Grape,
  TreeDeciduous,
  Map as MapIcon,
  Wine,
  AlertTriangle,
  Check,
  CheckCircle2,
  Download,
  Loader2,
  Sprout,
  FileText,
  Ruler,
  Coins
} from 'lucide-react';
import { scaricaCsv } from '../export/csv';
import { db } from '../db/schema';
import {
  salvaTerreno,
  softDeleteTerreno,
  salvaCampagna,
  getOrCreateCampagna,
  salvaRilievoCampo,
  toggleRisoltoRilievo,
  eliminaRilievoCampo,
  getOrCreateProprietarioIo,
  salvaSpesaTerreno,
  salvaSpeseTerrenoBatch,
  softDeleteSpesaTerreno,
  sostituisciSpeseDaProgettoImpianto,
} from '../db/queries';
import {
  Terreno,
  RilievoCampo,
  TipoRilievoCampo,
  ParticellaCatastale,
  SpesaTerreno,
  CategoriaSpesaTerreno,
  ProgettoImpiantoTerreno,
  UnitaMateriale,
} from '../domain/types';
import { calcolaStatoCicloVitale, getFasiPerColtura } from '../domain/cicloVitale';
import {
  getMeteoPerTerreno,
  cercaCoordinateComune,
  ComuneSearchResult,
  DatiMeteoSintetici,
} from '../domain/meteoAgronomico';
import { calcolaBilancioRameAnnuo, verificaTempoDiCarenza } from '../domain/sicurezzaAgronomica';
import { baboToBrix, getGradiBaboAnalisi, stimaAlcolDaBabo } from '../domain/raccolti';
import { calcolaBilancioTerreno, ripartisciSpesaSuTerreni } from '../domain/speseTerreno';
import { Modal } from '../components/Modal';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { useToast } from '../components/toastContext';
import { CicloVitaleTimeline } from '../components/CicloVitaleTimeline';
import { MeteoAgronomicoCard } from '../components/MeteoAgronomicoCard';
import { MappaCoordinatePicker } from '../components/MappaCoordinatePicker';
import { SegmentedTabs, TabOption } from '../components/SegmentedTabs';
import { generaId } from '../utils/id';
import { EMPTY_ARRAY } from '../utils/empty';

const ProgettistaImpiantoView = lazy(() =>
  import('../components/ProgettistaImpiantoView').then((m) => ({ default: m.ProgettistaImpiantoView }))
);

type SottoTabTerreno = 'meteo' | 'ciclo' | 'rilievi' | 'babo' | 'spese_bilancio';

const COLTURE_CON_CICLO = new Set(['vigneto', 'uliveto', 'frutteto', 'agrumeto', 'frutta_guscio']);

export const Terreni: React.FC<{ 
  terrenoInizialeId?: string;
  sottoTabIniziale?: SottoTabTerreno;
}> = ({ terrenoInizialeId, sottoTabIniziale }) => {
  const { mostraToast } = useToast();
  const [oggiDate] = useState(() => new Date());
  const oggiStr = format(oggiDate, 'yyyy-MM-dd');
  const annoCorrente = oggiDate.getFullYear();

  const terreni = useLiveQuery(() => db.terreni.filter((t) => !t.deletedAt).toArray(), []) ?? EMPTY_ARRAY;
  const proprietari = useLiveQuery(() => db.proprietari.filter((p) => !p.deletedAt).toArray(), []) ?? EMPTY_ARRAY;
  const campagne = useLiveQuery(() => db.campagne.filter((c) => !c.deletedAt).toArray(), []) ?? EMPTY_ARRAY;
  const varietaList = useLiveQuery(() => db.varietaColturali.toArray(), []) ?? EMPTY_ARRAY;
  const coltureList = useLiveQuery(() => db.colture.toArray(), []) ?? EMPTY_ARRAY;
  const trattamenti = useLiveQuery(() => db.trattamenti.filter((t) => !t.deletedAt).toArray(), []) ?? EMPTY_ARRAY;
  const prodotti = useLiveQuery(() => db.prodotti.toArray(), []) ?? EMPTY_ARRAY;
  const rilieviList = useLiveQuery(() => db.rilieviCampo.toArray(), []) ?? EMPTY_ARRAY;
  const avversitaList = useLiveQuery(() => db.avversita.toArray(), []) ?? EMPTY_ARRAY;
  const speseMaterialiList = useLiveQuery(() => db.speseTerreno.filter((s) => !s.deletedAt).toArray(), []) ?? EMPTY_ARRAY;
  const materialiCatalogo = useLiveQuery(() => db.materialiCatalogo.filter((m) => !m.deletedAt).toArray(), []) ?? EMPTY_ARRAY;
  const lavoriList = useLiveQuery(() => db.lavori.filter((l) => !l.deletedAt).toArray(), []) ?? EMPTY_ARRAY;
  const magazzinoList = useLiveQuery(() => db.magazzino.filter((m) => !m.deletedAt).toArray(), []) ?? EMPTY_ARRAY;
  const raccoltiList = useLiveQuery(() => db.raccolti.filter((r) => !r.deletedAt).toArray(), []) ?? EMPTY_ARRAY;
  const impostazioni = useLiveQuery(() => db.impostazioni.toArray(), []) ?? EMPTY_ARRAY;

  const impMap = useMemo(() => new Map(impostazioni.map((i) => [i.chiave, i.valore])), [impostazioni]);
  const aziendaNome = String(impMap.get('nomeAzienda') || 'ForTerra');

  const proprietariMap = useMemo(() => new Map(proprietari.map((p) => [p.id, p])), [proprietari]);
  const varietaMap = useMemo(() => new Map(varietaList.map((v) => [v.id, v])), [varietaList]);
  const avversitaMap = useMemo(() => new Map(avversitaList.map((a) => [a.id, a])), [avversitaList]);
  const coltureMap = useMemo(() => new Map(coltureList.map((c) => [c.id, c])), [coltureList]);

  // Filtro in testa
  const [filtroAmbito, setFiltroAmbito] = useState<'tutti' | 'aziendali' | 'clienti'>('tutti');
  const [terrenoSelezionatoId, setTerrenoSelezionatoId] = useState<string>('');

  const terreniFiltrati = useMemo(() => {
    const ioId = proprietari.find((p) => p.tipo === 'io')?.id;
    return terreni.filter((t) => {
      const isProprio = t.proprietarioId === ioId;
      if (filtroAmbito === 'aziendali') return isProprio;
      if (filtroAmbito === 'clienti') return !isProprio;
      return true;
    });
  }, [terreni, proprietari, filtroAmbito]);

  // Seleziona il terreno attivo con guard per non resettare ad ogni aggiornamento live
  const terrenoInizialeApplicatoRef = useRef<string | null>(null);

  useEffect(() => {
    if (terrenoInizialeId && !terrenoInizialeApplicatoRef.current && terreni.some((t) => t.id === terrenoInizialeId)) {
      terrenoInizialeApplicatoRef.current = terrenoInizialeId;
      queueMicrotask(() => setTerrenoSelezionatoId(terrenoInizialeId));
    } else if (!terrenoSelezionatoId && terreniFiltrati.length > 0) {
      const firstId = terreniFiltrati[0].id;
      queueMicrotask(() => setTerrenoSelezionatoId(firstId));
    } else if (terrenoSelezionatoId && !terreniFiltrati.some((t) => t.id === terrenoSelezionatoId)) {
      const fallbackId = terreniFiltrati.length > 0 ? terreniFiltrati[0].id : '';
      queueMicrotask(() => setTerrenoSelezionatoId(fallbackId));
    }
  }, [terreniFiltrati, terrenoInizialeId, terrenoSelezionatoId, terreni]);

  const terrenoAttivo = useMemo(
    () => terreni.find((t) => t.id === terrenoSelezionatoId),
    [terreni, terrenoSelezionatoId]
  );

  const proprietarioAttivo = useMemo(
    () => (terrenoAttivo ? proprietariMap.get(terrenoAttivo.proprietarioId) : null),
    [terrenoAttivo, proprietariMap]
  );

  const varietaAttiva = useMemo(
    () => (terrenoAttivo?.varietaPrincipaleId ? varietaMap.get(terrenoAttivo.varietaPrincipaleId) : null),
    [terrenoAttivo, varietaMap]
  );

  const campagnaAttiva = useMemo(
    () => (terrenoAttivo ? campagne.find((c) => c.terrenoId === terrenoAttivo.id && c.anno === annoCorrente) : null),
    [terrenoAttivo, campagne, annoCorrente]
  );

  // Ciclo vitale
  const cicloVitale = useMemo(() => {
    if (!terrenoAttivo) return null;
    return calcolaStatoCicloVitale({
      terreno: terrenoAttivo,
      varieta: varietaAttiva,
      campagna: campagnaAttiva,
    });
  }, [terrenoAttivo, varietaAttiva, campagnaAttiva]);

  // Meteo
  const [meteo, setMeteo] = useState<DatiMeteoSintetici | null>(null);
  const [caricandoMeteo, setCaricandoMeteo] = useState(false);
  const lastMeteoKeyRef = useRef<string>('');

  const ultimoTrattamentoData = useMemo(() => {
    if (!terrenoAttivo) return null;
    const trat = trattamenti
      .filter((tr) => tr.terrenoId === terrenoAttivo.id && tr.stato === 'fatto' && tr.dataFatto)
      .sort((a, b) => b.dataFatto.localeCompare(a.dataFatto))[0];
    return trat ? trat.dataFatto : null;
  }, [terrenoAttivo, trattamenti]);

  useEffect(() => {
    let active = true;
    async function loadMeteo() {
      if (
        terrenoAttivo &&
        typeof terrenoAttivo.lat === 'number' &&
        typeof terrenoAttivo.lng === 'number' &&
        !(terrenoAttivo.lat === 0 && terrenoAttivo.lng === 0)
      ) {
        const meteoKey = `${terrenoAttivo.id}_${terrenoAttivo.lat}_${terrenoAttivo.lng}_${ultimoTrattamentoData || ''}`;
        if (lastMeteoKeyRef.current === meteoKey) return;
        lastMeteoKeyRef.current = meteoKey;

        setCaricandoMeteo(true);
        try {
          const res = await getMeteoPerTerreno(terrenoAttivo, ultimoTrattamentoData, false);
          if (active) {
            setMeteo(res);
          }
        } catch (err) {
          console.error('Errore caricamento meteo:', err);
        } finally {
          if (active) {
            setCaricandoMeteo(false);
          }
        }
      } else {
        lastMeteoKeyRef.current = '';
        if (active) {
          setMeteo(null);
          setCaricandoMeteo(false);
        }
      }
    }
    loadMeteo();
    return () => {
      active = false;
    };
  }, [terrenoAttivo, ultimoTrattamentoData]);

  const aggiornaMeteoManuale = async () => {
    if (!terrenoAttivo || typeof terrenoAttivo.lat !== 'number' || typeof terrenoAttivo.lng !== 'number' || caricandoMeteo) return;
    setCaricandoMeteo(true);
    try {
      const res = await getMeteoPerTerreno(terrenoAttivo, ultimoTrattamentoData, true);
      setMeteo(res);
      if (res) {
        mostraToast({
          messaggio: res.daCache ? 'Previsioni caricate dalla memoria locale' : 'Previsioni meteo aggiornate',
          tipo: 'success',
        });
      } else {
        mostraToast({ messaggio: 'Impossibile aggiornare i dati meteo per le coordinate indicate', tipo: 'warning' });
      }
    } catch {
      mostraToast({ messaggio: 'Errore di connessione durante l\'aggiornamento meteo', tipo: 'error' });
    } finally {
      setCaricandoMeteo(false);
    }
  };

  // Bilancio Rame e Tempi Carenza
  const bilancioRame = useMemo(() => {
    if (!terrenoAttivo) return null;
    return calcolaBilancioRameAnnuo({
      anno: annoCorrente,
      terrenoId: terrenoAttivo.id,
      superficieHa: terrenoAttivo.superficieHa,
      trattamenti,
      prodotti,
    });
  }, [terrenoAttivo, trattamenti, prodotti, annoCorrente]);

  const tempiCarenza = useMemo(() => {
    if (!terrenoAttivo) return [];
    return verificaTempoDiCarenza({
      dataRaccolta: oggiStr,
      colturaId: terrenoAttivo.colturaId,
      trattamenti: trattamenti.filter((tr) => tr.terrenoId === terrenoAttivo.id),
      prodotti,
      terrenoId: terrenoAttivo.id,
    });
  }, [terrenoAttivo, trattamenti, prodotti, oggiStr]);

  // Campionamenti Babo per questo terreno
  const analisiTerreno = useLiveQuery(
    () => (terrenoAttivo ? db.analisiMaturazione.where('terrenoId').equals(terrenoAttivo.id).reverse().sortBy('data') : []),
    [terrenoAttivo?.id]
  ) ?? EMPTY_ARRAY;

  // Dati per il grafico della curva Babo (ordinati dal più vecchio al più recente)
  const datiGraficoBabo = useMemo(() => {
    return [...analisiTerreno]
      .sort((a, b) => a.data.localeCompare(b.data))
      .map((an) => {
        const babo = getGradiBaboAnalisi(an);
        return {
          data: an.data.slice(5),
          dataCompleta: an.data,
          babo,
          alcol: stimaAlcolDaBabo(babo),
          acidita: an.aciditaTotaleGL ?? undefined,
        };
      });
  }, [analisiTerreno]);

  // Rilievi e segnalazioni sul terreno attivo
  const rilieviTerreno = useMemo(() => {
    if (!terrenoAttivo) return [];
    return rilieviList
      .filter((r) => r.terrenoId === terrenoAttivo.id)
      .sort((a, b) => b.data.localeCompare(a.data));
  }, [rilieviList, terrenoAttivo]);

  const rilieviDaGestireCount = useMemo(() => {
    return rilieviTerreno.filter((r) => !r.risolto).length;
  }, [rilieviTerreno]);

  // Formattazione sintetica catastale e GPS per la scheda principale compatta
  const particelleAttive = terrenoAttivo?.particelleCatastali;
  const catastoFormatted = useMemo(() => {
    if (!particelleAttive || particelleAttive.length === 0) {
      return null;
    }
    return particelleAttive
      .map((p) => `Fg. ${p.foglio} Part. ${p.particella}${p.subalterno ? `/${p.subalterno}` : ''}`)
      .join(', ');
  }, [particelleAttive]);

  const latAttiva = terrenoAttivo?.lat;
  const lngAttiva = terrenoAttivo?.lng;
  const coordinateFormatted = useMemo(() => {
    if (latAttiva === undefined || lngAttiva === undefined) return null;
    const latLabel = `${Math.abs(latAttiva).toFixed(4)}°${latAttiva >= 0 ? 'N' : 'S'}`;
    const lngLabel = `${Math.abs(lngAttiva).toFixed(4)}°${lngAttiva >= 0 ? 'E' : 'W'}`;
    return `${latLabel}, ${lngLabel}`;
  }, [latAttiva, lngAttiva]);

  // Sotto-tab mobile del terreno
  const [sottoTabAttivo, setSottoTabAttivo] = useState<SottoTabTerreno>(
    sottoTabIniziale === ('impianto' as any) ? 'meteo' : (sottoTabIniziale || 'meteo')
  );

  useEffect(() => {
    if (sottoTabIniziale && (sottoTabIniziale as string) !== 'impianto') {
      queueMicrotask(() => setSottoTabAttivo(sottoTabIniziale));
    }
  }, [sottoTabIniziale]);

  useEffect(() => {
    if (terrenoAttivo && terrenoAttivo.colturaId !== 'vigneto' && sottoTabAttivo === 'babo') {
      queueMicrotask(() => setSottoTabAttivo('meteo'));
    }
    if (
      terrenoAttivo &&
      !COLTURE_CON_CICLO.has(terrenoAttivo.colturaId) &&
      sottoTabAttivo === 'ciclo'
    ) {
      queueMicrotask(() => setSottoTabAttivo('meteo'));
    }
  }, [terrenoAttivo, sottoTabAttivo]);

  const tabsTerreno: TabOption<SottoTabTerreno>[] = useMemo(() => {
    const isVigneto = terrenoAttivo?.colturaId === 'vigneto';
    const hasCiclo = Boolean(terrenoAttivo && COLTURE_CON_CICLO.has(terrenoAttivo.colturaId));
    const colturaNome = terrenoAttivo ? coltureMap.get(terrenoAttivo.colturaId)?.nome : undefined;

    const elenco: TabOption<SottoTabTerreno>[] = [
      { id: 'meteo', label: 'Meteo & Difesa' },
    ];

    if (hasCiclo) {
      elenco.push({
        id: 'ciclo',
        label: colturaNome ? `Ciclo ${colturaNome}` : 'Ciclo Vitale',
      });
    }

    elenco.push({
      id: 'rilievi',
      label: 'Rilievi',
      badge: rilieviDaGestireCount > 0 ? rilieviDaGestireCount : undefined,
    });

    if (isVigneto) {
      elenco.push({
        id: 'babo',
        label: 'Gradi Babo',
        badge: analisiTerreno.length > 0 ? analisiTerreno.length : undefined,
      });
    }

    elenco.push({
      id: 'spese_bilancio',
      label: 'Spese & Bilancio',
    });

    return elenco;
  }, [terrenoAttivo, coltureMap, rilieviDaGestireCount, analisiTerreno.length]);

  const [annoBilancio, setAnnoBilancio] = useState<'tutti' | number>('tutti');

  // ================= SEGNALAZIONI & RILIEVI =================
  const [modalRilievoAperto, setModalRilievoAperto] = useState(false);
  const [rilTipo, setRilTipo] = useState<TipoRilievoCampo>('vite_secca');
  const [rilData, setRilData] = useState<string>(oggiStr);
  const [rilPriorita, setRilPriorita] = useState<'alta' | 'media' | 'bassa'>('media');
  const [rilNote, setRilNote] = useState<string>('');
  const [rilAvversitaId, setRilAvversitaId] = useState<string>('');
  const [rilCatture, setRilCatture] = useState<number>(0);
  const [rilTotale, setRilTotale] = useState<number>(100);
  const [rilColpiti, setRilColpiti] = useState<number>(0);
  const [rilLat, setRilLat] = useState<number | undefined>(undefined);
  const [rilLng, setRilLng] = useState<number | undefined>(undefined);
  const [rilevandoGps, setRilevandoGps] = useState(false);

  // Filtri nel tab Rilievi
  const [filtroAnnoRilievo, setFiltroAnnoRilievo] = useState<string>('tutti');
  const [filtroStatoRilievo, setFiltroStatoRilievo] = useState<'tutti' | 'aperti' | 'risolti'>('tutti');
  const [filtroTipoRilievo, setFiltroTipoRilievo] = useState<string>('tutti');

  const anniDisponibiliRilievi = useMemo(() => {
    const anniSet = new Set<string>();
    anniSet.add(String(annoCorrente));
    for (const r of rilieviTerreno) {
      if (r.data) anniSet.add(r.data.slice(0, 4));
    }
    return Array.from(anniSet).sort((a, b) => b.localeCompare(a));
  }, [rilieviTerreno, annoCorrente]);

  const rilieviFiltrati = useMemo(() => {
    return rilieviTerreno.filter((r) => {
      if (filtroAnnoRilievo !== 'tutti' && !r.data.startsWith(filtroAnnoRilievo)) return false;
      if (filtroStatoRilievo === 'aperti' && r.risolto) return false;
      if (filtroStatoRilievo === 'risolti' && !r.risolto) return false;
      if (filtroTipoRilievo !== 'tutti' && r.tipo !== filtroTipoRilievo) return false;
      return true;
    });
  }, [rilieviTerreno, filtroAnnoRilievo, filtroStatoRilievo, filtroTipoRilievo]);

  const handleEsportaCsvRilievi = () => {
    if (rilieviFiltrati.length === 0) {
      mostraToast({ messaggio: 'Nessun rilievo da esportare con i filtri selezionati', tipo: 'warning' });
      return;
    }
    const righeCsv = rilieviFiltrati.map((r) => ({
      Data: r.data,
      Terreno: terrenoAttivo?.nome || 'Terreno',
      Tipologia: getEtichettaTipoRilievo(r.tipo),
      Priorità: r.priorita || 'media',
      Stato: r.risolto ? 'Risolto / Gestito' : 'Da gestire',
      Catture: r.catture !== undefined ? r.catture : '',
      'Gradi Brix': r.gradiBrix !== undefined ? r.gradiBrix : '',
      'Acidità (g/L)': r.aciditaTotaleGL !== undefined ? r.aciditaTotaleGL : '',
      'Catture Trappola': r.catture !== undefined ? r.catture : '',
      'Campione Totale': r.campioneTotale !== undefined ? r.campioneTotale : '',
      'Campione Colpito': r.campioneColpito !== undefined ? r.campioneColpito : '',
      Latitudine: r.lat !== undefined ? r.lat : '',
      Longitudine: r.lng !== undefined ? r.lng : '',
      Note: r.note || '',
    }));
    const slugAnno = filtroAnnoRilievo === 'tutti' ? 'tutti_gli_anni' : `anno_${filtroAnnoRilievo}`;
    const slugTerreno = (terrenoAttivo?.nome || 'terreno').toLowerCase().replace(/[^a-z0-9]/g, '_');
    scaricaCsv(righeCsv, `rilievi_${slugTerreno}_${slugAnno}`);
    mostraToast({ messaggio: `Esportate ${righeCsv.length} segnalazioni in CSV`, tipo: 'success' });
  };

  const getEtichettaTipoRilievo = (tipo: string) => {
    switch (tipo) {
      case 'vite_secca':
        return 'Vite secca / da rimpiazzare';
      case 'ceppo_malato':
        return 'Ceppo malato (es. Mal dell\'esca)';
      case 'trappola':
        return 'Trappola feromoni';
      case 'campione_drupe_grappoli':
        return 'Controllo grappoli/drupe';
      case 'punto_critico_gps':
        return 'Punto critico GPS';
      default:
        return 'Anomalia di campo';
    }
  };

  const handleAcquisisciGpsRilievo = () => {
    if (!navigator.geolocation) {
      mostraToast({ messaggio: 'Geolocalizzazione non supportata dal browser', tipo: 'warning' });
      return;
    }
    setRilevandoGps(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setRilLat(Number(pos.coords.latitude.toFixed(6)));
        setRilLng(Number(pos.coords.longitude.toFixed(6)));
        setRilevandoGps(false);
        mostraToast({ messaggio: 'Posizione GPS acquisita con successo', tipo: 'success' });
      },
      () => {
        setRilevandoGps(false);
        mostraToast({ messaggio: 'Impossibile rilevare la posizione GPS attuale', tipo: 'warning' });
      },
      { timeout: 7000, enableHighAccuracy: true }
    );
  };

  const [salvandoRilievo, setSalvandoRilievo] = useState(false);
  const [rilievoDaEliminareId, setRilievoDaEliminareId] = useState<string | null>(null);

  const handleSalvaRilievo = async () => {
    if (!terrenoAttivo) return;
    if (rilTipo === 'campione_drupe_grappoli' && rilColpiti > rilTotale) {
      mostraToast({ messaggio: 'I campioni colpiti non possono superare il totale', tipo: 'warning' });
      return;
    }
    const anno = parseInt(rilData.split('-')[0], 10) || annoCorrente;
    try {
      setSalvandoRilievo(true);
      const camp = await getOrCreateCampagna(terrenoAttivo.id, anno);
      const id = generaId('ril');

      const nuovoRilievo: RilievoCampo = {
        id,
        terrenoId: terrenoAttivo.id,
        campagnaId: camp.id,
        data: rilData,
        tipo: rilTipo,
        priorita: rilPriorita,
        avversitaId: rilTipo === 'trappola' ? (rilAvversitaId || undefined) : undefined,
        catture: rilTipo === 'trappola' ? Math.max(0, rilCatture) : undefined,
        campioneTotale: rilTipo === 'campione_drupe_grappoli' ? Math.max(1, rilTotale) : undefined,
        campioneColpito: rilTipo === 'campione_drupe_grappoli' ? Math.max(0, rilColpiti) : undefined,
        lat: rilLat,
        lng: rilLng,
        risolto: false,
        note: rilNote.trim() || undefined,
        createdAt: new Date().toISOString(),
      };

      await salvaRilievoCampo(nuovoRilievo);
      setModalRilievoAperto(false);
      setRilNote('');
      setRilLat(undefined);
      setRilLng(undefined);
      mostraToast({ messaggio: 'Rilievo registrato nel registro', tipo: 'success' });
    } catch (err) {
      console.error(err);
      mostraToast({ messaggio: 'Errore durante il salvataggio del rilievo', tipo: 'error' });
    } finally {
      setSalvandoRilievo(false);
    }
  };

  const handleToggleRisolto = async (rilId: string, nuovoStato: boolean) => {
    await toggleRisoltoRilievo(rilId, nuovoStato);
    mostraToast({
      messaggio: nuovoStato ? 'Rilievo segnato come gestito' : 'Rilievo riaperto',
      tipo: 'info',
    });
  };

  const handleEliminaRilievo = async (rilId: string) => {
    await eliminaRilievoCampo(rilId);
    setRilievoDaEliminareId(null);
    mostraToast({ messaggio: 'Rilievo eliminato', tipo: 'success' });
  };

  // Modale Taratura Fase
  const [modalFaseAperto, setModalFaseAperto] = useState(false);
  const [faseDaOsservare, setFaseDaOsservare] = useState<string>('');
  const [dataOsservazione, setDataOsservazione] = useState<string>(oggiStr);

  const handleConfermaFaseOsservata = async () => {
    if (!terrenoAttivo || !faseDaOsservare) return;
    const anno = parseInt(dataOsservazione.split('-')[0], 10) || annoCorrente;
    const camp = await getOrCreateCampagna(terrenoAttivo.id, anno);

    const osservate = [...(camp.fasiOsservate || [])];
    const index = osservate.findIndex((o) => o.faseId === faseDaOsservare);
    if (index !== -1) {
      osservate[index] = { faseId: faseDaOsservare, dataOsservata: dataOsservazione };
    } else {
      osservate.push({ faseId: faseDaOsservare, dataOsservata: dataOsservazione });
    }

    await salvaCampagna({ ...camp, fasiOsservate: osservate });
    setModalFaseAperto(false);
    mostraToast({ messaggio: 'Fase osservata aggiornata · Ciclo ricalibrato', tipo: 'success' });
  };

  // ================= PROGETTISTA NUOVO IMPIANTO (CAD POLIGONALE) =================
  const [modalProgettistaAperto, setModalProgettistaAperto] = useState(false);
  const handleChiudiProgettista = useCallback(() => {
    setModalProgettistaAperto(false);
  }, []);

  // ================= SPESE & BILANCIO TERRENO =================
  const [modalNuovaSpesaAperto, setModalNuovaSpesaAperto] = useState(false);
  const [spesaForm, setSpesaForm] = useState<{
    categoria: CategoriaSpesaTerreno;
    descrizione: string;
    quantita: number;
    unita: UnitaMateriale;
    costoTotaleEuro: number;
    fornitore?: string;
    data: string;
    dividiSuAltriTerreni: boolean;
    altriTerreniIds: string[];
  }>({
    categoria: 'palificazione_struttura',
    descrizione: '',
    quantita: 10,
    unita: 'pz',
    costoTotaleEuro: 100,
    fornitore: '',
    data: oggiStr,
    dividiSuAltriTerreni: false,
    altriTerreniIds: []
  });

  const anniDisponibiliBilancio = useMemo(() => {
    const anniSet = new Set<number>();
    anniSet.add(annoCorrente);
    if (terrenoAttivo) {
      for (const s of speseMaterialiList) {
        if (s.terrenoId === terrenoAttivo.id && s.data) {
          const y = parseInt(s.data.slice(0, 4), 10);
          if (!isNaN(y)) anniSet.add(y);
        }
      }
      for (const l of lavoriList) {
        if (l.terrenoId === terrenoAttivo.id && l.data) {
          const y = parseInt(l.data.slice(0, 4), 10);
          if (!isNaN(y)) anniSet.add(y);
        }
      }
      for (const r of raccoltiList) {
        if (r.terrenoId === terrenoAttivo.id) {
          anniSet.add(r.anno);
        }
      }
    }
    return Array.from(anniSet).sort((a, b) => b - a);
  }, [terrenoAttivo, speseMaterialiList, lavoriList, raccoltiList, annoCorrente]);

  const speseTerrenoFiltrate = useMemo(() => {
    if (!terrenoAttivo) return [];
    return speseMaterialiList.filter((s) => {
      if (s.terrenoId !== terrenoAttivo.id) return false;
      if (annoBilancio !== 'tutti' && !s.data.startsWith(`${annoBilancio}-`)) return false;
      return true;
    });
  }, [terrenoAttivo, speseMaterialiList, annoBilancio]);

  const bilancioTerreno = useMemo(() => {
    if (!terrenoAttivo) return null;
    return calcolaBilancioTerreno(
      terrenoAttivo.id,
      terrenoAttivo.superficieHa,
      lavoriList,
      trattamenti,
      magazzinoList,
      speseMaterialiList,
      raccoltiList,
      { anno: annoBilancio === 'tutti' ? undefined : annoBilancio }
    );
  }, [terrenoAttivo, lavoriList, trattamenti, magazzinoList, speseMaterialiList, raccoltiList, annoBilancio]);

  const handleSalvaNuovaSpesa = async () => {
    if (!terrenoAttivo || !spesaForm.descrizione || spesaForm.costoTotaleEuro <= 0) {
      mostraToast({ messaggio: 'Inserisci descrizione e costo valido', tipo: 'warning' });
      return;
    }

    if (spesaForm.dividiSuAltriTerreni && spesaForm.altriTerreniIds.length > 0) {
      const terreniTarget = terreni.filter(
        (t) => t.id === terrenoAttivo.id || spesaForm.altriTerreniIds.includes(t.id)
      );
      const ripartite = ripartisciSpesaSuTerreni({
        terreniSelezionati: terreniTarget.map((t) => ({ id: t.id, superficieHa: t.superficieHa })),
        costoTotaleComplessivoEuro: spesaForm.costoTotaleEuro,
        quantitaTotaleComplessiva: spesaForm.quantita,
        data: spesaForm.data,
        categoria: spesaForm.categoria,
        descrizione: spesaForm.descrizione,
        unita: spesaForm.unita,
        fornitore: spesaForm.fornitore
      });
      await salvaSpeseTerrenoBatch(ripartite);
      mostraToast({ messaggio: `Spesa ripartita su ${ripartite.length} terreni`, tipo: 'success' });
    } else {
      const unit = spesaForm.quantita > 0 ? Number((spesaForm.costoTotaleEuro / spesaForm.quantita).toFixed(2)) : 0;
      const nuova: SpesaTerreno = {
        id: generaId('spesa'),
        terrenoId: terrenoAttivo.id,
        data: spesaForm.data,
        categoria: spesaForm.categoria,
        descrizione: spesaForm.descrizione,
        quantita: spesaForm.quantita,
        unita: spesaForm.unita,
        costoUnitarioEuro: unit,
        costoTotaleEuro: spesaForm.costoTotaleEuro,
        fornitore: spesaForm.fornitore,
        isDemo: false,
        createdAt: new Date().toISOString(),
        deletedAt: null
      };
      await salvaSpesaTerreno(nuova);
      mostraToast({ messaggio: 'Spesa registrata sul terreno', tipo: 'success' });
    }

    setModalNuovaSpesaAperto(false);
  };

  const handleSalvaProgettoDaCad = async (progetto: ProgettoImpiantoTerreno, creaSpese: boolean) => {
    if (!terrenoAttivo) return;

    // Preserva superficieHa catastale se già valorizzata (> 0); imposta solo se 0/vuota
    const nuovaSuperficie =
      terrenoAttivo.superficieHa > 0
        ? terrenoAttivo.superficieHa
        : Number((progetto.superficieNettaVitataHa || progetto.superficieLordaHa || 0).toFixed(2));

    await salvaTerreno({
      ...terrenoAttivo,
      superficieHa: nuovaSuperficie,
      formaAllevamento: progetto.nome || terrenoAttivo.formaAllevamento,
      progettoImpianto: progetto
    });

    if (creaSpese) {
      const nowIso = new Date().toISOString();
      const vociDistinta = progetto.distintaMateriali || [];
      const nuoveSpese: SpesaTerreno[] = vociDistinta.map((v) => ({
        id: generaId('spesa_bom'),
        terrenoId: terrenoAttivo.id,
        progettoImpiantoId: progetto.id,
        data: oggiStr,
        categoria: v.categoria,
        descrizione: v.nota ? `${v.nome} (${v.nota})` : v.nome,
        quantita: v.quantita,
        unita: v.unita,
        costoUnitarioEuro: v.costoUnitarioEuro,
        costoTotaleEuro: v.costoTotaleEuro,
        isDemo: false,
        createdAt: nowIso,
        deletedAt: null,
      }));
      await sostituisciSpeseDaProgettoImpianto(terrenoAttivo.id, progetto.id, nuoveSpese);
    }
  };

  // Modale: Modifica / Nuovo Terreno
  const [modalTerrenoAperto, setModalTerrenoAperto] = useState(false);
  const [isModificaTerreno, setIsModificaTerreno] = useState(false);
  const [salvandoTerreno, setSalvandoTerreno] = useState(false);
  const [terrenoForm, setTerrenoForm] = useState<Partial<Terreno>>({});
  const [queryComune, setQueryComune] = useState('');
  const [risultatiComune, setRisultatiComune] = useState<ComuneSearchResult[]>([]);
  const [cercandoComune, setCercandoComune] = useState(false);
  const cercaComuneRef = useRef<string>('');
  const cercaComuneTimeoutRef = useRef<any>(null);

  // Gestione particelle catastali nel form
  const [nuovaParticella, setNuovaParticella] = useState<Partial<ParticellaCatastale>>({
    comune: '',
    foglio: '',
    particella: '',
    subalterno: '',
    superficieHa: undefined,
  });

  const apriNuovoTerreno = () => {
    try {
      const ioId = (Array.isArray(proprietari) ? (proprietari.find((p) => p.tipo === 'io')?.id || proprietari[0]?.id) : null) || 'prop_azienda_io';
      setIsModificaTerreno(false);
      setTerrenoForm({
        id: generaId('terr'),
        proprietarioId: ioId,
        nome: '',
        colturaId: 'vigneto',
        varietaPrincipaleId: undefined,
        superficieHa: 1.0,
        conduzioneBio: false,
        disciplinare: 'DOC',
        denominazione: '',
        formaAllevamento: '',
        annoImpianto: undefined,
        particelleCatastali: [],
        unitaColturali: [],
        isDemo: false,
        deletedAt: null,
      });
      setNuovaParticella({
        comune: '',
        foglio: '',
        particella: '',
        subalterno: '',
        superficieHa: undefined,
      });
      setQueryComune('');
      setRisultatiComune([]);
      setModalTerrenoAperto(true);
    } catch (e) {
      console.error('Errore apertura modale nuovo terreno:', e);
      setIsModificaTerreno(false);
      setModalTerrenoAperto(true);
    }
  };

  const apriModificaTerreno = (t: Terreno) => {
    try {
      setIsModificaTerreno(true);
      setTerrenoForm({
        ...t,
        disciplinare: t.disciplinare || '',
        denominazione: t.denominazione || '',
        particelleCatastali: t.particelleCatastali ? [...t.particelleCatastali] : [],
      });
      setNuovaParticella({
        comune: t.comuneNome || '',
        foglio: '',
        particella: '',
        subalterno: '',
        superficieHa: undefined,
      });
      setQueryComune(t.comuneNome || '');
      setRisultatiComune([]);
      setModalTerrenoAperto(true);
    } catch (e) {
      console.error('Errore apertura modifica terreno:', e);
      setIsModificaTerreno(true);
      setModalTerrenoAperto(true);
    }
  };

  const handleAggiungiParticella = () => {
    if (!nuovaParticella.foglio?.trim() || !nuovaParticella.particella?.trim()) {
      mostraToast({ messaggio: 'Inserisci almeno Foglio e Particella', tipo: 'warning' });
      return;
    }
    const supP = nuovaParticella.superficieHa
      ? parseFloat(String(nuovaParticella.superficieHa).replace(',', '.'))
      : undefined;

    const part: ParticellaCatastale = {
      comune: nuovaParticella.comune?.trim() || terrenoForm.comuneNome?.trim() || 'Comune',
      foglio: nuovaParticella.foglio.trim(),
      particella: nuovaParticella.particella.trim(),
      subalterno: nuovaParticella.subalterno?.trim() || undefined,
      superficieHa: supP && !isNaN(supP) && supP > 0 ? Number(supP.toFixed(2)) : undefined,
    };

    setTerrenoForm((prev) => ({
      ...prev,
      particelleCatastali: [...(prev.particelleCatastali || []), part],
    }));

    setNuovaParticella({
      comune: terrenoForm.comuneNome || '',
      foglio: '',
      particella: '',
      subalterno: '',
      superficieHa: undefined,
    });
  };

  const handleRimuoviParticella = (index: number) => {
    setTerrenoForm((prev) => ({
      ...prev,
      particelleCatastali: (prev.particelleCatastali || []).filter((_, i) => i !== index),
    }));
  };

  const cercaComuneHandler = (text: string) => {
    setQueryComune(text);
    cercaComuneRef.current = text;
    if (cercaComuneTimeoutRef.current) clearTimeout(cercaComuneTimeoutRef.current);

    if (text.trim().length >= 3) {
      setCercandoComune(true);
      cercaComuneTimeoutRef.current = setTimeout(async () => {
        try {
          const res = await cercaCoordinateComune(text);
          if (cercaComuneRef.current === text) {
            setRisultatiComune(res);
          }
        } finally {
          if (cercaComuneRef.current === text) {
            setCercandoComune(false);
          }
        }
      }, 300);
    } else {
      setRisultatiComune([]);
      setCercandoComune(false);
    }
  };

  const applicaComune = (c: ComuneSearchResult) => {
    setTerrenoForm((prev) => ({
      ...prev,
      comuneNome: c.nome,
      lat: Number(c.lat.toFixed(4)),
      lng: Number(c.lng.toFixed(4)),
    }));
    setNuovaParticella((prev) => ({ ...prev, comune: c.nome }));
    setQueryComune(c.nome);
    setRisultatiComune([]);
  };

  const rilevaGpsTerreno = () => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setTerrenoForm((prev) => ({
            ...prev,
            lat: Number(pos.coords.latitude.toFixed(4)),
            lng: Number(pos.coords.longitude.toFixed(4)),
          }));
          mostraToast({ messaggio: 'Coordinate GPS acquisite sul posto', tipo: 'success' });
        },
        () => {
          mostraToast({ messaggio: 'Impossibile leggere la posizione GPS', tipo: 'warning' });
        }
      );
    }
  };

  const handleSalvaTerreno = async () => {
    if (!terrenoForm.nome?.trim()) {
      mostraToast({ messaggio: 'Inserisci il nome dell\'appezzamento', tipo: 'warning' });
      return;
    }
    const sup = typeof terrenoForm.superficieHa === 'number'
      ? terrenoForm.superficieHa
      : parseFloat(String(terrenoForm.superficieHa || '').replace(',', '.'));
    if (isNaN(sup) || sup <= 0) {
      mostraToast({ messaggio: 'La superficie deve essere maggiore di zero ettari', tipo: 'warning' });
      return;
    }

    let propId = terrenoForm.proprietarioId;
    if (!propId || propId === 'prop_azienda_io') {
      const io = await getOrCreateProprietarioIo();
      propId = io.id;
    }

    let lat = terrenoForm.lat;
    let lng = terrenoForm.lng;
    if (lat !== undefined && (isNaN(lat) || lat < -90 || lat > 90)) {
      mostraToast({ messaggio: 'Latitudine non valida (deve essere tra -90 e +90)', tipo: 'warning' });
      return;
    }
    if (lng !== undefined && (isNaN(lng) || lng < -180 || lng > 180)) {
      mostraToast({ messaggio: 'Longitudine non valida (deve essere tra -180 e +180)', tipo: 'warning' });
      return;
    }

    try {
      setSalvandoTerreno(true);
      const id = terrenoForm.id || generaId('terr');

      // Raccogli particelle salvate + eventuale particella in corso di digitazione non ancora aggiunta col bottone
      const particelle: ParticellaCatastale[] = [...(terrenoForm.particelleCatastali || [])];
      if (nuovaParticella.foglio?.trim() && nuovaParticella.particella?.trim()) {
        const supP = nuovaParticella.superficieHa
          ? parseFloat(String(nuovaParticella.superficieHa).replace(',', '.'))
          : undefined;
        particelle.push({
          comune: nuovaParticella.comune?.trim() || terrenoForm.comuneNome?.trim() || 'Comune',
          foglio: nuovaParticella.foglio.trim(),
          particella: nuovaParticella.particella.trim(),
          subalterno: nuovaParticella.subalterno?.trim() || undefined,
          superficieHa: supP && !isNaN(supP) && supP > 0 ? Number(supP.toFixed(2)) : undefined,
        });
      }

      const toSave: Terreno = {
        ...(terrenoForm as Terreno),
        id,
        proprietarioId: propId,
        superficieHa: Number(sup.toFixed(2)),
        disciplinare: terrenoForm.disciplinare?.trim() || undefined,
        denominazione: terrenoForm.denominazione?.trim() || undefined,
        lat: lat !== undefined && lat !== null && !isNaN(lat) ? lat : undefined,
        lng: lng !== undefined && lng !== null && !isNaN(lng) ? lng : undefined,
        particelleCatastali: particelle.length > 0 ? particelle : undefined,
        isDemo: Boolean(terrenoForm.isDemo),
        deletedAt: null
      };

      await salvaTerreno(toSave);
      await getOrCreateCampagna(id, annoCorrente);

      // Assicura che il nuovo appezzamento sia visibile resettando l'ambito su 'tutti' se necessario
      setFiltroAmbito('tutti');
      setTerrenoSelezionatoId(id);
      setModalTerrenoAperto(false);
      mostraToast({ messaggio: 'Appezzamento salvato con successo', tipo: 'success' });
    } catch (err) {
      console.error(err);
      mostraToast({ messaggio: 'Errore durante il salvataggio dell\'appezzamento', tipo: 'error' });
    } finally {
      setSalvandoTerreno(false);
    }
  };

  // Dialogo eliminazione terreno
  const [dialogEliminaAperto, setDialogEliminaAperto] = useState(false);
  const handleEliminaTerreno = async () => {
    if (terrenoAttivo) {
      await softDeleteTerreno(terrenoAttivo.id);
      setDialogEliminaAperto(false);
      mostraToast({ messaggio: 'Appezzamento archiviato', tipo: 'success' });
    }
  };

  // Mappa coordinate picker
  const [modalMappaAperto, setModalMappaAperto] = useState(false);

  // Modale Rilievo Babo
  const [modalAnalisiAperto, setModalAnalisiAperto] = useState(false);
  const [salvandoAnalisi, setSalvandoAnalisi] = useState(false);
  const [analisiDaEliminareId, setAnalisiDaEliminareId] = useState<string | null>(null);
  const [anBabo, setAnBabo] = useState<number>(18.5);
  const [anData, setAnData] = useState<string>(oggiStr);
  const [anAcidita, setAnAcidita] = useState<number | null>(null);
  const [anPH, setAnPH] = useState<number | null>(null);

  const handleSalvaAnalisiTerreno = async () => {
    if (!terrenoAttivo || !anData || !anBabo || anBabo <= 0 || anBabo > 35) {
      mostraToast({ messaggio: 'Inserisci una data e un valore di Gradi Babo valido (tra 1 e 35 °Babo)', tipo: 'warning' });
      return;
    }
    const anno = parseInt(anData.split('-')[0], 10) || annoCorrente;
    try {
      setSalvandoAnalisi(true);
      const camp = await getOrCreateCampagna(terrenoAttivo.id, anno);
      const brix = baboToBrix(anBabo);
      await db.analisiMaturazione.put({
        id: generaId('an'),
        terrenoId: terrenoAttivo.id,
        campagnaId: camp.id,
        data: anData,
        varietaNome: varietaAttiva?.nome,
        gradiBrix: brix,
        gradiBabo: anBabo,
        aciditaTotaleGL: anAcidita && anAcidita > 0 ? anAcidita : undefined,
        pH: anPH && anPH > 0 ? anPH : undefined,
      });
      setModalAnalisiAperto(false);
      mostraToast({ messaggio: `Rilievo ${anBabo} °Babo salvato`, tipo: 'success' });
    } catch (err) {
      console.error(err);
      mostraToast({ messaggio: 'Errore durante il salvataggio del rilievo', tipo: 'error' });
    } finally {
      setSalvandoAnalisi(false);
    }
  };

  const handleEliminaAnalisi = async (id: string) => {
    await db.analisiMaturazione.delete(id);
    setAnalisiDaEliminareId(null);
    mostraToast({ messaggio: 'Rilievo eliminato', tipo: 'info' });
  };

  return (
    <div className="space-y-5 pb-24 md:pb-12 max-w-7xl mx-auto px-4 sm:px-6 pt-4">
      {/* Intestazione e filtri responsive */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#D6D3C9] pb-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-stone-900 tracking-tight">
            Appezzamenti & Terreni
          </h1>
          <p className="text-xs sm:text-sm text-stone-600 font-medium">
            Schede agronomiche, ciclo biologico, meteo locale e rilievi
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2">
          {/* Filtro ambito */}
          <div className="inline-flex p-1 bg-stone-200/70 border border-[#D6D3C9] rounded-lg text-xs font-semibold">
            <button
              onClick={() => setFiltroAmbito('tutti')}
              className={`px-3 py-1.5 rounded-md transition-colors cursor-pointer ${
                filtroAmbito === 'tutti' ? 'bg-[#1E3F30] text-white shadow-xs' : 'text-stone-700 hover:bg-stone-100'
              }`}
            >
              Tutti
            </button>
            <button
              onClick={() => setFiltroAmbito('aziendali')}
              className={`px-3 py-1.5 rounded-md transition-colors cursor-pointer ${
                filtroAmbito === 'aziendali' ? 'bg-[#1E3F30] text-white shadow-xs' : 'text-stone-700 hover:bg-stone-100'
              }`}
            >
              Aziendali
            </button>
            <button
              onClick={() => setFiltroAmbito('clienti')}
              className={`px-3 py-1.5 rounded-md transition-colors cursor-pointer ${
                filtroAmbito === 'clienti' ? 'bg-[#1E3F30] text-white shadow-xs' : 'text-stone-700 hover:bg-stone-100'
              }`}
            >
              Conto terzi
            </button>
          </div>

          <button
            type="button"
            onClick={apriNuovoTerreno}
            aria-label="Nuovo appezzamento"
            className="h-9 px-3.5 rounded-lg bg-[#1E3F30] hover:bg-[#142A20] text-white text-xs font-semibold transition-colors flex items-center gap-1.5 cursor-pointer shadow-xs"
          >
            <Plus className="w-3.5 h-3.5" strokeWidth={2.5} />
            <span>Nuovo</span>
          </button>
        </div>
      </div>

      {/* Selettore orizzontale terreni (chip card identitarie senza scrollbar visibile) */}
      <div className="flex items-center gap-2.5 overflow-x-auto pb-1.5 no-scrollbar">
        {terreniFiltrati.map((t) => {
          const isAttivo = t.id === terrenoAttivo?.id;
          const isVite = t.colturaId === 'vigneto';
          const isOlivo = t.colturaId === 'uliveto';
          const isFrutteto = t.colturaId === 'frutteto' || t.colturaId === 'agrumeto' || t.colturaId === 'frutta_guscio';
          const nomeColturaBadge = coltureMap.get(t.colturaId)?.nome || t.colturaId;

          return (
            <button
              key={t.id}
              onClick={() => setTerrenoSelezionatoId(t.id)}
              className={`px-3.5 py-2 rounded-xl text-left whitespace-nowrap transition-all border shrink-0 cursor-pointer border-l-4 ${
                isVite
                  ? 'border-l-[#881337]'
                  : isOlivo
                  ? 'border-l-[#4D7C0F]'
                  : isFrutteto
                  ? 'border-l-[#B45309]'
                  : 'border-l-stone-400'
              } ${
                isAttivo
                  ? 'bg-white border-[#1E3F30] ring-2 ring-[#1E3F30]/30 shadow-xs'
                  : 'bg-white/80 hover:bg-white border-[#D6D3C9] text-stone-700'
              }`}
            >
              <div className="flex items-center gap-2">
                <span className="font-bold text-sm text-stone-900">{t.nome}</span>
                <span
                  className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                    isVite
                      ? 'bg-[#FFF1F2] text-[#881337]'
                      : isOlivo
                      ? 'bg-[#F7FEE7] text-[#4D7C0F]'
                      : isFrutteto
                      ? 'bg-amber-50 text-amber-800'
                      : 'bg-stone-100 text-stone-700'
                  }`}
                >
                  {nomeColturaBadge}
                </span>
                {(t.disciplinare || t.denominazione) && (
                  <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-amber-50 text-amber-900 border border-amber-300">
                    {t.disciplinare || 'DOC'}{t.denominazione ? ` · ${t.denominazione}` : ''}
                  </span>
                )}
              </div>
              <div className="text-xs text-stone-600 flex items-center gap-2 mt-0.5">
                <span className="tabular-nums font-semibold">{t.superficieHa.toFixed(2)} ha</span>
                {t.comuneNome && <span className="text-stone-400">· {t.comuneNome}</span>}
              </div>
            </button>
          );
        })}
      </div>

      {/* STATO VUOTO QUANDO NON CI SONO TERRENI */}
      {terreniFiltrati.length === 0 ? (
        <div className="bg-white rounded-xl border border-[#D6D3C9] p-8 sm:p-12 text-center space-y-3">
          <div className="w-12 h-12 rounded-full bg-stone-100 text-stone-500 mx-auto flex items-center justify-center">
            <MapPin className="w-6 h-6" />
          </div>
          <h3 className="text-base font-bold text-stone-900">
            {filtroAmbito === 'tutti'
              ? 'Nessun appezzamento configurato'
              : filtroAmbito === 'aziendali'
              ? 'Nessun appezzamento aziendale'
              : 'Nessun appezzamento per conto terzi'}
          </h3>
          <p className="text-xs text-stone-500 max-w-sm mx-auto">
            Aggiungi il tuo primo appezzamento per monitorare meteo agronomico, ciclo biologico e rilievi di campo.
          </p>
          <div className="pt-2">
            <button
              type="button"
              onClick={apriNuovoTerreno}
              aria-label="Aggiungi Appezzamento"
              className="h-10 px-4 rounded-lg bg-[#1E3F30] hover:bg-[#142A20] text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer shadow-xs"
            >
              <Plus className="w-4 h-4" />
              <span>Aggiungi Appezzamento</span>
            </button>
          </div>
        </div>
      ) : terrenoAttivo ? (
        <div className="space-y-4">
          {/* 1. Scheda identitaria e agronomica dell'appezzamento (Compatta ad alta densità con dati Impianto & Catasto) */}
          <div
            className={`bg-white rounded-xl border border-[#D6D3C9] p-3 sm:p-4 shadow-2xs border-l-4 ${
              terrenoAttivo.colturaId === 'vigneto'
                ? 'border-l-[#881337]'
                : terrenoAttivo.colturaId === 'uliveto'
                ? 'border-l-[#4D7C0F]'
                : ['frutteto', 'agrumeto', 'frutta_guscio'].includes(terrenoAttivo.colturaId)
                ? 'border-l-[#B45309]'
                : 'border-l-stone-400'
            } space-y-2.5`}
          >
            {/* Riga superiore: Icona, Titolo, Badge identitari e Azioni */}
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div
                  className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border ${
                    terrenoAttivo.colturaId === 'vigneto'
                      ? 'bg-[#FFF1F2] text-[#881337] border-[#FECDD3]'
                      : terrenoAttivo.colturaId === 'uliveto'
                      ? 'bg-[#F7FEE7] text-[#4D7C0F] border-[#D9F99D]'
                      : ['frutteto', 'agrumeto', 'frutta_guscio'].includes(terrenoAttivo.colturaId)
                      ? 'bg-amber-50 text-amber-800 border-amber-200'
                      : 'bg-stone-100 text-stone-700 border-stone-200'
                  }`}
                >
                  {terrenoAttivo.colturaId === 'vigneto' ? (
                    <Grape className="w-4.5 h-4.5" />
                  ) : ['uliveto', 'frutteto', 'agrumeto', 'frutta_guscio'].includes(terrenoAttivo.colturaId) ? (
                    <TreeDeciduous className="w-4.5 h-4.5" />
                  ) : (
                    <MapPin className="w-4.5 h-4.5" />
                  )}
                </div>

                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2 className="text-base sm:text-lg font-bold text-stone-900 tracking-tight leading-none truncate">
                      {terrenoAttivo.nome}
                    </h2>

                    {(terrenoAttivo.disciplinare || terrenoAttivo.denominazione) && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-bold bg-amber-50 text-amber-900 border border-amber-300 shadow-2xs shrink-0">
                        <span className="w-1.5 h-1.5 rounded-full bg-amber-600"></span>
                        <span>{terrenoAttivo.disciplinare || 'DOC'}{terrenoAttivo.denominazione ? ` · ${terrenoAttivo.denominazione}` : ''}</span>
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold ${
                        terrenoAttivo.colturaId === 'vigneto'
                          ? 'bg-[#FFF1F2] text-[#881337] border border-[#FECDD3]'
                          : terrenoAttivo.colturaId === 'uliveto'
                          ? 'bg-[#F7FEE7] text-[#4D7C0F] border border-[#D9F99D]'
                          : ['frutteto', 'agrumeto', 'frutta_guscio'].includes(terrenoAttivo.colturaId)
                          ? 'bg-amber-50 text-amber-800 border border-amber-200'
                          : 'bg-stone-100 text-stone-700 border border-stone-200'
                      }`}
                    >
                      <span>
                        {coltureMap.get(terrenoAttivo.colturaId)?.nome || terrenoAttivo.colturaId}
                      </span>
                      {varietaAttiva && (
                        <span className="font-bold text-stone-900">({varietaAttiva.nome})</span>
                      )}
                    </span>

                    <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-stone-100 text-stone-600 border border-stone-200">
                      {proprietarioAttivo?.tipo === 'terzo'
                        ? `Conto terzi (${proprietarioAttivo.nome})`
                        : 'Aziendale'}
                    </span>

                    {terrenoAttivo.conduzioneBio && (
                      <span className="text-[10px] font-extrabold px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 border border-emerald-300 uppercase tracking-wide">
                        BIO
                      </span>
                    )}

                    {terrenoAttivo.unitaColturali && terrenoAttivo.unitaColturali.length > 0 && (
                      <span className="text-[11px] font-medium px-1.5 py-0.5 rounded bg-stone-100 text-stone-600 border border-stone-200">
                        {terrenoAttivo.unitaColturali.length} settori
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Pulsanti azioni rapidi compatti con wrap ergonomico su mobile */}
              <div className="flex items-center gap-1.5 shrink-0 pt-1 sm:pt-0.5 border-t sm:border-t-0 border-stone-100">
                <button
                  type="button"
                  onClick={() => setModalProgettistaAperto(true)}
                  className="flex-1 sm:flex-initial h-8 px-2.5 rounded-lg bg-[#1E3F30] hover:bg-[#142A20] text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer shadow-xs transition-colors"
                  title="Apri il CAD agronomico per calcolare e ottimizzare i filari"
                >
                  <Ruler className="w-3.5 h-3.5 text-emerald-300" />
                  <span>Progetta Impianto</span>
                </button>
                <button
                  type="button"
                  onClick={() => apriModificaTerreno(terrenoAttivo)}
                  className="h-8 px-2.5 rounded-lg border border-stone-300 hover:bg-stone-50 text-stone-700 text-xs font-semibold flex items-center gap-1.5 cursor-pointer shadow-2xs transition-colors"
                  title="Modifica dati appezzamento"
                >
                  <Edit2 className="w-3.5 h-3.5 text-stone-500" />
                  <span className="hidden sm:inline">Modifica</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDialogEliminaAperto(true)}
                  className="h-8 w-8 rounded-lg border border-stone-300 hover:bg-rose-50 hover:border-rose-300 text-stone-400 hover:text-rose-600 flex items-center justify-center cursor-pointer shadow-2xs transition-colors"
                  aria-label="Elimina appezzamento"
                  title="Elimina appezzamento"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Griglia 4 micro-card: Dati Strutturali, Impianto, Catasto & Coordinate */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 pt-2 border-t border-stone-200/60">
              {/* Cella 1: Superficie */}
              <div className="bg-stone-50/80 rounded-lg p-2 sm:px-2.5 sm:py-2 border border-stone-200/70 flex items-center gap-2">
                <div className="w-7 h-7 rounded-md bg-stone-200/60 text-stone-600 flex items-center justify-center shrink-0">
                  <Ruler className="w-3.5 h-3.5" />
                </div>
                <div className="min-w-0">
                  <span className="text-[10px] uppercase font-bold text-stone-600 block leading-none">Superficie</span>
                  <span className="text-xs sm:text-sm font-extrabold text-stone-900 tabular-nums">
                    {terrenoAttivo.superficieHa.toFixed(2)} ha
                  </span>
                </div>
              </div>

              {/* Cella 2: Impianto & Forma di allevamento */}
              <div className="bg-stone-50/80 rounded-lg p-2 sm:px-2.5 sm:py-2 border border-stone-200/70 flex items-center gap-2">
                <div className="w-7 h-7 rounded-md bg-stone-200/60 text-stone-600 flex items-center justify-center shrink-0">
                  <Sprout className="w-3.5 h-3.5" />
                </div>
                <div className="min-w-0">
                  <span className="text-[10px] uppercase font-bold text-stone-600 block leading-none">Impianto</span>
                  <span
                    className="text-xs sm:text-sm font-bold text-stone-900 truncate block"
                    title={`${terrenoAttivo.annoImpianto ? `Anno ${terrenoAttivo.annoImpianto}` : 'Anno non spec.'}${terrenoAttivo.formaAllevamento ? ` · ${terrenoAttivo.formaAllevamento}` : ''}`}
                  >
                    {terrenoAttivo.annoImpianto ? `${terrenoAttivo.annoImpianto}` : 'Anno n/d'}
                    {terrenoAttivo.formaAllevamento ? ` · ${terrenoAttivo.formaAllevamento}` : ''}
                  </span>
                </div>
              </div>

              {/* Cella 3: Catasto & Comune */}
              <div className="bg-stone-50/80 rounded-lg p-2 sm:px-2.5 sm:py-2 border border-stone-200/70 flex items-center gap-2">
                <div className="w-7 h-7 rounded-md bg-stone-200/60 text-stone-600 flex items-center justify-center shrink-0">
                  <FileText className="w-3.5 h-3.5" />
                </div>
                <div className="min-w-0">
                  <span className="text-[10px] uppercase font-bold text-stone-600 block leading-none">Catasto</span>
                  <span
                    className="text-xs sm:text-sm font-bold text-stone-900 truncate block"
                    title={`${terrenoAttivo.comuneNome || ''} ${catastoFormatted ? `(${catastoFormatted})` : ''}`}
                  >
                    {terrenoAttivo.comuneNome ? `${terrenoAttivo.comuneNome}` : (catastoFormatted || 'Dati n/d')}
                    {catastoFormatted && terrenoAttivo.comuneNome ? ` · ${catastoFormatted}` : ''}
                  </span>
                </div>
              </div>

              {/* Cella 4: Posizione GPS con click per aprire modifica / mappa */}
              <button
                type="button"
                onClick={() => apriModificaTerreno(terrenoAttivo)}
                className="bg-stone-50/80 hover:bg-stone-100 rounded-lg p-2 sm:px-2.5 sm:py-2 border border-stone-200/70 flex items-center gap-2 text-left cursor-pointer transition-colors group"
                title="Clicca per visualizzare o modificare le coordinate geografiche sulla mappa"
              >
                <div className="w-7 h-7 rounded-md bg-[#1E3F30]/10 text-[#1E3F30] group-hover:bg-[#1E3F30] group-hover:text-white flex items-center justify-center shrink-0 transition-colors">
                  <MapPin className="w-3.5 h-3.5" />
                </div>
                <div className="min-w-0">
                  <span className="text-[10px] uppercase font-bold text-stone-600 block leading-none">Coordinate GPS</span>
                  <span className="text-xs sm:text-sm font-bold text-stone-900 group-hover:text-[#1E3F30] font-mono truncate block transition-colors">
                    {coordinateFormatted || 'Imposta GPS'}
                  </span>
                </div>
              </button>
            </div>
          </div>

          {/* Sotto-tab mobile-first per il terreno */}
          <SegmentedTabs<SottoTabTerreno>
            tabs={tabsTerreno}
            activeTab={sottoTabAttivo}
            onChange={(id) => setSottoTabAttivo(id)}
          />

          {/* CONTENUTO SOTTO-TAB: METEO & DIFESA */}
          {sottoTabAttivo === 'meteo' && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              <div className="lg:col-span-2">
                <MeteoAgronomicoCard
                  terreno={terrenoAttivo}
                  meteo={meteo}
                  caricamento={caricandoMeteo}
                  onAggiornaMeteo={aggiornaMeteoManuale}
                />
              </div>

              {/* Box Sicurezza Fitosanitaria: Rame e Carenza */}
              <div className="bg-white rounded-xl border border-[#D6D3C9] p-5 shadow-2xs space-y-4">
                <div className="border-b border-stone-200 pb-3">
                  <div className="text-xs font-semibold text-stone-600 uppercase tracking-wider">
                    Sicurezza agronomica e limiti UE
                  </div>
                  <div className="text-base font-bold text-stone-900">
                    Rame e Carenza
                  </div>
                </div>

                {/* Rame annuo */}
                {bilancioRame && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-stone-700 flex items-center gap-1.5">
                        <ShieldCheck className="w-4 h-4 text-emerald-600" />
                        Rame metallo annuo
                      </span>
                      <span className="font-bold text-stone-900 tabular-nums">
                        {bilancioRame.rameTotaleKgHa.toFixed(2)} / {bilancioRame.limiteKgHa.toFixed(1)} kg/ha
                      </span>
                    </div>

                    <div className="h-2 w-full bg-stone-200 rounded-full overflow-hidden">
                      <div
                        className={`h-full transition-all ${
                          bilancioRame.superato ? 'bg-rose-600' : 'bg-emerald-600'
                        }`}
                        style={{ width: `${Math.min(bilancioRame.percentualeUtilizzata, 100)}%` }}
                      />
                    </div>

                    <div className="flex items-center justify-between text-[11px] text-stone-500 tabular-nums">
                      <span>Consumato: {bilancioRame.percentualeUtilizzata}%</span>
                      <span>Residuo: {bilancioRame.residuoKgHa.toFixed(2)} kg/ha</span>
                    </div>

                    {bilancioRame.superato && (
                      <div className="text-xs font-bold text-rose-700 bg-rose-50 border border-rose-200 p-2 rounded-lg flex items-center gap-1.5">
                        <ShieldAlert className="w-4 h-4 shrink-0" />
                        <span>Superato limite normativo UE di 4.0 kg Cu/ha/anno!</span>
                      </div>
                    )}
                  </div>
                )}

                {/* Tempi di carenza attivi */}
                <div className="space-y-2 pt-2 border-t border-stone-100">
                  <div className="text-xs font-semibold text-stone-700 uppercase tracking-wider">
                    Tempi di carenza attivi
                  </div>

                  {tempiCarenza.length === 0 ? (
                    <div className="text-xs text-stone-500 italic p-3 bg-stone-50 rounded-lg text-center">
                      Nessun tempo di carenza attivo. Terreno libero per raccolta o lavorazioni.
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {tempiCarenza.map((c, i) => (
                        <div
                          key={i}
                          className="p-2.5 rounded-lg border text-xs space-y-1 bg-rose-50 border-rose-200 text-rose-900"
                        >
                          <div className="flex items-center justify-between font-bold">
                            <span>{c.prodottoNome}</span>
                            <span>{c.giorniMancanti} gg mancanti</span>
                          </div>
                          <div className="text-[11px] opacity-80">
                            Trattamento: {c.dataTrattamento} · Intervallo: {c.giorniCarenza} gg · Sblocco:{' '}
                            {c.dataSbloccoRaccolta}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* CONTENUTO SOTTO-TAB: CICLO VITALE */}
          {sottoTabAttivo === 'ciclo' && cicloVitale && (
            <CicloVitaleTimeline
              terreno={terrenoAttivo}
              varieta={varietaAttiva}
              cicloVitale={cicloVitale}
              onApriTaratura={(faseId) => {
                setFaseDaOsservare(faseId);
                setModalFaseAperto(true);
              }}
            />
          )}

          {/* CONTENUTO SOTTO-TAB: RILIEVI & SEGNALAZIONI */}
          {sottoTabAttivo === 'rilievi' && (
            <div className="bg-white rounded-xl border border-[#D6D3C9] p-4 sm:p-5 shadow-2xs space-y-4 border-l-4 border-l-amber-600">
              {/* Intestazione */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-stone-200 pb-3">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <AlertTriangle className="w-5 h-5 text-amber-600" />
                    <h2 className="text-base sm:text-lg font-bold text-stone-900">
                      Registro Rilievi & Segnalazioni
                    </h2>
                    {rilieviDaGestireCount > 0 && (
                      <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-900 border border-amber-300">
                        {rilieviDaGestireCount} da gestire
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-stone-600">
                    Traccia e gestisci viti secche da rimpiazzare, ceppi malati, campionamenti e rilievi enologici
                  </p>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    type="button"
                    onClick={handleEsportaCsvRilievi}
                    className="h-10 px-3.5 rounded-lg border border-stone-300 hover:bg-stone-50 text-stone-700 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer shadow-2xs transition-colors shrink-0"
                    title="Scarica estrazione CSV dei rilievi selezionati"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Esporta CSV</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setRilData(format(new Date(), 'yyyy-MM-dd'));
                      setModalRilievoAperto(true);
                    }}
                    className="h-10 px-4 rounded-lg bg-[#1E3F30] hover:bg-[#142A20] text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer shadow-xs transition-colors shrink-0"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Nuova segnalazione</span>
                  </button>
                </div>
              </div>

              {/* Filtri rapidi stato, anno e tipo */}
              <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1">
                {/* Filtro stato */}
                <div className="inline-flex rounded-lg border border-stone-300 bg-stone-50 p-0.5 text-xs font-semibold">
                  <button
                    type="button"
                    onClick={() => setFiltroStatoRilievo('tutti')}
                    className={`px-3 py-1 rounded-md transition-colors cursor-pointer ${
                      filtroStatoRilievo === 'tutti' ? 'bg-[#1E3F30] text-white shadow-2xs' : 'text-stone-700 hover:bg-stone-200'
                    }`}
                  >
                    Tutti ({rilieviTerreno.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setFiltroStatoRilievo('aperti')}
                    className={`px-3 py-1 rounded-md transition-colors cursor-pointer flex items-center gap-1 ${
                      filtroStatoRilievo === 'aperti' ? 'bg-[#1E3F30] text-white shadow-2xs' : 'text-stone-700 hover:bg-stone-200'
                    }`}
                  >
                    <span>Da gestire</span>
                    {rilieviDaGestireCount > 0 && (
                      <span className="w-4 h-4 rounded-full bg-amber-500 text-white text-[10px] flex items-center justify-center font-bold">
                        {rilieviDaGestireCount}
                      </span>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setFiltroStatoRilievo('risolti')}
                    className={`px-3 py-1 rounded-md transition-colors cursor-pointer ${
                      filtroStatoRilievo === 'risolti' ? 'bg-[#1E3F30] text-white shadow-2xs' : 'text-stone-700 hover:bg-stone-200'
                    }`}
                  >
                    Gestiti / Risolti
                  </button>
                </div>

                {/* Filtro anno e tipologia */}
                <div className="flex items-center gap-2 flex-wrap text-xs">
                  <div className="flex items-center gap-1.5">
                    <span className="text-stone-500 font-medium hidden sm:inline">Anno:</span>
                    <select
                      value={filtroAnnoRilievo}
                      onChange={(e) => setFiltroAnnoRilievo(e.target.value)}
                      aria-label="Filtro per anno"
                      className="h-8 px-2.5 text-xs bg-stone-50 border border-stone-300 rounded-lg text-stone-800 font-semibold focus:bg-white"
                    >
                      <option value="tutti">Tutti gli anni</option>
                      {anniDisponibiliRilievi.map((anno) => (
                        <option key={anno} value={anno}>
                          Anno {anno}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <span className="text-stone-500 font-medium hidden sm:inline">Tipologia:</span>
                    <select
                      value={filtroTipoRilievo}
                      onChange={(e) => setFiltroTipoRilievo(e.target.value)}
                      className="h-8 px-2.5 text-xs bg-stone-50 border border-stone-300 rounded-lg text-stone-800 font-medium focus:bg-white"
                    >
                      <option value="tutti">Tutte le tipologie</option>
                      <option value="vite_secca">Vite secca / da rimpiazzare</option>
                      <option value="ceppo_malato">Ceppo malato (es. Mal dell'esca)</option>
                      <option value="trappola">Trappole feromoni</option>
                      <option value="campione_drupe_grappoli">Controllo grappoli/drupe</option>
                      <option value="punto_critico_gps">Punto critico GPS</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* Elenco segnalazioni */}
              {rilieviFiltrati.length === 0 ? (
                <div className="p-8 text-center bg-stone-50 rounded-xl border border-dashed border-stone-300 space-y-2">
                  <CheckCircle2 className="w-8 h-8 text-emerald-600 mx-auto" />
                  <p className="text-sm font-semibold text-stone-800">
                    Nessuna segnalazione trovata
                  </p>
                  <p className="text-xs text-stone-500 max-w-md mx-auto">
                    {filtroStatoRilievo === 'aperti'
                      ? 'Ottimo lavoro! Tutte le anomalie segnalate su questo terreno sono state gestite.'
                      : 'Non ci sono rilievi per i filtri selezionati. Clicca su "Nuova segnalazione" per annotare viti secche o rilievi.'}
                  </p>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {rilieviFiltrati.map((r) => {
                    const isDaGestire = !r.risolto;
                    const avv = r.avversitaId ? avversitaMap.get(r.avversitaId) : null;

                    return (
                      <div
                        key={r.id}
                        className={`p-3.5 sm:p-4 rounded-xl border transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs ${
                          isDaGestire
                            ? 'bg-amber-50/50 border-amber-300 hover:border-amber-400'
                            : 'bg-white border-stone-200 opacity-80 hover:opacity-100'
                        }`}
                      >
                        <div className="space-y-1.5 flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                isDaGestire
                                  ? 'bg-amber-600 text-white shadow-2xs'
                                  : 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                              }`}
                            >
                              {isDaGestire ? 'DA GESTIRE' : 'RISOLTO / GESTITO'}
                            </span>

                            <span className="text-xs font-bold text-stone-900 tabular-nums">
                              {r.data}
                            </span>

                            <span className="text-stone-300">·</span>

                            <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-stone-100 text-stone-700 border border-stone-200">
                              {getEtichettaTipoRilievo(r.tipo)}
                            </span>

                            {r.priorita === 'alta' && (
                              <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-rose-100 text-rose-800 border border-rose-200">
                                Priorità Alta
                              </span>
                            )}
                          </div>

                          {/* Dettagli tecnici specifici */}
                          <div className="text-xs text-stone-700 space-y-0.5">
                            {r.tipo === 'trappola' && (
                              <div className="font-semibold text-stone-800">
                                Catture rilevate: <span className="text-[#1E3F30] font-bold">{r.catture ?? 0}</span>
                                {avv && <span className="text-stone-500 font-normal"> ({avv.nome})</span>}
                              </div>
                            )}

                            {r.tipo === 'campione_drupe_grappoli' && (
                              <div className="font-semibold text-stone-800">
                                Campionamento: <span className="text-rose-700 font-bold">{r.campioneColpito ?? 0}</span> colpiti su {r.campioneTotale ?? 100}
                              </div>
                            )}

                            {r.note && (
                              <p className="text-xs text-stone-800 font-medium italic mt-0.5">
                                "{r.note}"
                              </p>
                            )}

                            {r.lat && r.lng && (
                              <div className="text-[11px] text-stone-500 flex items-center gap-1 mt-1">
                                <MapPin className="w-3 h-3 text-stone-400" />
                                <span>GPS: {r.lat.toFixed(5)}, {r.lng.toFixed(5)}</span>
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Pulsanti azione */}
                        <div className="flex items-center gap-2 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-stone-200/60 justify-end">
                          <button
                            type="button"
                            onClick={() => handleToggleRisolto(r.id, !r.risolto)}
                            className={`min-h-[44px] px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer flex items-center gap-1.5 shadow-2xs ${
                              isDaGestire
                                ? 'bg-emerald-700 hover:bg-emerald-800 text-white'
                                : 'bg-stone-100 hover:bg-stone-200 text-stone-700 border border-stone-300'
                            }`}
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>{isDaGestire ? 'Segna come gestito' : 'Riapri'}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setRilievoDaEliminareId(r.id)}
                            className="w-11 h-11 rounded-lg text-stone-400 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer flex items-center justify-center"
                            aria-label="Elimina rilievo"
                            title="Elimina rilievo"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* CONTENUTO SOTTO-TAB: GRADI BABO (ESCLUSIVO VIGNETO) */}
          {sottoTabAttivo === 'babo' && (
            <div className="bg-white rounded-xl border border-[#D6D3C9] p-4 sm:p-5 shadow-2xs space-y-5 border-l-4 border-l-[#881337]">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-stone-200 pb-3">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <Wine className="w-5 h-5 text-[#881337]" />
                    <h2 className="text-base sm:text-lg font-bold text-stone-900">
                      Curva di Maturazione e Gradi Babo
                    </h2>
                  </div>
                  <p className="text-xs text-stone-600">
                    Mostimetro Babo (°Babo), gradazione alcolica potenziale (% vol) e acidità per {terrenoAttivo.nome}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setAnData(format(new Date(), 'yyyy-MM-dd'));
                    setAnBabo(18.5);
                    setModalAnalisiAperto(true);
                  }}
                  className="h-10 px-4 rounded-lg bg-[#881337] hover:bg-[#700f2d] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer self-start sm:self-auto shadow-xs"
                >
                  <Plus className="w-4 h-4" />
                  <span>Nuovo rilievo °Babo</span>
                </button>
              </div>

              {/* Grafico Recharts curva di maturazione Babo per questo singolo vigneto */}
              {datiGraficoBabo.length > 0 && (
                <div className="bg-stone-50/70 rounded-xl p-3 sm:p-4 border border-stone-200 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-stone-800 uppercase tracking-wider text-[11px]">
                      Andamento maturazione appezzamento
                    </span>
                    <span className="text-[11px] text-stone-500 tabular-nums">
                      {datiGraficoBabo.length} rilevazioni
                    </span>
                  </div>

                  <div className="h-56 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={datiGraficoBabo} margin={{ top: 10, right: 15, left: -15, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                        <XAxis dataKey="data" stroke="#78716C" fontSize={11} tickLine={false} />
                        <YAxis stroke="#78716C" fontSize={11} domain={['dataMin - 1', 'dataMax + 1']} tickLine={false} />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: '#FFFFFF',
                            borderColor: '#D6D3C9',
                            borderRadius: '0.75rem',
                            fontSize: '0.75rem',
                            boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)',
                          }}
                        />
                        <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '8px' }} />
                        <Line
                          type="monotone"
                          dataKey="babo"
                          name="Gradi Babo (°Babo)"
                          stroke="#881337"
                          strokeWidth={2.5}
                          dot={{ r: 4, fill: '#881337' }}
                          activeDot={{ r: 6 }}
                        />
                        <Line
                          type="monotone"
                          dataKey="alcol"
                          name="Alcol pot. (% vol)"
                          stroke="#D97706"
                          strokeWidth={2}
                          dot={{ r: 3, fill: '#D97706' }}
                        />
                        {datiGraficoBabo.some((d) => typeof d.acidita === 'number') && (
                          <Line
                            type="monotone"
                            dataKey="acidita"
                            name="Acidità (g/L)"
                            stroke="#0F766E"
                            strokeWidth={1.75}
                            strokeDasharray="3 3"
                            dot={{ r: 3, fill: '#0F766E' }}
                          />
                        )}
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              )}

              {/* Elenco rilievi appezzamento */}
              <div className="space-y-2">
                <div className="text-xs font-semibold text-stone-700 uppercase tracking-wider">
                  Rilievi registrati su questo vigneto ({analisiTerreno.length})
                </div>

                {analisiTerreno.length === 0 ? (
                  <div className="p-5 bg-stone-50 rounded-xl border border-stone-200 text-center text-xs text-stone-600 space-y-1">
                    <p className="font-semibold text-stone-800">Nessun rilievo di maturazione registrato.</p>
                    <p>Tocca il pulsante "Nuovo rilievo °Babo" per registrare le letture del mostimetro prima della vendemmia.</p>
                  </div>
                ) : (
                  <div className="divide-y divide-stone-100 border border-stone-200 rounded-lg overflow-hidden bg-white">
                    {analisiTerreno.map((an) => {
                      const babo = getGradiBaboAnalisi(an);
                      const alc = stimaAlcolDaBabo(babo);

                      return (
                        <div
                          key={an.id}
                          className="p-3 hover:bg-stone-50 flex items-center justify-between gap-3 text-xs sm:text-sm transition-colors"
                        >
                          <div className="space-y-0.5">
                            <div className="font-bold text-stone-900 tabular-nums">
                              {format(parseISO(an.data), 'd MMMM yyyy', { locale: it })}
                            </div>
                            <div className="text-stone-500 text-xs flex items-center gap-3">
                              {an.aciditaTotaleGL && <span>Acidità: <strong className="text-stone-700">{an.aciditaTotaleGL} g/L</strong></span>}
                              {an.pH && <span>pH: <strong className="text-stone-700">{an.pH}</strong></span>}
                            </div>
                          </div>

                          <div className="flex items-center gap-4 shrink-0">
                            <div className="text-right">
                              <div className="font-extrabold text-[#881337] tabular-nums text-sm sm:text-base">
                                {babo} °Babo
                              </div>
                              <div className="text-stone-700 font-semibold text-xs tabular-nums">
                                {alc} % vol pot.
                              </div>
                            </div>

                            <button
                              type="button"
                              onClick={() => setAnalisiDaEliminareId(an.id)}
                              className="w-11 h-11 rounded-lg hover:bg-rose-50 text-stone-400 hover:text-rose-700 flex items-center justify-center transition-colors cursor-pointer"
                              aria-label="Elimina campionamento Babo"
                              title="Elimina rilievo"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* CONTENUTO SOTTO-TAB: SPESE & BILANCIO TERRENO */}
          {sottoTabAttivo === 'spese_bilancio' && bilancioTerreno && (
            <div className="space-y-5 animate-fade-in">
              {/* Barra Superiore: Quadro Economico Appezzamento */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="p-4 bg-white rounded-xl border border-stone-200 shadow-2xs space-y-1">
                  <span className="text-[11px] font-bold text-stone-500 uppercase">Costi Totali Terreno</span>
                  <div className="text-xl sm:text-2xl font-black text-rose-700 tabular-nums">
                    € {bilancioTerreno.totaleCostiEuro.toLocaleString('it-IT', { minimumFractionDigits: 2 })}
                  </div>
                  <span className="text-[11px] text-stone-500">
                    (~€ {bilancioTerreno.costoPerEttaroEuro.toLocaleString('it-IT')} / ha)
                  </span>
                </div>

                <div className="p-4 bg-white rounded-xl border border-stone-200 shadow-2xs space-y-1">
                  <span className="text-[11px] font-bold text-stone-500 uppercase">Ricavi Vendite & Rese</span>
                  <div className="text-xl sm:text-2xl font-black text-emerald-700 tabular-nums">
                    € {bilancioTerreno.totaleRicaviRaccoltiEuro.toLocaleString('it-IT', { minimumFractionDigits: 2 })}
                  </div>
                  <span className="text-[11px] text-stone-500">da registrazioni raccolti</span>
                </div>

                <div className="p-4 bg-white rounded-xl border border-stone-200 shadow-2xs space-y-1">
                  <span className="text-[11px] font-bold text-stone-500 uppercase">Margine Netto Terreno</span>
                  <div className={`text-xl sm:text-2xl font-black tabular-nums ${bilancioTerreno.margineNettoEuro >= 0 ? 'text-emerald-700' : 'text-amber-700'}`}>
                    {bilancioTerreno.margineNettoEuro >= 0 ? '+' : ''}€ {bilancioTerreno.margineNettoEuro.toLocaleString('it-IT', { minimumFractionDigits: 2 })}
                  </div>
                  <span className="text-[11px] text-stone-500">
                    {bilancioTerreno.marginePerEttaroEuro >= 0 ? '+' : ''}€ {bilancioTerreno.marginePerEttaroEuro.toLocaleString('it-IT')} / ha
                  </span>
                </div>

                <div className="p-4 bg-stone-50 rounded-xl border border-stone-200 shadow-2xs space-y-1">
                  <span className="text-[11px] font-bold text-stone-500 uppercase flex items-center gap-1">
                    <span>⛽ Carburante Stimato</span>
                  </span>
                  <div className="text-xl sm:text-2xl font-bold text-stone-800 tabular-nums">
                    {bilancioTerreno.litriCarburanteStimati} L
                  </div>
                  <span className="text-[11px] text-stone-500">
                    € {bilancioTerreno.costoCarburanteStimatoEuro.toLocaleString('it-IT', { minimumFractionDigits: 2 })} (gasolio UMA)
                  </span>
                </div>
              </div>

              {/* Ripartizione Voci di Costo & Azioni Spesa */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
                <div>
                  <h3 className="text-sm font-bold text-stone-900">
                    Materiali, Struttura &amp; Spese Registrate ({speseTerrenoFiltrate.length})
                  </h3>
                  <p className="text-xs text-stone-500">
                    Palificazione, fili, piante, accessori, fitosanitari da magazzino e carburante imputati a questo campo.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
                  <select
                    value={annoBilancio === 'tutti' ? 'tutti' : String(annoBilancio)}
                    onChange={(e) =>
                      setAnnoBilancio(e.target.value === 'tutti' ? 'tutti' : parseInt(e.target.value, 10))
                    }
                    aria-label="Filtra bilancio per annata"
                    className="h-9 px-2.5 text-xs bg-white border border-stone-300 rounded-lg font-semibold text-stone-800"
                  >
                    <option value="tutti">Tutte le annate</option>
                    {anniDisponibiliBilancio.map((y) => (
                      <option key={y} value={String(y)}>
                        Annata {y}
                      </option>
                    ))}
                  </select>

                  <button
                    type="button"
                    onClick={() => setModalNuovaSpesaAperto(true)}
                    className="px-3.5 py-2 rounded-lg bg-[#244235] hover:bg-[#1B3328] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-xs"
                  >
                    <Plus className="w-4 h-4" />
                    <span>+ Nuova Spesa / Materiale</span>
                  </button>
                </div>
              </div>

              {/* Dettaglio Spese */}
              {speseTerrenoFiltrate.length === 0 ? (
                <div className="p-8 text-center bg-stone-50 rounded-xl border border-dashed border-stone-300 space-y-2">
                  <Coins className="w-8 h-8 text-stone-400 mx-auto" />
                  <p className="text-sm font-semibold text-stone-800">
                    {annoBilancio === 'tutti'
                      ? 'Nessuna spesa materiali registrata su questo terreno'
                      : `Nessuna spesa materiali registrata nel ${annoBilancio}`}
                  </p>
                  <p className="text-xs text-stone-500 max-w-md mx-auto">
                    Aggiungi le spese per pali, fili, piante, concimi o importa la distinta dal Progettista Nuovo Impianto.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-stone-100 border border-stone-200 rounded-xl overflow-hidden bg-white shadow-2xs">
                  {speseTerrenoFiltrate.map((s) => (
                      <div key={s.id} className="p-3.5 hover:bg-stone-50/70 flex items-center justify-between gap-3 text-xs sm:text-sm">
                        <div className="space-y-0.5 min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-stone-900 truncate">{s.descrizione}</span>
                            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-stone-100 text-stone-600 border border-stone-200">
                              {s.categoria.replace('_', ' ')}
                            </span>
                          </div>
                          <div className="text-[11px] text-stone-500 flex items-center gap-2">
                            <span>{format(parseISO(s.data), 'd MMM yyyy', { locale: it })}</span>
                            <span>•</span>
                            <span>{s.quantita} {s.unita} {s.costoUnitarioEuro > 0 ? `(€ ${s.costoUnitarioEuro}/${s.unita})` : ''}</span>
                            {s.fornitore && <span>• Forn: {s.fornitore}</span>}
                          </div>
                        </div>

                        <div className="flex items-center gap-3 shrink-0">
                          <div className="text-right">
                            <span className="font-extrabold text-stone-900 text-sm sm:text-base tabular-nums">
                              € {s.costoTotaleEuro.toLocaleString('it-IT', { minimumFractionDigits: 2 })}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={async () => {
                              await softDeleteSpesaTerreno(s.id);
                              mostraToast({ messaggio: 'Spesa rimossa', tipo: 'success' });
                            }}
                            className="w-9 h-9 rounded-lg hover:bg-rose-50 text-stone-400 hover:text-rose-600 flex items-center justify-center cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                </div>
              )}
            </div>
          )}
        </div>
      ) : null}

      {/* ================= MODALE: AGGIORNA FASE OSSERVATA ================= */}
      <Modal
        isOpen={modalFaseAperto}
        onClose={() => setModalFaseAperto(false)}
        title="Registra osservazione fenologica in campo"
        maxWidth="md"
      >
        <div className="space-y-4">
          <p className="text-xs text-stone-600 leading-relaxed">
            Conferma la fase che hai osservato dal vivo oggi o nei giorni scorsi. Il sistema ricalibrerà l'andamento reale dell'annata agraria e aggiornerà la previsione di raccolta.
          </p>

          <div>
            <label className="text-xs font-medium text-stone-700 block mb-1">Fase fenologica osservata</label>
            <select
              value={faseDaOsservare}
              onChange={(e) => setFaseDaOsservare(e.target.value)}
              className="w-full h-11 px-3 text-sm bg-stone-50 border border-stone-300 rounded-lg font-semibold"
            >
              {(getFasiPerColtura(terrenoAttivo?.colturaId || '') || []).map((f) => (
                <option key={f.id} value={f.id}>
                  {f.nome}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-xs font-medium text-stone-700 block mb-1">Data rilievo</label>
            <input
              type="date"
              value={dataOsservazione}
              onChange={(e) => setDataOsservazione(e.target.value)}
              className="w-full h-11 px-3 text-sm bg-stone-50 border border-stone-300 rounded-lg tabular-nums"
            />
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-stone-200">
            <button
              type="button"
              onClick={() => setModalFaseAperto(false)}
              className="px-4 h-11 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-700 text-sm font-semibold"
            >
              Annulla
            </button>
            <button
              type="button"
              onClick={handleConfermaFaseOsservata}
              className="px-5 h-11 rounded-lg bg-[#1E3F30] hover:bg-[#142A20] text-white text-sm font-bold shadow-xs"
            >
              Conferma e ricalibra
            </button>
          </div>
        </div>
      </Modal>

      {/* ================= MODALE: CREA / MODIFICA TERRENO ================= */}
      <Modal
        isOpen={modalTerrenoAperto}
        onClose={() => setModalTerrenoAperto(false)}
        title={isModificaTerreno ? 'Modifica appezzamento' : 'Nuovo appezzamento'}
        maxWidth="lg"
      >
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-stone-700 block mb-1">Nome appezzamento *</label>
              <input
                type="text"
                placeholder="es. Vigna della Pieve, Oliveto Vecchio..."
                value={terrenoForm.nome || ''}
                onChange={(e) => setTerrenoForm((prev) => ({ ...prev, nome: e.target.value }))}
                className="w-full h-11 px-3 text-sm bg-stone-50 border border-stone-300 rounded-lg focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#1E3F30]"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-stone-700 block mb-1">Proprietà</label>
              <select
                value={terrenoForm.proprietarioId || ''}
                onChange={(e) => setTerrenoForm((prev) => ({ ...prev, proprietarioId: e.target.value }))}
                className="w-full h-11 px-3 text-sm bg-stone-50 border border-stone-300 rounded-lg"
              >
                {proprietari.length === 0 ? (
                  <option value="prop_azienda_io">Proprietà aziendale (Io)</option>
                ) : (
                  proprietari.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.tipo === 'io' ? 'Proprietà aziendale (Io)' : `Cliente: ${p.nome}`}
                    </option>
                  ))
                )}
              </select>
            </div>

            <div>
              <label className="text-xs font-semibold text-stone-700 block mb-1">Coltura principale</label>
              <select
                value={terrenoForm.colturaId || 'vigneto'}
                onChange={(e) => setTerrenoForm((prev) => ({ ...prev, colturaId: e.target.value, varietaPrincipaleId: undefined }))}
                className="w-full h-11 px-3 text-sm bg-stone-50 border border-stone-300 rounded-lg"
              >
                {coltureList.length > 0 ? (
                  coltureList.map((colt) => (
                    <option key={colt.id} value={colt.id}>
                      {colt.nome}
                    </option>
                  ))
                ) : (
                  <>
                    <option value="vigneto">Vigneto (Vite da vino)</option>
                    <option value="uliveto">Uliveto (Olivo da olio)</option>
                    <option value="frutteto">Frutteto</option>
                    <option value="agrumeto">Agrumeto</option>
                    <option value="frutta_guscio">Frutta a guscio</option>
                    <option value="seminativo">Seminativo / Foraggio</option>
                  </>
                )}
              </select>
            </div>

            <div>
              <label className="text-xs font-semibold text-stone-700 block mb-1">Varietà prevalente</label>
              <select
                value={terrenoForm.varietaPrincipaleId || ''}
                onChange={(e) => setTerrenoForm((prev) => ({ ...prev, varietaPrincipaleId: e.target.value }))}
                className="w-full h-11 px-3 text-sm bg-stone-50 border border-stone-300 rounded-lg"
              >
                <option value="">Nessuna / Varietà mista</option>
                {varietaList
                  .filter((v) => !terrenoForm.colturaId || v.colturaId === terrenoForm.colturaId)
                  .map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.nome} ({v.epocaMaturazione.replace('_', ' ')})
                    </option>
                  ))}
              </select>
            </div>

            <div>
              <label className="text-xs font-semibold text-stone-700 block mb-1">Superficie (ettari) *</label>
              <input
                type="text"
                inputMode="decimal"
                placeholder="es. 1.50"
                value={terrenoForm.superficieHa !== undefined && terrenoForm.superficieHa !== null ? terrenoForm.superficieHa : ''}
                onChange={(e) => {
                  const val = e.target.value;
                  setTerrenoForm((prev) => ({ ...prev, superficieHa: val as any }));
                }}
                className="w-full h-11 px-3 text-sm bg-stone-50 border border-stone-300 rounded-lg tabular-nums"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-stone-700 block mb-1">Forma allevamento</label>
              <input
                type="text"
                placeholder="es. Guyot, Cordone speronato, Vaso policonico..."
                value={terrenoForm.formaAllevamento || ''}
                onChange={(e) => setTerrenoForm((prev) => ({ ...prev, formaAllevamento: e.target.value }))}
                className="w-full h-11 px-3 text-sm bg-stone-50 border border-stone-300 rounded-lg"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-stone-700 block mb-1">Anno impianto</label>
              <input
                type="number"
                min="1950"
                max={annoCorrente}
                value={terrenoForm.annoImpianto || ''}
                onChange={(e) => setTerrenoForm((prev) => ({ ...prev, annoImpianto: parseInt(e.target.value) || undefined }))}
                className="w-full h-11 px-3 text-sm bg-stone-50 border border-stone-300 rounded-lg tabular-nums"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-stone-700 block mb-1">
                Identificazione / Disciplinare (DOC, IGP, ecc.)
              </label>
              <select
                value={terrenoForm.disciplinare || ''}
                onChange={(e) => setTerrenoForm((prev) => ({ ...prev, disciplinare: e.target.value }))}
                className="w-full h-11 px-3 text-sm bg-stone-50 border border-stone-300 rounded-lg font-semibold"
              >
                <option value="">Nessuna / Senza disciplinare</option>
                <option value="DOCG">DOCG (Denominazione Origine Controllata e Garantita)</option>
                <option value="DOC">DOC (Denominazione Origine Controllata)</option>
                <option value="IGT">IGT (Indicazione Geografica Tipica)</option>
                <option value="DOP">DOP (Denominazione Origine Protetta - Olio/Alimenti)</option>
                <option value="IGP">IGP (Indicazione Geografica Protetta - Olio/Alimenti)</option>
                <option value="SQNPI">SQNPI (Produzione Integrata Certificata)</option>
                <option value="De.Co.">De.Co. (Denominazione Comunale)</option>
              </select>
            </div>

            <div>
              <label className="text-xs font-semibold text-stone-700 block mb-1">
                Nome Denominazione / Territorio (opzionale)
              </label>
              <input
                type="text"
                placeholder="es. Chianti Classico, Brunello, Toscano, Colline Salernitane..."
                value={terrenoForm.denominazione || ''}
                onChange={(e) => setTerrenoForm((prev) => ({ ...prev, denominazione: e.target.value }))}
                className="w-full h-11 px-3 text-sm bg-stone-50 border border-stone-300 rounded-lg"
              />
            </div>

            <div className="flex items-center gap-3 pt-6">
              <label className="flex items-center gap-2 cursor-pointer text-xs font-semibold text-stone-800">
                <input
                  type="checkbox"
                  checked={terrenoForm.conduzioneBio ?? false}
                  onChange={(e) => setTerrenoForm((prev) => ({ ...prev, conduzioneBio: e.target.checked }))}
                  className="w-4 h-4 rounded text-[#1E3F30] focus:ring-[#1E3F30]"
                />
                <span>Metodo di conduzione Biologico</span>
              </label>
            </div>
          </div>

          {/* Dati Catastali (Particelle, Foglio e Subalterno) */}
          <div className="bg-stone-50 rounded-xl p-4 border border-stone-200 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-stone-900 uppercase tracking-wider flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-[#1E3F30]" />
                Dati Catastali (Particelle, Foglio e Subalterno)
              </span>
              <span className="text-[11px] text-stone-500 tabular-nums">
                {(terrenoForm.particelleCatastali?.length || 0)} registrate
              </span>
            </div>

            {/* Elenco particelle già salvate nel form */}
            {terrenoForm.particelleCatastali && terrenoForm.particelleCatastali.length > 0 && (
              <div className="space-y-1.5">
                {terrenoForm.particelleCatastali.map((p, idx) => (
                  <div key={idx} className="bg-white px-3 py-2 rounded-lg border border-stone-200 flex items-center justify-between text-xs">
                    <div>
                      <span className="font-bold text-stone-900">{p.comune || 'Comune'}: </span>
                      <span className="font-medium text-stone-800">
                        Foglio {p.foglio} · Particella {p.particella}
                        {p.subalterno && ` · Sub. ${p.subalterno}`}
                        {p.superficieHa ? ` · (${p.superficieHa} ha)` : ''}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRimuoviParticella(idx)}
                      className="p-1 rounded text-stone-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                      title="Rimuovi particella"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {/* Inserimento nuova particella */}
            <div className="bg-white p-3 rounded-lg border border-stone-200 space-y-2">
              <div className="text-[11px] font-semibold text-stone-700">
                Aggiungi particella catastale:
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <div>
                  <label className="text-[10px] text-stone-500 block mb-0.5">Foglio *</label>
                  <input
                    type="text"
                    placeholder="es. 24"
                    value={nuovaParticella.foglio || ''}
                    onChange={(e) => setNuovaParticella((prev) => ({ ...prev, foglio: e.target.value }))}
                    className="w-full h-8 px-2 text-xs bg-stone-50 border border-stone-300 rounded focus:bg-white tabular-nums"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-stone-500 block mb-0.5">Particella *</label>
                  <input
                    type="text"
                    placeholder="es. 118"
                    value={nuovaParticella.particella || ''}
                    onChange={(e) => setNuovaParticella((prev) => ({ ...prev, particella: e.target.value }))}
                    className="w-full h-8 px-2 text-xs bg-stone-50 border border-stone-300 rounded focus:bg-white tabular-nums"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-stone-500 block mb-0.5">Subalterno</label>
                  <input
                    type="text"
                    placeholder="es. 2 (opz.)"
                    value={nuovaParticella.subalterno || ''}
                    onChange={(e) => setNuovaParticella((prev) => ({ ...prev, subalterno: e.target.value }))}
                    className="w-full h-8 px-2 text-xs bg-stone-50 border border-stone-300 rounded focus:bg-white tabular-nums"
                  />
                </div>
                <div>
                  <label className="text-[10px] text-stone-500 block mb-0.5">Superficie (ha)</label>
                  <input
                    type="text"
                    inputMode="decimal"
                    placeholder="es. 1.4"
                    value={nuovaParticella.superficieHa !== undefined && nuovaParticella.superficieHa !== null ? nuovaParticella.superficieHa : ''}
                    onChange={(e) => setNuovaParticella((prev) => ({ ...prev, superficieHa: e.target.value as any }))}
                    className="w-full h-8 px-2 text-xs bg-stone-50 border border-stone-300 rounded focus:bg-white tabular-nums"
                  />
                </div>
              </div>
              <div className="flex justify-end pt-1">
                <button
                  type="button"
                  onClick={handleAggiungiParticella}
                  className="px-3 py-1 bg-stone-100 hover:bg-[#1E3F30] hover:text-white text-stone-700 text-xs font-semibold rounded transition-colors cursor-pointer flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Aggiungi particella</span>
                </button>
              </div>
            </div>
          </div>

          {/* Localizzazione e Coordinate per il Meteo */}
          <div className="bg-stone-50 rounded-xl p-4 border border-stone-200 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-stone-900 uppercase tracking-wider flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-[#1E3F30]" />
                Posizione geografica per meteo e trattabilità
              </span>
            </div>

            <div className="space-y-2">
              <div className="relative">
                <input
                  type="text"
                  placeholder="Cerca comune (es. Montalcino, Gaeta, Valdobbiadene, Barolo)..."
                  value={queryComune}
                  onChange={(e) => cercaComuneHandler(e.target.value)}
                  className="w-full h-10 px-3 text-xs bg-white border border-stone-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#1E3F30]"
                />
                {cercandoComune && (
                  <span className="absolute right-3 top-2.5 text-[11px] text-stone-400">Ricerca...</span>
                )}
                {risultatiComune.length > 0 && (
                  <div className="absolute top-11 left-0 right-0 z-50 bg-white border border-stone-300 rounded-lg shadow-lg divide-y divide-stone-100 max-h-40 overflow-y-auto">
                    {risultatiComune.map((r) => (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => applicaComune(r)}
                        className="w-full px-3 py-2 text-left text-xs hover:bg-stone-50 flex items-center justify-between cursor-pointer"
                      >
                        <span className="font-semibold text-stone-900">{r.nome}</span>
                        <span className="text-[11px] text-stone-500">
                          {r.regione} ({r.lat.toFixed(2)}, {r.lng.toFixed(2)})
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[11px] text-stone-600 block mb-0.5">Latitudine</label>
                  <input
                    type="number"
                    step="0.0001"
                    placeholder="es. 43.0562"
                    value={terrenoForm.lat !== undefined && terrenoForm.lat !== null && !isNaN(terrenoForm.lat) ? terrenoForm.lat : ''}
                    onChange={(e) => {
                      const val = e.target.value;
                      setTerrenoForm((prev) => ({ ...prev, lat: val === '' ? undefined : parseFloat(val) }));
                    }}
                    className="w-full h-9 px-2.5 text-xs bg-white border border-stone-300 rounded-lg tabular-nums"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-stone-600 block mb-0.5">Longitudine</label>
                  <input
                    type="number"
                    step="0.0001"
                    placeholder="es. 11.4891"
                    value={terrenoForm.lng !== undefined && terrenoForm.lng !== null && !isNaN(terrenoForm.lng) ? terrenoForm.lng : ''}
                    onChange={(e) => {
                      const val = e.target.value;
                      setTerrenoForm((prev) => ({ ...prev, lng: val === '' ? undefined : parseFloat(val) }));
                    }}
                    className="w-full h-9 px-2.5 text-xs bg-white border border-stone-300 rounded-lg tabular-nums"
                  />
                </div>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setModalMappaAperto(true)}
                  className="px-3 py-2 bg-white hover:bg-stone-100 border border-stone-300 rounded-lg text-xs font-semibold text-stone-700 flex items-center gap-1.5 cursor-pointer shadow-2xs"
                >
                  <MapIcon className="w-3.5 h-3.5 text-[#1E3F30]" />
                  <span>Scegli su Mappa</span>
                </button>

                <button
                  type="button"
                  onClick={rilevaGpsTerreno}
                  className="px-3 py-2 bg-white hover:bg-stone-100 border border-stone-300 rounded-lg text-xs font-semibold text-stone-700 flex items-center gap-1.5 cursor-pointer shadow-2xs"
                >
                  <MapPin className="w-3.5 h-3.5 text-[#1E3F30]" />
                  <span>GPS da smartphone</span>
                </button>
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-stone-200">
            <button
              type="button"
              onClick={() => setModalTerrenoAperto(false)}
              className="px-4 h-11 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-700 text-sm font-semibold cursor-pointer"
            >
              Annulla
            </button>
            <button
              type="button"
              onClick={handleSalvaTerreno}
              disabled={salvandoTerreno}
              className="px-5 h-11 rounded-lg bg-[#1E3F30] hover:bg-[#142A20] disabled:opacity-50 text-white text-sm font-bold shadow-xs cursor-pointer flex items-center gap-2"
            >
              {salvandoTerreno ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Salvataggio...</span>
                </>
              ) : (
                <span>Salva appezzamento</span>
              )}
            </button>
          </div>
        </div>
      </Modal>

      {/* ================= MODALE: MAPPA SELEZIONE COORDINATE ================= */}
      <MappaCoordinatePicker
        isOpen={modalMappaAperto}
        onClose={() => setModalMappaAperto(false)}
        latIniziale={terrenoForm.lat}
        lngIniziale={terrenoForm.lng}
        nomeTerreno={terrenoForm.nome}
        onConfermaCoordinate={(lat, lng) => {
          setTerrenoForm((prev) => ({
            ...prev,
            lat,
            lng,
          }));
          mostraToast({
            messaggio: `Coordinate impostate da mappa: ${lat.toFixed(4)}°N, ${lng.toFixed(4)}°E`,
            tipo: 'success',
          });
        }}
      />

      {/* ================= MODALE: REGISTRA RILIEVO GRADI BABO ================= */}
      <Modal
        isOpen={modalAnalisiAperto}
        onClose={() => setModalAnalisiAperto(false)}
        title="Registra Rilievo Gradi Babo (°Babo)"
        maxWidth="md"
      >
        <div className="space-y-4">
          <p className="text-xs text-stone-600 leading-relaxed">
            Inserisci i parametri misurati dal mostimetro Babo per l'appezzamento <strong>{terrenoAttivo?.nome}</strong> prima della vendemmia.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-stone-700 block mb-1">
                Data rilievo *
              </label>
              <input
                type="date"
                value={anData}
                onChange={(e) => setAnData(e.target.value)}
                className="w-full h-11 px-3 text-sm bg-stone-50 border border-stone-300 rounded-lg tabular-nums"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-stone-700 block mb-1">
                Gradi Babo (°Babo mostimetro) *
              </label>
              <input
                type="number"
                step="0.1"
                inputMode="decimal"
                value={anBabo || ''}
                onChange={(e) => setAnBabo(parseFloat(e.target.value) || 0)}
                className="w-full h-11 px-3 text-sm font-bold text-stone-900 bg-white border border-stone-300 rounded-lg tabular-nums"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-stone-700 block mb-1">
                Acidità totale (g/L acido tartarico)
              </label>
              <input
                type="number"
                step="0.1"
                inputMode="decimal"
                placeholder="es. 6.5"
                value={anAcidita !== null ? anAcidita : ''}
                onChange={(e) => setAnAcidita(e.target.value ? parseFloat(e.target.value) : null)}
                className="w-full h-11 px-3 text-sm bg-stone-50 border border-stone-300 rounded-lg tabular-nums"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-stone-700 block mb-1">
                pH del mosto
              </label>
              <input
                type="number"
                step="0.05"
                inputMode="decimal"
                placeholder="es. 3.25"
                value={anPH !== null ? anPH : ''}
                onChange={(e) => setAnPH(e.target.value ? parseFloat(e.target.value) : null)}
                className="w-full h-11 px-3 text-sm bg-stone-50 border border-stone-300 rounded-lg tabular-nums"
              />
            </div>
          </div>

          {/* Anteprima immediata di alcol e zuccheri */}
          <div className="bg-[#FFF1F2]/80 border border-[#FECDD3] rounded-xl p-3.5 flex items-center justify-between text-xs shadow-2xs">
            <div>
              <span className="text-stone-500 block text-[10px] uppercase font-bold tracking-wider">Gradi Babo</span>
              <strong className="text-base text-[#881337] tabular-nums font-extrabold">
                {anBabo || 0} °Babo
              </strong>
            </div>
            <div>
              <span className="text-stone-500 block text-[10px] uppercase font-bold tracking-wider">Alcol potenziale</span>
              <strong className="text-base text-stone-900 tabular-nums font-extrabold">
                {stimaAlcolDaBabo(anBabo)} % vol
              </strong>
            </div>
            <div>
              <span className="text-stone-500 block text-[10px] uppercase font-bold tracking-wider">Zuccheri stima</span>
              <strong className="text-base text-stone-900 tabular-nums font-extrabold">
                {(anBabo * 10).toFixed(0)} g/L
              </strong>
            </div>
          </div>

          <div className="flex flex-col-reverse sm:flex-row justify-end gap-2 pt-3 border-t border-stone-200">
            <button
              type="button"
              onClick={() => setModalAnalisiAperto(false)}
              className="w-full sm:w-auto px-4 h-11 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-semibold cursor-pointer text-center"
            >
              Annulla
            </button>
            <button
              type="button"
              onClick={handleSalvaAnalisiTerreno}
              disabled={salvandoAnalisi}
              className="w-full sm:w-auto px-6 h-12 sm:h-11 rounded-xl bg-[#881337] hover:bg-[#700f2d] disabled:opacity-50 text-white text-sm font-bold cursor-pointer shadow-md flex items-center justify-center gap-2 transition-transform active:scale-[0.98]"
            >
              {salvandoAnalisi ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Salvataggio in corso...</span>
                </>
              ) : (
                <>
                  <Check className="w-4 h-4" />
                  <span>Salva rilievo °Babo</span>
                </>
              )}
            </button>
          </div>
        </div>
      </Modal>

      {/* MODALE: NUOVO RILIEVO O SEGNALAZIONE */}
      <Modal
        isOpen={modalRilievoAperto}
        onClose={() => setModalRilievoAperto(false)}
        title={`Nuovo rilievo di campo - ${terrenoAttivo?.nome || 'Appezzamento'}`}
        maxWidth="lg"
      >
        <div className="space-y-4">
          {/* Selezione visiva tipologia rilievo (mobile-first a card tattili) */}
          <div>
            <label className="text-xs font-semibold text-stone-700 block mb-1.5">
              Tipologia di segnalazione / rilievo *
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {[
                { id: 'vite_secca', label: 'Vite/Pianta secca', icon: '🍂', desc: 'Da rimpiazzare' },
                { id: 'ceppo_malato', label: 'Ceppo malato', icon: '🌿', desc: 'Esca / Flavescenza' },
                { id: 'trappola', label: 'Trappola feromoni', icon: '🪤', desc: 'Conta catture' },
                { id: 'campione_drupe_grappoli', label: 'Grappoli / Drupe', icon: '🔍', desc: 'Controllo organi' },
                { id: 'punto_critico_gps', label: 'Punto critico GPS', icon: '📍', desc: 'Con coordinate' },
                { id: 'anomalia_generica', label: 'Altra anomalia', icon: '⚠️', desc: 'Segnalazione libera' },
              ].map((t) => {
                const sel = rilTipo === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setRilTipo(t.id as TipoRilievoCampo)}
                    className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between ${
                      sel
                        ? 'bg-[#1E3F30] border-[#1E3F30] text-white shadow-xs ring-1 ring-[#1E3F30]'
                        : 'bg-stone-50 hover:bg-stone-100 border-stone-200 text-stone-800'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-base">{t.icon}</span>
                      {sel && <Check className="w-3.5 h-3.5 text-white" />}
                    </div>
                    <div className="mt-1">
                      <div className="text-xs font-bold leading-tight">{t.label}</div>
                      <div className={`text-[10px] ${sel ? 'text-stone-200' : 'text-stone-500'}`}>{t.desc}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-stone-700 block mb-1.5">Data rilievo *</label>
              <input
                type="date"
                value={rilData}
                onChange={(e) => setRilData(e.target.value)}
                className="w-full h-11 px-3 text-sm bg-stone-50 border border-stone-300 rounded-xl tabular-nums font-semibold"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-stone-700 block mb-1.5">Priorità d'intervento</label>
              <div className="grid grid-cols-3 gap-1.5 h-11">
                <button
                  type="button"
                  onClick={() => setRilPriorita('bassa')}
                  className={`rounded-xl text-xs font-bold transition-all border cursor-pointer flex items-center justify-center gap-1 ${
                    rilPriorita === 'bassa'
                      ? 'bg-emerald-600 border-emerald-600 text-white shadow-xs'
                      : 'bg-stone-50 hover:bg-stone-100 border-stone-200 text-stone-700'
                  }`}
                >
                  <span className="w-2 h-2 rounded-full bg-emerald-400"></span>
                  <span>Bassa</span>
                </button>
                <button
                  type="button"
                  onClick={() => setRilPriorita('media')}
                  className={`rounded-xl text-xs font-bold transition-all border cursor-pointer flex items-center justify-center gap-1 ${
                    rilPriorita === 'media'
                      ? 'bg-amber-600 border-amber-600 text-white shadow-xs'
                      : 'bg-stone-50 hover:bg-stone-100 border-stone-200 text-stone-700'
                  }`}
                >
                  <span className="w-2 h-2 rounded-full bg-amber-400"></span>
                  <span>Media</span>
                </button>
                <button
                  type="button"
                  onClick={() => setRilPriorita('alta')}
                  className={`rounded-xl text-xs font-bold transition-all border cursor-pointer flex items-center justify-center gap-1 ${
                    rilPriorita === 'alta'
                      ? 'bg-rose-600 border-rose-600 text-white shadow-xs'
                      : 'bg-stone-50 hover:bg-stone-100 border-stone-200 text-stone-700'
                  }`}
                >
                  <span className="w-2 h-2 rounded-full bg-rose-400"></span>
                  <span>Alta</span>
                </button>
              </div>
            </div>
          </div>

          {/* Campi specifici per trappola */}
          {rilTipo === 'trappola' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 bg-stone-50 border border-stone-200 rounded-xl">
              <div>
                <label className="text-xs font-semibold text-stone-700 block mb-1">Avversità bersaglio</label>
                <select
                  value={rilAvversitaId}
                  onChange={(e) => setRilAvversitaId(e.target.value)}
                  className="w-full h-11 px-3 text-sm bg-white border border-stone-300 rounded-xl font-semibold"
                >
                  <option value="">Monitoraggio generico</option>
                  {avversitaList.map((a) => (
                    <option key={a.id} value={a.id}>{a.nome}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold text-stone-700 block mb-1">Catture contate</label>
                <input
                  type="number"
                  min="0"
                  inputMode="numeric"
                  value={rilCatture}
                  onChange={(e) => setRilCatture(parseInt(e.target.value) || 0)}
                  className="w-full h-11 px-3 text-sm bg-white border border-stone-300 rounded-xl tabular-nums font-bold"
                />
              </div>
            </div>
          )}

          {/* Campi specifici per campionamento grappoli/drupe */}
          {rilTipo === 'campione_drupe_grappoli' && (
            <div className="p-3.5 bg-stone-50 border border-stone-200 rounded-xl space-y-2.5">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-stone-700 block mb-1">Organi campionati</label>
                  <input
                    type="number"
                    min="1"
                    inputMode="numeric"
                    value={rilTotale}
                    onChange={(e) => setRilTotale(parseInt(e.target.value) || 0)}
                    className="w-full h-11 px-3 text-sm bg-white border border-stone-300 rounded-xl tabular-nums font-bold"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-stone-700 block mb-1">Organi colpiti/attaccati</label>
                  <input
                    type="number"
                    min="0"
                    inputMode="numeric"
                    value={rilColpiti}
                    onChange={(e) => setRilColpiti(parseInt(e.target.value) || 0)}
                    className="w-full h-11 px-3 text-sm bg-white border border-stone-300 rounded-xl tabular-nums font-bold text-rose-700"
                  />
                </div>
              </div>
              {rilTotale > 0 && (
                <div className="text-xs font-semibold text-stone-700 bg-white p-2 rounded-lg border border-stone-200 flex items-center justify-between">
                  <span>Incidenza di attacco:</span>
                  <span className={`font-bold ${((rilColpiti / rilTotale) * 100) > 10 ? 'text-rose-700' : 'text-stone-900'}`}>
                    {((rilColpiti / rilTotale) * 100).toFixed(1)}% ({rilColpiti} su {rilTotale})
                  </span>
                </div>
              )}
            </div>
          )}

          {/* Note / Descrizione (filare, ceppo, sintomi) */}
          <div>
            <label className="text-xs font-semibold text-stone-700 block mb-1">
              Note operative, filare o ceppo specifico *
            </label>
            <textarea
              rows={3}
              placeholder="es. Filare 4 ceppo 18: tralci completamente secchi, da marcare e rimpiazzare a riposo vegetativo..."
              value={rilNote}
              onChange={(e) => setRilNote(e.target.value)}
              className="w-full p-3 text-sm bg-stone-50 border border-stone-300 rounded-xl focus:bg-white focus:ring-1 focus:ring-[#1E3F30]"
            />
          </div>

          {/* Geolocalizzazione GPS per la segnalazione */}
          <div className="p-3.5 bg-stone-50 rounded-xl border border-stone-200 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-stone-800 flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-[#1E3F30]" />
                Geolocalizzazione GPS in campo
              </span>
              {rilLat && rilLng && (
                <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full flex items-center gap-1">
                  <Check className="w-3 h-3" />
                  Acquisito
                </span>
              )}
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2">
              <div className="text-xs text-stone-600 font-mono bg-white p-2.5 rounded-xl border border-stone-200 flex-1">
                {rilLat && rilLng ? (
                  <span className="font-semibold text-stone-900">
                    {rilLat.toFixed(6)}°N, {rilLng.toFixed(6)}°E
                  </span>
                ) : (
                  <span className="text-stone-400 font-sans text-xs">
                    Nessuna posizione rilevata. Tocca per geolocalizzare la pianta.
                  </span>
                )}
              </div>

              <button
                type="button"
                onClick={handleAcquisisciGpsRilievo}
                disabled={rilevandoGps}
                className="h-11 px-4 rounded-xl bg-white hover:bg-stone-100 border border-stone-300 text-stone-800 text-xs font-bold flex items-center justify-center gap-2 cursor-pointer shadow-2xs shrink-0 active:scale-[0.98]"
              >
                {rilevandoGps ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-[#1E3F30]" />
                    <span>Rilevamento in corso...</span>
                  </>
                ) : (
                  <>
                    <MapPin className="w-3.5 h-3.5 text-[#1E3F30]" />
                    <span>{rilLat ? 'Aggiorna GPS' : 'Rileva GPS ora'}</span>
                  </>
                )}
              </button>
            </div>
          </div>

          <div className="flex flex-col-reverse sm:flex-row justify-end gap-2 pt-3 border-t border-stone-200">
            <button
              type="button"
              onClick={() => setModalRilievoAperto(false)}
              className="w-full sm:w-auto px-4 h-11 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-semibold cursor-pointer text-center"
            >
              Annulla
            </button>
            <button
              type="button"
              onClick={handleSalvaRilievo}
              disabled={salvandoRilievo}
              className="w-full sm:w-auto px-6 h-12 sm:h-11 rounded-xl bg-[#1E3F30] hover:bg-[#142A20] disabled:opacity-50 text-white text-sm font-bold cursor-pointer shadow-md flex items-center justify-center gap-2 transition-transform active:scale-[0.98]"
            >
              {salvandoRilievo ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Salvataggio...</span>
                </>
              ) : (
                <>
                  <Check className="w-4 h-4" />
                  <span>Salva segnalazione</span>
                </>
              )}
            </button>
          </div>
        </div>
      </Modal>

      {/* Dialogo conferma archiviazione terreno */}
      <ConfirmDialog
        isOpen={dialogEliminaAperto}
        onClose={() => setDialogEliminaAperto(false)}
        onConfirm={handleEliminaTerreno}
        titolo="Archivia appezzamento"
        messaggio={`Vuoi archiviare l'appezzamento "${terrenoAttivo?.nome}"? Lo storico dei trattamenti e delle lavorazioni passate rimarrà intatto.`}
        testoConferma="Archivia"
        variante="danger"
      />

      {/* Dialogo conferma eliminazione rilievo */}
      <ConfirmDialog
        isOpen={Boolean(rilievoDaEliminareId)}
        onClose={() => setRilievoDaEliminareId(null)}
        onConfirm={() => {
          if (rilievoDaEliminareId) return handleEliminaRilievo(rilievoDaEliminareId);
        }}
        titolo="Elimina rilievo di campo"
        messaggio="Vuoi eliminare definitivamente questo rilievo dal registro?"
        testoConferma="Elimina"
        variante="danger"
      />

      {/* Dialogo conferma eliminazione analisi babo */}
      <ConfirmDialog
        isOpen={Boolean(analisiDaEliminareId)}
        onClose={() => setAnalisiDaEliminareId(null)}
        onConfirm={() => {
          if (analisiDaEliminareId) return handleEliminaAnalisi(analisiDaEliminareId);
        }}
        titolo="Elimina campionamento °Babo"
        messaggio="Vuoi eliminare questa lettura di maturazione? La curva della vendemmia verrà ricalcolata."
        testoConferma="Elimina"
        variante="danger"
      />

      {/* VISTA A SCHERMO INTERO: PROGETTISTA IMPIANTO MOBILE-FIRST */}
      {modalProgettistaAperto && (
        <Suspense
          fallback={
            <div className="fixed inset-0 z-50 bg-[#F5F4EF] flex items-center justify-center gap-2 text-sm font-bold text-[#1E3F30]">
              <Loader2 className="w-5 h-5 animate-spin" />
              <span>Caricamento Progettista CAD...</span>
            </div>
          }
        >
          <ProgettistaImpiantoView
            terrenoNome={terrenoAttivo?.nome}
            colturaIniziale={terrenoAttivo?.colturaId}
            materialiCatalogo={materialiCatalogo}
            aziendaNome={aziendaNome}
            latIniziale={terrenoAttivo?.lat || 40.85}
            lngIniziale={terrenoAttivo?.lng || 14.26}
            progettoIniziale={terrenoAttivo?.progettoImpianto}
            onSalvaProgetto={handleSalvaProgettoDaCad}
            onChiudi={handleChiudiProgettista}
          />
        </Suspense>
      )}

      {/* MODALE: AGGIUNGI SPESA / MATERIALE SUL TERRENO */}
      <Modal
        isOpen={modalNuovaSpesaAperto}
        onClose={() => setModalNuovaSpesaAperto(false)}
        title={`Registra Spesa o Materiale — ${terrenoAttivo?.nome || ''}`}
        maxWidth="md"
      >
        <div className="space-y-4 text-xs">
          {materialiCatalogo.length > 0 && (
            <div className="p-2.5 bg-emerald-50/70 border border-emerald-200 rounded-lg space-y-1">
              <label className="font-bold text-[#244235] block">Compila dal Listino Materiali (facoltativo)</label>
              <select
                defaultValue=""
                onChange={(e) => {
                  const mat = materialiCatalogo.find((m) => m.id === e.target.value);
                  if (!mat) return;
                  const catMap: Record<string, CategoriaSpesaTerreno> = {
                    piante_vivaio: 'piante_vivaio',
                    palificazione: 'palificazione_struttura',
                    fili_ancoraggi: 'palificazione_struttura',
                    legatura_tutori: 'legatura_accessori',
                    irrigazione: 'irrigazione',
                    reti_protezione: 'impianto_nuovo',
                    fitosanitari_concimi: 'fitosanitari_concimi',
                    carburante: 'carburante_ricambi',
                    altro: 'altro',
                  };
                  const qty = spesaForm.quantita > 0 ? spesaForm.quantita : 1;
                  setSpesaForm((prev) => ({
                    ...prev,
                    categoria: catMap[mat.categoria] || 'altro',
                    descrizione: mat.nome,
                    unita: mat.unita,
                    fornitore: mat.fornitorePreferito || prev.fornitore,
                    costoTotaleEuro: Number((qty * mat.costoUnitarioEuro).toFixed(2)),
                  }));
                }}
                className="w-full h-9 px-2.5 bg-white border border-emerald-300 rounded-md text-xs font-semibold text-stone-800"
              >
                <option value="">-- Seleziona materiale dal catalogo aziendale --</option>
                {materialiCatalogo.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.nome} (€ {m.costoUnitarioEuro.toFixed(2)}/{m.unita})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="font-bold text-stone-700 block mb-1">Categoria Spesa *</label>
            <select
              value={spesaForm.categoria}
              onChange={(e) => setSpesaForm({ ...spesaForm, categoria: e.target.value as CategoriaSpesaTerreno })}
              className="w-full h-10 px-3 bg-stone-50 border border-stone-300 rounded-lg font-semibold text-stone-800"
            >
              <option value="palificazione_struttura">Pali, Fili, Ancore & Tendifilo</option>
              <option value="legatura_accessori">Corde, Tubetto, Ganci & Tutori</option>
              <option value="piante_vivaio">Barbatelle / Piantine / Vivaio</option>
              <option value="fitosanitari_concimi">Concimi, Ammendanti & Difesa extra</option>
              <option value="irrigazione">Ala Gocciolante & Raccordi Irrigazione</option>
              <option value="carburante_ricambi">Carburante, Ricambi & Manutenzioni</option>
              <option value="impianto_nuovo">Impianto Nuovo / Reti / Lavori</option>
              <option value="altro">Altra spesa / Forfait</option>
            </select>
          </div>

          <div>
            <label className="font-bold text-stone-700 block mb-1">Descrizione Materiale / Spesa *</label>
            <input
              type="text"
              placeholder="es. 100 pali castagno 2.50m punta bruciata"
              value={spesaForm.descrizione}
              onChange={(e) => setSpesaForm({ ...spesaForm, descrizione: e.target.value })}
              className="w-full h-10 px-3 bg-stone-50 border border-stone-300 rounded-lg text-stone-900 font-semibold"
            />
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="font-bold text-stone-700 block mb-1">Quantità</label>
              <input
                type="number"
                step="0.1"
                min="0"
                value={spesaForm.quantita}
                onChange={(e) => setSpesaForm({ ...spesaForm, quantita: parseFloat(e.target.value) || 0 })}
                className="w-full h-10 px-3 bg-stone-50 border border-stone-300 rounded-lg font-bold"
              />
            </div>

            <div>
              <label className="font-bold text-stone-700 block mb-1">Unità</label>
              <select
                value={spesaForm.unita}
                onChange={(e) => setSpesaForm({ ...spesaForm, unita: e.target.value as UnitaMateriale })}
                className="w-full h-10 px-2 bg-stone-50 border border-stone-300 rounded-lg font-semibold"
              >
                <option value="pz">pz (pezzi)</option>
                <option value="m">m (metri)</option>
                <option value="mq">mq (metri quadri)</option>
                <option value="kg">kg</option>
                <option value="rotoli">rotoli</option>
                <option value="sacchi">sacchi</option>
                <option value="L">litri</option>
                <option value="forfait">forfait</option>
              </select>
            </div>

            <div>
              <label className="font-bold text-stone-700 block mb-1">Costo Totale (€) *</label>
              <input
                type="number"
                step="0.5"
                min="0"
                value={spesaForm.costoTotaleEuro}
                onChange={(e) => setSpesaForm({ ...spesaForm, costoTotaleEuro: parseFloat(e.target.value) || 0 })}
                className="w-full h-10 px-3 bg-stone-50 border border-stone-300 rounded-lg font-bold text-stone-900 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="font-bold text-stone-700 block mb-1">Data acquisto</label>
              <input
                type="date"
                value={spesaForm.data}
                onChange={(e) => setSpesaForm({ ...spesaForm, data: e.target.value })}
                className="w-full h-10 px-3 bg-stone-50 border border-stone-300 rounded-lg font-semibold text-xs"
              />
            </div>

            <div>
              <label className="font-bold text-stone-700 block mb-1">Fornitore (facoltativo)</label>
              <input
                type="text"
                placeholder="es. Consorzio Agrario"
                value={spesaForm.fornitore || ''}
                onChange={(e) => setSpesaForm({ ...spesaForm, fornitore: e.target.value })}
                className="w-full h-10 px-3 bg-stone-50 border border-stone-300 rounded-lg"
              />
            </div>
          </div>

          {/* Opzione Riparto Multi-Terreno per Ettaro */}
          <div className="p-3 bg-stone-50 rounded-xl border border-stone-200 space-y-2">
            <label className="flex items-center gap-2 cursor-pointer font-bold text-stone-800">
              <input
                type="checkbox"
                checked={spesaForm.dividiSuAltriTerreni}
                onChange={(e) => setSpesaForm({ ...spesaForm, dividiSuAltriTerreni: e.target.checked })}
                className="w-4 h-4 rounded text-[#244235] accent-[#244235]"
              />
              <span>Dividi spesa su più terreni (proporzionale ad ettari)</span>
            </label>

            {spesaForm.dividiSuAltriTerreni && (
              <div className="pt-2 border-t border-stone-200 space-y-1">
                <span className="text-[11px] text-stone-500 block">Seleziona i terreni con cui condividere la spesa:</span>
                <div className="grid grid-cols-2 gap-1.5 max-h-32 overflow-y-auto">
                  {terreni
                    .filter((t) => t.id !== terrenoAttivo?.id)
                    .map((t) => (
                      <label key={t.id} className="flex items-center gap-1.5 text-stone-700 text-[11px] p-1.5 bg-white rounded border border-stone-200">
                        <input
                          type="checkbox"
                          checked={spesaForm.altriTerreniIds.includes(t.id)}
                          onChange={(e) => {
                            const cur = spesaForm.altriTerreniIds;
                            setSpesaForm({
                              ...spesaForm,
                              altriTerreniIds: e.target.checked ? [...cur, t.id] : cur.filter((id) => id !== t.id)
                            });
                          }}
                          className="accent-[#244235]"
                        />
                        <span className="truncate">{t.nome} ({t.superficieHa} ha)</span>
                      </label>
                    ))}
                </div>
              </div>
            )}
          </div>

          <div className="pt-2 flex justify-end gap-2 border-t border-stone-200">
            <button
              type="button"
              onClick={() => setModalNuovaSpesaAperto(false)}
              className="px-4 py-2.5 rounded-lg border border-stone-300 hover:bg-stone-100 font-semibold text-stone-700 cursor-pointer"
            >
              Annulla
            </button>
            <button
              type="button"
              onClick={handleSalvaNuovaSpesa}
              className="px-5 py-2.5 rounded-lg bg-[#244235] hover:bg-[#1B3328] text-white font-bold flex items-center gap-1.5 cursor-pointer shadow-xs"
            >
              <Check className="w-4 h-4" />
              <span>Salva Spesa</span>
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
