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
  Plus,
  Trash2,
  Edit2,
  TrendingUp,
  RotateCcw,
  Check,
  Loader2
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
import { caricaAziendaDemo, rimuoviAziendaDemo } from '../db/seed';
import { EMPTY_ARRAY } from '../utils/empty';
import { SegmentedTabs } from '../components/SegmentedTabs';
import { GestioneMaterialiPanel } from '../components/GestioneMaterialiPanel';
import { Badge } from '../components/Badge';
import { Modal } from '../components/Modal';
import { ConfirmDialog } from '../components/ConfirmDialog';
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
    return prezziario.filter((p) => {
      if (filtroColturaPrezzi !== 'tutte' && p.colturaId !== filtroColturaPrezzi && p.colturaId !== '*') return false;
      return true;
    });
  }, [prezziario, filtroColturaPrezzi]);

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
    <div className="pb-28 max-w-7xl mx-auto px-4 sm:px-6 pt-4 space-y-6">
      {/* Testata e selettore 5 schede */}
      <div className="space-y-3 border-b border-[#D6D3C9] pb-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-stone-900 tracking-tight">
            Gestione Aziendale e Rendicontazione
          </h1>
          <p className="text-xs sm:text-sm text-stone-600">
            Estratti conto terzi, anagrafiche, prezziario unico, base dati materiali e impostazioni di sistema
          </p>
        </div>

        <SegmentedTabs<SottoSchedaGestione>
          tabs={[
            { id: 'rendiconti', label: 'Rendiconti' },
            { id: 'squadre_persone_clienti', label: 'Anagrafiche' },
            { id: 'prezziario', label: 'Prezziario' },
            { id: 'materiali', label: 'Materiali & Costi' },
            { id: 'azienda_sistema', label: 'Azienda' },
          ]}
          activeTab={schedaAttiva}
          onChange={setSchedaAttiva}
        />
      </div>

      {/* ================= SCHEDA: BASE DATI MATERIALI & COSTI ================= */}
      {schedaAttiva === 'materiali' && <GestioneMaterialiPanel />}

      {/* ================= SCHEDA 1: RENDICONTI ED ESTRAZIONI ================= */}
      {schedaAttiva === 'rendiconti' && (
        <div className="space-y-5">
          {/* Barra selettore periodo: Mese / Anno + Esportazioni */}
          <div className="bg-white rounded-xl border border-[#D6D3C9] p-4 flex flex-col md:flex-row md:items-center justify-between gap-3 shadow-2xs">
            <div className="flex flex-wrap items-center gap-3">
              {/* Selettore tipologia estrazione: Mese vs Anno */}
              <div className="inline-flex p-1 bg-stone-100 rounded-lg border border-stone-200 text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => setTipoPeriodo('mese')}
                  className={`px-3 py-1.5 rounded-md transition-colors cursor-pointer ${
                    tipoPeriodo === 'mese'
                      ? 'bg-[#244235] text-white shadow-xs'
                      : 'text-stone-700 hover:text-stone-900'
                  }`}
                >
                  Mensile
                </button>
                <button
                  type="button"
                  onClick={() => setTipoPeriodo('anno')}
                  className={`px-3 py-1.5 rounded-md transition-colors cursor-pointer ${
                    tipoPeriodo === 'anno'
                      ? 'bg-[#244235] text-white shadow-xs'
                      : 'text-stone-700 hover:text-stone-900'
                  }`}
                >
                  Annuale
                </button>
              </div>

              {/* Navigatore Periodo */}
              {tipoPeriodo === 'mese' ? (
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => setMeseCorrente(subMonths(meseCorrente, 1))}
                    className="w-9 h-9 rounded-lg border border-stone-300 hover:bg-stone-100 flex items-center justify-center cursor-pointer text-stone-700"
                    aria-label="Mese precedente"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <div className="text-sm sm:text-base font-bold text-stone-900 capitalize min-w-[160px] text-center">
                    {format(meseCorrente, 'MMMM yyyy', { locale: it })}
                  </div>
                  <button
                    onClick={() => setMeseCorrente(addMonths(meseCorrente, 1))}
                    className="w-9 h-9 rounded-lg border border-stone-300 hover:bg-stone-100 flex items-center justify-center cursor-pointer text-stone-700"
                    aria-label="Mese successivo"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => setAnnoCorrente((prev) => prev - 1)}
                    className="w-9 h-9 rounded-lg border border-stone-300 hover:bg-stone-100 flex items-center justify-center cursor-pointer text-stone-700"
                    aria-label="Anno precedente"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <select
                    value={annoCorrente}
                    onChange={(e) => setAnnoCorrente(Number(e.target.value))}
                    aria-label="Seleziona annata"
                    className="h-9 px-3 bg-stone-50 border border-stone-300 rounded-lg text-sm font-bold text-stone-900 cursor-pointer min-w-[130px] text-center"
                  >
                    {anniDisponibili.map((y) => (
                      <option key={y} value={y}>
                        Annata {y}
                      </option>
                    ))}
                  </select>
                  <button
                    onClick={() => setAnnoCorrente((prev) => prev + 1)}
                    className="w-9 h-9 rounded-lg border border-stone-300 hover:bg-stone-100 flex items-center justify-center cursor-pointer text-stone-700"
                    aria-label="Anno successivo"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>

            {/* Pulsanti Stampa PDF e Scarica CSV */}
            <div className="flex items-center gap-2">
              <button
                onClick={handleEsportaPdfRendiconto}
                className="h-9 sm:h-10 px-3.5 sm:px-4 rounded-lg bg-[#244235] hover:bg-[#1B3328] text-white text-xs font-semibold flex items-center gap-2 cursor-pointer shadow-2xs"
                title={`Esporta report PDF per ${tipoPeriodo === 'mese' ? format(meseCorrente, 'MMMM yyyy', { locale: it }) : `l'anno ${annoCorrente}`}`}
              >
                <FileDown className="w-4 h-4" />
                <span>Stampa Rendiconto PDF</span>
              </button>
              <button
                onClick={handleEsportaCsvRendiconto}
                className="h-9 sm:h-10 px-3 rounded-lg border border-stone-300 hover:bg-stone-50 text-stone-700 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                title={`Scarica CSV per ${tipoPeriodo === 'mese' ? format(meseCorrente, 'MMMM yyyy', { locale: it }) : `l'anno ${annoCorrente}`}`}
              >
                <Download className="w-4 h-4" />
                <span>CSV</span>
              </button>
            </div>
          </div>

          {/* Configurazione interruttori di stampa e filtri combinati */}
          <div className="bg-white rounded-xl border border-[#D6D3C9] p-4 sm:p-5 shadow-2xs space-y-4">
            <div className="flex items-center justify-between border-b border-stone-200 pb-2">
              <span className="text-xs font-semibold text-stone-700 uppercase tracking-wider">
                Filtri di estrazione
              </span>
              <span className="text-xs text-stone-500 tabular-nums">
                {estrazione.totali.lavoriCount} lavorazioni trovate
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-xs">
              <div>
                <label className="text-stone-600 block mb-1">Ambito</label>
                <select
                  value={ambitoFiltro}
                  onChange={(e) => setAmbitoFiltro(e.target.value as any)}
                  className="w-full h-9 px-2 bg-stone-50 border border-stone-300 rounded-md font-semibold"
                >
                  <option value="terzi">Conto terzi</option>
                  <option value="proprio">Azienda propria</option>
                  <option value="tutti">Tutti</option>
                </select>
              </div>

              <div>
                <label className="text-stone-600 block mb-1">Committente</label>
                <select
                  value={clienteFiltroId}
                  onChange={(e) => setClienteFiltroId(e.target.value)}
                  className="w-full h-9 px-2 bg-stone-50 border border-stone-300 rounded-md"
                >
                  <option value="">Tutti i committenti</option>
                  {proprietari.filter((p) => p.tipo === 'terzo').map((p) => (
                    <option key={p.id} value={p.id}>{p.nome}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-stone-600 block mb-1">Appezzamento</label>
                <select
                  value={terrenoFiltroId}
                  onChange={(e) => setTerrenoFiltroId(e.target.value)}
                  className="w-full h-9 px-2 bg-stone-50 border border-stone-300 rounded-md"
                >
                  <option value="">Tutti i terreni</option>
                  {terreni.map((t) => (
                    <option key={t.id} value={t.id}>{t.nome}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-stone-600 block mb-1">Squadra</label>
                <select
                  value={squadraFiltroId}
                  onChange={(e) => setSquadraFiltroId(e.target.value)}
                  className="w-full h-9 px-2 bg-stone-50 border border-stone-300 rounded-md"
                >
                  <option value="">Tutte le squadre</option>
                  {squadre.map((s) => (
                    <option key={s.id} value={s.id}>{s.nome}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-stone-600 block mb-1">Singola Persona</label>
                <select
                  value={personaFiltroId}
                  onChange={(e) => setPersonaFiltroId(e.target.value)}
                  className="w-full h-9 px-2 bg-stone-50 border border-stone-300 rounded-md font-semibold text-[#244235]"
                >
                  <option value="">Tutte le persone</option>
                  {persone.map((p) => (
                    <option key={p.id} value={p.id}>{p.nome}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-stone-600 block mb-1">Stato saldo</label>
                <select
                  value={statoSaldoFiltro}
                  onChange={(e) => setStatoSaldoFiltro(e.target.value as any)}
                  className="w-full h-9 px-2 bg-stone-50 border border-stone-300 rounded-md"
                >
                  <option value="tutti">Tutti</option>
                  <option value="da_saldare">Da saldare</option>
                  <option value="saldato">Saldato</option>
                </select>
              </div>
            </div>

            {/* I 4 interruttori configurabili prima della stampa PDF/CSV */}
            <div className="pt-3 border-t border-stone-100 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs">
              <span className="font-semibold text-stone-700">Opzioni foglio di stampa:</span>

              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={opzMostraPrezzi}
                  onChange={(e) => setOpzMostraPrezzi(e.target.checked)}
                  className="w-4 h-4 rounded text-[#244235]"
                />
                <span>Mostra importi in Euro</span>
              </label>

              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={opzMostraNomiOperatori}
                  onChange={(e) => setOpzMostraNomiOperatori(e.target.checked)}
                  className="w-4 h-4 rounded text-[#244235]"
                />
                <span>Mostra nomi singoli operatori</span>
              </label>

              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={opzMostraNoteStrumenti}
                  onChange={(e) => setOpzMostraNoteStrumenti(e.target.checked)}
                  className="w-4 h-4 rounded text-[#244235]"
                />
                <span>Mostra attrezzi e note</span>
              </label>

              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={opzMostraStatoSaldo}
                  onChange={(e) => setOpzMostraStatoSaldo(e.target.checked)}
                  className="w-4 h-4 rounded text-[#244235]"
                />
                <span>Includi stato saldi</span>
              </label>
            </div>
          </div>

          {/* KPI Riepilogo mese con identità Terroir Mediterraneo */}
          <div className="space-y-2">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3.5 bg-gradient-to-br from-[#F5F8F5] to-white rounded-xl border border-[#BFD5C8] shadow-2xs text-center border-l-4 border-l-[#1E3F30]">
                <div className="text-xs text-stone-600 font-semibold">Giornate uomo</div>
                <div className="text-xl font-extrabold text-[#1E3F30] tabular-nums mt-0.5">
                  {estrazione.totali.giornateUomoTotali} <span className="text-xs font-normal">gg</span>
                </div>
              </div>
              <div className="p-3.5 bg-white rounded-xl border border-[#D6D3C9] shadow-2xs text-center">
                <div className="text-xs text-stone-600 font-semibold">Valore complessivo</div>
                <div className="text-xl font-extrabold text-stone-900 tabular-nums mt-0.5">
                  {estrazione.totali.valoreTotaleEuro.toFixed(2)} €
                </div>
              </div>
              <div className="p-3.5 bg-gradient-to-br from-[#FFFBEB] to-white rounded-xl border border-[#FDE68A] shadow-2xs text-center border-l-4 border-l-[#B45309]">
                <div className="text-xs text-[#B45309] font-bold">Da incassare</div>
                <div className="text-xl font-extrabold text-[#B45309] tabular-nums mt-0.5">
                  {estrazione.totali.daSaldareEuro.toFixed(2)} €
                </div>
              </div>
              <div className="p-3.5 bg-gradient-to-br from-[#F7FEE7] to-white rounded-xl border border-[#D9F99D] shadow-2xs text-center border-l-4 border-l-[#4D7C0F]">
                <div className="text-xs text-[#4D7C0F] font-bold">Incassato / Saldato</div>
                <div className="text-xl font-extrabold text-[#4D7C0F] tabular-nums mt-0.5">
                  {estrazione.totali.saldatoEuro.toFixed(2)} €
                </div>
              </div>
            </div>

            {/* Barra visiva di riparto incassato vs da saldare */}
            {estrazione.totali.valoreTotaleEuro > 0 && (
              <div className="bg-white p-2.5 rounded-xl border border-stone-200 shadow-2xs space-y-1">
                <div className="flex justify-between text-[11px] text-stone-600 font-medium">
                  <span className="text-[#4D7C0F] font-bold">
                    Incassato: {((estrazione.totali.saldatoEuro / estrazione.totali.valoreTotaleEuro) * 100).toFixed(0)}%
                  </span>
                  <span className="text-[#B45309] font-bold">
                    Da saldare: {((estrazione.totali.daSaldareEuro / estrazione.totali.valoreTotaleEuro) * 100).toFixed(0)}%
                  </span>
                </div>
                <div className="h-2 w-full bg-amber-200/60 rounded-full overflow-hidden flex">
                  <div
                    className="h-full bg-[#4D7C0F] transition-all duration-500"
                    style={{
                      width: `${(estrazione.totali.saldatoEuro / estrazione.totali.valoreTotaleEuro) * 100}%`,
                    }}
                  />
                  <div
                    className="h-full bg-[#B45309] transition-all duration-500"
                    style={{
                      width: `${(estrazione.totali.daSaldareEuro / estrazione.totali.valoreTotaleEuro) * 100}%`,
                    }}
                  />
                </div>
              </div>
            )}
          </div>

          {/* Viste di raggruppamento (Responsive grid per mobile-first) */}
          <div className="space-y-3">
            <div className="w-full">
              <div className="grid grid-cols-2 sm:inline-flex gap-1 w-full sm:w-auto bg-stone-200/70 p-1 rounded-xl border border-[#D6D3C9] text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => setVistaRaggruppamento('clienti')}
                  className={`px-3 py-2 sm:py-1.5 rounded-lg transition-all text-center truncate cursor-pointer ${
                    vistaRaggruppamento === 'clienti' ? 'bg-[#1E3F30] text-white shadow-xs' : 'text-stone-700 hover:bg-white/60'
                  }`}
                >
                  Clienti ({estrazione.riepilogoClienti.length})
                </button>
                <button
                  type="button"
                  onClick={() => setVistaRaggruppamento('persone')}
                  className={`px-3 py-2 sm:py-1.5 rounded-lg transition-all text-center truncate cursor-pointer ${
                    vistaRaggruppamento === 'persone' ? 'bg-[#1E3F30] text-white shadow-xs' : 'text-stone-700 hover:bg-white/60'
                  }`}
                >
                  Presenze ({estrazione.riepilogoPersone.length})
                </button>
                <button
                  type="button"
                  onClick={() => setVistaRaggruppamento('terreni')}
                  className={`px-3 py-2 sm:py-1.5 rounded-lg transition-all text-center truncate cursor-pointer ${
                    vistaRaggruppamento === 'terreni' ? 'bg-[#1E3F30] text-white shadow-xs' : 'text-stone-700 hover:bg-white/60'
                  }`}
                >
                  Terreni ({estrazione.riepilogoTerreni.length})
                </button>
                <button
                  type="button"
                  onClick={() => setVistaRaggruppamento('dettaglio')}
                  className={`px-3 py-2 sm:py-1.5 rounded-lg transition-all text-center truncate cursor-pointer ${
                    vistaRaggruppamento === 'dettaglio' ? 'bg-[#1E3F30] text-white shadow-xs' : 'text-stone-700 hover:bg-white/60'
                  }`}
                >
                  Cronologico ({estrazione.righe.length})
                </button>
              </div>
            </div>

            {/* Vista 1: Per Cliente */}
            {vistaRaggruppamento === 'clienti' && (
              <div className="space-y-3">
                {estrazione.riepilogoClienti.map((rc) => (
                  <div key={rc.cliente.id} className="bg-white rounded-xl border border-[#D6D3C9] p-4 sm:p-5 shadow-2xs space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-stone-200 pb-3">
                      <div>
                        <div className="font-bold text-stone-900 text-base">{rc.cliente.nome}</div>
                        <div className="text-xs text-stone-600">
                          {rc.cliente.indirizzo || 'Nessun indirizzo'} {rc.cliente.codiceFiscalePIva && `· P.IVA: ${rc.cliente.codiceFiscalePIva}`}
                        </div>
                      </div>

                      <div className="flex items-center gap-3">
                        {rc.importoDaSaldare > 0 && (
                          <button
                            onClick={() => handleSaldaLavoriCommittente(rc.lavoroIds)}
                            className="h-8 px-3 rounded bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-semibold cursor-pointer"
                          >
                            Segna saldati tutti ({rc.importoDaSaldare.toFixed(2)} €)
                          </button>
                        )}
                        <div className="text-right tabular-nums">
                          <div className="font-bold text-stone-900 text-base">{rc.importoTotale.toFixed(2)} €</div>
                          <div className="text-xs text-stone-600">{rc.giornateUomoTotali} gg persona</div>
                        </div>
                      </div>
                    </div>

                    <div className="text-xs text-stone-700 flex justify-between">
                      <span>Lavorazioni eseguite: <strong>{rc.lavoriCount}</strong></span>
                      <span>Da saldare: <strong className="text-amber-700">{rc.importoDaSaldare.toFixed(2)} €</strong></span>
                      <span>Saldato: <strong className="text-emerald-800">{rc.importoSaldato.toFixed(2)} €</strong></span>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Vista 2: Per Persona / Foglio Presenze */}
            {vistaRaggruppamento === 'persone' && (
              <div className="bg-white rounded-xl border border-[#D6D3C9] divide-y divide-stone-100 overflow-hidden shadow-2xs">
                {estrazione.riepilogoPersone.map((rp) => (
                  <div key={rp.persona.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs sm:text-sm">
                    <div>
                      <div className="font-bold text-stone-900">{rp.persona.nome}</div>
                      <div className="text-xs text-stone-600">
                        {rp.persona.ruolo || 'Collaboratore'}
                        {rp.persona.patentinoFitoNumero && ` · Patentino: ${rp.persona.patentinoFitoNumero}`}
                      </div>
                    </div>

                    <div className="flex items-center gap-6 text-right tabular-nums">
                      <div>
                        <div className="font-bold text-stone-900">{rp.giornateIntere} int. / {rp.mezzeGiornate} ½</div>
                        <div className="text-[11px] text-stone-500">Quote presenze</div>
                      </div>
                      <div>
                        <div className="font-bold text-[#244235] text-base">{rp.giornateEquivalenti} gg</div>
                        <div className="text-[11px] text-stone-500">
                          {rp.giornateSuTerzi} terzi · {rp.giornateSuProprio} proprio
                        </div>
                      </div>
                      <div>
                        <div className="font-bold text-stone-900">{rp.valoreProQuotaTotale.toFixed(2)} €</div>
                        <div className="text-[11px] text-stone-500">Valore pro-quota</div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Vista 3: Per Terreno */}
            {vistaRaggruppamento === 'terreni' && (
              <div className="bg-white rounded-xl border border-[#D6D3C9] divide-y divide-stone-100 overflow-hidden shadow-2xs">
                {estrazione.riepilogoTerreni.map((rt) => (
                  <div key={rt.terreno.id} className="p-4 flex items-center justify-between gap-3 text-xs sm:text-sm">
                    <div>
                      <div className="font-bold text-stone-900">{rt.terreno.nome}</div>
                      <div className="text-xs text-stone-600">
                        {rt.terreno.colturaId} · {rt.terreno.superficieHa.toFixed(2)} ha
                      </div>
                    </div>

                    <div className="flex items-center gap-6 text-right tabular-nums">
                      <div>
                        <div className="font-bold text-stone-900">{rt.lavoriCount} lavori</div>
                        <div className="text-[11px] text-stone-500">{rt.giornateUomoTotali} gg persona</div>
                      </div>
                      <div>
                        <div className="font-bold text-stone-900 text-base">{rt.valoreTotaleEuro.toFixed(2)} €</div>
                        <div className="text-[11px] text-stone-500">Valore economico</div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Vista 4: Dettaglio Cronologico */}
            {vistaRaggruppamento === 'dettaglio' && (
              <div className="bg-white rounded-xl border border-[#D6D3C9] divide-y divide-stone-100 overflow-hidden shadow-2xs">
                {estrazione.righe.map((r) => {
                  const att = attivitaMap.get(r.lavoro.attivitaId)?.nome || r.lavoro.attivitaId;
                  const opNomi = r.personeCoinvolte.map((p) => `${p.persona.nome} (${p.quota} gg)`).join(', ');

                  return (
                    <div key={r.lavoro.id} className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs sm:text-sm hover:bg-stone-50/50 transition-colors">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-bold text-stone-900">{att}</span>
                          <span className="text-stone-400">·</span>
                          <span className="text-stone-700 font-medium">{r.cliente?.nome || r.terreno?.nome}</span>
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
                        <div className="text-xs text-stone-600 flex items-center gap-2 flex-wrap">
                          <span className="tabular-nums font-medium">{r.lavoro.data}</span>
                          <span className="text-stone-300">|</span>
                          <span>Operatori: {opNomi}</span>
                          {r.lavoro.note && (
                            <>
                              <span className="text-stone-300">|</span>
                              <span className="italic text-stone-500">"{r.lavoro.note}"</span>
                            </>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-4 self-end sm:self-center shrink-0">
                        <div className="text-right shrink-0 tabular-nums">
                          <div className="font-bold text-stone-900 text-sm sm:text-base">
                            {(r.valoreProQuotaEuro ?? r.lavoro.prezzoFinale).toFixed(2)} €
                          </div>
                          <div className="text-[11px] text-stone-500">
                            {r.quotaPersonaSelezionata ?? r.lavoro.giornateUomoTotali} gg
                          </div>
                        </div>

                        <div className="flex items-center gap-1 border-l border-stone-200 pl-3">
                          <button
                            type="button"
                            onClick={() => apriModificaLavoro(r.lavoro)}
                            className="p-1.5 rounded-md hover:bg-stone-200 text-stone-600 cursor-pointer"
                            title="Modifica lavoro"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setLavoroDaEliminareId(r.lavoro.id)}
                            className="p-1.5 rounded-md hover:bg-rose-100 text-stone-400 hover:text-rose-600 cursor-pointer"
                            title="Elimina lavoro"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ================= SCHEDA 2: SQUADRE, PERSONE E CLIENTI ================= */}
      {schedaAttiva === 'squadre_persone_clienti' && (
        <div className="space-y-6">
          {/* 1. Squadre */}
          <div className="bg-white rounded-xl border border-[#D6D3C9] p-5 shadow-2xs space-y-4">
            <div className="flex items-center justify-between border-b border-stone-200 pb-3">
              <div>
                <h2 className="text-base font-bold text-stone-900">Squadre di lavoro abituali</h2>
                <p className="text-xs text-stone-600">Richiamabili in 1 tap quando si registra un lavoro</p>
              </div>
              <button
                onClick={() => {
                  setSquadraForm({ nome: '', personaIds: [] });
                  setModalSquadraAperto(true);
                }}
                className="h-9 px-3 rounded-lg bg-[#244235] hover:bg-[#1B3328] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer shadow-2xs"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Nuova squadra</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {squadre.map((sq) => (
                <div key={sq.id} className="p-3.5 bg-stone-50 rounded-lg border border-stone-200 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-stone-900 text-sm">{sq.nome}</span>
                    <button
                      type="button"
                      onClick={() => setSquadraDaEliminareId(sq.id)}
                      className="w-10 h-10 flex items-center justify-center rounded-lg text-stone-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                      aria-label="Elimina squadra"
                      title="Elimina squadra"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="text-xs text-stone-600">
                    Componenti ({sq.personaIds.length}):{' '}
                    <strong>{sq.personaIds.map((id) => persone.find((p) => p.id === id)?.nome || id).join(', ')}</strong>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* 2. Persone */}
          <div className="bg-white rounded-xl border border-[#D6D3C9] p-5 shadow-2xs space-y-4">
            <div className="flex items-center justify-between border-b border-stone-200 pb-3">
              <div>
                <h2 className="text-base font-bold text-stone-900">Collaboratori e Operatori</h2>
                <p className="text-xs text-stone-600">Titolare, familiari e operai agricoli</p>
              </div>
              <button
                onClick={() => {
                  setPersonaForm({ nome: '', ruolo: '' });
                  setModalPersonaAperto(true);
                }}
                className="h-9 px-3 rounded-lg bg-[#244235] hover:bg-[#1B3328] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer shadow-2xs"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Nuovo collaboratore</span>
              </button>
            </div>

            <div className="divide-y divide-stone-100 border border-stone-200 rounded-lg overflow-hidden">
              {persone.map((p) => (
                <div key={p.id} className="p-3 flex items-center justify-between gap-3 text-xs sm:text-sm">
                  <div>
                    <span className="font-bold text-stone-900">{p.nome}</span>
                    <span className="text-stone-600 ml-2">({p.ruolo || 'Operatore'})</span>
                    {p.patentinoFitoNumero && (
                      <span className="text-stone-500 block text-xs">
                        Patentino fitosanitario: <strong>{p.patentinoFitoNumero}</strong> (scad. {p.patentinoScadenza || '-'})
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        setPersonaForm({ ...p });
                        setModalPersonaAperto(true);
                      }}
                      className="w-10 h-10 flex items-center justify-center rounded-lg text-stone-500 hover:text-stone-800 hover:bg-stone-100 cursor-pointer"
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
          </div>

          {/* 3. Committenti Conto Terzi */}
          <div className="bg-white rounded-xl border border-[#D6D3C9] p-5 shadow-2xs space-y-4">
            <div className="flex items-center justify-between border-b border-stone-200 pb-3">
              <div>
                <h2 className="text-base font-bold text-stone-900">Committenti Conto Terzi</h2>
                <p className="text-xs text-stone-600">Clienti con eventuale variazione % sul prezziario</p>
              </div>
              <button
                onClick={() => {
                  setClienteForm({ nome: '', tipo: 'terzo', adeguamentoPrezziarioPct: 0 });
                  setModalClienteAperto(true);
                }}
                className="h-9 px-3 rounded-lg bg-[#244235] hover:bg-[#1B3328] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer shadow-2xs"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Nuovo committente</span>
              </button>
            </div>

            <div className="divide-y divide-stone-100 border border-stone-200 rounded-lg overflow-hidden">
              {proprietari.filter((p) => p.tipo === 'terzo').map((c) => (
                <div key={c.id} className="p-3.5 flex items-center justify-between gap-3 text-xs sm:text-sm">
                  <div>
                    <div className="font-bold text-stone-900">{c.nome}</div>
                    <div className="text-xs text-stone-600">
                      {c.indirizzo || 'Nessun indirizzo'} {c.codiceFiscalePIva && `· P.IVA: ${c.codiceFiscalePIva}`}
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    {c.adeguamentoPrezziarioPct !== undefined && c.adeguamentoPrezziarioPct !== 0 && (
                      <Badge variant={c.adeguamentoPrezziarioPct < 0 ? 'success' : 'demo'} size="sm">
                        {c.adeguamentoPrezziarioPct > 0 ? `+${c.adeguamentoPrezziarioPct}%` : `${c.adeguamentoPrezziarioPct}%`}
                      </Badge>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setClienteForm({ ...c });
                        setModalClienteAperto(true);
                      }}
                      className="w-10 h-10 flex items-center justify-center rounded-lg text-stone-500 hover:text-stone-800 hover:bg-stone-100 cursor-pointer"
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
          </div>
        </div>
      )}

      {/* ================= SCHEDA 3: PREZZIARIO UNICO ================= */}
      {schedaAttiva === 'prezziario' && (
        <div className="bg-white rounded-xl border border-[#D6D3C9] p-5 shadow-2xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-stone-200 pb-3">
            <div>
              <h2 className="text-base font-bold text-stone-900">Prezziario Unico Aziendale</h2>
              <p className="text-xs text-stone-600">Modifica le tariffe in riga. Usate sia internamente sia per conto terzi.</p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={filtroColturaPrezzi}
                onChange={(e) => setFiltroColturaPrezzi(e.target.value)}
                className="h-9 px-3 text-xs bg-stone-50 border border-stone-300 rounded-lg"
              >
                <option value="tutte">Tutte le colture</option>
                {coltureList.map((colt) => (
                  <option key={colt.id} value={colt.id}>
                    {colt.nome}
                  </option>
                ))}
                <option value="*">Generali (*)</option>
              </select>

              <button
                type="button"
                onClick={() => setModalAdeguamentoAperto(true)}
                className="h-9 px-3 rounded-lg border border-stone-300 hover:bg-stone-50 text-stone-700 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <TrendingUp className="w-3.5 h-3.5" />
                <span>Adeguamento % massivo</span>
              </button>

              <button
                type="button"
                onClick={() => setDialogRipristinaPrezziarioAperto(true)}
                className="h-9 px-3 rounded-lg border border-amber-300 bg-amber-50/60 hover:bg-amber-100/70 text-amber-900 text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors"
                title="Reimposta tutte le tariffe sui valori di riferimento della media nazionale"
              >
                <RotateCcw className="w-3.5 h-3.5 text-amber-700" />
                <span>Media nazionale</span>
              </button>

              <button
                type="button"
                onClick={apriNuovaVocePrezziario}
                className="h-9 px-3.5 rounded-lg bg-[#244235] hover:bg-[#1B3328] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer shadow-xs"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Nuova tariffa</span>
              </button>
            </div>
          </div>

          {/* Tabella Prezziario Desktop (md:) */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="bg-stone-50 text-stone-700 font-semibold border-b border-stone-200">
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
              <tbody className="divide-y divide-stone-100">
                {prezziarioFiltrato.map((voce) => {
                  const att = attivitaMap.get(voce.attivitaId)?.nome || voce.attivitaId;
                  const str = strumentiMap.get(voce.strumentoId)?.nome || voce.strumentoId;
                  const nomeVisualizzato = voce.nome || att;

                  return (
                    <tr key={`${voce.id}_${voce.importoGiornata}_${voce.importoMezzaGiornata}_${voce.importoPerEttaro}`} className="hover:bg-stone-50/50">
                      <td className="py-2 px-3">
                        <div className="font-semibold text-stone-900">{nomeVisualizzato}</div>
                        {voce.nome && voce.nome !== att && (
                          <div className="text-[11px] text-stone-500 font-normal">{att}</div>
                        )}
                      </td>
                      <td className="py-2 px-3 text-stone-600 capitalize">{voce.colturaId === '*' ? 'Generale' : voce.colturaId}</td>
                      <td className="py-2 px-3 text-stone-600">{str}</td>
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
                          className="w-20 h-8 px-2 text-right bg-stone-50 border border-stone-300 rounded tabular-nums font-bold"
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
                          className="w-20 h-8 px-2 text-right bg-stone-50 border border-stone-300 rounded tabular-nums font-bold"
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
                          className="w-20 h-8 px-2 text-right bg-stone-50 border border-stone-300 rounded tabular-nums"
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
          <div className="md:hidden divide-y divide-stone-100">
            {prezziarioFiltrato.map((voce) => {
              const att = attivitaMap.get(voce.attivitaId)?.nome || voce.attivitaId;
              const str = strumentiMap.get(voce.strumentoId)?.nome || voce.strumentoId;
              const nomeVisualizzato = voce.nome || att;

              return (
                <div key={`${voce.id}_${voce.importoGiornata}_${voce.importoMezzaGiornata}_${voce.importoPerEttaro}`} className="p-3.5 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-bold text-sm text-stone-900">{nomeVisualizzato}</div>
                      <div className="text-xs text-stone-500 flex items-center gap-1.5 mt-0.5">
                        <span className="capitalize">{voce.colturaId === '*' ? 'Generale' : voce.colturaId}</span>
                        <span>·</span>
                        <span>{str}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => apriModificaVocePrezziario(voce)}
                        className="p-1.5 rounded-lg text-stone-500 hover:bg-stone-100"
                        aria-label="Modifica tariffa"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setVoceDaEliminareId(voce.id)}
                        className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50"
                        aria-label="Elimina tariffa"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-xs">
                    <div className="bg-stone-50 p-2 rounded-lg border border-stone-200">
                      <span className="text-[10px] text-stone-500 block">1 gg (€)</span>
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
                        className="w-full font-bold text-stone-900 bg-white border border-stone-300 rounded px-1.5 py-0.5 mt-1 text-center tabular-nums"
                      />
                    </div>
                    <div className="bg-stone-50 p-2 rounded-lg border border-stone-200">
                      <span className="text-[10px] text-stone-500 block">½ gg (€)</span>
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
                        className="w-full font-bold text-stone-900 bg-white border border-stone-300 rounded px-1.5 py-0.5 mt-1 text-center tabular-nums"
                      />
                    </div>
                    <div className="bg-stone-50 p-2 rounded-lg border border-stone-200">
                      <span className="text-[10px] text-stone-500 block">Quota/ha (€)</span>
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
                        className="w-full font-semibold text-stone-900 bg-white border border-stone-300 rounded px-1.5 py-0.5 mt-1 text-center tabular-nums"
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ================= SCHEDA 4: AZIENDA E SISTEMA ================= */}
      {schedaAttiva === 'azienda_sistema' && (
        <div className="space-y-6">
          {/* Dati Aziendali */}
          <div className="bg-white rounded-xl border border-[#D6D3C9] p-5 shadow-2xs space-y-4">
            <div className="border-b border-stone-200 pb-3">
              <h2 className="text-base font-bold text-stone-900">Dati Azienda per Stampa Ufficiale</h2>
              <p className="text-xs text-stone-600">Compaiono nelle intestazioni di Rendiconti e Quaderno di Campagna PAN</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <label className="text-xs font-medium text-stone-700 block mb-1">Ragione Sociale</label>
                <input
                  type="text"
                  value={formAziendaNome}
                  onChange={(e) => setFormAziendaNome(e.target.value)}
                  className="w-full h-11 px-3 text-sm bg-stone-50 border border-stone-300 rounded-lg font-bold"
                />
              </div>

              <div>
                <label className="text-xs font-medium text-stone-700 block mb-1">P.IVA / Codice Fiscale / CUAA</label>
                <input
                  type="text"
                  value={formPIva}
                  onChange={(e) => setFormPIva(e.target.value)}
                  className="w-full h-11 px-3 text-sm bg-stone-50 border border-stone-300 rounded-lg tabular-nums"
                />
              </div>

              <div>
                <label className="text-xs font-medium text-stone-700 block mb-1">Sede legale / Indirizzo</label>
                <input
                  type="text"
                  value={formIndirizzo}
                  onChange={(e) => setFormIndirizzo(e.target.value)}
                  className="w-full h-11 px-3 text-sm bg-stone-50 border border-stone-300 rounded-lg"
                />
              </div>

              <div>
                <label className="text-xs font-medium text-stone-700 block mb-1">Numero Patentino Fitosanitario Aziendale</label>
                <input
                  type="text"
                  value={formPatentino}
                  onChange={(e) => setFormPatentino(e.target.value)}
                  className="w-full h-11 px-3 text-sm bg-stone-50 border border-stone-300 rounded-lg"
                />
              </div>

              <div>
                <label className="text-xs font-medium text-stone-700 block mb-1">
                  Prezzo gasolio agricolo UMA (€/L)
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  value={formCarburanteEuro}
                  onChange={(e) => setFormCarburanteEuro(e.target.value)}
                  placeholder="es. 1.10"
                  className="w-full h-11 px-3 text-sm bg-stone-50 border border-stone-300 rounded-lg tabular-nums font-bold"
                />
                <span className="text-[11px] text-stone-500 mt-1 block">
                  Usato nelle stime automatiche di costo carburante per lavorazioni e trattamenti.
                </span>
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={handleSalvaDatiAzienda}
                disabled={salvandoAzienda}
                className="h-11 px-5 rounded-lg bg-[#244235] hover:bg-[#1B3328] disabled:opacity-50 text-white text-xs font-bold transition-colors cursor-pointer flex items-center gap-2"
              >
                {salvandoAzienda && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>{salvandoAzienda ? 'Salvataggio...' : 'Salva impostazioni azienda'}</span>
              </button>
            </div>
          </div>

          {/* Licenza GNU AGPLv3, Codice Sorgente & Attribuzioni */}
          <div className="bg-white rounded-xl border border-[#D6D3C9] p-5 shadow-2xs space-y-3">
            <div className="border-b border-stone-200 pb-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-stone-900">Licenza GNU AGPLv3 &amp; Informazioni Legali</h2>
                <p className="text-xs text-stone-600">Software libero offline-first per la gestione agricola e vitivinicola</p>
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
                Torna alla pagina informativa (/) →
              </a>
            </div>
            <div className="text-xs text-stone-700 space-y-1.5 leading-relaxed">
              <p>
                <strong>ForTerra v2.1</strong> è rilasciato sotto licenza{' '}
                <strong>GNU Affero General Public License v3.0 (AGPL-3.0-or-later)</strong>. I dati aziendali restano esclusivamente sul tuo dispositivo in database locale (IndexedDB).
              </p>
              <p className="text-stone-600">
                <strong>Avviso fitosanitario (D.Lgs. 150/2012 - PAN):</strong> i cataloghi prodotti, dosaggi, avversità e cicli hanno finalità esclusivamente di archivio gestionale e non sostituiscono l'etichetta ministeriale autorizzata né la consulenza agronomica abilitata.
              </p>
              <p className="text-[11px] text-stone-500">
                Fonti &amp; Attribuzioni: Open-Meteo (CC BY 4.0) per previsioni e ricerca comuni; OpenStreetMap contributors &amp; Esri World Imagery per mappe Leaflet; Dexie.js, React, Tailwind CSS, Lucide Icons, jsPDF.
              </p>
            </div>
          </div>

          {/* Backup e Dati Demo */}
          <div className="bg-white rounded-xl border border-[#D6D3C9] p-5 shadow-2xs space-y-4">
            <div className="border-b border-stone-200 pb-3">
              <h2 className="text-base font-bold text-stone-900">Salvataggio Dati e Backup</h2>
              <p className="text-xs text-stone-600">L'applicazione è 100% offline. Salva regolarmente un file JSON sul tuo computer o telefono.</p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={async () => {
                  try {
                    await esportaBackupCompleto();
                    mostraToast({ messaggio: 'File di backup generato e scaricato', tipo: 'success' });
                  } catch (err) {
                    console.error(err);
                    mostraToast({ messaggio: 'Errore durante la generazione del backup', tipo: 'error' });
                  }
                }}
                className="h-11 px-4 rounded-lg bg-[#244235] hover:bg-[#1B3328] text-white text-xs font-semibold flex items-center gap-2 cursor-pointer shadow-2xs"
              >
                <Download className="w-4 h-4" />
                <span>Scarica Backup Completo (JSON)</span>
              </button>

              <label className="h-11 px-4 rounded-lg border border-stone-300 hover:bg-stone-50 text-stone-700 text-xs font-semibold flex items-center gap-2 cursor-pointer">
                <Upload className="w-4 h-4" />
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

            {/* Dati di prova */}
            <div className="pt-3 border-t border-stone-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <span className="text-xs text-stone-600">
                Stato azienda demo: <strong>{haDatiDemo ? 'Attiva (Tenuta Poggio al Sole)' : 'Non attiva'}</strong>
              </span>

              <div className="flex items-center gap-4 flex-wrap">
                {!haDatiDemo ? (
                  <button
                    type="button"
                    onClick={() => setDialogDemoAperto('carica')}
                    className="text-xs font-semibold text-[#244235] hover:underline cursor-pointer"
                  >
                    Carica dati di prova di esempio
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => setDialogDemoAperto('ricarica')}
                      className="text-xs font-semibold text-amber-800 hover:underline cursor-pointer"
                    >
                      Ricarica / Ripristina dati di prova
                    </button>
                    <button
                      type="button"
                      onClick={() => setDialogDemoAperto('azzera')}
                      className="text-xs font-semibold text-rose-700 hover:underline cursor-pointer"
                    >
                      Azzera dati di prova
                    </button>
                  </>
                )}
              </div>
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
              className="px-5 h-11 rounded-lg bg-[#244235] hover:bg-[#1B3328] text-white text-sm font-bold"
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
              className="px-5 h-11 rounded-lg bg-[#244235] hover:bg-[#1B3328] disabled:opacity-50 text-white text-sm font-bold flex items-center gap-2 cursor-pointer shadow-xs"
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
            <div className="space-y-1.5 border border-stone-200 rounded-lg p-2 max-h-48 overflow-y-auto">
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
              className="px-5 h-11 rounded-lg bg-[#244235] hover:bg-[#1B3328] disabled:opacity-50 text-white text-sm font-bold flex items-center gap-2 cursor-pointer shadow-xs"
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
              className="px-5 h-11 rounded-lg bg-[#244235] hover:bg-[#1B3328] disabled:opacity-50 text-white text-sm font-bold flex items-center gap-2 cursor-pointer shadow-xs"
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
              className="px-5 h-11 rounded-lg bg-[#244235] hover:bg-[#1B3328] disabled:opacity-50 text-white text-sm font-bold flex items-center gap-2 cursor-pointer shadow-xs"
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
              className="px-5 h-11 rounded-lg bg-[#244235] hover:bg-[#1B3328] disabled:opacity-50 text-white text-sm font-bold flex items-center gap-2 cursor-pointer shadow-xs"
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
