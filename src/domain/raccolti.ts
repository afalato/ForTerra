// SPDX-License-Identifier: AGPL-3.0-or-later
import { Raccolto } from './types';

export function normalizzaInKg(quantita: number, unita: 'kg' | 'q'): number {
  if (unita === 'q') {
    return quantita * 100;
  }
  return quantita;
}

export function normalizzaInQ(quantita: number, unita: 'kg' | 'q'): number {
  if (unita === 'kg') {
    return quantita / 100;
  }
  return quantita;
}

export interface AggregazioneRaccolto {
  totaleKg: number;
  totaleQ: number;
  valoreTotale: number;
  perAnno: { [anno: number]: number };
  perDestinazione: { [dest: string]: number };
}

export function aggregaRaccolti(raccolti: Raccolto[]): AggregazioneRaccolto {
  const result: AggregazioneRaccolto = {
    totaleKg: 0,
    totaleQ: 0,
    valoreTotale: 0,
    perAnno: {},
    perDestinazione: {}
  };

  for (const r of raccolti) {
    if (r.deletedAt) continue;

    const kg = normalizzaInKg(r.quantita, r.unita);
    result.totaleKg += kg;

    result.perAnno[r.anno] = (result.perAnno[r.anno] || 0) + kg;
    result.perDestinazione[r.destinazione] = (result.perDestinazione[r.destinazione] || 0) + kg;

    if (r.prezzoUnitario && r.prezzoUnitario > 0) {
      if (r.unita === 'q') {
        result.valoreTotale += r.quantita * r.prezzoUnitario;
      } else {
        result.valoreTotale += (r.quantita / 100) * r.prezzoUnitario;
      }
    }
  }

  result.totaleQ = Number((result.totaleKg / 100).toFixed(2));
  result.totaleKg = Number(result.totaleKg.toFixed(2));
  result.valoreTotale = Number(result.valoreTotale.toFixed(2));

  return result;
}

export function calcolaResaPerEttaro(
  quantita: number,
  unita: 'kg' | 'q',
  superficieHa: number
): { kgHa: number; qHa: number } | null {
  if (!superficieHa || superficieHa <= 0) return null;
  const kg = normalizzaInKg(quantita, unita);
  const kgHa = Number((kg / superficieHa).toFixed(2));
  const qHa = Number((kgHa / 100).toFixed(2));
  return { kgHa, qHa };
}

// ================= VENDEMMIA: FORMULE ENOLOGICHE =================

export function brixToBabo(brix: number): number {
  return Number((brix / 1.18).toFixed(2));
}

export function baboToBrix(babo: number): number {
  return Number((babo * 1.18).toFixed(2));
}

export function stimaAlcolPotenziale(brix: number): number {
  // Stima alcol potenziale (% vol) = Brix * 0.6
  return Number((brix * 0.6).toFixed(2));
}

export function getGradiBaboAnalisi(an: { gradiBabo?: number; gradiBrix: number }): number {
  if (typeof an.gradiBabo === 'number' && an.gradiBabo > 0) {
    return Number(an.gradiBabo.toFixed(1));
  }
  return Number(brixToBabo(an.gradiBrix).toFixed(1));
}

export function stimaAlcolDaBabo(babo: number): number {
  if (!babo || babo <= 0) return 0;
  // Conversione enologica standard mostimetro Babo -> Alcol potenziale (% vol)
  return Number((babo * 1.18 * 0.6).toFixed(1));
}

// ================= FRANTOIO: FORMULE OLIVICOLE =================

export function calcolaResaFrantoio(params: {
  kgOlive: number;
  litriOlio?: number;
  kgOlio?: number;
}): {
  kgOlioEffettivi: number;
  litriOlioEffettivi: number;
  resaPercentuale: number;
  litriPerQuintale: number;
} | null {
  const { kgOlive, litriOlio, kgOlio } = params;
  if (!kgOlive || kgOlive <= 0) return null;

  const DENSITA_OLIO = 0.916; // kg per litro di olio a 20°C

  let kgOlioEff = kgOlio ?? 0;
  let litriOlioEff = litriOlio ?? 0;

  if (litriOlio && !kgOlio) {
    kgOlioEff = Number((litriOlio * DENSITA_OLIO).toFixed(2));
  } else if (kgOlio && !litriOlio) {
    litriOlioEff = Number((kgOlio / DENSITA_OLIO).toFixed(2));
  }

  const resaPercentuale = Number(((kgOlioEff / kgOlive) * 100).toFixed(2));
  const quintaliOlive = kgOlive / 100;
  const litriPerQuintale = Number((litriOlioEff / quintaliOlive).toFixed(2));

  return {
    kgOlioEffettivi: kgOlioEff,
    litriOlioEffettivi: litriOlioEff,
    resaPercentuale,
    litriPerQuintale
  };
}

export function classificaQualitaOlio(aciditaPct?: number, perossidiMeqO2?: number): {
  categoria: 'Extra Vergine (EVO)' | 'Vergine' | 'Lampante' | 'Non determinabile';
  conformeEVO: boolean;
  motivo: string;
} {
  if (aciditaPct === undefined) {
    return {
      categoria: 'Non determinabile',
      conformeEVO: false,
      motivo: 'Acidità non specificata'
    };
  }

  const perossidiOk = perossidiMeqO2 === undefined || perossidiMeqO2 <= 20;

  if (aciditaPct <= 0.8 && perossidiOk) {
    return {
      categoria: 'Extra Vergine (EVO)',
      conformeEVO: true,
      motivo: `Acidità ${aciditaPct}% <= 0,80% e perossidi conformi`
    };
  } else if (aciditaPct <= 2.0 && perossidiOk) {
    return {
      categoria: 'Vergine',
      conformeEVO: false,
      motivo: `Acidità ${aciditaPct}% supera la soglia EVO (0,80%) ma rientra nei limiti Vergine`
    };
  } else {
    return {
      categoria: 'Lampante',
      conformeEVO: false,
      motivo: `Acidità ${aciditaPct}% > 2,00% o perossidi > 20 meq O2/kg: olio difettato non commestibile tal quale`
    };
  }
}
