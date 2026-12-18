import React, { useState } from 'react';
import { X } from 'lucide-react';
import { PlanTask, PlanTaskKind } from '../types';
import { LooseTaskInput } from '../services/taskPlanEdit';

interface Props {
  kind: PlanTaskKind;
  tasks: PlanTask[];
  onApply: (input: LooseTaskInput) => string | null;
  onClose: () => void;
}

const TITLE: Record<PlanTaskKind, string> = {
  wait: 'Agregar espera',
  milestone: 'Agregar hito',
  work: 'Agregar tarea sin costo',
};
const HINT: Record<PlanTaskKind, string> = {
  wait: 'Tiempo que corre sin trabajo: fraguado, curado, secado, plazos de aprobación.',
  milestone: 'Un momento sin duración: inspección, Aviso de Obra, entrega, pago.',
  work: 'Trabajo que no tiene ítem en el presupuesto, por ejemplo una limpieza o un replanteo.',
};
const field = 'w-full px-2.5 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-200';

export const PlanLooseTaskDialog: React.FC<Props> = ({ kind, tasks, onApply, onClose }) => {
  const [name, setName] = useState(kind === 'wait' ? 'Curado' : kind === 'milestone' ? 'Inspección' : '');
  const [days, setDays] = useState(kind === 'wait' ? 7 : 1);
  const [calendarDays, setCalendarDays] = useState(kind === 'wait');
  const [after, setAfter] = useState('');
  const [before, setBefore] = useState('');
  const [error, setError] = useState<string | null>(null);

  const submit = () => {
    const message = onApply({
      kind,
      name,
      durationDays: days,
      calendar: calendarDays ? 'calendar' : 'working',
      afterTaskId: after || undefined,
      beforeTaskId: before || undefined,
    });
    if (message) setError(message);
    else onClose();
  };

  const options = tasks.map(t => <option key={t.id} value={t.id}>{t.sortOrder}. {t.name}</option>);

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-end md:items-center justify-center" onClick={onClose}>
      <div className="bg-white w-full md:max-w-md max-h-[92vh] overflow-y-auto rounded-t-2xl md:rounded-2xl shadow-xl" onClick={e => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-3 px-4 py-3 border-b border-slate-100">
          <div>
            <h3 className="text-sm font-bold text-slate-800">{TITLE[kind]}</h3>
            <p className="text-xs text-slate-500 mt-0.5 leading-snug">{HINT[kind]}</p>
          </div>
          <button onClick={onClose} className="p-1 text-slate-400 hover:text-slate-600" aria-label="Cerrar"><X size={18} /></button>
        </div>
        <div className="p-4 space-y-3 text-xs text-slate-600">
          <label className="block space-y-1">
            <span className="font-bold">Nombre</span>
            <input className={field} value={name} onChange={e => setName(e.target.value)} autoFocus />
          </label>
          {kind !== 'milestone' && (
            <div className="flex items-end gap-3">
              <label className="block space-y-1">
                <span className="font-bold">Duración</span>
                <span className="flex items-center gap-1">
                  <input type="number" min={1} step={1} inputMode="numeric" className={`${field} w-20`} value={days} onChange={e => setDays(Number(e.target.value))} />
                  días
                </span>
              </label>
              <label className="flex items-center gap-1.5 pb-2">
                <input type="checkbox" checked={calendarDays} onChange={e => setCalendarDays(e.target.checked)} />
                corridos (cuenta fines de semana y feriados)
              </label>
            </div>
          )}
          <label className="block space-y-1">
            <span className="font-bold">Empieza después de</span>
            <select className={field} value={after} onChange={e => setAfter(e.target.value)}>
              <option value="">— Ninguna (desde el inicio de obra)</option>
              {options}
            </select>
          </label>
          <label className="block space-y-1">
            <span className="font-bold">Y antes de</span>
            <select className={field} value={before} onChange={e => setBefore(e.target.value)}>
              <option value="">— Ninguna</option>
              {options}
            </select>
            <span className="block text-[11px] text-slate-500">Si las dos tareas estaban unidas, queda en el medio.</span>
          </label>
          {error && <p className="text-red-600">• {error}</p>}
        </div>
        <div className="border-t border-slate-100 px-4 py-3 flex justify-end gap-2">
          <button onClick={onClose} className="px-3 py-2 text-xs font-bold text-slate-600 rounded-lg hover:bg-slate-100">Cancelar</button>
          <button onClick={submit} className="px-3 py-2 text-xs font-bold text-white bg-blue-600 rounded-lg hover:bg-blue-700">Agregar</button>
        </div>
      </div>
    </div>
  );
};
