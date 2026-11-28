// SPDX-License-Identifier: AGPL-3.0-or-later
import { describe, it, expect } from 'vitest';
import { generaIcs } from '../notifications/calendario';
import { getRomeDateAndHourIso } from '../domain/meteoAgronomico';

describe('calendarioAndMeteo', () => {
  it('genera file iCalendar (.ics RFC 5545) ben formato con allarme e CRLF', () => {
    const ics = generaIcs({
      titolo: 'Trattamento Poltiglia su Vigna Alta',
      descrizione: 'Dose: 2,5 kg/ha\nAttenzione vento',
      data: '2026-05-28',
      oraInizio: '07:30',
      durataMinuti: 90,
      luogo: 'Vigna Alta',
    });

    const lines = ics.split('\r\n');
    expect(lines[0]).toBe('BEGIN:VCALENDAR');
    expect(lines[lines.length - 1]).toBe('END:VCALENDAR');
    expect(ics).toContain('BEGIN:VEVENT');
    expect(ics).toContain('SUMMARY:Trattamento Poltiglia su Vigna Alta');
    expect(ics).toContain('DESCRIPTION:Dose: 2,5 kg/ha\\nAttenzione vento');
    expect(ics).toContain('LOCATION:Vigna Alta');
    expect(ics).toContain('BEGIN:VALARM');
    expect(ics).toContain('TRIGGER:-P1D');

    const dtStartLine = lines.find((l) => l.startsWith('DTSTART:'));
    const dtEndLine = lines.find((l) => l.startsWith('DTEND:'));
    expect(dtStartLine).toBeDefined();
    expect(dtEndLine).toBeDefined();
    expect(dtStartLine!).not.toBe(dtEndLine!);
  });

  it('formatta data e ora Europe/Rome gestendo correttamente CET (+1) e CEST (+2)', () => {
    // Inverno (CET = UTC+1): 23:30 UTC del 15 gennaio -> 00:30 del 16 gennaio a Roma
    const inverno = getRomeDateAndHourIso(new Date('2026-01-15T23:30:00Z'));
    expect(inverno.oggiRome).toBe('2026-01-16');
    expect(inverno.adessoHourRome).toBe('2026-01-16T00');

    // Estate (CEST = UTC+2): 22:15 UTC del 15 luglio -> 00:15 del 16 luglio a Roma
    const estate = getRomeDateAndHourIso(new Date('2026-07-15T22:15:00Z'));
    expect(estate.oggiRome).toBe('2026-07-16');
    expect(estate.adessoHourRome).toBe('2026-07-16T00');
  });
});
