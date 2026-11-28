// SPDX-License-Identifier: AGPL-3.0-or-later
import React, { useState, useEffect, useMemo } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { format } from 'date-fns';
import {
  FileDown,
  Calendar,
  Check,
  Plus,
  Download,
  Trash2,
  Edit2,
  Loader2,
  ShieldAlert,
} from 'lucide-react';
import { db } from '../db/schema';
import { tracciaEventoAnonimo } from '../utils/telemetry';
import {
  segnaTrattamentoEseguito,
  softDeleteTrattamento,
  salvaTrattamentoCompleto,
  salvaLottoMagazzino,
  softDeleteLottoMagazzino,
  softDeleteRaccolto,
  getOrCreateCampagna,
  salvaCicloTrattamento,
  eliminaCicloTrattamento,
} from '../db/queries';
import {
  Trattamento,
  LottoMagazzino,
  Raccolto,
  Terreno,
  Prodotto,
  Avversita,
  CicloTrattamento,
  PassoCiclo,
} from '../domain/types';
import { generaId } from '../utils/id';
import { EMPTY_ARRAY } from '../utils/empty';
import { espandiCicloTrattamento } from '../domain/trattamenti';
import { brixToBabo } from '../domain/raccolti';
import type { VoceQuadernoCampagnaPdf } from '../export/pdf';
import { esportaCsvQuadernoCampagna } from '../export/csv';
import { esportaIcsTrattamento } from '../notifications/calendario';
import { SegmentedTabs } from '../components/SegmentedTabs';
import { Badge } from '../components/Badge';
import { Modal } from '../components/Modal';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { EmptyState } from '../components/EmptyState';
import { useToast } from '../components/toastContext';

type SottoSchedaColture = 'difesa' | 'vendemmia_frantoio';

export const Colture: React.FC<{ schedaIniziale?: SottoSchedaColture }> = ({ schedaIniziale }) => {
  const { mostraToast } = useToast();
  const [schedaAttiva, setSchedaAttiva] = useState<SottoSchedaColture>(schedaIniziale || 'difesa');

  useEffect(() => {
    if (schedaIniziale) {
      queueMicrotask(() => setSchedaAttiva(schedaIniziale));
    }
  }, [schedaIniziale]);

  // Dialogo eliminazione lotto magazzino
  const [lottoDaEliminare, setLottoDaEliminare] = useState<LottoMagazzino | null>(null);
  const [raccoltoDaEliminare, setRaccoltoDaEliminare] = useState<Raccolto | null>(null);

  const handleConfermaEliminaLotto = async () => {
    if (!lottoDaEliminare) return;
    await softDeleteLottoMagazzino(lottoDaEliminare.id);
    setLottoDaEliminare(null);
    mostraToast({ messaggio: 'Lotto rimosso dal magazzino', tipo: 'info' });
  };

  const handleConfermaEliminaRaccolto = async () => {
    if (!raccoltoDaEliminare) return;
    await softDeleteRaccolto(raccoltoDaEliminare.id);
    setRaccoltoDaEliminare(null);
    mostraToast({ messaggio: 'Registrazione raccolta rimossa', tipo: 'info' });
  };

  // Dati Dexie
  const terreni = useLiveQuery(() => db.terreni.filter((t) => !t.deletedAt).toArray(), []) ?? EMPTY_ARRAY;
  const coltureList = useLiveQuery(() => db.colture.toArray(), []) ?? EMPTY_ARRAY;
  const trattamenti = useLiveQuery(() => db.trattamenti.filter((t) => !t.deletedAt).toArray(), []) ?? EMPTY_ARRAY;
  const prodotti = useLiveQuery(() => db.prodotti.toArray(), []) ?? EMPTY_ARRAY;
  const prodottiAttivi = useMemo(() => prodotti.filter((p) => !p.revocatoUE), [prodotti]);
  const avversita = useLiveQuery(() => db.avversita.toArray(), []) ?? EMPTY_ARRAY;
  const cicli = useLiveQuery(() => db.cicliTrattamento.toArray(), []) ?? EMPTY_ARRAY;
  const magazzino = useLiveQuery(() => db.magazzino.filter((m) => !m.deletedAt).toArray(), []) ?? EMPTY_ARRAY;
  const persone = useLiveQuery(() => db.persone.filter((p) => !p.deletedAt).toArray(), []) ?? EMPTY_ARRAY;
  const raccolti = useLiveQuery(() => db.raccolti.filter((r) => !r.deletedAt).toArray(), []) ?? EMPTY_ARRAY;
  const impostazioni = useLiveQuery(() => db.impostazioni.toArray(), []) ?? EMPTY_ARRAY;

  const impMap = useMemo(() => new Map(impostazioni.map((i) => [i.chiave, i.valore])), [impostazioni]);
  const aziendaNome = impMap.get('nomeAzienda') || 'ForTerra';
  const pIvaAzienda = impMap.get('codiceFiscalePIva') || impMap.get('pIvaAzienda') || '';
  const indirizzoAzienda = impMap.get('indirizzoAzienda') || '';
  const patentinoFitoAzienda = impMap.get('patentinoFitoAzienda') || '';

  const terreniMap = useMemo(() => new Map<string, Terreno>(terreni.map((t) => [t.id, t])), [terreni]);
  const prodottiMap = useMemo(() => new Map<string, Prodotto>(prodotti.map((p) => [p.id, p])), [prodotti]);
  const avversitaMap = useMemo(() => new Map<string, Avversita>(avversita.map((a) => [a.id, a])), [avversita]);
  const personeMap = useMemo(() => new Map(persone.map((p) => [p.id, p])), [persone]);
  const coltureMap = useMemo(() => new Map(coltureList.map((c) => [c.id, c])), [coltureList]);

  const [oggiDate] = useState(() => new Date());
  const oggiStr = format(oggiDate, 'yyyy-MM-dd');

  // ================= VISTA 1: DIFESA E QUADERNO =================
  const [filtroTerrenoTrat, setFiltroTerrenoTrat] = useState<string>('tutti');
  const [filtroStatoTrat, setFiltroStatoTrat] = useState<'tutti' | 'fatto' | 'pianificato'>('tutti');
  const [sottoSezioneDifesa, setSottoSezioneDifesa] = useState<'trattamenti' | 'cicli' | 'scorte'>('trattamenti');

  // Trattamenti filtrati
  const trattamentiFiltrati = useMemo(() => {
    return trattamenti
      .filter((t) => {
        if (filtroTerrenoTrat !== 'tutti' && t.terrenoId !== filtroTerrenoTrat) return false;
        if (filtroStatoTrat === 'fatto' && t.stato !== 'fatto') return false;
        if (filtroStatoTrat === 'pianificato' && t.stato !== 'pianificato' && t.stato !== 'in_ritardo') return false;
        return true;
      })
      .sort((a, b) => b.dataFatto.localeCompare(a.dataFatto));
  }, [trattamenti, filtroTerrenoTrat, filtroStatoTrat]);

  // Dialogo elimina trattamento
  const [dialogEliminaTratAperto, setDialogEliminaTratAperto] = useState(false);
  const [tratDaEliminare, setTratDaEliminare] = useState<Trattamento | null>(null);

  const handleConfermaEliminaTrat = async () => {
    if (!tratDaEliminare) return;
    await softDeleteTrattamento(tratDaEliminare.id);
    setDialogEliminaTratAperto(false);
    setTratDaEliminare(null);
    mostraToast({ messaggio: 'Trattamento archiviato dal registro', tipo: 'success' });
  };

  // Segna eseguito
  const handleSegnaEseguito = async (trat: Trattamento) => {
    await segnaTrattamentoEseguito(trat.id, oggiStr);
    mostraToast({ messaggio: 'Trattamento registrato come eseguito in data odierna', tipo: 'success' });
  };

  // Esportazioni PDF e CSV del registro trattamenti
  const [annoQuaderno, setAnnoQuaderno] = useState<number>(() => oggiDate.getFullYear());

  const anniDisponibiliTrat = useMemo(() => {
    const s = new Set<number>();
    s.add(oggiDate.getFullYear());
    for (const t of trattamenti) {
      if (t.dataFatto) {
        const y = parseInt(t.dataFatto.slice(0, 4), 10);
        if (!isNaN(y)) s.add(y);
      }
    }
    return Array.from(s).sort((a, b) => b - a);
  }, [trattamenti, oggiDate]);

  const handleEsportaPdf = async () => {
    const anno = annoQuaderno;
    const eseguiti = trattamenti.filter((t) => t.stato === 'fatto' && t.dataFatto.startsWith(String(anno)));

    if (eseguiti.length === 0) {
      mostraToast({ messaggio: `Nessun trattamento eseguito nel ${anno} da esportare`, tipo: 'warning' });
      return;
    }

    const voci: VoceQuadernoCampagnaPdf[] = eseguiti.map((t) => {
      const terr = terreniMap.get(t.terrenoId);
      const prod = t.prodottoId ? prodottiMap.get(t.prodottoId) : null;
      const avvNomi = (t.avversitaIds || [])
        .map((id) => avversitaMap.get(id)?.nome)
        .filter(Boolean)
        .join(', ');
      const op = t.operatorePersonaId ? personeMap.get(t.operatorePersonaId) : null;
      const carenzaGg =
        (terr?.colturaId ? prod?.carenzaPerColtura?.[terr.colturaId] : undefined) ??
        prod?.tempoCarenzaGiorni ??
        0;

      return {
        data: t.dataFatto,
        appezzamento: terr?.nome || 'Appezzamento',
        superficieTrattataHa: t.superficieTrattataHa || terr?.superficieHa || 1,
        prodottoCommerciale: prod?.nome || t.prodottoLibero || 'Prodotto fitosanitario',
        principioAttivo: prod?.principioAttivo || 'Non specificato',
        numeroRegistrazione: prod?.numeroRegistrazione,
        doseDistribuita: t.dose || `${t.doseValore || ''} ${t.doseUnita || ''}`,
        quantitaTotaleKgL: `${t.quantitaTotaleProdotto || '-'} ${t.unitaTotaleProdotto || 'kg'}`,
        avversitaTarget: avvNomi || 'Difesa preventiva',
        tempoCarenzaGiorni: carenzaGg,
        operatore: op ? `${op.nome}` : 'Titolare azienda',
      };
    });

    const { generaPdfQuadernoCampagna } = await import('../export/pdf');
    generaPdfQuadernoCampagna({
      azienda: {
        nome: aziendaNome,
        pIva: pIvaAzienda,
        indirizzo: indirizzoAzienda || undefined,
        patentinoFito: patentinoFitoAzienda || undefined,
      },
      anno,
      trattamenti: voci,
    });

    tracciaEventoAnonimo('export_generato');
    mostraToast({ messaggio: `Registro PDF PAN ${anno} generato con successo`, tipo: 'success' });
  };

  const handleEsportaCsv = () => {
    const anno = annoQuaderno;
    const eseguiti = trattamenti.filter((t) => t.stato === 'fatto' && t.dataFatto.startsWith(String(anno)));

    if (eseguiti.length === 0) {
      mostraToast({ messaggio: `Nessun trattamento eseguito nel ${anno} da esportare in CSV`, tipo: 'warning' });
      return;
    }

    const voci = eseguiti.map((t) => {
      const terr = terreniMap.get(t.terrenoId);
      const prod = t.prodottoId ? prodottiMap.get(t.prodottoId) : null;
      const avvNomi = (t.avversitaIds || [])
        .map((id) => avversitaMap.get(id)?.nome)
        .filter(Boolean)
        .join(', ');
      const op = t.operatorePersonaId ? personeMap.get(t.operatorePersonaId) : null;
      const carenzaGg =
        (terr?.colturaId ? prod?.carenzaPerColtura?.[terr.colturaId] : undefined) ??
        prod?.tempoCarenzaGiorni ??
        0;

      return {
        data: t.dataFatto,
        appezzamento: terr?.nome || 'Appezzamento',
        superficieTrattataHa: t.superficieTrattataHa || terr?.superficieHa || 1,
        prodottoCommerciale: prod?.nome || t.prodottoLibero || 'Prodotto',
        principioAttivo: prod?.principioAttivo || 'Non specificato',
        numeroRegistrazione: prod?.numeroRegistrazione,
        doseDistribuita: t.dose || `${t.doseValore || ''} ${t.doseUnita || ''}`,
        quantitaTotaleKgL: `${t.quantitaTotaleProdotto || '-'} ${t.unitaTotaleProdotto || 'kg'}`,
        avversitaTarget: avvNomi || 'Difesa preventiva',
        tempoCarenzaGiorni: carenzaGg,
        operatore: op ? `${op.nome}` : 'Titolare',
      };
    });

    esportaCsvQuadernoCampagna(voci, anno);
    tracciaEventoAnonimo('export_generato');
    mostraToast({ messaggio: `Registro CSV ${anno} esportato con successo`, tipo: 'success' });
  };

  // Modale Applica Ciclo
  const [modalCicloAperto, setModalCicloAperto] = useState(false);
  const [cicloSelezionatoId, setCicloSelezionatoId] = useState<string>('');
  const [terrenoCicloId, setTerrenoCicloId] = useState<string>('');
  const [dataPartenzaCiclo, setDataPartenzaCiclo] = useState<string>(oggiStr);
  const [salvandoCiclo, setSalvandoCiclo] = useState(false);

  const handleApplicaCiclo = async () => {
    const c = cicli.find((ci) => ci.id === cicloSelezionatoId);
    if (!c || !terrenoCicloId) {
      mostraToast({ messaggio: 'Seleziona un ciclo e un appezzamento', tipo: 'warning' });
      return;
    }

    try {
      setSalvandoCiclo(true);
      const anno = parseInt(dataPartenzaCiclo.split('-')[0], 10) || oggiDate.getFullYear();
      const camp = await getOrCreateCampagna(terrenoCicloId, anno);
      const passiTrat = espandiCicloTrattamento(c, terrenoCicloId, camp.id, dataPartenzaCiclo);

      const now = new Date().toISOString();
      for (const p of passiTrat) {
        await salvaTrattamentoCompleto({
          ...p,
          id: generaId('trat'),
          note: `Generato da ciclo: ${c.nome}`,
          createdAt: now,
          updatedAt: now,
          deletedAt: null,
        });
      }

      setModalCicloAperto(false);
      mostraToast({ messaggio: `Pianificati ${passiTrat.length} interventi dal ciclo ${c.nome}`, tipo: 'success' });
    } catch (err) {
      console.error(err);
      mostraToast({ messaggio: 'Errore durante l\'applicazione del ciclo', tipo: 'error' });
    } finally {
      setSalvandoCiclo(false);
    }
  };

  // Modale e gestione Nuovo / Modifica Ciclo Personalizzato
  const [modalNuovoCicloAperto, setModalNuovoCicloAperto] = useState(false);
  const [isModificaCiclo, setIsModificaCiclo] = useState(false);
  const [salvandoCicloCustom, setSalvandoCicloCustom] = useState(false);
  const [cicloDaEliminareId, setCicloDaEliminareId] = useState<string | null>(null);
  const [cicloInModifica, setCicloInModifica] = useState<Partial<CicloTrattamento>>({
    nome: '',
    colturaSeedId: 'vigneto',
    passi: [],
  });

  const apriNuovoCiclo = () => {
    setIsModificaCiclo(false);
    setCicloInModifica({
      id: generaId('ciclo'),
      nome: '',
      colturaSeedId: coltureList[0]?.id || 'vigneto',
      passi: [
        {
          giorno: 0,
          prodottoSeedId: prodottiAttivi[0]?.id || prodotti[0]?.id || '',
          avversitaSeedId: avversita[0]?.id || '',
          doseConsigliata: '',
        },
      ],
      isSistema: false,
      modificataDallUtente: true,
    });
    setModalNuovoCicloAperto(true);
  };

  const apriModificaCiclo = (c: CicloTrattamento) => {
    setIsModificaCiclo(!c.isSistema);
    setCicloInModifica({
      ...c,
      id: c.isSistema ? generaId('ciclo') : c.id,
      nome: c.isSistema ? `${c.nome} (Personalizzato)` : c.nome,
      isSistema: false,
      modificataDallUtente: true,
      passi: c.passi.map((p) => ({ ...p })),
    });
    setModalNuovoCicloAperto(true);
  };

  const handleAggiungiPasso = () => {
    setCicloInModifica((prev) => {
      const passi = prev.passi ? [...prev.passi] : [];
      const ultimoGiorno = passi.length > 0 ? passi[passi.length - 1].giorno : 0;
      return {
        ...prev,
        passi: [
          ...passi,
          {
            giorno: ultimoGiorno + 10,
            prodottoSeedId: prodottiAttivi[0]?.id || prodotti[0]?.id || '',
            avversitaSeedId: avversita[0]?.id || '',
            doseConsigliata: '',
          },
        ],
      };
    });
  };

  const handleAggiornaPasso = (idx: number, campo: keyof PassoCiclo, val: any) => {
    setCicloInModifica((prev) => {
      const passi = prev.passi ? [...prev.passi] : [];
      if (!passi[idx]) return prev;
      passi[idx] = { ...passi[idx], [campo]: val };
      return { ...prev, passi };
    });
  };

  const handleRimuoviPasso = (idx: number) => {
    setCicloInModifica((prev) => {
      const passi = prev.passi ? prev.passi.filter((_, i) => i !== idx) : [];
      return { ...prev, passi };
    });
  };

  const handleSalvaCicloCustom = async () => {
    if (!cicloInModifica.nome?.trim()) {
      mostraToast({ messaggio: 'Inserisci un nome per la strategia di difesa', tipo: 'warning' });
      return;
    }
    if (!cicloInModifica.passi || cicloInModifica.passi.length === 0) {
      mostraToast({ messaggio: 'Aggiungi almeno un intervento al ciclo', tipo: 'warning' });
      return;
    }

    const passiOrdinati = [...cicloInModifica.passi].sort((a, b) => a.giorno - b.giorno);

    try {
      setSalvandoCicloCustom(true);
      const id = cicloInModifica.id || generaId('ciclo');
      const toSave: CicloTrattamento = {
        id,
        nome: cicloInModifica.nome.trim(),
        colturaSeedId: cicloInModifica.colturaSeedId || 'vigneto',
        passi: passiOrdinati,
        isSistema: false,
        modificataDallUtente: true,
      };
      await salvaCicloTrattamento(toSave);
      setModalNuovoCicloAperto(false);
      mostraToast({ messaggio: 'Ciclo di trattamenti salvato con successo', tipo: 'success' });
    } catch (err) {
      console.error(err);
      mostraToast({ messaggio: 'Errore durante il salvataggio del ciclo', tipo: 'error' });
    } finally {
      setSalvandoCicloCustom(false);
    }
  };

  const handleEliminaCiclo = async (id: string) => {
    try {
      await eliminaCicloTrattamento(id);
      setCicloDaEliminareId(null);
      mostraToast({ messaggio: 'Ciclo di trattamento rimosso', tipo: 'success' });
    } catch (err) {
      console.error(err);
      mostraToast({ messaggio: 'Errore durante l\'eliminazione del ciclo', tipo: 'error' });
    }
  };

  // Modale Nuovo Lotto Magazzino
  const [modalMagazzinoAperto, setModalMagazzinoAperto] = useState(false);
  const [salvandoLotto, setSalvandoLotto] = useState(false);
  const [lottoProdottoId, setLottoProdottoId] = useState<string>('');
  const [lottoNomeCommerciale, setLottoNomeCommerciale] = useState<string>('');
  const [lottoGiacenza, setLottoGiacenza] = useState<number>(5);
  const [lottoUnita, setLottoUnita] = useState<'kg' | 'L'>('kg');
  const [lottoCodice, setLottoCodice] = useState<string>('');
  const [lottoDataAcquisto, setLottoDataAcquisto] = useState<string>(oggiStr);
  const [lottoPrezzoTotale, setLottoPrezzoTotale] = useState<string>('');

  const handleSalvaLotto = async () => {
    if (!lottoProdottoId || lottoGiacenza <= 0) {
      mostraToast({ messaggio: 'Compila prodotto e quantità valida', tipo: 'warning' });
      return;
    }

    const prezzoParsed = lottoPrezzoTotale.trim()
      ? parseFloat(lottoPrezzoTotale.replace(',', '.'))
      : undefined;

    try {
      setSalvandoLotto(true);
      await salvaLottoMagazzino({
        id: generaId('lotto'),
        prodottoId: lottoProdottoId,
        nomeCommerciale: lottoNomeCommerciale.trim() || undefined,
        quantitaIniziale: lottoGiacenza,
        quantitaResidua: lottoGiacenza,
        unita: lottoUnita,
        numeroLotto: lottoCodice.trim() || undefined,
        dataAcquisto: lottoDataAcquisto || oggiStr,
        prezzoTotaleEuro: prezzoParsed !== undefined && !isNaN(prezzoParsed) && prezzoParsed >= 0 ? Number(prezzoParsed.toFixed(2)) : undefined,
        deletedAt: null,
      });

      setModalMagazzinoAperto(false);
      setLottoNomeCommerciale('');
      setLottoCodice('');
      setLottoPrezzoTotale('');
      mostraToast({ messaggio: 'Nuovo lotto fitofarmaco caricato in magazzino', tipo: 'success' });
    } catch (err) {
      console.error(err);
      mostraToast({ messaggio: 'Errore durante il salvataggio del lotto in magazzino', tipo: 'error' });
    } finally {
      setSalvandoLotto(false);
    }
  };

  return (
    <div className="space-y-5 pb-[calc(6rem+env(safe-area-inset-bottom,0px))] md:pb-12 max-w-7xl mx-auto pl-[max(1rem,env(safe-area-inset-left,0px))] pr-[max(1rem,env(safe-area-inset-right,0px))] sm:px-6 pt-4">
      {/* Intestazione */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 border-b border-[#D8D4C8] pb-3">
        <div>
          <h1 className="font-display text-2xl sm:text-[26px] font-semibold text-[#1C1917] tracking-tight">
            Colture, Difesa &amp; Raccolti
          </h1>
          <p className="text-xs sm:text-sm text-[#57534E]">
            Quaderno di campagna PAN, scorte fitofarmaci e storico produzioni
          </p>
        </div>
      </div>

      {/* Segmented Tabs principali corti */}
      <SegmentedTabs<SottoSchedaColture>
        tabs={[
          { id: 'difesa', label: 'Quaderno & Difesa' },
          { id: 'vendemmia_frantoio', label: 'Raccolti & Frantoio' },
        ]}
        activeTab={schedaAttiva}
        onChange={setSchedaAttiva}
      />

      {/* ================= VISTA 1: DIFESA E QUADERNO ================= */}
      {schedaAttiva === 'difesa' && (
        <div className="space-y-4">
          {/* Disclaimer Esclusione Responsabilità Fitosanitaria */}
          <div className="bg-[#FAF2E6]/90 border border-[#E8CFA8] rounded-xl p-3 sm:p-3.5 text-xs text-[#5C3B10] flex items-start gap-2.5 shadow-2xs">
            <ShieldAlert className="w-4 h-4 text-[#7C5018] shrink-0 mt-0.5" />
            <div className="space-y-0.5 leading-relaxed">
              <span className="font-bold text-[#7C5018] block">
                Esclusione di responsabilità – Le informazioni non costituiscono suggerimenti né prescrizioni
              </span>
              <p className="text-[#6E4715] text-[11px] sm:text-xs">
                Tutte le indicazioni relative a prodotti fitosanitari, sostanze attive, dosi, avversità target e strategie di difesa visualizzate in ForTerra hanno <strong>esclusivo scopo gestionale, informativo e di supporto all'autocontrollo</strong>. <strong>NON costituiscono in alcun caso suggerimenti tecnici, raccomandazioni o prescrizioni agronomiche</strong>. L'utilizzatore è l'unico responsabile delle scelte di difesa e dell'esecuzione dei trattamenti: è fatto obbligo di verificare preventivamente l'<strong>etichetta ministeriale autorizzata</strong> del prodotto commerciale, i periodi di carenza e le restrizioni vigenti. Si declina ogni responsabilità per qualsiasi danno o conseguenza derivante dall'applicazione delle informazioni fornite.
              </p>
            </div>
          </div>

          {/* Barra azioni ed esportazioni con sotto-tab responsive a 3 colonne su mobile */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white rounded-xl border border-[#D6D3C9] p-3 sm:p-4 shadow-2xs">
            <div className="grid grid-cols-3 w-full sm:w-auto gap-1 bg-stone-200/70 p-1 rounded-lg border border-[#D6D3C9] text-xs font-semibold">
              <button
                type="button"
                onClick={() => setSottoSezioneDifesa('trattamenti')}
                className={`px-2.5 py-1.5 rounded-md transition-colors cursor-pointer text-center truncate ${
                  sottoSezioneDifesa === 'trattamenti' ? 'bg-[#244235] text-white shadow-xs' : 'text-stone-700 hover:bg-white/60'
                }`}
              >
                Registro ({trattamenti.length})
              </button>
              <button
                type="button"
                onClick={() => setSottoSezioneDifesa('cicli')}
                className={`px-2.5 py-1.5 rounded-md transition-colors cursor-pointer text-center truncate ${
                  sottoSezioneDifesa === 'cicli' ? 'bg-[#244235] text-white shadow-xs' : 'text-stone-700 hover:bg-white/60'
                }`}
              >
                Cicli ({cicli.length})
              </button>
              <button
                type="button"
                onClick={() => setSottoSezioneDifesa('scorte')}
                className={`px-2.5 py-1.5 rounded-md transition-colors cursor-pointer text-center truncate ${
                  sottoSezioneDifesa === 'scorte' ? 'bg-[#244235] text-white shadow-xs' : 'text-stone-700 hover:bg-white/60'
                }`}
              >
                Magazzino ({magazzino.length})
              </button>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              {/* Selettore anno per estrazione quaderno */}
              <div className="flex items-center gap-1.5 text-xs">
                <span className="text-stone-500 font-medium hidden sm:inline">Annata:</span>
                <select
                  value={annoQuaderno}
                  onChange={(e) => setAnnoQuaderno(Number(e.target.value))}
                  aria-label="Seleziona annata quaderno"
                  className="h-9 px-2.5 bg-stone-50 border border-stone-300 rounded-lg text-xs font-bold text-stone-800 cursor-pointer"
                >
                  {anniDisponibiliTrat.map((y) => (
                    <option key={y} value={y}>
                      Anno {y}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="button"
                onClick={handleEsportaPdf}
                className="h-9 px-3 rounded-lg bg-[#244235] hover:bg-[#1A3127] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer shadow-xs"
                title={`Genera registro trattamenti PDF PAN per l'anno ${annoQuaderno}`}
              >
                <FileDown className="w-3.5 h-3.5" />
                <span>Stampa PDF PAN</span>
              </button>

              <button
                type="button"
                onClick={handleEsportaCsv}
                className="h-9 px-3 rounded-lg border border-stone-300 hover:bg-stone-50 text-stone-700 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                title={`Esporta trattamenti anno ${annoQuaderno} in formato Excel / CSV`}
              >
                <Download className="w-3.5 h-3.5" />
                <span>CSV</span>
              </button>
            </div>
          </div>

          {/* Sotto-sezione 1.1: REGISTRO DEI TRATTAMENTI */}
          {sottoSezioneDifesa === 'trattamenti' && (
            <div className="space-y-3">
              {/* Filtri terreno e stato */}
              <div className="grid grid-cols-2 sm:flex items-center gap-2">
                <select
                  value={filtroTerrenoTrat}
                  onChange={(e) => setFiltroTerrenoTrat(e.target.value)}
                  className="w-full sm:w-auto h-9.5 px-2.5 text-xs bg-white border border-stone-300 rounded-lg text-stone-800"
                >
                  <option value="tutti">Tutti i terreni</option>
                  {terreni.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.nome} ({t.colturaId})
                    </option>
                  ))}
                </select>

                <select
                  value={filtroStatoTrat}
                  onChange={(e) => setFiltroStatoTrat(e.target.value as any)}
                  className="w-full sm:w-auto h-9.5 px-2.5 text-xs bg-white border border-stone-300 rounded-lg text-stone-800"
                >
                  <option value="tutti">Tutti gli stati</option>
                  <option value="fatto">Eseguiti</option>
                  <option value="pianificato">Pianificati / In scadenza</option>
                </select>
              </div>

              {/* Elenco trattamenti */}
              {trattamentiFiltrati.length === 0 ? (
                <EmptyState
                  kind="trattamenti"
                  compact
                  title="Nessun trattamento per i filtri scelti"
                  description="Modifica il filtro terreno/stato oppure registra un nuovo intervento fitosanitario nella sezione Registra."
                />
              ) : (
                <div className="bg-white rounded-[14px] border border-[#D8D4C8] divide-y divide-stone-100 overflow-hidden shadow-2xs">
                  {trattamentiFiltrati.map((trat) => {
                    const terr = terreniMap.get(trat.terrenoId);
                    const prod = trat.prodottoId ? prodottiMap.get(trat.prodottoId) : null;
                    const op = trat.operatorePersonaId ? personeMap.get(trat.operatorePersonaId) : null;
                    const isFatto = trat.stato === 'fatto';
                    const avvNomi = (trat.avversitaIds || [])
                      .map((id) => avversitaMap.get(id)?.nome)
                      .filter(Boolean)
                      .join(', ');

                    return (
                      <div
                        key={trat.id}
                        className={`p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs sm:text-sm hover:bg-stone-50 transition-colors ${
                          !isFatto ? 'bg-[#FAF2E6]/30' : ''
                        }`}
                      >
                        <div className="space-y-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <Badge variant={isFatto ? 'success' : 'warning'} size="sm">
                              {isFatto ? 'Eseguito' : 'Pianificato'}
                            </Badge>
                            <span className="font-bold text-stone-900 tabular-nums">
                              {trat.dataFatto}
                            </span>
                            <span className="text-stone-400">·</span>
                            <span className="font-semibold text-stone-800">
                              {terr?.nome || 'Appezzamento'}
                            </span>
                            {trat.superficieTrattataHa && (
                              <span className="text-stone-500 tabular-nums">
                                ({trat.superficieTrattataHa} ha trattati)
                              </span>
                            )}
                          </div>

                          <div className="text-sm font-bold text-stone-900">
                            {prod ? prod.nome : trat.prodottoLibero || 'Trattamento'}
                            {prod?.principioAttivo && (
                              <span className="text-xs font-normal text-stone-500 ml-1.5">
                                ({prod.principioAttivo})
                              </span>
                            )}
                          </div>

                          <div className="text-xs text-stone-600 flex flex-wrap gap-x-4 gap-y-0.5">
                            {avvNomi && <span>Target: <strong>{avvNomi}</strong></span>}
                            {trat.dose && <span>Dose: <strong>{trat.dose}</strong></span>}
                            {op && <span>Operatore: <strong>{op.nome}</strong></span>}
                            {trat.note && <span className="italic text-stone-500">"{trat.note}"</span>}
                          </div>
                        </div>

                        <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
                          {!isFatto && (
                            <>
                              <button
                                type="button"
                                onClick={() => handleSegnaEseguito(trat)}
                                className="h-8.5 px-3 rounded-lg bg-[#244235] hover:bg-[#1A3127] text-white text-xs font-semibold flex items-center gap-1 cursor-pointer shadow-2xs"
                              >
                                <Check className="w-3.5 h-3.5" />
                                <span>Segna fatto</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => esportaIcsTrattamento(trat, terr?.nome || 'Campo', prod?.nome || trat.prodottoLibero || 'Trattamento')}
                                className="h-8.5 px-2.5 rounded-lg border border-stone-300 hover:bg-stone-50 text-stone-700 text-xs font-medium flex items-center gap-1 cursor-pointer"
                                title="Aggiungi a Google Calendar / Apple Calendar"
                              >
                                <Calendar className="w-3.5 h-3.5 text-stone-500" />
                                <span>iCal</span>
                              </button>
                            </>
                          )}

                          <button
                            type="button"
                            onClick={() => {
                              setTratDaEliminare(trat);
                              setDialogEliminaTratAperto(true);
                            }}
                            className="p-1.5 rounded-lg text-stone-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                            title="Elimina trattamento"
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

          {/* Sotto-sezione 1.2: CICLI PREDEFINITI E PERSONALIZZATI */}
          {sottoSezioneDifesa === 'cicli' && (
            <div className="space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold text-stone-900">Protocolli e strategie di difesa</h2>
                  <p className="text-xs text-stone-600">
                    Modelli calendarizzati ad uso organizzativo aziendale (non costituiscono suggerimenti né prescrizioni: verificare sempre l'etichetta del prodotto)
                  </p>
                </div>
                <button
                  type="button"
                  onClick={apriNuovoCiclo}
                  className="h-9 px-3.5 rounded-lg bg-[#244235] hover:bg-[#1A3127] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer shadow-xs self-start sm:self-auto"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Nuovo ciclo personalizzato</span>
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {cicli.map((c) => (
                  <div key={c.id} className="bg-white rounded-xl border border-[#D6D3C9] p-4 shadow-2xs space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-stone-900 text-base">{c.nome}</span>
                          <span
                            className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                              c.isSistema
                                ? 'bg-stone-100 text-stone-600'
                                : 'bg-[#E7EFEA] text-[#244235]'
                            }`}
                          >
                            {c.isSistema ? 'Predefinito' : 'Personalizzato'}
                          </span>
                        </div>
                        <div className="text-xs text-stone-600 mt-0.5">
                          {c.colturaSeedId === 'vigneto'
                            ? 'Vigneto'
                            : c.colturaSeedId === 'uliveto'
                            ? 'Uliveto'
                            : c.colturaSeedId || 'Generale'}{' '}
                          · {c.passi.length} {c.passi.length === 1 ? 'intervento' : 'interventi'}
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => apriModificaCiclo(c)}
                          className="p-1.5 text-stone-400 hover:text-stone-700 hover:bg-stone-100 rounded-lg transition-colors cursor-pointer"
                          title={c.isSistema ? 'Duplica e personalizza strategia' : 'Modifica strategia'}
                          aria-label="Modifica strategia"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        {!c.isSistema && (
                          <button
                            type="button"
                            onClick={() => setCicloDaEliminareId(c.id)}
                            className="p-1.5 text-stone-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                            title="Elimina ciclo personalizzato"
                            aria-label="Elimina ciclo"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="text-xs text-stone-600 space-y-1 bg-stone-50 p-2.5 rounded-lg border border-stone-200">
                      {c.passi.map((p, i) => {
                        const prod = prodottiMap.get(p.prodottoSeedId);
                        const avv = avversitaMap.get(p.avversitaSeedId);
                        return (
                          <div key={i} className="flex justify-between items-center text-[11px] gap-2">
                            <span className="truncate">
                              Giorno +{p.giorno}: <strong>{prod?.nome || 'Prodotto'}</strong>
                              {avv && <span className="text-stone-500 text-[10px]"> ({avv.nome})</span>}
                            </span>
                            <span className="text-stone-500 tabular-nums shrink-0">{p.doseConsigliata || 'Etichetta'}</span>
                          </div>
                        );
                      })}
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setCicloSelezionatoId(c.id);
                        setTerrenoCicloId(terreni.find((t) => t.colturaId === c.colturaSeedId)?.id || terreni[0]?.id || '');
                        setModalCicloAperto(true);
                      }}
                      className="w-full h-10 rounded-lg bg-[#244235] hover:bg-[#1A3127] text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer shadow-xs"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Applica ciclo a un terreno</span>
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Sotto-sezione 1.3: MAGAZZINO E SCORTE FITOFARMACI */}
          {sottoSezioneDifesa === 'scorte' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-base font-bold text-stone-900">Giacenze fitofarmaci e concimi</h2>
                  <p className="text-xs text-stone-600">Tracciamento lotti, carichi d'acquisto e scarichi automatici da trattamenti</p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setLottoProdottoId(prodottiAttivi[0]?.id || prodotti[0]?.id || '');
                    setLottoNomeCommerciale('');
                    setLottoCodice('');
                    setLottoDataAcquisto(oggiStr);
                    setLottoPrezzoTotale('');
                    setModalMagazzinoAperto(true);
                  }}
                  className="h-9 px-3 rounded-lg bg-[#244235] hover:bg-[#1A3127] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer shadow-xs"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Carica nuovo lotto</span>
                </button>
              </div>

              <div className="bg-white rounded-xl border border-[#D6D3C9] divide-y divide-stone-100 overflow-hidden shadow-2xs">
                {magazzino.length === 0 ? (
                  <div className="p-8 text-center text-sm text-stone-600">
                    Nessun lotto caricato in magazzino. Clicca su "Carica nuovo lotto" per iniziare.
                  </div>
                ) : (
                  magazzino.map((m) => {
                    const prod = prodottiMap.get(m.prodottoId);
                    const perc =
                      m.quantitaIniziale > 0
                        ? Math.round((m.quantitaResidua / m.quantitaIniziale) * 100)
                        : 0;
                    const quasiEsaurito = m.quantitaResidua <= (m.quantitaIniziale * 0.2);

                    return (
                      <div key={m.id} className="p-3.5 sm:p-4 flex items-center justify-between gap-3 text-xs sm:text-sm hover:bg-stone-50 transition-colors">
                        <div className="space-y-1">
                          <div className="font-bold text-stone-900 text-sm sm:text-base">
                            {m.nomeCommerciale || prod?.nome || 'Fitofarmaco'}
                            {m.nomeCommerciale && prod?.nome && (
                              <span className="text-xs font-normal text-stone-500 ml-1.5">({prod.nome})</span>
                            )}
                            {m.numeroLotto && <span className="text-xs font-normal text-stone-500 ml-2">Lotto: {m.numeroLotto}</span>}
                          </div>
                          <div className="text-xs text-stone-600 flex flex-wrap gap-x-3 gap-y-0.5">
                            <span>Acquisto: {m.dataAcquisto}</span>
                            {m.prezzoTotaleEuro !== undefined && (
                              <span>Spesa lotto: <strong>€ {m.prezzoTotaleEuro.toLocaleString('it-IT', { minimumFractionDigits: 2 })}</strong></span>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-4 shrink-0">
                          <div className="text-right">
                            <div className={`font-bold tabular-nums text-sm sm:text-base ${quasiEsaurito ? 'text-rose-700' : 'text-stone-900'}`}>
                              {m.quantitaResidua} / {m.quantitaIniziale} {m.unita}
                            </div>
                            <span className="text-xs text-stone-500">Residuo: {perc}%</span>
                          </div>

                          <button
                            type="button"
                            onClick={() => setLottoDaEliminare(m)}
                            className="p-1.5 rounded-lg text-stone-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                            title="Elimina lotto"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ================= VISTA 2: RACCOLTI E FRANTOIO ================= */}
      {schedaAttiva === 'vendemmia_frantoio' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-stone-900">Storico Raccolti &amp; Conferimenti</h2>
              <p className="text-xs text-stone-600">Registrazioni di uva da vino (°Babo), olive con resa frantoio, frutta, agrumi e colture a guscio</p>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-[#D6D3C9] p-4 shadow-2xs space-y-3">
            <div className="text-xs font-semibold text-stone-600 uppercase tracking-wider">
              Produzioni registrate e rese ({raccolti.length})
            </div>

            {raccolti.length === 0 ? (
              <EmptyState
                kind="raccolti"
                compact
                title="Nessun raccolto registrato"
                description="Registra vendemmia, olive al frantoio o frutta dalla scheda Registra > Raccolto per calcolare rese e ricavi."
              />
            ) : (
              <div className="divide-y divide-stone-100 border border-stone-200 rounded-lg overflow-hidden">
                {raccolti.map((r) => {
                  const terr = terreniMap.get(r.terrenoId);
                  const babo = r.gradiBabo ?? (r.gradiBrix ? brixToBabo(r.gradiBrix) : null);

                  return (
                    <div key={r.id} className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs sm:text-sm hover:bg-stone-50 transition-colors">
                      <div className="space-y-0.5 min-w-0">
                        <div className="font-bold text-stone-900">
                          {terr?.nome || 'Appezzamento'} · {r.anno}
                          {terr && (
                            <span className="ml-2 text-xs font-normal text-stone-500">
                              ({coltureMap.get(terr.colturaId)?.nome || terr.colturaId})
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-stone-600 flex flex-wrap gap-x-2 gap-y-0.5">
                          <span>Data: {r.dataInizio} · Destinazione: {r.destinazione}</span>
                          {r.cantinaNome && <span>· Cantina: {r.cantinaNome}</span>}
                          {r.frantoioNome && <span>· Frantoio: {r.frantoioNome}</span>}
                          {r.calibroFrutta && <span>· Calibro: {r.calibroFrutta}</span>}
                          {r.numeroCasseBins && <span>· {r.numeroCasseBins} casse/bins</span>}
                          {r.cellaFrigoDestinazione && <span>· Stoccaggio: {r.cellaFrigoDestinazione}</span>}
                        </div>
                        {r.note && (
                          <div className="text-[11px] italic text-stone-500 truncate">"{r.note}"</div>
                        )}
                      </div>

                      <div className="flex items-center justify-end gap-3 shrink-0">
                        <div className="text-right">
                          <div className="font-bold text-stone-900 tabular-nums">
                            {r.quantita} {r.unita}
                          </div>
                          {r.prezzoUnitario !== null && r.prezzoUnitario > 0 && (
                            <div className="text-[11px] text-stone-500 tabular-nums">
                              @ € {r.prezzoUnitario}/{r.unita}
                            </div>
                          )}
                          {r.litriOlioOttenuti && (
                            <div className="text-xs font-semibold text-[#244235] tabular-nums">
                              {r.litriOlioOttenuti} L olio (Resa: {r.resa}%)
                            </div>
                          )}
                          {babo !== null && (
                            <div className="text-xs font-bold text-[#6B2D3A] tabular-nums">
                              {babo} °Babo
                            </div>
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={() => setRaccoltoDaEliminare(r)}
                          className="p-1.5 rounded-lg text-stone-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                          title="Elimina raccolta"
                          aria-label="Elimina raccolta"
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

      {/* ================= MODALE: APPLICA PROTOCOLLO CICLO ================= */}
      <Modal
        isOpen={modalCicloAperto}
        onClose={() => setModalCicloAperto(false)}
        title="Applica ciclo di trattamenti"
        maxWidth="sm"
      >
        <div className="space-y-4">
          <div className="p-2.5 bg-[#FAF2E6] border border-[#E8CFA8] rounded-lg text-xs text-[#7C5018] flex items-start gap-2">
            <ShieldAlert className="w-4 h-4 text-[#9E6822] shrink-0 mt-0.5" />
            <p className="text-[11px] leading-relaxed">
              <strong>Nota legale & responsabilità:</strong> I trattamenti pianificati generati dal ciclo sono semplici promemoria organizzativi e <strong>non costituiscono suggerimenti o prescrizioni fitosanitarie</strong>. Prima di qualsiasi intervento verificare le condizioni di campo e l'etichetta ministeriale del formulato.
            </p>
          </div>

          <p className="text-xs text-stone-600">
            Il sistema genererà i trattamenti pianificati sul terreno indicato a intervalli prestabiliti.
          </p>

          <div>
            <label className="text-xs font-semibold text-stone-700 block mb-1">Terreno di destinazione</label>
            <select
              value={terrenoCicloId}
              onChange={(e) => setTerrenoCicloId(e.target.value)}
              className="w-full h-11 px-3 text-sm bg-stone-50 border border-stone-300 rounded-lg font-semibold"
            >
              {terreni.map((t) => (
                <option key={t.id} value={t.id}>{t.nome} ({coltureMap.get(t.colturaId)?.nome || t.colturaId})</option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-xs font-semibold text-stone-700 block mb-1">Data di partenza ciclo</label>
            <input
              type="date"
              value={dataPartenzaCiclo}
              onChange={(e) => setDataPartenzaCiclo(e.target.value)}
              className="w-full h-11 px-3 text-sm bg-stone-50 border border-stone-300 rounded-lg tabular-nums"
            />
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-stone-200">
            <button
              type="button"
              onClick={() => setModalCicloAperto(false)}
              className="px-4 h-11 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-semibold cursor-pointer"
            >
              Annulla
            </button>
            <button
              type="button"
              onClick={handleApplicaCiclo}
              disabled={salvandoCiclo}
              className="px-5 h-11 rounded-lg bg-[#244235] hover:bg-[#1A3127] disabled:opacity-50 text-white text-xs font-bold cursor-pointer shadow-xs flex items-center gap-2"
            >
              {salvandoCiclo && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>{salvandoCiclo ? 'Pianificazione...' : 'Conferma e pianifica'}</span>
            </button>
          </div>
        </div>
      </Modal>

      {/* ================= MODALE: CARICO MAGAZZINO FITOFARMACI ================= */}
      <Modal
        isOpen={modalMagazzinoAperto}
        onClose={() => setModalMagazzinoAperto(false)}
        title="Carico scorte fitofarmaco"
        maxWidth="md"
      >
        <div className="space-y-4">
          <div>
            <label className="text-xs font-semibold text-stone-700 block mb-1">Principio attivo / Voce catalogo *</label>
            <select
              value={lottoProdottoId}
              onChange={(e) => setLottoProdottoId(e.target.value)}
              className="w-full h-11 px-3 text-sm bg-stone-50 border border-stone-300 rounded-lg font-semibold"
            >
              {prodottiAttivi.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nome} ({p.principioAttivo || 'Senza p.a.'})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-xs font-semibold text-stone-700 block mb-1">Nome commerciale confezione (etichetta)</label>
            <input
              type="text"
              placeholder="es. Cuproxat SDI / Zolfo Bagnavel (opzionale)"
              value={lottoNomeCommerciale}
              onChange={(e) => setLottoNomeCommerciale(e.target.value)}
              className="w-full h-11 px-3 text-sm bg-stone-50 border border-stone-300 rounded-lg"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-stone-700 block mb-1">Quantità acquistata *</label>
              <input
                type="number"
                step="0.1"
                min="0.1"
                value={lottoGiacenza || ''}
                onChange={(e) => setLottoGiacenza(parseFloat(e.target.value) || 0)}
                className="w-full h-11 px-3 text-sm bg-stone-50 border border-stone-300 rounded-lg tabular-nums font-bold"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-stone-700 block mb-1">Unità di misura</label>
              <select
                value={lottoUnita}
                onChange={(e) => setLottoUnita(e.target.value as any)}
                className="w-full h-11 px-3 text-sm bg-stone-50 border border-stone-300 rounded-lg"
              >
                <option value="kg">kg (polvere/granuli)</option>
                <option value="L">Litri (liquido)</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="text-xs font-semibold text-stone-700 block mb-1">Numero di lotto</label>
              <input
                type="text"
                placeholder="es. LOT-2026-A1"
                value={lottoCodice}
                onChange={(e) => setLottoCodice(e.target.value)}
                className="w-full h-11 px-3 text-sm bg-stone-50 border border-stone-300 rounded-lg"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-stone-700 block mb-1">Data acquisto</label>
              <input
                type="date"
                value={lottoDataAcquisto}
                onChange={(e) => setLottoDataAcquisto(e.target.value)}
                className="w-full h-11 px-3 text-sm bg-stone-50 border border-stone-300 rounded-lg tabular-nums"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-stone-700 block mb-1">Spesa totale (€)</label>
              <input
                type="text"
                inputMode="decimal"
                placeholder="es. 85.00"
                value={lottoPrezzoTotale}
                onChange={(e) => setLottoPrezzoTotale(e.target.value)}
                className="w-full h-11 px-3 text-sm bg-stone-50 border border-stone-300 rounded-lg tabular-nums"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-stone-200">
            <button
              type="button"
              onClick={() => setModalMagazzinoAperto(false)}
              className="px-4 h-11 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-semibold cursor-pointer"
            >
              Annulla
            </button>
            <button
              type="button"
              onClick={handleSalvaLotto}
              disabled={salvandoLotto}
              className="px-5 h-11 rounded-lg bg-[#244235] hover:bg-[#1A3127] disabled:opacity-50 text-white text-xs font-bold cursor-pointer shadow-xs flex items-center gap-2"
            >
              {salvandoLotto && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>{salvandoLotto ? 'Salvataggio...' : 'Salva in magazzino'}</span>
            </button>
          </div>
        </div>
      </Modal>

      {/* Dialogo conferma eliminazione trattamento */}
      <ConfirmDialog
        isOpen={dialogEliminaTratAperto}
        onClose={() => setDialogEliminaTratAperto(false)}
        onConfirm={handleConfermaEliminaTrat}
        titolo="Archivia trattamento"
        messaggio={`Sei sicuro di voler eliminare la registrazione del trattamento del ${tratDaEliminare?.dataFatto}?`}
        testoConferma="Archivia"
        variante="danger"
      />

      {/* Dialogo conferma eliminazione lotto magazzino */}
      <ConfirmDialog
        isOpen={lottoDaEliminare !== null}
        onClose={() => setLottoDaEliminare(null)}
        onConfirm={handleConfermaEliminaLotto}
        titolo="Elimina lotto da magazzino"
        messaggio={`Confermi di voler rimuovere il lotto di ${
          lottoDaEliminare ? (lottoDaEliminare.nomeCommerciale || prodottiMap.get(lottoDaEliminare.prodottoId)?.nome || 'questo prodotto') : 'prodotto'
        } (${lottoDaEliminare?.quantitaResidua} ${lottoDaEliminare?.unita} residui)?`}
        testoConferma="Elimina lotto"
        variante="danger"
      />

      {/* Dialogo conferma eliminazione raccolto */}
      <ConfirmDialog
        isOpen={raccoltoDaEliminare !== null}
        onClose={() => setRaccoltoDaEliminare(null)}
        onConfirm={handleConfermaEliminaRaccolto}
        titolo="Elimina registrazione raccolta"
        messaggio={`Vuoi rimuovere la registrazione raccolta del ${raccoltoDaEliminare?.dataInizio} (${raccoltoDaEliminare?.quantita} ${raccoltoDaEliminare?.unita})?`}
        testoConferma="Elimina raccolta"
        variante="danger"
      />

      {/* ================= MODALE: CREA / MODIFICA CICLO PERSONALIZZATO ================= */}
      <Modal
        isOpen={modalNuovoCicloAperto}
        onClose={() => setModalNuovoCicloAperto(false)}
        title={isModificaCiclo ? 'Modifica strategia di difesa' : 'Nuovo ciclo di difesa personalizzato'}
        maxWidth="xl"
      >
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-stone-700 block mb-1">Nome strategia / ciclo *</label>
              <input
                type="text"
                placeholder="es. Difesa Bio Peronospora e Oidio 2026"
                value={cicloInModifica.nome || ''}
                onChange={(e) => setCicloInModifica((prev) => ({ ...prev, nome: e.target.value }))}
                className="w-full h-11 px-3 text-sm bg-stone-50 border border-stone-300 rounded-lg font-semibold focus:bg-white"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-stone-700 block mb-1">Coltura di riferimento</label>
              <select
                value={cicloInModifica.colturaSeedId || 'vigneto'}
                onChange={(e) => setCicloInModifica((prev) => ({ ...prev, colturaSeedId: e.target.value }))}
                className="w-full h-11 px-3 text-sm bg-stone-50 border border-stone-300 rounded-lg"
              >
                {coltureList.map((colt) => (
                  <option key={colt.id} value={colt.id}>
                    {colt.nome}
                  </option>
                ))}
                <option value="generale">Generale / Tutte</option>
              </select>
            </div>
          </div>

          {/* Elenco passi del ciclo */}
          <div className="space-y-3 bg-stone-50 p-3.5 rounded-xl border border-stone-200">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-xs font-bold text-stone-900 uppercase tracking-wider">
                  Interventi calendarizzati ({cicloInModifica.passi?.length || 0})
                </span>
                <p className="text-[11px] text-stone-500">I giorni indicano la cadenza rispetto alla data di partenza (Giorno 0 = partenza)</p>
              </div>
              <button
                type="button"
                onClick={handleAggiungiPasso}
                className="px-3 py-1.5 bg-[#244235] hover:bg-[#1A3127] text-white text-xs font-semibold rounded-lg flex items-center gap-1.5 cursor-pointer shadow-2xs"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Aggiungi intervento</span>
              </button>
            </div>

            {(!cicloInModifica.passi || cicloInModifica.passi.length === 0) ? (
              <div className="bg-white p-4 text-center rounded-lg border border-stone-200 text-stone-500 text-xs">
                Nessun intervento configurato. Clicca su "Aggiungi intervento" per iniziare.
              </div>
            ) : (
              <div className="space-y-2.5 max-h-[45vh] overflow-y-auto pr-1">
                {cicloInModifica.passi.map((p, idx) => (
                  <div key={idx} className="bg-white p-3 rounded-lg border border-stone-200 space-y-2 shadow-2xs">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-[#244235]">Intervento #{idx + 1}</span>
                      <button
                        type="button"
                        onClick={() => handleRimuoviPasso(idx)}
                        className="p-1 rounded text-stone-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                        title="Rimuovi questo intervento"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                      <div>
                        <label className="text-[10px] text-stone-500 block mb-0.5">Giorno (cadenza) *</label>
                        <div className="flex items-center">
                          <span className="text-xs font-bold text-stone-500 mr-1.5">+</span>
                          <input
                            type="number"
                            min="0"
                            value={p.giorno}
                            onChange={(e) => handleAggiornaPasso(idx, 'giorno', parseInt(e.target.value, 10) || 0)}
                            className="w-full h-9 px-2 text-xs bg-stone-50 border border-stone-300 rounded tabular-nums font-bold"
                          />
                        </div>
                      </div>

                      <div className="sm:col-span-2">
                        <label className="text-[10px] text-stone-500 block mb-0.5">Fitofarmaco / Prodotto *</label>
                        <select
                          value={p.prodottoSeedId}
                          onChange={(e) => handleAggiornaPasso(idx, 'prodottoSeedId', e.target.value)}
                          className="w-full h-9 px-2 text-xs bg-stone-50 border border-stone-300 rounded font-semibold truncate"
                        >
                          {prodotti
                            .filter((pr) => !pr.revocatoUE || pr.id === p.prodottoSeedId)
                            .map((pr) => (
                              <option key={pr.id} value={pr.id}>
                                {pr.nome} {pr.principioAttivo ? `(${pr.principioAttivo})` : ''}{pr.revocatoUE ? ' [REVOCATO UE]' : ''}
                              </option>
                            ))}
                        </select>
                      </div>

                      <div>
                        <label className="text-[10px] text-stone-500 block mb-0.5">Avversità bersaglio</label>
                        <select
                          value={p.avversitaSeedId}
                          onChange={(e) => handleAggiornaPasso(idx, 'avversitaSeedId', e.target.value)}
                          className="w-full h-9 px-2 text-xs bg-stone-50 border border-stone-300 rounded truncate"
                        >
                          {avversita.map((av) => (
                            <option key={av.id} value={av.id}>
                              {av.nome}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="sm:col-span-4">
                        <label className="text-[10px] text-stone-500 block mb-0.5">Dose consigliata / Note (opzionale)</label>
                        <input
                          type="text"
                          placeholder="es. 200 g/hl, 1.5 kg/ha, secondo etichetta..."
                          value={p.doseConsigliata || ''}
                          onChange={(e) => handleAggiornaPasso(idx, 'doseConsigliata', e.target.value)}
                          className="w-full h-8 px-2 text-xs bg-stone-50 border border-stone-300 rounded"
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-stone-200">
            <button
              type="button"
              onClick={() => setModalNuovoCicloAperto(false)}
              className="px-4 h-11 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-semibold cursor-pointer"
            >
              Annulla
            </button>
            <button
              type="button"
              onClick={handleSalvaCicloCustom}
              disabled={salvandoCicloCustom}
              className="px-5 h-11 rounded-lg bg-[#244235] hover:bg-[#1A3127] disabled:opacity-50 text-white text-xs font-bold cursor-pointer shadow-xs flex items-center gap-2"
            >
              {salvandoCicloCustom && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>{salvandoCicloCustom ? 'Salvataggio...' : 'Salva ciclo di difesa'}</span>
            </button>
          </div>
        </div>
      </Modal>

      {/* Dialogo conferma eliminazione ciclo personalizzato */}
      <ConfirmDialog
        isOpen={cicloDaEliminareId !== null}
        onClose={() => setCicloDaEliminareId(null)}
        onConfirm={async () => {
          if (cicloDaEliminareId) await handleEliminaCiclo(cicloDaEliminareId);
        }}
        titolo="Elimina ciclo di trattamenti"
        messaggio="Sei sicuro di voler eliminare questa strategia di difesa personalizzata? I trattamenti già pianificati o eseguiti in passato non verranno modificati."
        testoConferma="Elimina strategia"
        variante="danger"
      />
    </div>
  );
};
