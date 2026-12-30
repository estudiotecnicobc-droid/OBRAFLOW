import React, { useMemo, useState } from 'react';
import { AlertTriangle, CalendarDays, Check } from 'lucide-react';
import { LinkType, PlanTask, ProjectPlan } from '../../types';
import { schedulePlan } from '../../services/taskPlan';
import { calculateDuration } from '../../services/calculationService';
import {
  Calendar, TaskActual, TaskDatesEdit, TaskDatesUpdate, editTaskDates, taskDaysBetween, taskEndFrom,
} from '../../services/reprogram';
import { ChangesTable, EndImpact, Shell, longDay, primary, secondary, shortDay } from './ReprogramDialogs';

interface Props {
  plan: ProjectPlan;
  /** Tareas del ítem elegido; si son varias, se elige cuál. */
  taskIds: string[];
  startDate: string;
  cal: Calendar;
  actuals: Map<string, TaskActual>;
  onApply: (update: TaskDatesUpdate, task: PlanTask) => void;
  onClose: () => void;
}

const field = 'h-11 px-2 text-sm font-semibold border border-slate-300 rounded-lg bg-white disabled:bg-slate-100 disabled:text-slate-500';

export const TaskDatesDialog: React.FC<Props> = props => {
  const [taskId, setTaskId] = useState(props.taskIds[0]);
  const tasks = props.taskIds.map(id => props.plan.tasks.find(t => t.id === id)!);
  const picker = tasks.length > 1 && (
    <label className="flex flex-wrap items-center gap-2">
      <span className="text-slate-600">Este ítem tiene {tasks.length} tareas. Cambiar:</span>
      <select value={taskId} onChange={e => setTaskId(e.target.value)} className={`${field} max-w-full`}>
        {tasks.map(t => <option key={t.id} value={t.id}>{t.sortOrder}. {t.name}</option>)}
      </select>
    </label>
  );
  return <TaskDatesForm key={taskId} {...props} task={tasks.find(t => t.id === taskId)!} picker={picker} />;
};

const TaskDatesForm: React.FC<Props & { task: PlanTask; picker: React.ReactNode }> = ({
  plan, startDate, cal, actuals, onApply, onClose, task, picker,
}) => {
  const current = useMemo(() => schedulePlan(plan, startDate, cal.workingDays, cal.holidays).get(task.id)!, [plan, startDate, cal, task.id]);
  const actual = actuals.get(task.id);
  const startedIds = useMemo(() => new Set(actuals.keys()), [actuals]);
  const isMilestone = task.kind === 'milestone';
  const hasYield = task.kind === 'work' && (task.dailyYield ?? 0) > 0 && (task.workQuantity ?? 0) > 0;

  const [start, setStart] = useState(current.start);
  const [days, setDays] = useState(current.duration);
  const [end, setEnd] = useState(current.end);
  const [crews, setCrews] = useState(task.crews);
  const [byYield, setByYield] = useState(task.durationMode === 'yield');
  const [overlap, setOverlap] = useState<'allow' | 'respect' | null>(null);
  const [clearOverlap, setClearOverlap] = useState(false);

  const changeStart = (v: string) => {
    setStart(v); setOverlap(null);
    if (v) setEnd(taskEndFrom(task, v, days, cal));
  };
  const changeDays = (n: number) => {
    setDays(n); setByYield(false);
    if (start && n >= 1) setEnd(taskEndFrom(task, start, n, cal));
  };
  const changeEnd = (v: string) => {
    setEnd(v); setByYield(false);
    if (v && start && v >= start) setDays(taskDaysBetween(task, start, v, cal));
  };
  const changeCrews = (n: number) => {
    setCrews(n); setByYield(true);
    if (n < 1) return;
    const d = Math.max(1, calculateDuration(task.workQuantity!, task.dailyYield!, n));
    setDays(d);
    if (start) setEnd(taskEndFrom(task, start, d, cal));
  };

  const problem = !start ? 'Elegí la fecha de inicio.'
    : start < startDate && start !== current.start ? `La obra empieza el ${longDay(startDate)}: la tarea no puede empezar antes.`
    : !isMilestone && !end ? 'Elegí la fecha de fin.'
    : !isMilestone && end < start ? 'El fin no puede ser anterior al inicio.'
    : !isMilestone && !(days >= 1) ? 'La tarea dura al menos 1 día.'
    : byYield && !(crews >= 1) ? 'Hace falta al menos un frente.'
    : null;

  const { update, edited } = useMemo(() => {
    if (problem) return { update: null, edited: false };
    const edit: TaskDatesEdit = { allowOverlap: overlap === 'allow', clearOverlap };
    if (start !== current.start) edit.start = start;
    if (byYield) { if (crews !== task.crews || task.durationMode !== 'yield') edit.crews = crews; }
    else if (!isMilestone && crews >= 1 && crews !== task.crews) { edit.crews = crews; edit.durationDays = days; }
    else if (!isMilestone && days !== current.duration) edit.durationDays = days;
    const touched = clearOverlap || edit.start !== undefined || edit.crews !== undefined || edit.durationDays !== undefined;
    const next = editTaskDates(plan, task.id, edit, startDate, cal, startedIds);
    // Un cambio de frentes puede no mover ninguna fecha y hay que poder guardarlo igual.
    const same = JSON.stringify(next.plan.tasks.find(t => t.id === task.id)) === JSON.stringify(task) && next.plan.dependencies.every((d, i) => d.lagDays === plan.dependencies[i].lagDays);
    return { update: next, edited: touched && !same };
  }, [problem, overlap, clearOverlap, start, days, crews, byYield, isMilestone, plan, task, current, startDate, cal, startedIds]);

  const saved = plan.dependencies.filter(d => d.successorId === task.id && d.linkType === LinkType.FS && d.lagDays < 0);
  const nameOf = (id: string) => plan.tasks.find(t => t.id === id)?.name ?? '';
  const result = update?.changes.find(c => c.taskId === task.id)?.after ?? current;
  const others = update ? update.changes.filter(c => c.taskId !== task.id).length : 0;
  const undecided = !!update && update.overlaps.length > 0 && overlap === null;
  const unit = task.calendar === 'calendar' ? 'días corridos' : 'días hábiles';

  if (actual?.doneOn) {
    return (
      <Shell title={<><CalendarDays size={16} className="text-blue-600" /> {task.name}</>} onClose={onClose}
        footer={<button onClick={onClose} className={secondary}>Cerrar</button>}>
        {picker}
        <p>La tarea terminó el <b>{longDay(actual.doneOn)}</b>: sus fechas las define el avance cargado. Si no es correcto, corregí la medición en Avance y control.</p>
      </Shell>
    );
  }

  return (
    <Shell
      title={<><CalendarDays size={16} className="text-blue-600" /> Fechas de «{task.name}»</>}
      subtitle={`Hoy en el plan: ${isMilestone ? longDay(current.start) : `${longDay(current.start)} → ${longDay(current.end)}, ${current.duration} ${unit}`}. La vista previa no cambia nada hasta que apliques.`}
      onClose={onClose}
      footer={<>
        <button onClick={onClose} className={secondary}>Cancelar</button>
        <button
          onClick={() => update && onApply(update, task)}
          disabled={!update || undecided || update.movesStarted.length > 0 || !edited}
          className={primary}
        ><Check size={14} /> Aplicar al plan</button>
      </>}
    >
      {picker}
      <div className="flex flex-wrap items-end gap-3">
        <label className="space-y-1">
          <span className="block font-bold text-slate-700">{isMilestone ? 'Fecha' : 'Inicio'}</span>
          <input type="date" value={start} min={startDate} disabled={!!actual} onChange={e => changeStart(e.target.value)} className={field} />
        </label>
        {!isMilestone && <>
          <label className="space-y-1">
            <span className="block font-bold text-slate-700">Fin</span>
            <input type="date" value={end} min={start || startDate} onChange={e => changeEnd(e.target.value)} className={field} />
          </label>
          <label className="space-y-1">
            <span className="block font-bold text-slate-700">Duración ({unit})</span>
            <input type="number" min={1} step={1} inputMode="numeric" value={days || ''} onChange={e => changeDays(Math.round(Number(e.target.value)))} className={`${field} w-24`} />
          </label>
          {hasYield && (
            <label className="space-y-1" title="Cuadrillas trabajando a la vez. Cambiarlos vuelve a calcular la duración con la cantidad y el rendimiento.">
              <span className="block font-bold text-slate-700">Frentes</span>
              <input type="number" min={1} step={1} inputMode="numeric" value={crews || ''} onChange={e => changeCrews(Math.round(Number(e.target.value)))} className={`${field} w-20`} />
            </label>
          )}
        </>}
      </div>
      {!isMilestone && (
        <p className="text-[11px] leading-snug text-slate-500">
          Cambiar el inicio mueve la tarea; cambiar el fin ajusta su duración.
          {hasYield && !byYield && <>{' '}La duración queda a mano. <button type="button" onClick={() => changeCrews(crews >= 1 ? crews : 1)} className="font-bold text-blue-700 hover:underline">Calcularla con el rendimiento</button></>}
          {actual && <>{' '}Ya empezó (avance {Math.round(actual.percent)} %): el inicio no se cambia.</>}
        </p>
      )}
      {problem && <p className="text-red-700 font-semibold">{problem}</p>}

      {update && update.overlaps.length > 0 && (
        <fieldset className="border border-amber-200 bg-amber-50 text-amber-900 rounded-xl px-3 py-2.5 space-y-2">
          <legend className="sr-only">Superposición con tareas anteriores</legend>
          {update.overlaps.map(o => (
            <p key={o.predecessorId} className="flex gap-2 leading-snug">
              <AlertTriangle size={14} className="shrink-0 mt-0.5" aria-hidden="true" />
              <span>
                {o.days > 0
                  ? <><b>Se superpone {o.days} {o.days === 1 ? 'día hábil' : 'días hábiles'} con «{o.name}».</b> El vínculo pide empezar desde el {shortDay(o.earliest)}.</>
                  : <><b>El vínculo con «{o.name}» pide empezar desde el {shortDay(o.earliest)}.</b></>}
                {o.isWait && ' Es una espera técnica (fraguado, curado u otra): antes de acortarla, confirmalo con el responsable de la obra.'}
              </span>
            </p>
          ))}
          <label className="flex items-start gap-2">
            <input type="radio" name="solape" className="mt-0.5" checked={overlap === 'allow'} onChange={() => setOverlap('allow')} />
            <span><b>Permitir el solape:</b> empieza el {shortDay(start)} y el vínculo guarda esa diferencia. Si la anterior se corre, esta se corre igual.</span>
          </label>
          <label className="flex items-start gap-2">
            <input type="radio" name="solape" className="mt-0.5" checked={overlap === 'respect'} onChange={() => setOverlap('respect')} />
            <span><b>Respetar el vínculo:</b> empieza apenas lo permite lo anterior.</span>
          </label>
        </fieldset>
      )}
      {saved.length > 0 && update?.overlaps.length === 0 && (
        <label className="flex items-start gap-2 border border-slate-200 rounded-xl px-3 py-2.5">
          <input type="checkbox" className="mt-0.5" checked={clearOverlap} onChange={e => setClearOverlap(e.target.checked)} />
          <span>Hoy se superpone con {saved.map(d => `«${nameOf(d.predecessorId)}»`).join(', ')}. <b>Quitar el solape</b> y que vuelva a esperar a que termine.</span>
        </label>
      )}

      {update && !undecided && (
        <>
          <p className="text-slate-700">
            {isMilestone ? <>Queda el <b>{longDay(result.start)}</b>.</> : <>Queda del <b>{longDay(result.start)}</b> al <b>{longDay(result.end)}</b>.</>}
            {start !== current.start && taskEndFrom(task, start, 1, cal) !== start && ' El día elegido no es laborable: pasa al siguiente.'}
          </p>
          <EndImpact update={update} extra={others > 0 ? <span className="text-[11px]">Se {others === 1 ? 'corre 1 tarea más' : `corren ${others} tareas más`}.</span> : undefined} />
          {update.movesStarted.length > 0 && (
            <div className="flex gap-2 text-[11px] leading-snug text-red-800 bg-red-50 border border-red-200 rounded-xl px-3 py-2">
              <AlertTriangle size={14} className="shrink-0 mt-0.5" aria-hidden="true" />
              <p>Esto movería tareas que ya empezaron: {update.movesStarted.join(', ')}. Lo que ya empezó no se corre: elegí otras fechas o actualizá primero el plan con lo real.</p>
            </div>
          )}
          {update.changes.length > 0 && <ChangesTable changes={update.changes} />}
        </>
      )}
    </Shell>
  );
};
