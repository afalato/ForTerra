// SPDX-License-Identifier: AGPL-3.0-or-later
import { Strumento } from '../../domain/types';

export const SEED_STRUMENTI: Strumento[] = [
  // Attrezzi manuali
  { id: 'manuale', seedId: 'manuale', nome: 'Manuale / A mano', categoria: 'manuale', versioneSeed: 3, isSistema: true, modificataDallUtente: false },
  { id: 'forbici_manuali', seedId: 'forbici_manuali', nome: 'Forbici manuali', categoria: 'manuale', versioneSeed: 3, isSistema: true, modificataDallUtente: false },
  { id: 'zappa', seedId: 'zappa', nome: 'Zappa', categoria: 'manuale', versioneSeed: 3, isSistema: true, modificataDallUtente: false },
  { id: 'piccone', seedId: 'piccone', nome: 'Piccone', categoria: 'manuale', versioneSeed: 3, isSistema: true, modificataDallUtente: false },
  { id: 'rastrello', seedId: 'rastrello', nome: 'Rastrello', categoria: 'manuale', versioneSeed: 3, isSistema: true, modificataDallUtente: false },
  { id: 'vanga', seedId: 'vanga', nome: 'Vanga', categoria: 'manuale', versioneSeed: 3, isSistema: true, modificataDallUtente: false },
  { id: 'trapano_punteruoli', seedId: 'trapano_punteruoli', nome: 'Trapano / Punteruoli', categoria: 'manuale', versioneSeed: 3, isSistema: true, modificataDallUtente: false },
  { id: 'pompa_a_zaino', seedId: 'pompa_a_zaino', nome: 'Pompa a zaino', categoria: 'manuale', versioneSeed: 3, isSistema: true, modificataDallUtente: false },
  { id: 'altro_manuale', seedId: 'altro_manuale', nome: 'Altro attrezzo manuale', categoria: 'manuale', versioneSeed: 3, isSistema: true, modificataDallUtente: false },

  // Attrezzi elettrici / a motore portatili
  { id: 'cesoie_elettriche', seedId: 'cesoie_elettriche', nome: 'Cesoie elettriche', categoria: 'elettrico', versioneSeed: 3, isSistema: true, modificataDallUtente: false },
  { id: 'legatrice', seedId: 'legatrice', nome: 'Legatrice elettrica', categoria: 'elettrico', versioneSeed: 3, isSistema: true, modificataDallUtente: false },
  { id: 'motosega', seedId: 'motosega', nome: 'Motosega', categoria: 'elettrico', versioneSeed: 3, isSistema: true, modificataDallUtente: false, consumoLitriGiornata: 4 },
  { id: 'decespugliatore', seedId: 'decespugliatore', nome: 'Decespugliatore', categoria: 'elettrico', versioneSeed: 3, isSistema: true, modificataDallUtente: false, consumoLitriGiornata: 4 },
  { id: 'soffiatore', seedId: 'soffiatore', nome: 'Soffiatore', categoria: 'elettrico', versioneSeed: 3, isSistema: true, modificataDallUtente: false, consumoLitriGiornata: 3 },
  { id: 'rasaerba', seedId: 'rasaerba', nome: 'Rasaerba', categoria: 'elettrico', versioneSeed: 3, isSistema: true, modificataDallUtente: false, consumoLitriGiornata: 5, consumoLitriHa: 10 },
  { id: 'tagliaerba_elicoidale', seedId: 'tagliaerba_elicoidale', nome: 'Tagliaerba elicoidale', categoria: 'elettrico', versioneSeed: 3, isSistema: true, modificataDallUtente: false, consumoLitriGiornata: 5 },
  { id: 'pompa_a_motore', seedId: 'pompa_a_motore', nome: 'Pompa a motore', categoria: 'elettrico', versioneSeed: 3, isSistema: true, modificataDallUtente: false, consumoLitriGiornata: 4 },
  { id: 'abbacchiatore', seedId: 'abbacchiatore', nome: 'Abbacchiatore', categoria: 'elettrico', versioneSeed: 3, isSistema: true, modificataDallUtente: false, consumoLitriGiornata: 3 },

  // Macchine operatrici e trattori (mezzi)
  { id: 'trattore', seedId: 'trattore', nome: 'Trattore', categoria: 'mezzo', versioneSeed: 3, isSistema: true, modificataDallUtente: false, consumoLitriGiornata: 30, consumoLitriHa: 20 },
  { id: 'motocoltivatore', seedId: 'motocoltivatore', nome: 'Motocoltivatore', categoria: 'mezzo', versioneSeed: 3, isSistema: true, modificataDallUtente: false, consumoLitriGiornata: 10, consumoLitriHa: 12 },
  { id: 'motozappa', seedId: 'motozappa', nome: 'Motozappa', categoria: 'mezzo', versioneSeed: 3, isSistema: true, modificataDallUtente: false, consumoLitriGiornata: 8, consumoLitriHa: 10 },
  { id: 'trincia', seedId: 'trincia', nome: 'Trincia', categoria: 'mezzo', versioneSeed: 3, isSistema: true, modificataDallUtente: false, consumoLitriGiornata: 35, consumoLitriHa: 20 },
  { id: 'aratro', seedId: 'aratro', nome: 'Aratro', categoria: 'mezzo', versioneSeed: 3, isSistema: true, modificataDallUtente: false, consumoLitriGiornata: 50, consumoLitriHa: 45 },
  { id: 'aratro_versoio', seedId: 'aratro_versoio', nome: 'Aratro a versoio', categoria: 'mezzo', versioneSeed: 3, isSistema: true, modificataDallUtente: false, consumoLitriGiornata: 55, consumoLitriHa: 50 },
  { id: 'erpice', seedId: 'erpice', nome: 'Erpice', categoria: 'mezzo', versioneSeed: 3, isSistema: true, modificataDallUtente: false, consumoLitriGiornata: 30, consumoLitriHa: 16 },
  { id: 'fresatrice', seedId: 'fresatrice', nome: 'Fresatrice', categoria: 'mezzo', versioneSeed: 3, isSistema: true, modificataDallUtente: false, consumoLitriGiornata: 35, consumoLitriHa: 22 },
  { id: 'rullo', seedId: 'rullo', nome: 'Rullo', categoria: 'mezzo', versioneSeed: 3, isSistema: true, modificataDallUtente: false, consumoLitriGiornata: 20, consumoLitriHa: 12 },
  { id: 'atomizzatore', seedId: 'atomizzatore', nome: 'Atomizzatore', categoria: 'mezzo', versioneSeed: 3, isSistema: true, modificataDallUtente: false, consumoLitriGiornata: 25, consumoLitriHa: 12 },
  { id: 'irroratrice', seedId: 'irroratrice', nome: 'Irroratrice', categoria: 'mezzo', versioneSeed: 3, isSistema: true, modificataDallUtente: false, consumoLitriGiornata: 25, consumoLitriHa: 12 },
  { id: 'barra_diserbante', seedId: 'barra_diserbante', nome: 'Barra diserbante', categoria: 'mezzo', versioneSeed: 3, isSistema: true, modificataDallUtente: false, consumoLitriGiornata: 20, consumoLitriHa: 10 },
  { id: 'carro_raccolta', seedId: 'carro_raccolta', nome: 'Carro raccolta', categoria: 'mezzo', versioneSeed: 3, isSistema: true, modificataDallUtente: false, consumoLitriGiornata: 20, consumoLitriHa: 8 },
  { id: 'rimorchio', seedId: 'rimorchio', nome: 'Rimorchio', categoria: 'mezzo', versioneSeed: 3, isSistema: true, modificataDallUtente: false, consumoLitriGiornata: 20, consumoLitriHa: 8 },
  { id: 'sollevatore', seedId: 'sollevatore', nome: 'Sollevatore', categoria: 'mezzo', versioneSeed: 3, isSistema: true, modificataDallUtente: false, consumoLitriGiornata: 22, consumoLitriHa: 10 },
  { id: 'scavatrice', seedId: 'scavatrice', nome: 'Scavatrice / Miniescavatore', categoria: 'mezzo', versioneSeed: 3, isSistema: true, modificataDallUtente: false, consumoLitriGiornata: 40 },
  { id: 'trivella', seedId: 'trivella', nome: 'Trivella meccanica', categoria: 'mezzo', versioneSeed: 3, isSistema: true, modificataDallUtente: false, consumoLitriGiornata: 25 },
  { id: 'seminatrice', seedId: 'seminatrice', nome: 'Seminatrice', categoria: 'mezzo', versioneSeed: 3, isSistema: true, modificataDallUtente: false, consumoLitriGiornata: 25, consumoLitriHa: 14 },
  { id: 'altro_mezzo', seedId: 'altro_mezzo', nome: 'Altro mezzo', categoria: 'mezzo', versioneSeed: 3, isSistema: true, modificataDallUtente: false, consumoLitriGiornata: 25, consumoLitriHa: 15 },
];
