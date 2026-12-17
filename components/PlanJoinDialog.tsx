import React, { useState } from 'react';
import { X, Combine } from 'lucide-react';
import { PlanTask } from '../types';

interface Props {
  tasks: PlanTask[];
  /** Duración sugerida: la suma de las duraciones actuales (una sola cuadrilla). */
  suggestedDays: number;
  onApply: (name: string, durationDays: number) => string | null;
  onClose: () => void;
}

const field = 'w-full px-2.5 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-200';

export const PlanJoinDialog: React.FC<Props> = ({ tasks, suggestedDays, onApply, onClose }) => {
  const [name, setName] = useState(tasks[0]?.name ?? '');
  const [days, setDays] = useState(Math.max(1, suggestedDays));
  const [error, setError] = useState<string | null>(null);

  const submit = () => {
    const message = onApply(name, days);
    if (message) setError(message);
    else onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-end md:items-center justify-center" onClick={onClose}>
      <div className="bg-white w-full md:max-w-md max-h-[92vh] overflow-y-auto rounded-t-2xl md:rounded-2xl shadow-xl" onClick={e => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-3 px-4 py-3 border-b border-slate-100">
          <div>
            <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2"><Combine size={15} /> Juntar {tasks.length} tareas</h3>
            <p className="text-xs text-slate-500 mt-0.5 leading-snug">Quedan en una sola tarea con todos sus ítems. Los vínculos con el resto del plan se conservan.</p>
          </div>
          <button onClick={onClose} className="p-1 text-slate-400 hover:text-slate-600" aria-label="Cerrar"><X size={18} /></button>
        </div>
        <div className="p-4 space-y-3 text-xs text-slate-600">
          <ul className="space-y-1">
            {tasks.map(t => <li key={t.id} className="truncate">• {t.name}</li>)}
          </ul>
          <label className="block space-y-1">
            <span className="font-bold">Nombre de la tarea</span>
            <input className={field} value={name} onChange={e => setName(e.target.value)} autoFocus />
          </label>
          <label className="block space-y-1">
            <span className="font-bold">Duración</span>
            <span className="flex items-center gap-1">
              <input type="number" min={1} step={1} inputMode="numeric" className={`${field} w-20`} value={days} onChange={e => setDays(Number(e.target.value))} />
              días hábiles
            </span>
            <span className="block text-[11px] text-slate-500">Sugerida: la suma de las duraciones, como si las hiciera una sola cuadrilla.</span>
          </label>
          {error && <p className="text-red-600">• {error}</p>}
        </div>
        <div className="border-t border-slate-100 px-4 py-3 flex justify-end gap-2">
          <button onClick={onClose} className="px-3 py-2 text-xs font-bold text-slate-600 rounded-lg hover:bg-slate-100">Cancelar</button>
          <button onClick={submit} className="px-3 py-2 text-xs font-bold text-white bg-blue-600 rounded-lg hover:bg-blue-700">Juntar</button>
        </div>
      </div>
    </div>
  );
};
