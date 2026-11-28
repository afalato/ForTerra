// SPDX-License-Identifier: AGPL-3.0-or-later
/**
 * Generatore sicuro di ID univoci con fallback compatibile per contesti non-HTTPS e browser datati.
 */
export function generaId(prefisso: string = ''): string {
  let uuid: string;
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      uuid = crypto.randomUUID();
    } else {
      uuid = `${Date.now().toString(36)}-${Math.random().toString(36).substring(2, 10)}${Math.random().toString(36).substring(2, 10)}`;
    }
  } catch {
    uuid = `${Date.now().toString(36)}-${Math.random().toString(36).substring(2, 10)}${Math.random().toString(36).substring(2, 10)}`;
  }
  return prefisso ? `${prefisso}_${uuid}` : uuid;
}
