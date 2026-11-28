// SPDX-License-Identifier: AGPL-3.0-or-later
import { VocePrezziario, ModalitaCalcoloPrezziario } from '../../domain/types';

interface VocePrezziarioRaw {
  coltura: string;
  attivita: string;
  strumento: string;
  modalitaCalcolo: ModalitaCalcoloPrezziario;
  importoGg: number;
  importoMezza?: number;
  importoHa?: number;
  minimoUscita?: number;
}

const VOCI_RAW: VocePrezziarioRaw[] = [
  // ==================== VIGNETO ====================
  // Lavorazioni a superficie / ettaro
  { coltura: 'vigneto', attivita: 'aratura', strumento: 'aratro', modalitaCalcolo: 'per_ettaro', importoGg: 150, importoHa: 90, minimoUscita: 100 },
  { coltura: 'vigneto', attivita: 'erpicatura', strumento: 'erpice', modalitaCalcolo: 'per_ettaro', importoGg: 130, importoHa: 70, minimoUscita: 90 },
  { coltura: 'vigneto', attivita: 'fresatura', strumento: 'fresatrice', modalitaCalcolo: 'per_ettaro', importoGg: 130, importoHa: 70, minimoUscita: 90 },
  { coltura: 'vigneto', attivita: 'trinciatura', strumento: 'trincia', modalitaCalcolo: 'per_ettaro', importoGg: 140, importoHa: 75, minimoUscita: 90 },
  { coltura: 'vigneto', attivita: 'taglio_erba', strumento: 'trincia', modalitaCalcolo: 'per_ettaro', importoGg: 110, importoHa: 50, minimoUscita: 80 },
  { coltura: 'vigneto', attivita: 'trattamento_fitosanitario', strumento: 'atomizzatore', modalitaCalcolo: 'per_ettaro', importoGg: 180, importoHa: 55, minimoUscita: 100 },
  { coltura: 'vigneto', attivita: 'diserbo', strumento: 'barra_diserbante', modalitaCalcolo: 'per_ettaro', importoGg: 150, importoHa: 45, minimoUscita: 90 },
  { coltura: 'vigneto', attivita: 'semina', strumento: 'seminatrice', modalitaCalcolo: 'per_ettaro', importoGg: 120, importoHa: 60, minimoUscita: 80 },

  // Lavorazioni a persona (giornata e mezza giornata)
  { coltura: 'vigneto', attivita: 'potatura_secca', strumento: 'manuale', modalitaCalcolo: 'per_persona', importoGg: 110, importoMezza: 65 },
  { coltura: 'vigneto', attivita: 'potatura_secca', strumento: 'cesoie_elettriche', modalitaCalcolo: 'per_persona', importoGg: 135, importoMezza: 80 },
  { coltura: 'vigneto', attivita: 'potatura_verde', strumento: 'manuale', modalitaCalcolo: 'per_persona', importoGg: 100, importoMezza: 60 },
  { coltura: 'vigneto', attivita: 'legatura', strumento: 'legatrice', modalitaCalcolo: 'per_persona', importoGg: 115, importoMezza: 70 },
  { coltura: 'vigneto', attivita: 'taglio_tralci', strumento: 'manuale', modalitaCalcolo: 'per_persona', importoGg: 100, importoMezza: 60 },
  { coltura: 'vigneto', attivita: 'raccolta_tralci', strumento: 'manuale', modalitaCalcolo: 'per_persona', importoGg: 95, importoMezza: 55 },
  { coltura: 'vigneto', attivita: 'piantatura_viti', strumento: 'manuale', modalitaCalcolo: 'per_persona', importoGg: 110, importoMezza: 65 },
  { coltura: 'vigneto', attivita: 'raccolta_uva', strumento: 'manuale', modalitaCalcolo: 'per_persona', importoGg: 105, importoMezza: 65 },
  { coltura: 'vigneto', attivita: 'trattamento_fitosanitario', strumento: 'pompa_a_zaino', modalitaCalcolo: 'per_persona', importoGg: 105, importoMezza: 65 },

  // Cantieri macchina + operatore
  { coltura: 'vigneto', attivita: 'trasporto', strumento: 'trattore', modalitaCalcolo: 'per_cantiere', importoGg: 140, importoMezza: 85 },
  { coltura: 'vigneto', attivita: 'impianto_pali', strumento: 'trattore', modalitaCalcolo: 'per_cantiere', importoGg: 160, importoMezza: 95 },
  { coltura: 'vigneto', attivita: 'impianto_idrico', strumento: 'scavatrice', modalitaCalcolo: 'per_cantiere', importoGg: 200, importoMezza: 120 },

  // ==================== ULIVETO ====================
  { coltura: 'uliveto', attivita: 'aratura', strumento: 'aratro', modalitaCalcolo: 'per_ettaro', importoGg: 150, importoHa: 90, minimoUscita: 100 },
  { coltura: 'uliveto', attivita: 'trinciatura', strumento: 'trincia', modalitaCalcolo: 'per_ettaro', importoGg: 140, importoHa: 75, minimoUscita: 90 },
  { coltura: 'uliveto', attivita: 'taglio_erba', strumento: 'trincia', modalitaCalcolo: 'per_ettaro', importoGg: 110, importoHa: 50, minimoUscita: 80 },
  { coltura: 'uliveto', attivita: 'trattamento_fitosanitario', strumento: 'atomizzatore', modalitaCalcolo: 'per_ettaro', importoGg: 180, importoHa: 55, minimoUscita: 100 },
  { coltura: 'uliveto', attivita: 'concimazione', strumento: 'trattore', modalitaCalcolo: 'per_ettaro', importoGg: 140, importoHa: 50, minimoUscita: 80 },

  { coltura: 'uliveto', attivita: 'potatura_ulivo', strumento: 'manuale', modalitaCalcolo: 'per_persona', importoGg: 115, importoMezza: 70 },
  { coltura: 'uliveto', attivita: 'potatura_ulivo', strumento: 'cesoie_elettriche', modalitaCalcolo: 'per_persona', importoGg: 135, importoMezza: 80 },
  { coltura: 'uliveto', attivita: 'potatura_ulivo', strumento: 'motosega', modalitaCalcolo: 'per_persona', importoGg: 145, importoMezza: 90 },
  { coltura: 'uliveto', attivita: 'raccolta_olive', strumento: 'manuale', modalitaCalcolo: 'per_persona', importoGg: 105, importoMezza: 65 },
  { coltura: 'uliveto', attivita: 'raccolta_olive', strumento: 'abbacchiatore', modalitaCalcolo: 'per_persona', importoGg: 135, importoMezza: 80 },
  { coltura: 'uliveto', attivita: 'raccolta_olive', strumento: 'carro_raccolta', modalitaCalcolo: 'per_cantiere', importoGg: 220, importoMezza: 130 },

  // ==================== FRUTTETO / AGRUMETO / GUSCIO ====================
  { coltura: 'frutteto', attivita: 'potatura_frutteto', strumento: 'manuale', modalitaCalcolo: 'per_persona', importoGg: 115, importoMezza: 70 },
  { coltura: 'frutteto', attivita: 'potatura_frutteto', strumento: 'cesoie_elettriche', modalitaCalcolo: 'per_persona', importoGg: 135, importoMezza: 80 },
  { coltura: 'frutteto', attivita: 'diradamento_frutti', strumento: 'manuale', modalitaCalcolo: 'per_persona', importoGg: 105, importoMezza: 65 },
  { coltura: 'frutteto', attivita: 'raccolta_frutta', strumento: 'manuale', modalitaCalcolo: 'per_persona', importoGg: 105, importoMezza: 65 },
  { coltura: 'frutteto', attivita: 'gestione_reti_antigrandine', strumento: 'manuale', modalitaCalcolo: 'per_persona', importoGg: 120, importoMezza: 70 },
  { coltura: 'frutteto', attivita: 'trattamento_fitosanitario', strumento: 'atomizzatore', modalitaCalcolo: 'per_ettaro', importoGg: 185, importoHa: 60, minimoUscita: 100 },
  { coltura: 'frutteto', attivita: 'trinciatura', strumento: 'trincia', modalitaCalcolo: 'per_ettaro', importoGg: 140, importoHa: 75, minimoUscita: 90 },
  { coltura: 'agrumeto', attivita: 'potatura_frutteto', strumento: 'cesoie_elettriche', modalitaCalcolo: 'per_persona', importoGg: 135, importoMezza: 80 },
  { coltura: 'agrumeto', attivita: 'raccolta_frutta', strumento: 'manuale', modalitaCalcolo: 'per_persona', importoGg: 105, importoMezza: 65 },
  { coltura: 'agrumeto', attivita: 'trattamento_fitosanitario', strumento: 'atomizzatore', modalitaCalcolo: 'per_ettaro', importoGg: 190, importoHa: 65, minimoUscita: 100 },
  { coltura: 'frutta_guscio', attivita: 'potatura_frutteto', strumento: 'motosega', modalitaCalcolo: 'per_persona', importoGg: 140, importoMezza: 85 },
  { coltura: 'frutta_guscio', attivita: 'trinciatura', strumento: 'trincia', modalitaCalcolo: 'per_ettaro', importoGg: 140, importoHa: 75, minimoUscita: 90 },

  // ==================== GENERALE / TRASVERSALE (*) ====================
  { coltura: '*', attivita: 'decespugliamento', strumento: 'decespugliatore', modalitaCalcolo: 'per_persona', importoGg: 110, importoMezza: 65 },
  { coltura: '*', attivita: 'manutenzione_verde', strumento: 'manuale', modalitaCalcolo: 'per_persona', importoGg: 95, importoMezza: 60 },
  { coltura: '*', attivita: 'pulizia_fossi', strumento: 'decespugliatore', modalitaCalcolo: 'per_persona', importoGg: 115, importoMezza: 70 },
  { coltura: '*', attivita: 'trasporto', strumento: 'trattore', modalitaCalcolo: 'per_cantiere', importoGg: 140, importoMezza: 85 },
];

export const SEED_PREZZIARIO: VocePrezziario[] = VOCI_RAW.map((r) => {
  const seedId = `prez_${r.coltura}_${r.attivita}_${r.strumento}`;
  return {
    id: seedId,
    seedId,
    attivitaId: r.attivita,
    colturaId: r.coltura,
    strumentoId: r.strumento,
    modalitaCalcolo: r.modalitaCalcolo,
    importoGiornata: r.importoGg,
    importoMezzaGiornata: r.importoMezza ?? Math.round(r.importoGg * 0.6),
    importoPerEttaro: r.importoHa ?? 0,
    minimoUscitaEuro: r.minimoUscita ?? 0,
    validaDal: '2025-01-01',
    validaAl: null,
    versioneSeed: 2,
    isSistema: true,
    modificataDallUtente: false,
  };
});
