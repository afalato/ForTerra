// SPDX-License-Identifier: AGPL-3.0-or-later
import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { format, subDays, addDays, parseISO } from 'date-fns';
import {
  MapPin,
  Check,
  Users,
  ShieldAlert,
  Calculator,
  Copy,
  Plus,
  X,
  Wrench,
  RotateCcw,
  Loader2
} from 'lucide-react';
import { db } from '../db/schema';
import {
  salvaLavoroCompleto,
  salvaTrattamentoCompleto,
  salvaRaccolto,
  getLavoroPersone,
  getOrCreateCampagna
} from '../db/queries';
import { tracciaEventoAnonimo } from '../utils/telemetry';
import {
  Terreno,
  Squadra,
  QuotaGiornata,
  Lavoro,
  Trattamento,
  Raccolto,
  DestinazioneRaccolto
} from '../domain/types';
import { trovaVocePrezziario, calcolaValoreDaPrezziario } from '../domain/prezziario';
import { calcolaMiscelaBotte, verificaTempoDiCarenza } from '../domain/sicurezzaAgronomica';
import { trovaTerrenoPiuVicino } from '../domain/meteoAgronomico';
import { baboToBrix, stimaAlcolDaBabo, calcolaResaFrantoio, classificaQualitaOlio } from '../domain/raccolti';
import { stimaCarburanteOperazione } from '../domain/carburante';
import { SegmentedTabs } from '../components/SegmentedTabs';
import { Badge } from '../components/Badge';
import { useToast } from '../components/toastContext';
import { generaId } from '../utils/id';
import { EMPTY_ARRAY } from '../utils/empty';

type TabRegistra = 'lavoro' | 'trattamento' | 'raccolto';

interface PersonaSelezionataState {
  personaId: string;
  quotaGiornata: QuotaGiornata;
  attivitaId?: string;
  strumentoId?: string;
}

export const Registra: React.FC<{
  initialParams?: any;
  onRegistrato?: () => void;
}> = ({ initialParams, onRegistrato }) => {
  const { mostraToast } = useToast();
  const [tabAttivo, setTabAttivo] = useState<TabRegistra>('lavoro');

  // Dati da Dexie (EMPTY_ARRAY garantisce identità referenziale stabile)
  const terreni = useLiveQuery(() => db.terreni.filter((t) => !t.deletedAt).toArray(), []) ?? EMPTY_ARRAY;
  const proprietari = useLiveQuery(() => db.proprietari.filter((p) => !p.deletedAt).toArray(), []) ?? EMPTY_ARRAY;
  const persone = useLiveQuery(() => db.persone.filter((p) => !p.deletedAt).toArray(), []) ?? EMPTY_ARRAY;
  const squadre = useLiveQuery(() => db.squadre.filter((s) => !s.deletedAt).toArray(), []) ?? EMPTY_ARRAY;
  const attivitaList = useLiveQuery(() => db.attivita.toArray(), []) ?? EMPTY_ARRAY;
  const strumentiList = useLiveQuery(() => db.strumenti.toArray(), []) ?? EMPTY_ARRAY;
  const prezziarioList = useLiveQuery(() => db.prezziario.toArray(), []) ?? EMPTY_ARRAY;
  const prodottiList = useLiveQuery(() => db.prodotti.filter((p) => !p.revocatoUE).toArray(), []) ?? EMPTY_ARRAY;
  const magazzinoList = useLiveQuery(() => db.magazzino.filter((m) => !m.deletedAt).toArray(), []) ?? EMPTY_ARRAY;
  const avversitaList = useLiveQuery(() => db.avversita.toArray(), []) ?? EMPTY_ARRAY;
  const trattamentiEsistenti = useLiveQuery(() => db.trattamenti.filter((t) => !t.deletedAt).toArray(), []) ?? EMPTY_ARRAY;
  const coltureList = useLiveQuery(() => db.colture.toArray(), []) ?? EMPTY_ARRAY;
  const impostazioniList = useLiveQuery(() => db.impostazioni.toArray(), []) ?? EMPTY_ARRAY;

  const proprietariMap = useMemo(() => new Map(proprietari.map((p) => [p.id, p])), [proprietari]);
  const terreniMap = useMemo(() => new Map(terreni.map((t) => [t.id, t])), [terreni]);
  const personeMap = useMemo(() => new Map(persone.map((p) => [p.id, p])), [persone]);
  const attivitaMap = useMemo(() => new Map(attivitaList.map((a) => [a.id, a])), [attivitaList]);
  const strumentiMap = useMemo(() => new Map(strumentiList.map((s) => [s.id, s])), [strumentiList]);
  const coltureMap = useMemo(() => new Map(coltureList.map((c) => [c.id, c])), [coltureList]);

  const prezzoCarburanteEuroLitro = useMemo(() => {
    const raw = impostazioniList.find((i) => i.chiave === 'prezzoCarburanteAgricoloEuroLitro')?.valore;
    if (typeof raw === 'number' && Number.isFinite(raw) && raw > 0) return raw;
    const n = typeof raw === 'string' ? parseFloat(raw.replace(',', '.')) : NaN;
    return Number.isFinite(n) && n > 0 ? n : 1.0;
  }, [impostazioniList]);

  // Ultimo lavoro registrato
  const ultimiLavori = useLiveQuery(() => db.lavori.filter((l) => !l.deletedAt).reverse().sortBy('data'), []) ?? EMPTY_ARRAY;
  const ultimoLavoro = ultimiLavori[0] as Lavoro | undefined;

  const [oggiDate] = useState(() => new Date());
  const oggiStr = format(oggiDate, 'yyyy-MM-dd');
  const ieriStr = format(subDays(oggiDate, 1), 'yyyy-MM-dd');

  // ================= GPS POSIZIONE VICINA =================
  const [terrenoPiuVicinoId, setTerrenoPiuVicinoId] = useState<string | null>(null);

  useEffect(() => {
    if (navigator.geolocation && terreni.length > 0) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const match = trovaTerrenoPiuVicino(pos.coords.latitude, pos.coords.longitude, terreni, 350);
          if (match) {
            setTerrenoPiuVicinoId(match.terreno.id);
          }
        },
        () => {},
        { timeout: 5000, enableHighAccuracy: false }
      );
    }
  }, [terreni]);

  // ================= FORM 1: LAVORO =================
  const [dataLavoro, setDataLavoro] = useState(oggiStr);
  const [filtroAmbitoLavoro, setFiltroAmbitoLavoro] = useState<'proprio' | 'terzi'>('proprio');
  const [terrenoLavoroId, setTerrenoLavoroId] = useState<string>('');
  const [squadraSelezionataId, setSquadraSelezionataId] = useState<string | null>(null);
  const [personeLavoro, setPersoneLavoro] = useState<PersonaSelezionataState[]>([]);
  const [attivitaLavoroId, setAttivitaLavoroId] = useState<string>('');
  const [strumentoLavoroId, setStrumentoLavoroId] = useState<string>('');
  const [superficieLavorataHa, setSuperficieLavorataHa] = useState<number>(0);
  const [prezzoManuale, setPrezzoManuale] = useState<string>('');
  const [isPrezzoManuale, setIsPrezzoManuale] = useState<boolean>(false);
  const [noteLavoro, setNoteLavoro] = useState('');
  const [salvandoLavoro, setSalvandoLavoro] = useState(false);

  // Preselezione terreno se vicino o primo disponibile
  useEffect(() => {
    if (!terrenoLavoroId && terreni.length > 0) {
      if (terrenoPiuVicinoId) {
        queueMicrotask(() => setTerrenoLavoroId(terrenoPiuVicinoId));
      } else {
        const idProprietarioIo = proprietari.find((p) => p.tipo === 'io')?.id;
        const primo = terreni.find((t) => t.proprietarioId === idProprietarioIo) || terreni[0];
        if (primo) queueMicrotask(() => setTerrenoLavoroId(primo.id));
      }
    }
  }, [terreni, terrenoPiuVicinoId, terrenoLavoroId, proprietari]);

  // Seleziona prima persona di default se vuoto
  useEffect(() => {
    if (personeLavoro.length === 0 && persone.length > 0) {
      const defaultAttId = attivitaLavoroId || (attivitaList[0]?.id ?? 'potatura_secca');
      const attObj = attivitaList.find((a) => a.id === defaultAttId);
      const defaultStrumId = strumentoLavoroId || attObj?.strumentiSuggeriti?.[0] || strumentiList[0]?.id || '';
      const firstId = persone[0].id;
      queueMicrotask(() =>
        setPersoneLavoro([
          {
            personaId: firstId,
            quotaGiornata: 1,
            attivitaId: defaultAttId,
            strumentoId: defaultStrumId,
          },
        ])
      );
    }
  }, [persone, personeLavoro.length, attivitaList, strumentiList, attivitaLavoroId, strumentoLavoroId]);

  // Seleziona prima attività di default
  useEffect(() => {
    if (!attivitaLavoroId && attivitaList.length > 0) {
      const att = attivitaList.find((a) => a.id === 'potatura_secca') || attivitaList[0];
      queueMicrotask(() => {
        setAttivitaLavoroId(att.id);
        if (att.strumentiSuggeriti?.[0]) {
          setStrumentoLavoroId(att.strumentiSuggeriti[0]);
        }
      });
    }
  }, [attivitaList, attivitaLavoroId]);

  // Caricamento parametri iniziali da navigazione (es. da Cruscotto "Registra oggi")
  useEffect(() => {
    if (!initialParams) return;
    queueMicrotask(() => {
      if (initialParams.tab) {
        setTabAttivo(initialParams.tab);
      }
      if (initialParams.terrenoId) {
        setTerrenoLavoroId(initialParams.terrenoId);
        const terr = terreni.find((t) => t.id === initialParams.terrenoId);
        if (terr) {
          setSuperficieLavorataHa(terr.superficieHa);
          const prop = proprietariMap.get(terr.proprietarioId);
          if (prop) {
            setFiltroAmbitoLavoro(prop.tipo === 'terzo' ? 'terzi' : 'proprio');
          }
        }
      }
      if (initialParams.attivitaId) {
        setAttivitaLavoroId(initialParams.attivitaId);
      }
      if (initialParams.strumentoId) {
        setStrumentoLavoroId(initialParams.strumentoId);
      }
      if (initialParams.squadraId) {
        setSquadraSelezionataId(initialParams.squadraId);
      }
      if (initialParams.note) {
        setNoteLavoro(initialParams.note);
      }
      if (Array.isArray(initialParams.personaIds) && initialParams.personaIds.length > 0) {
        const q = (initialParams.quota as QuotaGiornata) || 1;
        setPersoneLavoro(
          initialParams.personaIds.map((pId: string) => ({
            personaId: pId,
            quotaGiornata: q,
          }))
        );
      } else if (initialParams.quota) {
        setPersoneLavoro((prev) =>
          prev.map((p) => ({ ...p, quotaGiornata: initialParams.quota }))
        );
      }
    });
  }, [initialParams, terreni, proprietariMap]);

  // Aggiorna superficie quando cambia l'appezzamento selezionato
  const terrenoLavoro = useMemo(() => terreni.find((t) => t.id === terrenoLavoroId), [terreni, terrenoLavoroId]);
  const prevTerrenoLavoroIdRef = useRef<string>('');
  useEffect(() => {
    if (terrenoLavoro && prevTerrenoLavoroIdRef.current !== terrenoLavoro.id) {
      prevTerrenoLavoroIdRef.current = terrenoLavoro.id;
      const nuovaSup = terrenoLavoro.superficieHa;
      queueMicrotask(() => setSuperficieLavorataHa(nuovaSup));
    }
  }, [terrenoLavoro]);

  const handleSelezionaTerrenoLavoro = (t: Terreno) => {
    setTerrenoLavoroId(t.id);
    setSuperficieLavorataHa(t.superficieHa);
  };

  const handleCambiaAmbitoLavoro = (ambito: 'proprio' | 'terzi') => {
    setFiltroAmbitoLavoro(ambito);
    const ioId = proprietari.find((p) => p.tipo === 'io')?.id;
    const candidati = terreni.filter((t) =>
      ambito === 'proprio' ? t.proprietarioId === ioId : t.proprietarioId !== ioId
    );
    if (!candidati.some((t) => t.id === terrenoLavoroId)) {
      const primo = candidati[0];
      setTerrenoLavoroId(primo?.id || '');
      setSuperficieLavorataHa(primo?.superficieHa || 0);
    }
  };

  // Terreni filtrati per ambito (proprio / terzi)
  const terreniFiltratiLavoro = useMemo(() => {
    const ioId = proprietari.find((p) => p.tipo === 'io')?.id;
    return terreni.filter((t) => {
      const isProprio = t.proprietarioId === ioId;
      return filtroAmbitoLavoro === 'proprio' ? isProprio : !isProprio;
    });
  }, [terreni, proprietari, filtroAmbitoLavoro]);

  // Collaboratori registrati ma non ancora presenti nella giornata
  const personeNonAttive = useMemo(() => {
    const idsAttivi = new Set(personeLavoro.map((pl) => pl.personaId));
    return persone.filter((p) => !idsAttivi.has(p.id));
  }, [persone, personeLavoro]);

  // Selezione squadra 1-tap
  const applicaSquadra = (sq: Squadra) => {
    setSquadraSelezionataId(sq.id);
    const defaultAttId = attivitaLavoroId || (attivitaList[0]?.id ?? 'potatura_secca');
    const attObj = attivitaList.find((a) => a.id === defaultAttId);
    const defaultStrumId = strumentoLavoroId || attObj?.strumentiSuggeriti?.[0] || strumentiList[0]?.id || '';

    const nuovePersone: PersonaSelezionataState[] = sq.personaIds.map((pId) => ({
      personaId: pId,
      quotaGiornata: 1,
      attivitaId: defaultAttId,
      strumentoId: defaultStrumId,
    }));
    setPersoneLavoro(nuovePersone);
    mostraToast({
      messaggio: `Squadra "${sq.nome}" selezionata (${sq.personaIds.length} persone)`,
      tipo: 'info',
    });
  };

  const togglePersonaLavoro = (personaId: string) => {
    setSquadraSelezionataId(null);
    setPersoneLavoro((prev) => {
      const index = prev.findIndex((p) => p.personaId === personaId);
      if (index !== -1) {
        if (prev.length === 1) {
          mostraToast({ messaggio: 'È necessario mantenere almeno un operatore', tipo: 'warning' });
          return prev;
        }
        return prev.filter((p) => p.personaId !== personaId);
      } else {
        const ultimo = prev[prev.length - 1];
        const defaultAttId = ultimo?.attivitaId || attivitaLavoroId || (attivitaList[0]?.id ?? 'potatura_secca');
        const attObj = attivitaList.find((a) => a.id === defaultAttId);
        const defaultStrumId = ultimo?.strumentoId || strumentoLavoroId || attObj?.strumentiSuggeriti?.[0] || strumentiList[0]?.id || '';

        return [
          ...prev,
          {
            personaId,
            quotaGiornata: 1,
            attivitaId: defaultAttId,
            strumentoId: defaultStrumId,
          },
        ];
      }
    });
  };

  const setQuotaPersona = (personaId: string, quota: QuotaGiornata) => {
    setPersoneLavoro((prev) =>
      prev.map((p) => (p.personaId === personaId ? { ...p, quotaGiornata: quota } : p))
    );
  };

  // Filtro strumenti possibili in base al prezziario per una determinata attività
  const getStrumentiPerAttivita = (attId: string, colturaId?: string) => {
    if (!attId) return strumentiList;

    // Filtra voci di prezziario corrispondenti all'attività
    const voci = prezziarioList.filter((v) => {
      if (v.attivitaId !== attId) return false;
      if (colturaId && v.colturaId !== '*' && v.colturaId !== colturaId) return false;
      return true;
    });

    const strumIds = new Set(voci.map((v) => v.strumentoId));

    // Se nessuna voce specifica per la coltura corrente, prova tutte le voci dell'attività nel prezziario
    if (strumIds.size === 0) {
      prezziarioList.filter((v) => v.attivitaId === attId).forEach((v) => strumIds.add(v.strumentoId));
    }

    // Se l'attività non ha ancora voci di prezziario, usa gli strumenti suggeriti dall'anagrafica attività
    if (strumIds.size === 0) {
      const att = attivitaList.find((a) => a.id === attId);
      if (att?.strumentiSuggeriti && att.strumentiSuggeriti.length > 0) {
        att.strumentiSuggeriti.forEach((id) => strumIds.add(id));
      }
    }

    if (strumIds.size === 0) {
      return strumentiList;
    }

    const filtrati = strumentiList.filter((s) => strumIds.has(s.id));
    return filtrati.length > 0 ? filtrati : strumentiList;
  };

  const setAttivitaPersona = (personaId: string, attId: string) => {
    const strumentiValidi = getStrumentiPerAttivita(attId, terrenoLavoro?.colturaId);
    const primoValidoId = strumentiValidi[0]?.id || '';

    setPersoneLavoro((prev) =>
      prev.map((p) => {
        if (p.personaId !== personaId) return p;
        const strumValido = strumentiValidi.some((s) => s.id === p.strumentoId)
          ? p.strumentoId
          : primoValidoId;

        return {
          ...p,
          attivitaId: attId,
          strumentoId: strumValido,
        };
      })
    );
  };

  const setStrumentoPersona = (personaId: string, strumId: string) => {
    setPersoneLavoro((prev) =>
      prev.map((p) => {
        if (p.personaId !== personaId) return p;
        return {
          ...p,
          strumentoId: strumId,
        };
      })
    );
  };

  const copiaDalPrecedente = (index: number) => {
    if (index <= 0 || index >= personeLavoro.length) return;
    const precedente = personeLavoro[index - 1];
    const target = personeLavoro[index];
    const nomePrecedente = personeMap.get(precedente.personaId)?.nome || 'precedente';
    const nomeTarget = personeMap.get(target.personaId)?.nome || 'operatore';

    const attId = precedente.attivitaId || attivitaLavoroId || (attivitaList[0]?.id ?? 'potatura_secca');
    const strumId = precedente.strumentoId || strumentoLavoroId || (strumentiList[0]?.id ?? '');

    setPersoneLavoro((prev) =>
      prev.map((p, i) => {
        if (i !== index) return p;
        return {
          ...p,
          attivitaId: attId,
          strumentoId: strumId,
        };
      })
    );

    const attNome = attivitaMap.get(attId)?.nome || attId;
    const strumNome = strumentiMap.get(strumId)?.nome || strumId;
    mostraToast({
      messaggio: `Copiato su ${nomeTarget}: ${attNome} (${strumNome}) da ${nomePrecedente}`,
      tipo: 'info',
    });
  };

  const applicaATutti = (indexSorgente: number = 0) => {
    if (personeLavoro.length <= 1) return;
    const sorgente = personeLavoro[indexSorgente];
    if (!sorgente) return;
    const attId = sorgente.attivitaId || attivitaLavoroId || (attivitaList[0]?.id ?? 'potatura_secca');
    const strumId = sorgente.strumentoId || strumentoLavoroId || (strumentiList[0]?.id ?? '');

    setPersoneLavoro((prev) =>
      prev.map((p) => ({
        ...p,
        attivitaId: attId,
        strumentoId: strumId,
      }))
    );

    const attNome = attivitaMap.get(attId)?.nome || attId;
    const strumNome = strumentiMap.get(strumId)?.nome || strumId;
    mostraToast({
      messaggio: `Applicato a tutta la squadra: ${attNome} (${strumNome})`,
      tipo: 'success',
    });
  };

  // Caricamento rapido parametri dell'ultimo lavoro registrato
  const handleRipetiUltimoLavoro = async () => {
    if (!ultimoLavoro) {
      mostraToast({ messaggio: 'Nessun lavoro precedente da cui copiare', tipo: 'info' });
      return;
    }
    const personeAssegnate = await getLavoroPersone(ultimoLavoro.id);
    if (ultimoLavoro.terrenoId) {
      setTerrenoLavoroId(ultimoLavoro.terrenoId);
    }
    if (ultimoLavoro.attivitaId) {
      setAttivitaLavoroId(ultimoLavoro.attivitaId);
    }
    if (ultimoLavoro.strumentoId) {
      setStrumentoLavoroId(ultimoLavoro.strumentoId);
    }
    if (ultimoLavoro.squadraId) {
      setSquadraSelezionataId(ultimoLavoro.squadraId);
    }
    if (ultimoLavoro.note) {
      setNoteLavoro(ultimoLavoro.note);
    }
    if (personeAssegnate.length > 0) {
      setPersoneLavoro(
        personeAssegnate.map((p) => ({
          personaId: p.personaId,
          quotaGiornata: p.quotaGiornata || 1,
          attivitaId: ultimoLavoro.attivitaId,
          strumentoId: ultimoLavoro.strumentoId,
        }))
      );
    }

    const attNome = attivitaMap.get(ultimoLavoro.attivitaId)?.nome || ultimoLavoro.attivitaId;
    const terrNome = terreniMap.get(ultimoLavoro.terrenoId)?.nome || 'Appezzamento';
    mostraToast({
      messaggio: `Caricato ultimo lavoro: ${attNome} in ${terrNome}`,
      tipo: 'success',
    });
  };

  // Calcolo raggruppato del Prezziario per attività differenziate per persona
  const gruppiLavoro = useMemo(() => {
    if (personeLavoro.length === 0) return [];

    const committente = terrenoLavoro ? proprietariMap.get(terrenoLavoro.proprietarioId) : null;
    const scontoMaggiorazione = committente?.tipo === 'terzo' ? (committente.adeguamentoPrezziarioPct || 0) : 0;

    // Raggruppa le persone per attività e strumento effettivi
    const mapGruppi = new Map<string, { attivitaId: string; strumentoId: string; persone: PersonaSelezionataState[] }>();

    for (const p of personeLavoro) {
      const effAttivitaId = p.attivitaId || attivitaLavoroId;
      const attObj = attivitaList.find((a) => a.id === effAttivitaId);
      const effStrumentoId = p.strumentoId || (p.attivitaId ? (attObj?.strumentiSuggeriti?.[0] || strumentoLavoroId) : strumentoLavoroId);
      const key = `${effAttivitaId}__${effStrumentoId}`;

      const existing = mapGruppi.get(key);
      if (existing) {
        existing.persone.push(p);
      } else {
        mapGruppi.set(key, {
          attivitaId: effAttivitaId,
          strumentoId: effStrumentoId,
          persone: [p],
        });
      }
    }

    return Array.from(mapGruppi.values()).map((g) => {
      const attObj = attivitaList.find((a) => a.id === g.attivitaId);
      const strumObj = strumentiList.find((s) => s.id === g.strumentoId);
      const voce = trovaVocePrezziario(prezziarioList, {
        attivitaId: g.attivitaId,
        colturaId: terrenoLavoro?.colturaId || '*',
        strumentoId: g.strumentoId,
        data: dataLavoro,
      });

      const quote = g.persone.map((p) => p.quotaGiornata);
      const calcolo = calcolaValoreDaPrezziario({
        voce,
        quotePersone: quote,
        superficieHa: superficieLavorataHa,
        adeguamentoClientePct: scontoMaggiorazione,
      });

      return {
        attivitaId: g.attivitaId,
        attivitaNome: attObj?.nome || g.attivitaId,
        strumentoId: g.strumentoId,
        strumentoNome: strumObj?.nome || g.strumentoId,
        persone: g.persone,
        giornateUomoTotali: calcolo.giornateUomoTotali,
        durataCantiere: calcolo.durataCantiere,
        vocePrezziario: voce,
        prezzoCalcolato: calcolo.prezzoFinale,
        dettaglioCalcolo: calcolo.dettaglioCalcolo,
      };
    });
  }, [
    personeLavoro,
    attivitaLavoroId,
    strumentoLavoroId,
    attivitaList,
    strumentiList,
    prezziarioList,
    terrenoLavoro,
    dataLavoro,
    superficieLavorataHa,
    proprietariMap,
  ]);

  const totaleGiornateUomo = useMemo(() => {
    return gruppiLavoro.reduce((sum, g) => sum + g.giornateUomoTotali, 0);
  }, [gruppiLavoro]);

  const prezzoCalcolatoComplessivo = useMemo(() => {
    return gruppiLavoro.reduce((sum, g) => sum + g.prezzoCalcolato, 0);
  }, [gruppiLavoro]);

  const dettaglioComplessivo = useMemo(() => {
    if (gruppiLavoro.length === 0) return '';
    if (gruppiLavoro.length === 1) return gruppiLavoro[0].dettaglioCalcolo;
    return gruppiLavoro
      .map((g) => `${g.attivitaNome}: ${g.giornateUomoTotali} gg (${g.prezzoCalcolato.toFixed(2)} €)`)
      .join(' + ');
  }, [gruppiLavoro]);

  const prezzoFinaleEffettivo = isPrezzoManuale && prezzoManuale !== ''
    ? Number(parseFloat(prezzoManuale.replace(',', '.')).toFixed(2)) || 0
    : prezzoCalcolatoComplessivo;

  const richiedeSuperficie = useMemo(() => {
    return gruppiLavoro.some(
      (g) =>
        g.vocePrezziario?.modalitaCalcolo === 'per_ettaro' ||
        g.vocePrezziario?.modalitaCalcolo === 'misto_cantiere_ettaro'
    );
  }, [gruppiLavoro]);

  const handleSalvaLavoro = async () => {
    if (!terrenoLavoroId) {
      mostraToast({ messaggio: 'Seleziona un appezzamento', tipo: 'warning' });
      return;
    }
    if (personeLavoro.length === 0) {
      mostraToast({ messaggio: 'Seleziona almeno una persona', tipo: 'warning' });
      return;
    }

    try {
      setSalvandoLavoro(true);
      const committente = terrenoLavoro ? proprietariMap.get(terrenoLavoro.proprietarioId) : null;
      const isTerzi = committente?.tipo === 'terzo';
      const annoLavoro = parseInt(dataLavoro.split('-')[0], 10) || oggiDate.getFullYear();
      const campagna = await getOrCreateCampagna(terrenoLavoroId, annoLavoro);

      for (let idx = 0; idx < gruppiLavoro.length; idx++) {
        const g = gruppiLavoro[idx];
        const lavoroId = generaId('lav');

        let prezzoFinaleGruppo = g.prezzoCalcolato;
        if (isPrezzoManuale && prezzoManuale !== '') {
          if (gruppiLavoro.length === 1) {
            prezzoFinaleGruppo = Number(parseFloat(prezzoManuale.replace(',', '.')).toFixed(2)) || 0;
          } else {
            const quotaProp = prezzoCalcolatoComplessivo > 0 ? (g.prezzoCalcolato / prezzoCalcolatoComplessivo) : (1 / gruppiLavoro.length);
            prezzoFinaleGruppo = Math.round(prezzoFinaleEffettivo * quotaProp * 100) / 100;
          }
        }

        const strumObj = strumentiList.find((s) => s.id === g.strumentoId);
        const stimaCarb = stimaCarburanteOperazione({
          strumento: strumObj,
          superficieHa: superficieLavorataHa > 0 ? superficieLavorataHa : undefined,
          durataCantiere: g.durataCantiere,
          prezzoCarburanteEuroLitro,
        });

        const nuovoLavoro: Lavoro = {
          id: lavoroId,
          data: dataLavoro,
          tipo: isTerzi ? 'terzi' : 'proprio',
          proprietarioId: terrenoLavoro?.proprietarioId || '',
          terrenoId: terrenoLavoroId,
          campagnaId: campagna ? campagna.id : '',
          squadraId: squadraSelezionataId,
          attivitaId: g.attivitaId,
          modalita: (strumObj?.categoria || 'manuale') as any,
          strumentoId: g.strumentoId,
          superficieLavorataHa: superficieLavorataHa > 0 ? superficieLavorataHa : undefined,
          durataCantiere: g.durataCantiere,
          giornateUomoTotali: g.giornateUomoTotali,
          vocePrezziarioId: g.vocePrezziario ? g.vocePrezziario.id : null,
          prezzoCalcolato: g.prezzoCalcolato,
          prezzoFinale: prezzoFinaleGruppo,
          carburanteLitriStimati: stimaCarb.litriStimati > 0 ? stimaCarb.litriStimati : undefined,
          carburanteCostoStimatoEuro: stimaCarb.costoStimatoEuro > 0 ? stimaCarb.costoStimatoEuro : undefined,
          isPrezzoManuale: isPrezzoManuale && gruppiLavoro.length === 1,
          dettaglioCalcolo: g.dettaglioCalcolo,
          statoPagamento: isTerzi ? 'da_saldare' : 'non_applicabile',
          note: noteLavoro.trim() || undefined,
          isDemo: false,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          deletedAt: null,
        };

        await salvaLavoroCompleto(nuovoLavoro, g.persone);
      }

      if (gruppiLavoro.length > 1) {
        mostraToast({
          messaggio: `Registrati ${gruppiLavoro.length} lavori differenziati (${totaleGiornateUomo} gg · ${prezzoFinaleEffettivo.toFixed(2)} €)`,
          tipo: 'success',
        });
      } else {
        mostraToast({
          messaggio: `Lavoro registrato (${totaleGiornateUomo} gg · ${prezzoFinaleEffettivo.toFixed(2)} €)`,
          tipo: 'success',
        });
      }

      // Reset parziale
      setNoteLavoro('');
      setIsPrezzoManuale(false);
      setPrezzoManuale('');
      tracciaEventoAnonimo('lavoro_salvato');
      onRegistrato?.();
    } catch (err) {
      console.error(err);
      mostraToast({ messaggio: 'Errore durante la registrazione del lavoro', tipo: 'error' });
    } finally {
      setSalvandoLavoro(false);
    }
  };

  // ================= FORM 2: TRATTAMENTO =================
  const [dataTrattamento, setDataTrattamento] = useState(oggiStr);
  const [terrenoTrattamentoId, setTerrenoTrattamentoId] = useState('');
  const [tipoTrattamento, setTipoTrattamento] = useState<'fitosanitario' | 'concimazione' | 'diserbo'>('fitosanitario');
  const [prodottoTrattamentoId, setProdottoTrattamentoId] = useState('');
  const [avversitaSelezionate, setAvversitaSelezionate] = useState<string[]>([]);
  const [faseFenologica, setFaseFenologica] = useState('');
  const [operatoreTrattamentoId, setOperatoreTrattamentoId] = useState('');
  const [mezzoStrumentoId, setMezzoStrumentoId] = useState<string>('atomizzatore');
  const [intervalloGiorniProssimo, setIntervalloGiorniProssimo] = useState<number>(14);
  const [salvandoTrattamento, setSalvandoTrattamento] = useState(false);

  // Calcolatore Botte e Miscela
  const [capacitaBotteL, setCapacitaBotteL] = useState<number>(500);
  const [volumeAcquaHa, setVolumeAcquaHa] = useState<number>(400);
  const [doseValore, setDoseValore] = useState<number>(2.5);
  const [doseUnita, setDoseUnita] = useState<'g/hl' | 'ml/hl' | 'kg/ha' | 'L/ha'>('kg/ha');
  const [noteTrattamento, setNoteTrattamento] = useState('');

  // Mezzi idonei per distribuzione trattamenti
  const mezziTrattamento = useMemo(() => {
    const idsPreferiti = new Set([
      'atomizzatore',
      'irroratrice',
      'barra_diserbante',
      'pompa_a_zaino',
      'pompa_a_motore',
      'trattore',
      'altro_mezzo',
    ]);
    const filtrati = strumentiList.filter((s) => idsPreferiti.has(s.id));
    return filtrati.length > 0 ? filtrati : strumentiList;
  }, [strumentiList]);

  const handleCambiaCapacitaBotte = (nuovaCapacita: number) => {
    setCapacitaBotteL(nuovaCapacita);
    if (nuovaCapacita <= 20) {
      setMezzoStrumentoId('pompa_a_zaino');
    } else if (mezzoStrumentoId === 'pompa_a_zaino') {
      setMezzoStrumentoId(tipoTrattamento === 'diserbo' ? 'barra_diserbante' : 'atomizzatore');
    }
  };

  const handleCambiaMezzoTrattamento = (nuovoMezzoId: string) => {
    setMezzoStrumentoId(nuovoMezzoId);
    if (nuovoMezzoId === 'pompa_a_zaino' && capacitaBotteL > 20) {
      setCapacitaBotteL(16);
    } else if (nuovoMezzoId !== 'pompa_a_zaino' && capacitaBotteL <= 20) {
      setCapacitaBotteL(500);
    }
  };

  const toggleAvversita = (avvId: string) => {
    setAvversitaSelezionate((prev) =>
      prev.includes(avvId) ? prev.filter((id) => id !== avvId) : [...prev, avvId]
    );
  };

  // Default terreno trattamento
  useEffect(() => {
    if (!terrenoTrattamentoId && terreni.length > 0) {
      const targetId = terrenoPiuVicinoId || terreni[0].id;
      queueMicrotask(() => setTerrenoTrattamentoId(targetId));
    }
  }, [terreni, terrenoPiuVicinoId, terrenoTrattamentoId]);

  // Default prodotto e operatore
  useEffect(() => {
    if (!prodottoTrattamentoId && prodottiList.length > 0) {
      const primoProd = prodottiList[0];
      queueMicrotask(() => {
        setProdottoTrattamentoId(primoProd.id);
        setDoseUnita(primoProd.unitaDefault === 'L' ? 'L/ha' : 'kg/ha');
      });
    }
    if (!operatoreTrattamentoId && persone.length > 0) {
      const primaPersonaId = persone[0].id;
      queueMicrotask(() => setOperatoreTrattamentoId(primaPersonaId));
    }
  }, [prodottiList, prodottoTrattamentoId, persone, operatoreTrattamentoId]);

  const terrenoTrattamento = useMemo(
    () => terreni.find((t) => t.id === terrenoTrattamentoId),
    [terreni, terrenoTrattamentoId]
  );
  const supTrattamentoHa = terrenoTrattamento?.superficieHa || 1;

  const avversitaFiltrateTrattamento = useMemo(() => {
    const colturaId = terrenoTrattamento?.colturaId;
    if (!colturaId) return avversitaList;
    return avversitaList.filter(
      (a) => a.coltureTarget.length === 0 || a.coltureTarget.includes(colturaId)
    );
  }, [avversitaList, terrenoTrattamento]);

  // Calcolo Botte Miscela live
  const miscelaCalcolata = useMemo(() => {
    return calcolaMiscelaBotte({
      superficieHa: supTrattamentoHa,
      volumeAcquaLHa: volumeAcquaHa,
      capacitaBotteLitri: capacitaBotteL,
      doseValore,
      doseUnita,
    });
  }, [supTrattamentoHa, volumeAcquaHa, capacitaBotteL, doseValore, doseUnita]);

  const prodottoSelezionato = useMemo(
    () => prodottiList.find((p) => p.id === prodottoTrattamentoId),
    [prodottiList, prodottoTrattamentoId]
  );

  // Lotti magazzino associati per scarico automatico giacenze (Bug #4 Fix)
  const [lottoMagazzinoId, setLottoMagazzinoId] = useState<string>('');
  const lottiDisponibili = useMemo(() => {
    return magazzinoList.filter(
      (m) => m.prodottoId === prodottoTrattamentoId && m.quantitaResidua > 0
    );
  }, [magazzinoList, prodottoTrattamentoId]);

  useEffect(() => {
    const primoLottoId = lottiDisponibili.length > 0 ? lottiDisponibili[0].id : '';
    queueMicrotask(() => setLottoMagazzinoId(primoLottoId));
  }, [lottiDisponibili]);

  const handleSalvaTrattamento = async () => {
    if (!terrenoTrattamentoId) {
      mostraToast({ messaggio: 'Seleziona un appezzamento', tipo: 'warning' });
      return;
    }
    if (!prodottoTrattamentoId) {
      mostraToast({ messaggio: 'Seleziona un prodotto fitosanitario', tipo: 'warning' });
      return;
    }

    try {
      setSalvandoTrattamento(true);
      const annoTrat = parseInt(dataTrattamento.split('-')[0], 10) || oggiDate.getFullYear();
      const campagna = await getOrCreateCampagna(terrenoTrattamentoId, annoTrat);

      // Calcolo rame metallo se applicabile
      let rameMetalloKgHa: number | undefined;
      if (prodottoSelezionato?.percentualeRameMetallo && prodottoSelezionato.percentualeRameMetallo > 0) {
        const kgTotRame = miscelaCalcolata.quantitaTotaleProdotto * (prodottoSelezionato.percentualeRameMetallo / 100);
        rameMetalloKgHa = Number((kgTotRame / supTrattamentoHa).toFixed(2));
      }

      const prossimoData = intervalloGiorniProssimo > 0
        ? format(addDays(parseISO(dataTrattamento), intervalloGiorniProssimo), 'yyyy-MM-dd')
        : null;

      const mezzoIdEffettivo = mezzoStrumentoId || (capacitaBotteL <= 20 ? 'pompa_a_zaino' : 'atomizzatore');
      const strumMezzo = strumentiList.find((s) => s.id === mezzoIdEffettivo);
      const stimaCarbTrattamento = stimaCarburanteOperazione({
        strumento: strumMezzo,
        superficieHa: supTrattamentoHa > 0 ? supTrattamentoHa : undefined,
        durataCantiere: 1,
        prezzoCarburanteEuroLitro,
      });

      const nuovoTrat: Trattamento = {
        id: generaId('trat'),
        dataFatto: dataTrattamento,
        tipo: tipoTrattamento,
        prodottoId: prodottoTrattamentoId,
        doseValore,
        doseUnita,
        dose: `${doseValore} ${doseUnita}`,
        volumeAcquaLHa: volumeAcquaHa,
        superficieTrattataHa: supTrattamentoHa,
        quantitaTotaleProdotto: miscelaCalcolata.quantitaTotaleProdotto,
        unitaTotaleProdotto: miscelaCalcolata.unitaTotale,
        lottoMagazzinoId: lottoMagazzinoId || undefined,
        rameMetalloKgHa,
        faseFenologica: faseFenologica.trim() || undefined,
        avversitaIds: avversitaSelezionate,
        terrenoId: terrenoTrattamentoId,
        campagnaId: campagna ? campagna.id : '',
        operatorePersonaId: operatoreTrattamentoId,
        mezzoStrumentoId: mezzoIdEffettivo,
        carburanteLitriStimati: stimaCarbTrattamento.litriStimati > 0 ? stimaCarbTrattamento.litriStimati : undefined,
        carburanteCostoStimatoEuro: stimaCarbTrattamento.costoStimatoEuro > 0 ? stimaCarbTrattamento.costoStimatoEuro : undefined,
        prossimoData,
        prossimoIntervalloGiorni: intervalloGiorniProssimo > 0 ? intervalloGiorniProssimo : null,
        notificaAnticipoGiorni: 2,
        stato: 'fatto',
        note: noteTrattamento.trim() || undefined,
        isDemo: false,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        deletedAt: null,
      };

      await salvaTrattamentoCompleto(nuovoTrat, operatoreTrattamentoId ? [{ personaId: operatoreTrattamentoId, quotaGiornata: 1 }] : []);

      mostraToast({
        messaggio: `Trattamento registrato (${miscelaCalcolata.quantitaTotaleProdotto} ${miscelaCalcolata.unitaTotale} distribuiti)`,
        tipo: 'success',
      });

      setNoteTrattamento('');
      setAvversitaSelezionate([]);
      tracciaEventoAnonimo('trattamento_salvato');
      onRegistrato?.();
    } catch (err) {
      console.error(err);
      mostraToast({ messaggio: 'Errore durante il salvataggio del trattamento', tipo: 'error' });
    } finally {
      setSalvandoTrattamento(false);
    }
  };

  // ================= FORM 3: RACCOLTO =================
  const [dataRaccolta, setDataRaccolta] = useState(oggiStr);
  const [terrenoRaccoltaId, setTerrenoRaccoltaId] = useState('');
  const [quantitaRaccolto, setQuantitaRaccolto] = useState<number>(0);
  const [unitaRaccolto, setUnitaRaccolto] = useState<'kg' | 'q'>('q');
  const [destinazioneRaccolto, setDestinazioneRaccolto] = useState<DestinazioneRaccolto>('conferimento');
  const [prezzoUnitarioRaccolto, setPrezzoUnitarioRaccolto] = useState<string>('');

  // Campi vendemmia
  const [gradiBabo, setGradiBabo] = useState<number>(0);
  const [aciditaTotale, setAciditaTotale] = useState<number>(0);
  const [pH, setPH] = useState<number>(0);
  const [cantinaNome, setCantinaNome] = useState('');
  const [bollaConferimento, setBollaConferimento] = useState('');

  // Campi frantoio
  const [frantoioNome, setFrantoioNome] = useState('');
  const [litriOlio, setLitriOlio] = useState<number>(0);
  const [aciditaOlioPct, setAciditaOlioPct] = useState<number>(0.2);
  const [costoMolitura, setCostoMolitura] = useState<string>('');

  // Campi frutteto / agrumeto / frutta a guscio
  const [calibroFrutta, setCalibroFrutta] = useState('');
  const [numeroCasseBins, setNumeroCasseBins] = useState<string>('');
  const [cellaFrigoDestinazione, setCellaFrigoDestinazione] = useState('');

  const [noteRaccolto, setNoteRaccolto] = useState('');
  const [salvandoRaccolto, setSalvandoRaccolto] = useState(false);

  useEffect(() => {
    if (!terrenoRaccoltaId && terreni.length > 0) {
      const primoId = terreni[0].id;
      queueMicrotask(() => setTerrenoRaccoltaId(primoId));
    }
  }, [terreni, terrenoRaccoltaId]);

  const terrenoRaccolta = useMemo(
    () => terreni.find((t) => t.id === terrenoRaccoltaId),
    [terreni, terrenoRaccoltaId]
  );

  // Controllo bloccante dei Tempi di Carenza
  const violazioniCarenza = useMemo(() => {
    if (!terrenoRaccoltaId || !terrenoRaccolta) return [];
    const tratTerreno = trattamentiEsistenti.filter((t) => t.terrenoId === terrenoRaccoltaId);
    return verificaTempoDiCarenza({
      dataRaccolta,
      colturaId: terrenoRaccolta.colturaId,
      trattamenti: tratTerreno,
      prodotti: prodottiList,
    });
  }, [dataRaccolta, terrenoRaccoltaId, terrenoRaccolta, trattamentiEsistenti, prodottiList]);

  // Calcoli automatici Vendemmia
  const alcolPotenzialeCalcolato = gradiBabo > 0 ? stimaAlcolDaBabo(gradiBabo) : 0;

  // Calcoli automatici Frantoio
  const resaFrantoio = useMemo(() => {
    if (terrenoRaccolta?.colturaId === 'uliveto' && quantitaRaccolto > 0 && litriOlio > 0) {
      const kgOlive = unitaRaccolto === 'q' ? quantitaRaccolto * 100 : quantitaRaccolto;
      return calcolaResaFrantoio({ kgOlive, litriOlio });
    }
    return null;
  }, [terrenoRaccolta, quantitaRaccolto, unitaRaccolto, litriOlio]);

  const qualitaOlio = useMemo(() => {
    if (terrenoRaccolta?.colturaId === 'uliveto' && aciditaOlioPct > 0) {
      return classificaQualitaOlio(aciditaOlioPct);
    }
    return null;
  }, [terrenoRaccolta, aciditaOlioPct]);

  const handleSalvaRaccolto = async () => {
    if (!terrenoRaccoltaId) {
      mostraToast({ messaggio: 'Seleziona un appezzamento', tipo: 'warning' });
      return;
    }
    if (quantitaRaccolto <= 0) {
      mostraToast({ messaggio: 'Inserisci la quantità raccolta', tipo: 'warning' });
      return;
    }
    if (violazioniCarenza.length > 0) {
      mostraToast({
        messaggio: 'Attenzione: tempo di carenza non ancora trascorso per questo terreno',
        tipo: 'error',
      });
      return;
    }

    try {
      setSalvandoRaccolto(true);
      const anno = parseInt(dataRaccolta.split('-')[0], 10) || oggiDate.getFullYear();
      const campagna = await getOrCreateCampagna(terrenoRaccoltaId, anno);

      const prezzoUnit = prezzoUnitarioRaccolto
        ? parseFloat(prezzoUnitarioRaccolto.replace(',', '.'))
        : null;
      const costoMol = costoMolitura
        ? parseFloat(costoMolitura.replace(',', '.'))
        : undefined;
      const casseNum = numeroCasseBins
        ? parseInt(numeroCasseBins, 10)
        : undefined;

      const nuovoRac: Raccolto = {
        id: generaId('rac'),
        campagnaId: campagna ? campagna.id : '',
        terrenoId: terrenoRaccoltaId,
        anno,
        dataInizio: dataRaccolta,
        dataFine: dataRaccolta,
        quantita: quantitaRaccolto,
        unita: unitaRaccolto,
        destinazione: destinazioneRaccolto,
        prezzoUnitario: prezzoUnit && !isNaN(prezzoUnit) ? prezzoUnit : null,
        resa: resaFrantoio ? resaFrantoio.resaPercentuale : null,

        // Vendemmia
        gradiBabo: gradiBabo > 0 ? gradiBabo : undefined,
        gradiBrix: gradiBabo > 0 ? baboToBrix(gradiBabo) : undefined,
        aciditaTotaleGL: aciditaTotale > 0 ? aciditaTotale : undefined,
        pH: pH > 0 ? pH : undefined,
        cantinaNome: cantinaNome.trim() || undefined,
        bollaConferimento: bollaConferimento.trim() || undefined,

        // Frantoio
        frantoioNome: frantoioNome.trim() || undefined,
        litriOlioOttenuti: litriOlio > 0 ? litriOlio : undefined,
        kgOlioOttenuti: resaFrantoio ? resaFrantoio.kgOlioEffettivi : undefined,
        aciditaOlioPct: aciditaOlioPct > 0 ? aciditaOlioPct : undefined,
        costoMolituraEuro: costoMol && !isNaN(costoMol) ? costoMol : undefined,

        // Frutteto / Agrumeto / Frutta a guscio
        calibroFrutta: calibroFrutta.trim() || undefined,
        numeroCasseBins: casseNum && !isNaN(casseNum) && casseNum > 0 ? casseNum : undefined,
        cellaFrigoDestinazione: cellaFrigoDestinazione.trim() || undefined,

        note: noteRaccolto.trim() || undefined,
        isDemo: false,
        deletedAt: null,
      };

      await salvaRaccolto(nuovoRac);

      mostraToast({
        messaggio: `Raccolto registrato (${quantitaRaccolto} ${unitaRaccolto})`,
        tipo: 'success',
      });

      setQuantitaRaccolto(0);
      setNoteRaccolto('');
      setCalibroFrutta('');
      setNumeroCasseBins('');
      setCellaFrigoDestinazione('');
      tracciaEventoAnonimo('raccolto_salvato');
      onRegistrato?.();
    } catch (err) {
      console.error(err);
      mostraToast({ messaggio: 'Errore durante il salvataggio della produzione', tipo: 'error' });
    } finally {
      setSalvandoRaccolto(false);
    }
  };

  return (
    <div className="pb-[calc(9.5rem+env(safe-area-inset-bottom,0px))] md:pb-24 max-w-4xl mx-auto pl-[max(1rem,env(safe-area-inset-left,0px))] pr-[max(1rem,env(safe-area-inset-right,0px))] sm:px-6 pt-4 space-y-5">
      {/* Intestazione e selettore tipo registrazione */}
      <div className="space-y-3 border-b border-[#D8D4C8] pb-4">
        <div>
          <h1 className="font-display text-2xl sm:text-[26px] font-semibold text-[#1C1917] tracking-tight">
            Registra operazione
          </h1>
          <p className="text-xs sm:text-sm text-[#57534E]">
            Inserimento rapido in campo per giornate di lavoro, trattamenti o raccolto
          </p>
        </div>

        <SegmentedTabs<TabRegistra>
          tabs={[
            { id: 'lavoro', label: 'Lavoro' },
            { id: 'trattamento', label: 'Trattamento' },
            { id: 'raccolto', label: 'Raccolto' },
          ]}
          activeTab={tabAttivo}
          onChange={setTabAttivo}
        />
      </div>

      {/* ================= FORM 1: LAVORO ================= */}
      {tabAttivo === 'lavoro' && (
        <div className="space-y-5">
          {/* TASTO RAPIDO: RIPETI ULTIMO LAVORO */}
          {ultimoLavoro && (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 sm:p-3.5 bg-[#E7EFEA]/75 border border-[#BFD5C8] rounded-xl shadow-2xs">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-lg bg-[#244235] text-white flex items-center justify-center shrink-0 shadow-2xs">
                  <RotateCcw className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-bold text-stone-900 truncate">
                    Ultimo lavoro: {attivitaMap.get(ultimoLavoro.attivitaId)?.nome || ultimoLavoro.attivitaId}
                  </div>
                  <div className="text-[11px] text-stone-600 truncate">
                    {terreniMap.get(ultimoLavoro.terrenoId)?.nome || 'Appezzamento'} · {ultimoLavoro.data}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={handleRipetiUltimoLavoro}
                className="w-full sm:w-auto px-3.5 py-2 rounded-lg bg-[#244235] hover:bg-[#1A3127] text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer shrink-0 transition-colors shadow-2xs"
                title="Pre-compila il modulo con i dati dell'ultimo lavoro"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Ripeti ultimo lavoro</span>
              </button>
            </div>
          )}

          {/* 1. DATA E AMBITO */}
          <div className="bg-white rounded-xl border border-[#D6D3C9] p-4 sm:p-5 shadow-2xs space-y-3">
            <label className="text-xs font-semibold text-stone-700 uppercase tracking-wider block">
              1. Data e committente
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {/* Data rapida */}
              <div>
                <div className="flex items-center gap-1.5 mb-1.5">
                  <button
                    type="button"
                    onClick={() => setDataLavoro(oggiStr)}
                    className={`px-3 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                      dataLavoro === oggiStr
                        ? 'bg-[#244235] text-white'
                        : 'bg-stone-100 hover:bg-stone-200 text-stone-700'
                    }`}
                  >
                    Oggi
                  </button>
                  <button
                    type="button"
                    onClick={() => setDataLavoro(ieriStr)}
                    className={`px-3 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                      dataLavoro === ieriStr
                        ? 'bg-[#244235] text-white'
                        : 'bg-stone-100 hover:bg-stone-200 text-stone-700'
                    }`}
                  >
                    Ieri
                  </button>
                </div>
                <input
                  type="date"
                  value={dataLavoro}
                  onChange={(e) => setDataLavoro(e.target.value)}
                  className="w-full h-11 px-3 text-sm bg-stone-50 border border-stone-300 rounded-lg tabular-nums focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#244235]"
                />
              </div>

              {/* Ambito proprio vs terzi */}
              <div>
                <span className="text-xs font-medium text-stone-600 block mb-1.5">Destinazione lavoro</span>
                <div className="grid grid-cols-2 gap-2 h-11">
                  <button
                    type="button"
                    onClick={() => handleCambiaAmbitoLavoro('proprio')}
                    className={`rounded-lg text-sm font-semibold border transition-colors cursor-pointer flex items-center justify-center ${
                      filtroAmbitoLavoro === 'proprio'
                        ? 'bg-[#244235] text-white border-[#244235]'
                        : 'bg-stone-50 text-stone-700 border-stone-300 hover:bg-stone-100'
                    }`}
                  >
                    Terreno aziendale
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCambiaAmbitoLavoro('terzi')}
                    className={`rounded-lg text-sm font-semibold border transition-colors cursor-pointer flex items-center justify-center ${
                      filtroAmbitoLavoro === 'terzi'
                        ? 'bg-[#244235] text-white border-[#244235]'
                        : 'bg-stone-50 text-stone-700 border-stone-300 hover:bg-stone-100'
                    }`}
                  >
                    Conto terzi
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* 2. TERRENO */}
          <div className="bg-white rounded-xl border border-[#D6D3C9] p-4 sm:p-5 shadow-2xs space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-stone-700 uppercase tracking-wider">
                2. Appezzamento
              </label>
              {terrenoPiuVicinoId && (
                <div className="inline-flex items-center gap-1 text-xs text-[#244235] font-semibold">
                  <MapPin className="w-3.5 h-3.5" />
                  <span>Vicino alla tua posizione GPS</span>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {terreniFiltratiLavoro.map((t) => {
                const isSel = terrenoLavoroId === t.id;
                const isVicino = terrenoPiuVicinoId === t.id;

                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => handleSelezionaTerrenoLavoro(t)}
                    className={`p-3 text-left rounded-lg border transition-all cursor-pointer flex flex-col justify-between min-h-[72px] ${
                      isSel
                        ? 'bg-[#E7EFEA] border-[#244235] ring-1 ring-[#244235]'
                        : 'bg-stone-50 hover:bg-white border-stone-300'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-1">
                      <span className="font-bold text-stone-900 text-sm">{t.nome}</span>
                      {isVicino && (
                        <span className="text-[10px] bg-stone-200 text-stone-800 px-1.5 py-0.5 rounded font-semibold">
                          GPS
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-stone-600 flex items-center justify-between mt-1">
                      <span>{t.colturaId === 'vigneto' ? 'Vite' : t.colturaId === 'uliveto' ? 'Olivo' : t.colturaId}</span>
                      <span className="tabular-nums font-semibold">{t.superficieHa.toFixed(2)} ha</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 3. CHI HA LAVORATO (OPERATORI, COMPITI E STRUMENTI) */}
          <div className="bg-white rounded-xl border border-[#D6D3C9] p-4 sm:p-5 shadow-2xs space-y-4">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-stone-700 uppercase tracking-wider">
                3. Operatori e compiti (Lavoro e strumento)
              </label>
              <span className="text-xs text-stone-600 tabular-nums">
                {personeLavoro.length} {personeLavoro.length === 1 ? 'presente' : 'presenti'} · Totale {totaleGiornateUomo} gg
              </span>
            </div>

            {/* Chip squadre */}
            {squadre.length > 0 && (
              <div className="space-y-1.5">
                <span className="text-xs font-medium text-stone-600 block">Richiama squadra abituale:</span>
                <div className="flex flex-wrap gap-2">
                  {squadre.map((sq) => {
                    const isSqAttiva = squadraSelezionataId === sq.id;
                    return (
                      <button
                        key={sq.id}
                        type="button"
                        onClick={() => applicaSquadra(sq)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer flex items-center gap-1.5 ${
                          isSqAttiva
                            ? 'bg-[#244235] text-white border-[#244235]'
                            : 'bg-stone-100 hover:bg-stone-200 text-stone-700 border-stone-300'
                        }`}
                      >
                        <Users className="w-3.5 h-3.5" />
                        <span>{sq.nome}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Elenco schede operatore (Ciascuno con il suo lavoro e strumento) */}
            <div className="space-y-3 pt-1 border-t border-stone-100">
              {personeLavoro.map((pState, index) => {
                const persona = personeMap.get(pState.personaId);
                const nomePersona = persona?.nome || `Operatore #${index + 1}`;
                const ruoloPersona = persona?.ruolo;
                const personaPrecedente = index > 0 ? personeMap.get(personeLavoro[index - 1]?.personaId) : null;
                const nomePrecedente = personaPrecedente?.nome || 'precedente';
                const strumentiAmmessi = getStrumentiPerAttivita(pState.attivitaId || attivitaLavoroId, terrenoLavoro?.colturaId);

                return (
                  <div
                    key={pState.personaId}
                    className="p-3.5 sm:p-4 rounded-xl border border-stone-200 bg-stone-50/70 hover:bg-stone-50 transition-colors space-y-3 shadow-2xs"
                  >
                    {/* Intestazione lavoratore: Nome, Ruolo, Quota e Rimuovi */}
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-7 h-7 rounded-full bg-[#244235] text-white flex items-center justify-center font-bold text-xs shrink-0 shadow-2xs">
                          {index + 1}
                        </div>
                        <div className="min-w-0">
                          <span className="font-semibold text-stone-900 text-sm block truncate">
                            {nomePersona}
                          </span>
                          {ruoloPersona && (
                            <span className="text-xs text-stone-500 block truncate">
                              {ruoloPersona}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {/* Selettore quota giornata */}
                        <div className="inline-flex rounded-lg border border-stone-300 bg-white p-0.5 shadow-2xs">
                          <button
                            type="button"
                            onClick={() => setQuotaPersona(pState.personaId, 1)}
                            className={`px-2 sm:px-2.5 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                              pState.quotaGiornata === 1
                                ? 'bg-[#244235] text-white shadow-2xs'
                                : 'text-stone-700 hover:bg-stone-100'
                            }`}
                          >
                            Intera (1)
                          </button>
                          <button
                            type="button"
                            onClick={() => setQuotaPersona(pState.personaId, 0.5)}
                            className={`px-2 sm:px-2.5 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                              pState.quotaGiornata === 0.5
                                ? 'bg-[#244235] text-white shadow-2xs'
                                : 'text-stone-700 hover:bg-stone-100'
                            }`}
                          >
                            Mezza (½)
                          </button>
                        </div>

                        {/* Rimuovi persona se più di una */}
                        {personeLavoro.length > 1 && (
                          <button
                            type="button"
                            onClick={() => togglePersonaLavoro(pState.personaId)}
                            className="w-7 h-7 flex items-center justify-center text-stone-400 hover:text-red-600 hover:bg-red-50 rounded-md transition-colors cursor-pointer"
                            title={`Rimuovi ${nomePersona} dalla giornata`}
                          >
                            <X className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Azione rapida: Copia dal precedente o Applica a tutti */}
                    {index > 0 ? (
                      <div className="flex items-center gap-2 pt-0.5">
                        <button
                          type="button"
                          onClick={() => copiaDalPrecedente(index)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-lg bg-white hover:bg-[#244235] hover:text-white text-stone-700 border border-stone-300 hover:border-[#244235] transition-colors cursor-pointer shadow-2xs"
                          title={`Copia lavoro e strumento da ${nomePrecedente}`}
                        >
                          <Copy className="w-3.5 h-3.5" />
                          <span>Copia lavoro e strumento da {nomePrecedente}</span>
                        </button>
                      </div>
                    ) : personeLavoro.length > 1 ? (
                      <div className="flex items-center gap-2 pt-0.5">
                        <button
                          type="button"
                          onClick={() => applicaATutti(0)}
                          className="inline-flex items-center gap-1.5 px-2 py-0.5 text-xs font-medium text-stone-600 hover:text-[#244235] rounded transition-colors cursor-pointer"
                          title="Copia l'attività e lo strumento di questo operatore a tutti gli altri"
                        >
                          <Copy className="w-3 h-3 text-stone-500" />
                          <span>Applica questa lavorazione a tutta la squadra</span>
                        </button>
                      </div>
                    ) : null}

                    {/* Griglia Lavoro e Strumento per operatore */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-stone-200">
                      <div>
                        <label className="text-[11px] font-semibold text-stone-600 block mb-1">
                          Attività / Lavoro svolto
                        </label>
                        <select
                          value={pState.attivitaId || attivitaLavoroId}
                          onChange={(e) => setAttivitaPersona(pState.personaId, e.target.value)}
                          className="w-full h-10 px-2.5 text-xs font-medium bg-white border border-stone-300 rounded-lg text-stone-800 focus:outline-none focus:ring-1 focus:ring-[#244235]"
                        >
                          {attivitaList.map((a) => (
                            <option key={a.id} value={a.id}>
                              {a.nome}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <label className="text-[11px] font-semibold text-stone-600 block">
                            Strumento / Mezzo impiegato
                          </label>
                          <span className="text-[10px] text-stone-500 font-medium">
                            {strumentiAmmessi.length} da prezziario
                          </span>
                        </div>
                        <select
                          value={pState.strumentoId || strumentiAmmessi[0]?.id || ''}
                          onChange={(e) => setStrumentoPersona(pState.personaId, e.target.value)}
                          className="w-full h-10 px-2.5 text-xs font-medium bg-white border border-stone-300 rounded-lg text-stone-800 focus:outline-none focus:ring-1 focus:ring-[#244235]"
                        >
                          {strumentiAmmessi.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.nome}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Aggiunta rapida di collaboratori non ancora presenti */}
            {personeNonAttive.length > 0 && (
              <div className="pt-2 border-t border-stone-200">
                <span className="text-xs font-medium text-stone-600 block mb-1.5">
                  Aggiungi collaboratore alla giornata:
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {personeNonAttive.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => togglePersonaLavoro(p.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium bg-white hover:bg-stone-100 text-stone-700 border border-stone-300 transition-colors cursor-pointer shadow-2xs"
                    >
                      <Plus className="w-3.5 h-3.5 text-stone-500" />
                      <span>{p.nome}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* 4. RIEPILOGO CANTIERE E NOTE */}
          <div className="bg-white rounded-xl border border-[#D6D3C9] p-4 sm:p-5 shadow-2xs space-y-4">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-stone-700 uppercase tracking-wider block">
                4. Dettagli cantiere e note
              </label>
              {gruppiLavoro.length > 1 ? (
                <span className="text-xs text-[#7C5018] bg-[#FAF2E6] border border-[#E8CFA8] rounded px-2 py-0.5 font-semibold">
                  {gruppiLavoro.length} cantieri differenziati
                </span>
              ) : (
                <span className="text-xs text-stone-600 bg-stone-100 rounded px-2 py-0.5 font-medium">
                  Cantiere unico
                </span>
              )}
            </div>

            {/* Riepilogo sintetico lavorazioni */}
            <div className="p-3 bg-stone-50 rounded-lg border border-stone-200 space-y-2">
              <span className="text-xs font-semibold text-stone-700 block">Riepilogo attività e attrezzi:</span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                {gruppiLavoro.map((g, idx) => (
                  <div key={idx} className="p-2.5 bg-white rounded-lg border border-stone-200 flex flex-col justify-between shadow-2xs">
                    <div>
                      <div className="font-semibold text-stone-900">{g.attivitaNome}</div>
                      <div className="text-stone-500 text-[11px] flex items-center gap-1 mt-0.5">
                        <Wrench className="w-3 h-3 text-stone-400 shrink-0" />
                        <span className="truncate">{g.strumentoNome}</span>
                      </div>
                    </div>
                    <div className="mt-2 pt-1.5 border-t border-stone-100 flex items-center justify-between text-[11px]">
                      <span className="text-stone-600 truncate max-w-[140px]">
                        {g.persone.map((p) => personeMap.get(p.personaId)?.nome || 'Op').join(', ')}
                      </span>
                      <span className="font-bold text-[#244235] tabular-nums shrink-0">
                        {g.giornateUomoTotali} gg · {g.prezzoCalcolato.toFixed(2)} €
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Superficie se voce a ettaro */}
            {richiedeSuperficie && (
              <div className="p-3 bg-stone-50 rounded-lg border border-stone-200 space-y-1">
                <label className="text-xs font-semibold text-stone-700 block">
                  Superficie effettivamente lavorata (ha)
                </label>
                <input
                  type="number"
                  step="0.01"
                  inputMode="decimal"
                  value={superficieLavorataHa || ''}
                  onChange={(e) => setSuperficieLavorataHa(parseFloat(e.target.value) || 0)}
                  className="w-full sm:w-48 h-10 px-3 text-sm bg-white border border-stone-300 rounded-md tabular-nums focus:outline-none focus:ring-1 focus:ring-[#244235]"
                />
                <span className="text-[11px] text-stone-600 block">
                  Precompilato con la superficie catastale dell'appezzamento ({terrenoLavoro?.superficieHa.toFixed(2)} ha)
                </span>
              </div>
            )}

            {/* Note opzionali */}
            <div>
              <label className="text-xs font-medium text-stone-600 block mb-1">Note (facoltative)</label>
              <input
                type="text"
                placeholder="es. tralci sani, passata leggera, rifinitura filari 1-8"
                value={noteLavoro}
                onChange={(e) => setNoteLavoro(e.target.value)}
                className="w-full h-10 px-3 text-sm bg-stone-50 border border-stone-300 rounded-lg focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#244235]"
              />
            </div>
          </div>

          {/* BARRA FISSA DI CHIUSURA IN BASSO (Allineata sopra la navbar h-16 con safe area) */}
          <div className="fixed bottom-[calc(4rem+env(safe-area-inset-bottom,0px))] md:bottom-0 left-0 right-0 bg-white border-t border-[#D6D3C9] px-3 py-2.5 z-30 shadow-lg">
            <div className="max-w-4xl mx-auto flex items-center justify-between gap-2 sm:gap-4">
              <div className="space-y-0.5 min-w-0">
                <div className="flex items-center gap-1.5 sm:gap-2">
                  <span className="text-sm font-bold text-stone-900 tabular-nums">
                    {totaleGiornateUomo} gg
                  </span>
                  <span className="text-xs text-stone-600 truncate">
                    {gruppiLavoro.length > 1
                      ? `(${gruppiLavoro.length} distinti)`
                      : `(${gruppiLavoro[0]?.durataCantiere === 1 ? '1 gg' : '½ gg'})`}
                  </span>
                </div>
                <div className="text-[11px] sm:text-xs text-stone-600 truncate max-w-[150px] sm:max-w-md">
                  {dettaglioComplessivo}
                </div>
              </div>

              <div className="flex items-center gap-2 sm:gap-3 shrink-0">
                {/* Importo editabile */}
                <div className="text-right">
                  {!isPrezzoManuale ? (
                    <button
                      type="button"
                      onClick={() => {
                        setIsPrezzoManuale(true);
                        setPrezzoManuale(prezzoCalcolatoComplessivo.toString());
                      }}
                      className="text-sm sm:text-lg font-bold text-[#244235] tabular-nums hover:underline cursor-pointer block"
                      title="Clicca per modificare a forfait"
                    >
                      {prezzoFinaleEffettivo.toFixed(2)} €
                    </button>
                  ) : (
                    <div className="flex items-center gap-1">
                      <input
                        type="number"
                        step="1"
                        inputMode="decimal"
                        value={prezzoManuale}
                        onChange={(e) => setPrezzoManuale(e.target.value)}
                        className="w-16 sm:w-20 h-9 px-1.5 sm:px-2 text-xs sm:text-sm font-bold text-stone-900 border border-stone-400 rounded tabular-nums text-right"
                      />
                      <span className="text-xs sm:text-sm font-bold text-stone-900">€</span>
                    </div>
                  )}
                  <span className="text-[10px] text-stone-600 block">
                    {isPrezzoManuale ? 'Forfait' : 'Listino'}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={handleSalvaLavoro}
                  disabled={salvandoLavoro}
                  className="h-11 px-3.5 sm:px-5 rounded-lg bg-[#244235] hover:bg-[#1A3127] disabled:opacity-50 text-white font-bold text-xs sm:text-sm transition-colors cursor-pointer shadow-xs shrink-0 flex items-center gap-1.5"
                >
                  {salvandoLavoro ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Check className="w-4 h-4" strokeWidth={2.5} />
                  )}
                  <span>{salvandoLavoro ? 'Salvataggio...' : (gruppiLavoro.length > 1 ? `Salva (${gruppiLavoro.length})` : 'Salva lavoro')}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================= FORM 2: TRATTAMENTO E CALCOLATORE BOTTE ================= */}
      {tabAttivo === 'trattamento' && (
        <div className="space-y-4">
          {/* Disclaimer Esclusione Responsabilità Fitosanitaria */}
          <div className="bg-[#FAF2E6] border border-[#E8CFA8] rounded-xl p-3 sm:p-3.5 text-xs text-[#5C3B10] flex items-start gap-2.5 shadow-2xs">
            <ShieldAlert className="w-4 h-4 text-[#7C5018] shrink-0 mt-0.5" />
            <div className="space-y-0.5 leading-relaxed">
              <span className="font-bold text-[#7C5018] block">
                Esclusione di responsabilità – Informazioni ad esclusivo uso gestionale
              </span>
              <p className="text-[#6E4715] text-[11px] sm:text-xs">
                I dati sui formulati fitosanitari, dosaggi per ettaro, volumi d’acqua e tempi di carenza inseriti o visualizzati hanno valore <strong>puramente indicativo e di registro aziendale</strong> e <strong>NON costituiscono in alcun caso suggerimenti tecnici né prescrizioni agronomiche</strong>. L'operatore è l'unico responsabile del trattamento ed è tenuto a fare esclusivo riferimento all'<strong>etichetta ministeriale autorizzata</strong> della confezione impiegata e ai bollettini fitosanitari ufficiali. Si declina ogni responsabilità per eventuali danni o sanzioni.
              </p>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-[#D6D3C9] p-4 sm:p-5 shadow-2xs space-y-4">
            <label className="text-xs font-semibold text-stone-700 uppercase tracking-wider block">
              Parametri trattamento
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              <div>
                <label className="text-xs font-medium text-stone-600 block mb-1">Data esecuzione</label>
                <input
                  type="date"
                  value={dataTrattamento}
                  onChange={(e) => setDataTrattamento(e.target.value)}
                  className="w-full h-11 px-3 text-sm bg-stone-50 border border-stone-300 rounded-lg tabular-nums"
                />
              </div>

              <div>
                <label className="text-xs font-medium text-stone-600 block mb-1">Appezzamento</label>
                <select
                  value={terrenoTrattamentoId}
                  onChange={(e) => {
                    setTerrenoTrattamentoId(e.target.value);
                    setAvversitaSelezionate([]);
                  }}
                  className="w-full h-11 px-3 text-sm bg-stone-50 border border-stone-300 rounded-lg"
                >
                  {terreni.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.nome} ({t.superficieHa.toFixed(2)} ha)
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-xs font-medium text-stone-600 block mb-1">Tipo intervento</label>
                <select
                  value={tipoTrattamento}
                  onChange={(e) => {
                    const val = e.target.value as 'fitosanitario' | 'concimazione' | 'diserbo';
                    setTipoTrattamento(val);
                    if (val === 'diserbo' && mezzoStrumentoId === 'atomizzatore') {
                      setMezzoStrumentoId('barra_diserbante');
                    }
                  }}
                  className="w-full h-11 px-3 text-sm bg-stone-50 border border-stone-300 rounded-lg font-medium"
                >
                  <option value="fitosanitario">Fitosanitario / Difesa</option>
                  <option value="concimazione">Concimazione fogliare / suolo</option>
                  <option value="diserbo">Diserbo localizzato</option>
                </select>
              </div>

              <div className="sm:col-span-2 lg:col-span-1">
                <label className="text-xs font-medium text-stone-600 block mb-1">Prodotto fitosanitario</label>
                <select
                  value={prodottoTrattamentoId}
                  onChange={(e) => setProdottoTrattamentoId(e.target.value)}
                  className="w-full h-11 px-3 text-sm bg-stone-50 border border-stone-300 rounded-lg font-medium"
                >
                  {prodottiList.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.nome} {p.ammessoBio ? '(Bio)' : ''} — Carenza {p.tempoCarenzaGiorni} gg
                    </option>
                  ))}
                </select>

                {/* Scarico automatico magazzino (Bug #4 Fix) */}
                <div className="mt-1.5">
                  {lottiDisponibili.length > 0 ? (
                    <div className="flex items-center gap-1.5 text-xs text-stone-600">
                      <span className="shrink-0 text-[#244235] font-semibold">Lotto magazzino:</span>
                      <select
                        value={lottoMagazzinoId}
                        onChange={(e) => setLottoMagazzinoId(e.target.value)}
                        className="h-8 px-2 text-xs bg-[#E7EFEA]/75 border border-[#BFD5C8] rounded-md font-medium text-stone-800"
                      >
                        {lottiDisponibili.map((l) => (
                          <option key={l.id} value={l.id}>
                            Lotto {l.numeroLotto || 'S/N'} (Giacenza: {l.quantitaResidua} {l.unita})
                          </option>
                        ))}
                      </select>
                    </div>
                  ) : (
                    <span className="text-[11px] text-stone-400 italic">
                      Nessun lotto aperto in magazzino per questo prodotto (scarico giacenze disattivato).
                    </span>
                  )}
                </div>
              </div>

              <div>
                <label className="text-xs font-medium text-stone-600 block mb-1">Operatore (con patentino)</label>
                <select
                  value={operatoreTrattamentoId}
                  onChange={(e) => setOperatoreTrattamentoId(e.target.value)}
                  className="w-full h-11 px-3 text-sm bg-stone-50 border border-stone-300 rounded-lg"
                >
                  {persone.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.nome} {p.patentinoFitoNumero ? `(Pat: ${p.patentinoFitoNumero})` : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-xs font-medium text-stone-600 block mb-1">Mezzo di distribuzione</label>
                <select
                  value={mezzoStrumentoId}
                  onChange={(e) => handleCambiaMezzoTrattamento(e.target.value)}
                  className="w-full h-11 px-3 text-sm bg-stone-50 border border-stone-300 rounded-lg"
                >
                  {mezziTrattamento.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.nome}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Avversità / Target biologico */}
            {avversitaFiltrateTrattamento.length > 0 && (
              <div className="pt-2 border-t border-stone-100 space-y-1.5">
                <label className="text-xs font-medium text-stone-600 block">
                  Avversità / Target del trattamento ({avversitaSelezionate.length} selezionate)
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {avversitaFiltrateTrattamento.map((avv) => {
                    const sel = avversitaSelezionate.includes(avv.id);
                    return (
                      <button
                        key={avv.id}
                        type="button"
                        onClick={() => toggleAvversita(avv.id)}
                        className={`px-2.5 py-1 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                          sel
                            ? 'bg-[#244235] text-white border-[#244235]'
                            : 'bg-stone-50 text-stone-700 border-stone-300 hover:bg-stone-100'
                        }`}
                      >
                        {sel ? '✓ ' : ''}{avv.nome}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Fase e Intervallo */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-stone-100">
              <div>
                <label className="text-xs font-medium text-stone-600 block mb-1">Fase fenologica</label>
                <input
                  type="text"
                  placeholder="es. Germogliamento, Chiusura grappolo, Indurimento nocciolo"
                  value={faseFenologica}
                  onChange={(e) => setFaseFenologica(e.target.value)}
                  className="w-full h-10 px-3 text-sm bg-stone-50 border border-stone-300 rounded-lg"
                />
              </div>

              <div>
                <label className="text-xs font-medium text-stone-600 block mb-1">Prossimo trattamento tra:</label>
                <select
                  value={intervalloGiorniProssimo}
                  onChange={(e) => setIntervalloGiorniProssimo(parseInt(e.target.value, 10))}
                  className="w-full h-10 px-3 text-sm bg-stone-50 border border-stone-300 rounded-lg"
                >
                  <option value={0}>Nessuno / Fine ciclo</option>
                  <option value={7}>7 giorni</option>
                  <option value={10}>10 giorni</option>
                  <option value={12}>12 giorni</option>
                  <option value={14}>14 giorni (standard)</option>
                  <option value={21}>21 giorni</option>
                </select>
              </div>
            </div>

            <div>
              <label className="text-xs font-medium text-stone-600 block mb-1">Note trattamento (facoltative)</label>
              <input
                type="text"
                placeholder="es. assenza di vento, trattate testate e filari esterni"
                value={noteTrattamento}
                onChange={(e) => setNoteTrattamento(e.target.value)}
                className="w-full h-10 px-3 text-sm bg-stone-50 border border-stone-300 rounded-lg"
              />
            </div>
          </div>

          {/* CALCOLATORE BOTTE E MISCELA */}
          <div className="bg-white rounded-xl border border-[#D6D3C9] p-4 sm:p-5 shadow-2xs space-y-4">
            <div className="flex items-center gap-2">
              <Calculator className="w-4 h-4 text-[#244235]" />
              <label className="text-xs font-semibold text-stone-700 uppercase tracking-wider">
                Calcolatore botte e dosi
              </label>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <label className="text-xs text-stone-600 block mb-1">Capacità botte (L)</label>
                <select
                  value={capacitaBotteL}
                  onChange={(e) => handleCambiaCapacitaBotte(parseInt(e.target.value, 10))}
                  className="w-full h-10 px-2 text-sm bg-stone-50 border border-stone-300 rounded-md font-semibold tabular-nums"
                >
                  <option value={16}>16 L (Zaino)</option>
                  <option value={100}>100 L</option>
                  <option value={300}>300 L</option>
                  <option value={500}>500 L</option>
                  <option value={600}>600 L</option>
                  <option value={1000}>1000 L</option>
                  <option value={1500}>1500 L</option>
                </select>
              </div>

              <div>
                <label className="text-xs text-stone-600 block mb-1">Volume acqua (L/ha)</label>
                <input
                  type="number"
                  value={volumeAcquaHa}
                  onChange={(e) => setVolumeAcquaHa(parseInt(e.target.value, 10) || 0)}
                  className="w-full h-10 px-2 text-sm bg-stone-50 border border-stone-300 rounded-md font-semibold tabular-nums"
                />
              </div>

              <div>
                <label className="text-xs text-stone-600 block mb-1">Dose etichetta</label>
                <input
                  type="number"
                  step="0.1"
                  value={doseValore}
                  onChange={(e) => setDoseValore(parseFloat(e.target.value) || 0)}
                  className="w-full h-10 px-2 text-sm bg-stone-50 border border-stone-300 rounded-md font-semibold tabular-nums"
                />
              </div>

              <div>
                <label className="text-xs text-stone-600 block mb-1">Unità dose</label>
                <select
                  value={doseUnita}
                  onChange={(e) => setDoseUnita(e.target.value as any)}
                  className="w-full h-10 px-2 text-sm bg-stone-50 border border-stone-300 rounded-md font-semibold"
                >
                  <option value="kg/ha">kg/ha</option>
                  <option value="L/ha">L/ha</option>
                  <option value="g/hl">g/hl (100 L)</option>
                  <option value="ml/hl">ml/hl (100 L)</option>
                </select>
              </div>
            </div>

            {/* Risultato miscela */}
            <div className="bg-[#E7EFEA] border border-[#BFD5C8] rounded-lg p-3.5 space-y-1.5 text-stone-900">
              <div className="font-bold text-sm text-[#244235]">
                {miscelaCalcolata.istruzioniOperatore}
              </div>
              <div className="text-xs text-stone-700 flex flex-wrap gap-x-4 gap-y-1 tabular-nums">
                <span>Acqua totale: <strong>{miscelaCalcolata.acquaTotaleLitri} L</strong></span>
                <span>Prodotto totale da registrare: <strong>{miscelaCalcolata.quantitaTotaleProdotto} {miscelaCalcolata.unitaTotale}</strong></span>
                {prodottoSelezionato?.percentualeRameMetallo && (
                  <span>Rame metallo apportato: <strong>{((miscelaCalcolata.quantitaTotaleProdotto * (prodottoSelezionato.percentualeRameMetallo / 100)) / supTrattamentoHa).toFixed(2)} kg/ha</strong></span>
                )}
              </div>
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="button"
              onClick={handleSalvaTrattamento}
              disabled={salvandoTrattamento}
              className="h-12 px-6 rounded-lg bg-[#244235] hover:bg-[#1A3127] disabled:opacity-50 text-white font-bold text-sm transition-colors cursor-pointer shadow-md flex items-center gap-2"
            >
              {salvandoTrattamento ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Check className="w-4 h-4" strokeWidth={2.5} />
              )}
              <span>{salvandoTrattamento ? 'Salvataggio...' : 'Salva trattamento'}</span>
            </button>
          </div>
        </div>
      )}

      {/* ================= FORM 3: RACCOLTO E FRANTOIO ================= */}
      {tabAttivo === 'raccolto' && (
        <div className="space-y-5">
          {/* Box Bloccante Carenza */}
          {violazioniCarenza.length > 0 && (
            <div className="bg-[#FEE2E2] border border-[#FECACA] rounded-xl p-4 text-[#991B1B] space-y-2">
              <div className="flex items-center gap-2 font-bold text-sm">
                <ShieldAlert className="w-5 h-5 shrink-0" />
                <span>Attenzione: Tempo di Carenza non rispettato!</span>
              </div>
              <p className="text-xs text-stone-800">
                L'appezzamento selezionato presenta trattamenti eseguiti di recente i cui tempi di sicurezza non sono ancora decorsi:
              </p>
              <ul className="text-xs space-y-1 pl-4 list-disc font-medium">
                {violazioniCarenza.map((v, i) => (
                  <li key={i}>
                    <strong>{v.prodottoNome}</strong> (trattato il {v.dataTrattamento}): carenza di {v.giorniCarenza} gg.
                    Sblocco raccolta previsto il <strong>{v.dataSbloccoRaccolta}</strong> (mancano {v.giorniMancanti} giorni).
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="bg-white rounded-xl border border-[#D6D3C9] p-4 sm:p-5 shadow-2xs space-y-4">
            <label className="text-xs font-semibold text-stone-700 uppercase tracking-wider block">
              Dati generali raccolta
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="text-xs font-medium text-stone-600 block mb-1">Data inizio raccolta</label>
                <input
                  type="date"
                  value={dataRaccolta}
                  onChange={(e) => setDataRaccolta(e.target.value)}
                  className="w-full h-11 px-3 text-sm bg-stone-50 border border-stone-300 rounded-lg tabular-nums"
                />
              </div>

              <div>
                <label className="text-xs font-medium text-stone-600 block mb-1">Appezzamento</label>
                <select
                  value={terrenoRaccoltaId}
                  onChange={(e) => setTerrenoRaccoltaId(e.target.value)}
                  className="w-full h-11 px-3 text-sm bg-stone-50 border border-stone-300 rounded-lg font-medium"
                >
                  {terreni.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.nome} ({coltureMap.get(t.colturaId)?.nome || t.colturaId})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-xs font-medium text-stone-600 block mb-1">Destinazione</label>
                <select
                  value={destinazioneRaccolto}
                  onChange={(e) => setDestinazioneRaccolto(e.target.value as any)}
                  className="w-full h-11 px-3 text-sm bg-stone-50 border border-stone-300 rounded-lg"
                >
                  <option value="conferimento">Conferimento cooperativa/cantina</option>
                  <option value="trasformazione">Trasformazione propria / Frantoio</option>
                  <option value="vendita">Vendita diretta</option>
                  <option value="autoconsumo">Autoconsumo</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-2 border-t border-stone-100">
              <div>
                <label className="text-xs font-medium text-stone-600 block mb-1">Quantità pesata</label>
                <input
                  type="number"
                  step="0.1"
                  value={quantitaRaccolto || ''}
                  onChange={(e) => setQuantitaRaccolto(parseFloat(e.target.value) || 0)}
                  className="w-full h-11 px-3 text-sm bg-stone-50 border border-stone-300 rounded-lg tabular-nums font-bold"
                  placeholder="0.0"
                />
              </div>

              <div>
                <label className="text-xs font-medium text-stone-600 block mb-1">Unità di peso</label>
                <select
                  value={unitaRaccolto}
                  onChange={(e) => setUnitaRaccolto(e.target.value as any)}
                  className="w-full h-11 px-3 text-sm bg-stone-50 border border-stone-300 rounded-lg font-semibold"
                >
                  <option value="q">Quintali (q)</option>
                  <option value="kg">Chilogrammi (kg)</option>
                </select>
              </div>

              <div>
                <label className="text-xs font-medium text-stone-600 block mb-1">
                  Prezzo unitario (€/{unitaRaccolto})
                </label>
                <input
                  type="number"
                  step="0.5"
                  value={prezzoUnitarioRaccolto}
                  onChange={(e) => setPrezzoUnitarioRaccolto(e.target.value)}
                  placeholder="Opzionale"
                  className="w-full h-11 px-3 text-sm bg-stone-50 border border-stone-300 rounded-lg tabular-nums"
                />
              </div>
            </div>
          </div>

          {/* SCHEDA SPECIFICA VENDEMMIA */}
          {terrenoRaccolta?.colturaId === 'vigneto' && (
            <div className="bg-white rounded-xl border border-[#D6D3C9] p-4 sm:p-5 shadow-2xs space-y-3">
              <label className="text-xs font-semibold text-stone-700 uppercase tracking-wider block">
                Parametri Vendemmia e Bolla Cantina
              </label>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                <div>
                  <label className="text-xs text-stone-600 block mb-1">Gradi Babo (°Babo)</label>
                  <input
                    type="number"
                    step="0.1"
                    inputMode="decimal"
                    placeholder="es. 18.5"
                    value={gradiBabo || ''}
                    onChange={(e) => setGradiBabo(parseFloat(e.target.value) || 0)}
                    className="w-full h-10 px-2 text-sm bg-stone-50 border border-stone-300 rounded-md tabular-nums font-bold text-[#6B2D3A]"
                  />
                </div>
                <div>
                  <label className="text-xs text-stone-600 block mb-1">Alcol stimato</label>
                  <div className="w-full h-10 px-2 text-sm bg-stone-100 border border-stone-200 rounded-md flex items-center font-bold tabular-nums text-stone-800">
                    {alcolPotenzialeCalcolato} % vol
                  </div>
                </div>
                <div>
                  <label className="text-xs text-stone-600 block mb-1">Zuccheri stima</label>
                  <div className="w-full h-10 px-2 text-sm bg-stone-100 border border-stone-200 rounded-md flex items-center font-bold tabular-nums text-stone-800">
                    {(gradiBabo * 10).toFixed(0)} g/L
                  </div>
                </div>
                <div>
                  <label className="text-xs text-stone-600 block mb-1">Acidità totale (g/L)</label>
                  <input
                    type="number"
                    step="0.1"
                    value={aciditaTotale || ''}
                    onChange={(e) => setAciditaTotale(parseFloat(e.target.value) || 0)}
                    placeholder="es. 6.5"
                    className="w-full h-10 px-2 text-sm bg-stone-50 border border-stone-300 rounded-md tabular-nums"
                  />
                </div>
                <div>
                  <label className="text-xs text-stone-600 block mb-1">pH mosto</label>
                  <input
                    type="number"
                    step="0.01"
                    inputMode="decimal"
                    value={pH || ''}
                    onChange={(e) => setPH(parseFloat(e.target.value) || 0)}
                    placeholder="es. 3.25"
                    className="w-full h-10 px-2 text-sm bg-stone-50 border border-stone-300 rounded-md tabular-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                <div>
                  <label className="text-xs text-stone-600 block mb-1">Cantina conferimento</label>
                  <input
                    type="text"
                    value={cantinaNome}
                    onChange={(e) => setCantinaNome(e.target.value)}
                    placeholder="Nome cantina sociale o acquirente"
                    className="w-full h-10 px-3 text-sm bg-stone-50 border border-stone-300 rounded-md"
                  />
                </div>
                <div>
                  <label className="text-xs text-stone-600 block mb-1">Numero bolla di consegna</label>
                  <input
                    type="text"
                    value={bollaConferimento}
                    onChange={(e) => setBollaConferimento(e.target.value)}
                    placeholder="es. BL-2026-118"
                    className="w-full h-10 px-3 text-sm bg-stone-50 border border-stone-300 rounded-md"
                  />
                </div>
              </div>
            </div>
          )}

          {/* SCHEDA SPECIFICA ULIVETO E MOLITURA */}
          {terrenoRaccolta?.colturaId === 'uliveto' && (
            <div className="bg-white rounded-xl border border-[#D6D3C9] p-4 sm:p-5 shadow-2xs space-y-4">
              <label className="text-xs font-semibold text-stone-700 uppercase tracking-wider block">
                Molitura Frantoio e Resa Olio
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div>
                  <label className="text-xs text-stone-600 block mb-1">Frantoio</label>
                  <input
                    type="text"
                    value={frantoioNome}
                    onChange={(e) => setFrantoioNome(e.target.value)}
                    placeholder="Nome frantoio sociale"
                    className="w-full h-10 px-3 text-sm bg-stone-50 border border-stone-300 rounded-md"
                  />
                </div>
                <div>
                  <label className="text-xs text-stone-600 block mb-1">Litri olio estratti</label>
                  <input
                    type="number"
                    step="0.5"
                    value={litriOlio || ''}
                    onChange={(e) => setLitriOlio(parseFloat(e.target.value) || 0)}
                    placeholder="es. 380"
                    className="w-full h-10 px-3 text-sm bg-stone-50 border border-stone-300 rounded-md font-bold tabular-nums"
                  />
                </div>
                <div>
                  <label className="text-xs text-stone-600 block mb-1">Acidità libera (% ac. oleico)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={aciditaOlioPct || ''}
                    onChange={(e) => setAciditaOlioPct(parseFloat(e.target.value) || 0)}
                    placeholder="es. 0.18"
                    className="w-full h-10 px-3 text-sm bg-stone-50 border border-stone-300 rounded-md tabular-nums font-bold"
                  />
                </div>
                <div>
                  <label className="text-xs text-stone-600 block mb-1">Costo molitura (€)</label>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={costoMolitura}
                    onChange={(e) => setCostoMolitura(e.target.value)}
                    placeholder="es. 140.00"
                    className="w-full h-10 px-3 text-sm bg-stone-50 border border-stone-300 rounded-md tabular-nums"
                  />
                </div>
              </div>

              {/* Box riepilogo resa e qualità olio */}
              {resaFrantoio && (
                <div className="bg-[#E7EFEA] border border-[#BFD5C8] rounded-lg p-3.5 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-sm text-[#244235]">
                      Resa ponderale: {resaFrantoio.resaPercentuale}% ({resaFrantoio.litriPerQuintale} L per quintale)
                    </span>
                    {qualitaOlio && (
                      <Badge variant={qualitaOlio.conformeEVO ? 'success' : 'warning'} size="sm">
                        {qualitaOlio.categoria}
                      </Badge>
                    )}
                  </div>
                  <div className="text-xs text-stone-700">
                    Olio netto: {resaFrantoio.litriOlioEffettivi} litri ({resaFrantoio.kgOlioEffettivi} kg in peso a densità 0.916).
                  </div>
                </div>
              )}
            </div>
          )}

          {/* SCHEDA SPECIFICA FRUTTETO / AGRUMETO / FRUTTA A GUSCIO */}
          {terrenoRaccolta && ['frutteto', 'agrumeto', 'frutta_guscio'].includes(terrenoRaccolta.colturaId) && (
            <div className="bg-white rounded-xl border border-[#D6D3C9] p-4 sm:p-5 shadow-2xs space-y-3">
              <label className="text-xs font-semibold text-stone-700 uppercase tracking-wider block">
                Calibro, Casse/Bins &amp; Conservazione Frutta
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="text-xs text-stone-600 block mb-1">Calibro / Pezzatura</label>
                  <input
                    type="text"
                    value={calibroFrutta}
                    onChange={(e) => setCalibroFrutta(e.target.value)}
                    placeholder="es. Extra / AA (75-80 mm)"
                    className="w-full h-10 px-3 text-sm bg-stone-50 border border-stone-300 rounded-md"
                  />
                </div>
                <div>
                  <label className="text-xs text-stone-600 block mb-1">Numero casse / bins</label>
                  <input
                    type="number"
                    min="0"
                    inputMode="numeric"
                    value={numeroCasseBins}
                    onChange={(e) => setNumeroCasseBins(e.target.value)}
                    placeholder="es. 24"
                    className="w-full h-10 px-3 text-sm bg-stone-50 border border-stone-300 rounded-md tabular-nums font-bold"
                  />
                </div>
                <div>
                  <label className="text-xs text-stone-600 block mb-1">Cella frigo / Magazzino</label>
                  <input
                    type="text"
                    value={cellaFrigoDestinazione}
                    onChange={(e) => setCellaFrigoDestinazione(e.target.value)}
                    placeholder="es. Cella 3 - Centrale Ortofrutticola"
                    className="w-full h-10 px-3 text-sm bg-stone-50 border border-stone-300 rounded-md"
                  />
                </div>
              </div>

              {quantitaRaccolto > 0 && parseInt(numeroCasseBins, 10) > 0 && (
                <div className="text-xs text-[#244235] bg-[#E7EFEA] border border-[#BFD5C8] rounded-lg px-3 py-2 font-medium tabular-nums">
                  Peso medio per cassa/bin:{' '}
                  <strong>
                    {((unitaRaccolto === 'q' ? quantitaRaccolto * 100 : quantitaRaccolto) / parseInt(numeroCasseBins, 10)).toFixed(1)} kg
                  </strong>
                </div>
              )}
            </div>
          )}

          {/* Note raccolta */}
          <div className="bg-white rounded-xl border border-[#D6D3C9] p-4 sm:p-5 shadow-2xs">
            <label className="text-xs font-medium text-stone-600 block mb-1">Note raccolta / Partita (facoltative)</label>
            <input
              type="text"
              value={noteRaccolto}
              onChange={(e) => setNoteRaccolto(e.target.value)}
              placeholder="es. primo stacco maturità commerciale, lotto tracciato..."
              className="w-full h-10 px-3 text-sm bg-stone-50 border border-stone-300 rounded-lg"
            />
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="button"
              onClick={handleSalvaRaccolto}
              disabled={violazioniCarenza.length > 0 || salvandoRaccolto}
              className="h-12 px-6 rounded-lg bg-[#244235] hover:bg-[#1A3127] disabled:opacity-50 text-white font-bold text-sm transition-colors cursor-pointer shadow-md flex items-center gap-2"
            >
              {salvandoRaccolto ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Check className="w-4 h-4" strokeWidth={2.5} />
              )}
              <span>{salvandoRaccolto ? 'Salvataggio...' : 'Salva raccolto'}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
