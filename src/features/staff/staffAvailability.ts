import { toLocalDate } from '../../../services/calculationService';
import { StaffBooking, StaffMember } from './staffTypes';

/** Período de una persona en una obra: de su primera a su última tarea pendiente. */
export interface StaffStay {
  projectId: string;
  projectName: string;
  start: string;
  end: string;
  tasks: StaffBooking[];
  /** Hoy tiene una tarea en esta obra. */
  now: boolean;
}

export interface StaffClash { a: StaffBooking; b: StaffBooking; start: string; end: string }

export function staffLabel(s: Pick<StaffMember, 'name' | 'trade' | 'kind' | 'teamSize'>): string {
  const base = s.name || `${s.trade ?? 'Personal'} (sin nombre)`;
  return s.kind === 'team' && s.teamSize ? `${base} · ${s.teamSize}` : base;
}

export const compareStaff = (a: StaffMember, b: StaffMember) =>
  (a.trade ?? '').localeCompare(b.trade ?? '', 'es', { sensitivity: 'base' }) || staffLabel(a).localeCompare(staffLabel(b), 'es');

const overlap = (a: { start: string; end: string }, b: { start: string; end: string }) =>
  (a.start <= b.end && b.start <= a.end
    ? { start: a.start > b.start ? a.start : b.start, end: a.end < b.end ? a.end : b.end } : null);

/** Otras tareas de la misma persona que se pisan con estas fechas. */
export function bookingsDuring(bookings: StaffBooking[], staffId: string, range: { start: string; end: string }, exceptTaskId?: string): StaffBooking[] {
  return bookings.filter(b => b.staffId === staffId && b.taskId !== exceptTaskId && overlap(b, range));
}

/** Obras donde la persona tiene tareas de hoy en adelante, por orden de inicio. Vacío: está libre. */
export function staysOf(bookings: StaffBooking[], staffId: string, today: string): StaffStay[] {
  const byProject = new Map<string, StaffStay>();
  bookings.filter(b => b.staffId === staffId && b.end >= today).forEach(b => {
    const stay = byProject.get(b.projectId)
      ?? { projectId: b.projectId, projectName: b.projectName, start: b.start, end: b.end, tasks: [], now: false };
    stay.start = b.start < stay.start ? b.start : stay.start;
    stay.end = b.end > stay.end ? b.end : stay.end;
    stay.now = stay.now || (b.start <= today && b.end >= today);
    stay.tasks.push(b);
    byProject.set(b.projectId, stay);
  });
  return [...byProject.values()].sort((a, b) => a.start.localeCompare(b.start));
}

/** Tareas en obras distintas que se pisan, de hoy en adelante. */
export function clashesOf(bookings: StaffBooking[], staffId: string, today: string): StaffClash[] {
  const own = bookings.filter(b => b.staffId === staffId && b.end >= today);
  const clashes: StaffClash[] = [];
  own.forEach((a, i) => own.slice(i + 1).forEach(b => {
    if (a.projectId === b.projectId) return;
    const range = overlap(a, b);
    if (range && range.end >= today) clashes.push({ a, b, ...range });
  }));
  return clashes.sort((x, y) => x.start.localeCompare(y.start));
}

export const shortDay = (iso: string) => toLocalDate(iso).toLocaleDateString('es-AR', { day: 'numeric', month: 'short' }).replace(/ de /g, ' ').replace('.', '');
export const dayRange = (r: { start: string; end: string }) => (r.start === r.end ? `el ${shortDay(r.start)}` : `${shortDay(r.start)} al ${shortDay(r.end)}`);
