import React, { useMemo, useState } from 'react';
import { X, RefreshCw, ArrowRight, MoveRight, Loader2, AlertTriangle, Minus, Plus } from 'lucide-react';
import { PlanTask } from '../../types';
import { toLocalDate } from '../../services/calculationService';
import type { PlanChange, PlanUpdate, RemainingMode, ReprogramOptions, ShiftBy } from '../../services/reprogram';

export const shortDay = (s: string) => toLocalDate(s).toLocaleDateString('es-AR', { day: 'numeric', month: 'short' }).replace('.', '');
export const longDay = (s: string) => toLocalDate(s).toLocaleDateString('es-AR', { day: 'numeric', month: 'short', year: 'numeric' }).replace('.', '');
const signed = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '0');
const habiles = (n: number) => `${signed(n)} ${Math.abs(n) === 1 ? 'día hábil' : 'días hábiles'}`;

const REASON: Record<PlanChange['reason'], (c: PlanChange) => string | null> = {
  done: () => 'terminada',
  'in-progress': c => (c.percent != null ? `${Math.round(c.percent)} %` : 'en curso'),
  'late-start': () => 'sin empezar',
  shifted: () => 'elegida',
  follows: () => null,
};

export const Shell: React.FC<{ title: React.ReactNode; subtitle?: React.ReactNode; onClose: () => void; footer: React.ReactNode; children: React.ReactNode }> = ({ title, subtitle, onClose, footer, children }) => (
  <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-end md:items-center justify-center" onClick={onClose}>
    <div role="dialog" aria-modal="true" className="bg-white w-full md:max-w-2xl max-h-[92vh] flex flex-col rounded-t-2xl md:rounded-2xl shadow-xl" onClick={e => e.stopPropagation()}>
      <div className="flex items-start justify-between gap-3 px-4 md:px-5 py-3 border-b border-slate-100">
        <div className="min-w-0">
          <h3 className="text-base font-bold text-slate-800 flex items-center gap-2">{title}</h3>
          {subtitle && <div className="text-xs text-slate-500 mt-0.5 leading-snug">{subtitle}</div>}
        </div>
        <button onClick={onClose} className="p-2 -m-1 text-slate-500 hover:text-slate-700" aria-label="Cerrar"><X size={18} /></button>
      </div>
      <div className="p-4 md:p-5 space-y-4 text-xs text-slate-600 overflow-y-auto">{children}</div>
      <div className="border-t border-slate-100 px-4 md:px-5 py-3 flex justify-end gap-2 bg-slate-50 rounded-b-2xl">{footer}</div>
    </div>
  </div>
);

export const EndImpact: React.FC<{ update: PlanUpdate; extra?: React.ReactNode }> = ({ update, extra }) => {
  const moved = update.endShift !== 0;
  const tone = update.endShift > 0 ? 'bg-amber-50 border-amber-200 text-amber-900' : update.endShift < 0 ? 'bg-emerald-50 border-emerald-200 text-emerald-900' : 'bg-slate-50 border-slate-200 text-slate-700';
  return (
    <div className={`rounded-xl border px-4 py-3 ${tone}`}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="font-bold">Fin de obra</span>
        {update.endBefore && moved && <span className="text-sm font-bold text-slate-500 line-through">{longDay(update.endBefore)}</span>}
        {moved && <ArrowRight size={15} aria-hidden="true" />}
        {update.endAfter && <span className="text-lg font-bold">{longDay(update.endAfter)}</span>}
        <span className="text-[11px] font-bold rounded-full px-2 py-0.5 bg-white/70 border border-current/20">{moved ? habiles(update.endShift) : 'no se mueve'}</span>
      </div>
      {extra && <div className="mt-1">{extra}</div>}
    </div>
  );
};

export const ChangesTable: React.FC<{ changes: PlanChange[] }> = ({ changes }) => {
  const [all, setAll] = useState(false);
  const shown = all ? changes : changes.slice(0, 8);
  if (changes.length === 0) return <p className="text-slate-500">No cambia ninguna fecha.</p>;
  return (
    <div className="border border-slate-200 rounded-xl overflow-hidden">
      <table className="w-full text-xs">
        <thead className="bg-slate-50 text-[10px] uppercase tracking-wide text-slate-500">
          <tr>
            <th scope="col" className="text-left font-bold px-3 py-2">Tarea</th>
            <th scope="col" className="text-left font-bold px-2 py-2 hidden sm:table-cell">Antes</th>
            <th scope="col" className="text-left font-bold px-2 py-2">Después</th>
            <th scope="col" className="text-right font-bold px-3 py-2">Fin</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {shown.map(c => {
            const tag = REASON[c.reason](c);
            return (
              <tr key={c.taskId}>
                <th scope="row" className="text-left font-semibold text-slate-800 px-3 py-1.5">
                  {c.name}{tag && <span className={`ml-1 font-medium ${c.reason === 'done' ? 'text-emerald-700' : c.reason === 'late-start' ? 'text-amber-700' : 'text-blue-700'}`}>· {tag}</span>}
                </th>
                <td className="px-2 py-1.5 text-slate-500 whitespace-nowrap hidden sm:table-cell">{shortDay(c.before.start)} → {shortDay(c.before.end)}</td>
                <td className="px-2 py-1.5 whitespace-nowrap">
                  {shortDay(c.after.start)} → {shortDay(c.after.end)}
                  <span className="sm:hidden block text-[10px] text-slate-500">antes {shortDay(c.before.start)} → {shortDay(c.before.end)}</span>
                </td>
                <td className={`px-3 py-1.5 text-right font-bold whitespace-nowrap ${c.days > 0 ? 'text-amber-700' : c.days < 0 ? 'text-emerald-700' : 'text-slate-500'}`}>{signed(c.days)} d</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {changes.length > 8 && (
        <button onClick={() => setAll(a => !a)} className="w-full text-center text-[11px] font-bold text-blue-700 py-2 border-t border-slate-100 hover:bg-slate-50">
          {all ? 'Ver menos' : `Ver las ${changes.length} tareas que cambian`}
        </button>
      )}
    </div>
  );
};

export const primary = 'flex items-center gap-1.5 px-4 py-2.5 text-xs font-bold text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-40';
export const secondary = 'px-4 py-2.5 text-xs font-bold text-slate-600 bg-white border border-slate-200 rounded-lg hover:bg-slate-100';

// ── Actualizar el plan con lo real ──────────────────────────────────────────

export const ReprogramDialog: React.FC<{
  today: string;
  compute: (options: ReprogramOptions) => PlanUpdate;
  onConfirm: (update: PlanUpdate) => Promise<boolean>;
  onClose: () => void;
}> = ({ today, compute, onConfirm, onClose }) => {
  const [mode, setMode] = useState<RemainingMode>('pace');
  const [adjustLinks, setAdjustLinks] = useState(false);
  const [saving, setSaving] = useState(false);
  const update = useMemo(() => compute({ mode, adjustLinks }), [compute, mode, adjustLinks]);
  // Los conflictos se calculan sin ajustar: así la opción sigue a la vista después de marcarla.
  const conflicts = useMemo(() => (adjustLinks ? compute({ mode }).conflicts : update.conflicts), [adjustLinks, compute, mode, update.conflicts]);
  const { counts } = update;
  const submit = async () => {
    setSaving(true);
    const ok = await onConfirm(update);
    setSaving(false);
    if (ok) onClose();
  };
  const card = (n: number, text: string, tone: string) => (
    <div className="border border-slate-200 rounded-xl px-3 py-2">
      <div className={`text-xl font-bold ${tone}`}>{n}</div>
      <div className="text-[11px] leading-snug text-slate-600">{text}</div>
    </div>
  );
  return (
    <Shell
      title={<><RefreshCw size={16} className="text-blue-600" /> Actualizar el plan con lo real</>}
      subtitle={`Usa el avance cargado hasta hoy, ${longDay(today)}. La línea base no cambia.`}
      onClose={onClose}
      footer={<>
        <button onClick={onClose} className={secondary}>Cancelar</button>
        <button onClick={submit} disabled={saving || update.changes.length === 0} className={primary}>
          {saving ? <Loader2 size={14} className="animate-spin" /> : <RefreshCw size={14} />} Actualizar el plan
        </button>
      </>}
    >
      <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
        {card(counts.done, counts.done === 1 ? 'terminada: toma sus fechas reales' : 'terminadas: toman sus fechas reales', 'text-emerald-700')}
        {card(counts.inProgress, 'en curso: fin según lo que falta', 'text-blue-700')}
        {card(counts.lateStart, 'sin empezar que ya debían: desde hoy', 'text-amber-700')}
        {card(counts.follows, 'que dependen de ellas se corren', 'text-slate-700')}
      </div>
      <EndImpact update={update} />
      <div className="space-y-1.5">
        <h4 className="text-xs font-bold text-slate-800">Qué cambia</h4>
        <ChangesTable changes={update.changes} />
      </div>
      {counts.inProgress > 0 && (
        <fieldset className="border border-slate-200 rounded-xl px-3 py-2.5 space-y-1.5">
          <legend className="px-1 text-xs font-bold text-slate-800">Lo que falta de las tareas en curso</legend>
          <label className="flex items-start gap-2 text-xs">
            <input type="radio" name="falta" className="mt-0.5" checked={mode === 'pace'} onChange={() => setMode('pace')} />
            <span><b className="text-slate-800">Al ritmo medido</b> (recomendado): si el 60 % llevó 12 días hábiles, el total son 20.</span>
          </label>
          <label className="flex items-start gap-2 text-xs">
            <input type="radio" name="falta" className="mt-0.5" checked={mode === 'planned'} onChange={() => setMode('planned')} />
            <span><b className="text-slate-800">Con la duración planeada</b>, desde el día en que empezó.</span>
          </label>
        </fieldset>
      )}
      {conflicts.length > 0 && (
        <div className="space-y-2 text-[11px] leading-snug text-amber-900 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2.5">
          <p className="flex gap-2">
            <AlertTriangle size={14} className="shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              <b>En obra se solaparon más de lo planeado:</b>{' '}
              {conflicts.map(c => `«${c.name}» empezó el ${shortDay(c.actualStart)}`).join('; ')}.
              {' '}Con los vínculos como están, el plan {conflicts.length === 1 ? 'la muestra' : 'las muestra'} empezando después.
            </span>
          </p>
          <label className="flex items-start gap-2 pl-5">
            <input type="checkbox" className="mt-0.5" checked={adjustLinks} onChange={e => setAdjustLinks(e.target.checked)} />
            <span>Ajustar el desfasaje de esos vínculos para que cada tarea quede donde empezó.{adjustLinks && update.adjustedLinks.length > 0 && <> Cambia: {update.adjustedLinks.map(l => `«${l.predecessorName}» → «${l.successorName}» (${signed(l.lagBefore)} a ${signed(l.lagAfter)} días)`).join('; ')}.</>}</span>
          </label>
        </div>
      )}
      {update.unmeasured.length > 0 && (
        <div className="flex gap-2 text-[11px] leading-snug text-amber-900 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
          <AlertTriangle size={14} className="shrink-0 mt-0.5" aria-hidden="true" />
          <p><b>Sin avance cargado:</b> {update.unmeasured.join(', ')}. Quedan como estaban porque lo que sigue ya empezó. Si terminaron, cargales el avance y volvé a actualizar.</p>
        </div>
      )}
      <p className="text-[11px] leading-snug text-slate-500">
        El inicio de cada tarea empezada se estima con su primera medición. Las tareas terminadas o en curso quedan con duración a mano y «no empezar antes de» su inicio. Los certificados no cambian: se calculan por avance, no por fechas. Después lo podés deshacer.
      </p>
    </Shell>
  );
};

// ── Correr tareas ───────────────────────────────────────────────────────────

export const ShiftDialog: React.FC<{
  tasks: PlanTask[];
  defaultDate: string;
  compute: (by: ShiftBy) => PlanUpdate;
  onConfirm: (update: PlanUpdate) => Promise<boolean>;
  onClose: () => void;
}> = ({ tasks, defaultDate, compute, onConfirm, onClose }) => {
  const [mode, setMode] = useState<'days' | 'date'>('days');
  const [days, setDays] = useState(5);
  const [date, setDate] = useState(defaultDate);
  const [saving, setSaving] = useState(false);
  const by: ShiftBy = mode === 'days' ? { days: Math.max(0, Math.round(days) || 0) } : { date };
  const update = useMemo(() => compute(by), [compute, mode, days, date]); // eslint-disable-line react-hooks/exhaustive-deps
  const submit = async () => {
    setSaving(true);
    const ok = await onConfirm(update);
    setSaving(false);
    if (ok) onClose();
  };
  const tab = (key: 'days' | 'date', label: string) => (
    <button type="button" onClick={() => setMode(key)} aria-pressed={mode === key}
      className={`px-3 py-2 text-xs font-bold rounded-md ${mode === key ? 'bg-white text-slate-800 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}>{label}</button>
  );
  const others = update.changes.filter(c => c.reason === 'follows').length;
  return (
    <Shell
      title={<><MoveRight size={16} className="text-blue-600" /> Correr {tasks.length === 1 ? '1 tarea' : `${tasks.length} tareas`}</>}
      subtitle={<span className="flex flex-wrap gap-1 mt-1">{tasks.map(t => (
        <span key={t.id} className="text-[11px] font-bold text-blue-700 bg-blue-50 border border-blue-100 rounded-full px-2 py-0.5">{t.name}</span>
      ))}</span>}
      onClose={onClose}
      footer={<>
        <button onClick={onClose} className={secondary}>Cancelar</button>
        <button onClick={submit} disabled={saving || update.changes.length === 0 || update.movesStarted.length > 0} className={primary}>
          {saving ? <Loader2 size={14} className="animate-spin" /> : <MoveRight size={14} />} Correr {tasks.length === 1 ? 'la tarea' : `${tasks.length} tareas`}
        </button>
      </>}
    >
      <div className="space-y-2.5">
        <div className="inline-flex bg-slate-100 rounded-lg p-0.5">
          {tab('days', 'Correr unos días')}
          {tab('date', 'No empezar antes de una fecha')}
        </div>
        {mode === 'days' ? (
          <div className="flex items-center gap-2">
            <button type="button" aria-label="Un día menos" onClick={() => setDays(d => Math.max(0, d - 1))} className="w-11 h-11 flex items-center justify-center border border-slate-300 rounded-lg bg-white text-slate-700"><Minus size={16} /></button>
            <input type="number" min={0} step={1} inputMode="numeric" aria-label="Días hábiles" value={days}
              onChange={e => setDays(Number(e.target.value))} className="w-16 h-11 text-center text-base font-bold border border-slate-300 rounded-lg" />
            <button type="button" aria-label="Un día más" onClick={() => setDays(d => d + 1)} className="w-11 h-11 flex items-center justify-center border border-slate-300 rounded-lg bg-white text-slate-700"><Plus size={16} /></button>
            <span className="text-slate-600">días hábiles más tarde</span>
          </div>
        ) : (
          <label className="flex flex-wrap items-center gap-2">
            <span className="text-slate-600">Empezar no antes del</span>
            <input type="date" value={date} onChange={e => setDate(e.target.value)} className="h-11 px-2 text-sm font-semibold border border-slate-300 rounded-lg" />
            <span className="basis-full text-[11px] text-slate-500">Si lo anterior termina después, manda lo anterior.</span>
          </label>
        )}
      </div>
      <EndImpact
        update={update}
        extra={<span className="text-[11px]">
          Mueve {update.changes.length === 1 ? '1 tarea' : `${update.changes.length} tareas`}{others > 0 ? `: ${update.changes.length - others} elegidas y ${others} que dependen de ellas` : ''}.
          {update.endShift === 0 && update.changes.length > 0 ? ' No están en la ruta crítica: el fin no cambia.' : ''}
        </span>}
      />
      {update.movesStarted.length > 0 && (
        <div className="flex gap-2 text-[11px] leading-snug text-red-800 bg-red-50 border border-red-200 rounded-xl px-3 py-2">
          <AlertTriangle size={14} className="shrink-0 mt-0.5" aria-hidden="true" />
          <p>Esto movería tareas que ya empezaron: {update.movesStarted.join(', ')}. Lo que ya empezó no se corre: elegí menos días, otras tareas, o actualizá primero el plan con lo real.</p>
        </div>
      )}
      <ChangesTable changes={update.changes} />
      <p className="text-[11px] leading-snug text-slate-500">Queda como «no empezar antes de» en cada tarea elegida. La línea base no cambia y después lo podés deshacer.</p>
    </Shell>
  );
};
