// SPDX-License-Identifier: AGPL-3.0-or-later
import React from 'react';
import {
  Grape,
  TreeDeciduous,
  Apple,
  Citrus,
  Nut,
  Sprout,
  Leaf,
  Trees,
} from 'lucide-react';

export interface ColturaVisualMeta {
  id: string;
  label: string;
  photoBasePath: string;
  photoAlt: string;
  accentBorderClass: string;
  iconBgClass: string;
  badgeVariant:
    | 'vigneto'
    | 'uliveto'
    | 'frutteto'
    | 'agrumeto'
    | 'frutta_guscio'
    | 'neutral';
  Icon: React.ComponentType<{ className?: string }>;
}

const COLTURE_META: Record<string, ColturaVisualMeta> = {
  vigneto: {
    id: 'vigneto',
    label: 'Vigneto',
    photoBasePath: '/img/colture/vigneto',
    photoAlt: 'Filari di vigneto in collina con luce dorata pomeridiana',
    accentBorderClass: 'border-l-[#6B2D3A]',
    iconBgClass: 'bg-[#F7ECEF] text-[#6B2D3A] border-[#E2C2CA]',
    badgeVariant: 'vigneto',
    Icon: Grape,
  },
  uliveto: {
    id: 'uliveto',
    label: 'Uliveto',
    photoBasePath: '/img/colture/uliveto',
    photoAlt: 'Uliveto collinare potato a vaso con luce calda naturale',
    accentBorderClass: 'border-l-[#244235]',
    iconBgClass: 'bg-[#E7EFEA] text-[#244235] border-[#BFD5C8]',
    badgeVariant: 'uliveto',
    Icon: TreeDeciduous,
  },
  frutteto: {
    id: 'frutteto',
    label: 'Frutteto',
    photoBasePath: '/img/colture/frutteto',
    photoAlt: 'Frutteto di meli a fusetto con rete antigrandine',
    accentBorderClass: 'border-l-[#C98B3C]',
    iconBgClass: 'bg-[#FAF2E6] text-[#9E6822] border-[#E8CFA8]',
    badgeVariant: 'frutteto',
    Icon: Apple,
  },
  agrumeto: {
    id: 'agrumeto',
    label: 'Agrumeto',
    photoBasePath: '/img/colture/agrumeto',
    photoAlt: 'Agrumeto italiano al sole pomeridiano con irrigazione a goccia',
    accentBorderClass: 'border-l-[#C98B3C]',
    iconBgClass: 'bg-[#FAF2E6] text-[#7C5018] border-[#E8CFA8]',
    badgeVariant: 'agrumeto',
    Icon: Citrus,
  },
  frutta_guscio: {
    id: 'frutta_guscio',
    label: 'Frutta a guscio',
    photoBasePath: '/img/colture/frutta-guscio',
    photoAlt: 'Noccioleto su terreno collinare asciutto in luce naturale',
    accentBorderClass: 'border-l-[#8C6239]',
    iconBgClass: 'bg-[#FAF2E6] text-[#78502B] border-[#E8CFA8]',
    badgeVariant: 'frutta_guscio',
    Icon: Nut,
  },
  kiwi: {
    id: 'kiwi',
    label: 'Kiwi',
    photoBasePath: '/img/colture/kiwi',
    photoAlt: 'Impianto di kiwi allevato a pergola con copertura',
    accentBorderClass: 'border-l-[#244235]',
    iconBgClass: 'bg-[#E7EFEA] text-[#244235] border-[#BFD5C8]',
    badgeVariant: 'uliveto',
    Icon: Sprout,
  },
  seminativo: {
    id: 'seminativo',
    label: 'Seminativo',
    photoBasePath: '/img/hero/sezione-offline',
    photoAlt: 'Campagna collinare italiana',
    accentBorderClass: 'border-l-[#C98B3C]',
    iconBgClass: 'bg-[#FAF2E6] text-[#9E6822] border-[#E8CFA8]',
    badgeVariant: 'neutral',
    Icon: Sprout,
  },
  orto: {
    id: 'orto',
    label: 'Orto',
    photoBasePath: '/img/colture/frutteto',
    photoAlt: 'Coltivazione agricola in pieno campo',
    accentBorderClass: 'border-l-[#244235]',
    iconBgClass: 'bg-[#E7EFEA] text-[#244235] border-[#BFD5C8]',
    badgeVariant: 'neutral',
    Icon: Leaf,
  },
  bosco: {
    id: 'bosco',
    label: 'Bosco',
    photoBasePath: '/img/colture/frutta-guscio',
    photoAlt: 'Area arborea collinare',
    accentBorderClass: 'border-l-[#244235]',
    iconBgClass: 'bg-[#E7EFEA] text-[#244235] border-[#BFD5C8]',
    badgeVariant: 'neutral',
    Icon: Trees,
  },
};

export function getColturaVisualMeta(colturaId?: string | null, formaAllevamento?: string | null): ColturaVisualMeta {
  if (
    colturaId === 'kiwi' ||
    (colturaId === 'frutteto' && formaAllevamento && /kiwi|actinidia/i.test(formaAllevamento))
  ) {
    return COLTURE_META.kiwi;
  }
  if (colturaId && COLTURE_META[colturaId]) {
    return COLTURE_META[colturaId];
  }
  return {
    id: colturaId || 'campo',
    label: colturaId ? colturaId.replace('_', ' ') : 'Campo',
    photoBasePath: '/img/colture/uliveto',
    photoAlt: 'Appezzamento agricolo collinare',
    accentBorderClass: 'border-l-stone-400',
    iconBgClass: 'bg-stone-100 text-stone-700 border-stone-200',
    badgeVariant: 'neutral',
    Icon: Leaf,
  };
}
