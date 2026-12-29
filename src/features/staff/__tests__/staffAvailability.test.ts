import { describe, expect, it } from 'vitest';
import { bookingsDuring, clashesOf, staffLabel, staysOf } from '../staffAvailability';
import { StaffBooking } from '../staffTypes';

const b = (staffId: string, projectId: string, taskId: string, start: string, end: string): StaffBooking =>
  ({ staffId, projectId, projectName: `Obra ${projectId}`, taskId, taskName: `Tarea ${taskId}`, start, end });

const BOOKINGS = [
  b('luis', 'A', '1', '2027-01-04', '2027-01-08'),
  b('luis', 'A', '2', '2027-01-11', '2027-01-15'),
  b('luis', 'B', '3', '2027-01-15', '2027-01-20'),
  b('marta', 'B', '3', '2027-01-15', '2027-01-20'),
];

describe('disponibilidad del personal', () => {
  it('agrupa por obra las tareas pendientes y dice en cuál está hoy', () => {
    const stays = staysOf(BOOKINGS, 'luis', '2027-01-12');
    expect(stays.map(s => [s.projectId, s.start, s.end, s.now])).toEqual([
      ['A', '2027-01-11', '2027-01-15', true],
      ['B', '2027-01-15', '2027-01-20', false],
    ]);
  });

  it('quien ya terminó sus tareas está libre', () => {
    expect(staysOf(BOOKINGS, 'marta', '2027-01-21')).toEqual([]);
    expect(staysOf(BOOKINGS, 'nadie', '2027-01-01')).toEqual([]);
  });

  it('avisa la superposición entre obras aunque sea de un solo día', () => {
    const clashes = clashesOf(BOOKINGS, 'luis', '2027-01-01');
    expect(clashes).toHaveLength(1);
    expect([clashes[0].start, clashes[0].end]).toEqual(['2027-01-15', '2027-01-15']);
    expect(clashesOf(BOOKINGS, 'marta', '2027-01-01')).toEqual([]);
    expect(clashesOf(BOOKINGS, 'luis', '2027-01-16')).toEqual([]);
  });

  it('dos tareas a la vez en la misma obra no son un choque de obras', () => {
    expect(clashesOf([b('x', 'A', '1', '2027-01-04', '2027-01-08'), b('x', 'A', '2', '2027-01-05', '2027-01-06')], 'x', '2027-01-01')).toEqual([]);
  });

  it('busca qué hace en unas fechas, sin contar la propia tarea', () => {
    expect(bookingsDuring(BOOKINGS, 'luis', { start: '2027-01-08', end: '2027-01-11' }, '1').map(x => x.taskId)).toEqual(['2']);
  });

  it('nombra a quien no tiene nombre por su oficio', () => {
    expect(staffLabel({ kind: 'person', trade: 'Electricista' })).toBe('Electricista (sin nombre)');
    expect(staffLabel({ kind: 'team', name: 'Equipo Ramón', teamSize: 3 })).toBe('Equipo Ramón · 3');
  });
});
