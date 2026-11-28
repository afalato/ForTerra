// SPDX-License-Identifier: AGPL-3.0-or-later
import { describe, it, expect, beforeEach, vi } from 'vitest';
import type { Context } from '@netlify/functions';

interface ExpectedOwnerMetrics {
  today: Record<string, number>;
  features: Record<string, number>;
  sections: Record<string, number>;
  devices: Record<string, number>;
  countries: Array<{ code: string; count: number }>;
}

const mockBlobKeys = new Set<string>();

vi.mock('@netlify/blobs', () => ({
  getStore: () => ({
    set: async (key: string) => {
      mockBlobKeys.add(key);
    },
    list: ({ prefix = '' }: { prefix?: string; paginate?: boolean }) => ({
      async *[Symbol.asyncIterator]() {
        const blobs = Array.from(mockBlobKeys)
          .filter((k) => k.startsWith(prefix))
          .map((key) => ({ key, etag: '1' }));
        yield { blobs };
      },
    }),
  }),
}));

import pulseHandler from '../../netlify/functions/pulse.mts';
import ownerMetricsHandler from '../../netlify/functions/owner-metrics.mts';

const envMap = new Map<string, string>();
(globalThis as unknown as { Netlify: unknown }).Netlify = {
  env: {
    get: (k: string) => envMap.get(k),
  },
};

function makeMockContext(ip = '93.44.12.10', country = 'IT'): Context {
  return {
    ip,
    geo: { country: { code: country, name: 'Italy' } },
    deploy: { context: 'production', id: 'dep_1', published: true },
  } as unknown as Context;
}

describe('Telemetria anonima e Console Proprietario zero-exposure', () => {
  const SECRET_KEY = 'chiave_di_test_locale_fittizia_non_segreta';

  beforeEach(() => {
    mockBlobKeys.clear();
    envMap.clear();
  });

  it('risponde 404 invisibile su /api/owner-metrics se FORTERRA_OWNER_KEY non è impostata o il token è errato', async () => {
    const ctx = makeMockContext();

    // 1. Senza variabile d'ambiente su Netlify -> 404
    const resUnset = await ownerMetricsHandler(
      new Request('https://forterra.it/api/owner-metrics', {
        method: 'POST',
        headers: { Authorization: `Bearer ${SECRET_KEY}` },
      }),
      ctx
    );
    expect(resUnset.status).toBe(404);

    // 2. Variabile configurata ma nessun header Authorization -> 404
    envMap.set('FORTERRA_OWNER_KEY', SECRET_KEY);
    const resNoHeader = await ownerMetricsHandler(
      new Request('https://forterra.it/api/owner-metrics', { method: 'POST' }),
      ctx
    );
    expect(resNoHeader.status).toBe(404);

    // 3. Chiave errata -> 404 (mai 401 per non rivelare l'esistenza dell'endpoint)
    const resWrong = await ownerMetricsHandler(
      new Request('https://forterra.it/api/owner-metrics', {
        method: 'POST',
        headers: { Authorization: 'Bearer chiave_sbagliata_tentativo_esterno_12345' },
      }),
      ctx
    );
    expect(resWrong.status).toBe(404);

    // 4. Metodo GET -> 404
    const resGet = await ownerMetricsHandler(
      new Request('https://forterra.it/api/owner-metrics', {
        method: 'GET',
        headers: { Authorization: `Bearer ${SECRET_KEY}` },
      }),
      ctx
    );
    expect(resGet.status).toBe(404);
  });

  it('registra impulsi anonimi cookieless (ignorando bot ed eventi ignoti) e restituisce i conteggi al solo proprietario', async () => {
    envMap.set('FORTERRA_OWNER_KEY', SECRET_KEY);
    const today = new Date().toISOString().slice(0, 10);

    // Bot ignorato
    await pulseHandler(
      new Request('https://forterra.it/api/pulse', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'User-Agent': 'Mozilla/5.0 (compatible; Googlebot/2.1)',
        },
        body: JSON.stringify({ events: [{ event: 'landing_view', device: 'desktop', day: today }] }),
      }),
      makeMockContext('66.249.66.1', 'US')
    );
    expect(mockBlobKeys.size).toBe(0);

    // Visitatore 1 (iPhone IT): vede il sito, clicca prova demo, apre l'app e usa il calcolatore botte
    const resV1 = await pulseHandler(
      new Request('https://forterra.it/api/pulse', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Origin: 'https://forterra.it',
          'User-Agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X)',
        },
        body: JSON.stringify({
          events: [
            { event: 'landing_view', device: 'mobile', day: today },
            { event: 'cta_demo', device: 'mobile', day: today },
            { event: 'app_open', device: 'mobile', day: today },
            { event: 'demo_avviata', device: 'mobile', day: today },
            { event: 'botte_usata', device: 'mobile', day: today },
            { event: 'evento_inventato_malevolo', device: 'mobile', day: today },
          ],
        }),
      }),
      makeMockContext('93.44.12.10', 'IT')
    );
    expect(resV1.status).toBe(204);
    expect(mockBlobKeys.size).toBe(5);

    // Visitatore 2 (PWA installata IT): apre PWA, crea azienda reale e salva 2 lavori
    await pulseHandler(
      new Request('https://forterra.it/api/pulse', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Origin: 'https://forterra.it',
          'User-Agent': 'Mozilla/5.0 (Linux; Android 14)',
        },
        body: JSON.stringify({
          events: [
            { event: 'app_pwa', device: 'pwa', day: today },
            { event: 'azienda_nuova', device: 'pwa', day: today },
            { event: 'sez_registra', device: 'pwa', day: today },
            { event: 'lavoro_salvato', device: 'pwa', day: today },
            { event: 'lavoro_salvato', device: 'pwa', day: today },
          ],
        }),
      }),
      makeMockContext('151.32.88.4', 'IT')
    );
    expect(mockBlobKeys.size).toBe(10);

    // Lettura autenticata dal proprietario
    const resOwner = await ownerMetricsHandler(
      new Request('https://forterra.it/api/owner-metrics', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${SECRET_KEY}`,
        },
        body: JSON.stringify({ days: 30 }),
      }),
      makeMockContext()
    );

    expect(resOwner.status).toBe(200);
    const json = (await resOwner.json()) as ExpectedOwnerMetrics;

    expect(json.today.landingViews).toBe(1);
    expect(json.today.uniqueSiteVisitors).toBe(1);
    expect(json.today.ctaDemo).toBe(1);
    expect(json.today.appOpens).toBe(2);
    expect(json.today.pwaOpens).toBe(1);
    expect(json.today.uniqueAppUsers).toBe(2);
    expect(json.today.demoStarts).toBe(1);
    expect(json.today.realFarmsCreated).toBe(1);
    expect(json.features.botte_usata).toBe(1);
    expect(json.features.lavoro_salvato).toBe(2);
    expect(json.sections.sez_registra).toBe(1);
    expect(json.devices.mobile).toBe(2); // landing_view + app_open del visitatore 1
    expect(json.devices.pwa).toBe(1);
    expect(json.countries[0]).toEqual({ code: 'IT', count: 3 });
  });
});
