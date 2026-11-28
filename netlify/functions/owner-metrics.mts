// SPDX-License-Identifier: AGPL-3.0-or-later
import { createHash, timingSafeEqual } from "node:crypto";
import { getStore } from "@netlify/blobs";
import type { Config, Context } from "@netlify/functions";

declare const Netlify: {
  env: {
    get(key: string): string | undefined;
  };
};

interface DayBucket {
  date: string;
  landingViews: number;
  siteVisitors: Set<string>;
  appOpens: number;
  pwaOpens: number;
  appVisitors: Set<string>;
  usageActions: number;
}

interface PeriodSummary {
  landingViews: number;
  uniqueSiteVisitors: number;
  ctaDemo: number;
  ctaApp: number;
  appOpens: number;
  pwaOpens: number;
  uniqueAppUsers: number;
  demoStarts: number;
  realFarmsCreated: number;
  usageActions: number;
}

function verifyOwnerToken(provided: string, expected: string): boolean {
  const hashA = createHash("sha256").update(provided, "utf8").digest();
  const hashB = createHash("sha256").update(expected, "utf8").digest();
  return timingSafeEqual(hashA, hashB);
}

function notFoundStealth(): Response {
  return new Response("Not Found", {
    status: 404,
    headers: {
      "Cache-Control": "no-store, private",
      "X-Robots-Tag": "noindex, nofollow",
    },
  });
}

function buildIsoDayRange(days: number): string[] {
  const out: string[] = [];
  const now = new Date();
  const utcToday = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(utcToday - i * 86_400_000);
    out.push(d.toISOString().slice(0, 10));
  }
  return out;
}

export default async (req: Request, context: Context) => {
  if (req.method !== "POST") {
    return notFoundStealth();
  }

  // Fail-closed: se FORTERRA_OWNER_KEY non è configurata o è troppo corta, risponde 404 invisibile
  const configuredKey = Netlify.env.get("FORTERRA_OWNER_KEY")?.trim();
  if (!configuredKey || configuredKey.length < 16) {
    return notFoundStealth();
  }

  const authHeader = req.headers.get("authorization") || "";
  const match = /^Bearer\s+(.+)$/i.exec(authHeader.trim());
  if (!match || !verifyOwnerToken(match[1].trim(), configuredKey)) {
    return notFoundStealth();
  }

  let requestedDays = 30;
  try {
    const body = (await req.json().catch(() => ({}))) as { days?: unknown };
    if (typeof body.days === "number" && [7, 14, 30, 60, 90].includes(body.days)) {
      requestedDays = body.days;
    }
  } catch {
    // default 30 giorni
  }

  const windowDays = Math.max(requestedDays, 30);
  const allDays = buildIsoDayRange(windowDays);
  const validDaysSet = new Set(allDays);
  const todayStr = allDays[allDays.length - 1];
  const last7Set = new Set(allDays.slice(-7));
  const periodDays = allDays.slice(-requestedDays);
  const periodSet = new Set(periodDays);

  // Prefissi mensili (es. "ev/2026-11-", "ev/2026-10-") per scorrere solo la finestra richiesta
  const monthPrefixes = Array.from(new Set(allDays.map((d) => `ev/${d.slice(0, 7)}-`)));

  const dayMap = new Map<string, DayBucket>();
  for (const d of allDays) {
    dayMap.set(d, {
      date: d,
      landingViews: 0,
      siteVisitors: new Set(),
      appOpens: 0,
      pwaOpens: 0,
      appVisitors: new Set(),
      usageActions: 0,
    });
  }

  const emptySummary = (): PeriodSummary => ({
    landingViews: 0,
    uniqueSiteVisitors: 0,
    ctaDemo: 0,
    ctaApp: 0,
    appOpens: 0,
    pwaOpens: 0,
    uniqueAppUsers: 0,
    demoStarts: 0,
    realFarmsCreated: 0,
    usageActions: 0,
  });

  const summaryToday = emptySummary();
  const summary7d = emptySummary();
  const summaryPeriod = emptySummary();

  const siteVisitorsToday = new Set<string>();
  const siteVisitors7d = new Set<string>();
  const siteVisitorsPeriod = new Set<string>();
  const appUsersToday = new Set<string>();
  const appUsers7d = new Set<string>();
  const appUsersPeriod = new Set<string>();

  const featuresPeriod: Record<string, number> = {
    lavoro_salvato: 0,
    trattamento_salvato: 0,
    raccolto_salvato: 0,
    botte_usata: 0,
    cad_aperto: 0,
    export_generato: 0,
  };

  const sectionsPeriod: Record<string, number> = {
    sez_oggi: 0,
    sez_terreni: 0,
    sez_registra: 0,
    sez_colture: 0,
    sez_gestione: 0,
  };

  const devicesPeriod: Record<string, number> = {
    mobile: 0,
    desktop: 0,
    pwa: 0,
  };

  const countriesPeriod: Record<string, number> = {};
  let totalRawEvents = 0;

  const storeName =
    context.deploy?.context === "production" ? "ft-telemetry-prod" : "ft-telemetry-dev";
  const store = getStore({ name: storeName, consistency: "strong" });

  for (const prefix of monthPrefixes) {
    for await (const page of store.list({ prefix, paginate: true })) {
      for (const blob of page.blobs) {
        // Formato chiave: ev/YYYY-MM-DD/event/device/country/vHash/uid
        const parts = blob.key.split("/");
        if (parts.length < 7) continue;
        const [, day, event, device, country, vHash] = parts;
        if (!validDaysSet.has(day)) continue;

        totalRawEvents++;
        const bucket = dayMap.get(day);
        const dayVisitorId = `${day}:${vHash}`;

        const applyToSummary = (
          sum: PeriodSummary,
          sVis: Set<string>,
          aVis: Set<string>
        ) => {
          if (event === "landing_view") {
            sum.landingViews++;
            sVis.add(dayVisitorId);
          } else if (event === "cta_demo") {
            sum.ctaDemo++;
          } else if (event === "cta_app") {
            sum.ctaApp++;
          } else if (event === "app_open") {
            sum.appOpens++;
            aVis.add(dayVisitorId);
          } else if (event === "app_pwa") {
            sum.appOpens++;
            sum.pwaOpens++;
            aVis.add(dayVisitorId);
          } else if (event === "demo_avviata") {
            sum.demoStarts++;
            aVis.add(dayVisitorId);
          } else if (event === "azienda_nuova") {
            sum.realFarmsCreated++;
            aVis.add(dayVisitorId);
          } else if (
            event in featuresPeriod ||
            event in sectionsPeriod
          ) {
            sum.usageActions++;
            aVis.add(dayVisitorId);
          }
        };

        if (bucket) {
          if (event === "landing_view") {
            bucket.landingViews++;
            bucket.siteVisitors.add(vHash);
          } else if (event === "app_open") {
            bucket.appOpens++;
            bucket.appVisitors.add(vHash);
          } else if (event === "app_pwa") {
            bucket.appOpens++;
            bucket.pwaOpens++;
            bucket.appVisitors.add(vHash);
          } else if (event in featuresPeriod || event in sectionsPeriod) {
            bucket.usageActions++;
            bucket.appVisitors.add(vHash);
          }
        }

        if (day === todayStr) {
          applyToSummary(summaryToday, siteVisitorsToday, appUsersToday);
        }
        if (last7Set.has(day)) {
          applyToSummary(summary7d, siteVisitors7d, appUsers7d);
        }
        if (periodSet.has(day)) {
          applyToSummary(summaryPeriod, siteVisitorsPeriod, appUsersPeriod);
          if (event in featuresPeriod) {
            featuresPeriod[event] = (featuresPeriod[event] || 0) + 1;
          }
          if (event in sectionsPeriod) {
            sectionsPeriod[event] = (sectionsPeriod[event] || 0) + 1;
          }
          if (event === "landing_view" || event === "app_open" || event === "app_pwa") {
            if (device in devicesPeriod) {
              devicesPeriod[device] = (devicesPeriod[device] || 0) + 1;
            }
            countriesPeriod[country] = (countriesPeriod[country] || 0) + 1;
          }
        }
      }
    }
  }

  summaryToday.uniqueSiteVisitors = siteVisitorsToday.size;
  summaryToday.uniqueAppUsers = appUsersToday.size;
  summary7d.uniqueSiteVisitors = siteVisitors7d.size;
  summary7d.uniqueAppUsers = appUsers7d.size;
  summaryPeriod.uniqueSiteVisitors = siteVisitorsPeriod.size;
  summaryPeriod.uniqueAppUsers = appUsersPeriod.size;

  const dailySeries = periodDays.map((d) => {
    const b = dayMap.get(d)!;
    return {
      date: d,
      landingViews: b.landingViews,
      uniqueSiteVisitors: b.siteVisitors.size,
      appOpens: b.appOpens,
      pwaOpens: b.pwaOpens,
      uniqueAppUsers: b.appVisitors.size,
      usageActions: b.usageActions,
    };
  });

  const topCountries = Object.entries(countriesPeriod)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([code, count]) => ({ code, count }));

  return Response.json(
    {
      generatedAt: new Date().toISOString(),
      environment: context.deploy?.context || "dev",
      requestedDays,
      totalRawEvents,
      today: summaryToday,
      last7d: summary7d,
      period: summaryPeriod,
      dailySeries,
      features: featuresPeriod,
      sections: sectionsPeriod,
      devices: devicesPeriod,
      countries: topCountries,
    },
    {
      status: 200,
      headers: {
        "Cache-Control": "no-store, private",
        "X-Robots-Tag": "noindex, nofollow",
      },
    }
  );
};

export const config: Config = {
  path: "/api/owner-metrics",
  method: "POST",
  rateLimit: {
    windowLimit: 8,
    windowSize: 60,
    aggregateBy: ["ip", "domain"],
  },
};
