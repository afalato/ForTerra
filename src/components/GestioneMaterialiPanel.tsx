// SPDX-License-Identifier: AGPL-3.0-or-later
import React, { useState, useMemo } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  Plus,
  Search,
  RotateCcw,
  TrendingUp,
  Edit2,
  Trash2,
  Loader2,
  Package,
} from 'lucide-react';
import { db } from '../db/schema';
import {
  salvaMaterialeCatalogo,
  softDeleteMaterialeCatalogo,
  ripristinaMaterialiMediaNazionale,
  aggiornaMaterialiMassivo,
} from '../db/queries';
import {
  MaterialeCatalogo,
  CategoriaMateriale,
  UnitaMateriale,
} from '../domain/types';
import { generaId } from '../utils/id';
import { EMPTY_ARRAY } from '../utils/empty';
import { Modal } from './Modal';
import { ConfirmDialog } from './ConfirmDialog';
import { Badge } from './Badge';
import { useToast } from './toastContext';

const CATEGORIE_MATERIALE: { id: CategoriaMateriale; label: string }[] = [
  { id: 'piante_vivaio', label: 'Piante & Vivaio' },
  { id: 'palificazione', label: 'Palificazione' },
  { id: 'fili_ancoraggi', label: 'Fili & Ancoraggi' },
  { id: 'legatura_tutori', label: 'Legatura & Tutori' },
  { id: 'irrigazione', label: 'Irrigazione' },
  { id: 'reti_protezione', label: 'Reti & Protezioni' },
  { id: 'fitosanitari_concimi', label: 'Concimi & Ammendanti' },
  { id: 'carburante', label: 'Carburante' },
  { id: 'altro', label: 'Altro' },
];

const UNITA_MATERIALE: UnitaMateriale[] = [
  'pz',
  'm',
  'mq',
  'kg',
  'L',
  'rotoli',
  'sacchi',
  'forfait',
];

const COLTURE_MATERIALE: { id: string; label: string }[] = [
  { id: '*', label: 'Tutte (*)' },
  { id: 'vigneto', label: 'Vigneto' },
  { id: 'uliveto', label: 'Uliveto' },
  { id: 'frutteto', label: 'Frutteto' },
  { id: 'agrumeto', label: 'Agrumeto' },
  { id: 'frutta_guscio', label: 'Frutta a guscio' },
  { id: 'actinidia', label: 'Kiwi / Actinidia' },
];

const CODICI_USO_CAD: { code: string; label: string }[] = [
  { code: '', label: 'Nessun collegamento CAD automatico' },
  { code: 'barbatella_vite', label: 'CAD: Barbatella Vite' },
  { code: 'piantone_olivo', label: 'CAD: Piantone Olivo' },
  { code: 'pianta_olivo_super', label: 'CAD: Piantina Olivo Superintensivo' },
  { code: 'astone_frutteto', label: 'CAD: Astone Frutteto' },
  { code: 'pianta_agrumi', label: 'CAD: Pianta Agrumi' },
  { code: 'pianta_guscio', label: 'CAD: Pianta Frutta a guscio' },
  { code: 'pianta_kiwi', label: 'CAD: Pianta Kiwi / Actinidia' },
  { code: 'palo_testata', label: 'CAD: Palo di testata' },
  { code: 'palo_intermedio', label: 'CAD: Palo intermedio' },
  { code: 'palo_castagno', label: 'CAD: Palo castagno' },
  { code: 'palo_cemento_frutteto', label: 'CAD: Palo cemento frutteto/antigrandine' },
  { code: 'palo_perimetrale_tendone', label: 'CAD: Palo perimetrale tendone' },
  { code: 'ancora_elica', label: 'CAD: Ancora a elica' },
  { code: 'filo_zincato', label: 'CAD: Filo zincato/inox' },
  { code: 'cavo_portante', label: 'CAD: Cavo portante acciaio' },
  { code: 'tutore_bambu', label: 'CAD: Tutore bambù / tondino' },
  { code: 'tutore_legno', label: 'CAD: Palo tutore legno' },
  { code: 'shelter_protezione', label: 'CAD: Shelter protezione tronco' },
  { code: 'ganci_accessori', label: 'CAD: Ganci e distanziatori' },
  { code: 'ala_gocciolante', label: 'CAD: Ala gocciolante' },
  { code: 'tubo_testata_pe', label: 'CAD: Tubazione testata PE' },
  { code: 'microjet_kit', label: 'CAD: Kit microjet per pianta' },
  { code: 'rete_antigrandine', label: 'CAD: Rete antigrandine HDPE' },
  { code: 'placchetta_rete', label: 'CAD: Placchette fissaggio rete' },
  { code: 'concime_impianto', label: 'CAD: Concime fondo impianto' },
];

export const GestioneMaterialiPanel: React.FC = () => {
  const { mostraToast } = useToast();

  const materiali = useLiveQuery(
    () => db.materialiCatalogo.filter((m) => !m.deletedAt).toArray(),
    []
  ) ?? EMPTY_ARRAY;

  const [ricerca, setRicerca] = useState('');
  const [filtroCategoria, setFiltroCategoria] = useState<string>('tutte');
  const [filtroColtura, setFiltroColtura] = useState<string>('tutte');

  const [modalMaterialeAperto, setModalMaterialeAperto] = useState(false);
  const [isModifica, setIsModifica] = useState(false);
  const [salvandoMateriale, setSalvandoMateriale] = useState(false);
  const [formMat, setFormMat] = useState<Partial<MaterialeCatalogo>>({
    nome: '',
    categoria: 'palificazione',
    unita: 'pz',
    costoUnitarioEuro: 0,
    coltureApplicabili: ['*'],
    codiceUsoCad: '',
    fornitorePreferito: '',
    note: '',
  });
  const [costoFormStr, setCostoFormStr] = useState<string>('0');

  const [modalAdeguamentoAperto, setModalAdeguamentoAperto] = useState(false);
  const [adeguamentoPct, setAdeguamentoPct] = useState<string>('5');
  const [applicandoAdeguamento, setApplicandoAdeguamento] = useState(false);

  const [dialogRipristinaAperto, setDialogRipristinaAperto] = useState(false);
  const [materialeDaEliminare, setMaterialeDaEliminare] = useState<MaterialeCatalogo | null>(null);

  const categoriaLabelMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of CATEGORIE_MATERIALE) map.set(c.id, c.label);
    return map;
  }, []);

  const materialiFiltrati = useMemo(() => {
    const q = ricerca.trim().toLowerCase();
    return [...materiali]
      .filter((m) => {
        if (filtroCategoria !== 'tutte' && m.categoria !== filtroCategoria) return false;
        if (
          filtroColtura !== 'tutte' &&
          !m.coltureApplicabili.includes('*') &&
          !m.coltureApplicabili.includes(filtroColtura)
        ) {
          return false;
        }
        if (q) {
          const hay = `${m.nome} ${m.codiceUsoCad || ''} ${m.fornitorePreferito || ''} ${m.note || ''}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => a.categoria.localeCompare(b.categoria) || a.nome.localeCompare(b.nome));
  }, [materiali, filtroCategoria, filtroColtura, ricerca]);

  const apriNuovoMateriale = () => {
    setIsModifica(false);
    setFormMat({
      id: generaId('mat'),
      nome: '',
      categoria: filtroCategoria !== 'tutte' ? (filtroCategoria as CategoriaMateriale) : 'palificazione',
      unita: 'pz',
      costoUnitarioEuro: 0,
      coltureApplicabili: ['*'],
      codiceUsoCad: '',
      fornitorePreferito: '',
      note: '',
      isSistema: false,
      modificataDallUtente: true,
    });
    setCostoFormStr('');
    setModalMaterialeAperto(true);
  };

  const apriModificaMateriale = (m: MaterialeCatalogo) => {
    setIsModifica(true);
    setFormMat({ ...m, coltureApplicabili: [...m.coltureApplicabili] });
    setCostoFormStr(String(m.costoUnitarioEuro));
    setModalMaterialeAperto(true);
  };

  const toggleColturaForm = (coltId: string) => {
    setFormMat((prev) => {
      const current = prev.coltureApplicabili || [];
      if (coltId === '*') {
        return { ...prev, coltureApplicabili: ['*'] };
      }
      const senzaStar = current.filter((c) => c !== '*');
      const next = senzaStar.includes(coltId)
        ? senzaStar.filter((c) => c !== coltId)
        : [...senzaStar, coltId];
      return { ...prev, coltureApplicabili: next.length > 0 ? next : ['*'] };
    });
  };

  const handleSalvaPrezzoInline = async (m: MaterialeCatalogo, rawVal: string) => {
    const cleaned = parseFloat(rawVal.replace(',', '.'));
    if (isNaN(cleaned) || cleaned < 0) return;
    const rounded = Math.round(cleaned * 100) / 100;
    if (rounded === m.costoUnitarioEuro) return;

    await salvaMaterialeCatalogo({
      ...m,
      costoUnitarioEuro: rounded,
      modificataDallUtente: true,
    });
    mostraToast({
      messaggio: `Prezzo aggiornato: ${m.nome} (€ ${rounded.toFixed(2)}/${m.unita})`,
      tipo: 'success',
    });
  };

  const handleSalvaMateriale = async () => {
    const nome = formMat.nome?.trim();
    if (!nome) {
      mostraToast({ messaggio: 'Inserisci il nome del materiale', tipo: 'warning' });
      return;
    }
    const costo = parseFloat((costoFormStr || '0').replace(',', '.'));
    if (isNaN(costo) || costo < 0) {
      mostraToast({ messaggio: 'Inserisci un costo unitario valido (>= 0)', tipo: 'warning' });
      return;
    }

    try {
      setSalvandoMateriale(true);
      await salvaMaterialeCatalogo({
        id: formMat.id || generaId('mat'),
        seedId: formMat.seedId,
        versioneSeed: formMat.versioneSeed,
        isSistema: formMat.isSistema ?? false,
        modificataDallUtente: true,
        nome,
        categoria: formMat.categoria || 'altro',
        unita: formMat.unita || 'pz',
        costoUnitarioEuro: Math.round(costo * 100) / 100,
        coltureApplicabili:
          formMat.coltureApplicabili && formMat.coltureApplicabili.length > 0
            ? formMat.coltureApplicabili
            : ['*'],
        codiceUsoCad: formMat.codiceUsoCad?.trim() || undefined,
        fornitorePreferito: formMat.fornitorePreferito?.trim() || undefined,
        note: formMat.note?.trim() || undefined,
        deletedAt: null,
      });
      setModalMaterialeAperto(false);
      mostraToast({
        messaggio: isModifica ? 'Materiale aggiornato nel listino' : 'Nuovo materiale inserito nel listino',
        tipo: 'success',
      });
    } catch (err) {
      console.error(err);
      mostraToast({ messaggio: 'Errore durante il salvataggio del materiale', tipo: 'error' });
    } finally {
      setSalvandoMateriale(false);
    }
  };

  const handleApplicaAdeguamento = async () => {
    const pct = parseFloat(adeguamentoPct.replace(',', '.'));
    if (isNaN(pct) || pct === 0) {
      mostraToast({ messaggio: 'Inserisci una percentuale diversa da zero (es. 5 o -5)', tipo: 'warning' });
      return;
    }

    try {
      setApplicandoAdeguamento(true);
      const count = await aggiornaMaterialiMassivo(pct);
      setModalAdeguamentoAperto(false);
      mostraToast({
        messaggio: `Aggiornati ${count} materiali (${pct > 0 ? '+' : ''}${pct}%)`,
        tipo: 'success',
      });
    } catch (err) {
      console.error(err);
      mostraToast({ messaggio: 'Errore durante l\'adeguamento massivo', tipo: 'error' });
    } finally {
      setApplicandoAdeguamento(false);
    }
  };

  const handleConfermaRipristina = async () => {
    const count = await ripristinaMaterialiMediaNazionale();
    setDialogRipristinaAperto(false);
    mostraToast({
      messaggio: `Ripristinati ${count} materiali ai prezzi medi nazionali`,
      tipo: 'success',
    });
  };

  const handleConfermaElimina = async () => {
    if (!materialeDaEliminare) return;
    await softDeleteMaterialeCatalogo(materialeDaEliminare.id);
    setMaterialeDaEliminare(null);
    mostraToast({ messaggio: 'Materiale rimosso dal listino', tipo: 'info' });
  };

  return (
    <div className="bg-white rounded-xl border border-[#D6D3C9] p-4 sm:p-5 shadow-2xs space-y-4">
      {/* Header & Azioni */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-stone-200 pb-3">
        <div>
          <h2 className="text-base font-bold text-stone-900 flex items-center gap-2">
            <Package className="w-4 h-4 text-[#244235]" />
            <span>Base Dati Materiali &amp; Costi Impianto ({materiali.length})</span>
          </h2>
          <p className="text-xs text-stone-600">
            Modifica i prezzi unitari in riga o aggiungi nuovi materiali: alimentano automaticamente i preventivi CAD e il listino spese dei terreni.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
          <button
            type="button"
            onClick={apriNuovoMateriale}
            className="h-10 sm:h-9 px-3.5 rounded-lg bg-[#244235] hover:bg-[#1B3328] text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer shadow-xs sm:order-3"
          >
            <Plus className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
            <span>Nuovo materiale</span>
          </button>

          <div className="grid grid-cols-2 sm:flex items-center gap-2 sm:order-1">
            <button
              type="button"
              onClick={() => setModalAdeguamentoAperto(true)}
              className="h-9 px-2.5 sm:px-3 rounded-lg border border-stone-300 hover:bg-stone-50 text-stone-700 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <TrendingUp className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Adeguamento %</span>
            </button>

            <button
              type="button"
              onClick={() => setDialogRipristinaAperto(true)}
              className="h-9 px-2.5 sm:px-3 rounded-lg border border-[#E8CFA8] bg-[#FAF2E6]/75 hover:bg-[#F3E5CE] text-[#7C5018] text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5 text-[#9E6822] shrink-0" />
              <span className="truncate">Media nazionale</span>
            </button>
          </div>
        </div>
      </div>

      {/* Filtri */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        <div className="relative">
          <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={ricerca}
            onChange={(e) => setRicerca(e.target.value)}
            placeholder="Cerca materiale, fornitore o codice CAD..."
            className="w-full h-9 pl-9 pr-3 text-xs bg-stone-50 border border-stone-300 rounded-lg focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#244235]"
          />
        </div>

        <select
          value={filtroCategoria}
          onChange={(e) => setFiltroCategoria(e.target.value)}
          aria-label="Filtra categoria materiale"
          className="h-9 px-3 text-xs bg-stone-50 border border-stone-300 rounded-lg"
        >
          <option value="tutte">Tutte le categorie</option>
          {CATEGORIE_MATERIALE.map((c) => (
            <option key={c.id} value={c.id}>
              {c.label}
            </option>
          ))}
        </select>

        <select
          value={filtroColtura}
          onChange={(e) => setFiltroColtura(e.target.value)}
          aria-label="Filtra per coltura"
          className="h-9 px-3 text-xs bg-stone-50 border border-stone-300 rounded-lg"
        >
          <option value="tutte">Tutte le colture</option>
          {COLTURE_MATERIALE.filter((c) => c.id !== '*').map((c) => (
            <option key={c.id} value={c.id}>
              {c.label}
            </option>
          ))}
        </select>
      </div>

      {materialiFiltrati.length === 0 ? (
        <div className="p-8 text-center border border-dashed border-stone-300 rounded-xl bg-stone-50 text-xs text-stone-500">
          Nessun materiale corrisponde ai filtri selezionati.
        </div>
      ) : (
        <>
          {/* Tabella Desktop (md:) */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="bg-stone-50 text-stone-700 font-semibold border-b border-stone-200">
                <tr>
                  <th className="py-2.5 px-3">Materiale / Voce</th>
                  <th className="py-2.5 px-3">Categoria</th>
                  <th className="py-2.5 px-3">Colture</th>
                  <th className="py-2.5 px-3 text-right">Costo Unitario (€)</th>
                  <th className="py-2.5 px-3 text-center">Unità</th>
                  <th className="py-2.5 px-3 text-center w-24">Azioni</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {materialiFiltrati.map((m) => (
                  <tr
                    key={`desk_${m.id}_${m.costoUnitarioEuro}`}
                    className="hover:bg-stone-50/60"
                  >
                    <td className="py-2 px-3">
                      <div className="font-semibold text-stone-900">{m.nome}</div>
                      <div className="text-[11px] text-stone-500 flex flex-wrap items-center gap-2">
                        {m.codiceUsoCad && (
                          <span className="font-mono bg-[#E7EFEA] text-[#244235] px-1.5 py-0.5 rounded border border-[#BFD5C8]">
                            CAD: {m.codiceUsoCad}
                          </span>
                        )}
                        {m.fornitorePreferito && <span>Forn: {m.fornitorePreferito}</span>}
                        {m.note && <span className="italic">{m.note}</span>}
                      </div>
                    </td>
                    <td className="py-2 px-3">
                      <Badge variant="neutral" size="sm">
                        {categoriaLabelMap.get(m.categoria) || m.categoria}
                      </Badge>
                    </td>
                    <td className="py-2 px-3 text-xs text-stone-600">
                      {m.coltureApplicabili.includes('*')
                        ? 'Tutte (*)'
                        : m.coltureApplicabili.join(', ')}
                    </td>
                    <td className="py-2 px-3 text-right">
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        defaultValue={m.costoUnitarioEuro}
                        onBlur={(e) => handleSalvaPrezzoInline(m, e.target.value)}
                        aria-label={`Costo unitario ${m.nome}`}
                        className="w-24 h-8 px-2 text-right text-xs font-bold tabular-nums bg-stone-50 border border-stone-300 rounded focus:bg-white focus:border-[#244235] focus:outline-none"
                      />
                    </td>
                    <td className="py-2 px-3 text-center text-xs font-semibold text-stone-700">
                      / {m.unita}
                    </td>
                    <td className="py-2 px-3 text-center">
                      <div className="flex items-center justify-center gap-1">
                        <button
                          type="button"
                          onClick={() => apriModificaMateriale(m)}
                          className="p-1.5 rounded-lg text-stone-500 hover:text-stone-900 hover:bg-stone-100 cursor-pointer"
                          title="Modifica materiale"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setMaterialeDaEliminare(m)}
                          className="p-1.5 rounded-lg text-stone-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                          title="Elimina materiale"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Vista Card Mobile (<md) */}
          <div className="md:hidden divide-y divide-stone-200 border border-stone-200 rounded-xl overflow-hidden">
            {materialiFiltrati.map((m) => (
              <div key={`mob_${m.id}_${m.costoUnitarioEuro}`} className="p-3.5 space-y-2.5 bg-white">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-bold text-stone-900 text-sm">{m.nome}</div>
                    <div className="flex flex-wrap items-center gap-1.5 mt-1">
                      <Badge variant="neutral" size="sm">
                        {categoriaLabelMap.get(m.categoria) || m.categoria}
                      </Badge>
                      {m.codiceUsoCad && (
                        <span className="text-[10px] font-mono bg-[#E7EFEA] text-[#244235] px-1.5 py-0.5 rounded border border-[#BFD5C8]">
                          {m.codiceUsoCad}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => apriModificaMateriale(m)}
                      className="p-2 rounded-lg text-stone-500 hover:bg-stone-100 cursor-pointer"
                      aria-label="Modifica"
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setMaterialeDaEliminare(m)}
                      className="p-2 rounded-lg text-stone-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                      aria-label="Elimina"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3 pt-1">
                  <span className="text-[11px] text-stone-500">
                    Colture:{' '}
                    {m.coltureApplicabili.includes('*')
                      ? 'Tutte'
                      : m.coltureApplicabili.join(', ')}
                  </span>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="text-xs text-stone-500">€</span>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      defaultValue={m.costoUnitarioEuro}
                      onBlur={(e) => handleSalvaPrezzoInline(m, e.target.value)}
                      aria-label={`Costo ${m.nome}`}
                      className="w-24 h-9 px-2 text-right text-sm font-bold tabular-nums bg-stone-50 border border-stone-300 rounded-md"
                    />
                    <span className="text-xs font-semibold text-stone-600">/{m.unita}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {/* Modale Crea / Modifica Materiale */}
      <Modal
        isOpen={modalMaterialeAperto}
        onClose={() => setModalMaterialeAperto(false)}
        title={isModifica ? 'Modifica materiale e prezzo' : 'Nuovo materiale a listino'}
        maxWidth="lg"
      >
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="sm:col-span-2">
              <label className="text-xs font-semibold text-stone-700 block mb-1">Nome materiale *</label>
              <input
                type="text"
                value={formMat.nome || ''}
                onChange={(e) => setFormMat((p) => ({ ...p, nome: e.target.value }))}
                placeholder="es. Palo di testata zincato 2,80 m"
                className="w-full h-11 px-3 text-sm bg-stone-50 border border-stone-300 rounded-lg font-semibold"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-stone-700 block mb-1">Categoria</label>
              <select
                value={formMat.categoria || 'palificazione'}
                onChange={(e) =>
                  setFormMat((p) => ({ ...p, categoria: e.target.value as CategoriaMateriale }))
                }
                className="w-full h-11 px-3 text-sm bg-stone-50 border border-stone-300 rounded-lg"
              >
                {CATEGORIE_MATERIALE.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-xs font-semibold text-stone-700 block mb-1">Costo (€) *</label>
                <input
                  type="text"
                  inputMode="decimal"
                  value={costoFormStr}
                  onChange={(e) => setCostoFormStr(e.target.value)}
                  placeholder="es. 6.50"
                  className="w-full h-11 px-3 text-sm bg-stone-50 border border-stone-300 rounded-lg font-bold tabular-nums"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-stone-700 block mb-1">Unità</label>
                <select
                  value={formMat.unita || 'pz'}
                  onChange={(e) =>
                    setFormMat((p) => ({ ...p, unita: e.target.value as UnitaMateriale }))
                  }
                  className="w-full h-11 px-2 text-sm bg-stone-50 border border-stone-300 rounded-lg font-semibold"
                >
                  {UNITA_MATERIALE.map((u) => (
                    <option key={u} value={u}>
                      {u}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-stone-700 block mb-1">
                Collegamento preventivatore CAD
              </label>
              <select
                value={formMat.codiceUsoCad || ''}
                onChange={(e) => setFormMat((p) => ({ ...p, codiceUsoCad: e.target.value }))}
                className="w-full h-11 px-3 text-xs bg-stone-50 border border-stone-300 rounded-lg"
              >
                {CODICI_USO_CAD.map((c) => (
                  <option key={c.code || 'none'} value={c.code}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-xs font-semibold text-stone-700 block mb-1">Fornitore preferito</label>
              <input
                type="text"
                value={formMat.fornitorePreferito || ''}
                onChange={(e) => setFormMat((p) => ({ ...p, fornitorePreferito: e.target.value }))}
                placeholder="Opzionale (es. Consorzio Agrario)"
                className="w-full h-11 px-3 text-sm bg-stone-50 border border-stone-300 rounded-lg"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="text-xs font-semibold text-stone-700 block mb-1.5">
                Colture applicabili
              </label>
              <div className="flex flex-wrap gap-1.5">
                {COLTURE_MATERIALE.map((c) => {
                  const sel = (formMat.coltureApplicabili || ['*']).includes(c.id);
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => toggleColturaForm(c.id)}
                      className={`px-2.5 py-1 rounded-full text-xs font-semibold border cursor-pointer transition-colors ${
                        sel
                          ? 'bg-[#244235] text-white border-[#244235]'
                          : 'bg-stone-50 text-stone-700 border-stone-300 hover:bg-stone-100'
                      }`}
                    >
                      {sel ? '✓ ' : ''}{c.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="sm:col-span-2">
              <label className="text-xs font-semibold text-stone-700 block mb-1">Note</label>
              <input
                type="text"
                value={formMat.note || ''}
                onChange={(e) => setFormMat((p) => ({ ...p, note: e.target.value }))}
                placeholder="Specifiche tecniche, diametro, trattamento legno..."
                className="w-full h-10 px-3 text-sm bg-stone-50 border border-stone-300 rounded-lg"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-stone-200">
            <button
              type="button"
              onClick={() => setModalMaterialeAperto(false)}
              className="px-4 h-11 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-semibold cursor-pointer"
            >
              Annulla
            </button>
            <button
              type="button"
              onClick={handleSalvaMateriale}
              disabled={salvandoMateriale}
              className="px-5 h-11 rounded-lg bg-[#244235] hover:bg-[#1B3328] disabled:opacity-50 text-white text-xs font-bold cursor-pointer flex items-center gap-2"
            >
              {salvandoMateriale && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>{isModifica ? 'Aggiorna materiale' : 'Salva materiale'}</span>
            </button>
          </div>
        </div>
      </Modal>

      {/* Modale Adeguamento % Massivo */}
      <Modal
        isOpen={modalAdeguamentoAperto}
        onClose={() => setModalAdeguamentoAperto(false)}
        title="Adeguamento % massivo listino materiali"
        maxWidth="sm"
      >
        <div className="space-y-4">
          <p className="text-xs text-stone-600 leading-relaxed">
            Applica una variazione percentuale unica a tutti i prezzi dei materiali attualmente attivi nel catalogo (es. +8 per rincari materie prime, -5 per sconto fornitura).
          </p>
          <div>
            <label className="text-xs font-semibold text-stone-700 block mb-1">
              Variazione percentuale (%)
            </label>
            <input
              type="number"
              step="0.5"
              value={adeguamentoPct}
              onChange={(e) => setAdeguamentoPct(e.target.value)}
              className="w-full h-11 px-3 text-sm bg-stone-50 border border-stone-300 rounded-lg font-bold tabular-nums"
            />
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-stone-200">
            <button
              type="button"
              onClick={() => setModalAdeguamentoAperto(false)}
              className="px-4 h-11 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-semibold cursor-pointer"
            >
              Annulla
            </button>
            <button
              type="button"
              onClick={handleApplicaAdeguamento}
              disabled={applicandoAdeguamento}
              className="px-5 h-11 rounded-lg bg-[#244235] hover:bg-[#1B3328] disabled:opacity-50 text-white text-xs font-bold cursor-pointer flex items-center gap-2"
            >
              {applicandoAdeguamento && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>Applica variazione</span>
            </button>
          </div>
        </div>
      </Modal>

      {/* Conferma ripristino media nazionale */}
      <ConfirmDialog
        isOpen={dialogRipristinaAperto}
        onClose={() => setDialogRipristinaAperto(false)}
        onConfirm={handleConfermaRipristina}
        titolo="Ripristina listino media nazionale"
        messaggio="Tutti i materiali e i prezzi verranno ripristinati ai valori medi nazionali di riferimento. Eventuali materiali personalizzati verranno sostituiti dal catalogo base."
        testoConferma="Ripristina listino"
        variante="oliva"
      />

      {/* Conferma eliminazione materiale */}
      <ConfirmDialog
        isOpen={materialeDaEliminare !== null}
        onClose={() => setMaterialeDaEliminare(null)}
        onConfirm={handleConfermaElimina}
        titolo="Rimuovi materiale"
        messaggio={`Vuoi rimuovere "${materialeDaEliminare?.nome}" dal listino materiali aziendale?`}
        testoConferma="Rimuovi"
        variante="danger"
      />
    </div>
  );
};
