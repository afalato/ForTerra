import { Trattamento } from '../domain/types';

export interface EventoCalendario {
  titolo: string;
  descrizione: string;
  data: string; // YYYY-MM-DD
  oraInizio?: string; // HH:MM, default 08:00
  durataMinuti?: number; // default 60
  luogo?: string;
  url?: string;
}

/**
 * Genera il contenuto in formato standard iCalendar (.ics - RFC 5545)
 */
export function generaIcs(evento: EventoCalendario): string {
  const {
    titolo,
    descrizione,
    data,
    oraInizio = '08:00',
    durataMinuti = 60,
    luogo = '',
  } = evento;

  const [anno, mese, giorno] = data.split('-').map(Number);
  const [ore, minuti] = (oraInizio || '08:00').split(':').map(Number);

  const oraValida = Number.isFinite(ore) ? ore : 8;
  const minutiValidi = Number.isFinite(minuti) ? minuti : 0;

  const dtStart = new Date(anno, (mese || 1) - 1, giorno || 1, oraValida, minutiValidi, 0);
  const dtEnd = new Date(dtStart.getTime() + durataMinuti * 60 * 1000);

  const formatIcsDate = (d: Date): string => {
    return d.toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
  };

  const dtStamp = formatIcsDate(new Date());
  const startStr = formatIcsDate(dtStart);
  const endStr = formatIcsDate(dtEnd);
  const uid = `forterra_${Date.now()}_${Math.random().toString(36).substring(2, 9)}@forterra.local`;

  const cleanSummary = (titolo || 'Trattamento Agricolo').replace(/[\n\r]/g, ' ');
  const cleanDesc = (descrizione || '').replace(/\r\n/g, '\n').replace(/\n/g, '\\n');
  const cleanLoc = (luogo || '').replace(/[\n\r]/g, ' ');

  const icsLines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//ForTerra//Gestione Agricola//IT',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTAMP:${dtStamp}`,
    `DTSTART:${startStr}`,
    `DTEND:${endStr}`,
    `SUMMARY:${cleanSummary}`,
    `DESCRIPTION:${cleanDesc}`,
    cleanLoc ? `LOCATION:${cleanLoc}` : '',
    'STATUS:CONFIRMED',
    'BEGIN:VALARM',
    'TRIGGER:-P1D',
    'ACTION:DISPLAY',
    'DESCRIPTION:Promemoria trattamento',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR'
  ].filter(Boolean);

  return icsLines.join('\r\n');
}

/**
 * Scarica / apre l'evento iCal direttamente nel browser
 */
export function scaricaEventoCalendario(evento: EventoCalendario): void {
  const icsContent = generaIcs(evento);
  const blob = new Blob([icsContent], { type: 'text/calendar;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  
  const link = document.createElement('a');
  link.href = url;
  const fileName = `trattamento_${evento.data}.ics`;
  link.setAttribute('download', fileName);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function esportaIcsTrattamento(
  trattamento: Trattamento,
  terrenoNome: string,
  prodottoNome: string
): void {
  const data = trattamento.prossimoData || trattamento.dataFatto;
  scaricaEventoCalendario({
    titolo: `Trattamento: ${prodottoNome} su ${terrenoNome}`,
    descrizione: `Dose: ${trattamento.dose || '-'}\nNote: ${trattamento.note || 'Nessuna'}`,
    data,
    luogo: terrenoNome,
    oraInizio: trattamento.oraInizio || '07:30'
  });
}
