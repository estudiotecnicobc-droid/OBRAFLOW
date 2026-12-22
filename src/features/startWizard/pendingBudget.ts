// Presupuesto elegido en el asistente de inicio, entre que se crea la obra y se cargan sus ítems.
// Vive en memoria: la carga necesita la obra ya activa.

import type { V } from '../quickBudget/types';
import type { QuickSelection } from '../../../components/QuickBudgetWizard';
import type { ObraTipo } from './obraModel';

/** Lo que respondió el usuario sobre la obra completa. */
export interface ObraAnswers { type: ObraTipo; touched: V }

export interface PendingBudget {
  orgId: string;
  projectName: string;
  /** Obras que ya existían: la nueva es la que no está acá. */
  knownIds: string[];
  rows: QuickSelection[];
  label: string;
  answers?: ObraAnswers;
}

let pending: PendingBudget | null = null;

export const pendingBudget = {
  get: () => pending,
  set(p: PendingBudget) { pending = p; },
  /** La devuelve y la saca, para que no se cargue dos veces. */
  take(): PendingBudget | null { const p = pending; pending = null; return p; },
};

export function matchesPending(p: PendingBudget | null, project: { id: string; name: string; organizationId: string; items: unknown[] }): boolean {
  return !!p && p.orgId === project.organizationId && p.projectName === project.name
    && project.items.length === 0 && !p.knownIds.includes(project.id);
}

const key = (projectId: string) => `obraflow_obra_medidas_${projectId}`;

/** Guarda las medidas de la obra para que un rubro que se agregue después parta de la misma geometría. */
export function saveAnswers(projectId: string, a: ObraAnswers): void {
  try { localStorage.setItem(key(projectId), JSON.stringify(a)); } catch { /* sin almacenamiento */ }
}

export function loadAnswers(projectId: string): ObraAnswers | undefined {
  try {
    const a = JSON.parse(localStorage.getItem(key(projectId)) ?? 'null');
    return a && typeof a.type === 'string' && a.touched && typeof a.touched === 'object' ? a : undefined;
  } catch { return undefined; }
}
