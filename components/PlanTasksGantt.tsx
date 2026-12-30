import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CalendarDays } from 'lucide-react';
import { Holiday, LinkType, PlanTask, ProjectPlan } from '../types';
import { ScheduleResult } from '../services/scheduleEngine';
import { useIsMobile } from '../hooks/useMediaQuery';

// ─── Gantt del plan de tareas ─────────────────────────────────────────────────
// Una fila por tarea (agrupadas por rubro), barras de ejecución,
// esperas rayadas, hitos como rombo, vínculos y ruta crítica. Tocar una barra abre el
// diálogo de fechas; el resto de la edición se hace en la lista de tareas.

interface Props {
  plan: ProjectPlan;
  schedule: Map<string, ScheduleResult>;
  critical: Set<string>;
  startDate: string;
  workingDays: number[];
  holidays: Holiday[];
  /** Color por ítem desdoblado: las partes de un mismo ítem comparten tono. */
  splitItemOf: Map<string, string>;
  /** % de avance vigente por tarea: se pinta dentro de la barra. */
  progress?: Map<string, number>;
  /** Fechas de cada tarea en la línea base vigente (se dibujan debajo de la barra). */
  baseline?: Map<string, { start: string; end: string }>;
  onSelect?: (taskId: string) => void;
  /** Tocar la barra: cambiar las fechas de la tarea. */
  onEditDates?: (taskId: string) => void;
}

type Scale = 'day' | 'week' | 'month';
const PX: Record<Scale, number> = { day: 26, week: 9, month: 3.2 };
const ROW = 30;
const GROUP = 22;
const HEADER = 44;
const MS_DAY = 86400000;
const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

const utc = (s: string) => { const [y, m, d] = s.split('-').map(Number); return Date.UTC(y, m - 1, d); };
const iso = (t: number) => new Date(t).toISOString().slice(0, 10);
const offset = (from: string, to: string) => Math.round((utc(to) - utc(from)) / MS_DAY);
const todayIso = () => { const d = new Date(); return iso(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())); };

type Row = { kind: 'group'; label: string; y: number } | { kind: 'task'; task: PlanTask; y: number };

export const PlanTasksGantt: React.FC<Props> = ({ plan, schedule, critical, startDate, workingDays, holidays, splitItemOf, progress, baseline, onSelect, onEditDates }) => {
  const isMobile = useIsMobile();
  const [scale, setScale] = useState<Scale>('week');
  const [showLinks, setShowLinks] = useState(true);
  const [showCritical, setShowCritical] = useState(true);
  const [showBaseline, setShowBaseline] = useState(true);
  const scroller = useRef<HTMLDivElement>(null);
  const left = isMobile ? 128 : 260;
  const px = PX[scale];

  const { rows, height } = useMemo(() => {
    const out: Row[] = [];
    let y = 0;
    let last: string | undefined;
    plan.tasks.forEach(task => {
      if (task.rubro && task.rubro !== last) {
        out.push({ kind: 'group', label: task.rubro, y });
        y += GROUP;
        last = task.rubro;
      }
      out.push({ kind: 'task', task, y });
      y += ROW;
    });
    return { rows: out, height: y };
  }, [plan.tasks]);

  const range = useMemo(() => {
    let min = startDate;
    let max = startDate;
    schedule.forEach(s => { if (s.start < min) min = s.start; if (s.end > max) max = s.end; });
    baseline?.forEach(b => { if (b.start < min) min = b.start; if (b.end > max) max = b.end; });
    // Margen: desde el lunes anterior y una semana después del fin.
    const first = utc(min) - ((new Date(utc(min)).getUTCDay() + 6) % 7) * MS_DAY;
    const days = Math.max(14, Math.round((utc(max) - first) / MS_DAY) + 8);
    return { from: iso(first), days };
  }, [schedule, startDate, baseline]);

  const width = range.days * px;
  const x = (date: string) => offset(range.from, date) * px;
  const today = todayIso();
  const todayX = today >= range.from && offset(range.from, today) <= range.days ? x(today) + px / 2 : null;

  const yOf = useMemo(() => {
    const m = new Map<string, number>();
    rows.forEach(r => { if (r.kind === 'task') m.set(r.task.id, r.y + ROW / 2); });
    return m;
  }, [rows]);

  const holidaySet = useMemo(() => new Set(holidays.map(h => h.date)), [holidays]);
  const offDays = useMemo(() => {
    if (scale !== 'day') return [];
    const out: number[] = [];
    for (let i = 0; i < range.days; i++) {
      const d = iso(utc(range.from) + i * MS_DAY);
      if (!workingDays.includes(new Date(utc(d)).getUTCDay()) || holidaySet.has(d)) out.push(i);
    }
    return out;
  }, [scale, range, workingDays, holidaySet]);

  const ticks = useMemo(() => {
    const months: { x: number; label: string }[] = [];
    const minor: { x: number; label: string }[] = [];
    for (let i = 0; i < range.days; i++) {
      const t = utc(range.from) + i * MS_DAY;
      const d = new Date(t);
      if (d.getUTCDate() === 1 || i === 0) months.push({ x: i * px, label: `${MONTHS[d.getUTCMonth()]} ${String(d.getUTCFullYear()).slice(2)}` });
      if (scale === 'day') minor.push({ x: i * px, label: String(d.getUTCDate()) });
      else if (scale === 'week' && d.getUTCDay() === 1) minor.push({ x: i * px, label: `${d.getUTCDate()}/${d.getUTCMonth() + 1}` });
    }
    return { months, minor };
  }, [range, px, scale]);

  const goToday = () => {
    if (todayX === null || !scroller.current) return;
    scroller.current.scrollTo({ left: Math.max(0, todayX - scroller.current.clientWidth / 3), behavior: 'smooth' });
  };

  // Al abrir, mostrar desde el inicio de obra.
  useEffect(() => { scroller.current?.scrollTo({ left: 0 }); }, [scale]);

  const tone = (task: PlanTask) => {
    if (showCritical && critical.has(task.id)) return { bar: 'bg-red-500', soft: 'bg-red-100 border-red-300', text: 'text-red-700' };
    if (splitItemOf.has(task.id)) return { bar: 'bg-indigo-500', soft: 'bg-indigo-100 border-indigo-300', text: 'text-indigo-700' };
    return { bar: 'bg-blue-500', soft: 'bg-blue-100 border-blue-300', text: 'text-blue-700' };
  };

  const links = showLinks ? plan.dependencies.flatMap(d => {
    const a = schedule.get(d.predecessorId);
    const b = schedule.get(d.successorId);
    const ya = yOf.get(d.predecessorId);
    const yb = yOf.get(d.successorId);
    if (!a || !b || ya === undefined || yb === undefined) return [];
    const fromEnd = d.linkType === LinkType.FS || d.linkType === LinkType.FF;
    const toEnd = d.linkType === LinkType.FF || d.linkType === LinkType.SF;
    const x1 = fromEnd ? x(a.end) + px : x(a.start);
    const x2 = toEnd ? x(b.end) + px : x(b.start);
    const mid = Math.max(x1 + 6, Math.min(x2 - 6, x1 + 10));
    const crit = showCritical && critical.has(d.predecessorId) && critical.has(d.successorId);
    return [{ key: `${d.predecessorId}>${d.successorId}`, path: `M${x1},${ya} H${mid} V${yb} H${x2}`, crit }];
  }) : [];

  const seg = (active: boolean) => `px-2 py-1 text-[11px] font-bold rounded-md ${active ? 'bg-blue-100 text-blue-700' : 'text-slate-500 hover:bg-slate-100'}`;

  return (
    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
      <div className="flex flex-wrap items-center gap-2 px-3 py-2 border-b border-slate-200 bg-slate-50">
        <div className="flex bg-white border border-slate-200 rounded-lg p-0.5">
          {(['day', 'week', 'month'] as Scale[]).map(s => (
            <button key={s} onClick={() => setScale(s)} className={seg(scale === s)}>{s === 'day' ? 'Días' : s === 'week' ? 'Semanas' : 'Meses'}</button>
          ))}
        </div>
        <label className="flex items-center gap-1 text-[11px] text-slate-600"><input type="checkbox" checked={showCritical} onChange={e => setShowCritical(e.target.checked)} /> Ruta crítica</label>
        <label className="flex items-center gap-1 text-[11px] text-slate-600"><input type="checkbox" checked={showLinks} onChange={e => setShowLinks(e.target.checked)} /> Vínculos</label>
        {baseline && baseline.size > 0 && (
          <label className="flex items-center gap-1 text-[11px] text-slate-600"><input type="checkbox" checked={showBaseline} onChange={e => setShowBaseline(e.target.checked)} /> Línea base</label>
        )}
        {todayX !== null && (
          <button onClick={goToday} className="flex items-center gap-1 px-2 py-1 text-[11px] font-bold rounded-md border border-slate-200 bg-white text-slate-600 hover:bg-slate-100"><CalendarDays size={12} /> Hoy</button>
        )}
        <div className="hidden md:flex items-center gap-3 ml-auto text-[10px] text-slate-500">
          <span className="flex items-center gap-1"><span className="w-3 h-2 rounded-sm bg-blue-500" /> Ejecución</span>
          <span className="flex items-center gap-1"><span className="w-3 h-2 rounded-sm bg-indigo-500" /> Parte de un ítem</span>
          <span className="flex items-center gap-1"><span className="w-3 h-2 rounded-sm border border-amber-400 bg-[repeating-linear-gradient(45deg,#fde68a_0,#fde68a_2px,#fffbeb_2px,#fffbeb_4px)]" /> Espera</span>
          <span className="flex items-center gap-1"><span className="w-2 h-2 rotate-45 bg-violet-600" /> Hito</span>
          {showCritical && <span className="flex items-center gap-1"><span className="w-3 h-2 rounded-sm bg-red-500" /> Crítica</span>}
          {showBaseline && baseline && baseline.size > 0 && <span className="flex items-center gap-1"><span className="w-3 h-1 rounded-full bg-slate-400" /> Línea base</span>}
          {progress && progress.size > 0 && <span className="flex items-center gap-1"><span className="w-3 h-2 rounded-sm bg-emerald-600" /> Avance</span>}
        </div>
      </div>

      <div ref={scroller} className="overflow-auto max-h-[70vh]" style={{ overscrollBehaviorX: 'contain' }}>
        <div className="relative" style={{ width: left + width, height: HEADER + height }}>
          {/* Encabezado */}
          <div className="sticky top-0 z-20 flex bg-white border-b border-slate-200" style={{ height: HEADER, width: left + width }}>
            <div className="sticky left-0 z-30 bg-white border-r border-slate-200 px-3 flex items-end pb-1.5 text-[10px] font-bold uppercase tracking-wide text-slate-400" style={{ width: left, minWidth: left }}>
              Tarea
            </div>
            <div className="relative" style={{ width }}>
              {ticks.months.map(m => (
                <span key={`m${m.x}`} className="absolute top-1 text-[10px] font-bold text-slate-600 border-l border-slate-200 pl-1" style={{ left: m.x }}>{m.label}</span>
              ))}
              {ticks.minor.map(t => (
                <span key={`d${t.x}`} className="absolute bottom-1 text-[9px] text-slate-400 text-center" style={{ left: t.x, width: scale === 'day' ? px : undefined }}>{t.label}</span>
              ))}
            </div>
          </div>

          {/* Fondo: días no laborables, semanas y hoy */}
          <div className="absolute" style={{ left, top: HEADER, width, height }}>
            {offDays.map(i => <div key={i} className="absolute top-0 bottom-0 bg-slate-100/70" style={{ left: i * px, width: px }} />)}
            {scale !== 'day' && ticks.minor.map(t => <div key={t.x} className="absolute top-0 bottom-0 border-l border-slate-100" style={{ left: t.x }} />)}
            {scale === 'month' && ticks.months.map(t => <div key={t.x} className="absolute top-0 bottom-0 border-l border-slate-200" style={{ left: t.x }} />)}
            {todayX !== null && <div className="absolute top-0 bottom-0 border-l-2 border-orange-400 z-10" style={{ left: todayX }} title="Hoy" />}
          </div>

          {/* Filas */}
          {rows.map(r => r.kind === 'group' ? (
            <div key={`g${r.y}`} className="absolute flex items-center bg-slate-50 border-y border-slate-100" style={{ top: HEADER + r.y, height: GROUP, width: left + width }}>
              <span className="sticky left-0 px-3 text-[10px] font-bold uppercase tracking-wide text-slate-400 truncate" style={{ maxWidth: left + 200 }}>{r.label}</span>
            </div>
          ) : (() => {
            const task = r.task;
            const s = schedule.get(task.id);
            const t = tone(task);
            return (
              <div key={task.id} className="absolute border-b border-slate-50 hover:bg-blue-50/30" style={{ top: HEADER + r.y, height: ROW, width: left + width }}>
                <button
                  onClick={() => onSelect?.(task.id)}
                  className="sticky left-0 z-10 h-full bg-white border-r border-slate-200 px-3 flex items-center gap-1.5 text-left"
                  style={{ width: left, minWidth: left }}
                  title={task.name}
                >
                  <span className="text-[10px] text-slate-400 shrink-0">{task.sortOrder}.</span>
                  <span className={`text-[11px] truncate ${showCritical && critical.has(task.id) ? 'text-red-700 font-semibold' : 'text-slate-700'}`}>{task.name}</span>
                </button>
                {showBaseline && baseline?.get(task.id) && (() => {
                  const b = baseline.get(task.id)!;
                  return (
                    <div
                      className="absolute rounded-full bg-slate-400/70"
                      style={{ left: left + x(b.start), width: Math.max(3, (offset(b.start, b.end) + 1) * px - 1), top: ROW - 7, height: 3 }}
                      title={`Línea base: ${b.start} → ${b.end}`}
                    />
                  );
                })()}
                {s && (task.kind === 'milestone' ? (
                  <div onClick={onEditDates && (() => onEditDates(task.id))} className={`absolute w-3 h-3 rotate-45 ${onEditDates ? 'cursor-pointer' : ''} ${progress?.get(task.id) === 100 ? 'bg-emerald-600' : 'bg-violet-600'} border border-white shadow-sm`} style={{ left: left + x(s.start) + px / 2 - 6, top: ROW / 2 - 6 }} title={`${task.name} · ${s.start}`} />
                ) : (
                  <div
                    onClick={onEditDates && (() => onEditDates(task.id))}
                    className={`absolute rounded-sm ${onEditDates ? 'cursor-pointer hover:brightness-110' : ''} ${task.kind === 'wait' ? 'border border-amber-400 bg-[repeating-linear-gradient(45deg,#fde68a_0,#fde68a_3px,#fffbeb_3px,#fffbeb_6px)]' : t.bar}`}
                    style={{ left: left + x(s.start), width: Math.max(3, (offset(s.start, s.end) + 1) * px - 1), top: 8, height: ROW - 16 }}
                    title={`${task.name} · ${s.start} → ${s.end} · ${s.duration} d${task.calendar === 'calendar' ? ' corridos' : ''}${progress?.get(task.id) ? ` · ${progress.get(task.id)} %` : ''}`}
                  >
                    {task.kind === 'work' && (progress?.get(task.id) ?? 0) > 0 && (
                      <div className="h-full rounded-sm bg-emerald-600/80" style={{ width: `${Math.min(100, progress!.get(task.id)!)}%` }} />
                    )}
                  </div>
                ))}
              </div>
            );
          })())}

          {/* Vínculos */}
          {links.length > 0 && (
            <svg className="absolute pointer-events-none" style={{ left, top: HEADER, width, height }} width={width} height={height}>
              <defs>
                <marker id="pt-arrow" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto"><path d="M0,0 L6,3 L0,6 z" fill="#94a3b8" /></marker>
                <marker id="pt-arrow-c" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto"><path d="M0,0 L6,3 L0,6 z" fill="#ef4444" /></marker>
              </defs>
              {links.map(l => (
                <path key={l.key} d={l.path} fill="none" stroke={l.crit ? '#ef4444' : '#cbd5e1'} strokeWidth={l.crit ? 1.4 : 1} markerEnd={`url(#${l.crit ? 'pt-arrow-c' : 'pt-arrow'})`} />
              ))}
            </svg>
          )}
        </div>
      </div>
    </div>
  );
};
