// ---------------------------------------------------------------------------
// evmCurve — curva planificada (PV) y ejecutada (EV) a partir de la línea base
// fija y del registro de avance con fecha. Sin costo real (AC): no hay gastos
// cargados, así que no se calculan CPI, CV ni EAC.
//
// PV: el costo de cada ítem de la línea base se reparte en partes iguales entre
// sus días hábiles (el residuo de centavos va al último día). Un ítem sin días
// hábiles en su rango (hito) suma todo su costo el día de fin.
// EV(t): Σ costo base del ítem × % acumulado vigente a la fecha t.
// Todas las fechas son civiles 'YYYY-MM-DD' (sin zona horaria).
// ---------------------------------------------------------------------------

export interface CurveBaselineItem {
  sourceBudgetItemId: string;
  totalCost: number;
  startDate: string;
  endDate: string;
}

export interface CurveProgressEntry {
  id: string;
  budgetItemId: string;
  measuredOn: string;
  recordedAt: string;
  cumulativePercent: number;
  supersedesEntryId?: string | null;
}

export interface CurvePoint {
  date: string;
  label: string;
  PV: number;
  EV: number | null;
}

export interface CurveSummary {
  bac: number;
  pvToday: number;
  evToday: number;
  sv: number;
  /** null mientras no haya valor planificado (antes del primer día hábil con trabajo) */
  spi: number | null;
  plannedPercent: number;
  physicalPercent: number;
}

const cents = (n: number) => Math.round(n * 100);

export const parseCivil = (s: string): Date => new Date(s.slice(0, 10) + 'T00:00:00');

export const toCivil = (d: Date): string => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

export const addCivilDays = (s: string, n: number): string => {
  const d = parseCivil(s);
  d.setDate(d.getDate() + n);
  return toCivil(d);
};

/** Fecha de hoy en Buenos Aires, como 'YYYY-MM-DD'. */
export const todayInBuenosAires = (now: Date = new Date()): string =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Argentina/Buenos_Aires', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);

export function workingDaysBetween(start: string, end: string, workingDays: number[], holidays: Set<string>): string[] {
  const out: string[] = [];
  for (let d = start; d <= end; d = addCivilDays(d, 1)) {
    if (workingDays.includes(parseCivil(d).getDay()) && !holidays.has(d)) out.push(d);
  }
  return out;
}

/** Valor planificado por día, en centavos. */
export function plannedValueByDay(items: (CurveSpan & { sourceBudgetItemId?: string })[], workingDays: number[], holidays: string[]): Map<string, number> {
  const holidaySet = new Set(holidays);
  const byDay = new Map<string, number>();
  const add = (day: string, c: number) => byDay.set(day, (byDay.get(day) || 0) + c);
  for (const it of items) {
    const total = cents(it.totalCost);
    if (total === 0) continue;
    const days = workingDaysBetween(it.startDate, it.endDate, workingDays, holidaySet);
    if (days.length === 0) { add(it.endDate, total); continue; }
    const share = Math.floor(total / days.length);
    days.forEach((d, i) => add(d, i === days.length - 1 ? total - share * (days.length - 1) : share));
  }
  return byDay;
}

/** Entradas vigentes (no reemplazadas por una corrección), ordenadas por fecha de medición y de carga. */
export function effectiveEntries(entries: CurveProgressEntry[]): Map<string, CurveProgressEntry[]> {
  const superseded = new Set(entries.map(e => e.supersedesEntryId).filter(Boolean) as string[]);
  const byItem = new Map<string, CurveProgressEntry[]>();
  for (const e of entries) {
    if (superseded.has(e.id)) continue;
    if (!byItem.has(e.budgetItemId)) byItem.set(e.budgetItemId, []);
    byItem.get(e.budgetItemId)!.push(e);
  }
  for (const list of byItem.values()) {
    list.sort((a, b) => a.measuredOn === b.measuredOn ? a.recordedAt.localeCompare(b.recordedAt) : a.measuredOn.localeCompare(b.measuredOn));
  }
  return byItem;
}

/** % acumulado vigente de un ítem a una fecha (0 si no hay medición). */
export function percentAt(list: CurveProgressEntry[] | undefined, date: string): number {
  if (!list) return 0;
  let pct = 0;
  for (const e of list) {
    if (e.measuredOn > date) break;
    pct = e.cumulativePercent;
  }
  return pct;
}

/** Tramo de costo en el tiempo (una tarea, o un ítem fuera del plan repartido en todo el plazo). */
export interface CurveSpan {
  totalCost: number;
  startDate: string;
  endDate: string;
}

/**
 * Tramos de PV de una línea base con plan de tareas. El costo de cada ítem se
 * reparte entre sus tareas según el peso (en centavos, el residuo a la última);
 * cada tarea lo distribuye en sus días hábiles. Los ítems fuera del plan (costo
 * sin tiempo: gastos generales, seguros) se reparten parejo en todo el plazo.
 * La suma de los tramos es igual al total de la línea base.
 */
export function pvSpansFromPlan(params: {
  items: { sourceBudgetItemId: string; totalCost: number; scheduleStatus?: 'planned' | 'excluded' }[];
  tasks: { sourceTaskId: string; startDate: string; endDate: string }[];
  allocations: { sourceTaskId: string; sourceBudgetItemId: string; costWeight: number }[];
}): CurveSpan[] {
  const { items, tasks, allocations } = params;
  if (tasks.length === 0) return [];
  const taskById = new Map(tasks.map(t => [t.sourceTaskId, t]));
  const costByTask = new Map<string, number>();
  const start = tasks.reduce((m, t) => (t.startDate < m ? t.startDate : m), tasks[0].startDate);
  const end = tasks.reduce((m, t) => (t.endDate > m ? t.endDate : m), tasks[0].endDate);
  let spreadCents = 0;
  for (const item of items) {
    const total = cents(item.totalCost);
    const own = allocations.filter(a => a.sourceBudgetItemId === item.sourceBudgetItemId && taskById.has(a.sourceTaskId));
    if (own.length === 0 || item.scheduleStatus === 'excluded') { spreadCents += total; continue; }
    const weight = own.reduce((s, a) => s + a.costWeight, 0);
    let used = 0;
    own.forEach((a, i) => {
      const share = i === own.length - 1 ? total - used : Math.round(total * a.costWeight / weight);
      used += share;
      costByTask.set(a.sourceTaskId, (costByTask.get(a.sourceTaskId) || 0) + share);
    });
  }
  const spans: CurveSpan[] = [];
  costByTask.forEach((c, taskId) => {
    const t = taskById.get(taskId)!;
    spans.push({ totalCost: c / 100, startDate: t.startDate, endDate: t.endDate });
  });
  if (spreadCents > 0) spans.push({ totalCost: spreadCents / 100, startDate: start, endDate: end });
  return spans;
}

export function buildEvmCurve(params: {
  items: CurveBaselineItem[];
  entries: CurveProgressEntry[];
  workingDays: number[];
  holidays: string[];
  today: string;
  /** Tramos del plan de tareas; si no se dan, el PV sale de las fechas de cada ítem. */
  pvSpans?: CurveSpan[];
}): { points: CurvePoint[]; summary: CurveSummary } {
  const { items, entries, workingDays, holidays, today } = params;
  const bacCents = items.reduce((s, i) => s + cents(i.totalCost), 0);
  const bac = bacCents / 100;
  const spans: CurveSpan[] = params.pvSpans ?? items;
  if (items.length === 0 || spans.length === 0) {
    return { points: [], summary: { bac: 0, pvToday: 0, evToday: 0, sv: 0, spi: null, plannedPercent: 0, physicalPercent: 0 } };
  }

  const pvDay = plannedValueByDay(spans, workingDays, holidays);
  const byItem = effectiveEntries(entries);
  const start = spans.reduce((m, i) => (i.startDate < m ? i.startDate : m), spans[0].startDate);
  const end = spans.reduce((m, i) => (i.endDate > m ? i.endDate : m), spans[0].endDate);
  const last = today > end ? today : end;
  const sortedDays = [...pvDay.keys()].sort();

  const pvUntil = (date: string) => {
    let c = 0;
    for (const d of sortedDays) { if (d > date) break; c += pvDay.get(d)!; }
    return c / 100;
  };
  const evAt = (date: string) =>
    items.reduce((s, it) => s + cents(it.totalCost) * percentAt(byItem.get(it.sourceBudgetItemId), date) / 100, 0) / 100;

  const points: CurvePoint[] = [];
  let week = 0;
  for (let d = start; ; d = addCivilDays(d, 7), week++) {
    const date = d > last ? last : d;
    points.push({
      date,
      label: `Sem ${week}`,
      PV: Math.round(pvUntil(date)),
      EV: date <= today ? Math.round(evAt(date)) : null,
    });
    if (date >= last) break;
  }

  const pvToday = pvUntil(today);
  const evToday = evAt(today);
  return {
    points,
    summary: {
      bac,
      pvToday,
      evToday,
      sv: evToday - pvToday,
      spi: pvToday > 0 ? evToday / pvToday : null,
      plannedPercent: bac > 0 ? (pvToday / bac) * 100 : 0,
      physicalPercent: bac > 0 ? (evToday / bac) * 100 : 0,
    },
  };
}
