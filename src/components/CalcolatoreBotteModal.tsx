// SPDX-License-Identifier: AGPL-3.0-or-later
import React, { useState, useEffect, useMemo } from 'react';
import { Modal } from './Modal';
import { calcolaMiscelaBotte } from '../domain/sicurezzaAgronomica';
import { Calculator, AlertTriangle, Droplets, Copy, Check } from 'lucide-react';
import { Terreno, Prodotto } from '../domain/types';
import { useToast } from './toastContext';

export interface CalcolatoreBotteModalProps {
  isOpen: boolean;
  onClose: () => void;
  terreni?: Terreno[];
  prodotti?: Prodotto[];
  terrenoInizialeId?: string;
}

export const CalcolatoreBotteModal: React.FC<CalcolatoreBotteModalProps> = ({
  isOpen,
  onClose,
  terreni = [],
  prodotti = [],
  terrenoInizialeId,
}) => {
  const [terrenoId, setTerrenoId] = useState<string>(terrenoInizialeId || (terreni[0]?.id || ''));
  const [superficieHa, setSuperficieHa] = useState<number>(() => {
    const t = terreni.find((x) => x.id === (terrenoInizialeId || terreni[0]?.id));
    return t ? t.superficieHa : 1.0;
  });

  const [capacitaBotteLitri, setCapacitaBotteLitri] = useState<number>(500);
  const [volumeAcquaLHa, setVolumeAcquaLHa] = useState<number>(400);
  const [doseValore, setDoseValore] = useState<number>(2.5);
  const [doseUnita, setDoseUnita] = useState<'kg/ha' | 'L/ha' | 'g/hl' | 'ml/hl'>('kg/ha');
  const [prodottoId, setProdottoId] = useState<string>('');
  const lastOpenSyncRef = React.useRef<boolean>(false);

  useEffect(() => {
    if (isOpen && !lastOpenSyncRef.current) {
      lastOpenSyncRef.current = true;
      const targetId = terrenoInizialeId || (terreni[0]?.id || '');
      const t = terreni.find((x) => x.id === targetId);
      queueMicrotask(() => {
        setTerrenoId(targetId);
        if (t) setSuperficieHa(t.superficieHa);
      });
    } else if (!isOpen) {
      lastOpenSyncRef.current = false;
    }
  }, [isOpen, terrenoInizialeId, terreni]);

  // Aggiorna superficie al cambio terreno
  const handleCambiaTerreno = (tId: string) => {
    setTerrenoId(tId);
    const t = terreni.find((x) => x.id === tId);
    if (t) setSuperficieHa(t.superficieHa);
  };

  // Seleziona prodotto dal catalogo
  const handleCambiaProdotto = (pId: string) => {
    setProdottoId(pId);
    const p = prodotti.find((x) => x.id === pId);
    if (p) {
      if (p.unitaDefault === 'kg') {
        setDoseUnita('kg/ha');
      } else {
        setDoseUnita('L/ha');
      }
    }
  };

  const calcolo = useMemo(() => {
    return calcolaMiscelaBotte({
      superficieHa,
      capacitaBotteLitri,
      volumeAcquaLHa,
      doseValore,
      doseUnita,
    });
  }, [superficieHa, capacitaBotteLitri, volumeAcquaLHa, doseValore, doseUnita]);

  const { mostraToast } = useToast();
  const [copiato, setCopiato] = useState(false);

  const prodottoSelezionato = useMemo(() => {
    return prodotti.find((p) => p.id === prodottoId);
  }, [prodotti, prodottoId]);

  const terrenoSelezionato = useMemo(() => {
    return terreni.find((t) => t.id === terrenoId);
  }, [terreni, terrenoId]);

  const handleCopiaRicetta = async () => {
    const nomeProd = prodottoSelezionato ? prodottoSelezionato.nome : 'Formulato';
    let testo = `📋 PREPARAZIONE BOTTE - ${terrenoSelezionato?.nome || 'Trattamento'}\n`;
    testo += `Superficie: ${superficieHa.toFixed(2)} ha · Volume: ${volumeAcquaLHa} L/ha\n`;
    testo += `Acqua totale: ${calcolo.acquaTotaleLitri} L · Prodotto totale: ${calcolo.quantitaTotaleProdotto} ${calcolo.unitaTotale}\n\n`;
    if (calcolo.numeroBottiPiene > 0) {
      testo += `🚜 ${calcolo.numeroBottiPiene} BOTTE/I PIENA/E (${capacitaBotteLitri} L):\n`;
      testo += `➜ Versa ${calcolo.dosePerBottePiena} ${calcolo.unitaDoseSingola} di ${nomeProd}\n\n`;
    }
    if (calcolo.dosePerBotteParziale > 0) {
      testo += `${calcolo.numeroBottiPiene > 0 ? '⚠️ ULTIMA BOTTE PARZIALE' : '🚜 BOTTE UNICA'} (${calcolo.litriBotteParziale} L acqua):\n`;
      testo += `➜ Versa ${calcolo.dosePerBotteParziale} ${calcolo.unitaDoseSingola} di ${nomeProd}\n`;
    }
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(testo);
      } else {
        throw new Error('Clipboard API non disponibile');
      }
    } catch {
      const ta = document.createElement('textarea');
      ta.value = testo;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand('copy');
      } catch {
        mostraToast({ messaggio: 'Copia automatica non supportata in questo browser', tipo: 'warning' });
        document.body.removeChild(ta);
        return;
      }
      document.body.removeChild(ta);
    }
    setCopiato(true);
    mostraToast({ messaggio: 'Istruzioni botte copiate negli appunti (pronte per WhatsApp)', tipo: 'success' });
    setTimeout(() => setCopiato(false), 2500);
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Calcolatore Botte e Preparazione Miscela"
      maxWidth="lg"
    >
      <div className="space-y-4">
        {/* Banner descrittivo */}
        <div className="p-3 bg-stone-50 border border-stone-200 rounded-xl flex items-center gap-2.5 text-xs text-stone-700">
          <Calculator className="w-5 h-5 text-[#244235] shrink-0" />
          <span>
            Calcola la dose corretta di formulato da versare nell'atomizzatore o botte rispettando il volume per ettaro e le concentrazioni di etichetta.
          </span>
        </div>

        {/* Input principali */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {/* Terreno opzionale */}
          {terreni.length > 0 && (
            <div>
              <label className="text-xs font-semibold text-stone-700 block mb-1">
                Appezzamento di destinazione
              </label>
              <select
                value={terrenoId}
                onChange={(e) => handleCambiaTerreno(e.target.value)}
                className="w-full h-11 px-3 text-xs bg-stone-50 border border-stone-300 rounded-lg focus:bg-white"
              >
                <option value="">Nessuno (valore libero)</option>
                {terreni.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.nome} ({t.superficieHa.toFixed(2)} ha · {t.colturaId})
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Superficie */}
          <div>
            <label className="text-xs font-semibold text-stone-700 block mb-1">
              Superficie effettiva da trattare (ha) *
            </label>
            <input
              type="number"
              step="0.05"
              inputMode="decimal"
              value={superficieHa || ''}
              onChange={(e) => setSuperficieHa(parseFloat(e.target.value) || 0)}
              className="w-full h-11 px-3 text-sm font-bold text-stone-900 bg-white border border-stone-300 rounded-lg tabular-nums focus:ring-1 focus:ring-[#244235]"
            />
          </div>

          {/* Capacità botte con preset veloci */}
          <div>
            <label className="text-xs font-semibold text-stone-700 block mb-1">
              Capacità botte / atomizzatore (Litri) *
            </label>
            <div className="flex gap-2">
              <input
                type="number"
                step="50"
                value={capacitaBotteLitri || ''}
                onChange={(e) => setCapacitaBotteLitri(parseInt(e.target.value) || 0)}
                className="w-full h-11 px-3 text-sm font-bold text-stone-900 bg-white border border-stone-300 rounded-lg tabular-nums"
              />
            </div>
            <div className="flex gap-1.5 mt-1.5 flex-wrap">
              {[200, 400, 500, 600, 1000].map((litri) => (
                <button
                  key={litri}
                  type="button"
                  onClick={() => setCapacitaBotteLitri(litri)}
                  className={`px-2 py-0.5 text-[10px] font-semibold rounded border cursor-pointer transition-colors ${
                    capacitaBotteLitri === litri
                      ? 'bg-[#244235] text-white border-[#244235]'
                      : 'bg-stone-100 text-stone-600 border-stone-200 hover:bg-stone-200'
                  }`}
                >
                  {litri} L
                </button>
              ))}
            </div>
          </div>

          {/* Volume acqua per ettaro con preset */}
          <div>
            <label className="text-xs font-semibold text-stone-700 block mb-1">
              Volume acqua previsto (L/ha) *
            </label>
            <input
              type="number"
              step="50"
              value={volumeAcquaLHa || ''}
              onChange={(e) => setVolumeAcquaLHa(parseInt(e.target.value) || 0)}
              className="w-full h-11 px-3 text-sm font-bold text-stone-900 bg-white border border-stone-300 rounded-lg tabular-nums"
            />
            <div className="flex gap-1.5 mt-1.5 flex-wrap">
              {[300, 400, 600, 800, 1000].map((lha) => (
                <button
                  key={lha}
                  type="button"
                  onClick={() => setVolumeAcquaLHa(lha)}
                  className={`px-2 py-0.5 text-[10px] font-semibold rounded border cursor-pointer transition-colors ${
                    volumeAcquaLHa === lha
                      ? 'bg-[#244235] text-white border-[#244235]'
                      : 'bg-stone-100 text-stone-600 border-stone-200 hover:bg-stone-200'
                  }`}
                >
                  {lha} L/ha
                </button>
              ))}
            </div>
          </div>

          {/* Prodotto dal catalogo */}
          {prodotti.length > 0 && (
            <div>
              <label className="text-xs font-semibold text-stone-700 block mb-1">
                Fitofarmaco (facoltativo)
              </label>
              <select
                value={prodottoId}
                onChange={(e) => handleCambiaProdotto(e.target.value)}
                className="w-full h-11 px-3 text-xs bg-stone-50 border border-stone-300 rounded-lg focus:bg-white"
              >
                <option value="">Prodotto libero o generico</option>
                {prodotti.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nome} ({p.principioAttivo})
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Dose etichetta con selettore unità */}
          <div>
            <label className="text-xs font-semibold text-stone-700 block mb-1">
              Dose d'impiego raccomandata *
            </label>
            <div className="flex gap-1.5">
              <input
                type="number"
                step="0.05"
                value={doseValore || ''}
                onChange={(e) => setDoseValore(parseFloat(e.target.value) || 0)}
                className="w-28 h-11 px-3 text-sm font-bold text-stone-900 bg-white border border-stone-300 rounded-lg tabular-nums"
              />
              <select
                value={doseUnita}
                onChange={(e) => setDoseUnita(e.target.value as any)}
                className="flex-1 h-11 px-2 text-xs bg-stone-50 border border-stone-300 rounded-lg font-semibold"
              >
                <option value="kg/ha">kg per ettaro (kg/ha)</option>
                <option value="L/ha">litri per ettaro (L/ha)</option>
                <option value="g/hl">grammi per ettolitro (g/hl)</option>
                <option value="ml/hl">ml per ettolitro (ml/hl)</option>
              </select>
            </div>
          </div>
        </div>

        {/* RISULTATO: SCHEDA PRATICA E CHIARA PER L'OPERATORE */}
        <div className="bg-[#F7F6F2] border border-[#D8D4C8] border-l-4 border-l-[#244235] rounded-[14px] p-4 sm:p-5 space-y-4 shadow-2xs">
          {/* Intestazione del risultato con badge e copia rapida */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#D8D4C8] pb-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-[10px] bg-[#244235] text-white flex items-center justify-center shrink-0 shadow-2xs">
                <Droplets className="w-5 h-5 text-[#E8CFA8]" />
              </div>
              <div>
                <span className="text-[10px] font-bold text-[#57534E] uppercase tracking-wider block">
                  Piano di preparazione miscela
                </span>
                <div className="font-display text-base sm:text-lg font-semibold text-[#1C1917] leading-tight mt-0.5">
                  {calcolo.bottiTotaliDecimali} Botti totali ({calcolo.acquaTotaleLitri} L complessivi)
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={handleCopiaRicetta}
              className="self-start sm:self-auto inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[9px] text-xs font-semibold bg-white hover:bg-[#244235] hover:text-white text-[#244235] border border-[#BFD5C8] transition-colors cursor-pointer shadow-2xs"
              title="Copia negli appunti le dosi esatte per inviarle su WhatsApp o stamparle"
            >
              {copiato ? <Check className="w-3.5 h-3.5 text-[#244235]" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiato ? 'Copiato!' : 'Copia istruzioni per trattorista'}</span>
            </button>
          </div>

          {/* Schede operative botte piena e parziale */}
          {calcolo.numeroBottiPiene === 0 ? (
            <div className="bg-white rounded-[12px] p-4 border border-[#BFD5C8] shadow-2xs space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#1C1917] flex items-center gap-1.5">
                  <span className="w-5 h-5 rounded-full bg-[#244235] text-white text-[11px] font-bold flex items-center justify-center shrink-0">
                    1
                  </span>
                  <span>Botte Unica Parziale ({calcolo.litriBotteParziale} Litri su {capacitaBotteLitri} L)</span>
                </span>
                <span className="text-[10px] font-semibold text-[#244235] bg-[#E7EFEA] border border-[#BFD5C8] px-2 py-0.5 rounded-full shrink-0">
                  Singolo passaggio
                </span>
              </div>
              <div className="p-3 bg-[#E7EFEA]/65 rounded-[10px] border border-[#BFD5C8] flex items-baseline justify-between">
                <div>
                  <span className="text-[10px] text-[#57534E] font-semibold uppercase block">
                    Dose formulato da versare
                  </span>
                  <div className="text-2xl font-black text-[#244235] tabular-nums tracking-tight">
                    {calcolo.dosePerBotteParziale}{' '}
                    <span className="text-sm font-bold text-[#57534E]">{calcolo.unitaDoseSingola}</span>
                  </div>
                </div>
                <div className="text-right">
                  <span className="text-[10px] text-[#57534E] font-medium block">Acqua da caricare</span>
                  <span className="text-sm font-bold text-[#1C1917] tabular-nums">{calcolo.litriBotteParziale} L</span>
                </div>
              </div>
              <div className="text-[11px] text-[#57534E]">
                La superficie richiede meno di una botte intera: carica esattamente <strong>{calcolo.litriBotteParziale} Litri</strong> d'acqua per mantenere la concentrazione di etichetta.
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {/* 1. Scheda Botte Piena */}
              <div className="bg-white rounded-[12px] p-3.5 border border-[#BFD5C8] shadow-2xs space-y-2.5 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between gap-1 mb-1">
                    <span className="text-xs font-bold text-[#1C1917] flex items-center gap-1.5">
                      <span className="w-5 h-5 rounded-full bg-[#244235] text-white text-[11px] font-bold flex items-center justify-center shrink-0">
                        {calcolo.numeroBottiPiene}
                      </span>
                      <span>Botte Piena ({capacitaBotteLitri} Litri)</span>
                    </span>
                    {calcolo.numeroBottiPiene > 1 && (
                      <span className="text-[10px] font-semibold text-[#244235] bg-[#E7EFEA] border border-[#BFD5C8] px-2 py-0.5 rounded-full shrink-0">
                        Ripeti x{calcolo.numeroBottiPiene} volte
                      </span>
                    )}
                  </div>

                  <div className="p-2.5 bg-[#E7EFEA]/65 rounded-[10px] border border-[#BFD5C8] flex items-baseline justify-between mt-2">
                    <div>
                      <span className="text-[10px] text-[#57534E] font-semibold uppercase block">
                        Dose formulato da versare
                      </span>
                      <div className="text-2xl font-black text-[#244235] tabular-nums tracking-tight">
                        {calcolo.dosePerBottePiena}{' '}
                        <span className="text-sm font-bold text-[#57534E]">{calcolo.unitaDoseSingola}</span>
                      </div>
                    </div>
                    <div className="text-right">
                      <span className="text-[10px] text-[#57534E] font-medium block">Acqua netta</span>
                      <span className="text-xs font-bold text-[#1C1917] tabular-nums">{capacitaBotteLitri} L</span>
                    </div>
                  </div>
                </div>

                <div className="text-[11px] text-[#57534E]">
                  Riempi a metà con acqua, attiva l'agitatore, versa il prodotto e porta a volume.
                </div>
              </div>

              {/* 2. Scheda Botte Parziale o Chiusura */}
              {calcolo.dosePerBotteParziale > 0 ? (
                <div className="bg-white rounded-[12px] p-3.5 border border-[#E8CFA8] shadow-2xs space-y-2.5 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between gap-1 mb-1">
                      <span className="text-xs font-bold text-[#1C1917] flex items-center gap-1.5">
                        <span className="w-5 h-5 rounded-full bg-[#C98B3C] text-[#1C1917] text-[11px] font-bold flex items-center justify-center shrink-0">
                          !
                        </span>
                        <span>Ultima Botte di Chiusura</span>
                      </span>
                      <span className="text-[10px] font-semibold text-[#7C5018] bg-[#FAF2E6] border border-[#E8CFA8] px-2 py-0.5 rounded-full shrink-0">
                        Botte Parziale
                      </span>
                    </div>

                    <div className="p-2.5 bg-[#FAF2E6]/80 rounded-[10px] border border-[#E8CFA8] flex items-baseline justify-between mt-2">
                      <div>
                        <span className="text-[10px] text-[#57534E] font-semibold uppercase block">
                          Dose ridotta di chiusura
                        </span>
                        <div className="text-2xl font-black text-[#7C5018] tabular-nums tracking-tight">
                          {calcolo.dosePerBotteParziale}{' '}
                          <span className="text-sm font-bold text-[#57534E]">{calcolo.unitaDoseSingola}</span>
                        </div>
                      </div>
                      <div className="text-right">
                        <span className="text-[10px] text-[#57534E] font-medium block">Acqua da caricare</span>
                        <span className="text-xs font-bold text-[#7C5018] tabular-nums">{calcolo.litriBotteParziale} L</span>
                      </div>
                    </div>
                  </div>

                  <div className="text-[11px] text-[#7C5018] font-medium">
                    Caricare soltanto <strong>{calcolo.litriBotteParziale} Litri</strong> d'acqua per non diluire eccessivamente la miscela.
                  </div>
                </div>
              ) : (
                <div className="bg-white rounded-[12px] p-3.5 border border-[#D8D4C8] shadow-2xs flex flex-col justify-center items-center text-center">
                  <div className="w-8 h-8 rounded-full bg-[#E7EFEA] text-[#244235] flex items-center justify-center mb-1.5">
                    <Check className="w-4 h-4 stroke-[2.5]" />
                  </div>
                  <div className="text-xs font-bold text-[#1C1917]">Nessun residuo parziale</div>
                  <div className="text-[11px] text-[#57534E] mt-0.5 max-w-xs">
                    Il cantiere si chiude esattamente con {calcolo.numeroBottiPiene} {calcolo.numeroBottiPiene === 1 ? 'botte piena' : 'botti piene'}.
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Totali complessivi da prelevare e pesare */}
          <div className="p-3 bg-white rounded-[12px] border border-[#D8D4C8] space-y-1.5 shadow-2xs">
            <span className="text-[10px] font-bold text-[#57534E] uppercase tracking-wider block">
              Totali complessivi dell'intervento
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
              <div className="p-2 bg-[#F7F6F2] rounded-lg">
                <span className="text-[10px] text-[#57534E] block">Prodotto complessivo</span>
                <span className="text-sm font-extrabold text-[#244235] tabular-nums block">
                  {calcolo.quantitaTotaleProdotto} {calcolo.unitaTotale}
                </span>
                {prodottoSelezionato && (
                  <span className="text-[10px] text-stone-600 truncate block mt-0.5">
                    {prodottoSelezionato.nome}
                  </span>
                )}
              </div>

              <div className="p-2 bg-stone-50 rounded-lg">
                <span className="text-[10px] text-stone-500 block">Acqua complessiva</span>
                <span className="text-sm font-extrabold text-stone-900 tabular-nums block">
                  {calcolo.acquaTotaleLitri} Litri
                </span>
                <span className="text-[10px] text-stone-500 block mt-0.5">
                  {(calcolo.acquaTotaleLitri / 100).toFixed(1)} ettolitri (hl)
                </span>
              </div>

              <div className="p-2 bg-stone-50 rounded-lg">
                <span className="text-[10px] text-stone-500 block">Superficie coperta</span>
                <span className="text-sm font-extrabold text-stone-900 tabular-nums block">
                  {superficieHa.toFixed(2)} ha
                </span>
                <span className="text-[10px] text-stone-500 block mt-0.5">
                  a {volumeAcquaLHa} L/ha
                </span>
              </div>

              <div className="p-2 bg-stone-50 rounded-lg">
                <span className="text-[10px] text-stone-500 block">Dose etichetta</span>
                <span className="text-sm font-extrabold text-stone-900 tabular-nums block">
                  {doseValore} {doseUnita}
                </span>
                <span className="text-[10px] text-stone-500 block mt-0.5">
                  su {capacitaBotteLitri} L botte
                </span>
              </div>
            </div>
          </div>

          {/* Avviso sicurezza rame / zolfo */}
          {prodottoSelezionato && prodottoSelezionato.percentualeRameMetallo && prodottoSelezionato.percentualeRameMetallo > 0 && (
            <div className="flex items-center gap-2.5 text-xs text-[#7C5018] bg-[#FAF2E6] border border-[#E8CFA8] rounded-xl p-3">
              <AlertTriangle className="w-4 h-4 text-[#9E6822] shrink-0" />
              <span>
                Questo formulato contiene il <strong>{prodottoSelezionato.percentualeRameMetallo}% di rame metallo</strong>. 
                Apporterai circa <strong>{((calcolo.quantitaTotaleProdotto * (prodottoSelezionato.percentualeRameMetallo / 100)) / Math.max(0.01, superficieHa)).toFixed(2)} kg/ha</strong> di rame metallo (limite normativo annuale UE: 4 kg/ha).
              </span>
            </div>
          )}
        </div>

        {/* Nota di esclusione responsabilità */}
        <div className="p-2.5 bg-stone-100 border border-stone-200 rounded-lg text-[11px] text-stone-600 leading-relaxed">
          <strong>Avviso legale & responsabilità:</strong> I calcoli di dosaggio sono puramente matematici e indicativi per la preparazione della miscela e <strong>non costituiscono raccomandazione né prescrizione agronomica</strong>. L'applicatore deve sempre attenersi rigorosamente alle dosi autorizzate riportate sull'etichetta ministeriale del prodotto impiegato.
        </div>

        <div className="flex justify-end pt-2 border-t border-stone-200">
          <button
            type="button"
            onClick={onClose}
            className="h-11 px-5 rounded-lg bg-[#244235] hover:bg-[#1B3328] text-white text-xs font-bold cursor-pointer"
          >
            Chiudi calcolatore
          </button>
        </div>
      </div>
    </Modal>
  );
};
