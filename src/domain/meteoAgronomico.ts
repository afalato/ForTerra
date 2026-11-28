// SPDX-License-Identifier: AGPL-3.0-or-later
import { Terreno } from './types';
import { getMeteoCache, salvaMeteoCache } from '../db/queries';

/**
 * Restituisce data (`YYYY-MM-DD`) e data+ora (`YYYY-MM-DDTHH`) nel fuso Europe/Rome,
 * allineati alle serie orarie e giornaliere Open-Meteo richieste con `timezone=Europe%2FRome`.
 */
export function getRomeDateAndHourIso(now: Date = new Date()): {
  oggiRome: string;
  adessoHourRome: string;
} {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Europe/Rome',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(now);

    const map = new Map(parts.map((p) => [p.type, p.value]));
    const year = map.get('year') || String(now.getFullYear());
    const month = map.get('month') || String(now.getMonth() + 1).padStart(2, '0');
    const day = map.get('day') || String(now.getDate()).padStart(2, '0');
    let hour = map.get('hour') || String(now.getHours()).padStart(2, '0');
    if (hour === '24') hour = '00';
    const oggiRome = `${year}-${month}-${day}`;
    return {
      oggiRome,
      adessoHourRome: `${oggiRome}T${hour}`,
    };
  } catch {
    const iso = now.toISOString();
    return {
      oggiRome: iso.slice(0, 10),
      adessoHourRome: iso.slice(0, 13),
    };
  }
}

export interface ComuneSearchResult {
  id: number;
  nome: string;
  regione?: string;
  provincia?: string;
  lat: number;
  lng: number;
}

export async function cercaCoordinateComune(query: string): Promise<ComuneSearchResult[]> {
  const q = query.trim();
  if (q.length < 2) return [];

  try {
    const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=6&language=it&format=json`;
    const res = await fetch(url);
    if (!res.ok) return [];
    const data = await res.json();
    if (!data.results || !Array.isArray(data.results)) return [];

    return data.results.map((r: any) => ({
      id: r.id,
      nome: r.name,
      regione: r.admin1,
      provincia: r.admin2,
      lat: r.latitude,
      lng: r.longitude,
    }));
  } catch (err) {
    console.warn('Geocoding Open-Meteo non raggiungibile (offline):', err);
    return [];
  }
}

export interface PrevisioneOrariaItem {
  ora: string;             // es. "08:00"
  dataOraIso: string;
  temp: number;
  ventoKmH: number;
  pioggiaMm: number;
  codiceMeteo: number;
  trattabile: boolean;
  motivoNonTrattabile?: string;
}

export interface DatiMeteoSintetici {
  temperaturaAttuale: number;
  umiditaAttuale: number;
  ventoAttualeKmH: number;
  pioggiaAttualeMm: number;
  pioggiaUltimi7ggMm: number;
  pioggiaDallUltimoTrattamentoMm: number;
  trattabilitaStato: 'ottimale' | 'attenzione' | 'sconsigliato';
  trattabilitaMotivo: string;
  prossimaFinestraUtile: string | null;
  previsioneOraria24h: PrevisioneOrariaItem[];
  previsioneOrariaPerData: Record<string, PrevisioneOrariaItem[]>;
  giorniPrevisione: {
    data: string;
    tempMin: number;
    tempMax: number;
    pioggiaMm: number;
    ventoMaxKmH: number;
    codiceMeteo: number;
  }[];
  aggiornatoIl: string;
  daCache: boolean;
}

export async function getMeteoPerTerreno(
  terreno: Terreno,
  dataUltimoTrattamento?: string | null,
  forzaRefresh: boolean = false
): Promise<DatiMeteoSintetici | null> {
  if (
    typeof terreno.lat !== 'number' ||
    typeof terreno.lng !== 'number' ||
    isNaN(terreno.lat) ||
    isNaN(terreno.lng) ||
    (terreno.lat === 0 && terreno.lng === 0) ||
    terreno.lat < -90 ||
    terreno.lat > 90 ||
    terreno.lng < -180 ||
    terreno.lng > 180
  ) {
    return null;
  }

  const cache = await getMeteoCache(terreno.id);
  const adessoMs = Date.now();
  const treOreMs = 3 * 60 * 60 * 1000;
  const coordinateCombaciano =
    cache &&
    typeof cache.lat === 'number' &&
    typeof cache.lng === 'number' &&
    Math.abs(cache.lat - terreno.lat) < 0.001 &&
    Math.abs(cache.lng - terreno.lng) < 0.001;

  let datiRaw: any = null;
  let daCache = false;
  let aggiornatoIl = new Date().toISOString();

  // Controlla validità cache
  if (!forzaRefresh && cache && coordinateCombaciano && cache.datiRaw && adessoMs - new Date(cache.updatedAt).getTime() < treOreMs) {
    datiRaw = cache.datiRaw;
    aggiornatoIl = cache.updatedAt;
    daCache = true;
  } else {
    // Tenta fetch Open-Meteo
    try {
      const url = `https://api.open-meteo.com/v1/forecast?latitude=${terreno.lat}&longitude=${terreno.lng}&current=temperature_2m,relative_humidity_2m,precipitation,wind_speed_10m,weather_code&hourly=temperature_2m,relative_humidity_2m,precipitation_probability,precipitation,wind_speed_10m,weather_code&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,wind_speed_10m_max&past_days=7&forecast_days=7&timezone=Europe%2FRome`;
      const res = await fetch(url);
      if (res.ok) {
        datiRaw = await res.json();
        aggiornatoIl = new Date().toISOString();
        await salvaMeteoCache({
          terrenoId: terreno.id,
          lat: terreno.lat,
          lng: terreno.lng,
          updatedAt: aggiornatoIl,
          datiRaw,
        });
      } else if (cache?.datiRaw) {
        datiRaw = cache.datiRaw;
        aggiornatoIl = cache.updatedAt;
        daCache = true;
      }
    } catch {
      // Offline in mezzo ai campi: fallback trasparente su cache precedente
      if (cache?.datiRaw) {
        datiRaw = cache.datiRaw;
        aggiornatoIl = cache.updatedAt;
        daCache = true;
      } else {
        return null;
      }
    }
  }

  if (!datiRaw || !datiRaw.current) return null;

  return elaboraMeteoAgronomico(datiRaw, aggiornatoIl, daCache, dataUltimoTrattamento);
}

function elaboraMeteoAgronomico(
  raw: any,
  aggiornatoIl: string,
  daCache: boolean,
  dataUltimoTrattamento?: string | null
): DatiMeteoSintetici {
  const current = raw.current || {};
  const hourly = raw.hourly || {};
  const daily = raw.daily || {};

  const temperaturaAttuale = Math.round(current.temperature_2m ?? 18);
  const umiditaAttuale = Math.round(current.relative_humidity_2m ?? 65);
  const ventoAttualeKmH = Math.round(current.wind_speed_10m ?? 6);
  const pioggiaAttualeMm = Number((current.precipitation ?? 0).toFixed(1));

  // Pioggia ultimi 7 giorni dai dati daily (i primi 7 elementi sono past_days)
  let pioggiaUltimi7ggMm = 0;
  if (Array.isArray(daily.precipitation_sum)) {
    const passati = daily.precipitation_sum.slice(0, 7);
    pioggiaUltimi7ggMm = passati.reduce((s: number, p: number) => s + (p || 0), 0);
  }
  pioggiaUltimi7ggMm = Number(pioggiaUltimi7ggMm.toFixed(1));

  const { oggiRome, adessoHourRome } = getRomeDateAndHourIso();

  // Calcolo pioggia caduta dall'ultimo trattamento
  let pioggiaDallUltimoTrattamentoMm = 0;
  if (dataUltimoTrattamento && Array.isArray(daily.time) && Array.isArray(daily.precipitation_sum)) {
    for (let i = 0; i < daily.time.length; i++) {
      if (daily.time[i] >= dataUltimoTrattamento && daily.time[i] <= oggiRome) {
        pioggiaDallUltimoTrattamentoMm += daily.precipitation_sum[i] || 0;
      }
    }
  }
  pioggiaDallUltimoTrattamentoMm = Number(pioggiaDallUltimoTrattamentoMm.toFixed(1));

  // Valutazione trattabilità immediata
  let trattabilitaStato: 'ottimale' | 'attenzione' | 'sconsigliato' = 'ottimale';
  let trattabilitaMotivo = 'Condizioni ideali: vento debole e assenza di pioggia';

  if (pioggiaAttualeMm > 0) {
    trattabilitaStato = 'sconsigliato';
    trattabilitaMotivo = 'Pioggia in corso: rischio totale di dilavamento';
  } else if (ventoAttualeKmH > 18) {
    trattabilitaStato = 'sconsigliato';
    trattabilitaMotivo = `Vento sostenuto (${ventoAttualeKmH} km/h): rischio deriva fitofarmaci`;
  } else if (temperaturaAttuale > 29) {
    trattabilitaStato = 'attenzione';
    trattabilitaMotivo = `Caldo elevato (${temperaturaAttuale} °C): rischio fitotossicità con zolfo`;
  } else if (temperaturaAttuale < 5) {
    trattabilitaStato = 'sconsigliato';
    trattabilitaMotivo = `Temperatura troppo bassa (${temperaturaAttuale} °C): scarsa efficacia`;
  } else if (ventoAttualeKmH >= 11) {
    trattabilitaStato = 'attenzione';
    trattabilitaMotivo = `Brezza moderata (${ventoAttualeKmH} km/h): usare ugelli antideriva`;
  }

  // Previsioni orarie per tutti i 7 giorni e per le prossime 24 ore
  const previsioneOrariaPerData: Record<string, PrevisioneOrariaItem[]> = {};
  const previsioneOraria24h: PrevisioneOrariaItem[] = [];
  let prossimaFinestraUtile: string | null = null;

  if (Array.isArray(hourly.time) && Array.isArray(hourly.wind_speed_10m)) {
    for (let i = 0; i < hourly.time.length; i++) {
      const timeIso = hourly.time[i];
      const dataStr = timeIso.split('T')[0];
      const ora = timeIso.split('T')[1]?.slice(0, 5) || '00:00';
      const temp = Math.round(hourly.temperature_2m?.[i] ?? 18);
      const vento = Math.round(hourly.wind_speed_10m?.[i] ?? 5);
      const pioggia = Number((hourly.precipitation?.[i] ?? 0).toFixed(1));
      const code = hourly.weather_code?.[i] ?? 0;

      let trattabile = true;
      let motivoNonTrattabile: string | undefined;

      if (pioggia > 0.1) {
        trattabile = false;
        motivoNonTrattabile = 'Pioggia';
      } else if (vento > 18) {
        trattabile = false;
        motivoNonTrattabile = 'Vento > 18 km/h';
      } else if (temp < 6 || temp > 29) {
        trattabile = false;
        motivoNonTrattabile = temp > 29 ? 'Caldo > 29°C' : 'Gelo < 6°C';
      }

      const item: PrevisioneOrariaItem = {
        ora,
        dataOraIso: timeIso,
        temp,
        ventoKmH: vento,
        pioggiaMm: pioggia,
        codiceMeteo: code,
        trattabile,
        motivoNonTrattabile,
      };

      if (!previsioneOrariaPerData[dataStr]) {
        previsioneOrariaPerData[dataStr] = [];
      }
      previsioneOrariaPerData[dataStr].push(item);
    }

    const startIndex = Math.max(0, hourly.time.findIndex((t: string) => t >= adessoHourRome));

    for (let i = startIndex; i < Math.min(hourly.time.length, startIndex + 24); i++) {
      const timeIso = hourly.time[i];
      const dataStr = timeIso.split('T')[0];
      const ora = timeIso.split('T')[1]?.slice(0, 5) || '00:00';
      const item = previsioneOrariaPerData[dataStr]?.find((x) => x.ora === ora);
      if (item) {
        previsioneOraria24h.push(item);
      }
    }

    // Cerca la prima finestra utile oraria di 4 ore consecutive nelle prossime 48h
    for (let i = startIndex; i < Math.min(hourly.time.length - 4, startIndex + 48); i++) {
      let idoneo = true;
      for (let j = 0; j < 4; j++) {
        const v = hourly.wind_speed_10m[i + j] || 0;
        const p = hourly.precipitation ? (hourly.precipitation[i + j] || 0) : 0;
        const t = hourly.temperature_2m ? (hourly.temperature_2m[i + j] || 15) : 15;
        if (v > 14 || p > 0.1 || t < 6 || t > 29) {
          idoneo = false;
          break;
        }
      }
      if (idoneo) {
        const oraData = hourly.time[i];
        const [d, o] = oraData.split('T');
        const [, mese, giorno] = d.split('-');
        prossimaFinestraUtile = `${giorno}/${mese} ore ${o.slice(0, 5)} (4h favorevoli)`;
        break;
      }
    }
  }

  // Previsione giornaliera per i prossimi 7 giorni
  const giorniPrevisione: DatiMeteoSintetici['giorniPrevisione'] = [];
  if (Array.isArray(daily.time)) {
    const startIndex = Math.max(0, daily.time.length - 7);
    for (let i = startIndex; i < daily.time.length; i++) {
      giorniPrevisione.push({
        data: daily.time[i],
        tempMin: Math.round(daily.temperature_2m_min?.[i] ?? 10),
        tempMax: Math.round(daily.temperature_2m_max?.[i] ?? 22),
        pioggiaMm: Number((daily.precipitation_sum?.[i] ?? 0).toFixed(1)),
        ventoMaxKmH: Math.round(daily.wind_speed_10m_max?.[i] ?? 10),
        codiceMeteo: daily.weather_code?.[i] ?? 0,
      });
    }
  }

  return {
    temperaturaAttuale,
    umiditaAttuale,
    ventoAttualeKmH,
    pioggiaAttualeMm,
    pioggiaUltimi7ggMm,
    pioggiaDallUltimoTrattamentoMm,
    trattabilitaStato,
    trattabilitaMotivo,
    prossimaFinestraUtile,
    previsioneOraria24h,
    previsioneOrariaPerData,
    giorniPrevisione,
    aggiornatoIl,
    daCache,
  };
}

export function descriviCodiceMeteo(code: number): string {
  if (code === 0) return 'Sereno';
  if (code === 1) return 'Prevalentemente sereno';
  if (code === 2) return 'Parzialmente nuvoloso';
  if (code === 3) return 'Coperto';
  if (code >= 45 && code <= 48) return 'Nebbia';
  if (code >= 51 && code <= 55) return 'Pioviggine';
  if (code >= 61 && code <= 65) return 'Pioggia';
  if (code >= 71 && code <= 77) return 'Neve';
  if (code >= 80 && code <= 82) return 'Rovesci di pioggia';
  if (code >= 95 && code <= 99) return 'Temporale';
  return 'Variabile';
}

export function tipoIconaMeteo(code: number): 'sereno' | 'parz_nuvoloso' | 'coperto' | 'pioggia' | 'temporale' | 'neve' {
  if (code === 0 || code === 1) return 'sereno';
  if (code === 2) return 'parz_nuvoloso';
  if (code === 3 || (code >= 45 && code <= 48)) return 'coperto';
  if (code >= 95) return 'temporale';
  if (code >= 71 && code <= 77) return 'neve';
  return 'pioggia';
}

export function distanzaMetri(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371e3;
  const phi1 = (lat1 * Math.PI) / 180;
  const phi2 = (lat2 * Math.PI) / 180;
  const deltaPhi = ((lat2 - lat1) * Math.PI) / 180;
  const deltaLambda = ((lon2 - lon1) * Math.PI) / 180;

  const a =
    Math.sin(deltaPhi / 2) * Math.sin(deltaPhi / 2) +
    Math.cos(phi1) * Math.cos(phi2) * Math.sin(deltaLambda / 2) * Math.sin(deltaLambda / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return Math.round(R * c);
}

export function trovaTerrenoPiuVicino(
  lat: number,
  lng: number,
  terreni: Terreno[],
  raggioMassimoMetri = 300
): { terreno: Terreno; distanzaMetri: number } | null {
  let piuVicino: Terreno | null = null;
  let distanzaMinima = Infinity;

  for (const t of terreni) {
    if (typeof t.lat === 'number' && typeof t.lng === 'number' && !t.deletedAt) {
      const d = distanzaMetri(lat, lng, t.lat, t.lng);
      if (d < distanzaMinima) {
        distanzaMinima = d;
        piuVicino = t;
      }
    }
  }

  if (piuVicino && distanzaMinima <= raggioMassimoMetri) {
    return { terreno: piuVicino, distanzaMetri: distanzaMinima };
  }

  return null;
}
