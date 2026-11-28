// SPDX-License-Identifier: AGPL-3.0-or-later
import { createHmac, randomUUID } from "node:crypto";
import { getStore } from "@netlify/blobs";
import type { Config, Context } from "@netlify/functions";

declare const Netlify: {
  env: {
    get(key: string): string | undefined;
  };
};

const ALLOWED_EVENTS = new Set([
  // Sito / Landing
  "landing_view",
  "cta_demo",
  "cta_app",
  // Apertura App / Modalità
  "app_open",
  "app_pwa",
  "demo_avviata",
  "azienda_nuova",
  // Navigazione sezioni App
  "sez_oggi",
  "sez_terreni",
  "sez_registra",
  "sez_colture",
  "sez_gestione",
  // Uso funzionalità chiave App
  "lavoro_salvato",
  "trattamento_salvato",
  "raccolto_salvato",
  "botte_usata",
  "cad_aperto",
  "export_generato",
]);

const ALLOWED_DEVICES = new Set(["mobile", "desktop", "pwa"]);

interface RawPulseItem {
  event?: unknown;
  device?: unknown;
  day?: unknown;
}

function isValidIsoDay(val: unknown, nowMs: number): string {
  const today = new Date(nowMs).toISOString().slice(0, 10);
  if (typeof val !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(val)) {
    return today;
  }
  const parsed = Date.parse(`${val}T00:00:00Z`);
  if (Number.isNaN(parsed)) return today;
  // Accetta code offline fino a 14 giorni indietro, mai nel futuro
  const diffDays = (nowMs - parsed) / 86_400_000;
  if (diffDays < -1 || diffDays > 14) return today;
  return val;
}

export default async (req: Request, context: Context) => {
  if (req.method !== "POST") {
    return new Response("Not Found", { status: 404 });
  }

  // Rifiuta richieste cross-site esterne
  const secFetchSite = req.headers.get("sec-fetch-site");
  if (secFetchSite && secFetchSite !== "same-origin" && secFetchSite !== "none") {
    return new Response(null, { status: 204 });
  }

  const reqOrigin = req.headers.get("origin");
  if (reqOrigin) {
    try {
      const reqUrl = new URL(req.url);
      if (new URL(reqOrigin).host !== reqUrl.host) {
        return new Response(null, { status: 204 });
      }
    } catch {
      return new Response(null, { status: 204 });
    }
  }

  // Ignora bot dichiarati
  const ua = req.headers.get("user-agent") || "";
  if (/bot|crawler|spider|headless|lighthouse|slurp|facebookexternalhit|whatsapp/i.test(ua)) {
    return new Response(null, { status: 204 });
  }

  let payload: unknown;
  try {
    const raw = await req.text();
    if (!raw || raw.length > 4096) {
      return new Response(null, { status: 204 });
    }
    payload = JSON.parse(raw);
  } catch {
    return new Response(null, { status: 204 });
  }

  const rawItems: RawPulseItem[] = Array.isArray((payload as { events?: unknown })?.events)
    ? ((payload as { events: RawPulseItem[] }).events).slice(0, 15)
    : payload && typeof payload === "object"
    ? [payload as RawPulseItem]
    : [];

  if (rawItems.length === 0) {
    return new Response(null, { status: 204 });
  }

  const nowMs = Date.now();
  const countryRaw = context.geo?.country?.code || "XX";
  const country = /^[A-Z]{2}$/.test(countryRaw) ? countryRaw : "XX";
  const secretSalt = Netlify.env.get("FORTERRA_OWNER_KEY") || "forterra-daily-anon-salt";
  const storeName =
    context.deploy?.context === "production" ? "ft-telemetry-prod" : "ft-telemetry-dev";

  const writeWork = async () => {
    try {
      const store = getStore(storeName);
      for (const item of rawItems) {
        if (typeof item.event !== "string" || !ALLOWED_EVENTS.has(item.event)) {
          continue;
        }
        const device =
          typeof item.device === "string" && ALLOWED_DEVICES.has(item.device)
            ? item.device
            : /Mobile|Android|iPhone|iPad/i.test(ua)
            ? "mobile"
            : "desktop";
        const day = isValidIsoDay(item.day, nowMs);

        // Hash giornaliero anonimo irreversibile (nessun IP salvato, nessun tracciamento tra giorni diversi)
        const vHash = createHmac("sha256", `${secretSalt}:${day}`)
          .update(`${context.ip || "0"}|${ua.slice(0, 160)}`)
          .digest("hex")
          .slice(0, 12);

        const uid = randomUUID().slice(0, 8);
        const key = `ev/${day}/${item.event}/${device}/${country}/${vHash}/${uid}`;
        await store.set(key, "");
      }
    } catch (err) {
      console.error("[pulse] blob write error:", err);
    }
  };

  if (typeof context.waitUntil === "function") {
    context.waitUntil(writeWork());
  } else {
    await writeWork();
  }

  return new Response(null, {
    status: 204,
    headers: {
      "Cache-Control": "no-store",
    },
  });
};

export const config: Config = {
  path: "/api/pulse",
  method: "POST",
  rateLimit: {
    windowLimit: 60,
    windowSize: 60,
    aggregateBy: ["ip", "domain"],
  },
};
