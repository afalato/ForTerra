// SPDX-License-Identifier: AGPL-3.0-or-later

export type EventoTelemetria =
  | 'landing_view'
  | 'cta_demo'
  | 'cta_app'
  | 'app_open'
  | 'app_pwa'
  | 'demo_avviata'
  | 'azienda_nuova'
  | 'sez_oggi'
  | 'sez_terreni'
  | 'sez_registra'
  | 'sez_colture'
  | 'sez_gestione'
  | 'lavoro_salvato'
  | 'trattamento_salvato'
  | 'raccolto_salvato'
  | 'botte_usata'
  | 'cad_aperto'
  | 'export_generato';

interface PendingPulse {
  event: EventoTelemetria;
  device: 'mobile' | 'desktop' | 'pwa';
  day: string;
}

const QUEUE_KEY = 'ft_pending_pulses_v1';
const MAX_QUEUE = 25;
let onlineListenerBound = false;

function isLocalhostOrTest(): boolean {
  if (typeof window === 'undefined') return true;
  const h = window.location.hostname;
  return (
    h === 'localhost' ||
    h === '127.0.0.1' ||
    h.startsWith('192.168.') ||
    h.startsWith('10.') ||
    h.endsWith('.local')
  );
}

function detectDeviceKind(): 'mobile' | 'desktop' | 'pwa' {
  if (typeof window === 'undefined') return 'desktop';
  const isStandalone =
    window.matchMedia?.('(display-mode: standalone)').matches ||
    Boolean((window.navigator as unknown as { standalone?: boolean }).standalone);
  if (isStandalone) return 'pwa';
  return window.innerWidth < 768 || /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent)
    ? 'mobile'
    : 'desktop';
}

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function readQueue(): PendingPulse[] {
  try {
    const raw = localStorage.getItem(QUEUE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(0, MAX_QUEUE) : [];
  } catch {
    return [];
  }
}

function saveQueue(items: PendingPulse[]): void {
  try {
    if (items.length === 0) {
      localStorage.removeItem(QUEUE_KEY);
    } else {
      localStorage.setItem(QUEUE_KEY, JSON.stringify(items.slice(-MAX_QUEUE)));
    }
  } catch {
    // storage non disponibile
  }
}

function sendPulses(events: PendingPulse[]): void {
  if (events.length === 0) return;
  const body = JSON.stringify({ events });

  try {
    if (typeof navigator.sendBeacon === 'function') {
      const blob = new Blob([body], { type: 'application/json' });
      const queued = navigator.sendBeacon('/api/pulse', blob);
      if (queued) return;
    }
  } catch {
    // fallback a fetch keepalive
  }

  fetch('/api/pulse', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body,
    keepalive: true,
  }).catch(() => {
    // silenzioso: non disturba mai l'utente
  });
}

export function svuotaCodaTelemetriaOffline(): void {
  if (typeof window === 'undefined' || !navigator.onLine || isLocalhostOrTest()) return;
  const pending = readQueue();
  if (pending.length === 0) return;
  saveQueue([]);
  sendPulses(pending);
}

function ensureOnlineFlushListener(): void {
  if (onlineListenerBound || typeof window === 'undefined') return;
  onlineListenerBound = true;
  window.addEventListener('online', () => {
    svuotaCodaTelemetriaOffline();
  });
}

/**
 * Registra un contatore anonimo (zero cookie, zero dati personali/aziendali).
 * Se `oncePerSessionKey` è indicato, invia al massimo 1 volta per sessione browser.
 */
export function tracciaEventoAnonimo(
  event: EventoTelemetria,
  oncePerSessionKey?: string
): void {
  if (typeof window === 'undefined' || isLocalhostOrTest()) return;

  ensureOnlineFlushListener();

  if (oncePerSessionKey) {
    try {
      const flag = `ft_s_${oncePerSessionKey}`;
      if (sessionStorage.getItem(flag)) return;
      sessionStorage.setItem(flag, '1');
    } catch {
      // ignora blocchi sessionStorage
    }
  }

  const item: PendingPulse = {
    event,
    device: detectDeviceKind(),
    day: todayIso(),
  };

  if (!navigator.onLine) {
    const q = readQueue();
    q.push(item);
    saveQueue(q);
    return;
  }

  const pending = readQueue();
  if (pending.length > 0) {
    saveQueue([]);
    sendPulses([...pending, item]);
  } else {
    sendPulses([item]);
  }
}
