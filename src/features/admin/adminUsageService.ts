import { rpc } from './adminService';

// Funciones admin_* de la migración 20270101100000. Solo responden a master_admin; al resto, 42501.

type Row = Record<string, any>;
const num = (v: unknown) => Number(v ?? 0);
const str = (v: unknown) => (v == null ? null : String(v));
const list = (v: unknown) => (v as Row[] | null) ?? [];

export interface AdminPending { problemas: number; errores: number; obrasSinRevisar: number; pruebasVencen7d: number; medicionDesde: string | null }

export interface AdminUsageUser {
  userId: string; email: string; nombre: string | null; dias: number; minutos: number; items: number; obras: number;
  reportes: number; ultimo: string; ultimaPantalla: string | null;
}
export interface AdminUsage {
  activos: number; volvieron: number; minutos: number;
  porDia: { dia: string; usuarios: number }[];
  pantallas: { pantalla: string; veces: number; usuarios: number }[];
  hechos: { hecho: string; cantidad: number; usuarios: number; cuentas: number }[];
  abandono: { pantalla: string; usuarios: number }[];
  usuarios: AdminUsageUser[];
}
export interface AdminEvent {
  id: number; occurredAt: string; lastAt: string; userId: string; email: string; organizationName: string | null;
  projectName: string | null; event: string; n: number; props: Record<string, unknown>;
}
export interface AdminProject {
  projectId: string; name: string; organizationName: string | null; ownerEmail: string | null; status: string; createdAt: string;
  updatedAt: string; esEjemplo: boolean; surface: number | null; items: number; sinCantidad: number; sinPrecio: number; repetidos: number;
  reviewStatus: string | null; reviewNote: string | null; reviewedAt: string | null; cambioDespues: boolean;
}
export interface AdminProblem {
  id: string; createdAt: string; email: string | null; organizationName: string | null; projectName: string | null; message: string;
  screen: string | null; browser: string | null; viewport: string | null; version: string | null; lastError: string | null;
  status: string; note: string | null;
}
export interface AdminErrorGroup {
  fingerprint: string; message: string; kind: string; firstAt: string; lastAt: string; total: number; usuarios: number; status: string;
  reappeared: boolean; note: string | null; screens: string[]; stack: string | null; browser: string | null; version: string | null;
}
export interface AdminTraffic {
  visitas: number; visitantes: number; celular: number; registro: number; altas: number;
  porDia: { dia: string; visitantes: number }[];
  origenes: { origen: string; visitantes: number }[];
  campanias: { source: string; medium: string | null; campaign: string | null; visitantes: number; altas: number }[];
}
export interface AdminAction {
  id: number; createdAt: string; actorEmail: string | null; action: string; targetType: string; targetId: string;
  detail: Record<string, unknown>; reason: string | null;
}

export interface AdminPrivacy { version: string; usuarios: number; aceptaron: number; obrasConAceptacion: Set<string> }

export const adminUsageService = {
  async privacy(): Promise<AdminPrivacy> {
    const r = await rpc<Row>('admin_privacy_status');
    return { version: String(r.version), usuarios: num(r.usuarios), aceptaron: num(r.aceptaron), obrasConAceptacion: new Set((r.obras_con_aceptacion as string[] | null) ?? []) };
  },
  async pending(): Promise<AdminPending> {
    const r = await rpc<Row>('admin_pending');
    return { problemas: num(r.problemas), errores: num(r.errores), obrasSinRevisar: num(r.obras_sin_revisar), pruebasVencen7d: num(r.pruebas_vencen_7d), medicionDesde: str(r.medicion_desde) };
  },
  async usage(dias: number): Promise<AdminUsage> {
    const r = await rpc<Row>('admin_usage', { p_dias: dias });
    return {
      activos: num(r.activos), volvieron: num(r.volvieron), minutos: num(r.minutos),
      porDia: list(r.por_dia).map(x => ({ dia: String(x.dia), usuarios: num(x.usuarios) })),
      pantallas: list(r.pantallas).map(x => ({ pantalla: String(x.pantalla ?? ''), veces: num(x.veces), usuarios: num(x.usuarios) })),
      hechos: list(r.hechos).map(x => ({ hecho: String(x.hecho), cantidad: num(x.cantidad), usuarios: num(x.usuarios), cuentas: num(x.cuentas) })),
      abandono: list(r.abandono).map(x => ({ pantalla: String(x.pantalla), usuarios: num(x.usuarios) })),
      usuarios: list(r.usuarios).map(x => ({
        userId: String(x.user_id), email: String(x.email ?? ''), nombre: str(x.nombre), dias: num(x.dias), minutos: num(x.minutos),
        items: num(x.items), obras: num(x.obras), reportes: num(x.reportes), ultimo: String(x.ultimo), ultimaPantalla: str(x.ultima_pantalla),
      })),
    };
  },
  async activity(f: { userId?: string; organizationId?: string; event?: string; before?: string; limit?: number } = {}): Promise<AdminEvent[]> {
    const rows = await rpc<Row[]>('admin_activity', {
      p_user: f.userId ?? null, p_org: f.organizationId ?? null, p_event: f.event || null, p_before: f.before ?? null, p_limit: f.limit ?? 100,
    });
    return list(rows).map(r => ({
      id: num(r.id), occurredAt: String(r.occurred_at), lastAt: String(r.last_at), userId: String(r.user_id), email: String(r.email ?? ''),
      organizationName: str(r.organization_name), projectName: str(r.project_name), event: String(r.event), n: num(r.n), props: r.props ?? {},
    }));
  },
  async listProjects(): Promise<AdminProject[]> {
    return list(await rpc<Row[]>('admin_list_projects')).map(r => ({
      projectId: String(r.project_id), name: String(r.name ?? ''), organizationName: str(r.organization_name), ownerEmail: str(r.owner_email),
      status: String(r.status), createdAt: String(r.created_at), updatedAt: String(r.updated_at), esEjemplo: Boolean(r.es_ejemplo),
      surface: r.surface == null ? null : num(r.surface), items: num(r.items), sinCantidad: num(r.sin_cantidad), sinPrecio: num(r.sin_precio),
      repetidos: num(r.repetidos), reviewStatus: str(r.review_status), reviewNote: str(r.review_note), reviewedAt: str(r.reviewed_at),
      cambioDespues: Boolean(r.cambio_despues),
    }));
  },
  openProject: (projectId: string) => rpc<Row>('admin_open_project', { p_project: projectId }),
  async listProblems(): Promise<AdminProblem[]> {
    return list(await rpc<Row[]>('admin_list_problems')).map(r => ({
      id: String(r.id), createdAt: String(r.created_at), email: str(r.email), organizationName: str(r.organization_name), projectName: str(r.project_name),
      message: String(r.message), screen: str(r.screen), browser: str(r.browser), viewport: str(r.viewport), version: str(r.app_version),
      lastError: str(r.last_error), status: String(r.status), note: str(r.note),
    }));
  },
  async listErrors(): Promise<AdminErrorGroup[]> {
    return list(await rpc<Row[]>('admin_list_errors')).map(r => ({
      fingerprint: String(r.fingerprint), message: String(r.message), kind: String(r.kind), firstAt: String(r.first_at), lastAt: String(r.last_at),
      total: num(r.total), usuarios: num(r.usuarios), status: String(r.status), reappeared: Boolean(r.reappeared), note: str(r.note),
      screens: (r.screens as string[] | null) ?? [], stack: str(r.last_stack), browser: str(r.last_browser), version: str(r.last_version),
    }));
  },
  async traffic(dias: number): Promise<AdminTraffic> {
    const r = await rpc<Row>('admin_traffic', { p_dias: dias });
    return {
      visitas: num(r.visitas), visitantes: num(r.visitantes), celular: num(r.celular), registro: num(r.registro), altas: num(r.altas),
      porDia: list(r.por_dia).map(x => ({ dia: String(x.dia), visitantes: num(x.visitantes) })),
      origenes: list(r.origenes).map(x => ({ origen: String(x.origen), visitantes: num(x.visitantes) })),
      campanias: list(r.campanias).map(x => ({ source: String(x.source), medium: str(x.medium), campaign: str(x.campaign), visitantes: num(x.visitantes), altas: num(x.altas) })),
    };
  },
  async listActions(organizationId?: string): Promise<AdminAction[]> {
    return list(await rpc<Row[]>('admin_list_actions', { p_org: organizationId ?? null })).map(r => ({
      id: num(r.id), createdAt: String(r.created_at), actorEmail: str(r.actor_email), action: String(r.action), targetType: String(r.target_type),
      targetId: String(r.target_id), detail: r.detail ?? {}, reason: str(r.reason),
    }));
  },
  extendTrial: (organizationId: string, days: number, reason: string) => rpc<string>('admin_extend_trial', { p_org: organizationId, p_days: days, p_reason: reason }),
  addNote: (organizationId: string, note: string) => rpc<null>('admin_add_note', { p_org: organizationId, p_note: note }),
  reviewProject: (projectId: string, status: string, note: string) => rpc<null>('admin_review_project', { p_project: projectId, p_status: status, p_note: note }),
  setProblem: (id: string, status: string, note: string) => rpc<null>('admin_set_problem', { p_id: id, p_status: status, p_note: note }),
  setError: (fingerprint: string, status: string, note: string) => rpc<null>('admin_set_error', { p_fingerprint: fingerprint, p_status: status, p_note: note }),
};
