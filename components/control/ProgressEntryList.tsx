import React, { useMemo, useState } from 'react';
import { Search, TrendingUp, Flag, CheckCircle2 } from 'lucide-react';
import type { ProjectPlan } from '../../types';
import type { ProgressEntry, TaskProgressEntry } from '../../services/planningHistoryService';
import { planningHistoryService } from '../../services/planningHistoryService';
import {
  FilaAvance, FiltroAvance, ItemParaAvance, agruparPorRubro, filasDesdeItems, filasDesdePlan, filtrarFilas,
} from '../../services/avanceRows';
import { ProgressDialog } from '../planning/ProgressDialog';

interface Props {
  projectId: string;
  items: ItemParaAvance[];
  itemEntries: ProgressEntry[];
  taskEntries: TaskProgressEntry[];
  /** Plan de tareas guardado: si existe, se mide por tarea. */
  plan: ProjectPlan | null;
  /** El plan tiene cambios sin guardar en Planificación. */
  planSinGuardar: boolean;
  canEdit: boolean;
  /** El servidor ya guardó; refleja el avance vigente de esos ítems en pantalla. */
  onItemsUpdated: (itemIds: string[]) => void;
  onIrAPlanificacion?: () => void;
  /** Ítems del presupuesto agregados con la obra aprobada (fuera de la línea base). */
  adicionalIds?: ReadonlySet<string>;
}

const fmtFecha = (s: string) => s.slice(0, 10).split('-').reverse().join('/');
const FILTROS: { id: FiltroAvance; label: string }[] = [
  { id: 'todas', label: 'Todas' },
  { id: 'en_curso', label: 'En curso' },
  { id: 'pendientes', label: 'Sin empezar' },
  { id: 'terminadas', label: 'Terminadas' },
];

export const ProgressEntryList: React.FC<Props> = ({
  projectId, items, itemEntries, taskEntries, plan, planSinGuardar, canEdit, onItemsUpdated, onIrAPlanificacion, adicionalIds,
}) => {
  const esAdicional = (f: { tipo: 'tarea' | 'item'; id: string; itemIds: string[] }) => !!adicionalIds && adicionalIds.size > 0 && (
    f.tipo === 'item' ? adicionalIds.has(f.id) : f.itemIds.length > 0 && f.itemIds.every(id => adicionalIds.has(id)));
  const [filtro, setFiltro] = useState<FiltroAvance>('todas');
  const [texto, setTexto] = useState('');
  const [midiendoKey, setMidiendoKey] = useState<string | null>(null);

  const filas = useMemo(
    () => (plan ? filasDesdePlan(plan, items, taskEntries, itemEntries) : filasDesdeItems(items, itemEntries)),
    [plan, items, taskEntries, itemEntries],
  );
  // Se busca en las filas vigentes para que el diálogo muestre el avance recién guardado.
  const midiendo: FilaAvance | null = useMemo(
    () => (midiendoKey ? filas.find(f => `${f.tipo}-${f.id}` === midiendoKey) ?? null : null),
    [filas, midiendoKey],
  );
  const grupos = useMemo(() => agruparPorRubro(filtrarFilas(filas, filtro, texto)), [filas, filtro, texto]);
  const conteo = useMemo(() => ({
    terminadas: filas.filter(f => f.porcentaje >= 100).length,
    total: filas.length,
  }), [filas]);

  return (
    <section className="space-y-3" aria-label="Cargar avance">
      <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h3 className="font-bold text-slate-800">Cargá lo que se fue haciendo</h3>
            <p className="text-xs text-slate-500">
              Tocá <b>Registrar</b> en cada {plan ? 'tarea' : 'ítem'} y poné la fecha y cuánto está hecho (en % o en cantidad). Cada carga queda en el historial y mueve la curva.
            </p>
          </div>
          <span className="text-xs font-bold text-slate-600 bg-slate-100 rounded-full px-2.5 py-1">
            {conteo.terminadas} de {conteo.total} terminadas
          </span>
        </div>
        {planSinGuardar && (
          <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg p-2">
            El plan de tareas tiene cambios sin guardar en Planificación. Se muestran las tareas del último plan guardado.
            {onIrAPlanificacion && <> <button onClick={onIrAPlanificacion} className="underline font-bold">Ir a Planificación</button></>}
          </p>
        )}
        <div className="flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-1.5 flex-1 min-w-[12rem] border border-slate-200 rounded-lg px-2 py-1.5 bg-white">
            <Search size={14} className="text-slate-400" />
            <input
              value={texto}
              onChange={e => setTexto(e.target.value)}
              placeholder={plan ? 'Buscar tarea o rubro' : 'Buscar ítem o rubro'}
              className="flex-1 text-sm outline-none bg-transparent"
              aria-label="Buscar"
            />
          </label>
          <div className="flex bg-slate-100 rounded-lg p-0.5" role="group" aria-label="Filtrar por estado">
            {FILTROS.map(f => (
              <button
                key={f.id}
                onClick={() => setFiltro(f.id)}
                aria-pressed={filtro === f.id}
                className={`px-2.5 py-1 text-xs font-bold rounded-md ${filtro === f.id ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-600 hover:text-slate-800'}`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {grupos.length === 0 && (
        <p className="text-sm text-slate-500 bg-white border border-slate-200 rounded-xl p-6 text-center">
          {filas.length === 0 ? 'Esta obra todavía no tiene tareas para medir.' : 'No hay nada que coincida con el filtro.'}
        </p>
      )}

      {grupos.map(([rubro, lista]) => (
        <div key={rubro} className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-4 py-2 bg-slate-50 border-b border-slate-200 text-xs font-bold text-slate-600 uppercase tracking-wide">{rubro}</div>
          <ul className="divide-y divide-slate-100">
            {lista.map(f => (
              <li key={`${f.tipo}-${f.id}`} className="px-4 py-2.5 flex flex-wrap items-center gap-x-4 gap-y-1.5">
                <div className="flex-1 min-w-[12rem]">
                  <div className="text-sm font-medium text-slate-800 flex items-center gap-1.5">
                    {f.hito && <Flag size={13} className="text-violet-600 shrink-0" />}
                    {f.porcentaje >= 100 && !f.hito && <CheckCircle2 size={13} className="text-emerald-600 shrink-0" />}
                    <span>{f.nombre}</span>
                    {esAdicional(f) && (
                      <span className="text-[10px] font-bold uppercase text-amber-800 bg-amber-100 border border-amber-200 rounded px-1.5 py-0.5"
                        title="Se agregó con la obra aprobada: se certifica como adicional, al precio de hoy">
                        Adicional
                      </span>
                    )}
                    {f.sinPrecio && (
                      <span className="text-[10px] font-bold text-amber-800 bg-amber-50 border border-amber-200 rounded px-1.5 py-0.5"
                        title="Se puede medir, pero no suma al avance de la obra ni se certifica hasta que tenga precio">
                        Sin precio
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {f.cantidad > 0 && <>{f.cantidad.toLocaleString('es-AR', { maximumFractionDigits: 2 })} {f.unidad} · </>}
                    {f.ultimaMedicion ? `Última medición: ${fmtFecha(f.ultimaMedicion)}` : 'Sin mediciones'}
                  </div>
                </div>
                <div className="flex items-center gap-2 w-40">
                  <div className="flex-1 h-2 bg-slate-200 rounded-full overflow-hidden" aria-hidden>
                    <div className={`h-full ${f.porcentaje >= 100 ? 'bg-emerald-500' : 'bg-blue-500'}`} style={{ width: `${Math.min(100, f.porcentaje)}%` }} />
                  </div>
                  <span className="text-sm font-bold text-slate-700 w-12 text-right">{Math.round(f.porcentaje)} %</span>
                </div>
                <button
                  onClick={() => setMidiendoKey(`${f.tipo}-${f.id}`)}
                  className="flex items-center gap-1 px-3 py-1.5 text-xs font-bold rounded-lg border border-blue-200 text-blue-700 bg-blue-50 hover:bg-blue-100"
                  title={canEdit ? 'Registrar avance o ver el historial' : 'Ver el historial de avance'}
                >
                  <TrendingUp size={13} /> {canEdit ? 'Registrar' : 'Historial'}
                </button>
              </li>
            ))}
          </ul>
        </div>
      ))}

      {midiendo && (
        <ProgressDialog
          projectId={projectId}
          item={{ id: midiendo.id, name: midiendo.nombre, unit: midiendo.unidad, quantity: midiendo.cantidad, progress: midiendo.porcentaje }}
          entries={midiendo.tipo === 'tarea'
            ? taskEntries.filter(e => e.taskId === midiendo.id)
            : itemEntries.filter(e => e.budgetItemId === midiendo.id)}
          onRecord={midiendo.tipo === 'tarea'
            ? params => planningHistoryService.recordTaskProgress({ taskId: midiendo.id, ...params })
            : undefined}
          title={midiendo.hito ? 'Cumplimiento del hito' : midiendo.tipo === 'tarea' ? 'Avance de la tarea' : undefined}
          hint={midiendo.sinPrecio
            ? 'Este trabajo no tiene precio en el presupuesto: podés registrar el avance, pero no suma al avance de la obra ni entra en los certificados hasta que le cargues el precio.'
            : midiendo.tipo === 'tarea'
              ? (midiendo.itemIds.length > 0
                ? 'El avance de sus ítems del presupuesto se calcula solo, según el peso de cada tarea.'
                : 'Tarea sin costo: su avance no cambia el de los ítems.')
              : undefined}
          binary={midiendo.hito}
          canEdit={canEdit}
          onClose={() => setMidiendoKey(null)}
          onSaved={() => onItemsUpdated(midiendo.itemIds)}
        />
      )}
    </section>
  );
};
