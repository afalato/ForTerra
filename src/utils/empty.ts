// SPDX-License-Identifier: AGPL-3.0-or-later

/**
 * Array vuoto costante condiviso per i valori di fallback di `useLiveQuery(...) ?? EMPTY_ARRAY`.
 * Garantisce stabilità referenziale tra render evitando invalidazioni inutili di useMemo/useEffect.
 */
export const EMPTY_ARRAY: never[] = [];
