/** Persona o equipo de la empresa. No es un usuario de la app ni una cuadrilla de costo de los APU. */
export interface StaffMember {
  id: string;
  organizationId: string;
  kind: 'person' | 'team';
  name?: string;
  trade?: string;
  teamSize?: number;
  isActive: boolean;
}

export type StaffDraft = Omit<StaffMember, 'id' | 'organizationId'>;

export interface ProjectStaffLink { projectId: string; staffId: string }
export interface TaskStaffLink { taskId: string; staffId: string; projectId: string }

/** Tarea asignada con sus fechas del cronograma. */
export interface StaffBooking {
  staffId: string;
  projectId: string;
  projectName: string;
  taskId: string;
  taskName: string;
  start: string;
  end: string;
}
