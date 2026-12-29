import { supabase } from '../../../services/supabaseClient';
import { ProjectStaffLink, StaffDraft, StaffMember, TaskStaffLink } from './staffTypes';

export interface StaffData { staff: StaffMember[]; projectStaff: ProjectStaffLink[]; taskStaff: TaskStaffLink[] }

/** Tablas inexistentes: la migración 20261229120000 todavía no está aplicada. */
const MISSING_TABLE_CODES = new Set(['42P01', 'PGRST205']);
const PAGE = 1000;

function staffFromRow(row: Record<string, any>): StaffMember {
  return {
    id: row.id,
    organizationId: row.organization_id,
    kind: row.kind,
    name: row.name ?? undefined,
    trade: row.trade ?? undefined,
    teamSize: row.team_size ?? undefined,
    isActive: row.is_active,
  };
}

function draftToRow(d: StaffDraft) {
  return {
    kind: d.kind,
    name: d.name?.trim() || null,
    trade: d.trade?.trim() || null,
    team_size: d.kind === 'team' ? d.teamSize ?? null : null,
    is_active: d.isActive,
  };
}

async function listAll(table: string, organizationId: string, orderBy: string[]): Promise<Record<string, any>[]> {
  const rows: Record<string, any>[] = [];
  for (let from = 0; ; from += PAGE) {
    let query = supabase.from(table).select('*').eq('organization_id', organizationId);
    orderBy.forEach(c => { query = query.order(c); });
    const { data, error } = await query.range(from, from + PAGE - 1);
    if (error) throw error;
    rows.push(...(data ?? []));
    if ((data ?? []).length < PAGE) return rows;
  }
}

function check({ error }: { error: { message: string } | null }) {
  if (error) throw new Error(error.message);
}

export const staffService = {
  /** null si la base todavía no tiene las tablas de personal. */
  async load(organizationId: string): Promise<StaffData | null> {
    try {
      const [staff, projectStaff, taskStaff] = await Promise.all([
        listAll('staff', organizationId, ['id']),
        listAll('project_staff', organizationId, ['project_id', 'staff_id']),
        listAll('project_task_staff', organizationId, ['task_id', 'staff_id']),
      ]);
      return {
        staff: staff.map(staffFromRow),
        projectStaff: projectStaff.map(r => ({ projectId: r.project_id, staffId: r.staff_id })),
        taskStaff: taskStaff.map(r => ({ taskId: r.task_id, staffId: r.staff_id, projectId: r.project_id })),
      };
    } catch (e) {
      if (MISSING_TABLE_CODES.has((e as { code?: string })?.code ?? '')) return null;
      throw e;
    }
  },

  async create(organizationId: string, draft: StaffDraft): Promise<StaffMember> {
    const { data, error } = await supabase.from('staff')
      .insert({ ...draftToRow(draft), organization_id: organizationId }).select().single();
    if (error) throw new Error(error.message);
    return staffFromRow(data);
  },

  async update(id: string, draft: StaffDraft): Promise<StaffMember> {
    const { data, error } = await supabase.from('staff')
      .update({ ...draftToRow(draft), updated_at: new Date().toISOString() }).eq('id', id).select().single();
    if (error) throw new Error(error.message);
    return staffFromRow(data);
  },

  async remove(id: string): Promise<void> {
    check(await supabase.from('staff').delete().eq('id', id));
  },

  async addToProject(organizationId: string, link: ProjectStaffLink): Promise<void> {
    check(await supabase.from('project_staff').upsert(
      { organization_id: organizationId, project_id: link.projectId, staff_id: link.staffId },
      { onConflict: 'project_id,staff_id', ignoreDuplicates: true }));
  },

  /** Saca a la persona de la obra: también de las tareas que tenía asignadas ahí. */
  async removeFromProject(link: ProjectStaffLink): Promise<void> {
    check(await supabase.from('project_task_staff').delete().eq('project_id', link.projectId).eq('staff_id', link.staffId));
    check(await supabase.from('project_staff').delete().eq('project_id', link.projectId).eq('staff_id', link.staffId));
  },

  async assignTask(organizationId: string, link: TaskStaffLink): Promise<void> {
    check(await supabase.from('project_task_staff').upsert(
      { organization_id: organizationId, project_id: link.projectId, task_id: link.taskId, staff_id: link.staffId },
      { onConflict: 'task_id,staff_id', ignoreDuplicates: true }));
  },

  async unassignTask(link: TaskStaffLink): Promise<void> {
    check(await supabase.from('project_task_staff').delete().eq('task_id', link.taskId).eq('staff_id', link.staffId));
  },
};
