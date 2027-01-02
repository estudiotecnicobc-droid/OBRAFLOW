import React, { useMemo } from 'react';
import { useERP } from '../context/ERPContext';
import { useObraMaterialsMap } from '../src/features/equipment/useEquipmentStore';
import { calculateUnitPrice } from '../services/calculationService';
import { ArrowRight, FileText, Settings2 } from 'lucide-react';
import { NextStepsCard } from './ProjectStage';
import { ProjectDashboardHeader } from './ProjectDashboardHeader';
import { useAuth } from '../context/AuthContext';
import { useBudgetKStore } from '../store/useBudgetKStore';

const OnboardingChecklist: React.FC<{ onNavigate?: (tab: string) => void }> = ({ onNavigate }) => {
  interface SimpleStep {
    number: number;
    title: string;
    description: string;
    actionLabel: string;
    tab: string;
    done: boolean;
  }
  const simpleSteps: SimpleStep[] = [
    {
      number: 1,
      title: 'Medí tu proyecto',
      description: 'Cargá las medidas en el cómputo por dimensiones y mandá los ítems al presupuesto.',
      actionLabel: 'Iniciar cómputo',
      tab: 'computo',
      done: false,
    },
    {
      number: 2,
      title: 'Valorizá la obra',
      description: 'Revisá los ítems del presupuesto, ajustá cantidades y precios.',
      actionLabel: 'Ver Presupuesto',
      tab: 'budget',
      done: false,
    },
    {
      number: 3,
      title: 'Generá entregables',
      description: 'Descargá fichas APU, resúmenes de presupuesto y reportes de gestión.',
      actionLabel: 'Centro de Reportes',
      tab: 'reports_view',
      done: false,
    },
  ];

  return (
    <div className="bg-white border border-blue-100 rounded-2xl shadow-sm overflow-hidden">
      {/* Header */}
      <div className="bg-gradient-to-r from-blue-600 to-blue-700 px-6 py-5">
        <h3 className="text-white font-bold text-lg">Empezá tu presupuesto en 3 pasos</h3>
        <p className="text-blue-100 text-sm mt-0.5">
          Este proyecto todavía no tiene ítems. Seguí el flujo para presupuestar tu obra.
        </p>
      </div>

      <div className="divide-y divide-slate-50">
        {simpleSteps.map((step, idx) => (
          <div
            key={step.number}
            className="flex items-center gap-4 px-6 py-4 hover:bg-slate-50/60 transition-colors"
          >
            <div className="flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center bg-slate-100 text-slate-400">
              <span className="text-xs font-bold">{step.number}</span>
            </div>

            <div className="flex-1 min-w-0">
              <p className="text-sm font-bold text-slate-800">{step.title}</p>
              <p className="text-xs text-slate-500 mt-0.5">{step.description}</p>
            </div>

            {onNavigate && (
              <button
                onClick={() => onNavigate(step.tab)}
                className={`flex-shrink-0 flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-lg transition-colors ${
                  idx === 0
                    ? 'text-white bg-blue-600 hover:bg-blue-700 shadow-sm shadow-blue-200'
                    : 'text-slate-500 bg-slate-100 hover:bg-slate-200'
                }`}
              >
                {step.actionLabel} <ArrowRight size={12} />
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};

interface DashboardProps {
  onNavigate?: (tab: string) => void;
}

/**
 * Inicio de la obra: datos, plazo y curva de avance, y próximos pasos. Las estadísticas de costos,
 * la lista de materiales y las fichas están en Reportes → Reporte completo.
 */
export const Dashboard: React.FC<DashboardProps> = ({ onNavigate }) => {
  const { project, tasks, yieldsIndex, toolYieldsIndex, toolsMap, laborCategoriesMap, taskLaborYieldsIndex, taskCrewYieldsIndex, crewsMap, budgetItemsLoading, tasksLoaded } = useERP();
  const materialsMap = useObraMaterialsMap();
  const { hasPermission } = useAuth();

  // 1. Cálculos de Estadísticas Globales
  // Gastos generales del Cuadro Empresario (GGD + GGI), los mismos que usa el presupuesto.
  const storedBusinessConfig = useBudgetKStore(s => s.configs[project.id]);
  const indirectPct = useMemo(() => {
      const cfg = project.businessConfig ?? storedBusinessConfig;
      if (cfg) return cfg.ggdPct + cfg.ggiPct;
      return ((project.pricing?.generalExpensesPercent ?? 15) + (project.pricing?.financialExpensesPercent ?? 3)) / 100;
  }, [project.businessConfig, storedBusinessConfig, project.pricing]);
  // Porcentaje de indirectos tal como se muestra: el mismo dato con que se calcula el monto (QA obra 6).
  const indirectPctLabel = (indirectPct * 100).toLocaleString('es-AR', { maximumFractionDigits: 1 });

  const stats = useMemo(() => {
    let totalCost = 0;
    let totalMaterialCost = 0;
    let totalLaborCost = 0;
    let totalToolCost = 0;
    let totalFixedCost = 0;
    let totalDurationDays = 0;
    const byRubro: Record<string, number> = {}; // costo directo agrupado por rubro/categoría
    let discarded = 0;

    project.items.forEach(item => {
      const task = tasks.find(t => t.id === item.taskId);
      if (!task) {
        discarded++;
        return;
      }
      const unitAnalysis = calculateUnitPrice(task, yieldsIndex, materialsMap, toolYieldsIndex, toolsMap, taskCrewYieldsIndex, crewsMap, laborCategoriesMap, 9, taskLaborYieldsIndex);
      const itemTotal = unitAnalysis.totalUnitCost * item.quantity;

      totalCost          += itemTotal;
      totalMaterialCost  += unitAnalysis.materialCost * item.quantity;
      totalLaborCost     += unitAnalysis.laborCost    * item.quantity;
      totalToolCost      += unitAnalysis.toolCost     * item.quantity;
      totalFixedCost     += unitAnalysis.fixedCost    * item.quantity;

      const rubro = task.category?.trim() || 'Sin categoría';
      byRubro[rubro] = (byRubro[rubro] || 0) + itemTotal;

      const duration = item.manualDuration || (task.dailyYield > 0 ? item.quantity / task.dailyYield : 1);
      totalDurationDays += duration;
    });

    if (discarded > 0) {
      console.warn(`[Dashboard] ${discarded}/${project.items.length} ítems descartados: task no encontrada. Tasks disponibles: ${tasks.length}`);
    }

    // Costo indirecto: GGD + GGI del Cuadro Empresario, sobre el costo directo.
    const indirectCost = totalCost * indirectPct;
    const totalCostWithIndirects = totalCost + indirectCost;

    return {
      totalCost,
      totalCostWithIndirects,
      totalMaterialCost,
      totalLaborCost,
      totalToolCost,
      totalFixedCost,
      indirectCost,
      totalDurationDays,
      byRubro,
    };
  }, [project, tasks, yieldsIndex, materialsMap, toolYieldsIndex, toolsMap, laborCategoriesMap, taskLaborYieldsIndex, taskCrewYieldsIndex, crewsMap, indirectPct]);

  if (budgetItemsLoading || !tasksLoaded) {
    return (
      <div className="flex items-center justify-center h-full">
        <p className="text-sm text-slate-400 animate-pulse">Cargando datos del proyecto...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-500 pb-20">
      {/* Encabezado */}
      <div className="flex flex-col md:flex-row md:max-lg:flex-wrap justify-between items-start md:items-center gap-4">
        <div>
            <div className="flex items-center gap-2">
                <h2 className="text-2xl font-bold text-slate-800">{project.name}</h2>
                {onNavigate && hasPermission(['admin']) && (
                <button
                    onClick={() => onNavigate('settings')}
                    className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-slate-500 hover:text-blue-600 hover:bg-slate-100 rounded-lg border border-slate-200 transition-colors"
                >
                    <Settings2 size={14} /> Ajustes de la obra
                </button>
                )}
            </div>
            <div className="flex items-center gap-2 mt-1">
                <span className="text-sm text-slate-500">Cliente: {project.client}</span>
                <span className="w-1 h-1 rounded-full bg-slate-300"></span>
                <span className="text-sm font-bold text-blue-600" title={`Costo directo $${stats.totalCost.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} más ${(indirectPct * 100).toLocaleString('es-AR', { maximumFractionDigits: 1 })} % de gastos generales (GGD + GGI del Cuadro Empresario)`}>Total con indirectos: ${stats.totalCostWithIndirects.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
            </div>
        </div>
        {project.items.length > 0 && onNavigate && (
          <button
            onClick={() => onNavigate('reports_view')}
            className="px-4 py-2 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 rounded-lg text-sm font-bold flex items-center gap-2 shadow-sm transition-all"
            title="Reporte completo, presupuesto, materiales, mano de obra y fichas"
          >
            <FileText size={16} /> Reportes
          </button>
        )}
      </div>

      {/* ── TARJETA DE ARRANQUE — solo cuando el proyecto está vacío ─── */}
      {project.items.length === 0 && (
        <OnboardingChecklist onNavigate={onNavigate} />
      )}

      {project.items.length > 0 && <ProjectDashboardHeader onNavigate={onNavigate} />}
      {project.items.length > 0 && <NextStepsCard onNavigate={onNavigate} />}
    </div>
  );
};
