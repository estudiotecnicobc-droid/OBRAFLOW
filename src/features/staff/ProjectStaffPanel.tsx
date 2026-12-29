import React, { useMemo, useState } from 'react';
import { AlertTriangle, UserPlus, X } from 'lucide-react';
import { AskDialog } from '../../../components/AskDialog';
import { useStaff } from './useStaffStore';
import { todayLocal, useStaffBookings } from './useStaffBookings';
import { bookingsDuring, compareStaff, dayRange, shortDay, staffLabel, staysOf } from './staffAvailability';
import { StaffPicker } from './StaffPicker';
import { StaffMember } from './staffTypes';

/** Personal de la obra: quienes tienen tareas asignadas y los que se sumaron a mano. */
export const ProjectStaffPanel: React.FC<{ projectId: string; onOpenPlan?: () => void }> = ({ projectId, onOpenPlan }) => {
  const { staff, projectStaff, taskStaff, addToProject, removeFromProject } = useStaff();
  const { bookings, loading, failed } = useStaffBookings();
  const [picking, setPicking] = useState(false);
  const [removing, setRemoving] = useState<StaffMember | null>(null);
  const today = useMemo(todayLocal, []);

  const ids = useMemo(() => new Set([
    ...projectStaff.filter(x => x.projectId === projectId).map(x => x.staffId),
    ...taskStaff.filter(x => x.projectId === projectId).map(x => x.staffId),
  ]), [projectStaff, taskStaff, projectId]);
  const members = useMemo(() => staff.filter(s => ids.has(s.id)).sort(compareStaff), [staff, ids]);
  const taskCount = (staffId: string) => taskStaff.filter(x => x.projectId === projectId && x.staffId === staffId).length;

  const statusOf = (staffId: string) => {
    if (loading) return { text: '', warn: false };
    if (failed) return { text: 'Sin datos', warn: false };
    const elsewhere = staysOf(bookings, staffId, today).filter(s => s.projectId !== projectId);
    if (elsewhere.length === 0) return { text: ids.has(staffId) ? 'En esta obra' : 'Libre', warn: false };
    const s = elsewhere[0];
    return { text: `${s.projectName}, ${s.now ? `hasta el ${shortDay(s.end)}` : dayRange(s)}`, warn: false };
  };
  const toggle = async (staffId: string, selected: boolean) => {
    if (selected) { await addToProject({ projectId, staffId }); return; }
    if (taskCount(staffId) > 0) { setRemoving(staff.find(s => s.id === staffId) ?? null); return; }
    await removeFromProject({ projectId, staffId });
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 pb-2">
        <h3 className="flex-1 font-bold text-slate-700">Quiénes trabajan en esta obra</h3>
        <button onClick={() => setPicking(p => !p)} className="min-h-9 px-3 flex items-center gap-1.5 rounded-lg bg-blue-600 text-white text-sm font-bold hover:bg-blue-700"><UserPlus size={15} /> Sumar personal</button>
      </div>
      {picking && <StaffPicker title="Personal de la empresa" staff={staff} selectedIds={ids} statusOf={statusOf} onToggle={toggle} onClose={() => setPicking(false)} />}
      {members.length === 0 ? (
        <p className="text-sm text-slate-600 py-2">Todavía no hay nadie. Sumalos acá o elegí quién hace cada tarea en Planificación: aparecen solos.</p>
      ) : (
        <ul className="divide-y divide-slate-100 border border-slate-200 rounded-xl">
          {members.map(s => {
            const own = bookings.filter(b => b.staffId === s.id && b.projectId === projectId).sort((a, b) => a.start.localeCompare(b.start));
            const clash = own.flatMap(b => bookingsDuring(bookings, s.id, b, b.taskId).filter(o => o.projectId !== projectId).map(o => ({ b, o })))[0];
            const n = taskCount(s.id);
            return (
              <li key={s.id} className="px-4 py-3 flex items-start gap-3">
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold text-slate-800 break-words">{staffLabel(s)}{s.name && s.trade && <span className="font-normal text-slate-500"> · {s.trade}</span>}</p>
                  {own.slice(0, 3).map(b => <p key={b.taskId} className="text-sm text-slate-600">{b.taskName} <span className="text-slate-500">· {dayRange(b)}</span></p>)}
                  {own.length > 3 && <p className="text-xs text-slate-500">y {own.length - 3} más</p>}
                  {n === 0 && <p className="text-sm text-slate-500">Sin tareas asignadas</p>}
                  {clash && <p className="mt-1 flex gap-1.5 text-xs text-amber-800"><AlertTriangle size={14} className="shrink-0 mt-px" /> También en {clash.o.projectName}: {clash.o.taskName}, {dayRange(clash.o)}</p>}
                </div>
                <button onClick={() => setRemoving(s)} aria-label={`Sacar a ${staffLabel(s)} de la obra`} className="p-2 rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-600"><X size={16} /></button>
              </li>
            );
          })}
        </ul>
      )}
      {onOpenPlan && <button onClick={onOpenPlan} className="text-sm font-bold text-blue-600 hover:underline">Asignar tareas en Planificación</button>}
      {removing && (
        <AskDialog
          title={`¿Sacar a ${staffLabel(removing)} de esta obra?`}
          message={taskCount(removing.id) > 0 ? `Deja de estar asignado en ${taskCount(removing.id)} ${taskCount(removing.id) === 1 ? 'tarea' : 'tareas'} de esta obra. Sigue en el personal de la empresa.` : 'Sigue en el personal de la empresa.'}
          confirmLabel="Sacar de la obra"
          danger
          onConfirm={() => removeFromProject({ projectId, staffId: removing.id })}
          onClose={() => setRemoving(null)}
        />
      )}
    </div>
  );
};
