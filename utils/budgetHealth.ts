// Salud del presupuesto: detecta datos faltantes y números que no cierran.
// Función pura (sin React ni Supabase) para poder testearla.

import { sameWork } from '../src/features/quickBudget/taskFamilies';

export interface HealthRow {
  itemId: string;
  /** Tarea del catálogo (para detectar repetidas). */
  taskId?: string;
  /** Código de la tarea (para detectar tareas equivalentes con otro nombre). */
  code?: string;
  /** Rubro donde se muestra el ítem (para comparar precios entre ítems equivalentes). */
  rubro?: string;
  name: string;
  unit: string;
  quantity: number;
  /** Costo directo unitario (materiales + equipos + fijos + mano de obra). */
  unitCost: number;
  /** Parte de mano de obra del costo unitario. */
  unitLabor?: number;
  /** Cantidad de materiales (o subcontratos) en el análisis de precio. */
  materialLines?: number;
  /** Costo directo total del ítem. */
  total: number;
  /** El APU tiene recursos faltantes o sin precio. */
  apuHasMissing: boolean;
  /** Total de la planilla de medición, si el ítem tiene planilla. */
  measuredQuantity?: number;
  /** Cantidad que propuso el presupuesto rápido al agregar el ítem. */
  referenceQuantity?: number;
}

export type HealthIssueId =
  | 'sin_precio'
  | 'posible_coma'
  | 'cantidad_cero'
  | 'apu_incompleto'
  | 'medido_distinto'
  | 'concentracion'
  | 'desproporcion'
  | 'superficie_planta'
  | 'pu_atipico'
  | 'repetida'
  | 'equivalente'
  | 'sin_mano_obra';

export interface HealthIssue {
  id: HealthIssueId;
  level: 'error' | 'warning';
  /** Texto de la franja, ya con la cantidad de ítems. */
  title: string;
  /** Qué hacer, en una línea. */
  hint: string;
  itemIds: string[];
}

const EPS = 0.005;
/** Un ítem que se lleva más de esta fracción del costo directo merece una revisión. */
export const CONCENTRATION_SHARE = 0.5;
/** Mínimo de ítems para evaluar la concentración (en presupuestos chicos es normal). */
export const CONCENTRATION_MIN_ITEMS = 5;
/** Cantidad máxima razonable por m² de superficie de la obra, según la unidad del ítem. */
/** Un P.U. que se aparta más de este factor de la mediana de su grupo (mismo rubro y unidad) es atípico. */
export const PU_OUTLIER_FACTOR = 5;
/** Mínimo de precios distintos en el grupo para comparar. */
export const PU_OUTLIER_MIN_GROUP = 4;
/** Mínimo de materiales para exigir mano de obra (con menos, es provisión o subcontrato). */
export const MIN_MATERIALS_FOR_LABOR = 2;
export const MAX_QTY_PER_SURFACE: Record<'m2' | 'm3' | 'ml', number> = { m2: 12, m3: 3, ml: 25 };
/**
 * Trabajos que se miden en planta (losas, contrapisos, carpetas, pisos, cielorrasos): no pueden
 * superar mucho la superficie de la obra. Las cubiertas tienen más margen por aleros y pendiente.
 */
const PLAN_AREA = /\blosa|capa de compresi|contrapiso|carpeta|\bpisos?\b|porcelanato|cielorraso|entrepiso/i;
const ROOF_AREA = /cubierta|\bchapa|\bteja|membrana|azotea|\btecho/i;
export const MAX_PLAN_AREA_FACTOR = 1.5;
export const MAX_ROOF_AREA_FACTOR = 2;
/** Superficie en planta máxima razonable para un ítem en m², o null si no es un trabajo en planta. */
export function maxPlanArea(name: string, surface: number): number | null {
  if (ROOF_AREA.test(name)) return surface * MAX_ROOF_AREA_FACTOR;
  if (PLAN_AREA.test(name)) return surface * MAX_PLAN_AREA_FACTOR;
  return null;
}

/** «m²», «M2», «m2.» → «m2»; «m», «ml», «m.l.» → «ml». */
export function normalizeUnit(unit: string): 'm2' | 'm3' | 'ml' | null {
  const u = (unit || '').toLowerCase().replace(/[.\s]/g, '').replace('²', '2').replace('³', '3');
  if (u === 'm2') return 'm2';
  if (u === 'm3') return 'm3';
  if (u === 'm' || u === 'ml') return 'ml';
  return null;
}

/** «gl», «global», «gl.»: montos globales (trámites, honorarios, provisiones), sin cuadrilla propia. */
export function isGlobalUnit(unit: string): boolean {
  const u = (unit || '').toLowerCase().replace(/[.\s]/g, '');
  return u === 'gl' || u === 'global';
}

/** La cantidad es la de la planilla multiplicada por 10, 100 o 1000 (típico de «2,5» leído como 25). */
export function looksLikeCommaError(quantity: number, measured: number): boolean {
  if (!(measured > 0) || !(quantity > 0)) return false;
  const ratio = quantity / measured;
  return [10, 100, 1000].some(f => Math.abs(ratio - f) / f < 0.01);
}

/** Valor central (cantidad impar) o los dos valores centrales (cantidad par). */
const middleValues = (xs: number[]): number[] => {
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? [s[m]] : [s[m - 1], s[m]];
};

/**
 * Ítems cuyo P.U. se aparta más de `PU_OUTLIER_FACTOR` veces de los demás ítems de su rubro y unidad.
 * Se compara cada precio con el centro de los OTROS precios distintos del grupo: así una tarea
 * repetida (tres ítems con el mismo P.U.) cuenta una sola vez y no arrastra la referencia.
 */
export function findUnitPriceOutliers(rows: HealthRow[]): string[] {
  const groups = new Map<string, HealthRow[]>();
  for (const r of rows) {
    // Solo unidades de medida (m², m³, ml): con unidades o globales los ítems de un mismo rubro no son
    // comparables (un pilar de acometida contra una caja de pase, un trámite contra un registro fotográfico).
    const unit = normalizeUnit(r.unit);
    if (!(r.unitCost > 0) || !r.rubro || !unit) continue;
    const key = `${r.rubro}|${unit}`;
    groups.set(key, [...(groups.get(key) ?? []), r]);
  }
  const cents = (x: number) => Math.round(x * 100);
  const out: string[] = [];
  for (const g of groups.values()) {
    const distinct = [...new Set(g.map(r => cents(r.unitCost)))];
    if (distinct.length < PU_OUTLIER_MIN_GROUP) continue;
    for (const r of g) {
      const own = cents(r.unitCost);
      const refs = middleValues(distinct.filter(c => c !== own));
      // Con dos valores centrales (grupos con dos niveles de precio) se compara con el más cercano:
      // solo es atípico lo que está lejos de ambos.
      const deviation = Math.min(...refs.map(ref => Math.max(own / ref, ref / own)));
      if (deviation > PU_OUTLIER_FACTOR) out.push(r.itemId);
    }
  }
  return out;
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** Clave de un aviso descartado por el usuario para un ítem. */
export const ignoreKey = (issueId: HealthIssueId, itemId: string) => `${issueId}:${itemId}`;

export function analyzeBudgetHealth(
  rows: HealthRow[],
  opts: { surface?: number; ignored?: ReadonlySet<string> } = {},
): HealthIssue[] {
  const ids = (pred: (r: HealthRow) => boolean) => rows.filter(pred).map(r => r.itemId);
  const issues: HealthIssue[] = [];
  const push = (issue: Omit<HealthIssue, 'title'> & { title: (n: number) => string }) => {
    const itemIds = opts.ignored ? issue.itemIds.filter(id => !opts.ignored!.has(ignoreKey(issue.id, id))) : issue.itemIds;
    if (itemIds.length) issues.push({ ...issue, itemIds, title: issue.title(itemIds.length) });
  };

  const isOutOfSync = (r: HealthRow) =>
    r.measuredQuantity !== undefined && Math.abs(r.measuredQuantity - r.quantity) > EPS;
  // Sin planilla, se compara con lo que propuso el presupuesto rápido. Una referencia de 1
  // (un global, una unidad) no sirve: pasar de 1 a 10 artefactos es un cambio normal.
  const referenceOf = (r: HealthRow) =>
    r.measuredQuantity ?? (r.referenceQuantity !== undefined && r.referenceQuantity !== 1 ? r.referenceQuantity : undefined);
  const isComma = (r: HealthRow) => {
    const ref = referenceOf(r);
    return ref !== undefined && looksLikeCommaError(r.quantity, ref);
  };
  const commaFromQuick = rows.some(r => r.measuredQuantity === undefined && isComma(r));

  push({
    id: 'sin_precio', level: 'error',
    itemIds: ids(r => r.quantity > 0 && !(r.unitCost > 0)),
    title: n => `${plural(n, 'ítem', 'ítems')} sin precio`,
    hint: 'Suman $0 al total. Revisá el análisis de precio de la tarea.',
  });
  push({
    id: 'posible_coma', level: 'error',
    itemIds: ids(isComma),
    title: n => `${plural(n, 'cantidad parece', 'cantidades parecen')} multiplicada${n === 1 ? '' : 's'} por 10, 100 o 1000`,
    hint: commaFromQuick
      ? 'Puede ser un decimal mal cargado (por ejemplo, 25 en lugar de 2,5). Compará con la cantidad que propuso el presupuesto rápido o con la planilla de medición.'
      : 'Puede ser un decimal mal cargado (por ejemplo, 25 en lugar de 2,5). Compará con la planilla de medición.',
  });
  push({
    id: 'cantidad_cero', level: 'warning',
    itemIds: ids(r => !(r.quantity > 0)),
    title: n => `${plural(n, 'ítem', 'ítems')} con cantidad 0`,
    hint: 'No suman al presupuesto. Cargá la cantidad o eliminalos.',
  });
  push({
    id: 'apu_incompleto', level: 'warning',
    itemIds: ids(r => r.apuHasMissing && r.unitCost > 0),
    title: n => `${plural(n, 'ítem', 'ítems')} con recursos sin precio en su análisis`,
    hint: 'El costo queda por debajo del real. Cargá los precios en el catálogo o en Personal y cuadrillas.',
  });
  push({
    id: 'medido_distinto', level: 'warning',
    itemIds: ids(r => isOutOfSync(r) && !isComma(r)),
    title: n => `${plural(n, 'cantidad no coincide', 'cantidades no coinciden')} con su planilla de medición`,
    hint: 'Abrí la planilla y tocá «Usar la planilla», o ajustá las líneas.',
  });

  const outliers = new Set(findUnitPriceOutliers(rows));
  push({
    id: 'pu_atipico', level: 'warning',
    itemIds: ids(r => outliers.has(r.itemId)),
    title: n => `${plural(n, 'precio unitario muy distinto', 'precios unitarios muy distintos')} de ítems similares del mismo rubro`,
    hint: `Su P.U. es más de ${PU_OUTLIER_FACTOR} veces mayor o menor que el de los demás ítems del rubro en la misma unidad (m², m³ o ml). Revisá el análisis de precio.`,
  });

  const taskCount = new Map<string, number>();
  for (const r of rows) if (r.taskId) taskCount.set(r.taskId, (taskCount.get(r.taskId) ?? 0) + 1);
  push({
    id: 'repetida', level: 'warning',
    itemIds: ids(r => !!r.taskId && (taskCount.get(r.taskId) ?? 0) > 1),
    title: n => `${plural(n, 'ítem repite', 'ítems repiten')} una tarea que ya está en el presupuesto`,
    hint: 'Si es intencional (por ejemplo, por sector), conviene diferenciar el nombre. El calculador no actualiza tareas repetidas.',
  });

  // Dos tareas distintas que hacen el mismo trabajo (otro código u otro nombre): se cobra dos veces.
  const equivalent = findEquivalentItems(rows);
  push({
    id: 'equivalente', level: 'warning',
    itemIds: ids(r => equivalent.has(r.itemId)),
    title: n => `${plural(n, 'ítem hace', 'ítems hacen')} el mismo trabajo que otro del presupuesto${equivalentNames(rows, equivalent)}`,
    hint: 'Por ejemplo, dos limpiezas finales o la pintura de dos plantillas. Dejá uno solo, o ignoralo si son sectores distintos.',
  });

  push({
    id: 'sin_mano_obra', level: 'warning',
    // Con un solo recurso suele ser una provisión, un trámite o un subcontrato (volquete, planos, mesada):
    // no lleva cuadrilla propia. Con dos o más materiales (hormigón, acero, ladrillos) sí debería.
    itemIds: ids(r => r.quantity > 0 && r.unitCost > 0 && r.unitLabor !== undefined && !(r.unitLabor > 0)
      && (r.materialLines ?? 0) >= MIN_MATERIALS_FOR_LABOR && !isGlobalUnit(r.unit)),
    title: n => `${plural(n, 'ítem', 'ítems')} sin mano de obra`,
    hint: 'Lleva varios materiales pero ninguna cuadrilla. Cargá la mano de obra en su análisis; si la hace un subcontratista, ignoralo.',
  });

  const grand = rows.reduce((s, r) => s + (r.total > 0 ? r.total : 0), 0);
  if (rows.length >= CONCENTRATION_MIN_ITEMS && grand > 0) {
    push({
      id: 'concentracion', level: 'warning',
      itemIds: ids(r => r.total / grand > CONCENTRATION_SHARE),
      title: () => 'Un ítem concentra más de la mitad del costo directo',
      hint: 'Puede ser correcto, pero conviene revisar su cantidad y su precio.',
    });
  }

  const surface = opts.surface ?? 0;
  if (surface > 0) {
    push({
      id: 'desproporcion', level: 'warning',
      itemIds: ids(r => {
        const u = normalizeUnit(r.unit);
        return !!u && r.quantity > surface * MAX_QTY_PER_SURFACE[u];
      }),
      title: n => `${plural(n, 'cantidad parece', 'cantidades parecen')} excesiva${n === 1 ? '' : 's'} para una obra de ${surface.toLocaleString('es-AR')} m²`,
      hint: 'Revisá la cantidad y la unidad del ítem.',
    });
    const oversized = rows.filter(r => {
      if (normalizeUnit(r.unit) !== 'm2') return false;
      const max = maxPlanArea(r.name, surface);
      return max !== null && r.quantity > max + EPS && !opts.ignored?.has(ignoreKey('superficie_planta', r.itemId));
    });
    push({
      id: 'superficie_planta', level: 'error',
      itemIds: oversized.map(r => r.itemId),
      title: n => `${plural(n, 'ítem en planta supera', 'ítems en planta superan')} la superficie de la obra (${surface.toLocaleString('es-AR')} m²): ${oversized.slice(0, 3).map(r => `${r.name} ${r.quantity.toLocaleString('es-AR')} m²`).join(', ')}${oversized.length > 3 ? '…' : ''}`,
      hint: 'Una losa, un contrapiso o un piso no pueden medir mucho más que la obra: corregí la cantidad o la superficie de la obra.',
    });
  }

  return issues;
}

/**
 * Ítems con otra tarea que hace el mismo trabajo: mismo nombre sin lo que va entre paréntesis o la
 * misma familia de tareas (por código). Los ítems de una misma tarea ya los marca «repetida».
 */
export function findEquivalentItems(rows: HealthRow[]): Set<string> {
  const out = new Set<string>();
  for (let i = 0; i < rows.length; i++) {
    for (let j = i + 1; j < rows.length; j++) {
      const a = rows[i], b = rows[j];
      // Sin tarea no se sabe qué trabajo es; con la misma tarea ya avisa «repetida».
      if (!a.taskId || !b.taskId || a.taskId === b.taskId) continue;
      if (!(a.quantity > 0) || !(b.quantity > 0)) continue;
      if (sameWork({ name: a.name, code: a.code }, { name: b.name, code: b.code })) {
        out.add(a.itemId);
        out.add(b.itemId);
      }
    }
  }
  return out;
}

function equivalentNames(rows: HealthRow[], ids: Set<string>): string {
  const names = [...new Set(rows.filter(r => ids.has(r.itemId)).map(r => r.name))];
  return names.length && names.length <= 6 ? `: ${names.join(', ')}` : '';
}
