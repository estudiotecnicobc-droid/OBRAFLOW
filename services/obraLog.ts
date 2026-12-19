// Bitácora de obra: tipos y armado de la línea de tiempo (sin acceso a la base, para poder probarlo).
import type { Baseline, Certificate, ProgressEntry, TaskProgressEntry } from './planningHistoryService';
import { toLocalDate } from './calculationService';

export type ObraLogKind = 'note' | 'delay' | 'visit' | 'reception' | 'incident';
export type DelayReason = 'rain' | 'material' | 'labor' | 'permit' | 'client' | 'other';

export const KIND_LABEL: Record<ObraLogKind, string> = {
  note: 'Nota', delay: 'Demora', visit: 'Visita o inspección', reception: 'Recepción', incident: 'Incidente',
};
export const DELAY_LABEL: Record<DelayReason, string> = {
  rain: 'Lluvia', material: 'Falta de material', labor: 'Falta de personal', permit: 'Trámite o inspección',
  client: 'Pedido del comitente', other: 'Otro',
};

export interface ObraLogEntry {
  id: string;
  projectId: string;
  entryDate: string;
  kind: ObraLogKind;
  body: string;
  delayReason: DelayReason | null;
  lostDays: number | null;
  taskId: string | null;
  taskName: string | null;
  photoPaths: string[];
  supersedesEntryId: string | null;
  correctionReason: string | null;
  createdBy: string | null;
  authorName: string | null;
  createdAt: string;
}

/** Entrada vigente: la última corrección de cada cadena, con la original y las anteriores. */
export interface CurrentEntry extends ObraLogEntry {
  /** Versiones reemplazadas, de la más vieja a la más nueva (vacío si nunca se corrigió). */
  history: ObraLogEntry[];
}

/** Las entradas vigentes: cada corrección reemplaza a la que corrige. */
export function currentEntries(entries: ObraLogEntry[]): CurrentEntry[] {
  const byId = new Map(entries.map(e => [e.id, e]));
  const replaced = new Set(entries.map(e => e.supersedesEntryId).filter((x): x is string => !!x));
  return entries
    .filter(e => !replaced.has(e.id))
    .map(e => {
      const history: ObraLogEntry[] = [];
      let prev = e.supersedesEntryId ? byId.get(e.supersedesEntryId) : undefined;
      while (prev && history.length < 50) {
        history.unshift(prev);
        prev = prev.supersedesEntryId ? byId.get(prev.supersedesEntryId) : undefined;
      }
      return { ...e, history };
    });
}

// ── Línea de tiempo ─────────────────────────────────────────────────────────

export type TimelineFilter = 'all' | 'entries' | 'auto' | 'delays' | 'photos';

export type TimelineItem =
  | { type: 'entry'; date: string; sortKey: string; entry: CurrentEntry }
  | { type: 'auto'; date: string; sortKey: string; label: string; text: string; tone: 'progress' | 'certificate' | 'baseline' };

export interface TimelineDay { date: string; items: TimelineItem[] }

const round = (n: number) => Math.round(n * 10) / 10;
const pctText = (n: number) => `${round(n).toLocaleString('es-AR')} %`;

/**
 * Avances de una medición vigente a otra (sin las reemplazadas por una corrección), por tarea o
 * por ítem: «Mampostería: 40 % → 60 %».
 */
function progressEvents<T extends { id: string; measuredOn: string; recordedAt: string; cumulativePercent: number; supersedesEntryId: string | null }>(
  entries: T[], keyOf: (e: T) => string, nameOf: (e: T) => string,
): TimelineItem[] {
  const superseded = new Set(entries.map(e => e.supersedesEntryId).filter(Boolean));
  const vigentes = entries.filter(e => !superseded.has(e.id))
    .sort((a, b) => a.measuredOn.localeCompare(b.measuredOn) || a.recordedAt.localeCompare(b.recordedAt));
  const last = new Map<string, number>();
  const items: TimelineItem[] = [];
  vigentes.forEach(e => {
    const key = keyOf(e);
    const before = last.get(key) ?? 0;
    last.set(key, e.cumulativePercent);
    if (e.cumulativePercent === before) return;
    items.push({
      type: 'auto', date: e.measuredOn, sortKey: e.recordedAt, label: 'Avance', tone: 'progress',
      text: `${nameOf(e)}: ${pctText(before)} → ${pctText(e.cumulativePercent)}`,
    });
  });
  return items;
}

export interface TimelineSources {
  entries: ObraLogEntry[];
  taskProgress?: TaskProgressEntry[];
  /** Avance por ítem: solo se muestra si la obra no mide por tareas. */
  itemProgress?: ProgressEntry[];
  itemName?: (budgetItemId: string) => string;
  certificates?: Certificate[];
  baselines?: Baseline[];
  money?: (n: number) => string;
}

/** Línea de tiempo de la obra, de la fecha más nueva a la más vieja, con el filtro y el período. */
export function buildTimeline(src: TimelineSources, filter: TimelineFilter = 'all', from?: string, to?: string): TimelineDay[] {
  const items: TimelineItem[] = [];
  currentEntries(src.entries).forEach(entry => items.push({ type: 'entry', date: entry.entryDate, sortKey: entry.createdAt, entry }));
  const task = src.taskProgress ?? [];
  if (task.length > 0) {
    items.push(...progressEvents(task, e => e.taskId, e => e.taskName || 'Tarea'));
  } else if (src.itemProgress?.length) {
    items.push(...progressEvents(src.itemProgress, e => e.budgetItemId, e => src.itemName?.(e.budgetItemId) || 'Ítem'));
  }
  const money = src.money ?? ((n: number) => `$ ${Math.round(n).toLocaleString('es-AR')}`);
  (src.certificates ?? []).forEach(c => {
    const date = c.issuedAt.slice(0, 10);
    items.push({
      type: 'auto', date, sortKey: c.issuedAt, label: 'Certificado', tone: 'certificate',
      text: `Certificado N° ${c.number} emitido por ${money(c.periodAmount)}${c.status === 'voided' ? ' (anulado)' : c.status === 'approved' ? ' · aprobado' : ''}`,
    });
  });
  (src.baselines ?? []).forEach(b => items.push({
    type: 'auto', date: b.createdAt.slice(0, 10), sortKey: b.createdAt, label: 'Línea base', tone: 'baseline',
    text: `Se fijó «${b.name || 'Plan Base'}» · fin ${toLocalDate(b.scheduleEnd).toLocaleDateString('es-AR')}`,
  }));

  const keep = (it: TimelineItem) => {
    if (from && it.date < from) return false;
    if (to && it.date > to) return false;
    if (filter === 'entries') return it.type === 'entry';
    if (filter === 'auto') return it.type === 'auto';
    if (filter === 'delays') return it.type === 'entry' && it.entry.kind === 'delay';
    if (filter === 'photos') return it.type === 'entry' && it.entry.photoPaths.length > 0;
    return true;
  };
  const byDay = new Map<string, TimelineItem[]>();
  items.filter(keep).forEach(it => byDay.set(it.date, [...(byDay.get(it.date) ?? []), it]));
  return [...byDay.entries()]
    .sort((a, b) => b[0].localeCompare(a[0]))
    .map(([date, list]) => ({ date, items: list.sort((a, b) => b.sortKey.localeCompare(a.sortKey)) }));
}

export interface PeriodSummary {
  entries: number;
  photos: number;
  lostDays: number;
  lostByReason: { reason: DelayReason; label: string; days: number }[];
}

/** Resumen del período: entradas vigentes, fotos y días perdidos por motivo. */
export function periodSummary(entries: ObraLogEntry[], from?: string, to?: string): PeriodSummary {
  const list = currentEntries(entries).filter(e => (!from || e.entryDate >= from) && (!to || e.entryDate <= to));
  const byReason = new Map<DelayReason, number>();
  list.forEach(e => {
    if (e.kind === 'delay' && e.delayReason && e.lostDays) byReason.set(e.delayReason, (byReason.get(e.delayReason) ?? 0) + Number(e.lostDays));
  });
  const lostByReason = [...byReason.entries()]
    .map(([reason, days]) => ({ reason, label: DELAY_LABEL[reason], days: round(days) }))
    .sort((a, b) => b.days - a.days);
  return {
    entries: list.length,
    photos: list.reduce((n, e) => n + e.photoPaths.length, 0),
    lostDays: round(lostByReason.reduce((n, r) => n + r.days, 0)),
    lostByReason,
  };
}

export const dayLabel = (iso: string) => {
  const s = toLocalDate(iso).toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long' });
  return s.charAt(0).toUpperCase() + s.slice(1);
};
