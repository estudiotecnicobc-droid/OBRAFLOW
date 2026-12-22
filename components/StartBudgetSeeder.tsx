import React, { useEffect, useMemo, useState } from 'react';
import { useERP } from '../context/ERPContext';
import { useMasterTasks } from '../hooks/useMasterTasks';
import { useMasterMaterials } from '../hooks/useMasterMaterials';
import { useQuickBudgetApply } from '../hooks/useQuickBudgetApply';
import { waitForProject } from '../src/features/demo/demoState';
import { demoProgress, isDemoRunning, useDemoProgress } from '../src/features/demo/demoProgress';
import { matchesPending, pendingBudget, saveAnswers } from '../src/features/startWizard/pendingBudget';

/**
 * Carga en la obra recién creada el presupuesto que se armó en el asistente de inicio. Corre en
 * segundo plano y muestra el avance en la misma tarjeta de la obra de ejemplo.
 */
export const StartBudgetSeeder: React.FC<{ onStart: () => void }> = ({ onStart }) => {
  const { project } = useERP();
  // Mientras se arma la obra de ejemplo se espera: las dos copian tareas del mismo catálogo.
  const busy = isDemoRunning(useDemoProgress());
  return !busy && matchesPending(pendingBudget.get(), project) ? <Loader onStart={onStart} /> : null;
};

const Loader: React.FC<{ onStart: () => void }> = ({ onStart }) => {
  const { project, tasksLoaded, budgetItemsLoading } = useERP();
  const orgId = project.organizationId;
  const { tasks: masterTasks, refetch } = useMasterTasks(orgId);
  const { items: masterMaterials, loading: materialsLoading } = useMasterMaterials(orgId);
  const masterMaterialsMap = useMemo(() => Object.fromEntries(masterMaterials.map(m => [m.id, m])), [masterMaterials]);
  const { apply } = useQuickBudgetApply({ masterTasks, refetchMasterTasks: refetch, masterMaterialsMap });
  // El primer render todavía no arrancó a leer los materiales.
  const [mounted, setMounted] = useState(false);
  useEffect(() => { const t = setTimeout(() => setMounted(true), 0); return () => clearTimeout(t); }, []);
  const ready = mounted && tasksLoaded && !budgetItemsLoading && !materialsLoading;

  useEffect(() => {
    if (!ready) return;
    const p = pendingBudget.take();
    if (!p) return;
    const projectId = project.id;
    if (p.answers) saveAnswers(projectId, p.answers);
    demoProgress.set({ kind: 'obra', phase: 'start', done: 0, total: 0, error: '', message: '', projectId });
    onStart();
    (async () => {
      try {
        if (!(await waitForProject(projectId))) throw new Error('La obra no terminó de guardarse. Revisá tu conexión.');
        const { message } = await apply(p.rows, p.label, (done, total, phase) => demoProgress.set({ phase, done, total }), true);
        demoProgress.set({ phase: 'done', message });
      } catch (e: any) {
        console.error('[StartBudgetSeeder]', e);
        demoProgress.set({ phase: 'error', error: e?.message ?? 'No se pudo cargar el presupuesto.' });
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);

  return null;
};
