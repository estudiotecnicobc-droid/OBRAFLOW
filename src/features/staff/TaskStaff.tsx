import React from 'react';
import { AlertTriangle, User, Users } from 'lucide-react';
import { StaffBooking, StaffMember } from './staffTypes';
import { bookingsDuring, compareStaff, dayRange, staffLabel } from './staffAvailability';
import { useStaffStore } from './useStaffStore';
import { StaffPicker } from './StaffPicker';

interface Base {
  taskId: string;
  projectId: string;
  range: { start: string; end: string };
  /** Tareas de otras obras y, con las fechas del plan que se está viendo, las de esta. */
  bookings: StaffBooking[];
}

/** Quién hace la tarea, con aviso si a la vez está en otra obra. */
export const TaskStaffChips: React.FC<Base & { members: StaffMember[] }> = ({ taskId, projectId, range, bookings, members }) => (
  <>
    {[...members].sort(compareStaff).map(s => {
      const clash = bookingsDuring(bookings, s.id, range, taskId).find(b => b.projectId !== projectId);
      return (
        <span key={s.id} className={`text-[11px] px-1.5 py-0.5 rounded inline-flex items-center gap-1 max-w-full ${clash ? 'bg-amber-100 text-amber-900' : 'bg-blue-50 text-blue-800'}`}>
          {clash ? <AlertTriangle size={11} className="shrink-0" /> : s.kind === 'team' ? <Users size={11} className="shrink-0" /> : <User size={11} className="shrink-0" />}
          <span className="break-words min-w-0">{staffLabel(s)}{clash ? ` · también en ${clash.projectName}, ${dayRange(clash)}` : ''}</span>
        </span>
      );
    })}
  </>
);

export const TaskStaffPicker: React.FC<Base & { taskName: string; loading: boolean; failed: boolean; onClose: () => void }> = ({ taskId, projectId, range, bookings, taskName, loading, failed, onClose }) => {
  const { staff, taskStaff, assignTask, unassignTask } = useStaffStore();
  const selected = new Set(taskStaff.filter(t => t.taskId === taskId).map(t => t.staffId));
  const statusOf = (staffId: string) => {
    if (loading) return { text: '', warn: false };
    const busy = bookingsDuring(bookings, staffId, range, taskId);
    const other = busy.find(b => b.projectId !== projectId);
    if (other) return { text: `En ${other.projectName}, ${dayRange(other)}`, warn: true };
    if (failed) return { text: 'Sin datos de otras obras', warn: false };
    if (busy.length > 0) return { text: `También en: ${busy[0].taskName}`, warn: false };
    return { text: 'Libre en esas fechas', warn: false };
  };
  return (
    <StaffPicker
      title={`Quién hace «${taskName}», ${dayRange(range)}`}
      staff={staff}
      selectedIds={selected}
      statusOf={statusOf}
      onToggle={(staffId, on) => (on ? assignTask({ taskId, staffId, projectId }) : unassignTask({ taskId, staffId, projectId }))}
      onClose={onClose}
    />
  );
};
