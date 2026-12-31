import { useEffect, useMemo } from 'react';
import { create } from 'zustand';
import { useAuth } from '../../../context/AuthContext';
import { useERP } from '../../../context/ERPContext';
import type { Material } from '../../../types';
import {
  applyEquipment, CompanyEquipment, DEFAULT_PROJECT_EQUIPMENT, EquipmentContext, isOwned, ProjectEquipment,
} from './equipmentCost';
import { EquipmentData, equipmentService } from './equipmentService';

type Status = 'idle' | 'loading' | 'ready' | 'unavailable' | 'error';

interface EquipmentState extends EquipmentData {
  status: Status;
  organizationId: string;
  saveFailed: boolean;
  load: (organizationId: string) => Promise<void>;
  setOwned: (equipmentId: string, owned: boolean) => void;
  updateCompany: (equipmentId: string, updates: Pick<CompanyEquipment, 'purchasePrice' | 'lifeDays'>) => void;
  updateProject: (projectId: string, updates: Partial<ProjectEquipment>) => void;
}

const EMPTY: EquipmentData = { company: {}, projects: {} };

export const useEquipmentStore = create<EquipmentState>((set, get) => {
  let queue: Promise<void> = Promise.resolve();
  /** Guarda en orden; si falla, avisa y vuelve a lo que hay en la base. */
  const persist = (organizationId: string, save: () => Promise<void>) => {
    set({ saveFailed: false });
    queue = queue.then(save).catch(async e => {
      console.error('[useEquipmentStore]', e);
      if (get().organizationId !== organizationId) return;
      set({ saveFailed: true });
      await get().load(organizationId);
    });
  };
  const saveCompany = (next: CompanyEquipment) => {
    const { organizationId } = get();
    set(s => ({ company: { ...s.company, [next.equipmentId]: next } }));
    persist(organizationId, () => equipmentService.saveCompany(organizationId, next));
  };

  return {
    ...EMPTY,
    status: 'idle',
    organizationId: '',
    saveFailed: false,

    load: async organizationId => {
      if (get().organizationId !== organizationId) set({ ...EMPTY, organizationId, status: 'loading', saveFailed: false });
      else if (get().status !== 'ready') set({ status: 'loading' });
      try {
        const data = await equipmentService.load(organizationId);
        if (get().organizationId !== organizationId) return;
        set(data ? { ...data, status: 'ready' } : { ...EMPTY, status: 'unavailable' });
      } catch (e) {
        if (get().organizationId !== organizationId) return;
        console.error('[useEquipmentStore.load]', e);
        set({ status: 'error' });
      }
    },

    setOwned: (equipmentId, owned) => {
      const current = get().company[equipmentId] ?? { equipmentId };
      if (isOwned(current) === owned) return;
      const now = new Date().toISOString();
      saveCompany(owned
        ? { ...current, ownedSince: current.ownedSince ?? now, ownedUntil: undefined }
        : { ...current, ownedUntil: now });
    },

    updateCompany: (equipmentId, updates) => saveCompany({ equipmentId, ...get().company[equipmentId], ...updates }),

    updateProject: (projectId, updates) => {
      const { organizationId } = get();
      const next = { ...(get().projects[projectId] ?? DEFAULT_PROJECT_EQUIPMENT), ...updates };
      set(s => ({ projects: { ...s.projects, [projectId]: next } }));
      persist(organizationId, () => equipmentService.saveProject(organizationId, projectId, next));
    },
  };
});

/** Carga las máquinas de la empresa activa la primera vez que hace falta. */
export function useEquipment(): EquipmentState {
  const { user } = useAuth();
  const state = useEquipmentStore();
  const orgId = user?.organizationId ?? '';
  useEffect(() => {
    const s = useEquipmentStore.getState();
    if (orgId && (s.organizationId !== orgId || s.status === 'idle')) s.load(orgId);
  }, [orgId]);
  return state;
}

export function useProjectEquipmentContext(): EquipmentContext {
  const { project } = useERP();
  const { company, projects } = useEquipment();
  const saved = projects[project.id];
  return useMemo(
    () => ({ company, project: saved ?? DEFAULT_PROJECT_EQUIPMENT, projectCreatedAt: project.createdAt }),
    [company, saved, project.createdAt],
  );
}

/**
 * Insumos con el costo de la obra activa: el alquiler de cada máquina se reemplaza por su desgaste o por $ 0
 * según quién la pone. Usar para todo costo de la obra; los del catálogo de la empresa siguen en `useERP`.
 */
export function useObraMaterialsMap(): Record<string, Material> {
  const { materialsMap } = useERP();
  const ctx = useProjectEquipmentContext();
  return useMemo(() => applyEquipment(materialsMap, ctx), [materialsMap, ctx]);
}
