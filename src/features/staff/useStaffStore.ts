import { useEffect } from 'react';
import { create } from 'zustand';
import { useAuth } from '../../../context/AuthContext';
import { StaffData, staffService } from './staffService';
import { ProjectStaffLink, StaffDraft, StaffMember, TaskStaffLink } from './staffTypes';

type Status = 'idle' | 'loading' | 'ready' | 'unavailable' | 'error';

interface StaffState extends StaffData {
  status: Status;
  organizationId: string;
  load: (organizationId: string) => Promise<void>;
  saveMember: (draft: StaffDraft, id?: string) => Promise<StaffMember>;
  removeMember: (id: string) => Promise<void>;
  addToProject: (link: ProjectStaffLink) => Promise<void>;
  removeFromProject: (link: ProjectStaffLink) => Promise<void>;
  assignTask: (link: TaskStaffLink) => Promise<void>;
  unassignTask: (link: TaskStaffLink) => Promise<void>;
}

const EMPTY: StaffData = { staff: [], projectStaff: [], taskStaff: [] };

export const useStaffStore = create<StaffState>((set, get) => ({
  ...EMPTY,
  status: 'idle',
  organizationId: '',

  load: async organizationId => {
    const changed = get().organizationId !== organizationId;
    if (changed) set({ ...EMPTY, organizationId, status: 'loading' });
    else if (get().status !== 'ready') set({ status: 'loading' });
    try {
      const data = await staffService.load(organizationId);
      if (get().organizationId !== organizationId) return;
      set(data ? { ...data, status: 'ready' } : { ...EMPTY, status: 'unavailable' });
    } catch (e) {
      if (get().organizationId !== organizationId) return;
      console.error('[useStaffStore.load]', e);
      set({ status: 'error' });
    }
  },

  saveMember: async (draft, id) => {
    const member = id ? await staffService.update(id, draft) : await staffService.create(get().organizationId, draft);
    set(s => ({ staff: id ? s.staff.map(x => (x.id === id ? member : x)) : [...s.staff, member] }));
    return member;
  },

  removeMember: async id => {
    await staffService.remove(id);
    set(s => ({
      staff: s.staff.filter(x => x.id !== id),
      projectStaff: s.projectStaff.filter(x => x.staffId !== id),
      taskStaff: s.taskStaff.filter(x => x.staffId !== id),
    }));
  },

  addToProject: async link => {
    await staffService.addToProject(get().organizationId, link);
    set(s => ({ projectStaff: [...s.projectStaff.filter(x => !(x.projectId === link.projectId && x.staffId === link.staffId)), link] }));
  },

  removeFromProject: async link => {
    await staffService.removeFromProject(link);
    const other = (x: ProjectStaffLink) => !(x.projectId === link.projectId && x.staffId === link.staffId);
    set(s => ({ projectStaff: s.projectStaff.filter(other), taskStaff: s.taskStaff.filter(other) }));
  },

  assignTask: async link => {
    await staffService.assignTask(get().organizationId, link);
    set(s => ({ taskStaff: [...s.taskStaff.filter(x => !(x.taskId === link.taskId && x.staffId === link.staffId)), link] }));
  },

  unassignTask: async link => {
    await staffService.unassignTask(link);
    set(s => ({ taskStaff: s.taskStaff.filter(x => !(x.taskId === link.taskId && x.staffId === link.staffId)) }));
  },
}));

/** Carga el personal de la empresa activa la primera vez que hace falta. */
export function useStaff(): StaffState {
  const { user } = useAuth();
  const state = useStaffStore();
  const orgId = user?.organizationId ?? '';
  useEffect(() => {
    const s = useStaffStore.getState();
    if (orgId && (s.organizationId !== orgId || s.status === 'idle')) s.load(orgId);
  }, [orgId]);
  return state;
}
