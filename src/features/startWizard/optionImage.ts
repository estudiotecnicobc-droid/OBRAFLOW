import type { ObraTipo } from './obraModel';

/** Imágenes del asistente, en `public/catalogo/asistente`: `<campo>-<valor>.webp` (600 × 400). */
const src = (name: string) => `/catalogo/asistente/${name}.webp`;

/** Opciones que muestran la imagen de otra porque son lo mismo. */
const SAME: Record<string, string> = { 'pl-1': 'obra-casa', 'ubic-1': 'obra-ampliacion', 'mint-4': 'mext-4',
  'mdt-1': 'mint-1', 'mdt-2': 'mint-2', 'mdt-4': 'mext-4', 'pac-1': 'tp-1', 'pac-2': 'tp-4', 'pac-3': 'tp-6', 'aa-3': 'aa-2',
};

const OPTIONS: Record<string, number[]> = {
  pl: [1, 2], ubic: [1, 2], sis: [1, 2, 3], fun: [1, 2, 3, 4], mext: [1, 2, 3, 4, 5, 6], mint: [1, 2, 3, 4], tcu: [1, 2, 3, 4, 5, 6],
  est: [1, 2], los: [1, 2], tex: [1, 2, 3, 4], tes: [1, 2, 3], tin: [1, 2, 3], tp: [1, 2, 3, 4, 6, 7, 8], tr: [1, 2, 3], tci: [1, 3, 4, 5],
  tv: [1, 2, 3], cor: [1, 2], gas: [1, 2], tac: [1, 2, 3, 4], cal: [1, 2, 3], aa: [1, 2, 3], mdt: [1, 2, 4], pac: [1, 2, 3],
};

/** Campos de medida con una imagen que marca en naranja de qué se habla. */
const MEASURES: Record<string, string> = {
  sup: 'superficie', fr: 'frente', fo: 'fondo', h: 'altura', per: 'perimetro', lint: 'tabiques', mdem: 'tabiques', mnue: 'tabiques',
};

const WORKS = new Set(['cocina', 'muro', 'pintura', 'piso', 'terraza', 'durlock', 'frente', 'vereda', 'electrica', 'ampliacion']);

/** Imagen de una opción; `null` si es «no lleva» o «queda el actual». */
export const optionImage = (key: string, value: number): string | null =>
  OPTIONS[key]?.includes(value) ? src(SAME[`${key}-${value}`] ?? `${key}-${value}`) : null;

export const hasOptionImages = (key: string) => key in OPTIONS;

export const measureImage = (key: string): string | null => (MEASURES[key] ? src(`medida-${MEASURES[key]}`) : null);

export const obraTypeImage = (id: ObraTipo): string => src(`obra-${id}`);

export const workImage = (id: string): string | null => (WORKS.has(id) ? src(`trabajo-${id}`) : null);
