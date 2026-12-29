import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AutosaveStatus, createAutosaver } from '../autosaver';

describe('createAutosaver', () => {
  beforeEach(() => { vi.useFakeTimers(); vi.spyOn(console, 'error').mockImplementation(() => {}); });
  afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });

  it('junta varios cambios seguidos y guarda solo el último', async () => {
    const saved: number[] = [];
    const a = createAutosaver(() => {}, 500);
    [1, 2, 3].forEach(n => a.schedule(async () => { saved.push(n); }));
    expect(a.hasUnsaved()).toBe(true);
    await vi.advanceTimersByTimeAsync(500);
    expect(saved).toEqual([3]);
    expect(a.hasUnsaved()).toBe(false);
  });

  it('al salir de la pantalla guarda sin esperar la demora', async () => {
    const save = vi.fn(async () => {});
    const a = createAutosaver(() => {}, 500);
    a.schedule(save);
    await a.flush();
    await vi.advanceTimersByTimeAsync(1000);
    expect(save).toHaveBeenCalledTimes(1);
  });

  it('no superpone guardados y termina con el valor más nuevo', async () => {
    const log: string[] = [];
    let release = () => {};
    const a = createAutosaver(() => {}, 500);
    a.schedule(() => new Promise<void>(r => { log.push('inicio 1'); release = () => { log.push('fin 1'); r(); }; }));
    await vi.advanceTimersByTimeAsync(500);
    a.schedule(async () => { log.push('2'); });
    await vi.advanceTimersByTimeAsync(500);
    expect(log).toEqual(['inicio 1']);
    release();
    await a.flush();
    expect(log).toEqual(['inicio 1', 'fin 1', '2']);
  });

  it('si falla, avisa, queda pendiente y se puede reintentar', async () => {
    const status: AutosaveStatus[] = [];
    let fail = true;
    const a = createAutosaver(s => status.push(s), 500);
    a.schedule(async () => { if (fail) throw new Error('sin conexión'); });
    await vi.advanceTimersByTimeAsync(500);
    expect(status.at(-1)).toBe('error');
    expect(a.hasUnsaved()).toBe(true);
    fail = false;
    await a.flush();
    expect(status.at(-1)).toBe('saved');
    expect(a.hasUnsaved()).toBe(false);
  });
});
