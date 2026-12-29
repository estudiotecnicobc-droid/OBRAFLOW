import React, { useMemo, useState } from 'react';
import { AlertTriangle, Pencil, Plus, Trash2 } from 'lucide-react';
import { AskDialog } from '../../../components/AskDialog';
import { useStaff } from './useStaffStore';
import { todayLocal, useStaffBookings } from './useStaffBookings';
import { clashesOf, compareStaff, dayRange, shortDay, staffLabel, staysOf } from './staffAvailability';
import { StaffDialog } from './StaffDialog';
import { StaffMember } from './staffTypes';

type Filter = 'all' | 'free' | 'busy';

/** Empresa › Personal: quiénes hay y en qué obra está cada uno. */
export const CompanyStaff: React.FC = () => {
  const { status, staff, taskStaff, organizationId, load, removeMember } = useStaff();
  const { bookings, loading, failed } = useStaffBookings();
  const [filter, setFilter] = useState<Filter>('all');
  const [editing, setEditing] = useState<StaffMember | 'new' | null>(null);
  const [removing, setRemoving] = useState<StaffMember | null>(null);
  const today = useMemo(todayLocal, []);

  const rows = useMemo(() => [...staff].sort(compareStaff).map(s => ({
    s, stays: staysOf(bookings, s.id, today), clashes: clashesOf(bookings, s.id, today),
  })), [staff, bookings, today]);
  const free = rows.filter(r => r.stays.length === 0 && r.s.isActive);
  const busy = rows.filter(r => r.stays.length > 0);
  const shown = filter === 'free' ? free : filter === 'busy' ? busy : rows;
  const datesReady = !loading && !failed;

  let lastTrade: string | null = null;

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-start gap-3">
        <div className="flex-1">
          <h1 className="text-2xl font-bold text-slate-900">Personal</h1>
          <p className="mt-1 text-sm text-slate-600">Quiénes trabajan con vos y en qué obra está cada uno. Las fechas salen de las tareas que tienen asignadas en Planificación.</p>
        </div>
        {status === 'ready' && staff.length > 0 && (
          <button onClick={() => setEditing('new')} className="min-h-11 px-4 flex items-center justify-center gap-2 rounded-lg bg-blue-600 text-white text-sm font-bold hover:bg-blue-700 shrink-0"><Plus size={16} /> Agregar personal</button>
        )}
      </div>

      {status === 'unavailable' && <p className="bg-white border border-slate-200 rounded-xl p-6 text-sm text-slate-600">Esta pantalla todavía no está disponible.</p>}
      {(status === 'loading' || status === 'idle') && <p className="p-6 text-sm text-slate-500">Cargando personal…</p>}
      {status === 'error' && (
        <p className="bg-white border border-red-200 rounded-xl p-6 text-sm text-red-700">No se pudo cargar el personal. <button onClick={() => load(organizationId)} className="font-bold underline">Reintentar</button></p>
      )}

      {status === 'ready' && staff.length === 0 && (
        <div className="bg-white border border-slate-200 rounded-xl p-8 text-center space-y-3">
          <p className="font-bold text-slate-800">Todavía no cargaste personal</p>
          <p className="text-sm text-slate-600 max-w-md mx-auto">Agregá personas o equipos. Después los asignás a las tareas de cada obra y acá ves dónde está cada uno.</p>
          <button onClick={() => setEditing('new')} className="min-h-11 px-4 inline-flex items-center gap-2 rounded-lg bg-blue-600 text-white text-sm font-bold hover:bg-blue-700"><Plus size={16} /> Agregar personal</button>
        </div>
      )}

      {status === 'ready' && staff.length > 0 && (
        <>
          {failed && <p className="text-sm text-amber-800 bg-amber-50 border border-amber-200 rounded-xl p-3">No se pudieron leer los planes de las obras: no sabemos quién está libre. Volvé a entrar a esta pantalla.</p>}
          <div className="flex flex-wrap gap-1 bg-white border border-slate-200 rounded-lg p-1 w-fit">
            {([['all', `Todos (${rows.length})`], ['free', datesReady ? `Libres (${free.length})` : 'Libres'], ['busy', datesReady ? `Con tareas (${busy.length})` : 'Con tareas']] as const).map(([k, label]) => (
              <button key={k} aria-pressed={filter === k} disabled={!datesReady && k !== 'all'} onClick={() => setFilter(k)}
                className={`min-h-9 px-3 rounded-md text-sm font-bold disabled:opacity-40 ${filter === k ? 'bg-blue-100 text-blue-700' : 'text-slate-500 hover:bg-slate-100'}`}>{label}</button>
            ))}
          </div>
          <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
            {shown.length === 0 && <p className="p-4 text-sm text-slate-500">{filter === 'free' ? 'No hay nadie libre.' : 'Nadie tiene tareas pendientes.'}</p>}
            {shown.map(({ s, stays, clashes }) => {
              const trade = s.trade ?? 'Sin oficio';
              const header = trade.toLowerCase() !== lastTrade?.toLowerCase() ? trade : null;
              lastTrade = trade;
              return (
                <React.Fragment key={s.id}>
                  {header && <div className="px-4 pt-3 pb-1 text-xs font-bold text-slate-500 bg-slate-50">{header}</div>}
                  <div className="px-4 py-3 flex flex-col sm:flex-row sm:items-start gap-2 sm:gap-4">
                    <div className="sm:w-56 shrink-0 min-w-0">
                      <p className="text-sm font-bold text-slate-800 break-words">{staffLabel(s)}</p>
                      {!s.isActive && <p className="text-xs text-slate-500">No disponible</p>}
                    </div>
                    <div className="flex-1 min-w-0 space-y-1 text-sm">
                      {!datesReady ? <p className="text-slate-400">{loading ? 'Buscando en qué obra está…' : '—'}</p>
                        : stays.length === 0 ? (s.isActive && <p className="text-emerald-700 font-semibold">Libre</p>)
                        : stays.map(st => (
                          <p key={st.projectId} className="text-slate-700">
                            <b>{st.projectName}</b> · {st.now ? `hasta el ${shortDay(st.end)}` : dayRange(st)}
                            <span className="text-slate-500"> · {st.tasks.length === 1 ? st.tasks[0].taskName : `${st.tasks.length} tareas`}</span>
                          </p>
                        ))}
                      {datesReady && clashes.slice(0, 2).map((c, i) => (
                        <p key={i} className="flex gap-1.5 text-xs text-amber-800"><AlertTriangle size={14} className="shrink-0 mt-px" /> En {c.a.projectName} y en {c.b.projectName} a la vez, {dayRange(c)}</p>
                      ))}
                      {datesReady && clashes.length > 2 && <p className="text-xs text-amber-800">y {clashes.length - 2} {clashes.length === 3 ? 'superposición más' : 'superposiciones más'}</p>}
                    </div>
                    <div className="flex gap-1 shrink-0">
                      <button onClick={() => setEditing(s)} aria-label={`Editar ${staffLabel(s)}`} className="p-2 rounded-lg text-slate-500 hover:bg-slate-100"><Pencil size={16} /></button>
                      <button onClick={() => setRemoving(s)} aria-label={`Eliminar ${staffLabel(s)}`} className="p-2 rounded-lg text-slate-500 hover:bg-red-50 hover:text-red-600"><Trash2 size={16} /></button>
                    </div>
                  </div>
                </React.Fragment>
              );
            })}
          </div>
        </>
      )}

      {editing && <StaffDialog member={editing === 'new' ? undefined : editing} onClose={() => setEditing(null)} />}
      {removing && (
        <AskDialog
          title={`¿Eliminar a ${staffLabel(removing)}?`}
          message={(() => {
            const n = taskStaff.filter(t => t.staffId === removing.id).length;
            return `${n > 0 ? `Deja de estar asignado en ${n} ${n === 1 ? 'tarea' : 'tareas'}. ` : ''}No se puede deshacer. Si solo no está disponible por un tiempo, editalo y destildá «Disponible para asignar».`;
          })()}
          confirmLabel="Eliminar"
          danger
          onConfirm={() => removeMember(removing.id)}
          onClose={() => setRemoving(null)}
        />
      )}
    </div>
  );
};
