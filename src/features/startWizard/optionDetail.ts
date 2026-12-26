import { fichaBySlug, type Ficha } from '../catalog-media/catalogMedia';

export interface Detalle {
  ficha: Ficha;
  /** Diferencia entre lo que muestra el detalle y lo que hoy carga el presupuesto. */
  nota?: string;
}

/** Detalles constructivos de cada opción del asistente: `<campo>-<valor>` → [ficha, nota]. */
const DETAILS: Record<string, [string, string?][]> = {
  'sis-2': [['mam-por']],
  'fun-1': [['ha-bas', 'El presupuesto calcula la base como un bloque recto, sin descontar los chanfles.']],
  'fun-2': [['ha-zap', 'El detalle muestra una zapata de hormigón armado. El presupuesto carga una de hormigón ciclópeo, sin armar. Si el cálculo pide armadura, reemplazala por «Zapata corrida de hormigón armado».']],
  'mext-2': [['mam-por'], ['mam-por18', 'El revestimiento interior con lana de vidrio y su barrera de vapor no están en el presupuesto: sumalos si los vas a hacer.']],
  'mext-3': [['mam-com30']],
  'mext-4': [['mam-com15']],
  'mint-1': [['cs-tab-70-1x12']],
  'mint-2': [['mam-hue12']],
  'mint-4': [['mam-com15']],
  'los-1': [['ha-los']],
  'los-2': [['ha-lma']],
  'tcu-1': [['cub-mem', 'La aislación térmica y la barrera de vapor no están en el presupuesto: sumalas después desde el catálogo.']],
  'tcu-3': [['cub-cha']],
  'tcu-4': [['cub-tej', 'El presupuesto lleva lana de vidrio con foil en lugar de aislación rígida, y no incluye las alfajías.']],
};

export const optionDetail = (key: string, value: number): Detalle[] =>
  (DETAILS[`${key}-${value}`] ?? []).flatMap(([slug, nota]) => {
    const ficha = fichaBySlug(slug);
    return ficha ? [{ ficha, nota }] : [];
  });

export const OPTION_DETAIL_KEYS = Object.keys(DETAILS);
