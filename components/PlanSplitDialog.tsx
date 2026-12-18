import React, { useMemo, useState } from 'react';
import { X, Plus, Trash2, ArrowUp, ArrowDown, Scissors } from 'lucide-react';
import { PlanTask, PlanTaskKind } from '../types';
import { SplitPart, splitProblems } from '../services/taskPlanEdit';
import { SplitTemplateKey, suggestTemplates } from '../services/planTemplates';

interface Props {
  task: PlanTask;
  /** Duración actual de la tarea en días, para repartirla entre las partes. */
  durationDays: number;
  /** La tarea lleva costo de ítems (los porcentajes tienen que sumar 100). */
  hasCost: boolean;
  onApply: (parts: SplitPart[], templateKey: SplitTemplateKey) => string | null;
  onClose: () => void;
}

const KIND_LABEL: Record<PlanTaskKind, string> = { work: 'Ejecución', wait: 'Espera', milestone: 'Hito' };
const input = 'w-full px-2 py-1.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-200';

export const PlanSplitDialog: React.FC<Props> = ({ task, durationDays, hasCost, onApply, onClose }) => {
  const templates = useMemo(() => suggestTemplates(task.name), [task.name]);
  const [templateKey, setTemplateKey] = useState<SplitTemplateKey>(templates[0].key);
  const [sectors, setSectors] = useState(2);
  const build = (key: SplitTemplateKey, n: number) =>
    templates.find(t => t.key === key)!.build({ name: task.name, durationDays: Math.max(1, durationDays), sectors: n });
  const [parts, setParts] = useState<SplitPart[]>(() => build(templates[0].key, 2));
  const [error, setError] = useState<string | null>(null);

  const byYield = task.durationMode === 'yield';
  const problems = splitProblems(parts, hasCost);
  const costTotal = parts.filter(p => p.kind === 'work').reduce((acc, p) => acc + (p.costShare || 0), 0);

  const pickTemplate = (key: SplitTemplateKey) => {
    setTemplateKey(key);
    setParts(build(key, sectors));
    setError(null);
  };
  const changeSectors = (n: number) => {
    setSectors(n);
    setParts(build('sectores', n));
  };
  const update = (i: number, patch: Partial<SplitPart>) =>
    setParts(ps => ps.map((p, j) => {
      if (j !== i) return p;
      const next = { ...p, ...patch };
      if (next.kind !== 'work') return { ...next, costShare: 0, shareQuantity: false, calendar: next.kind === 'wait' ? (next.calendar ?? 'calendar') : 'working' };
      return next;
    }));
  const move = (i: number, d: -1 | 1) => setParts(ps => {
    const next = [...ps];
    [next[i], next[i + d]] = [next[i + d], next[i]];
    return next;
  });
  const add = (kind: PlanTaskKind) => setParts(ps => [...ps, {
    name: kind === 'wait' ? `${task.name} — espera` : kind === 'milestone' ? `${task.name} — inspección` : `${task.name} — parte ${ps.length + 1}`,
    kind,
    costShare: 0,
    durationDays: kind === 'milestone' ? 0 : kind === 'wait' ? 7 : 1,
    calendar: kind === 'wait' ? 'calendar' : 'working',
  }]);

  const submit = () => {
    const message = onApply(parts, templateKey);
    if (message) setError(message);
    else onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-end md:items-center justify-center" onClick={onClose}>
      <div className="bg-white w-full md:max-w-2xl max-h-[92vh] overflow-y-auto rounded-t-2xl md:rounded-2xl shadow-xl" onClick={e => e.stopPropagation()}>
        <div className="sticky top-0 bg-white border-b border-slate-100 px-4 py-3 flex items-start justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2"><Scissors size={15} /> Desdoblar tarea</h3>
            <p className="text-xs text-slate-500 mt-0.5">{task.name} · {durationDays} {durationDays === 1 ? 'día' : 'días'}</p>
          </div>
          <button onClick={onClose} className="p-1 text-slate-400 hover:text-slate-600" aria-label="Cerrar"><X size={18} /></button>
        </div>

        <div className="p-4 space-y-4">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500 mb-2">Plantilla</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {templates.map(t => (
                <button
                  key={t.key}
                  onClick={() => pickTemplate(t.key)}
                  className={`text-left p-2.5 rounded-xl border transition-colors ${templateKey === t.key ? 'border-blue-300 bg-blue-50' : 'border-slate-200 hover:bg-slate-50'}`}
                >
                  <span className="block text-xs font-bold text-slate-800">{t.label}</span>
                  <span className="block text-[11px] text-slate-500 leading-snug mt-0.5">{t.description}</span>
                </button>
              ))}
            </div>
            {templateKey === 'sectores' && (
              <label className="flex items-center gap-2 mt-2 text-xs text-slate-600">
                Cantidad de sectores
                <input type="number" min={2} max={10} value={sectors} onChange={e => changeSectors(Math.max(2, Math.min(10, Number(e.target.value) || 2)))} className="w-16 px-2 py-1 border border-slate-200 rounded-lg text-sm" />
              </label>
            )}
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500">Partes, en orden</p>
              {hasCost && (
                <span className={`text-[11px] font-bold ${Math.abs(costTotal - 100) > 0.01 ? 'text-red-600' : 'text-emerald-600'}`}>
                  Costo repartido: {Math.round(costTotal * 100) / 100} %
                </span>
              )}
            </div>
            <div className="space-y-2">
              {parts.map((p, i) => (
                <div key={i} className="border border-slate-200 rounded-xl p-2.5 space-y-2">
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-bold text-slate-400 w-4">{i + 1}</span>
                    <input className={input} value={p.name} onChange={e => update(i, { name: e.target.value })} aria-label="Nombre de la parte" />
                    <div className="flex shrink-0">
                      <button disabled={i === 0} onClick={() => move(i, -1)} className="p-1 text-slate-400 disabled:opacity-30" aria-label="Subir"><ArrowUp size={14} /></button>
                      <button disabled={i === parts.length - 1} onClick={() => move(i, 1)} className="p-1 text-slate-400 disabled:opacity-30" aria-label="Bajar"><ArrowDown size={14} /></button>
                      <button disabled={parts.length <= 2} onClick={() => setParts(ps => ps.filter((_, j) => j !== i))} className="p-1 text-slate-400 hover:text-red-500 disabled:opacity-30" aria-label="Quitar parte"><Trash2 size={14} /></button>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 pl-6 text-xs text-slate-600">
                    <select value={p.kind} onChange={e => update(i, { kind: e.target.value as PlanTaskKind })} className="px-2 py-1 border border-slate-200 rounded-lg bg-white">
                      {(['work', 'wait', 'milestone'] as PlanTaskKind[]).map(k => <option key={k} value={k}>{KIND_LABEL[k]}</option>)}
                    </select>
                    {p.kind === 'work' && hasCost && (
                      <label className="flex items-center gap-1">
                        <input type="number" min={0} max={100} step="any" inputMode="decimal" value={p.costShare} onChange={e => update(i, { costShare: Number(e.target.value) })} className="w-20 px-2 py-1 border border-slate-200 rounded-lg" />
                        % del costo
                      </label>
                    )}
                    {p.kind !== 'milestone' && (p.shareQuantity && byYield ? (
                      <span className="text-slate-500">{Math.round(p.costShare * 100) / 100} % de la cantidad · días según rendimiento</span>
                    ) : (
                      <label className="flex items-center gap-1">
                        <input type="number" min={1} step={1} inputMode="numeric" value={p.durationDays ?? 1} onChange={e => update(i, { durationDays: Number(e.target.value) })} className="w-16 px-2 py-1 border border-slate-200 rounded-lg" />
                        días
                      </label>
                    ))}
                    {p.kind === 'wait' && (
                      <label className="flex items-center gap-1">
                        <input type="checkbox" checked={p.calendar === 'calendar'} onChange={e => update(i, { calendar: e.target.checked ? 'calendar' : 'working' })} />
                        corridos
                      </label>
                    )}
                  </div>
                </div>
              ))}
            </div>
            <div className="flex flex-wrap gap-2 mt-2">
              <button onClick={() => add('work')} className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-bold text-slate-600 border border-slate-200 rounded-lg hover:bg-slate-50"><Plus size={13} /> Parte</button>
              <button onClick={() => add('wait')} className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-bold text-slate-600 border border-slate-200 rounded-lg hover:bg-slate-50"><Plus size={13} /> Espera</button>
              <button onClick={() => add('milestone')} className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-bold text-slate-600 border border-slate-200 rounded-lg hover:bg-slate-50"><Plus size={13} /> Hito</button>
            </div>
          </div>

          <p className="text-[11px] text-slate-500 leading-snug">
            Las partes quedan encadenadas en este orden. La primera toma los vínculos que llegaban a la tarea y la última, los que salían.
            El costo del ítem no cambia: solo se reparte entre las partes.
          </p>

          {(problems.length > 0 || error) && (
            <ul className="text-xs text-red-600 space-y-0.5">
              {[...(error ? [error] : []), ...problems].map(m => <li key={m}>• {m}</li>)}
            </ul>
          )}
        </div>

        <div className="sticky bottom-0 bg-white border-t border-slate-100 px-4 py-3 flex justify-end gap-2">
          <button onClick={onClose} className="px-3 py-2 text-xs font-bold text-slate-600 rounded-lg hover:bg-slate-100">Cancelar</button>
          <button onClick={submit} disabled={problems.length > 0} className="px-3 py-2 text-xs font-bold text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-40">Desdoblar</button>
        </div>
      </div>
    </div>
  );
};
