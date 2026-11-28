// SPDX-License-Identifier: AGPL-3.0-or-later

/**
 * Avvia il download di un Blob nel browser con rilascio ritardato dell'ObjectURL
 * per garantire compatibilità con Safari/iOS e browser Android.
 */
export function scaricaBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}
