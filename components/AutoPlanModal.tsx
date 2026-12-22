import React, { useMemo, useState } from 'react';
import { todayInBuenosAires } from '../services/evmCurve';
import { X, Sparkles, Check, AlertCircle, Loader2, Users } from 'lucide-react';
import { useERP } from '../context/ERPContext';
import { buildAutoPlan, suggestCrews, planNode, planOrderFor, isLoadBearing, OVERHEAD_NODE, PREVIOS_NODE, FINAL_NODE, RELLENO_NODE, CAPA_NODE, BAJO_CONTRAPISO_NODE, AJUSTE_PUERTAS_NODE, AutoPlanItem } from '../services/autoPlan';
import { computeSchedule } from '../services/scheduleEngine';
import { calculateDuration, toLocalDate } from '../services/calculationService';
import { officialRubro } from '../src/features/budgets/rubroMap';
import { INITIAL_RUBROS } from '../constants';
import { generateId } from '../utils/generateId';

interface Props {
  onClose: () => void;
  /** Se llama al aplicar el plan, en el mismo evento que los cambios del cronograma. */
  onApplied?: () => void;
}

const fmtDate = (s: string) => toLocalDate(s).toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit', year: '2-digit' });

const nodeLabel = (node: string) => {
  if (node === PREVIOS_NODE) return 'Trabajos previos: protecciones y cortes de servicios';
  if (node === FINAL_NODE) return 'Cierre de obra: limpieza final';
  if (node === AJUSTE_PUERTAS_NODE) return '18 CARPINTERÍA DE MADERA · ajuste de puertas al piso nuevo';
  const rubro = INITIAL_RUBROS.find(r => r.startsWith(node.slice(0, 2) + ' ')) ?? node;
  if (node.endsWith('a') && node.length === 3) return `${rubro} · instalación gruesa`;
  if (node.endsWith('b') && node.length === 3) return `${rubro} · terminación`;
  if (node === OVERHEAD_NODE) return 'Gastos generales de obra (todo el plazo)';
  if (node === RELLENO_NODE) return `${rubro} · relleno interior`;
  if (node === CAPA_NODE) return `${rubro} · capa aisladora horizontal`;
  if (node === BAJO_CONTRAPISO_NODE) return `${rubro} · bajo contrapiso`;
  return node === 'otros' ? 'Sin rubro' : rubro;
};

export const AutoPlanModal: React.FC<Props> = ({ onClose, onApplied }) => {
  const { project, tasks, updateProjectSettings, updateBudgetItem } = useERP();
  const today = todayInBuenosAires();
  const [startDate, setStartDate] = useState(project.startDate || today);
  const [saving, setSaving] = useState(false);
  const workingDays = project.workingDays || [1, 2, 3, 4, 5];
  const nonWorkingDates = project.nonWorkingDates || [];

  const [overlap, setOverlap] = useState(true);
  // Frentes sugeridos que el usuario tildó: id del ítem → frentes.
  const [crewPicks, setCrewPicks] = useState<Record<string, number>>({});

  const baseItems = useMemo(() => {
    const withTask = project.items
      .map((item, idx) => ({ item, idx, task: tasks.find(t => t.id === item.taskId) }))
      .filter(x => !!x.task);
    withTask.sort((a, b) => (a.item.sortOrder ?? Infinity) - (b.item.sortOrder ?? Infinity) || a.idx - b.idx);
    return withTask.map(({ item, task }) => ({ item, task: task!, rubro: officialRubro(task!.category, task!.name) }));
  }, [project.items, tasks]);

  const suggestions = useMemo(() => suggestCrews(baseItems.map(({ item, task, rubro }) => ({
    id: item.id, rubro, name: task.name, quantity: item.quantity || 0, dailyYield: task.dailyYield,
    crews: item.crewsAssigned, manualDuration: item.manualDuration,
  }))), [baseItems]);

  const loadBearing = isLoadBearing(project);

  const overheadIds = useMemo(
    () => new Set(baseItems.filter(({ task, rubro }) => planNode({ id: '', rubro, name: task.name }) === OVERHEAD_NODE).map(p => p.item.id)),
    [baseItems],
  );

  /** Vínculos y cronograma con los frentes y el solape indicados. */
  const plan = (crewsOf: (id: string, fallback: number) => number, withOverlap: boolean) => {
    const planItems = baseItems.map(({ item, task, rubro }) => {
      const crews = crewsOf(item.id, item.crewsAssigned || 1);
      const days = item.manualDuration || (task.dailyYield > 0 ? calculateDuration(item.quantity || 0, task.dailyYield, crews) : 1);
      return { plan: { id: item.id, rubro, name: task.name, days } as AutoPlanItem, item, task, crews };
    });
    const deps = buildAutoPlan(planItems.map(p => p.plan), generateId, { loadBearing, overlap: withOverlap });
    const input = (extra?: number) => planItems.map(({ item, task, crews }) => ({
      id: item.id,
      quantity: item.quantity || 0,
      manualDuration: overheadIds.has(item.id) ? extra : item.manualDuration,
      dailyYield: task.dailyYield,
      crewSize: crews,
    }));
    // Primero sin los gastos generales, para conocer el plazo; después se estiran a ese plazo.
    const first = computeSchedule(input(1).filter(i => !overheadIds.has(i.id)), deps, startDate, workingDays, nonWorkingDates);
    let end = startDate;
    first.forEach(r => { if (r.end > end) end = r.end; });
    let days = 0;
    const holidays = new Set(nonWorkingDates.map(h => h.date));
    for (let d = toLocalDate(startDate); d <= toLocalDate(end); d.setDate(d.getDate() + 1)) {
      const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      if (workingDays.includes(d.getDay()) && !holidays.has(iso)) days++;
    }
    days = Math.max(1, days);
    return { planItems, deps, end, schedule: computeSchedule(input(days), deps, startDate, workingDays, nonWorkingDates), overheadDays: days };
  };

  const { planItems, deps, schedule, overheadDays } = useMemo(
    () => plan((id, fallback) => crewPicks[id] ?? fallback, overlap),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [baseItems, overheadIds, crewPicks, overlap, loadBearing, startDate, workingDays, nonWorkingDates],
  );
  // Plazo sin solapes ni frentes nuevos, para mostrar cuánto se gana.
  const serialEnd = useMemo(
    () => plan((_, fallback) => fallback, false).end,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [baseItems, overheadIds, loadBearing, startDate, workingDays, nonWorkingDates],
  );

  const summary = useMemo(() => {
    const byNode = new Map<string, { node: string; count: number; start: string; end: string; noYield: number }>();
    for (const { plan, task } of planItems) {
      const s = schedule.get(plan.id);
      if (!s) continue;
      const node = planNode(plan);
      const g = byNode.get(node) ?? { node, count: 0, start: s.start, end: s.end, noYield: 0 };
      g.count++;
      if (s.start < g.start) g.start = s.start;
      if (s.end > g.end) g.end = s.end;
      if ((!task.dailyYield || task.dailyYield <= 0.01) && node !== OVERHEAD_NODE) g.noYield++;
      byNode.set(node, g);
    }
    const order = planOrderFor({ loadBearing });
    const rank = (n: string) => { const i = order.indexOf(n); return i < 0 ? 999 : i; };
    return [...byNode.values()].sort((a, b) => a.start.localeCompare(b.start) || rank(a.node) - rank(b.node));
  }, [planItems, schedule, loadBearing]);

  const finish = summary.reduce((m, g) => (g.end > m ? g.end : m), startDate);
  const calendarDays = Math.round((toLocalDate(finish).getTime() - toLocalDate(startDate).getTime()) / 86400000);
  const noYield = summary.reduce((a, g) => a + g.noYield, 0);
  const existing = project.dependencies?.length ?? 0;
  const span = Math.max(1, toLocalDate(finish).getTime() - toLocalDate(startDate).getTime());
  const pos = (d: string) => ((toLocalDate(d).getTime() - toLocalDate(startDate).getTime()) / span) * 100;

  const apply = () => {
    setSaving(true);
    updateProjectSettings({ dependencies: deps, startDate });
    planItems.forEach(({ item, crews }) => {
      const updates: { startDate?: string; manualDuration?: number; crewsAssigned?: number } = {};
      if (item.startDate !== startDate) updates.startDate = startDate;
      if (crews !== (item.crewsAssigned || 1)) updates.crewsAssigned = crews;
      if (overheadIds.has(item.id) && item.manualDuration !== overheadDays) updates.manualDuration = overheadDays;
      if (Object.keys(updates).length > 0) updateBudgetItem(item.id, updates);
    });
    onApplied?.();
    setTimeout(onClose, 300);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby="ap-title">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-blue-100 flex items-center justify-center"><Sparkles size={18} className="text-blue-600" /></div>
          <div className="flex-1 min-w-0">
            <h2 id="ap-title" className="font-bold text-slate-800">Generar plan de trabajos</h2>
            <p className="text-xs text-slate-500">Arma el orden de las tareas a partir del presupuesto. Después lo podés ajustar a mano en la tabla o en el Gantt.</p>
          </div>
          <button onClick={onClose} aria-label="Cerrar" className="p-2 rounded-full hover:bg-slate-100 text-slate-500"><X size={18} /></button>
        </div>

        <div className="flex-1 overflow-auto p-6 space-y-4">
          {planItems.length === 0 ? (
            <p className="text-sm text-slate-500">El presupuesto no tiene tareas. Cargá el presupuesto primero.</p>
          ) : (
            <>
              <div className="flex flex-wrap items-end gap-6">
                <div>
                  <label htmlFor="ap-start" className="text-xs font-bold text-slate-500 uppercase block mb-1">Inicio de obra</label>
                  <input id="ap-start" type="date" value={startDate} onChange={e => e.target.value && setStartDate(e.target.value)}
                    className="px-3 py-1.5 text-sm border border-slate-200 rounded-lg" />
                </div>
                <div className="text-sm">
                  <div className="text-xs font-bold text-slate-500 uppercase">Fin estimado</div>
                  <div className="font-bold text-slate-800">{fmtDate(finish)}</div>
                </div>
                <div className="text-sm">
                  <div className="text-xs font-bold text-slate-500 uppercase">Plazo</div>
                  <div className="font-bold text-slate-800">{calendarDays} días corridos · {(calendarDays / 30.4).toLocaleString('es-AR', { maximumFractionDigits: 1 })} meses</div>
                </div>
              </div>

              <ul className="text-xs text-slate-600 space-y-1 list-disc pl-5">
                <li>{overlap
                  ? 'Dentro de cada rubro las tareas van en el orden del presupuesto. En los que se hacen por sectores (mampostería y tabiques, revoques, contrapisos, carpetas, pisos, cielorrasos, revestimientos y pintura) la siguiente arranca cuando la anterior avanzó un tercio y termina después que ella; la instalación gruesa arranca con la primera cara de los tabiques.'
                  : 'Dentro de cada rubro las tareas van una después de otra, en el orden del presupuesto.'} Si cargaste frentes de ataque o duración manual en una tarea, se respetan.</li>
                <li>{loadBearing
                  ? 'Entre rubros sigue la secuencia de obra con muros portantes: fundaciones, mampostería, estructura (losa), instalación gruesa, revoques, contrapisos y carpetas, pisos y revestimientos, terminación de instalaciones, pintura y cierre.'
                  : 'Entre rubros sigue la secuencia de obra: estructura, mampostería, instalación gruesa, revoques, contrapisos y carpetas, pisos y revestimientos, terminación de instalaciones, pintura y cierre.'}</li>
                <li>Las duraciones salen del rendimiento de cada tarea y de la cantidad presupuestada.</li>
                <li>Los gastos generales (seguro, baño químico, seguridad e higiene, obrador, auxiliares) no se encadenan: ocupan todo el plazo de obra.</li>
              </ul>

              <div className="border border-slate-200 rounded-xl p-3 space-y-3">
                <label className="flex items-start gap-2 text-sm text-slate-700 cursor-pointer">
                  <input type="checkbox" checked={overlap} onChange={e => setOverlap(e.target.checked)} className="mt-0.5 accent-blue-600" />
                  <span>
                    <span className="font-semibold">Solapar las tareas que se hacen por sectores</span>
                    <span className="block text-xs text-slate-500">Sin solapes ni frentes nuevos el plan termina el {fmtDate(serialEnd)}.{finish < serialEnd ? ` Así termina el ${fmtDate(finish)}: ${Math.round((toLocalDate(serialEnd).getTime() - toLocalDate(finish).getTime()) / 86400000)} días corridos antes.` : ''}</span>
                  </span>
                </label>
                {suggestions.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2">
                      <Users size={14} className="text-orange-500" />
                      <p className="text-xs font-bold text-slate-600 flex-1">Tareas largas que pueden ir con más frentes</p>
                      <button type="button" onClick={() => setCrewPicks(Object.keys(crewPicks).length === suggestions.length ? {} : Object.fromEntries(suggestions.map(x => [x.id, x.suggestedCrews])))}
                        className="text-[11px] font-semibold text-blue-600 hover:underline">
                        {Object.keys(crewPicks).length === suggestions.length ? 'Destildar todas' : 'Tildar todas'}
                      </button>
                    </div>
                    <p className="text-[11px] text-slate-500">Más frentes es más gente trabajando a la vez en sectores distintos: baja la duración, no el costo. Tildá las que vas a poder cubrir.</p>
                    <ul className="divide-y divide-slate-100 border border-slate-100 rounded-lg">
                      {suggestions.map(x => (
                        <li key={x.id}>
                          <label className="flex items-center gap-2 px-2.5 py-1.5 text-xs cursor-pointer">
                            <input type="checkbox" checked={x.id in crewPicks} className="accent-orange-600"
                              onChange={e => setCrewPicks(p => {
                                const next = { ...p };
                                if (e.target.checked) next[x.id] = x.suggestedCrews; else delete next[x.id];
                                return next;
                              })} />
                            <span className="flex-1 min-w-0 text-slate-700">{x.name}</span>
                            <span className="text-slate-500 whitespace-nowrap tabular-nums">
                              {x.days} días con {x.crews} {x.crews === 1 ? 'frente' : 'frentes'} → <b className="text-slate-700">{x.suggestedCrews} frentes, {x.suggestedDays} días</b>
                            </span>
                          </label>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              {(existing > 0 || noYield > 0) && (
                <div className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 space-y-1">
                  {existing > 0 && <p className="flex items-center gap-1"><AlertCircle size={13} /> El proyecto tiene {existing} vínculos cargados: se reemplazan por los del plan nuevo.</p>}
                  {noYield > 0 && <p className="flex items-center gap-1"><AlertCircle size={13} /> {noYield} tareas no tienen rendimiento cargado: se programan con 1 día. Revisalas en la tabla.</p>}
                </div>
              )}

              <div className="border border-slate-200 rounded-xl overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="bg-slate-50 text-slate-500 uppercase">
                    <tr>
                      <th className="text-left px-3 py-2">Rubro</th>
                      <th className="text-right px-2 py-2">Tareas</th>
                      <th className="text-right px-2 py-2">Inicio</th>
                      <th className="text-right px-2 py-2">Fin</th>
                      <th className="px-3 py-2 w-1/3"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {summary.filter(g => g.node !== OVERHEAD_NODE).concat(summary.filter(g => g.node === OVERHEAD_NODE)).map(g => (
                      <tr key={g.node} className="border-t border-slate-100">
                        <td className="px-3 py-1.5 text-slate-700">{nodeLabel(g.node)}</td>
                        <td className="px-2 py-1.5 text-right text-slate-500">{g.count}</td>
                        <td className="px-2 py-1.5 text-right whitespace-nowrap">{fmtDate(g.start)}</td>
                        <td className="px-2 py-1.5 text-right whitespace-nowrap">{fmtDate(g.end)}</td>
                        <td className="px-3 py-1.5">
                          <div className="relative h-2.5 bg-slate-100 rounded">
                            <div className="absolute h-2.5 bg-blue-500 rounded"
                              style={{ left: `${pos(g.start)}%`, width: `${Math.max(1, pos(g.end) - pos(g.start))}%` }} />
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>

        <div className="px-6 py-4 border-t border-slate-200 flex items-center gap-3">
          <p className="text-xs text-slate-500 flex-1">Se guardan {deps.length} vínculos{Object.keys(crewPicks).length > 0 ? `, los frentes de ${Object.keys(crewPicks).length} tareas` : ''} y la fecha de inicio. Las cantidades y los precios no cambian.</p>
          <button onClick={onClose} className="px-4 py-2 text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-lg">Cancelar</button>
          <button onClick={apply} disabled={saving || planItems.length === 0}
            className="px-4 py-2 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-lg flex items-center gap-1 disabled:opacity-40">
            {saving ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />} Aplicar plan
          </button>
        </div>
      </div>
    </div>
  );
};
