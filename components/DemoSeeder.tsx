import React, { useEffect, useMemo, useState } from 'react';
import { Loader2, AlertTriangle, Home, CheckCircle2, ChevronDown, X } from 'lucide-react';
import { useERP } from '../context/ERPContext';
import { useMasterTasks } from '../hooks/useMasterTasks';
import { useMasterMaterials } from '../hooks/useMasterMaterials';
import { useQuickBudgetApply } from '../hooks/useQuickBudgetApply';
import { masterTasksService } from '../services/masterTasksSupabaseService';
import { makeSourceResolver } from '../src/features/quickBudget/resolveSource';
import { buildDemoRows, buildSheetLines, DEMO_NAME, DEMO_SHEETS } from '../src/features/demo/demoHouse';
import { clearDemoPending, isDemoPending, markDemo, waitForProject } from '../src/features/demo/demoState';
import { demoProgress, isDemoRunning, useDemoProgress } from '../src/features/demo/demoProgress';
import type { QuickSelection } from './QuickBudgetWizard';

const newId = () => crypto.randomUUID();

/** Obra cuya carga ya arrancó en esta pestaña: evita una segunda carga si el componente se vuelve a montar. */
let startedFor: string | null = null;

/**
 * Llena la obra de ejemplo recién creada: copia las tareas del Catálogo ObraFlow, carga los ítems
 * con el mismo camino del presupuesto rápido y agrega planillas de medición. Se monta con la obra
 * activa y no hace nada si no hay una carga pendiente. La carga corre en segundo plano: el usuario
 * puede seguir recorriendo la app mientras una tarjeta muestra el avance.
 */
export const DemoSeeder: React.FC<{ onDone: (tab: string) => void }> = ({ onDone }) => {
  const { project, tasksLoaded, budgetItemsLoading, saveMeasurementSheet, updateBudgetItem } = useERP();
  const orgId = project.organizationId;
  const { tasks: masterTasks, refetch } = useMasterTasks(orgId);
  const { items: masterMaterials } = useMasterMaterials(orgId);
  const masterMaterialsMap = useMemo(() => Object.fromEntries(masterMaterials.map(m => [m.id, m])), [masterMaterials]);
  const { apply } = useQuickBudgetApply({ masterTasks, refetchMasterTasks: refetch, masterMaterialsMap });

  const pending = !!orgId && project.name === DEMO_NAME && project.items.length === 0 && isDemoPending(orgId);

  // Las funciones de escritura quedan atadas a la obra de ejemplo desde el arranque,
  // así que la carga no se desvía aunque el usuario cambie de pantalla.
  const run = async () => {
    const projectId = project.id;
    startedFor = projectId;
    demoProgress.set({ kind: 'demo', phase: 'start', done: 0, total: 0, error: '', message: '', projectId });
    try {
      if (!(await waitForProject(projectId))) throw new Error('La obra no terminó de guardarse.');
      const [{ RUBRO_TEMPLATES }, globalTasks] = await Promise.all([
        import('../src/features/quickBudget/rubroTemplates'),
        masterTasksService.listGlobal(),
      ]);
      const resolve = makeSourceResolver(masterTasks, globalTasks);
      const rows: QuickSelection[] = buildDemoRows(RUBRO_TEMPLATES)
        .map(r => ({ ...r, source: resolve(r.task.name, r.task.code, r.task.unit) }));

      const { created } = await apply(rows, DEMO_NAME, (done, total, p) => {
        demoProgress.set({ phase: p, done, total });
      });

      demoProgress.set({ phase: 'sheets' });
      for (const { row, budgetItemId } of created) {
        const defs = row.task.code ? DEMO_SHEETS[row.task.code] : undefined;
        if (!defs) continue;
        const { lines, total } = buildSheetLines(defs, newId);
        saveMeasurementSheet({
          id: newId(), organizationId: orgId, budgetItemId, lines, totalQuantity: total,
          lastUpdated: new Date().toISOString(), updatedBy: 'ObraFlow',
        });
        if (Math.abs(total - row.quantity) > 0.0005) updateBudgetItem(budgetItemId, { quantity: total });
      }

      clearDemoPending();
      await markDemo(orgId, 'creada');
      demoProgress.set({ phase: 'done' });
    } catch (e: any) {
      console.error('[DemoSeeder]', e);
      demoProgress.set({ phase: 'error', error: e?.message ?? 'No se pudo armar la obra de ejemplo.' });
    }
  };

  useEffect(() => {
    if (!pending || startedFor === project.id || isDemoRunning() || !tasksLoaded || budgetItemsLoading) return;
    run();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pending, project.id, tasksLoaded, budgetItemsLoading]);

  const s = useDemoProgress();
  const isThisProject = s.projectId === project.id;
  return (
    <DemoProgressCard
      onOpen={isThisProject ? () => onDone('budget') : undefined}
      onRetry={isThisProject && s.kind === 'demo' && project.items.length === 0 ? run : undefined}
      partial={isThisProject && project.items.length > 0}
    />
  );
};

/**
 * Tarjeta flotante con el avance de la obra de ejemplo. No bloquea la pantalla.
 * Se muestra tanto dentro de una obra como en el panel de obras.
 */
export const DemoProgressCard: React.FC<{
  /** Abre el presupuesto de la obra de ejemplo cuando terminó. */
  onOpen?: () => void;
  openLabel?: string;
  onRetry?: () => void;
  /** La obra quedó cargada a medias (solo para el mensaje de error). */
  partial?: boolean;
}> = ({ onOpen, openLabel = 'Ver el presupuesto', onRetry, partial }) => {
  const s = useDemoProgress();
  const [collapsed, setCollapsed] = useState(true);

  if (s.phase === 'idle') return null;
  const obra = s.kind === 'obra';

  const close = () => {
    if (s.phase === 'error') clearDemoPending();
    demoProgress.set({ phase: 'idle' });
    setCollapsed(true);
  };

  const pct = s.phase === 'sheets' || s.phase === 'done' ? 100 : s.total > 0 ? Math.round((s.done / s.total) * 100) : 0;
  const label = s.phase === 'catalog' ? `Copiando tareas del Catálogo ObraFlow (${s.done} de ${s.total})`
    : s.phase === 'items' ? `Cargando ítems del presupuesto (${s.done} de ${s.total})`
    : s.phase === 'sheets' ? 'Agregando planillas de medición'
    : s.phase === 'done' ? (obra ? 'El presupuesto está cargado.' : 'La obra de ejemplo está lista.')
    : 'Preparando la obra';

  if (collapsed && isDemoRunning(s)) {
    return (
      <button
        onClick={() => setCollapsed(false)}
        className="fixed bottom-4 right-4 z-[60] flex items-center gap-2 rounded-full bg-white border border-slate-200 shadow-lg px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
        aria-label={obra ? 'Cargando el presupuesto: ver el avance' : 'Armando la obra de ejemplo: ver el avance'} title="Ver el avance"
      >
        <Loader2 size={14} className="animate-spin text-blue-600" /> {obra ? 'Tu presupuesto' : 'Obra de ejemplo'} · {pct}%
      </button>
    );
  }

  return (
    <div
      className="fixed bottom-4 left-4 right-4 sm:left-auto sm:w-96 z-[60] bg-white rounded-xl shadow-2xl border border-slate-200 p-4"
      role="status" aria-live="polite" aria-labelledby="demo-title"
    >
      <div className="flex items-start gap-3 mb-3">
        <div className="w-9 h-9 shrink-0 rounded-lg bg-blue-100 flex items-center justify-center"><Home size={18} className="text-blue-600" /></div>
        <div className="flex-1 min-w-0">
          <h2 id="demo-title" className="font-bold text-sm text-slate-800">
            {obra ? (s.phase === 'done' ? 'Presupuesto listo' : 'Armando tu presupuesto') : s.phase === 'done' ? 'Obra de ejemplo lista' : 'Armando la obra de ejemplo'}
          </h2>
          <p className="text-xs text-slate-500">{obra ? 'Con las medidas y opciones que elegiste' : 'Vivienda en planta baja de 70 m², sistema tradicional con losa'}</p>
        </div>
        {isDemoRunning(s) ? (
          <button onClick={() => setCollapsed(true)} className="p-1 rounded text-slate-400 hover:text-slate-600 hover:bg-slate-100" aria-label="Minimizar">
            <ChevronDown size={16} />
          </button>
        ) : (
          <button onClick={close} className="p-1 rounded text-slate-400 hover:text-slate-600 hover:bg-slate-100" aria-label="Cerrar">
            <X size={16} />
          </button>
        )}
      </div>

      {s.phase === 'error' ? (
        <div className="space-y-3">
          <p className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2 flex gap-2">
            <AlertTriangle size={16} className="shrink-0 mt-0.5" /> {s.error}
          </p>
          {obra && !partial && <p className="text-xs text-slate-600">La obra quedó creada. Podés cargarla de nuevo desde <strong>Presupuesto rápido</strong>.</p>}
          {partial && (
            <p className="text-xs text-slate-600">La obra quedó cargada a medias. Podés volver a armarla desde <strong>Ajustes de la obra → Reiniciar</strong>.</p>
          )}
          <div className="flex justify-end gap-2">
            <button onClick={close} className="px-3 py-1.5 text-sm rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50">Cerrar</button>
            {onRetry && (
              <button onClick={onRetry} className="px-3 py-1.5 text-sm rounded-lg bg-blue-600 text-white font-bold hover:bg-blue-700">Reintentar</button>
            )}
          </div>
        </div>
      ) : s.phase === 'done' ? (
        <div className="space-y-3">
          <p className="text-sm text-slate-700 flex items-center gap-2"><CheckCircle2 size={15} className="text-emerald-600" /> {label}</p>
          {s.message && <p className="text-xs text-slate-600 whitespace-pre-line">{s.message}</p>}
          <div className="flex justify-end gap-2">
            <button onClick={close} className="px-3 py-1.5 text-sm rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50">Cerrar</button>
            {onOpen && (
              <button onClick={() => { onOpen(); close(); }} className="px-3 py-1.5 text-sm rounded-lg bg-blue-600 text-white font-bold hover:bg-blue-700">{openLabel}</button>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-2">
          <p className="text-sm text-slate-700 flex items-center gap-2"><Loader2 size={15} className="animate-spin text-blue-600 shrink-0" /> {label}</p>
          <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
            <div className="h-full bg-blue-600 transition-all" style={{ width: `${pct}%` }} />
          </div>
          <p className="text-xs text-slate-500">Tarda uno o dos minutos. Mientras tanto podés recorrer ObraFlow; solo no cierres la pestaña.</p>
        </div>
      )}
    </div>
  );
};
