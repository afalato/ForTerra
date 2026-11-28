// SPDX-License-Identifier: AGPL-3.0-or-later
import React, { useState, useMemo, useEffect, useRef } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { format, subMonths, addMonths } from 'date-fns';
import { it } from 'date-fns/locale';
import {
  Download,
  Upload,
  FileDown,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  Plus,
  Trash2,
  Edit2,
  TrendingUp,
  RotateCcw,
  Check,
  Loader2,
  Receipt,
  Users,
  Coins,
  Package,
  Building2,
  SlidersHorizontal,
  Search,
  ShieldCheck
} from 'lucide-react';
import { db } from '../db/schema';
import {
  getLavoriAttivi,
  getLavoroPersoneAll,
  salvaVocePrezziario,
  eliminaVocePrezziario,
  ripristinaPrezziarioNazionale,
  aggiornaPrezziarioMassivo,
  salvaProprietario,
  softDeleteProprietario,
  salvaPersona,
  softDeletePersona,
  salvaSquadra,
  softDeleteSquadra,
  segnaLavoriSaldati,
  toggleStatoPagamentoLavoro,
  softDeleteLavoro,
  setImpostazione
} from '../db/queries';
import {
  VocePrezziario,
  Proprietario,
  Persona,
  Squadra,
  Lavoro
} from '../domain/types';
import { generaId } from '../utils/id';
import {
  elaboraEstrazioneMensile,
  FiltriEstrazione
} from '../domain/prezziario';
import type { VoceLavoroPdfV2 } from '../export/pdf';
import { esportaCsvLavoriV2 } from '../export/csv';
import { esportaBackupCompleto, ripristinaBackupCompleto } from '../export/backup';
import { tracciaEventoAnonimo } from '../utils/telemetry';
import { caricaAziendaDemo, rimuoviAziendaDemo } from '../db/seed';
import { EMPTY_ARRAY } from '../utils/empty';
import { SegmentedTabs } from '../components/SegmentedTabs';
import { GestioneMaterialiPanel } from '../components/GestioneMaterialiPanel';
import { Badge } from '../components/Badge';
import { Modal } from '../components/Modal';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { EmptyState } from '../components/EmptyState';
import { useToast } from '../components/toastContext';

type SottoSchedaGestione =
  | 'rendiconti'
  | 'squadre_persone_clienti'
  | 'prezziario'
  | 'materiali'
  | 'azienda_sistema';

export const Gestione: React.FC<{ schedaIniziale?: SottoSchedaGestione }> = ({ schedaIniziale }) => {
  const { mostraToast } = useToast();
  const [schedaAttiva, setSchedaAttiva] = useState<SottoSchedaGestione>(schedaIniziale || 'rendiconti');

  useEffect(() => {
    if (schedaIniziale) {
      queueMicrotask(() => setSchedaAttiva(schedaIniziale));
    }
  }, [schedaIniziale]);

  // Dati Dexie
  const lavori = useLiveQuery(() => getLavoriAttivi(), []) ?? EMPTY_ARRAY;
  const lavoroPersone = useLiveQuery(() => getLavoroPersoneAll(), []) ?? EMPTY_ARRAY;
  const proprietari = useLiveQuery(() => db.proprietari.filter((p) => !p.deletedAt).toArray(), []) ?? EMPTY_ARRAY;
  const persone = useLiveQuery(() => db.persone.filter((p) => !p.deletedAt).toArray(), []) ?? EMPTY_ARRAY;
  const squadre = useLiveQuery(() => db.squadre.filter((s) => !s.deletedAt).toArray(), []) ?? EMPTY_ARRAY;
  const terreni = useLiveQuery(() => db.terreni.filter((t) => !t.deletedAt).toArray(), []) ?? EMPTY_ARRAY;
  const attivitaList = useLiveQuery(() => db.attivita.toArray(), []) ?? EMPTY_ARRAY;
  const strumentiList = useLiveQuery(() => db.strumenti.toArray(), []) ?? EMPTY_ARRAY;
  const coltureList = useLiveQuery(() => db.colture.toArray(), []) ?? EMPTY_ARRAY;
  const prezziario = useLiveQuery(() => db.prezziario.toArray(), []) ?? EMPTY_ARRAY;
  const impostazioni = useLiveQuery(() => db.impostazioni.toArray(), []) ?? EMPTY_ARRAY;

  const impMap = useMemo(() => new Map(impostazioni.map((i) => [i.chiave, i.valore])), [impostazioni]);
  const aziendaNome = impMap.get('nomeAzienda') || 'ForTerra';
  const pIvaAzienda = impMap.get('codiceFiscalePIva') || impMap.get('pIvaAzienda') || '';
  const indirizzoAzienda = impMap.get('indirizzoAzienda') || '';
  const patentinoAzienda = impMap.get('patentinoFitoAzienda') || '';
  const prezzoCarbDb = String(impMap.get('prezzoCarburanteAgricoloEuroLitro') ?? '1.00');
  const haDatiDemo = Boolean(impMap.get('haDatiDemo'));

  const attivitaMap = useMemo(() => new Map(attivitaList.map((a) => [a.id, a])), [attivitaList]);
  const strumentiMap = useMemo(() => new Map(strumentiList.map((s) => [s.id, s])), [strumentiList]);

  const [oggiDate] = useState(() => new Date());
  const oggiStr = format(oggiDate, 'yyyy-MM-dd');

  // ================= SCHEDA 1: RENDICONTI ED ESTRAZIONI =================
  const [tipoPeriodo, setTipoPeriodo] = useState<'mese' | 'anno'>('mese');
  const [meseCorrente, setMeseCorrente] = useState<Date>(() => new Date());
  const [annoCorrente, setAnnoCorrente] = useState<number>(() => new Date().getFullYear());
  const [ambitoFiltro, setAmbitoFiltro] = useState<'tutti' | 'proprio' | 'terzi'>('tutti');
  const [clienteFiltroId, setClienteFiltroId] = useState<string>('');
  const [terrenoFiltroId, setTerrenoFiltroId] = useState<string>('');
  const [squadraFiltroId, setSquadraFiltroId] = useState<string>('');
  const [personaFiltroId, setPersonaFiltroId] = useState<string>('');
  const [statoSaldoFiltro, setStatoSaldoFiltro] = useState<'tutti' | 'da_saldare' | 'saldato'>('tutti');
  const [vistaRaggruppamento, setVistaRaggruppamento] = useState<'clienti' | 'persone' | 'terreni' | 'dettaglio'>('clienti');
  const [lavoroDaEliminareId, setLavoroDaEliminareId] = useState<string | null>(null);
  const [mostraFiltriRendiconto, setMostraFiltriRendiconto] = useState(false);
  const [sottoTabAnagrafiche, setSottoTabAnagrafiche] = useState<'clienti' | 'persone' | 'squadre'>('clienti');

  const filtriAvanzatiAttiviCount =
    (clienteFiltroId ? 1 : 0) +
    (terrenoFiltroId ? 1 : 0) +
    (squadraFiltroId ? 1 : 0) +
    (personaFiltroId ? 1 : 0) +
    (statoSaldoFiltro !== 'tutti' ? 1 : 0);

  const resetFiltriRendiconto = () => {
    setAmbitoFiltro('tutti');
    setClienteFiltroId('');
    setTerrenoFiltroId('');
    setSquadraFiltroId('');
    setPersonaFiltroId('');
    setStatoSaldoFiltro('tutti');
  };

  // I 4 interruttori configurabili per esportazione PDF/CSV
  const [opzMostraPrezzi, setOpzMostraPrezzi] = useState(true);
  const [opzMostraNomiOperatori, setOpzMostraNomiOperatori] = useState(false);
  const [opzMostraNoteStrumenti, setOpzMostraNoteStrumenti] = useState(true);
  const [opzMostraStatoSaldo, setOpzMostraStatoSaldo] = useState(true);

  const meseAnnoStr = format(meseCorrente, 'yyyy-MM');

  const anniDisponibili = useMemo(() => {
    const anniSet = new Set<number>();
    anniSet.add(oggiDate.getFullYear());
    for (const lav of lavori) {
      if (lav.data) {
        const y = parseInt(lav.data.slice(0, 4), 10);
        if (!isNaN(y)) anniSet.add(y);
      }
    }
    return Array.from(anniSet).sort((a, b) => b - a);
  }, [lavori, oggiDate]);

  const filtriEstrazione: FiltriEstrazione = useMemo(() => {
    return {
      periodoTipo: tipoPeriodo,
      meseAnno: tipoPeriodo === 'mese' ? meseAnnoStr : undefined,
      anno: tipoPeriodo === 'anno' ? annoCorrente : undefined,
      ambito: ambitoFiltro,
      clienteId: clienteFiltroId || undefined,
      terrenoId: terrenoFiltroId || undefined,
      squadraId: squadraFiltroId || undefined,
      personaIds: personaFiltroId ? [personaFiltroId] : undefined,
      statoPagamento: statoSaldoFiltro,
    };
  }, [tipoPeriodo, meseAnnoStr, annoCorrente, ambitoFiltro, clienteFiltroId, terrenoFiltroId, squadraFiltroId, personaFiltroId, statoSaldoFiltro]);

  const estrazione = useMemo(() => {
    return elaboraEstrazioneMensile({
      lavori,
      lavoroPersone,
      persone,
      terreni,
      proprietari,
      squadre,
      filtri: filtriEstrazione,
    });
  }, [lavori, lavoroPersone, persone, terreni, proprietari, squadre, filtriEstrazione]);

  // Azione rapida: Segna saldati tutti i lavori del mese per il committente filtrato
  const handleSaldaLavoriCommittente = async (lavoroIds: string[]) => {
    await segnaLavoriSaldati(lavoroIds);
    mostraToast({ messaggio: `${lavoroIds.length} lavorazioni segnate come saldate`, tipo: 'success' });
  };

  // Modale Modifica Lavoro Registrato (Bug #6 Fix)
  const [modalModificaLavoroAperto, setModalModificaLavoroAperto] = useState(false);
  const [lavoroInModifica, setLavoroInModifica] = useState<Lavoro | null>(null);
  const [modNote, setModNote] = useState('');
  const [modPrezzo, setModPrezzo] = useState<number>(0);
  const [modData, setModData] = useState('');

  // Dialog di conferma per operazioni su dati demo
  const [dialogDemoAperto, setDialogDemoAperto] = useState<null | 'carica' | 'ricarica' | 'azzera'>(null);

  const handleConfermaDemo = async () => {
    if (dialogDemoAperto === 'carica') {
      await caricaAziendaDemo();
      mostraToast({ messaggio: 'Azienda di prova caricata con successo', tipo: 'success' });
    } else if (dialogDemoAperto === 'ricarica') {
      await rimuoviAziendaDemo();
      await caricaAziendaDemo();
      mostraToast({ messaggio: 'Dati di prova ripristinati allo stato iniziale', tipo: 'success' });
    } else if (dialogDemoAperto === 'azzera') {
      await rimuoviAziendaDemo();
      mostraToast({ messaggio: 'Dati di prova rimossi', tipo: 'success' });
    }
    setDialogDemoAperto(null);
  };

  const [salvandoModLavoro, setSalvandoModLavoro] = useState(false);

  const apriModificaLavoro = (lav: Lavoro) => {
    setLavoroInModifica(lav);
    setModNote(lav.note || '');
    setModPrezzo(lav.prezzoFinale || 0);
    setModData(lav.data);
    setModalModificaLavoroAperto(true);
  };

  const handleSalvaModificaLavoro = async () => {
    if (!lavoroInModifica) return;
    if (!modData) {
      mostraToast({ messaggio: 'La data del lavoro è obbligatoria', tipo: 'warning' });
      return;
    }
    const prezzo = typeof modPrezzo === 'number'
      ? modPrezzo
      : parseFloat(String(modPrezzo || '').replace(',', '.'));
    if (isNaN(prezzo) || prezzo < 0) {
      mostraToast({ messaggio: 'Il prezzo finale non può essere negativo', tipo: 'warning' });
      return;
    }
    try {
      setSalvandoModLavoro(true);
      await db.lavori.update(lavoroInModifica.id, {
        note: modNote.trim() || undefined,
        prezzoFinale: Number(prezzo.toFixed(2)),
        data: modData,
        updatedAt: new Date().toISOString(),
      });
      setModalModificaLavoroAperto(false);
      mostraToast({ messaggio: 'Registrazione lavoro aggiornata', tipo: 'success' });
    } catch (err) {
      console.error(err);
      mostraToast({ messaggio: 'Errore durante l\'aggiornamento del lavoro', tipo: 'error' });
    } finally {
      setSalvandoModLavoro(false);
    }
  };

  const handleEsportaPdfRendiconto = async () => {
    const periodoLabel = tipoPeriodo === 'mese'
      ? format(meseCorrente, 'MMMM yyyy', { locale: it })
      : `Anno ${annoCorrente}`;
    const titolo = `Rendiconto Lavorazioni — ${periodoLabel}`;
    const filtriText = `Filtri applicati: Periodo ${periodoLabel} · Ambito ${
      ambitoFiltro === 'terzi' ? 'Conto terzi' : ambitoFiltro === 'proprio' ? 'Azienda propria' : 'Tutti'
    }${clienteFiltroId ? ' · Committente specifico' : ''}${personaFiltroId ? ' · Singolo operatore' : ''}`;

    const vociPdf: VoceLavoroPdfV2[] = estrazione.righe.map((r) => {
      const att = attivitaMap.get(r.lavoro.attivitaId)?.nome || r.lavoro.attivitaId;
      const mezzo = strumentiMap.get(r.lavoro.strumentoId)?.nome || r.lavoro.modalita;
      const opNomi = r.personeCoinvolte.map((p) => `${p.persona.nome} (${p.quota} gg)`).join(', ');
      const terrainName = r.terreno?.nome || 'Campo';
      const clienteOTerreno = r.cliente?.tipo === 'terzo'
        ? `${r.cliente.nome} · ${terrainName}`
        : terrainName;
      const statoPagamento = r.lavoro.tipo !== 'terzi'
        ? 'Interno'
        : r.lavoro.statoPagamento === 'saldato'
          ? 'Saldato'
          : 'Da saldare';

      return {
        data: r.lavoro.data,
        clienteOTerreno,
        attivita: att,
        mezzoOStrumento: mezzo,
        operatori: opNomi,
        giornateUomo: r.quotaPersonaSelezionata ?? r.lavoro.giornateUomoTotali,
        superficieHa: r.lavoro.superficieLavorataHa,
        importoEuro: r.valoreProQuotaEuro ?? r.lavoro.prezzoFinale,
        statoPagamento,
        note: r.lavoro.note,
      };
    });

    const { generaPdfRendicontoLavori } = await import('../export/pdf');
    generaPdfRendicontoLavori({
      azienda: { nome: aziendaNome, pIva: pIvaAzienda, indirizzo: indirizzoAzienda },
      titoloReport: titolo,
      sottotitoloFiltri: filtriText,
      opzioni: {
        mostraPrezzi: opzMostraPrezzi,
        mostraNomiOperatori: opzMostraNomiOperatori,
        mostraNoteStrumenti: opzMostraNoteStrumenti,
        mostraStatoPagamento: opzMostraStatoSaldo,
      },
      voci: vociPdf,
      totali: {
        lavoriCount: estrazione.totali.lavoriCount,
        giornateUomoTotali: estrazione.totali.giornateUomoTotali,
        importoTotaleEuro: estrazione.totali.valoreTotaleEuro,
        daSaldareEuro: estrazione.totali.daSaldareEuro,
      },
    });
    tracciaEventoAnonimo('export_generato');
  };

  const handleEsportaCsvRendiconto = () => {
    const periodoSlug = tipoPeriodo === 'mese'
      ? format(meseCorrente, 'yyyy_MM')
      : `anno_${annoCorrente}`;
    const vociPdf: VoceLavoroPdfV2[] = estrazione.righe.map((r) => {
      const att = attivitaMap.get(r.lavoro.attivitaId)?.nome || r.lavoro.attivitaId;
      const mezzo = strumentiMap.get(r.lavoro.strumentoId)?.nome || r.lavoro.modalita;
      const opNomi = r.personeCoinvolte.map((p) => `${p.persona.nome} (${p.quota} gg)`).join(', ');
      const terrainName = r.terreno?.nome || 'Campo';
      const clienteOTerreno = r.cliente?.tipo === 'terzo'
        ? `${r.cliente.nome} · ${terrainName}`
        : terrainName;
      const statoPagamento = r.lavoro.tipo !== 'terzi'
        ? 'Interno'
        : r.lavoro.statoPagamento === 'saldato'
          ? 'Saldato'
          : 'Da saldare';

      return {
        data: r.lavoro.data,
        clienteOTerreno,
        attivita: att,
        mezzoOStrumento: mezzo,
        operatori: opNomi,
        giornateUomo: r.quotaPersonaSelezionata ?? r.lavoro.giornateUomoTotali,
        superficieHa: r.lavoro.superficieLavorataHa,
        importoEuro: r.valoreProQuotaEuro ?? r.lavoro.prezzoFinale,
        statoPagamento,
        note: r.lavoro.note,
      };
    });

    esportaCsvLavoriV2(
      vociPdf,
      {
        mostraPrezzi: opzMostraPrezzi,
        mostraNomiOperatori: opzMostraNomiOperatori,
        mostraNoteStrumenti: opzMostraNoteStrumenti,
        mostraStatoPagamento: opzMostraStatoSaldo,
      },
      `rendiconto_lavori_${periodoSlug}`
    );
    tracciaEventoAnonimo('export_generato');
  };

  // ================= SCHEDA 2: SQUADRE, PERSONE E CLIENTI =================
  const [modalPersonaAperto, setModalPersonaAperto] = useState(false);
  const [personaForm, setPersonaForm] = useState<Partial<Persona>>({});
  const [personaDaEliminareId, setPersonaDaEliminareId] = useState<string | null>(null);

  const [modalSquadraAperto, setModalSquadraAperto] = useState(false);
  const [squadraForm, setSquadraForm] = useState<Partial<Squadra>>({ personaIds: [] });
  const [squadraDaEliminareId, setSquadraDaEliminareId] = useState<string | null>(null);

  const [modalClienteAperto, setModalClienteAperto] = useState(false);
  const [clienteForm, setClienteForm] = useState<Partial<Proprietario>>({ tipo: 'terzo', adeguamentoPrezziarioPct: 0 });
  const [clienteDaEliminareId, setClienteDaEliminareId] = useState<string | null>(null);

  const [backupRipristinoDaConfermare, setBackupRipristinoDaConfermare] = useState<any | null>(null);

  const [salvandoPersona, setSalvandoPersona] = useState(false);
  const [salvandoSquadra, setSalvandoSquadra] = useState(false);
  const [salvandoCliente, setSalvandoCliente] = useState(false);

  const handleSalvaPersona = async () => {
    if (!personaForm.nome?.trim()) {
      mostraToast({ messaggio: 'Inserisci il nome del collaboratore', tipo: 'warning' });
      return;
    }
    try {
      setSalvandoPersona(true);
      await salvaPersona({
        id: personaForm.id || generaId('per'),
        nome: personaForm.nome.trim(),
        ruolo: personaForm.ruolo?.trim() || undefined,
        telefono: personaForm.telefono?.trim() || undefined,
        patentinoFitoNumero: personaForm.patentinoFitoNumero?.trim() || undefined,
        patentinoScadenza: personaForm.patentinoScadenza || undefined,
        isDemo: false,
        deletedAt: null,
      });
      setModalPersonaAperto(false);
      mostraToast({ messaggio: 'Collaboratore salvato', tipo: 'success' });
    } catch (err) {
      console.error(err);
      mostraToast({ messaggio: 'Errore durante il salvataggio del collaboratore', tipo: 'error' });
    } finally {
      setSalvandoPersona(false);
    }
  };

  const handleSalvaSquadra = async () => {
    if (!squadraForm.nome?.trim() || !squadraForm.personaIds || squadraForm.personaIds.length === 0) {
      mostraToast({ messaggio: 'Inserisci un nome e seleziona almeno un componente per la squadra', tipo: 'warning' });
      return;
    }
    try {
      setSalvandoSquadra(true);
      await salvaSquadra({
        id: squadraForm.id || generaId('sq'),
        nome: squadraForm.nome.trim(),
        personaIds: squadraForm.personaIds,
        isDemo: false,
        deletedAt: null,
      });
      setModalSquadraAperto(false);
      mostraToast({ messaggio: 'Squadra salvata', tipo: 'success' });
    } catch (err) {
      console.error(err);
      mostraToast({ messaggio: 'Errore durante il salvataggio della squadra', tipo: 'error' });
    } finally {
      setSalvandoSquadra(false);
    }
  };

  const togglePersonaInSquadra = (pId: string) => {
    setSquadraForm((prev) => {
      const arr = prev.personaIds || [];
      if (arr.includes(pId)) return { ...prev, personaIds: arr.filter((id) => id !== pId) };
      else return { ...prev, personaIds: [...arr, pId] };
    });
  };

  const handleSalvaCliente = async () => {
    if (!clienteForm.nome?.trim()) {
      mostraToast({ messaggio: 'Inserisci la denominazione del committente', tipo: 'warning' });
      return;
    }
    const sconto = typeof clienteForm.adeguamentoPrezziarioPct === 'number'
      ? clienteForm.adeguamentoPrezziarioPct
      : parseFloat(String(clienteForm.adeguamentoPrezziarioPct || '0').replace(',', '.')) || 0;

    try {
      setSalvandoCliente(true);
      await salvaProprietario({
        id: clienteForm.id || generaId('prop'),
        nome: clienteForm.nome.trim(),
        tipo: clienteForm.tipo || 'terzo',
        codiceFiscalePIva: clienteForm.codiceFiscalePIva?.trim() || undefined,
        indirizzo: clienteForm.indirizzo?.trim() || undefined,
        telefono: clienteForm.telefono?.trim() || undefined,
        email: clienteForm.email?.trim() || undefined,
        adeguamentoPrezziarioPct: sconto,
        note: clienteForm.note?.trim() || undefined,
        isDemo: false,
        deletedAt: null,
      });
      setModalClienteAperto(false);
      mostraToast({ messaggio: 'Committente salvato', tipo: 'success' });
    } catch (err) {
      console.error(err);
      mostraToast({ messaggio: 'Errore durante il salvataggio del committente', tipo: 'error' });
    } finally {
      setSalvandoCliente(false);
    }
  };

  // ================= SCHEDA 3: PREZZIARIO UNICO =================
  const [filtroColturaPrezzi, setFiltroColturaPrezzi] = useState<string>('tutte');
  const [ricercaPrezzi, setRicercaPrezzi] = useState<string>('');
  const [modalAdeguamentoAperto, setModalAdeguamentoAperto] = useState(false);
  const [percentualeAdeguamento, setPercentualeAdeguamento] = useState<number>(5);

  // Modale e gestione nuova voce prezziario
  const [modalNuovaVocePrezziarioAperto, setModalNuovaVocePrezziarioAperto] = useState(false);
  const [salvandoVocePrezziario, setSalvandoVocePrezziario] = useState(false);
  const [voceDaEliminareId, setVoceDaEliminareId] = useState<string | null>(null);
  const [dialogRipristinaPrezziarioAperto, setDialogRipristinaPrezziarioAperto] = useState(false);
  const [ripristinandoPrezziario, setRipristinandoPrezziario] = useState(false);

  const handleRipristinaPrezziarioNazionale = async () => {
    try {
      setRipristinandoPrezziario(true);
      const count = await ripristinaPrezziarioNazionale();
      setDialogRipristinaPrezziarioAperto(false);
      mostraToast({
        messaggio: `Prezziario reimpostato con i valori medi nazionali di riferimento (${count} voci)`,
        tipo: 'success',
      });
    } catch (e) {
      console.error(e);
      mostraToast({ messaggio: 'Errore durante il ripristino del prezziario', tipo: 'error' });
    } finally {
      setRipristinandoPrezziario(false);
    }
  };
  const [vocePrezziarioForm, setVocePrezziarioForm] = useState<Partial<VocePrezziario>>({
    id: '',
    nome: '',
    attivitaId: '',
    colturaId: '*',
    strumentoId: '',
    modalitaCalcolo: 'per_persona',
    importoGiornata: 100,
    importoMezzaGiornata: 55,
    importoPerEttaro: 0,
  });

  const apriNuovaVocePrezziario = () => {
    const primaAtt = attivitaList[0];
    const defaultAtt = primaAtt?.id || 'potatura_secca';
    const defaultNome = primaAtt?.nome || 'Potatura secca';
    setVocePrezziarioForm({
      id: generaId('prz'),
      nome: defaultNome,
      attivitaId: defaultAtt,
      colturaId: filtroColturaPrezzi !== 'tutte' ? filtroColturaPrezzi : '*',
      strumentoId: strumentiList[0]?.id || 'manuale',
      modalitaCalcolo: 'per_persona',
      importoGiornata: 100,
      importoMezzaGiornata: 55,
      importoPerEttaro: 0,
      validaDal: oggiStr,
      isSistema: false,
      modificataDallUtente: true,
    });
    setModalNuovaVocePrezziarioAperto(true);
  };

  const apriModificaVocePrezziario = (voce: VocePrezziario) => {
    const nomeAttivita = attivitaMap.get(voce.attivitaId)?.nome;
    setVocePrezziarioForm({
      ...voce,
      nome: voce.nome || nomeAttivita || voce.attivitaId,
    });
    setModalNuovaVocePrezziarioAperto(true);
  };

  const handleSalvaVocePrezziario = async () => {
    const nomeTariffa = vocePrezziarioForm.nome?.trim();
    if (!nomeTariffa) {
      mostraToast({ messaggio: 'Inserisci il nome della tariffa', tipo: 'warning' });
      return;
    }
    if (!vocePrezziarioForm.attivitaId || !vocePrezziarioForm.strumentoId) {
      mostraToast({ messaggio: 'Seleziona lavorazione e strumento/mezzo', tipo: 'warning' });
      return;
    }
    const impG = typeof vocePrezziarioForm.importoGiornata === 'number'
      ? vocePrezziarioForm.importoGiornata
      : parseFloat(String(vocePrezziarioForm.importoGiornata || 0).replace(',', '.'));
    const impM = typeof vocePrezziarioForm.importoMezzaGiornata === 'number'
      ? vocePrezziarioForm.importoMezzaGiornata
      : parseFloat(String(vocePrezziarioForm.importoMezzaGiornata || 0).replace(',', '.'));
    const impHa = typeof vocePrezziarioForm.importoPerEttaro === 'number'
      ? vocePrezziarioForm.importoPerEttaro
      : parseFloat(String(vocePrezziarioForm.importoPerEttaro || 0).replace(',', '.'));
    const minUscita =
      vocePrezziarioForm.minimoUscitaEuro !== undefined &&
      String(vocePrezziarioForm.minimoUscitaEuro) !== ''
        ? parseFloat(String(vocePrezziarioForm.minimoUscitaEuro).replace(',', '.'))
        : undefined;

    if (isNaN(impG) || impG < 0 || isNaN(impM) || impM < 0) {
      mostraToast({ messaggio: 'Inserisci importi validi maggiori o uguali a zero', tipo: 'warning' });
      return;
    }

    try {
      setSalvandoVocePrezziario(true);
      const isNuova = !prezziario.some((p) => p.id === vocePrezziarioForm.id);
      await salvaVocePrezziario({
        id: vocePrezziarioForm.id || generaId('prz'),
        seedId: vocePrezziarioForm.seedId,
        versioneSeed: vocePrezziarioForm.versioneSeed,
        nome: nomeTariffa,
        attivitaId: vocePrezziarioForm.attivitaId,
        colturaId: vocePrezziarioForm.colturaId || '*',
        strumentoId: vocePrezziarioForm.strumentoId,
        modalitaCalcolo: vocePrezziarioForm.modalitaCalcolo || 'per_persona',
        importoGiornata: Number(impG.toFixed(2)),
        importoMezzaGiornata: Number(impM.toFixed(2)),
        importoPerEttaro: Number((impHa || 0).toFixed(2)),
        minimoUscitaEuro:
          minUscita !== undefined && !isNaN(minUscita) && minUscita > 0
            ? Number(minUscita.toFixed(2))
            : undefined,
        validaDal: vocePrezziarioForm.validaDal || oggiStr,
        validaAl: vocePrezziarioForm.validaAl,
        isSistema: vocePrezziarioForm.isSistema ?? false,
        modificataDallUtente: true,
      });
      setModalNuovaVocePrezziarioAperto(false);
      mostraToast({ messaggio: isNuova ? 'Nuova tariffa inserita nel prezziario' : 'Tariffa aggiornata con successo', tipo: 'success' });
    } catch (e) {
      console.error(e);
      mostraToast({ messaggio: 'Errore durante il salvataggio della voce di prezziario', tipo: 'error' });
    } finally {
      setSalvandoVocePrezziario(false);
    }
  };

  const handleEliminaVocePrezziario = async (id: string) => {
    try {
      await eliminaVocePrezziario(id);
      setVoceDaEliminareId(null);
      mostraToast({ messaggio: 'Voce eliminata dal prezziario', tipo: 'success' });
    } catch (e) {
      console.error(e);
      mostraToast({ messaggio: 'Errore durante l\'eliminazione della tariffa', tipo: 'error' });
    }
  };

  const prezziarioFiltrato = useMemo(() => {
    const q = ricercaPrezzi.trim().toLowerCase();
    return prezziario.filter((p) => {
      if (filtroColturaPrezzi !== 'tutte' && p.colturaId !== filtroColturaPrezzi && p.colturaId !== '*') return false;
      if (q) {
        const att = attivitaMap.get(p.attivitaId)?.nome || '';
        const str = strumentiMap.get(p.strumentoId)?.nome || '';
        const hay = `${p.nome || ''} ${att} ${str} ${p.colturaId}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [prezziario, filtroColturaPrezzi, ricercaPrezzi, attivitaMap, strumentiMap]);

  const aggiornaVoceInline = async (voce: VocePrezziario, campo: keyof VocePrezziario, valore: number) => {
    if (isNaN(valore) || valore < 0) {
      mostraToast({ messaggio: 'Importo non valido', tipo: 'warning' });
      return;
    }
    if (voce[campo] === valore) return;

    const aggiornata: VocePrezziario = {
      ...voce,
      [campo]: valore,
      modificataDallUtente: true,
    };
    await salvaVocePrezziario(aggiornata);
    mostraToast({ messaggio: 'Tariffa prezziario aggiornata', tipo: 'success' });
  };

  const handleApplicaAdeguamentoMassivo = async () => {
    if (percentualeAdeguamento === 0) {
      mostraToast({ messaggio: 'Inserisci una percentuale diversa da zero', tipo: 'warning' });
      return;
    }
    const n = await aggiornaPrezziarioMassivo(percentualeAdeguamento);
    setModalAdeguamentoAperto(false);
    mostraToast({
      messaggio: `Adeguamento del ${percentualeAdeguamento > 0 ? '+' : ''}${percentualeAdeguamento}% applicato a ${n} voci`,
      tipo: 'success',
    });
  };

  // ================= SCHEDA 4/5: AZIENDA E SISTEMA =================
  const [formAziendaNome, setFormAziendaNome] = useState(aziendaNome);
  const [formPIva, setFormPIva] = useState(pIvaAzienda);
  const [formIndirizzo, setFormIndirizzo] = useState(indirizzoAzienda);
  const [formPatentino, setFormPatentino] = useState(patentinoAzienda);
  const [formCarburanteEuro, setFormCarburanteEuro] = useState(prezzoCarbDb);
  const [salvandoAzienda, setSalvandoAzienda] = useState(false);
  const aziendaInitRef = useRef(false);

  useEffect(() => {
    if (
      !aziendaInitRef.current &&
      (aziendaNome !== 'ForTerra' || pIvaAzienda || indirizzoAzienda || patentinoAzienda || prezzoCarbDb !== '1.10')
    ) {
      aziendaInitRef.current = true;
      queueMicrotask(() => {
        setFormAziendaNome(aziendaNome || '');
        setFormPIva(pIvaAzienda || '');
        setFormIndirizzo(indirizzoAzienda || '');
        setFormPatentino(patentinoAzienda || '');
        setFormCarburanteEuro(prezzoCarbDb || '1.10');
      });
    }
  }, [aziendaNome, pIvaAzienda, indirizzoAzienda, patentinoAzienda, prezzoCarbDb]);

  const handleSalvaDatiAzienda = async () => {
    const carbParsed = parseFloat((formCarburanteEuro || '1.00').replace(',', '.'));
    if (isNaN(carbParsed) || carbParsed <= 0) {
      mostraToast({ messaggio: 'Inserisci un prezzo carburante UMA valido (€/L > 0)', tipo: 'warning' });
      return;
    }

    try {
      setSalvandoAzienda(true);
      await db.transaction('rw', [db.impostazioni, db.proprietari], async () => {
        await setImpostazione('nomeAzienda', formAziendaNome.trim());
        await setImpostazione('codiceFiscalePIva', formPIva.trim());
        await setImpostazione('indirizzoAzienda', formIndirizzo.trim());
        await setImpostazione('patentinoFitoAzienda', formPatentino.trim());
        await setImpostazione('prezzoCarburanteAgricoloEuroLitro', carbParsed.toFixed(2));

        const propIo = await db.proprietari.filter(p => !p.deletedAt && p.tipo === 'io').first();
        if (propIo) {
          await db.proprietari.update(propIo.id, {
            nome: formAziendaNome.trim() || propIo.nome,
            codiceFiscalePIva: formPIva.trim() || undefined,
            indirizzo: formIndirizzo.trim() || undefined,
          });
        }
      });
      mostraToast({ messaggio: 'Dati aziendali e costo gasolio aggiornati', tipo: 'success' });
    } catch (err) {
      console.error(err);
      mostraToast({ messaggio: 'Errore durante il salvataggio dei dati aziendali', tipo: 'error' });
    } finally {
      setSalvandoAzienda(false);
    }
  };

  return (
    <div className="pb-[calc(6rem+env(safe-area-inset-bottom,0px))] md:pb-12 max-w-7xl mx-auto pl-[max(1rem,env(safe-area-inset-left,0px))] pr-[max(1rem,env(safe-area-inset-right,0px))] sm:px-6 pt-4 space-y-5">
      {/* Testata e selettore 5 schede (100% visibili anche su iPhone senza scroll orizzontale) */}
      <div className="space-y-3 border-b border-[#D8D4C8] pb-4">
        <div>
          <h1 className="font-display text-2xl sm:text-[26px] font-semibold text-[#1C1917] tracking-tight">
            Gestione &amp; Rendicontazione
          </h1>
          <p className="text-xs sm:text-sm text-[#57534E]">
            Estratti conto terzi, presenze, tariffe, materiali, dati azienda e backup offline
          </p>
        </div>

        <SegmentedTabs<SottoSchedaGestione>
          tabs={[
            { id: 'rendiconti', label: 'Rendiconti', icon: Receipt },
            { id: 'squadre_persone_clienti', label: 'Anagrafiche', icon: Users },
            { id: 'prezziario', label: 'Prezziario', icon: Coins },
            { id: 'materiali', label: 'Materiali', icon: Package },
            { id: 'azienda_sistema', label: 'Azienda & Backup', icon: Building2 },
          ]}
          activeTab={schedaAttiva}
          onChange={setSchedaAttiva}
        />
      </div>

      {/* ================= SCHEDA: BASE DATI MATERIALI & COSTI ================= */}
      {schedaAttiva === 'materiali' && <GestioneMaterialiPanel />}

      {/* ================= SCHEDA 1: RENDICONTI ED ESTRAZIONI ================= */}
      {schedaAttiva === 'rendiconti' && (
        <div className="space-y-4">
          {/* 1. Barra compatta Periodo + Ambito Rapido + Esportazioni */}
          <div className="bg-white rounded-[14px] border border-[#D8D4C8] p-3.5 sm:p-4 space-y-3 shadow-2xs">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center justify-between sm:justify-start gap-2.5">
                {/* Selettore tipologia estrazione: Mese vs Anno */}
                <div className="inline-flex p-0.5 bg-[#EFECE4] rounded-[10px] border border-[#D8D4C8] text-xs font-semibold">
                  <button
                    type="button"
                    onClick={() => setTipoPeriodo('mese')}
                    className={`px-3 py-1.5 rounded-[7px] transition-colors cursor-pointer ${
                      tipoPeriodo === 'mese'
                        ? 'bg-[#244235] text-white shadow-2xs'
                        : 'text-[#57534E] hover:text-[#1C1917]'
                    }`}
                  >
                    Mensile
                  </button>
                  <button
                    type="button"
                    onClick={() => setTipoPeriodo('anno')}
                    className={`px-3 py-1.5 rounded-[7px] transition-colors cursor-pointer ${
                      tipoPeriodo === 'anno'
                        ? 'bg-[#244235] text-white shadow-2xs'
                        : 'text-[#57534E] hover:text-[#1C1917]'
                    }`}
                  >
                    Annuale
                  </button>
                </div>

                {/* Navigatore Periodo */}
                {tipoPeriodo === 'mese' ? (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setMeseCorrente(subMonths(meseCorrente, 1))}
                      className="w-9 h-9 rounded-[9px] border border-[#D8D4C8] hover:bg-[#F7F6F2] flex items-center justify-center cursor-pointer text-[#1C1917]"
                      aria-label="Mese precedente"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <div className="font-display text-sm sm:text-base font-semibold text-[#1C1917] capitalize min-w-[135px] sm:min-w-[160px] text-center">
                      {format(meseCorrente, 'MMMM yyyy', { locale: it })}
                    </div>
                    <button
                      type="button"
                      onClick={() => setMeseCorrente(addMonths(meseCorrente, 1))}
                      className="w-9 h-9 rounded-[9px] border border-[#D8D4C8] hover:bg-[#F7F6F2] flex items-center justify-center cursor-pointer text-[#1C1917]"
                      aria-label="Mese successivo"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setAnnoCorrente((prev) => prev - 1)}
                      className="w-9 h-9 rounded-[9px] border border-[#D8D4C8] hover:bg-[#F7F6F2] flex items-center justify-center cursor-pointer text-[#1C1917]"
                      aria-label="Anno precedente"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <select
                      value={annoCorrente}
                      onChange={(e) => setAnnoCorrente(Number(e.target.value))}
                      aria-label="Seleziona annata"
                      className="h-9 px-3 bg-[#F7F6F2] border border-[#D8D4C8] rounded-[9px] text-sm font-bold text-[#1C1917] cursor-pointer min-w-[125px] text-center"
                    >
                      {anniDisponibili.map((y) => (
                        <option key={y} value={y}>
                          Annata {y}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => setAnnoCorrente((prev) => prev + 1)}
                      className="w-9 h-9 rounded-[9px] border border-[#D8D4C8] hover:bg-[#F7F6F2] flex items-center justify-center cursor-pointer text-[#1C1917]"
                      aria-label="Anno successivo"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>

              {/* Pulsanti Stampa PDF e Scarica CSV */}
              <div className="flex items-center gap-2 w-full md:w-auto">
                <button
                  type="button"
                  onClick={handleEsportaPdfRendiconto}
                  className="flex-1 md:flex-initial h-10 px-3.5 sm:px-4 rounded-[10px] bg-[#244235] hover:bg-[#1A3127] text-white text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer shadow-2xs"
                  title={`Esporta report PDF per ${tipoPeriodo === 'mese' ? format(meseCorrente, 'MMMM yyyy', { locale: it }) : `l'anno ${annoCorrente}`}`}
                >
                  <FileDown className="w-4 h-4 text-[#E8CFA8]" />
                  <span>Stampa PDF</span>
                </button>
                <button
                  type="button"
                  onClick={handleEsportaCsvRendiconto}
                  className="h-10 px-3.5 rounded-[10px] border border-[#D8D4C8] hover:bg-[#F7F6F2] text-[#1C1917] text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
                  title={`Scarica CSV per ${tipoPeriodo === 'mese' ? format(meseCorrente, 'MMMM yyyy', { locale: it }) : `l'anno ${annoCorrente}`}`}
                >
                  <Download className="w-4 h-4 text-[#57534E]" />
                  <span>CSV</span>
                </button>
              </div>
            </div>

            {/* Scelta rapida Ambito + pulsante apertura Filtri Avanzati */}
            <div className="pt-2.5 border-t border-[#EFECE4] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="grid grid-cols-3 sm:inline-flex p-0.5 bg-[#F7F6F2] rounded-[9px] border border-[#D8D4C8] text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => setAmbitoFiltro('tutti')}
                  className={`px-2.5 py-1.5 rounded-[7px] transition-colors cursor-pointer text-center ${
                    ambitoFiltro === 'tutti'
                      ? 'bg-[#244235] text-white shadow-2xs'
                      : 'text-[#57534E] hover:text-[#1C1917]'
                  }`}
                >
                  Tutti ({estrazione.totali.lavoriCount})
                </button>
                <button
                  type="button"
                  onClick={() => setAmbitoFiltro('terzi')}
                  className={`px-2.5 py-1.5 rounded-[7px] transition-colors cursor-pointer text-center ${
                    ambitoFiltro === 'terzi'
                      ? 'bg-[#244235] text-white shadow-2xs'
                      : 'text-[#57534E] hover:text-[#1C1917]'
                  }`}
                >
                  Conto terzi
                </button>
                <button
                  type="button"
                  onClick={() => setAmbitoFiltro('proprio')}
                  className={`px-2.5 py-1.5 rounded-[7px] transition-colors cursor-pointer text-center ${
                    ambitoFiltro === 'proprio'
                      ? 'bg-[#244235] text-white shadow-2xs'
                      : 'text-[#57534E] hover:text-[#1C1917]'
                  }`}
                >
                  Azienda propria
                </button>
              </div>

              <div className="flex items-center justify-between sm:justify-end gap-2">
                {filtriAvanzatiAttiviCount > 0 && (
                  <button
                    type="button"
                    onClick={resetFiltriRendiconto}
                    className="text-xs font-semibold text-[#7C5018] hover:underline cursor-pointer"
                  >
                    Azzera filtri ({filtriAvanzatiAttiviCount})
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setMostraFiltriRendiconto((prev) => !prev)}
                  className={`h-9 px-3 rounded-[9px] border text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
                    mostraFiltriRendiconto || filtriAvanzatiAttiviCount > 0
                      ? 'bg-[#E7EFEA] border-[#BFD5C8] text-[#244235]'
                      : 'bg-[#F7F6F2] border-[#D8D4C8] text-[#57534E] hover:text-[#1C1917]'
                  }`}
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  <span>Filtri e opzioni PDF</span>
                  {filtriAvanzatiAttiviCount > 0 && (
                    <span className="px-1.5 py-0.5 rounded-full bg-[#C98B3C] text-[#1C1917] text-[10px] font-bold leading-none tabular-nums">
                      {filtriAvanzatiAttiviCount}
                    </span>
                  )}
                  {mostraFiltriRendiconto ? (
                    <ChevronUp className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>
            </div>

            {/* Pannello espandibile: Filtri avanzati + Opzioni foglio di stampa */}
            {mostraFiltriRendiconto && (
              <div className="pt-3 border-t border-[#D8D4C8] space-y-3.5 animate-fade-in">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 text-xs">
                  <div>
                    <label className="text-[#57534E] font-medium block mb-1">Committente</label>
                    <select
                      value={clienteFiltroId}
                      onChange={(e) => setClienteFiltroId(e.target.value)}
                      className="w-full h-9.5 px-2.5 bg-[#F7F6F2] border border-[#D8D4C8] rounded-[9px]"
                    >
                      <option value="">Tutti i committenti</option>
                      {proprietari.filter((p) => p.tipo === 'terzo').map((p) => (
                        <option key={p.id} value={p.id}>{p.nome}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="text-[#57534E] font-medium block mb-1">Appezzamento</label>
                    <select
                      value={terrenoFiltroId}
                      onChange={(e) => setTerrenoFiltroId(e.target.value)}
                      className="w-full h-9.5 px-2.5 bg-[#F7F6F2] border border-[#D8D4C8] rounded-[9px]"
                    >
                      <option value="">Tutti i terreni</option>
                      {terreni.map((t) => (
                        <option key={t.id} value={t.id}>{t.nome}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="text-[#57534E] font-medium block mb-1">Squadra</label>
                    <select
                      value={squadraFiltroId}
                      onChange={(e) => setSquadraFiltroId(e.target.value)}
                      className="w-full h-9.5 px-2.5 bg-[#F7F6F2] border border-[#D8D4C8] rounded-[9px]"
                    >
                      <option value="">Tutte le squadre</option>
                      {squadre.map((s) => (
                        <option key={s.id} value={s.id}>{s.nome}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="text-[#57534E] font-medium block mb-1">Singola Persona</label>
                    <select
                      value={personaFiltroId}
                      onChange={(e) => setPersonaFiltroId(e.target.value)}
                      className="w-full h-9.5 px-2.5 bg-[#F7F6F2] border border-[#D8D4C8] rounded-[9px] font-semibold text-[#244235]"
                    >
                      <option value="">Tutte le persone</option>
                      {persone.map((p) => (
                        <option key={p.id} value={p.id}>{p.nome}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="text-[#57534E] font-medium block mb-1">Stato saldo</label>
                    <select
                      value={statoSaldoFiltro}
                      onChange={(e) => setStatoSaldoFiltro(e.target.value as any)}
                      className="w-full h-9.5 px-2.5 bg-[#F7F6F2] border border-[#D8D4C8] rounded-[9px]"
                    >
                      <option value="tutti">Tutti</option>
                      <option value="da_saldare">Da saldare</option>
                      <option value="saldato">Saldato</option>
                    </select>
                  </div>
                </div>

                {/* I 4 interruttori configurabili prima della stampa PDF/CSV */}
                <div className="p-3 rounded-[10px] bg-[#F7F6F2] border border-[#D8D4C8] space-y-2 text-xs">
                  <span className="font-bold text-[#1C1917] block">Opzioni foglio di stampa PDF / CSV:</span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={opzMostraPrezzi}
                        onChange={(e) => setOpzMostraPrezzi(e.target.checked)}
                        className="w-4 h-4 rounded accent-[#244235]"
                      />
                      <span>Mostra importi in Euro</span>
                    </label>

                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={opzMostraNomiOperatori}
                        onChange={(e) => setOpzMostraNomiOperatori(e.target.checked)}
                        className="w-4 h-4 rounded accent-[#244235]"
                      />
                      <span>Mostra nomi singoli operatori</span>
                    </label>

                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={opzMostraNoteStrumenti}
                        onChange={(e) => setOpzMostraNoteStrumenti(e.target.checked)}
                        className="w-4 h-4 rounded accent-[#244235]"
                      />
                      <span>Mostra attrezzi e note</span>
                    </label>

                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={opzMostraStatoSaldo}
                        onChange={(e) => setOpzMostraStatoSaldo(e.target.checked)}
                        className="w-4 h-4 rounded accent-[#244235]"
                      />
                      <span>Includi stato saldi</span>
                    </label>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* 2. KPI Riepilogo subito sopra la piega */}
          <div className="space-y-2">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
              <div className="p-3 sm:p-3.5 bg-[#F7F6F2] rounded-[12px] border border-[#D8D4C8] shadow-2xs border-l-4 border-l-[#244235]">
                <div className="text-[11px] sm:text-xs text-[#57534E] font-semibold">Giornate uomo</div>
                <div className="text-lg sm:text-xl font-extrabold text-[#244235] tabular-nums mt-0.5">
                  {estrazione.totali.giornateUomoTotali} <span className="text-xs font-normal">gg</span>
                </div>
              </div>
              <div className="p-3 sm:p-3.5 bg-white rounded-[12px] border border-[#D8D4C8] shadow-2xs">
                <div className="text-[11px] sm:text-xs text-[#57534E] font-semibold">Valore totale</div>
                <div className="text-lg sm:text-xl font-extrabold text-[#1C1917] tabular-nums mt-0.5">
                  {estrazione.totali.valoreTotaleEuro.toFixed(2)} €
                </div>
              </div>
              <div className="p-3 sm:p-3.5 bg-[#FAF2E6]/75 rounded-[12px] border border-[#E8CFA8] shadow-2xs border-l-4 border-l-[#C98B3C]">
                <div className="text-[11px] sm:text-xs text-[#7C5018] font-bold">Da incassare</div>
                <div className="text-lg sm:text-xl font-extrabold text-[#7C5018] tabular-nums mt-0.5">
                  {estrazione.totali.daSaldareEuro.toFixed(2)} €
                </div>
              </div>
              <div className="p-3 sm:p-3.5 bg-[#E7EFEA]/70 rounded-[12px] border border-[#BFD5C8] shadow-2xs border-l-4 border-l-[#244235]">
                <div className="text-[11px] sm:text-xs text-[#244235] font-bold">Incassato</div>
                <div className="text-lg sm:text-xl font-extrabold text-[#244235] tabular-nums mt-0.5">
                  {estrazione.totali.saldatoEuro.toFixed(2)} €
                </div>
              </div>
            </div>

            {/* Barra visiva di riparto incassato vs da saldare (sul totale conto terzi) */}
            {(estrazione.totali.saldatoEuro + estrazione.totali.daSaldareEuro) > 0 && (() => {
              const totTerzi = estrazione.totali.saldatoEuro + estrazione.totali.daSaldareEuro;
              const pctIncassato = (estrazione.totali.saldatoEuro / totTerzi) * 100;
              const pctDaSaldare = (estrazione.totali.daSaldareEuro / totTerzi) * 100;
              return (
                <div className="bg-white p-2.5 rounded-[12px] border border-[#D8D4C8] shadow-2xs space-y-1">
                  <div className="flex justify-between text-[11px] text-[#57534E] font-medium">
                    <span className="text-[#244235] font-bold">
                      Incassato conto terzi: {pctIncassato.toFixed(0)}%
                    </span>
                    <span className="text-[#7C5018] font-bold">
                      Da saldare: {pctDaSaldare.toFixed(0)}%
                    </span>
                  </div>
                  <div className="h-2 w-full bg-[#EFECE4] rounded-full overflow-hidden flex">
                    <div
                      className="h-full bg-[#244235] transition-all duration-500"
                      style={{ width: `${pctIncassato}%` }}
                    />
                    <div
                      className="h-full bg-[#C98B3C] transition-all duration-500"
                      style={{ width: `${pctDaSaldare}%` }}
                    />
                  </div>
                </div>
              );
            })()}
          </div>

          {/* 3. Viste di raggruppamento (2x2 su mobile, barra inline su desktop) */}
          <div className="space-y-3">
            <div className="grid grid-cols-2 sm:inline-flex gap-1 w-full sm:w-auto bg-[#EFECE4] p-1 rounded-[12px] border border-[#D8D4C8] text-xs font-semibold">
              <button
                type="button"
                onClick={() => setVistaRaggruppamento('clienti')}
                className={`px-3 py-2 sm:py-1.5 rounded-[9px] transition-all text-center truncate cursor-pointer ${
                  vistaRaggruppamento === 'clienti' ? 'bg-[#244235] text-white shadow-2xs' : 'text-[#57534E] hover:bg-white/75'
                }`}
              >
                Clienti ({estrazione.riepilogoClienti.length})
              </button>
              <button
                type="button"
                onClick={() => setVistaRaggruppamento('persone')}
                className={`px-3 py-2 sm:py-1.5 rounded-[9px] transition-all text-center truncate cursor-pointer ${
                  vistaRaggruppamento === 'persone' ? 'bg-[#244235] text-white shadow-2xs' : 'text-[#57534E] hover:bg-white/75'
                }`}
              >
                Presenze ({estrazione.riepilogoPersone.length})
              </button>
              <button
                type="button"
                onClick={() => setVistaRaggruppamento('terreni')}
                className={`px-3 py-2 sm:py-1.5 rounded-[9px] transition-all text-center truncate cursor-pointer ${
                  vistaRaggruppamento === 'terreni' ? 'bg-[#244235] text-white shadow-2xs' : 'text-[#57534E] hover:bg-white/75'
                }`}
              >
                Terreni ({estrazione.riepilogoTerreni.length})
              </button>
              <button
                type="button"
                onClick={() => setVistaRaggruppamento('dettaglio')}
                className={`px-3 py-2 sm:py-1.5 rounded-[9px] transition-all text-center truncate cursor-pointer ${
                  vistaRaggruppamento === 'dettaglio' ? 'bg-[#244235] text-white shadow-2xs' : 'text-[#57534E] hover:bg-white/75'
                }`}
              >
                Cronologico ({estrazione.righe.length})
              </button>
            </div>

            {/* Vista 1: Per Cliente */}
            {vistaRaggruppamento === 'clienti' && (
              estrazione.riepilogoClienti.length === 0 ? (
                <EmptyState
                  kind="lavori"
                  compact
                  title="Nessun conto terzi nel periodo"
                  description="Non risultano lavorazioni su committenti esterni nel periodo selezionato. Passa a Presenze, Terreni o Cronologico per vedere i lavori aziendali."
                />
              ) : (
                <div className="space-y-3">
                  {estrazione.riepilogoClienti.map((rc) => (
                    <div key={rc.cliente.id} className="bg-white rounded-[14px] border border-[#D8D4C8] p-4 sm:p-5 shadow-2xs space-y-3">
                      <div className="flex items-start justify-between gap-3 border-b border-[#EFECE4] pb-3">
                        <div className="min-w-0">
                          <div className="font-bold text-[#1C1917] text-base leading-snug">{rc.cliente.nome}</div>
                          <div className="text-xs text-[#57534E] mt-0.5">
                            {rc.cliente.indirizzo || 'Nessun indirizzo'} {rc.cliente.codiceFiscalePIva && `· P.IVA: ${rc.cliente.codiceFiscalePIva}`}
                          </div>
                        </div>

                        <div className="text-right tabular-nums shrink-0">
                          <div className="font-extrabold text-[#1C1917] text-base">{rc.importoTotale.toFixed(2)} €</div>
                          <div className="text-xs text-[#57534E]">{rc.giornateUomoTotali} gg persona</div>
                        </div>
                      </div>

                      <div className="text-xs text-[#57534E] flex flex-wrap items-center justify-between gap-2">
                        <span>Lavorazioni: <strong className="text-[#1C1917]">{rc.lavoriCount}</strong></span>
                        <span>Da saldare: <strong className="text-[#9E6822]">{rc.importoDaSaldare.toFixed(2)} €</strong></span>
                        <span>Saldato: <strong className="text-[#244235]">{rc.importoSaldato.toFixed(2)} €</strong></span>
                      </div>

                      {rc.importoDaSaldare > 0 && (
                        <button
                          type="button"
                          onClick={() => handleSaldaLavoriCommittente(rc.lavoroIds)}
                          className="w-full sm:w-auto h-9 px-3.5 rounded-[9px] bg-[#244235] hover:bg-[#1A3127] text-white text-xs font-semibold cursor-pointer flex items-center justify-center gap-1.5"
                        >
                          <Check className="w-3.5 h-3.5 text-[#E8CFA8]" />
                          <span>Segna saldati tutti ({rc.importoDaSaldare.toFixed(2)} €)</span>
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )
            )}

            {/* Vista 2: Per Persona / Foglio Presenze */}
            {vistaRaggruppamento === 'persone' && (
              estrazione.riepilogoPersone.length === 0 ? (
                <EmptyState
                  kind="lavori"
                  compact
                  title="Nessuna presenza nel periodo"
                  description="Cambia mese o annata in alto oppure registra una giornata di lavoro nella sezione Registra."
                />
              ) : (
                <div className="bg-white rounded-[14px] border border-[#D8D4C8] divide-y divide-[#EFECE4] overflow-hidden shadow-2xs">
                  {estrazione.riepilogoPersone.map((rp) => (
                    <div key={rp.persona.id} className="p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs sm:text-sm">
                      <div>
                        <div className="font-bold text-[#1C1917] text-sm sm:text-base">{rp.persona.nome}</div>
                        <div className="text-xs text-[#57534E]">
                          {rp.persona.ruolo || 'Collaboratore'}
                          {rp.persona.patentinoFitoNumero && ` · Patentino: ${rp.persona.patentinoFitoNumero}`}
                        </div>
                      </div>

                      <div className="grid grid-cols-3 sm:flex items-center gap-2 sm:gap-6 bg-[#F7F6F2] sm:bg-transparent p-2.5 sm:p-0 rounded-[10px] border sm:border-0 border-[#D8D4C8] sm:text-right tabular-nums">
                        <div>
                          <div className="font-bold text-[#1C1917] text-xs sm:text-sm">{rp.giornateIntere} int. / {rp.mezzeGiornate} ½</div>
                          <div className="text-[10px] sm:text-[11px] text-[#57534E]">Quote</div>
                        </div>
                        <div>
                          <div className="font-extrabold text-[#244235] text-sm sm:text-base">{rp.giornateEquivalenti} gg</div>
                          <div className="text-[10px] sm:text-[11px] text-[#57534E]">
                            {rp.giornateSuTerzi} terzi · {rp.giornateSuProprio} az.
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="font-bold text-[#1C1917] text-xs sm:text-sm">{rp.valoreProQuotaTotale.toFixed(2)} €</div>
                          <div className="text-[10px] sm:text-[11px] text-[#57534E]">Pro-quota</div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )
            )}

            {/* Vista 3: Per Terreno */}
            {vistaRaggruppamento === 'terreni' && (
              estrazione.riepilogoTerreni.length === 0 ? (
                <EmptyState
                  kind="terreni"
                  compact
                  title="Nessun terreno lavorato nel periodo"
                  description="Non ci sono lavorazioni associate ad appezzamenti nel periodo selezionato."
                />
              ) : (
                <div className="bg-white rounded-[14px] border border-[#D8D4C8] divide-y divide-[#EFECE4] overflow-hidden shadow-2xs">
                  {estrazione.riepilogoTerreni.map((rt) => (
                    <div key={rt.terreno.id} className="p-3.5 sm:p-4 flex items-center justify-between gap-3 text-xs sm:text-sm">
                      <div className="min-w-0">
                        <div className="font-bold text-[#1C1917] truncate">{rt.terreno.nome}</div>
                        <div className="text-xs text-[#57534E] capitalize">
                          {rt.terreno.colturaId} · {rt.terreno.superficieHa.toFixed(2)} ha
                        </div>
                      </div>

                      <div className="flex items-center gap-4 sm:gap-6 text-right tabular-nums shrink-0">
                        <div>
                          <div className="font-bold text-[#1C1917]">{rt.lavoriCount} lavori</div>
                          <div className="text-[11px] text-[#57534E]">{rt.giornateUomoTotali} gg uomo</div>
                        </div>
                        <div>
                          <div className="font-extrabold text-[#1C1917] text-sm sm:text-base">{rt.valoreTotaleEuro.toFixed(2)} €</div>
                          <div className="text-[11px] text-[#57534E]">Valore</div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )
            )}

            {/* Vista 4: Dettaglio Cronologico */}
            {vistaRaggruppamento === 'dettaglio' && (
              estrazione.righe.length === 0 ? (
                <EmptyState
                  kind="lavori"
                  compact
                  title="Nessuna lavorazione nel periodo"
                  description="Cambia mese o anno nei filtri in alto oppure registra nuove giornate dalla scheda Registra."
                />
              ) : (
                <div className="bg-white rounded-[14px] border border-[#D8D4C8] divide-y divide-[#EFECE4] overflow-hidden shadow-2xs">
                  {estrazione.righe.map((r) => {
                    const att = attivitaMap.get(r.lavoro.attivitaId)?.nome || r.lavoro.attivitaId;
                    const opNomi = r.personeCoinvolte.map((p) => `${p.persona.nome} (${p.quota} gg)`).join(', ');

                    return (
                      <div key={r.lavoro.id} className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs sm:text-sm hover:bg-stone-50/50 transition-colors">
                        <div className="space-y-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-bold text-[#1C1917]">{att}</span>
                            <span className="text-stone-400">·</span>
                            <span className="text-[#57534E] font-medium">{r.cliente?.nome || r.terreno?.nome}</span>
                            {r.lavoro.tipo === 'terzi' && (
                              <button
                                type="button"
                                onClick={async () => {
                                  const st = await toggleStatoPagamentoLavoro(r.lavoro.id);
                                  mostraToast({
                                    messaggio: st === 'saldato' ? 'Lavoro segnato come saldato' : 'Lavoro segnato da saldare',
                                    tipo: 'success',
                                  });
                                }}
                                className="cursor-pointer"
                                title="Tocca per invertire lo stato di pagamento"
                              >
                                <Badge variant={r.lavoro.statoPagamento === 'saldato' ? 'success' : 'terzi'} size="sm">
                                  {r.lavoro.statoPagamento === 'saldato' ? 'Saldato' : 'Da saldare'}
                                </Badge>
                              </button>
                            )}
                          </div>
                          <div className="text-xs text-[#57534E] flex items-center gap-2 flex-wrap">
                            <span className="tabular-nums font-semibold text-[#1C1917]">{r.lavoro.data}</span>
                            <span className="text-stone-300">·</span>
                            <span>Operatori: {opNomi}</span>
                            {r.lavoro.note && (
                              <>
                                <span className="text-stone-300">·</span>
                                <span className="italic text-[#57534E]">&ldquo;{r.lavoro.note}&rdquo;</span>
                              </>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center justify-between sm:justify-end gap-4 pt-2 sm:pt-0 border-t sm:border-t-0 border-[#EFECE4] shrink-0">
                          <div className="sm:text-right shrink-0 tabular-nums">
                            <div className="font-extrabold text-[#1C1917] text-sm sm:text-base">
                              {(r.valoreProQuotaEuro ?? r.lavoro.prezzoFinale).toFixed(2)} €
                            </div>
                            <div className="text-[11px] text-[#57534E]">
                              {r.quotaPersonaSelezionata ?? r.lavoro.giornateUomoTotali} gg
                            </div>
                          </div>

                          <div className="flex items-center gap-1 sm:border-l sm:border-[#D8D4C8] sm:pl-3">
                            <button
                              type="button"
                              onClick={() => apriModificaLavoro(r.lavoro)}
                              className="w-9 h-9 rounded-lg hover:bg-[#EFECE4] text-[#57534E] flex items-center justify-center cursor-pointer"
                              title="Modifica lavoro"
                            >
                              <Edit2 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setLavoroDaEliminareId(r.lavoro.id)}
                              className="w-9 h-9 rounded-lg hover:bg-rose-50 text-stone-400 hover:text-rose-600 flex items-center justify-center cursor-pointer"
                              title="Elimina lavoro"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )
            )}
          </div>
        </div>
      )}

      {/* ================= SCHEDA 2: ANAGRAFICHE (SOTTO-TAB PULITE MOBILE-FIRST) ================= */}
      {schedaAttiva === 'squadre_persone_clienti' && (() => {
        const committentiTerzi = proprietari.filter((p) => p.tipo === 'terzo');
        return (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <SegmentedTabs<'clienti' | 'persone' | 'squadre'>
                size="sm"
                tabs={[
                  { id: 'clienti', label: 'Committenti', badge: committentiTerzi.length },
                  { id: 'persone', label: 'Collaboratori', badge: persone.length },
                  { id: 'squadre', label: 'Squadre', badge: squadre.length },
                ]}
                activeTab={sottoTabAnagrafiche}
                onChange={setSottoTabAnagrafiche}
              />

              {sottoTabAnagrafiche === 'clienti' && (
                <button
                  type="button"
                  onClick={() => {
                    setClienteForm({ nome: '', tipo: 'terzo', adeguamentoPrezziarioPct: 0 });
                    setModalClienteAperto(true);
                  }}
                  className="h-10 sm:h-9 px-3.5 rounded-[10px] bg-[#244235] hover:bg-[#1A3127] text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer shadow-2xs shrink-0"
                >
                  <Plus className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                  <span>Nuovo committente</span>
                </button>
              )}

              {sottoTabAnagrafiche === 'persone' && (
                <button
                  type="button"
                  onClick={() => {
                    setPersonaForm({ nome: '', ruolo: '' });
                    setModalPersonaAperto(true);
                  }}
                  className="h-10 sm:h-9 px-3.5 rounded-[10px] bg-[#244235] hover:bg-[#1A3127] text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer shadow-2xs shrink-0"
                >
                  <Plus className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                  <span>Nuovo collaboratore</span>
                </button>
              )}

              {sottoTabAnagrafiche === 'squadre' && (
                <button
                  type="button"
                  onClick={() => {
                    setSquadraForm({ nome: '', personaIds: [] });
                    setModalSquadraAperto(true);
                  }}
                  className="h-10 sm:h-9 px-3.5 rounded-[10px] bg-[#244235] hover:bg-[#1A3127] text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer shadow-2xs shrink-0"
                >
                  <Plus className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                  <span>Nuova squadra</span>
                </button>
              )}
            </div>

            {/* Sotto-tab 1: Committenti Conto Terzi */}
            {sottoTabAnagrafiche === 'clienti' && (
              <div className="bg-white rounded-[14px] border border-[#D8D4C8] p-4 sm:p-5 shadow-2xs space-y-3">
                <div className="border-b border-[#EFECE4] pb-2.5">
                  <h2 className="text-base font-bold text-[#1C1917]">Committenti Conto Terzi</h2>
                  <p className="text-xs text-[#57534E]">
                    Clienti esterni con eventuale sconto o maggiorazione percentuale sul prezziario
                  </p>
                </div>

                {committentiTerzi.length === 0 ? (
                  <EmptyState
                    kind="lavori"
                    compact
                    title="Nessun committente registrato"
                    description="Aggiungi le aziende agricole o i privati per cui esegui lavorazioni in conto terzi."
                    actionLabel="Aggiungi committente"
                    onAction={() => {
                      setClienteForm({ nome: '', tipo: 'terzo', adeguamentoPrezziarioPct: 0 });
                      setModalClienteAperto(true);
                    }}
                  />
                ) : (
                  <div className="divide-y divide-[#EFECE4] border border-[#D8D4C8] rounded-[12px] overflow-hidden">
                    {committentiTerzi.map((c) => (
                      <div key={c.id} className="p-3.5 flex items-center justify-between gap-3 text-xs sm:text-sm">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-bold text-[#1C1917]">{c.nome}</span>
                            {c.adeguamentoPrezziarioPct !== undefined && c.adeguamentoPrezziarioPct !== 0 && (
                              <Badge variant={c.adeguamentoPrezziarioPct < 0 ? 'success' : 'demo'} size="sm">
                                {c.adeguamentoPrezziarioPct > 0 ? `+${c.adeguamentoPrezziarioPct}%` : `${c.adeguamentoPrezziarioPct}%`}
                              </Badge>
                            )}
                          </div>
                          <div className="text-xs text-[#57534E] mt-0.5">
                            {c.indirizzo || 'Nessun indirizzo'}
                            {c.codiceFiscalePIva && ` · P.IVA: ${c.codiceFiscalePIva}`}
                            {c.telefono && ` · Tel: ${c.telefono}`}
                          </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              setClienteForm({ ...c });
                              setModalClienteAperto(true);
                            }}
                            className="w-10 h-10 flex items-center justify-center rounded-lg text-[#57534E] hover:text-[#1C1917] hover:bg-[#EFECE4] cursor-pointer"
                            aria-label="Modifica committente"
                            title="Modifica"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setClienteDaEliminareId(c.id)}
                            className="w-10 h-10 flex items-center justify-center rounded-lg text-stone-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                            aria-label="Archivia committente"
                            title="Archivia"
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

            {/* Sotto-tab 2: Collaboratori e Operatori */}
            {sottoTabAnagrafiche === 'persone' && (
              <div className="bg-white rounded-[14px] border border-[#D8D4C8] p-4 sm:p-5 shadow-2xs space-y-3">
                <div className="border-b border-[#EFECE4] pb-2.5">
                  <h2 className="text-base font-bold text-[#1C1917]">Collaboratori e Operatori</h2>
                  <p className="text-xs text-[#57534E]">
                    Titolare, familiari e operai agricoli con tracciamento patentino fitosanitario
                  </p>
                </div>

                {persone.length === 0 ? (
                  <EmptyState
                    kind="lavori"
                    compact
                    title="Nessun collaboratore registrato"
                    description="Inserisci gli operatori per tracciare presenze, quote giornata e patentini fitosanitari."
                    actionLabel="Aggiungi collaboratore"
                    onAction={() => {
                      setPersonaForm({ nome: '', ruolo: '' });
                      setModalPersonaAperto(true);
                    }}
                  />
                ) : (
                  <div className="divide-y divide-[#EFECE4] border border-[#D8D4C8] rounded-[12px] overflow-hidden">
                    {persone.map((p) => (
                      <div key={p.id} className="p-3.5 flex items-center justify-between gap-3 text-xs sm:text-sm">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-bold text-[#1C1917]">{p.nome}</span>
                            <span className="text-xs text-[#57534E] bg-[#F7F6F2] px-2 py-0.5 rounded border border-[#D8D4C8]">
                              {p.ruolo || 'Operatore'}
                            </span>
                          </div>
                          {p.patentinoFitoNumero && (
                            <span className="text-[#57534E] block text-xs mt-1">
                              Patentino fitosanitario: <strong className="text-[#1C1917]">{p.patentinoFitoNumero}</strong> (scad. {p.patentinoScadenza || '-'})
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              setPersonaForm({ ...p });
                              setModalPersonaAperto(true);
                            }}
                            className="w-10 h-10 flex items-center justify-center rounded-lg text-[#57534E] hover:text-[#1C1917] hover:bg-[#EFECE4] cursor-pointer"
                            aria-label="Modifica collaboratore"
                            title="Modifica"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setPersonaDaEliminareId(p.id)}
                            className="w-10 h-10 flex items-center justify-center rounded-lg text-stone-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                            aria-label="Archivia collaboratore"
                            title="Archivia"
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

            {/* Sotto-tab 3: Squadre */}
            {sottoTabAnagrafiche === 'squadre' && (
              <div className="bg-white rounded-[14px] border border-[#D8D4C8] p-4 sm:p-5 shadow-2xs space-y-3">
                <div className="border-b border-[#EFECE4] pb-2.5">
                  <h2 className="text-base font-bold text-[#1C1917]">Squadre di lavoro abituali</h2>
                  <p className="text-xs text-[#57534E]">
                    Gruppi di operatori richiamabili in un tocco nella registrazione delle giornate
                  </p>
                </div>

                {squadre.length === 0 ? (
                  <EmptyState
                    kind="lavori"
                    compact
                    title="Nessuna squadra configurata"
                    description="Crea una squadra abituale (es. Squadra Potatura, Squadra Raccolta) per selezionare più persone in un colpo solo."
                    actionLabel="Crea squadra"
                    onAction={() => {
                      setSquadraForm({ nome: '', personaIds: [] });
                      setModalSquadraAperto(true);
                    }}
                  />
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {squadre.map((sq) => (
                      <div key={sq.id} className="p-3.5 bg-[#F7F6F2] rounded-[12px] border border-[#D8D4C8] space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-[#1C1917] text-sm">{sq.nome}</span>
                          <button
                            type="button"
                            onClick={() => setSquadraDaEliminareId(sq.id)}
                            className="w-9 h-9 flex items-center justify-center rounded-lg text-stone-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer shrink-0"
                            aria-label="Elimina squadra"
                            title="Elimina squadra"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                        <div className="text-xs text-[#57534E] leading-relaxed">
                          Componenti ({sq.personaIds.length}):{' '}
                          <strong className="text-[#1C1917]">
                            {sq.personaIds.map((id) => persone.find((p) => p.id === id)?.nome || id).join(', ')}
                          </strong>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        );
      })()}

      {/* ================= SCHEDA 3: PREZZIARIO UNICO ================= */}
      {schedaAttiva === 'prezziario' && (
        <div className="bg-white rounded-[14px] border border-[#D8D4C8] p-4 sm:p-5 shadow-2xs space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-[#EFECE4] pb-3">
            <div>
              <h2 className="text-base font-bold text-[#1C1917] flex items-center gap-2">
                <Coins className="w-4 h-4 text-[#244235]" />
                <span>Prezziario Unico Aziendale ({prezziarioFiltrato.length})</span>
              </h2>
              <p className="text-xs text-[#57534E]">
                Modifica le tariffe direttamente in riga. Usate sia internamente sia per i rendiconti conto terzi.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              <button
                type="button"
                onClick={apriNuovaVocePrezziario}
                className="h-10 sm:h-9 px-3.5 rounded-[9px] bg-[#244235] hover:bg-[#1A3127] text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer shadow-2xs sm:order-3"
              >
                <Plus className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                <span>Nuova tariffa</span>
              </button>

              <div className="grid grid-cols-2 sm:flex items-center gap-2 sm:order-1">
                <button
                  type="button"
                  onClick={() => setModalAdeguamentoAperto(true)}
                  className="h-9 px-2.5 sm:px-3 rounded-[9px] border border-[#D8D4C8] hover:bg-[#F7F6F2] text-[#1C1917] text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <TrendingUp className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">Adeguamento %</span>
                </button>

                <button
                  type="button"
                  onClick={() => setDialogRipristinaPrezziarioAperto(true)}
                  className="h-9 px-2.5 sm:px-3 rounded-[9px] border border-[#E8CFA8] bg-[#FAF2E6]/75 hover:bg-[#F3E5CE] text-[#7C5018] text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                  title="Reimposta tutte le tariffe sui valori di riferimento della media nazionale"
                >
                  <RotateCcw className="w-3.5 h-3.5 text-[#9E6822] shrink-0" />
                  <span className="truncate">Media nazionale</span>
                </button>
              </div>
            </div>
          </div>

          {/* Barra Ricerca + Filtro Coltura */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div className="relative">
              <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={ricercaPrezzi}
                onChange={(e) => setRicercaPrezzi(e.target.value)}
                placeholder="Cerca tariffa, lavorazione o mezzo..."
                className="w-full h-9.5 pl-9 pr-3 text-xs bg-[#F7F6F2] border border-[#D8D4C8] rounded-[9px] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#244235]"
              />
            </div>

            <select
              value={filtroColturaPrezzi}
              onChange={(e) => setFiltroColturaPrezzi(e.target.value)}
              aria-label="Filtra prezziario per coltura"
              className="h-9.5 px-3 text-xs bg-[#F7F6F2] border border-[#D8D4C8] rounded-[9px]"
            >
              <option value="tutte">Tutte le colture</option>
              {coltureList.map((colt) => (
                <option key={colt.id} value={colt.id}>
                  {colt.nome}
                </option>
              ))}
              <option value="*">Generali (*)</option>
            </select>
          </div>

          {prezziarioFiltrato.length === 0 ? (
            <div className="p-8 text-center border border-dashed border-[#D8D4C8] rounded-[12px] bg-[#F7F6F2] text-xs text-[#57534E]">
              Nessuna tariffa corrisponde ai filtri selezionati.
            </div>
          ) : (
            <>
              {/* Tabella Prezziario Desktop (md:) */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left text-xs sm:text-sm">
                  <thead className="bg-[#F7F6F2] text-[#57534E] font-semibold border-b border-[#D8D4C8]">
                    <tr>
                      <th className="py-2.5 px-3">Tariffa / Lavorazione</th>
                      <th className="py-2.5 px-3">Coltura</th>
                      <th className="py-2.5 px-3">Attrezzo</th>
                      <th className="py-2.5 px-3">Modalità calcolo</th>
                      <th className="py-2.5 px-3 text-right">Intera (1 gg)</th>
                      <th className="py-2.5 px-3 text-right">Mezza (½ gg)</th>
                      <th className="py-2.5 px-3 text-right">Quota / ha</th>
                      <th className="py-2.5 px-3 text-center w-20">Azioni</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFECE4]">
                    {prezziarioFiltrato.map((voce) => {
                      const att = attivitaMap.get(voce.attivitaId)?.nome || voce.attivitaId;
                      const str = strumentiMap.get(voce.strumentoId)?.nome || voce.strumentoId;
                      const nomeVisualizzato = voce.nome || att;

                      return (
                        <tr key={`${voce.id}_${voce.importoGiornata}_${voce.importoMezzaGiornata}_${voce.importoPerEttaro}`} className="hover:bg-stone-50/50">
                          <td className="py-2 px-3">
                            <div className="font-semibold text-[#1C1917]">{nomeVisualizzato}</div>
                            {voce.nome && voce.nome !== att && (
                              <div className="text-[11px] text-[#57534E] font-normal">{att}</div>
                            )}
                          </td>
                          <td className="py-2 px-3 text-[#57534E] capitalize">{voce.colturaId === '*' ? 'Generale' : voce.colturaId}</td>
                          <td className="py-2 px-3 text-[#57534E]">{str}</td>
                          <td className="py-2 px-3">
                            <Badge variant="neutral" size="sm">
                              {voce.modalitaCalcolo.replace(/_/g, ' ')}
                            </Badge>
                          </td>
                          <td className="py-2 px-3 text-right">
                            <input
                              type="number"
                              step="0.5"
                              min="0"
                              defaultValue={voce.importoGiornata}
                              onBlur={(e) => {
                                const val = parseFloat(e.target.value);
                                if (!isNaN(val) && val >= 0 && val !== voce.importoGiornata) {
                                  aggiornaVoceInline(voce, 'importoGiornata', val);
                                }
                              }}
                              className="w-20 h-8 px-2 text-right bg-[#F7F6F2] border border-[#D8D4C8] rounded tabular-nums font-bold"
                            />
                          </td>
                          <td className="py-2 px-3 text-right">
                            <input
                              type="number"
                              step="0.5"
                              min="0"
                              defaultValue={voce.importoMezzaGiornata}
                              onBlur={(e) => {
                                const val = parseFloat(e.target.value);
                                if (!isNaN(val) && val >= 0 && val !== voce.importoMezzaGiornata) {
                                  aggiornaVoceInline(voce, 'importoMezzaGiornata', val);
                                }
                              }}
                              className="w-20 h-8 px-2 text-right bg-[#F7F6F2] border border-[#D8D4C8] rounded tabular-nums font-bold"
                            />
                          </td>
                          <td className="py-2 px-3 text-right">
                            <input
                              type="number"
                              step="0.5"
                              min="0"
                              defaultValue={voce.importoPerEttaro}
                              onBlur={(e) => {
                                const val = parseFloat(e.target.value);
                                if (!isNaN(val) && val >= 0 && val !== voce.importoPerEttaro) {
                                  aggiornaVoceInline(voce, 'importoPerEttaro', val);
                                }
                              }}
                              className="w-20 h-8 px-2 text-right bg-[#F7F6F2] border border-[#D8D4C8] rounded tabular-nums"
                            />
                          </td>
                          <td className="py-2 px-3 text-center">
                            <div className="flex items-center justify-center gap-1">
                              <button
                                type="button"
                                onClick={() => apriModificaVocePrezziario(voce)}
                                className="p-1.5 rounded-lg text-stone-400 hover:text-stone-700 hover:bg-stone-100 transition-colors cursor-pointer"
                                title="Modifica tariffa"
                                aria-label="Modifica tariffa"
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setVoceDaEliminareId(voce.id)}
                                className="p-1.5 rounded-lg text-stone-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                                title="Elimina voce dal prezziario"
                                aria-label="Elimina voce"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Card View Prezziario Mobile-First (< md) */}
              <div className="md:hidden divide-y divide-[#EFECE4] border border-[#D8D4C8] rounded-[12px] overflow-hidden">
                {prezziarioFiltrato.map((voce) => {
                  const att = attivitaMap.get(voce.attivitaId)?.nome || voce.attivitaId;
                  const str = strumentiMap.get(voce.strumentoId)?.nome || voce.strumentoId;
                  const nomeVisualizzato = voce.nome || att;

                  return (
                    <div key={`${voce.id}_${voce.importoGiornata}_${voce.importoMezzaGiornata}_${voce.importoPerEttaro}`} className="p-3.5 space-y-2.5 bg-white">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-bold text-sm text-[#1C1917] leading-snug">{nomeVisualizzato}</div>
                          <div className="text-xs text-[#57534E] flex items-center gap-1.5 flex-wrap mt-0.5">
                            <span className="capitalize">{voce.colturaId === '*' ? 'Generale' : voce.colturaId}</span>
                            <span>·</span>
                            <span>{str}</span>
                          </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => apriModificaVocePrezziario(voce)}
                            className="w-9 h-9 flex items-center justify-center rounded-lg text-[#57534E] hover:bg-[#EFECE4] cursor-pointer"
                            aria-label="Modifica tariffa"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setVoceDaEliminareId(voce.id)}
                            className="w-9 h-9 flex items-center justify-center rounded-lg text-stone-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                            aria-label="Elimina tariffa"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-3 gap-2 text-xs">
                        <div className="bg-[#F7F6F2] p-2 rounded-[9px] border border-[#D8D4C8]">
                          <span className="text-[10px] font-semibold text-[#57534E] block">1 gg (€)</span>
                          <input
                            type="number"
                            step="0.5"
                            defaultValue={voce.importoGiornata}
                            onBlur={(e) => {
                              const val = parseFloat(e.target.value);
                              if (!isNaN(val) && val >= 0 && val !== voce.importoGiornata) {
                                aggiornaVoceInline(voce, 'importoGiornata', val);
                              }
                            }}
                            className="w-full h-8 font-bold text-[#1C1917] bg-white border border-[#D8D4C8] rounded px-1.5 mt-1 text-center tabular-nums"
                          />
                        </div>
                        <div className="bg-[#F7F6F2] p-2 rounded-[9px] border border-[#D8D4C8]">
                          <span className="text-[10px] font-semibold text-[#57534E] block">½ gg (€)</span>
                          <input
                            type="number"
                            step="0.5"
                            defaultValue={voce.importoMezzaGiornata}
                            onBlur={(e) => {
                              const val = parseFloat(e.target.value);
                              if (!isNaN(val) && val >= 0 && val !== voce.importoMezzaGiornata) {
                                aggiornaVoceInline(voce, 'importoMezzaGiornata', val);
                              }
                            }}
                            className="w-full h-8 font-bold text-[#1C1917] bg-white border border-[#D8D4C8] rounded px-1.5 mt-1 text-center tabular-nums"
                          />
                        </div>
                        <div className="bg-[#F7F6F2] p-2 rounded-[9px] border border-[#D8D4C8]">
                          <span className="text-[10px] font-semibold text-[#57534E] block">€/ha</span>
                          <input
                            type="number"
                            step="0.5"
                            defaultValue={voce.importoPerEttaro}
                            onBlur={(e) => {
                              const val = parseFloat(e.target.value);
                              if (!isNaN(val) && val >= 0 && val !== voce.importoPerEttaro) {
                                aggiornaVoceInline(voce, 'importoPerEttaro', val);
                              }
                            }}
                            className="w-full h-8 font-semibold text-[#1C1917] bg-white border border-[#D8D4C8] rounded px-1.5 mt-1 text-center tabular-nums"
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>
      )}

      {/* ================= SCHEDA 5: AZIENDA & BACKUP ================= */}
      {schedaAttiva === 'azienda_sistema' && (
        <div className="space-y-5">
          {/* 1. Salvataggio Dati e Backup Offline in primo piano */}
          <div className="bg-white rounded-[14px] border border-[#D8D4C8] border-l-4 border-l-[#244235] p-4 sm:p-5 shadow-2xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#EFECE4] pb-3">
              <div>
                <h2 className="text-base font-bold text-[#1C1917] flex items-center gap-2">
                  <ShieldCheck className="w-4.5 h-4.5 text-[#244235]" />
                  <span>Salvataggio Dati &amp; Backup Offline</span>
                </h2>
                <p className="text-xs text-[#57534E] mt-0.5">
                  I dati risiedono solo sul tuo dispositivo. Esporta periodicamente una copia JSON su telefono o PC.
                </p>
              </div>
              <Badge variant="oliva" size="sm">Archivio locale</Badge>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={async () => {
                  try {
                    await esportaBackupCompleto();
                    tracciaEventoAnonimo('export_generato');
                    mostraToast({ messaggio: 'File di backup generato e scaricato', tipo: 'success' });
                  } catch (err) {
                    console.error(err);
                    mostraToast({ messaggio: 'Errore durante la generazione del backup', tipo: 'error' });
                  }
                }}
                className="h-11 px-4 rounded-[10px] bg-[#244235] hover:bg-[#1A3127] text-white text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer shadow-2xs"
              >
                <Download className="w-4 h-4 text-[#E8CFA8]" />
                <span>Scarica Backup Completo (JSON)</span>
              </button>

              <label className="h-11 px-4 rounded-[10px] border border-[#D8D4C8] hover:bg-[#F7F6F2] text-[#1C1917] text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer">
                <Upload className="w-4 h-4 text-[#244235]" />
                <span>Ripristina da file JSON</span>
                <input
                  type="file"
                  accept=".json"
                  className="hidden"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    try {
                      const text = await file.text();
                      const parsed = JSON.parse(text);
                      if (!parsed || !parsed.tables || typeof parsed.tables !== 'object') {
                        mostraToast({ messaggio: 'File non valido: formato backup ForTerra non riconosciuto', tipo: 'error' });
                        return;
                      }
                      setBackupRipristinoDaConfermare(parsed);
                    } catch {
                      mostraToast({ messaggio: 'Impossibile leggere il file (formato JSON corrotto)', tipo: 'error' });
                    } finally {
                      e.target.value = '';
                    }
                  }}
                />
              </label>
            </div>
          </div>

          {/* 2. Dati Aziendali per Stampe Ufficiali & Gasolio UMA */}
          <div className="bg-white rounded-[14px] border border-[#D8D4C8] p-4 sm:p-5 shadow-2xs space-y-4">
            <div className="border-b border-[#EFECE4] pb-3">
              <h2 className="text-base font-bold text-[#1C1917] flex items-center gap-2">
                <Building2 className="w-4.5 h-4.5 text-[#244235]" />
                <span>Dati Azienda &amp; Parametri Economici</span>
              </h2>
              <p className="text-xs text-[#57534E] mt-0.5">
                Intestazione per Rendiconti e Quaderno di Campagna PAN e costo gasolio agricolo UMA
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              <div>
                <label className="text-xs font-semibold text-[#1C1917] block mb-1">Ragione Sociale</label>
                <input
                  type="text"
                  value={formAziendaNome}
                  onChange={(e) => setFormAziendaNome(e.target.value)}
                  className="w-full h-11 px-3 text-sm bg-[#F7F6F2] border border-[#D8D4C8] rounded-[10px] font-bold"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-[#1C1917] block mb-1">P.IVA / Codice Fiscale / CUAA</label>
                <input
                  type="text"
                  value={formPIva}
                  onChange={(e) => setFormPIva(e.target.value)}
                  className="w-full h-11 px-3 text-sm bg-[#F7F6F2] border border-[#D8D4C8] rounded-[10px] tabular-nums"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-[#1C1917] block mb-1">Sede legale / Indirizzo</label>
                <input
                  type="text"
                  value={formIndirizzo}
                  onChange={(e) => setFormIndirizzo(e.target.value)}
                  className="w-full h-11 px-3 text-sm bg-[#F7F6F2] border border-[#D8D4C8] rounded-[10px]"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-[#1C1917] block mb-1">N. Patentino Fitosanitario Aziendale</label>
                <input
                  type="text"
                  value={formPatentino}
                  onChange={(e) => setFormPatentino(e.target.value)}
                  className="w-full h-11 px-3 text-sm bg-[#F7F6F2] border border-[#D8D4C8] rounded-[10px]"
                />
              </div>

              <div className="sm:col-span-2 lg:col-span-2">
                <label className="text-xs font-semibold text-[#1C1917] block mb-1">
                  Prezzo gasolio agricolo UMA (€/L)
                </label>
                <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                  <input
                    type="text"
                    inputMode="decimal"
                    value={formCarburanteEuro}
                    onChange={(e) => setFormCarburanteEuro(e.target.value)}
                    placeholder="es. 1.10"
                    className="w-full sm:w-40 h-11 px-3 text-sm bg-[#F7F6F2] border border-[#D8D4C8] rounded-[10px] tabular-nums font-bold"
                  />
                  <span className="text-[11px] text-[#57534E]">
                    Usato nelle stime automatiche di consumo carburante per lavorazioni e trattamenti.
                  </span>
                </div>
              </div>
            </div>

            <div className="flex justify-end pt-2 border-t border-[#EFECE4]">
              <button
                type="button"
                onClick={handleSalvaDatiAzienda}
                disabled={salvandoAzienda}
                className="w-full sm:w-auto h-11 px-5 rounded-[10px] bg-[#244235] hover:bg-[#1A3127] disabled:opacity-50 text-white text-xs font-bold transition-colors cursor-pointer flex items-center justify-center gap-2"
              >
                {salvandoAzienda && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>{salvandoAzienda ? 'Salvataggio...' : 'Salva impostazioni azienda'}</span>
              </button>
            </div>
          </div>

          {/* 3. Gestione Azienda Dimostrativa */}
          <div className="bg-[#FAF2E6]/55 rounded-[14px] border border-[#E8CFA8] p-4 sm:p-5 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-[#1C1917]">
                  Archivio Dimostrativo · {haDatiDemo ? 'Attivo (Tenuta Poggio al Sole)' : 'Non attivo'}
                </h3>
                <p className="text-xs text-[#57534E] mt-0.5">
                  Carica o azzera in qualsiasi momento i terreni e le registrazioni di esempio senza toccare il catalogo nazionale.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {!haDatiDemo ? (
                  <button
                    type="button"
                    onClick={() => setDialogDemoAperto('carica')}
                    className="h-9 px-3.5 rounded-[9px] bg-white border border-[#E8CFA8] hover:bg-[#FAF2E6] text-[#7C5018] text-xs font-semibold cursor-pointer"
                  >
                    Carica azienda demo
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => setDialogDemoAperto('ricarica')}
                      className="h-9 px-3 rounded-[9px] bg-white border border-[#E8CFA8] hover:bg-[#FAF2E6] text-[#7C5018] text-xs font-semibold cursor-pointer"
                    >
                      Ripristina demo
                    </button>
                    <button
                      type="button"
                      onClick={() => setDialogDemoAperto('azzera')}
                      className="h-9 px-3 rounded-[9px] bg-white border border-rose-200 hover:bg-rose-50 text-rose-700 text-xs font-semibold cursor-pointer"
                    >
                      Azzera dati demo
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* 4. Licenza GNU AGPLv3, Codice Sorgente & Attribuzioni */}
          <div className="bg-white rounded-[14px] border border-[#D8D4C8] p-4 sm:p-5 shadow-2xs space-y-3">
            <div className="border-b border-[#EFECE4] pb-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h2 className="text-sm sm:text-base font-bold text-[#1C1917]">Licenza GNU AGPLv3 &amp; Informazioni Legali</h2>
                <p className="text-xs text-[#57534E]">Software libero offline-first per la gestione agricola</p>
              </div>
              <a
                href="/"
                onClick={(e) => {
                  e.preventDefault();
                  window.history.pushState(null, '', '/');
                  window.dispatchEvent(new PopStateEvent('popstate'));
                }}
                className="text-xs font-semibold text-[#244235] hover:underline shrink-0"
              >
                Pagina iniziale (/) →
              </a>
            </div>
            <div className="text-xs text-[#57534E] space-y-1.5 leading-relaxed">
              <p>
                <strong className="text-[#1C1917]">ForTerra v1.0.0</strong> è rilasciato sotto licenza{' '}
                <strong className="text-[#1C1917]">GNU Affero General Public License v3.0 (AGPL-3.0-or-later)</strong>.
              </p>
              <p>
                <strong className="text-[#1C1917]">Avviso fitosanitario (D.Lgs. 150/2012 - PAN):</strong> i cataloghi prodotti, dosaggi, avversità e cicli hanno finalità esclusivamente di archivio gestionale e non sostituiscono l&apos;etichetta ministeriale autorizzata né la consulenza agronomica abilitata.
              </p>
              <p className="text-[11px]">
                Fonti &amp; Attribuzioni: Open-Meteo (CC BY 4.0); OpenStreetMap contributors &amp; Esri World Imagery; Dexie.js, React, Tailwind CSS, Lucide Icons, jsPDF.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* ================= MODALI AUSILIARI ================= */}

      {/* Modale Adeguamento Massivo % */}
      <Modal
        isOpen={modalAdeguamentoAperto}
        onClose={() => setModalAdeguamentoAperto(false)}
        title="Adeguamento percentuale massivo del Prezziario"
        maxWidth="sm"
      >
        <div className="space-y-4">
          <p className="text-xs text-stone-600 leading-relaxed">
            Aggiorna in un solo tocco tutte le voci del prezziario per tenere conto dei rincari del gasolio agricolo o dell'inflazione ISTAT.
          </p>

          <div>
            <label className="text-xs font-medium text-stone-700 block mb-1">Variazione percentuale (%)</label>
            <input
              type="number"
              step="0.5"
              value={percentualeAdeguamento}
              onChange={(e) => setPercentualeAdeguamento(parseFloat(e.target.value) || 0)}
              className="w-full h-11 px-3 text-sm bg-stone-50 border border-stone-300 rounded-lg tabular-nums font-bold"
            />
            <span className="text-[11px] text-stone-500 block mt-1">Usa valori positivi (es. 5) per aumento, negativi (es. -5) per ribasso.</span>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-stone-200">
            <button
              onClick={() => setModalAdeguamentoAperto(false)}
              className="px-4 h-11 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-700 text-sm font-semibold"
            >
              Annulla
            </button>
            <button
              onClick={handleApplicaAdeguamentoMassivo}
              className="px-5 h-11 rounded-lg bg-[#244235] hover:bg-[#1A3127] text-white text-sm font-bold"
            >
              Applica adeguamento
            </button>
          </div>
        </div>
      </Modal>

      {/* Modale Collaboratore */}
      <Modal
        isOpen={modalPersonaAperto}
        onClose={() => setModalPersonaAperto(false)}
        title="Collaboratore / Operatore"
        maxWidth="md"
      >
        <div className="space-y-4">
          <div>
            <label className="text-xs font-medium text-stone-700 block mb-1">Nome e cognome *</label>
            <input
              type="text"
              value={personaForm.nome || ''}
              onChange={(e) => setPersonaForm({ ...personaForm, nome: e.target.value })}
              className="w-full h-11 px-3 text-sm bg-stone-50 border border-stone-300 rounded-lg font-bold"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-medium text-stone-700 block mb-1">Ruolo</label>
              <input
                type="text"
                placeholder="es. Titolare, Trattorista"
                value={personaForm.ruolo || ''}
                onChange={(e) => setPersonaForm({ ...personaForm, ruolo: e.target.value })}
                className="w-full h-10 px-3 text-sm bg-stone-50 border border-stone-300 rounded-lg"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-stone-700 block mb-1">Telefono</label>
              <input
                type="tel"
                value={personaForm.telefono || ''}
                onChange={(e) => setPersonaForm({ ...personaForm, telefono: e.target.value })}
                className="w-full h-10 px-3 text-sm bg-stone-50 border border-stone-300 rounded-lg tabular-nums"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-stone-700 block mb-1">N. Patentino fitosanitario</label>
              <input
                type="text"
                placeholder="es. TOS-2024-88"
                value={personaForm.patentinoFitoNumero || ''}
                onChange={(e) => setPersonaForm({ ...personaForm, patentinoFitoNumero: e.target.value })}
                className="w-full h-10 px-3 text-sm bg-stone-50 border border-stone-300 rounded-lg"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-stone-700 block mb-1">Scadenza patentino</label>
              <input
                type="date"
                value={personaForm.patentinoScadenza || ''}
                onChange={(e) => setPersonaForm({ ...personaForm, patentinoScadenza: e.target.value })}
                className="w-full h-10 px-3 text-sm bg-stone-50 border border-stone-300 rounded-lg tabular-nums"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-stone-200">
            <button
              onClick={() => setModalPersonaAperto(false)}
              className="px-4 h-11 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-700 text-sm font-semibold"
            >
              Annulla
            </button>
            <button
              type="button"
              onClick={handleSalvaPersona}
              disabled={salvandoPersona}
              className="px-5 h-11 rounded-lg bg-[#244235] hover:bg-[#1A3127] disabled:opacity-50 text-white text-sm font-bold flex items-center gap-2 cursor-pointer shadow-xs"
            >
              {salvandoPersona && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>{salvandoPersona ? 'Salvataggio...' : 'Salva collaboratore'}</span>
            </button>
          </div>
        </div>
      </Modal>

      {/* Modale Squadra */}
      <Modal
        isOpen={modalSquadraAperto}
        onClose={() => setModalSquadraAperto(false)}
        title="Componi Squadra Abituale"
        maxWidth="md"
      >
        <div className="space-y-4">
          <div>
            <label className="text-xs font-medium text-stone-700 block mb-1">Nome squadra *</label>
            <input
              type="text"
              placeholder="es. Squadra Potatori, Squadra Raccolta Uva"
              value={squadraForm.nome || ''}
              onChange={(e) => setSquadraForm({ ...squadraForm, nome: e.target.value })}
              className="w-full h-11 px-3 text-sm bg-stone-50 border border-stone-300 rounded-lg font-bold"
            />
          </div>

          <div>
            <label className="text-xs font-medium text-stone-700 block mb-1.5">Seleziona componenti:</label>
            <div className="space-y-1.5 border border-stone-200 rounded-lg p-2">
              {persone.map((p) => {
                const attivo = squadraForm.personaIds?.includes(p.id);
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => togglePersonaInSquadra(p.id)}
                    className={`w-full p-2 rounded flex items-center justify-between text-xs cursor-pointer ${
                      attivo ? 'bg-[#E7EFEA] font-semibold text-[#244235]' : 'hover:bg-stone-50 text-stone-700'
                    }`}
                  >
                    <span>{p.nome} ({p.ruolo || 'Operatore'})</span>
                    {attivo && <Check className="w-4 h-4 text-[#244235]" />}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-stone-200">
            <button
              onClick={() => setModalSquadraAperto(false)}
              className="px-4 h-11 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-700 text-sm font-semibold"
            >
              Annulla
            </button>
            <button
              type="button"
              onClick={handleSalvaSquadra}
              disabled={salvandoSquadra}
              className="px-5 h-11 rounded-lg bg-[#244235] hover:bg-[#1A3127] disabled:opacity-50 text-white text-sm font-bold flex items-center gap-2 cursor-pointer shadow-xs"
            >
              {salvandoSquadra && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>{salvandoSquadra ? 'Salvataggio...' : 'Salva squadra'}</span>
            </button>
          </div>
        </div>
      </Modal>

      {/* Modale Committente */}
      <Modal
        isOpen={modalClienteAperto}
        onClose={() => setModalClienteAperto(false)}
        title="Committente Conto Terzi"
        maxWidth="md"
      >
        <div className="space-y-4">
          <div>
            <label className="text-xs font-medium text-stone-700 block mb-1">Ragione Sociale / Nome *</label>
            <input
              type="text"
              value={clienteForm.nome || ''}
              onChange={(e) => setClienteForm({ ...clienteForm, nome: e.target.value })}
              className="w-full h-11 px-3 text-sm bg-stone-50 border border-stone-300 rounded-lg font-bold"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-medium text-stone-700 block mb-1">P.IVA / C.F.</label>
              <input
                type="text"
                value={clienteForm.codiceFiscalePIva || ''}
                onChange={(e) => setClienteForm({ ...clienteForm, codiceFiscalePIva: e.target.value })}
                className="w-full h-10 px-3 text-sm bg-stone-50 border border-stone-300 rounded-lg tabular-nums"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-stone-700 block mb-1">Telefono</label>
              <input
                type="tel"
                value={clienteForm.telefono || ''}
                onChange={(e) => setClienteForm({ ...clienteForm, telefono: e.target.value })}
                className="w-full h-10 px-3 text-sm bg-stone-50 border border-stone-300 rounded-lg tabular-nums"
              />
            </div>
            <div className="col-span-2">
              <label className="text-xs font-medium text-stone-700 block mb-1">Indirizzo completo</label>
              <input
                type="text"
                value={clienteForm.indirizzo || ''}
                onChange={(e) => setClienteForm({ ...clienteForm, indirizzo: e.target.value })}
                className="w-full h-10 px-3 text-sm bg-stone-50 border border-stone-300 rounded-lg"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-stone-700 block mb-1">Variazione Listino (%)</label>
              <input
                type="number"
                step="1"
                placeholder="es. -10 per sconto, +10 maggiorazione"
                value={clienteForm.adeguamentoPrezziarioPct || ''}
                onChange={(e) => setClienteForm({ ...clienteForm, adeguamentoPrezziarioPct: parseFloat(e.target.value) || 0 })}
                className="w-full h-10 px-3 text-sm bg-stone-50 border border-stone-300 rounded-lg tabular-nums font-bold"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-stone-200">
            <button
              onClick={() => setModalClienteAperto(false)}
              className="px-4 h-11 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-700 text-sm font-semibold"
            >
              Annulla
            </button>
            <button
              type="button"
              onClick={handleSalvaCliente}
              disabled={salvandoCliente}
              className="px-5 h-11 rounded-lg bg-[#244235] hover:bg-[#1A3127] disabled:opacity-50 text-white text-sm font-bold flex items-center gap-2 cursor-pointer shadow-xs"
            >
              {salvandoCliente && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>{salvandoCliente ? 'Salvataggio...' : 'Salva committente'}</span>
            </button>
          </div>
        </div>
      </Modal>

      {/* MODALE MODIFICA RAPIDA LAVORO REGISTRATO (Bug #6 Fix) */}
      <Modal
        isOpen={modalModificaLavoroAperto}
        onClose={() => setModalModificaLavoroAperto(false)}
        title="Modifica Lavoro Registrato"
      >
        <div className="space-y-4">
          <div className="space-y-3">
            <div>
              <label className="text-xs font-semibold text-stone-700 block mb-1">Data esecuzione</label>
              <input
                type="date"
                value={modData}
                onChange={(e) => setModData(e.target.value)}
                className="w-full h-11 px-3 text-sm bg-stone-50 border border-stone-300 rounded-lg tabular-nums"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-stone-700 block mb-1">
                Importo economico finale (€)
              </label>
              <input
                type="number"
                step="0.01"
                value={modPrezzo}
                onChange={(e) => setModPrezzo(parseFloat(e.target.value) || 0)}
                className="w-full h-11 px-3 text-sm bg-stone-50 border border-stone-300 rounded-lg tabular-nums font-bold"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-stone-700 block mb-1">Note operative</label>
              <textarea
                rows={3}
                placeholder="Aggiungi eventuali note o specifiche sul lavoro svolto..."
                value={modNote}
                onChange={(e) => setModNote(e.target.value)}
                className="w-full p-3 text-sm bg-stone-50 border border-stone-300 rounded-lg"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-stone-200">
            <button
              onClick={() => setModalModificaLavoroAperto(false)}
              className="px-4 h-11 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-700 text-sm font-semibold cursor-pointer"
            >
              Annulla
            </button>
            <button
              type="button"
              onClick={handleSalvaModificaLavoro}
              disabled={salvandoModLavoro}
              className="px-5 h-11 rounded-lg bg-[#244235] hover:bg-[#1A3127] disabled:opacity-50 text-white text-sm font-bold flex items-center gap-2 cursor-pointer shadow-xs"
            >
              {salvandoModLavoro && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>{salvandoModLavoro ? 'Salvataggio...' : 'Salva modifiche'}</span>
            </button>
          </div>
        </div>
      </Modal>

      {/* Alert Conferma Ricarica / Rimozione Dati Demo */}
      <ConfirmDialog
        isOpen={dialogDemoAperto !== null}
        onClose={() => setDialogDemoAperto(null)}
        onConfirm={handleConfermaDemo}
        titolo={
          dialogDemoAperto === 'ricarica'
            ? 'Ripristinare i dati di prova cancellando le modifiche?'
            : dialogDemoAperto === 'azzera'
            ? 'Azzerare e rimuovere tutti i dati dimostrativi?'
            : 'Caricare l\'azienda dimostrativa di prova?'
        }
        messaggio={
          dialogDemoAperto === 'ricarica'
            ? 'Attenzione: questa operazione cancellerà tutte le lavorazioni, i trattamenti e i dati dimostrativi attuali e ripristinerà l\'azienda demo pulita (Tenuta Poggio al Sole). Consigliamo di scaricare prima un backup JSON se hai dati che desideri conservare. Vuoi procedere?'
            : dialogDemoAperto === 'azzera'
            ? 'Sei sicuro di voler rimuovere tutti i dati di prova? Verranno eliminate le lavorazioni demo, i trattamenti demo e i terreni dimostrativi. I tuoi dati reali e le impostazioni rimarranno intatti.'
            : 'Verranno caricati terreni di esempio (vigneti e uliveti), lavorazioni e trattamenti dimostrativi per esplorare l\'applicazione. Puoi azzerarli o ripristinarli in qualsiasi momento.'
        }
        testoConferma={
          dialogDemoAperto === 'ricarica'
            ? 'Sì, ricarica e sovrascrivi'
            : dialogDemoAperto === 'azzera'
            ? 'Sì, azzera tutto il demo'
            : 'Carica dati demo'
        }
        testoAnnulla="Annulla"
        variante={dialogDemoAperto === 'carica' ? 'oliva' : 'danger'}
      />

      {/* Alert Conferma Eliminazione Lavoro */}
      <ConfirmDialog
        isOpen={lavoroDaEliminareId !== null}
        onClose={() => setLavoroDaEliminareId(null)}
        onConfirm={async () => {
          if (lavoroDaEliminareId) {
            await softDeleteLavoro(lavoroDaEliminareId);
            setLavoroDaEliminareId(null);
            mostraToast({ messaggio: 'Registrazione lavoro eliminata', tipo: 'success' });
          }
        }}
        titolo="Elimina registrazione lavoro"
        messaggio="Sei sicuro di voler eliminare questa registrazione lavoro? L'operazione aggiornerà i totali e i rendiconti."
        testoConferma="Elimina"
        variante="danger"
      />

      {/* Alert Conferma Eliminazione Squadra */}
      <ConfirmDialog
        isOpen={squadraDaEliminareId !== null}
        onClose={() => setSquadraDaEliminareId(null)}
        onConfirm={async () => {
          if (squadraDaEliminareId) {
            await softDeleteSquadra(squadraDaEliminareId);
            setSquadraDaEliminareId(null);
            mostraToast({ messaggio: 'Squadra rimossa', tipo: 'success' });
          }
        }}
        titolo="Rimuovi squadra"
        messaggio="Sei sicuro di voler eliminare questa squadra? I singoli collaboratori non verranno eliminati."
        testoConferma="Rimuovi"
        variante="danger"
      />

      {/* Alert Conferma Archiviazione Collaboratore */}
      <ConfirmDialog
        isOpen={personaDaEliminareId !== null}
        onClose={() => setPersonaDaEliminareId(null)}
        onConfirm={async () => {
          if (personaDaEliminareId) {
            await softDeletePersona(personaDaEliminareId);
            setPersonaDaEliminareId(null);
            mostraToast({ messaggio: 'Collaboratore archiviato', tipo: 'success' });
          }
        }}
        titolo="Archivia collaboratore"
        messaggio="Sei sicuro di voler archiviare questo collaboratore? Verrà rimosso dalle squadre attive, ma lo storico dei lavori svolti rimarrà intatto."
        testoConferma="Archivia"
        variante="danger"
      />

      {/* Alert Conferma Archiviazione Committente */}
      <ConfirmDialog
        isOpen={clienteDaEliminareId !== null}
        onClose={() => setClienteDaEliminareId(null)}
        onConfirm={async () => {
          if (clienteDaEliminareId) {
            await softDeleteProprietario(clienteDaEliminareId);
            setClienteDaEliminareId(null);
            mostraToast({ messaggio: 'Committente archiviato', tipo: 'success' });
          }
        }}
        titolo="Archivia committente"
        messaggio="Sei sicuro di voler archiviare questo committente? Le registrazioni delle lavorazioni passate rimarranno conservate."
        testoConferma="Archivia"
        variante="danger"
      />

      {/* Alert Conferma Ripristino Backup Completo */}
      <ConfirmDialog
        isOpen={backupRipristinoDaConfermare !== null}
        onClose={() => setBackupRipristinoDaConfermare(null)}
        onConfirm={async () => {
          if (backupRipristinoDaConfermare) {
            try {
              await ripristinaBackupCompleto(backupRipristinoDaConfermare);
              setBackupRipristinoDaConfermare(null);
              mostraToast({ messaggio: 'Database ripristinato con successo', tipo: 'success' });
              setTimeout(() => window.location.reload(), 800);
            } catch (err: any) {
              console.error(err);
              mostraToast({ messaggio: err?.message || 'Errore durante il ripristino del backup', tipo: 'error' });
            }
          }
        }}
        titolo="Ripristinare il database da backup?"
        messaggio="ATTENZIONE: questa operazione sovrascriverà tutti i dati correnti con le tabelle contenute nel file selezionato. Si consiglia di effettuare prima un backup dei dati attuali. Vuoi procedere?"
        testoConferma="Sì, sovrascrivi e ripristina"
        variante="danger"
      />

      {/* MODALE NUOVA / MODIFICA VOCE PREZZIARIO */}
      <Modal
        isOpen={modalNuovaVocePrezziarioAperto}
        onClose={() => setModalNuovaVocePrezziarioAperto(false)}
        title={prezziario.some((p) => p.id === vocePrezziarioForm.id) ? "Modifica tariffa" : "Nuova tariffa"}
      >
        <div className="space-y-4">
          <div>
            <label className="text-xs font-semibold text-stone-700 block mb-1">
              Nome della tariffa *
            </label>
            <input
              type="text"
              placeholder="es. Potatura Guyot specializzata, Trinciatura sarmenti, Raccolta manuale..."
              value={vocePrezziarioForm.nome || ''}
              onChange={(e) => setVocePrezziarioForm((prev) => ({ ...prev, nome: e.target.value }))}
              className="w-full h-11 px-3 text-sm bg-stone-50 border border-stone-300 rounded-lg font-semibold text-stone-900 focus:outline-none focus:ring-2 focus:ring-[#244235]"
              autoFocus
            />
            <span className="text-[11px] text-stone-500 mt-1 block">
              Nome identificativo che compare nel prezziario e nei rendiconti aziendali
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-stone-700 block mb-1">Lavorazione / Attività base *</label>
              <select
                value={vocePrezziarioForm.attivitaId || ''}
                onChange={(e) => {
                  const newAttId = e.target.value;
                  const newAttObj = attivitaList.find((a) => a.id === newAttId);
                  setVocePrezziarioForm((prev) => {
                    const oldAttObj = attivitaList.find((a) => a.id === prev.attivitaId);
                    const deveAggiornareNome = !prev.nome || prev.nome === oldAttObj?.nome;
                    return {
                      ...prev,
                      attivitaId: newAttId,
                      nome: deveAggiornareNome && newAttObj ? newAttObj.nome : prev.nome,
                    };
                  });
                }}
                className="w-full h-11 px-3 text-sm bg-stone-50 border border-stone-300 rounded-lg font-semibold"
              >
                {attivitaList.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.nome} ({a.categoria})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-xs font-semibold text-stone-700 block mb-1">Coltura di riferimento</label>
              <select
                value={vocePrezziarioForm.colturaId || '*'}
                onChange={(e) => setVocePrezziarioForm((prev) => ({ ...prev, colturaId: e.target.value }))}
                className="w-full h-11 px-3 text-sm bg-stone-50 border border-stone-300 rounded-lg"
              >
                <option value="*">Generale / Tutte le colture (*)</option>
                {coltureList.map((colt) => (
                  <option key={colt.id} value={colt.id}>
                    {colt.nome}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-xs font-semibold text-stone-700 block mb-1">Strumento / Mezzo *</label>
              <select
                value={vocePrezziarioForm.strumentoId || ''}
                onChange={(e) => setVocePrezziarioForm((prev) => ({ ...prev, strumentoId: e.target.value }))}
                className="w-full h-11 px-3 text-sm bg-stone-50 border border-stone-300 rounded-lg"
              >
                {strumentiList.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.nome}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-xs font-semibold text-stone-700 block mb-1">Modalità di calcolo</label>
              <select
                value={vocePrezziarioForm.modalitaCalcolo || 'per_persona'}
                onChange={(e) => setVocePrezziarioForm((prev) => ({ ...prev, modalitaCalcolo: e.target.value as any }))}
                className="w-full h-11 px-3 text-sm bg-stone-50 border border-stone-300 rounded-lg"
              >
                <option value="per_persona">Per persona (in base alle quote presenze)</option>
                <option value="per_cantiere">Per cantiere (tariffa fissa squadra)</option>
                <option value="per_ettaro">Per ettaro (superficie lavorata)</option>
                <option value="misto_cantiere_ettaro">Misto (quota cantiere + quota/ha)</option>
                <option value="forfettario">A forfait</option>
              </select>
            </div>

            <div>
              <label className="text-xs font-semibold text-stone-700 block mb-1">Giornata Intera 1 gg (€) *</label>
              <input
                type="text"
                inputMode="decimal"
                placeholder="es. 100.0"
                value={vocePrezziarioForm.importoGiornata !== undefined ? vocePrezziarioForm.importoGiornata : ''}
                onChange={(e) => {
                  const val = e.target.value;
                  const num = parseFloat(val.replace(',', '.'));
                  setVocePrezziarioForm((prev) => ({
                    ...prev,
                    importoGiornata: val as any,
                    importoMezzaGiornata: (!isNaN(num) && (!prev.importoMezzaGiornata || prev.importoMezzaGiornata === Math.round(num * 0.55 * 10) / 10))
                      ? Math.round(num * 0.55 * 10) / 10
                      : prev.importoMezzaGiornata
                  }));
                }}
                className="w-full h-11 px-3 text-sm bg-stone-50 border border-stone-300 rounded-lg tabular-nums font-bold"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-stone-700 block mb-1">Mezza Giornata ½ gg (€) *</label>
              <input
                type="text"
                inputMode="decimal"
                placeholder="es. 55.0"
                value={vocePrezziarioForm.importoMezzaGiornata !== undefined ? vocePrezziarioForm.importoMezzaGiornata : ''}
                onChange={(e) => setVocePrezziarioForm((prev) => ({ ...prev, importoMezzaGiornata: e.target.value as any }))}
                className="w-full h-11 px-3 text-sm bg-stone-50 border border-stone-300 rounded-lg tabular-nums font-bold"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-stone-700 block mb-1">Quota per ettaro (€/ha, facoltativa)</label>
              <input
                type="text"
                inputMode="decimal"
                placeholder="es. 0 oppure 45.0"
                value={vocePrezziarioForm.importoPerEttaro !== undefined ? vocePrezziarioForm.importoPerEttaro : ''}
                onChange={(e) => setVocePrezziarioForm((prev) => ({ ...prev, importoPerEttaro: e.target.value as any }))}
                className="w-full h-11 px-3 text-sm bg-stone-50 border border-stone-300 rounded-lg tabular-nums"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-stone-700 block mb-1">Minimo uscita (€, facoltativo)</label>
              <input
                type="text"
                inputMode="decimal"
                placeholder="es. 60.0"
                value={vocePrezziarioForm.minimoUscitaEuro !== undefined ? vocePrezziarioForm.minimoUscitaEuro : ''}
                onChange={(e) => setVocePrezziarioForm((prev) => ({ ...prev, minimoUscitaEuro: e.target.value as any }))}
                className="w-full h-11 px-3 text-sm bg-stone-50 border border-stone-300 rounded-lg tabular-nums"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-stone-200">
            <button
              type="button"
              onClick={() => setModalNuovaVocePrezziarioAperto(false)}
              className="px-4 h-11 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-700 text-sm font-semibold cursor-pointer"
            >
              Annulla
            </button>
            <button
              type="button"
              onClick={handleSalvaVocePrezziario}
              disabled={salvandoVocePrezziario}
              className="px-5 h-11 rounded-lg bg-[#244235] hover:bg-[#1A3127] disabled:opacity-50 text-white text-sm font-bold flex items-center gap-2 cursor-pointer shadow-xs"
            >
              {salvandoVocePrezziario && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>{salvandoVocePrezziario ? 'Salvataggio...' : 'Salva tariffa'}</span>
            </button>
          </div>
        </div>
      </Modal>

      {/* ConfirmDialog eliminazione voce prezziario */}
      <ConfirmDialog
        isOpen={voceDaEliminareId !== null}
        onClose={() => setVoceDaEliminareId(null)}
        onConfirm={async () => {
          if (voceDaEliminareId) await handleEliminaVocePrezziario(voceDaEliminareId);
        }}
        titolo="Eliminare questa tariffa dal prezziario?"
        messaggio="La tariffa verrà rimossa dall'elenco del prezziario aziendale. I lavori registrati in precedenza manterranno il loro valore economico memorizzato."
        testoConferma="Elimina tariffa"
        variante="danger"
      />

      {/* Alert Conferma Ripristino Prezziario Media Nazionale */}
      <ConfirmDialog
        isOpen={dialogRipristinaPrezziarioAperto}
        onClose={() => setDialogRipristinaPrezziarioAperto(false)}
        onConfirm={handleRipristinaPrezziarioNazionale}
        titolo="Ripristinare il prezziario con la Media Nazionale?"
        messaggio="Tutte le tariffe del prezziario aziendale verranno reimpostate sui valori medi nazionali di riferimento dell'agricoltura italiana (potature, trattamenti con atomizzatore, trinciatura, vendemmia manuale, raccolta olive, ecc.). Le eventuali modifiche manuali apportate finora verranno sovrascritte. Vuoi continuare?"
        testoConferma={ripristinandoPrezziario ? "Ripristino in corso..." : "Sì, ripristina media nazionale"}
        testoAnnulla="Annulla"
        variante="oliva"
      />
    </div>
  );
};
