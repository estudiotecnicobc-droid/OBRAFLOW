import { supabase } from '../../../services/supabaseClient';

// Funciones admin_* (migración 20261205100100). Solo responden a master_admin; al resto, 42501.

export interface AdminOverview {
  generado: string;
  usuariosTotal: number;
  altas7d: number;
  altas30d: number;
  ingresos1d: number;
  ingresos7d: number;
  ingresos30d: number;
  cuentasTotal: number;
  cuentasConObraPropia: number;
  obrasTotal: number;
  obras30d: number;
  obrasEjemplo: number;
  itemsPresupuestoTotal: number;
  trialsVigentes: number;
  trialsVencen7d: number;
  trialsVencidos: number;
  suscripcionesPagas: number;
  altasPorSemana: { semana: string; altas: number }[];
  embudo: { registrados: number; emailConfirmado: number; conObraPropia: number; con10Items: number };
}

export interface AdminUser {
  userId: string;
  email: string;
  fullName: string | null;
  hasProfile: boolean;
  systemRole: string;
  organizationId: string | null;
  organizationName: string | null;
  cuentas: number;
  createdAt: string;
  lastSignInAt: string | null;
  emailConfirmed: boolean;
  obras: number;
  obrasEjemplo: number;
  itemsPresupuesto: number;
  subscriptionStatus: string | null;
  trialEndsAt: string | null;
  trialVencido: boolean;
}

export interface AdminOrganization {
  organizationId: string;
  name: string;
  createdAt: string;
  miembros: number;
  ownerEmail: string | null;
  planId: string | null;
  subscriptionStatus: string | null;
  trialEndsAt: string | null;
  trialVencido: boolean;
  obras: number;
  obrasEjemplo: number;
  itemsPresupuesto: number;
  ultimaActividad: string | null;
}

export interface AdminHealthItem { id: string; label: string; createdAt: string }

export interface AdminHealth {
  usuariosSinPerfil: AdminHealthItem[];
  perfilesSinCuenta: AdminHealthItem[];
  cuentasSinObraPropia: AdminHealthItem[];
  cuentasSinSuscripcion: number;
  trialsVencidosEnTrialing: number;
}

export interface AdminCatalogActivity {
  dia: string;
  entidad: string;
  operacion: string;
  cantidad: number;
  actorEmail: string;
}

type Row = Record<string, unknown>;
const num = (v: unknown) => Number(v ?? 0);
const str = (v: unknown) => (v == null ? null : String(v));

export async function rpc<T>(fn: string, args?: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.rpc(fn, args);
  if (error) {
    throw new Error(error.code === '42501' ? 'Sin permiso para ver el panel de administración.' : error.message);
  }
  return data as T;
}

const healthItems = (v: unknown, labelKey: 'email' | 'name'): AdminHealthItem[] =>
  ((v as Row[] | null) ?? []).map(r => ({
    id: String(r.id),
    label: String(r[labelKey] ?? '—'),
    createdAt: String(r.created_at),
  }));

export const adminService = {
  async overview(): Promise<AdminOverview> {
    const r = await rpc<Row>('admin_overview');
    const e = (r.embudo ?? {}) as Row;
    return {
      generado: String(r.generado),
      usuariosTotal: num(r.usuarios_total),
      altas7d: num(r.altas_7d),
      altas30d: num(r.altas_30d),
      ingresos1d: num(r.ingresos_1d),
      ingresos7d: num(r.ingresos_7d),
      ingresos30d: num(r.ingresos_30d),
      cuentasTotal: num(r.cuentas_total),
      cuentasConObraPropia: num(r.cuentas_con_obra_propia),
      obrasTotal: num(r.obras_total),
      obras30d: num(r.obras_30d),
      obrasEjemplo: num(r.obras_ejemplo),
      itemsPresupuestoTotal: num(r.items_presupuesto_total),
      trialsVigentes: num(r.trials_vigentes),
      trialsVencen7d: num(r.trials_vencen_7d),
      trialsVencidos: num(r.trials_vencidos),
      suscripcionesPagas: num(r.suscripciones_pagas),
      altasPorSemana: ((r.altas_por_semana as Row[] | null) ?? []).map(s => ({ semana: String(s.semana), altas: num(s.altas) })),
      embudo: {
        registrados: num(e.registrados),
        emailConfirmado: num(e.email_confirmado),
        conObraPropia: num(e.con_obra_propia),
        con10Items: num(e.con_10_items),
      },
    };
  },

  async listUsers(): Promise<AdminUser[]> {
    const rows = await rpc<Row[]>('admin_list_users');
    return (rows ?? []).map(r => ({
      userId: String(r.user_id),
      email: String(r.email ?? ''),
      fullName: str(r.full_name),
      hasProfile: Boolean(r.has_profile),
      systemRole: String(r.system_role ?? 'user'),
      organizationId: str(r.organization_id),
      organizationName: str(r.organization_name),
      cuentas: num(r.cuentas),
      createdAt: String(r.created_at),
      lastSignInAt: str(r.last_sign_in_at),
      emailConfirmed: Boolean(r.email_confirmed),
      obras: num(r.obras),
      obrasEjemplo: num(r.obras_ejemplo),
      itemsPresupuesto: num(r.items_presupuesto),
      subscriptionStatus: str(r.subscription_status),
      trialEndsAt: str(r.trial_ends_at),
      trialVencido: Boolean(r.trial_vencido),
    }));
  },

  async listOrganizations(): Promise<AdminOrganization[]> {
    const rows = await rpc<Row[]>('admin_list_organizations');
    return (rows ?? []).map(r => ({
      organizationId: String(r.organization_id),
      name: String(r.name ?? ''),
      createdAt: String(r.created_at),
      miembros: num(r.miembros),
      ownerEmail: str(r.owner_email),
      planId: str(r.plan_id),
      subscriptionStatus: str(r.subscription_status),
      trialEndsAt: str(r.trial_ends_at),
      trialVencido: Boolean(r.trial_vencido),
      obras: num(r.obras),
      obrasEjemplo: num(r.obras_ejemplo),
      itemsPresupuesto: num(r.items_presupuesto),
      ultimaActividad: str(r.ultima_actividad),
    }));
  },

  async health(): Promise<AdminHealth> {
    const r = await rpc<Row>('admin_health');
    return {
      usuariosSinPerfil: healthItems(r.usuarios_sin_perfil, 'email'),
      perfilesSinCuenta: healthItems(r.perfiles_sin_cuenta, 'email'),
      cuentasSinObraPropia: healthItems(r.cuentas_sin_obra_propia, 'name'),
      cuentasSinSuscripcion: num(r.cuentas_sin_suscripcion),
      trialsVencidosEnTrialing: num(r.trials_vencidos_en_trialing),
    };
  },

  async catalogActivity(desde?: string): Promise<AdminCatalogActivity[]> {
    const rows = await rpc<Row[]>('admin_catalog_activity', desde ? { p_desde: desde } : undefined);
    return (rows ?? []).map(r => ({
      dia: String(r.dia),
      entidad: String(r.entidad),
      operacion: String(r.operacion),
      cantidad: num(r.cantidad),
      actorEmail: String(r.actor_email ?? '—'),
    }));
  },
};
