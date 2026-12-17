import React, { useState } from 'react';
import { CalendarClock, Loader2, X } from 'lucide-react';
import { planningHistoryService } from '../../services/planningHistoryService';
import { todayInBuenosAires } from '../../services/evmCurve';
import { notifyPlanningHistoryChanged } from '../../hooks/usePlanningHistory';
import type { ItemParaAvance } from '../../services/avanceRows';

interface Props {
  projectId: string;
  /** Ítems con % cargado en la tabla que no está en el historial con fecha. */
  items: ItemParaAvance[];
  canEdit: boolean;
}

const fmtFecha = (s: string) => s.split('-').reverse().join('/');

/**
 * Aviso para el avance cargado sin fecha (en la tabla de Planificación, antes del historial):
 * la curva lo cuenta como medido hoy hasta que se registra con su fecha.
 */
export const UndatedProgressNotice: React.FC<Props> = ({ projectId, items, canEdit }) => {
  const today = todayInBuenosAires();
  const [abierto, setAbierto] = useState(false);
  const [fecha, setFecha] = useState(today);
  const [marcados, setMarcados] = useState<Set<string>>(() => new Set(items.map(i => i.id)));
  const [guardando, setGuardando] = useState(false);
  const [errores, setErrores] = useState<string[]>([]);

  if (items.length === 0) return null;
  const n = items.length;
  const elegidos = items.filter(i => marcados.has(i.id));

  const abrir = () => {
    setMarcados(new Set(items.map(i => i.id)));
    setFecha(today);
    setErrores([]);
    setAbierto(true);
  };

  const registrar = async () => {
    if (!fecha || fecha > today) { setErrores(['La fecha no puede ser futura.']); return; }
    setGuardando(true);
    const fallas: string[] = [];
    for (const i of elegidos) {
      try {
        await planningHistoryService.recordProgress({
          budgetItemId: i.id, measuredOn: fecha, method: 'percent', value: i.progress,
          note: 'Avance cargado en la tabla, registrado con fecha',
        });
      } catch (e) {
        fallas.push(`${i.taskName}: ${e instanceof Error ? e.message : String(e)}`);
      }
    }
    notifyPlanningHistoryChanged(projectId);
    setGuardando(false);
    setErrores(fallas);
    if (fallas.length === 0) setAbierto(false);
  };

  return (
    <>
      <div className="bg-amber-50 border border-amber-200 text-amber-900 rounded-xl p-4 flex flex-wrap items-center gap-3">
        <CalendarClock size={22} className="text-amber-600 shrink-0" />
        <p className="text-sm flex-1 min-w-[14rem]">
          {n === 1 ? 'Hay 1 tarea' : `Hay ${n} tareas`} con avance cargado sin fecha: por ahora {n === 1 ? 'se cuenta como medida' : 'se cuentan como medidas'} hoy.
          {' '}Registr{n === 1 ? 'ala' : 'alas'} con la fecha en que se midi{n === 1 ? 'ó' : 'eron'} para que la curva muestre cuándo se {n === 1 ? 'hizo' : 'hicieron'}.
        </p>
        {canEdit && (
          <button onClick={abrir} className="px-3 py-1.5 text-sm font-bold rounded-lg bg-amber-600 text-white hover:bg-amber-700">
            Registrar con fecha
          </button>
        )}
      </div>

      {abierto && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby="sin-fecha-titulo">
          <div className="bg-white rounded-2xl shadow-xl max-w-lg w-full max-h-[90dvh] overflow-y-auto">
            <div className="flex items-start justify-between gap-4 p-5 border-b border-slate-100">
              <div>
                <h2 id="sin-fecha-titulo" className="text-lg font-bold text-slate-800">Registrar avance sin fecha</h2>
                <p className="text-sm text-slate-500">Elegí cuándo se midió. Si no lo sabés, dejá la fecha de hoy.</p>
              </div>
              <button onClick={() => setAbierto(false)} className="p-1 text-slate-400 hover:text-slate-600" aria-label="Cerrar"><X size={20} /></button>
            </div>
            <div className="p-5 space-y-4">
              <label className="block text-sm">
                <span className="font-bold text-slate-700">Fecha de medición</span>
                <input type="date" value={fecha} max={today} onChange={e => setFecha(e.target.value)}
                  className="mt-1 block w-full border border-slate-300 rounded-lg px-3 py-2" />
              </label>
              <fieldset className="space-y-1">
                <legend className="text-sm font-bold text-slate-700 mb-1">Tareas</legend>
                {items.map(i => (
                  <label key={i.id} className="flex items-center gap-2 text-sm py-1">
                    <input
                      type="checkbox"
                      checked={marcados.has(i.id)}
                      onChange={e => setMarcados(prev => { const s = new Set(prev); e.target.checked ? s.add(i.id) : s.delete(i.id); return s; })}
                    />
                    <span className="flex-1">{i.taskName}</span>
                    <b className="text-slate-700">{Math.round(i.progress)} %</b>
                  </label>
                ))}
              </fieldset>
              {errores.length > 0 && (
                <ul className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg p-2 space-y-1">
                  {errores.map((e, k) => <li key={k}>{e}</li>)}
                </ul>
              )}
            </div>
            <div className="flex justify-end gap-2 p-5 border-t border-slate-100">
              <button onClick={() => setAbierto(false)} className="px-4 py-2 text-sm font-bold text-slate-600 rounded-lg hover:bg-slate-100">Cancelar</button>
              <button
                onClick={registrar}
                disabled={guardando || elegidos.length === 0}
                className="px-4 py-2 text-sm font-bold rounded-lg bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-40 flex items-center gap-2"
              >
                {guardando && <Loader2 size={14} className="animate-spin" />}
                Registrar {elegidos.length} al {fecha ? fmtFecha(fecha) : '—'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
