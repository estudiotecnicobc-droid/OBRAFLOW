import { describe, it, expect } from 'vitest';
import { buildTimeline, currentEntries, periodSummary, ObraLogEntry } from '../obraLog';
import type { Certificate, TaskProgressEntry } from '../planningHistoryService';

let n = 0;
const entry = (over: Partial<ObraLogEntry> = {}): ObraLogEntry => ({
  id: `e${++n}`, projectId: 'p', entryDate: '2026-12-16', kind: 'note', body: 'Texto', delayReason: null, lostDays: null,
  taskId: null, taskName: null, photoPaths: [], supersedesEntryId: null, correctionReason: null, createdBy: 'u',
  authorName: 'Juan', createdAt: `${over.entryDate ?? '2026-12-16'}T10:00:0${n % 10}Z`, ...over,
});
const tp = (id: string, taskId: string, measuredOn: string, pct: number, supersedes: string | null = null): TaskProgressEntry => ({
  id, taskId, taskName: `Tarea ${taskId}`, measuredOn, recordedAt: `${measuredOn}T12:00:00Z`, method: 'percent',
  quantityDone: null, workQuantity: null, cumulativePercent: pct, supersedesEntryId: supersedes, correctionReason: supersedes ? 'error' : null, note: null,
});

describe('currentEntries', () => {
  it('una corrección reemplaza a la original y guarda la cadena', () => {
    const a = entry({ id: 'a', body: 'Original' });
    const b = entry({ id: 'b', body: 'Corregida', supersedesEntryId: 'a', correctionReason: 'faltaba' });
    const c = entry({ id: 'c', body: 'Otra vez', supersedesEntryId: 'b', correctionReason: 'otra' });
    const cur = currentEntries([a, b, c, entry({ id: 'd' })]);
    expect(cur.map(e => e.id).sort()).toEqual(['c', 'd']);
    expect(cur.find(e => e.id === 'c')!.history.map(h => h.id)).toEqual(['a', 'b']);
  });
});

describe('buildTimeline', () => {
  const entries = [
    entry({ id: 'n1', entryDate: '2026-12-18', body: 'Encofrado terminado', photoPaths: ['x/a.jpg'] }),
    entry({ id: 'd1', entryDate: '2026-12-17', kind: 'delay', delayReason: 'rain', lostDays: 1 }),
    entry({ id: 'v1', entryDate: '2026-12-16', kind: 'visit' }),
  ];
  const taskProgress = [
    tp('t1', 'A', '2026-12-10', 40), tp('t2', 'A', '2026-12-18', 60), tp('t3', 'A', '2026-12-18', 100),
    tp('t4', 'A', '2026-12-18', 100, 't3'), // corrige t3 al mismo valor: no repite el evento
    tp('t5', 'B', '2026-12-16', 0),
  ];
  const cert = { id: 'c1', number: 2, status: 'issued', issuedAt: '2026-12-16T18:20:00Z', periodAmount: 1500000 } as Certificate;

  it('mezcla entradas, avances y certificados por día, del más nuevo al más viejo', () => {
    const days = buildTimeline({ entries, taskProgress, certificates: [cert] });
    expect(days.map(d => d.date)).toEqual(['2026-12-18', '2026-12-17', '2026-12-16', '2026-12-10']);
    const texts = days[0].items.map(i => (i.type === 'auto' ? i.text : i.entry.body));
    expect(texts).toContain('Tarea A: 40 % → 60 %');
    expect(texts).toContain('Tarea A: 60 % → 100 %');
    expect(texts).toContain('Encofrado terminado');
    expect(days[2].items.some(i => i.type === 'auto' && i.tone === 'certificate' && i.text.startsWith('Certificado N° 2'))).toBe(true);
    // una medición en 0 % no es un avance
    expect(days.flatMap(d => d.items).some(i => i.type === 'auto' && i.text.startsWith('Tarea B'))).toBe(false);
  });

  it('filtra y recorta el período', () => {
    expect(buildTimeline({ entries, taskProgress }, 'delays').flatMap(d => d.items).length).toBe(1);
    expect(buildTimeline({ entries, taskProgress }, 'photos').flatMap(d => d.items).length).toBe(1);
    expect(buildTimeline({ entries, taskProgress }, 'auto').every(d => d.items.every(i => i.type === 'auto'))).toBe(true);
    expect(buildTimeline({ entries, taskProgress }, 'all', '2026-12-17', '2026-12-17').map(d => d.date)).toEqual(['2026-12-17']);
  });

  it('sin avance por tareas usa el avance por ítem', () => {
    const days = buildTimeline({
      entries: [],
      itemProgress: [{ id: 'i1', budgetItemId: 'X', measuredOn: '2026-12-05', recordedAt: '2026-12-05T10:00:00Z', method: 'percent', quantityDone: null, budgetQuantity: null, cumulativePercent: 25, supersedesEntryId: null, correctionReason: null, note: null }],
      itemName: () => 'Revoque',
    });
    expect(days[0].items[0]).toMatchObject({ type: 'auto', text: 'Revoque: 0 % → 25 %' });
  });
});

describe('periodSummary', () => {
  it('cuenta entradas vigentes, fotos y días perdidos por motivo', () => {
    const s = periodSummary([
      entry({ id: 'a', kind: 'delay', delayReason: 'rain', lostDays: 1, photoPaths: ['1', '2'] }),
      entry({ id: 'b', kind: 'delay', delayReason: 'rain', lostDays: 0.5, supersedesEntryId: 'a', correctionReason: 'medio día', photoPaths: ['1', '2'] }),
      entry({ id: 'c', kind: 'delay', delayReason: 'material', lostDays: 2, entryDate: '2026-12-10' }),
      entry({ id: 'd', photoPaths: ['3'] }),
      entry({ id: 'e', entryDate: '2026-11-30' }),
    ], '2026-12-01', '2026-12-31');
    expect(s).toMatchObject({ entries: 3, photos: 3, lostDays: 2.5 });
    expect(s.lostByReason).toEqual([
      { reason: 'material', label: 'Falta de material', days: 2 },
      { reason: 'rain', label: 'Lluvia', days: 0.5 },
    ]);
  });
});
