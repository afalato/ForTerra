// SPDX-License-Identifier: AGPL-3.0-or-later
import { Impostazione } from '../../domain/types';

export const SEED_IMPOSTAZIONI: Impostazione[] = [
  { chiave: 'oreGiornata', valore: 8, isSistema: true, modificataDallUtente: false },
  { chiave: 'valuta', valore: '€', isSistema: true, modificataDallUtente: false },
  { chiave: 'unitaRaccolto', valore: 'q', isSistema: true, modificataDallUtente: false },
  { chiave: 'unitaSuperficie', valore: 'ha', isSistema: true, modificataDallUtente: false },
  { chiave: 'notificheTrattamenti', valore: true, isSistema: true, modificataDallUtente: false },
  { chiave: 'giorniAnticipoNotifica', valore: 1, isSistema: true, modificataDallUtente: false },
  { chiave: 'oraNotifica', valore: '08:00', isSistema: true, modificataDallUtente: false },
  { chiave: 'nomeAzienda', valore: 'Azienda Agricola', isSistema: true, modificataDallUtente: false },
  { chiave: 'indirizzoAzienda', valore: '', isSistema: true, modificataDallUtente: false },
  { chiave: 'pIvaAzienda', valore: '', isSistema: true, modificataDallUtente: false },
  { chiave: 'onboardingCompletato', valore: false, isSistema: true, modificataDallUtente: false },
  { chiave: 'haDatiDemo', valore: false, isSistema: true, modificataDallUtente: false },
  { chiave: 'prezzoCarburanteAgricoloEuroLitro', valore: 1.0, isSistema: true, modificataDallUtente: false },
];
