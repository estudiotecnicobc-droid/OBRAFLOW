import type { EstadoSuscripcion } from './adminFormat';

const PANTALLAS: Record<string, string> = {
  mis_proyectos: 'Mis proyectos', dashboard: 'Inicio de la obra', budget: 'Presupuesto', grid: 'Presupuesto · análisis de costos',
  measurements: 'Presupuesto · mediciones', computo: 'Presupuesto · cómputo', apu: 'Análisis de precio', planning: 'Planificación',
  management: 'Avance y control', subcontractors: 'Subcontratistas', reception: 'Recepción de remitos', tools: 'Equipos',
  quality: 'Control de calidad', documents: 'Documentación', project_labor: 'Personal de la obra', reports_view: 'Reportes',
  settings: 'Ajustes de la obra', company_labor: 'Mano de obra', company_labor_uocra: 'Mano de obra', labor_cost: 'Mano de obra',
  company_team: 'Equipo y permisos', admin_apu: 'Catálogo maestro', admin: 'Catálogo maestro', admin_catalog: 'Catálogo maestro',
  admin_resources: 'Recursos globales', chandias: 'Calculador de materiales', reports: 'Reportes de empresa',
  admin_indices: 'Configuración', admin_system: 'Configuración', help: 'Ayuda',
};
export const pantallaLabel = (id: string | null | undefined): string => (id ? PANTALLAS[id] ?? id : '—');

export const HECHOS: Record<string, string> = {
  obra_creada: 'Creó una obra', obra_ejemplo: 'Abrió la obra de ejemplo', obra_eliminada: 'Eliminó una obra', obra_estado: 'Cambió el estado de la obra',
  items_agregados: 'Agregó ítems al presupuesto', items_modificados: 'Modificó ítems del presupuesto', items_eliminados: 'Eliminó ítems del presupuesto',
  tareas_agregadas: 'Agregó tareas', tareas_modificadas: 'Modificó tareas', materiales_agregados: 'Agregó materiales',
  materiales_modificados: 'Modificó materiales', invitacion_creada: 'Invitó a alguien', certificado_creado: 'Creó un certificado',
  avance_cargado: 'Cargó avance', reporte_exportado: 'Exportó o imprimió', presupuesto_rapido: 'Usó el presupuesto rápido',
  pantalla: 'Abrió una pantalla', activo: 'Estuvo usando la app', origen: 'Llegó desde',
};
export const hechoLabel = (id: string): string => HECHOS[id] ?? id;

export function hechoDetalle(event: string, n: number, props: Record<string, unknown>): string {
  const d = typeof props.detalle === 'string' ? props.detalle : '';
  switch (event) {
    case 'pantalla': return pantallaLabel(d);
    case 'activo': return `${n} min`;
    case 'obra_estado': return props.estado === 'active' ? 'En obra' : 'En presupuesto';
    case 'reporte_exportado': return `${props.formato === 'excel' ? 'Excel' : 'PDF o impresión'}${n > 1 ? ` · ${n} veces` : ''}`;
    case 'presupuesto_rapido': return d;
    case 'origen': return [props.utm_source, props.utm_medium, props.utm_campaign, props.ref].filter(Boolean).join(' · ');
    default: return n > 1 ? n.toLocaleString('es-AR') : '';
  }
}

export const ACCIONES: Record<string, string> = {
  ver_obra: 'Abrió una obra', revisar_obra: 'Revisó una obra', extender_prueba: 'Extendió la prueba', nota: 'Nota interna',
  estado_problema: 'Cambió el estado de un problema', estado_error: 'Cambió el estado de una falla',
};

type Estado = { id: string; label: string; tone: EstadoSuscripcion['tone'] };
export const ESTADOS_PROBLEMA: Estado[] = [
  { id: 'nuevo', label: 'Nuevo', tone: 'bad' }, { id: 'en_curso', label: 'En curso', tone: 'warn' },
  { id: 'resuelto', label: 'Resuelto', tone: 'ok' }, { id: 'descartado', label: 'Descartado', tone: 'muted' },
];
export const ESTADOS_ERROR: Estado[] = [
  { id: 'nuevo', label: 'Nueva', tone: 'bad' }, { id: 'en_curso', label: 'En curso', tone: 'warn' },
  { id: 'corregido', label: 'Corregida', tone: 'ok' }, { id: 'ignorado', label: 'No es una falla', tone: 'muted' },
];
export const ESTADOS_REVISION: Estado[] = [
  { id: 'ok', label: 'Revisada', tone: 'ok' }, { id: 'revisar', label: 'A revisar', tone: 'warn' },
  { id: 'con_problemas', label: 'Con problemas', tone: 'bad' },
];
