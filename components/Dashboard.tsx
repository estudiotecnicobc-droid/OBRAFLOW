import React, { useMemo, useState, useRef, useEffect } from 'react';
import { todayInBuenosAires } from '../services/evmCurve';
import { createPortal } from 'react-dom';
import XLSXStyle from 'xlsx-js-style';
import { useERP } from '../context/ERPContext';
import { useAuth } from '../context/AuthContext';
import { nombreEmpresa } from '../utils/companyName';
import { calculateUnitPrice, addDays, calculateDuration } from '../services/calculationService';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, PieChart, Pie, Cell, ComposedChart, Area, Line } from 'recharts';
import {
  DollarSign, Hammer, Package, Clock, Wrench, FileText,
  Download, ShoppingCart, ChevronRight, Printer, FileSpreadsheet,
  ZoomIn, ZoomOut, Image as ImageIcon, X, Move, Eye, CheckSquare, Square,
  BarChart2, TrendingUp, FileCheck, FolderPlus, PieChart as PieChartIcon,
  CheckCircle2, Circle, ArrowRight, BookOpen, Ruler, BarChart as BarChartIcon,
} from 'lucide-react';
import { NextStepsCard } from './ProjectStage';
import { ProjectDashboardHeader } from './ProjectDashboardHeader';
import { ProjectWizard } from './ProjectWizard';
import { takeReportIntent } from '../src/features/reports/reportIntents';
import { useBudgetKStore, computeBudgetKSummary, DEFAULT_BUSINESS_CONFIG } from '../store/useBudgetKStore';
import { planningHistoryService, type Certificate } from '../services/planningHistoryService';

const COLORS = ['#0ea5e9', '#22c55e', '#9333ea', '#eab308', '#f97316', '#ef4444'];

// ── Tarjeta de arranque para proyectos vacíos ──────────────────────────────────

const OnboardingChecklist: React.FC<{
  materialsCount: number;
  apusCount: number;
  onNavigate?: (tab: string) => void;
}> = ({ materialsCount, apusCount, onNavigate }) => {
  const catalogDone = materialsCount > 0 && apusCount > 0;
  const catalogInProgress = !catalogDone && (materialsCount > 0 || apusCount > 0);

  const catalogStatus = catalogDone
    ? { label: 'Listo para computar', cls: 'bg-emerald-100 text-emerald-700' }
    : catalogInProgress
      ? { label: 'En proceso', cls: 'bg-amber-100 text-amber-700' }
      : { label: 'Pendiente', cls: 'bg-slate-100 text-slate-500' };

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
      number: 2,
      title: 'Medí tu proyecto',
      description: 'Cargá las medidas en el cómputo por dimensiones y mandá los ítems al presupuesto.',
      actionLabel: 'Iniciar cómputo',
      tab: 'computo',
      done: false,
    },
    {
      number: 3,
      title: 'Valorizá la obra',
      description: 'Revisá los ítems del presupuesto, ajustá cantidades y precios.',
      actionLabel: 'Ver Presupuesto',
      tab: 'budget',
      done: false,
    },
    {
      number: 4,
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
        <h3 className="text-white font-bold text-lg">Empezá tu presupuesto en 4 pasos</h3>
        <p className="text-blue-100 text-sm mt-0.5">
          Este proyecto todavía no tiene ítems. Seguí el flujo para presupuestar tu obra.
        </p>
      </div>

      {/* Step 1 — expanded catalog step */}
      <div className={`px-6 py-5 border-b border-slate-100 ${catalogDone ? 'bg-emerald-50/40' : 'bg-white'}`}>
        <div className="flex items-start gap-4">
          <div className={`flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center mt-0.5 ${catalogDone ? 'bg-emerald-100 text-emerald-600' : 'bg-blue-100 text-blue-600'}`}>
            {catalogDone ? <CheckCircle2 size={18} /> : <span className="text-xs font-bold">1</span>}
          </div>

          <div className="flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2 mb-1">
              <span className={`text-sm font-bold ${catalogDone ? 'text-emerald-700 line-through' : 'text-slate-800'}`}>
                Configurá tu catálogo de trabajo
              </span>
              <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ${catalogStatus.cls}`}>
                {catalogStatus.label}
              </span>
            </div>
            <p className="text-xs text-slate-500 mb-3">
              Importá recursos globales, revisá tus materiales de empresa y elegí las APUs que vas a usar en este proyecto.
            </p>

            {/* Progress indicators */}
            <div className="flex gap-4 mb-3">
              <span className="text-xs text-slate-500">
                Materiales: <span className={`font-bold ${materialsCount > 0 ? 'text-emerald-600' : 'text-slate-400'}`}>{materialsCount > 0 ? materialsCount : '—'}</span>
              </span>
              <span className="text-xs text-slate-500">
                APUs: <span className={`font-bold ${apusCount > 0 ? 'text-emerald-600' : 'text-slate-400'}`}>{apusCount > 0 ? apusCount : '—'}</span>
              </span>
            </div>

            {/* Three action buttons */}
            {onNavigate && (
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={() => onNavigate('admin_resources')}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-lg bg-blue-50 text-blue-700 hover:bg-blue-100 border border-blue-200 transition-colors"
                >
                  <ArrowRight size={12} /> Importar Recursos Globales
                </button>
                <button
                  onClick={() => onNavigate('admin_catalog')}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-lg bg-slate-100 text-slate-700 hover:bg-slate-200 border border-slate-200 transition-colors"
                >
                  <ArrowRight size={12} /> Ver Materiales de Empresa
                </button>
                <button
                  onClick={() => onNavigate('admin_apu')}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-lg bg-slate-100 text-slate-700 hover:bg-slate-200 border border-slate-200 transition-colors"
                >
                  <ArrowRight size={12} /> Importar / Crear APUs
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Steps 2–4 */}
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
                  idx === 0 && catalogDone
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
  initialView?: 'stats' | 'reports';
}

export const Dashboard: React.FC<DashboardProps> = ({ onNavigate, initialView }) => {
  const { activeOrganization } = useAuth();
  const { project, tasks, materials, yields, tools, toolYields, yieldsIndex, materialsMap, toolYieldsIndex, toolsMap, receptions, snapshots, laborCategoriesMap, taskLaborYieldsIndex, taskCrewYieldsIndex, crewsMap, budgetItemsLoading, tasksLoaded } = useERP();
  const [activeView, setActiveView] = useState<'stats' | 'reports'>(initialView ?? 'stats');

  // --- Wizard State ---
  const [showWizard, setShowWizard] = useState(false);

  // Check if we should show wizard on load (e.g. no items and default name, effectively a "New Project" placeholder)
  useEffect(() => {
      if (project.items.length === 0 && project.name === 'Nuevo Proyecto') {
          // Optional: Auto-open wizard if it's a blank default project
          // setShowWizard(true); 
      }
  }, [project]);

  // --- Detail Modal State ---
  const [detailModalType, setDetailModalType] = useState<'material' | 'labor' | 'tool' | null>(null);

  // --- Print Preview State ---
  const [showPreview, setShowPreview] = useState(false);
  // Abierto desde Reportes → Reporte ejecutivo
  // Abierto desde Reportes: al cerrarlo vuelve a Reportes (QA obra 6: quedaba en Inicio).
  const [fromReports, setFromReports] = useState(false);
  useEffect(() => { if (takeReportIntent('executive')) { setShowPreview(true); setFromReports(true); } }, []);
  const closePreview = () => {
    setShowPreview(false);
    if (fromReports) { setFromReports(false); onNavigate?.('reports'); }
  };
  const [printScale, setPrintScale] = useState(1);
  const [companyLogo, setCompanyLogo] = useState<string | null>(null);
  const [selectedSections, setSelectedSections] = useState({
    summary: true, charts: true, budget: true, materials: true, apuSheets: true,
  });
  const toggleSection = (key: keyof typeof selectedSections) =>
    setSelectedSections(s => ({ ...s, [key]: !s[key] }));
  const handlePrint = () => {
    requestAnimationFrame(() => requestAnimationFrame(() => window.print()));
  };
  const logoInputRef = useRef<HTMLInputElement>(null);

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

  // Certificados de la obra, para el reporte ejecutivo (si la base no tiene la tabla, no se muestran).
  const [certificates, setCertificates] = useState<Certificate[]>([]);
  useEffect(() => {
      let alive = true;
      planningHistoryService.listCertificates(project.id).then(c => { if (alive) setCertificates(c); }).catch(() => { if (alive) setCertificates([]); });
      return () => { alive = false; };
  }, [project.id]);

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

  // --- REPORT S-CURVE CALCULATION ---
  const sCurveData = useMemo(() => {
    const startDate = new Date(project.startDate);
    let maxDuration = 0;
    
    // Calculate max duration approx
    project.items.forEach(item => {
        const task = tasks.find(t => t.id === item.taskId);
        if(!task) return;
        const dur = item.manualDuration || calculateDuration(item.quantity, task.dailyYield);
        const itemEndDay = (new Date(item.startDate || project.startDate).getTime() - startDate.getTime()) / (86400000) + dur;
        if(itemEndDay > maxDuration) maxDuration = itemEndDay;
    });

    if (maxDuration === 0) maxDuration = 30;

    // --- PRE-CALCULATE PHYSICAL PROGRESS HISTORY ---
    // 1. Map snapshots to { date, earnedValue }
    const progressHistory = snapshots.map(s => {
        const earnedValue = s.items.reduce((acc, item) => {
            const task = tasks.find(t => t.id === item.taskId);
            if (!task) return acc;
            // Use current unit prices for consistent "Physical Progress" valuation
            const analysis = calculateUnitPrice(task, yieldsIndex, materialsMap, toolYieldsIndex, toolsMap, taskCrewYieldsIndex, crewsMap, laborCategoriesMap, 9, taskLaborYieldsIndex);
            return acc + (analysis.totalUnitCost * item.quantity * (item.progress || 0) / 100);
        }, 0);
        return { date: new Date(s.date), value: earnedValue };
    });

    // 2. Add current state
    const currentEarnedValue = project.items.reduce((acc, item) => {
        const task = tasks.find(t => t.id === item.taskId);
        if (!task) return acc;
        const analysis = calculateUnitPrice(task, yieldsIndex, materialsMap, toolYieldsIndex, toolsMap, taskCrewYieldsIndex, crewsMap, laborCategoriesMap, 9, taskLaborYieldsIndex);
        return acc + (analysis.totalUnitCost * item.quantity * (item.progress || 0) / 100);
    }, 0);
    progressHistory.push({ date: new Date(), value: currentEarnedValue });

    // 3. Sort by date
    progressHistory.sort((a, b) => a.date.getTime() - b.date.getTime());

    const points = [];
    const weeks = Math.ceil(maxDuration / 7) + 2;
    const totalBudget = stats.totalCost;

    for (let w = 0; w <= weeks; w++) {
        const currentDate = addDays(project.startDate, w * 7);
        const dateObj = new Date(currentDate);
        let cumulativePlanned = 0;
        
        if (w <= Math.ceil(maxDuration / 7)) {
            const progress = Math.min(1, w / (maxDuration/7)); 
            const easedProgress = progress * progress * (3 - 2 * progress);
            cumulativePlanned = totalBudget * easedProgress;
        } else {
            cumulativePlanned = totalBudget;
        }

        const receptionsUntilNow = receptions.filter(r => new Date(r.date) <= dateObj);
        let cumulativeActual = 0;
        receptionsUntilNow.forEach(r => {
             r.items.forEach(ri => {
                 const mat = materialsMap[ri.materialId];
                 if(mat) cumulativeActual += mat.cost * ri.quantityReceived;
             });
        });

        // Find latest physical progress for this date
        // We take the last snapshot/point that is <= currentDate
        const progressPoint = progressHistory.filter(p => p.date <= dateObj).pop();
        const avanceFisico = progressPoint ? Math.round(progressPoint.value) : 0;

        const isFuture = dateObj > new Date();

        points.push({
            name: `Sem ${w}`,
            "Valor Planificado (PV)": Math.round(cumulativePlanned),
            "Costo Real (AC)": isFuture ? null : Math.round(cumulativeActual),
            "Valor Ganado (EV)": isFuture ? null : avanceFisico
        });
    }
    return points;
  }, [project, tasks, receptions, yieldsIndex, materialsMap, toolYieldsIndex, toolsMap, laborCategoriesMap, taskLaborYieldsIndex, taskCrewYieldsIndex, crewsMap, stats, snapshots]);

  // Calculate current EVM metrics
  const currentMetrics = useMemo(() => {
      if (sCurveData.length === 0) return null;
      const lastPoint = [...sCurveData].reverse().find(p => p["Valor Ganado (EV)"] !== null);
      if (!lastPoint) return null;

      const ev = lastPoint["Valor Ganado (EV)"] || 0;
      const ac = lastPoint["Costo Real (AC)"] || 0;
      const pv = lastPoint["Valor Planificado (PV)"] || 0;

      return {
          ev, ac, pv,
          sv: ev - pv,
          cv: ev - ac,
          spi: pv !== 0 ? ev / pv : 0,
          cpi: ac !== 0 ? ev / ac : 0
      };
  }, [sCurveData]);

  // --- RESOURCE HISTOGRAM CALCULATION ---
  const resourceHistogramData = useMemo(() => {
      if (!detailModalType) return [];

      const weeklyData: Record<string, number> = {};
      const startDate = new Date(project.startDate);
      let maxWeek = 0;

      project.items.forEach(item => {
          const task = tasks.find(t => t.id === item.taskId);
          if (!task) return;

          const analysis = calculateUnitPrice(task, yieldsIndex, materialsMap, toolYieldsIndex, toolsMap, taskCrewYieldsIndex, crewsMap, laborCategoriesMap, 9, taskLaborYieldsIndex);
          const duration = item.manualDuration || (task.dailyYield > 0 ? Math.ceil(item.quantity / task.dailyYield) : 1);
          
          // Determine cost based on selected type
          let totalItemCost = 0;
          if (detailModalType === 'labor') totalItemCost = analysis.laborCost * item.quantity;
          if (detailModalType === 'material') totalItemCost = analysis.materialCost * item.quantity;
          if (detailModalType === 'tool') totalItemCost = analysis.toolCost * item.quantity;

          if (totalItemCost <= 0) return;

          // Distribute cost over duration (Simplified Linear Distribution)
          const costPerDay = totalItemCost / duration;
          const startOffsetDays = item.startDate 
              ? Math.ceil((new Date(item.startDate).getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24)) 
              : 0;

          for (let d = 0; d < duration; d++) {
              const currentDayIndex = startOffsetDays + d;
              if (currentDayIndex < 0) continue;
              
              const weekIndex = Math.floor(currentDayIndex / 7);
              if (weekIndex > maxWeek) maxWeek = weekIndex;

              weeklyData[`Semana ${weekIndex + 1}`] = (weeklyData[`Semana ${weekIndex + 1}`] || 0) + costPerDay;
          }
      });

      // Convert to array and sort
      const chartData = [];
      for (let i = 0; i <= maxWeek; i++) {
          chartData.push({
              name: `Sem ${i + 1}`,
              Monto: Math.round(weeklyData[`Semana ${i + 1}`] || 0)
          });
      }
      return chartData;
  }, [detailModalType, project, tasks, yieldsIndex, materialsMap, toolYieldsIndex, toolsMap, laborCategoriesMap, taskLaborYieldsIndex, taskCrewYieldsIndex, crewsMap]);

  // --- RESOURCE BREAKDOWN (PARETO) ---
  const resourceBreakdownData = useMemo(() => {
      if (!detailModalType) return [];
      
      const map: Record<string, number> = {};

      project.items.forEach(item => {
          const task = tasks.find(t => t.id === item.taskId);
          if (!task) return;

          if (detailModalType === 'labor') {
              // For labor, categorize by Task Category since we don't have explicit roles in Item
              const cat = task.category || 'General';
              const cost = task.laborCost * item.quantity;
              map[cat] = (map[cat] || 0) + cost;
          } else if (detailModalType === 'material') {
              const taskYields = yieldsIndex[task.id] || [];
              taskYields.forEach(y => {
                  const mat = materialsMap[y.materialId];
                  if (mat) {
                      const cost = mat.cost * y.quantity * item.quantity;
                      map[mat.name] = (map[mat.name] || 0) + cost;
                  }
              });
          } else if (detailModalType === 'tool') {
              const itemTools = toolYieldsIndex[task.id] || [];
              itemTools.forEach(t => {
                  const tool = toolsMap[t.toolId];
                  if (tool) {
                      const cost = tool.costPerHour * t.hoursPerUnit * item.quantity;
                      map[tool.name] = (map[tool.name] || 0) + cost;
                  }
              });
          }
      });

      // Return top 6 categories/items
      return Object.entries(map)
          .map(([name, value]) => ({ name, value }))
          .sort((a, b) => b.value - a.value)
          .slice(0, 6);

  }, [detailModalType, project, tasks, yieldsIndex, materialsMap, toolYieldsIndex, toolsMap, laborCategoriesMap, taskLaborYieldsIndex, taskCrewYieldsIndex, crewsMap]);


  // 2. Reporte: Consolidado de Materiales (Explosión de Insumos)
  const materialList = useMemo(() => {
    const list: Record<string, { name: string, unit: string, totalQty: number, cost: number }> = {};
    
    project.items.forEach(item => {
      // Use indexed yields
      const taskYields = yieldsIndex[item.taskId] || [];
      taskYields.forEach(y => {
        const mat = materialsMap[y.materialId];
        if (mat) {
          if (!list[mat.id]) {
            list[mat.id] = { name: mat.name, unit: mat.unit, totalQty: 0, cost: mat.cost };
          }
          list[mat.id].totalQty += y.quantity * item.quantity;
        }
      });
    });

    return Object.values(list).sort((a, b) => a.name.localeCompare(b.name));
  }, [project, yieldsIndex, materialsMap]);

  const materialListTotal = useMemo(
    () => materialList.reduce((s, m) => s + m.totalQty * m.cost, 0),
    [materialList]
  );

  // 3. Reporte: Detalle Técnico de Tareas (con costos, mano de obra y warnings)
  const taskDetailReport = useMemo(() => {
    return project.items.map(item => {
      const task = tasks.find(t => t.id === item.taskId);
      const analysis = task
        ? calculateUnitPrice(task, yieldsIndex, materialsMap, toolYieldsIndex, toolsMap, taskCrewYieldsIndex, crewsMap, laborCategoriesMap, 9, taskLaborYieldsIndex)
        : null;
      const itemYields = (yieldsIndex[item.taskId] || []).map(y => ({
        ...y,
        name: materialsMap[y.materialId]?.name || 'Desconocido',
        unit: materialsMap[y.materialId]?.unit || '-',
        totalNeeded: y.quantity * item.quantity,
        hasNoPrice: !materialsMap[y.materialId] || materialsMap[y.materialId].cost === 0,
      }));
      const itemTools = (toolYieldsIndex[item.taskId] || []).map(ty => ({
        ...ty,
        name: toolsMap[ty.toolId]?.name || 'Equipo',
        totalHours: ty.hoursPerUnit * item.quantity,
      }));
      const itemLabor = (taskLaborYieldsIndex[item.taskId] || []).map(ly => ({
        ...ly,
        name: laborCategoriesMap[ly.laborCategoryId]?.role || 'Mano de Obra',
        // ly.quantity es la cantidad de personas de la cuadrilla: jornales = personas × días de trabajo.
        totalQty: (task?.dailyYield || 0) > 0 ? (ly.quantity * item.quantity) / task!.dailyYield : 0,
        hasNoPrice: !laborCategoriesMap[ly.laborCategoryId] || laborCategoriesMap[ly.laborCategoryId].basicHourlyRate === 0,
      }));
      const unitPrice = analysis?.totalUnitCost || 0;
      return {
        ...item,
        taskName: task?.name || '?',
        taskUnit: task?.unit || '-',
        taskCategory: task?.category || 'S/C',
        taskDailyYield: task?.dailyYield || 0,
        materials: itemYields,
        tools: itemTools,
        laborItems: itemLabor,
        unitPrice,
        total: unitPrice * item.quantity,
        hasPriceWarning: itemYields.some(y => y.hasNoPrice) || itemLabor.some(l => l.hasNoPrice),
      };
    });
  }, [project, tasks, yieldsIndex, materialsMap, toolYieldsIndex, toolsMap, laborCategoriesMap, taskLaborYieldsIndex, taskCrewYieldsIndex, crewsMap]);

  // 4. Reporte: Planilla de Presupuesto agrupada por rubro
  const budgetReport = useMemo(() => {
    const grouped: Record<string, Array<{ name: string; qty: number; unit: string; unitPrice: number; total: number }>> = {};
    project.items.forEach(item => {
      const task = tasks.find(t => t.id === item.taskId);
      if (!task) return;
      const analysis = calculateUnitPrice(task, yieldsIndex, materialsMap, toolYieldsIndex, toolsMap, taskCrewYieldsIndex, crewsMap, laborCategoriesMap, 9, taskLaborYieldsIndex);
      const rubro = task.category?.trim() || 'Sin categoría';
      if (!grouped[rubro]) grouped[rubro] = [];
      grouped[rubro].push({
        name: task.name,
        qty: item.quantity,
        unit: task.unit || '-',
        unitPrice: analysis.totalUnitCost,
        // Igual que el presupuesto: P.U. por cantidad a 4 decimales, al centavo.
        total: Math.round(analysis.totalUnitCost * (Math.round(item.quantity * 1e4) / 1e4) * 100) / 100,
      });
    });
    // Por número de rubro, no en el orden en que se cargaron (QA obra 6).
    return Object.entries(grouped)
      .sort(([a], [b]) => a.localeCompare(b, 'es', { numeric: true }))
      .map(([rubro, items]) => ({
        rubro,
        items,
        subtotal: items.reduce((s, i) => s + i.total, 0),
      }));
  }, [project, tasks, yieldsIndex, materialsMap, toolYieldsIndex, toolsMap, laborCategoriesMap, taskLaborYieldsIndex, taskCrewYieldsIndex, crewsMap]);

  // Precio de venta con el coeficiente K del Cuadro Empresario: cada ítem al centavo, como el
  // presupuesto y el contrato del certificado.
  const sale = useMemo(() => {
    const cfg = project.businessConfig ?? storedBusinessConfig ?? DEFAULT_BUSINESS_CONFIG;
    const cd = budgetReport.reduce((s, g) => s + g.subtotal, 0);
    const k = computeBudgetKSummary(cd, cfg).kFactor;
    const total = budgetReport.reduce((s, g) => s + g.items.reduce((a, i) => a + Math.round(i.total * k * 100) / 100, 0), 0);
    return { k, total: Math.round(total * 100) / 100 };
  }, [budgetReport, project.businessConfig, storedBusinessConfig]);

  // Estado de la obra para el reporte: avance ponderado por costo y certificados vigentes.
  const obraStatus = useMemo(() => {
    const earned = project.items.reduce((acc, item) => {
      const task = tasks.find(t => t.id === item.taskId);
      if (!task) return acc;
      const a = calculateUnitPrice(task, yieldsIndex, materialsMap, toolYieldsIndex, toolsMap, taskCrewYieldsIndex, crewsMap, laborCategoriesMap, 9, taskLaborYieldsIndex);
      return acc + a.totalUnitCost * item.quantity * (item.progress || 0) / 100;
    }, 0);
    const physical = stats.totalCost > 0 ? Math.min(1, earned / stats.totalCost) : 0;
    const vigentes = certificates.filter(c => c.status !== 'voided');
    const last = vigentes[vigentes.length - 1];
    const label = project.status === 'completed' ? 'Finalizada'
      : project.status === 'suspended' ? 'Suspendida'
      : project.status === 'active' ? (physical >= 0.9995 ? 'Terminada (falta darla por finalizada)' : 'En obra')
      : 'En presupuesto';
    return { physical, label, certificates: vigentes.length, certified: last?.cumulativeAmount ?? 0, contract: last?.contractTotal ?? 0, lastEnd: last?.periodEnd };
  }, [project.items, project.status, tasks, yieldsIndex, materialsMap, toolYieldsIndex, toolsMap, taskCrewYieldsIndex, crewsMap, laborCategoriesMap, taskLaborYieldsIndex, stats.totalCost, certificates]);

  // Pie de familias: solo costos directos (COSTO INDIRECTO se muestra en tarjeta KPI aparte).
  // Así la suma del pie = totalCost (costo directo total), sin inflación por indirectos.
  const costData = [
    { name: 'MATERIAL',     value: stats.totalMaterialCost },
    { name: 'MANO DE OBRA', value: stats.totalLaborCost    },
    { name: 'EQUIPOS',      value: stats.totalToolCost     },
    { name: 'SUBCONTRATO',  value: stats.totalFixedCost    },
  ].filter(d => d.value > 0);

  const rubroChartData = Object.entries(stats.byRubro as Record<string, number>)
    .map(([name, value]) => ({ name: name.length > 22 ? name.slice(0, 22) + '…' : name, value: Math.round(value) }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 8);

  const exportCSV = (data: any[], filename: string) => {
    if (data.length === 0) return;
    const sep = ';';
    const headers = Object.keys(data[0]).join(sep);
    const rows = data.map(obj => Object.values(obj).map(v => `"${String(v).replace(/"/g, '""')}"`).join(sep)).join('\n');
    const csv = '﻿' + headers + '\n' + rows;
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${filename}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const exportMaterialsXLSX = (data: Array<{name: string; unit: string; totalQty: number; cost: number}>, filename: string) => {
    if (data.length === 0) return;
    const date     = todayInBuenosAires();
    const total    = data.reduce((s, m) => s + m.totalQty * m.cost, 0);
    const numCols  = 5;

    const DARK    = '0F172A';
    const WHITE   = 'FFFFFF';
    const SLATE50 = 'F8FAFC';
    const SLATE100= 'F1F5F9';
    const SLATE200= 'E2E8F0';
    const TEXT    = '1E293B';
    const MUTED   = '64748B';
    const BD      = { style: 'thin' as const, color: { rgb: 'CBD5E1' } };
    const borders = { top: BD, bottom: BD, left: BD, right: BD };

    const sc = (r: number, c: number, s: object, z?: string) => {
      const addr = XLSXStyle.utils.encode_cell({ r, c });
      if (!ws[addr]) ws[addr] = { v: '', t: 's' };
      ws[addr].s = s;
      if (z) ws[addr].z = z;
    };

    const blank = Array(numCols).fill('');
    const aoa = [
      ['OBRAFLOW — LISTA DE MATERIALES — PRECIOS ACTUALES', '', '', '', ''],
      [`Proyecto: ${project.name}`,   '', '', '', ''],
      [`Fuente: precios actuales del Catálogo de Empresa · Exportado: ${date}`, '', '', '', ''],
      blank,
      ['Insumo', 'Unidad', 'Cant. Total', 'Precio unitario', 'Costo total'],
      ...data.map(m => [m.name, m.unit, m.totalQty, m.cost, m.totalQty * m.cost]),
      blank,
      ['', '', '', 'TOTAL', total],
    ];

    const ws = XLSXStyle.utils.aoa_to_sheet(aoa);
    ws['!cols'] = [{ wch: 38 }, { wch: 10 }, { wch: 14 }, { wch: 16 }, { wch: 16 }];
    ws['!merges'] = [
      { s:{ r:0,c:0 }, e:{ r:0,c:4 } },
      { s:{ r:1,c:0 }, e:{ r:1,c:4 } },
      { s:{ r:2,c:0 }, e:{ r:2,c:4 } },
    ];
    (ws as any)['!freeze'] = { xSplit: 0, ySplit: 5 };

    // Title
    sc(0, 0, { fill:{ patternType:'solid',fgColor:{rgb:DARK} }, font:{bold:true,color:{rgb:WHITE},sz:14}, alignment:{horizontal:'left',vertical:'center'} });
    // Info rows
    [1,2].forEach(r => sc(r, 0, { fill:{patternType:'solid',fgColor:{rgb:SLATE100}}, font:{color:{rgb:MUTED},sz:9} }));
    // Header row (row 4)
    ['Insumo','Unidad','Cant. Total','Precio unitario','Costo total'].forEach((_, c) =>
      sc(4, c, { fill:{patternType:'solid',fgColor:{rgb:DARK}}, font:{bold:true,color:{rgb:WHITE},sz:10}, border:borders, alignment:{horizontal:c>=2?'right':'left'} })
    );

    // Data rows (start at row 5)
    data.forEach((_, i) => {
      const r = 5 + i;
      const bg = i % 2 === 1 ? SLATE50 : WHITE;
      const base = { fill:{patternType:'solid',fgColor:{rgb:bg}}, font:{sz:10,color:{rgb:TEXT}}, border:borders };
      sc(r, 0, { ...base, alignment:{horizontal:'left'} });
      sc(r, 1, { ...base, alignment:{horizontal:'center'} });
      sc(r, 2, { ...base, alignment:{horizontal:'right'} }, '#,##0.000');
      sc(r, 3, { ...base, alignment:{horizontal:'right'} }, '#,##0.00');
      sc(r, 4, { ...base, alignment:{horizontal:'right'}, font:{...base.font, bold:true} }, '#,##0.00');
    });

    // Total row
    const tr  = 5 + data.length + 1;
    const tst = { fill:{patternType:'solid',fgColor:{rgb:SLATE200}}, font:{bold:true,sz:10,color:{rgb:TEXT}}, border:borders };
    sc(tr, 0, { ...tst, alignment:{horizontal:'left'} });
    sc(tr, 1, { ...tst, alignment:{horizontal:'left'} });
    sc(tr, 2, { ...tst, alignment:{horizontal:'right'} });
    sc(tr, 3, { ...tst, alignment:{horizontal:'right'} });
    sc(tr, 4, { ...tst, alignment:{horizontal:'right'} }, '#,##0.00');

    const wb   = XLSXStyle.utils.book_new();
    XLSXStyle.utils.book_append_sheet(wb, ws, 'Lista de materiales');
    const buf  = XLSXStyle.write(wb, { bookType:'xlsx', type:'array' });
    const blob = new Blob([buf], { type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement('a');
    a.href     = url;
    a.download = `${filename}.xlsx`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setCompanyLogo(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  // Check trigger for wizard (e.g., accessed via a specific action or initial state)
  const handleOpenWizard = () => setShowWizard(true);

  // ── Shared report content (rendered in preview AND in print portal) ───────────
  const renderReport = () => {
    if (project.items.length === 0) {
      return (
        <div style={{ padding: '60px 0', textAlign: 'center' }}>
          <p style={{ fontSize: '1.2rem', fontWeight: 700, color: '#94a3b8', margin: 0 }}>Sin datos</p>
          <p style={{ fontSize: '0.8rem', color: '#cbd5e1', marginTop: 8 }}>No hay ítems cargados en el presupuesto.</p>
        </div>
      );
    }
    if (!Object.values(selectedSections).some(Boolean)) {
      return (
        <div style={{ padding: '60px 0', textAlign: 'center', color: '#94a3b8', fontSize: '0.85rem' }}>
          Seleccioná al menos una sección.
        </div>
      );
    }
    const pageSep = (
      <div className="preview-sep" style={{
        margin: '0 -15mm', padding: '6px 15mm', background: 'linear-gradient(to bottom,#f8fafc,#dde3ea 45%,#dde3ea 55%,#f8fafc)',
        textAlign: 'center', fontSize: '9px', color: '#94a3b8', letterSpacing: '3px', textTransform: 'uppercase',
      }}>── nueva página ──</div>
    );
    const sectionHeader = (label: string, colorClass: string) => (
      <p style={{ fontSize: '10px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '1.5px', color: '#374151', marginBottom: 10, paddingLeft: 8, borderLeft: `4px solid ${colorClass}` }}>{label}</p>
    );
    const miniPageHeader = (sectionTitle: string, accentColor: string) => (
      <div style={{ borderBottom: '1.5px solid #e2e8f0', marginBottom: 14, paddingBottom: 8 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: 5 }}>
          <span style={{ fontSize: '9px', color: '#94a3b8', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '1px' }}>{project.name} — Reporte Ejecutivo</span>
          <span style={{ fontSize: '8px', color: '#94a3b8' }}>{new Date().toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit', year: 'numeric' })}</span>
        </div>
        <p style={{ fontSize: '10px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '1.5px', color: '#374151', margin: 0, paddingLeft: 8, borderLeft: `4px solid ${accentColor}` }}>{sectionTitle}</p>
      </div>
    );
    return (
      <div style={{ fontFamily: 'sans-serif', fontSize: '11px', color: '#0f172a', lineHeight: 1.45 }}>

        {/* ══ SECCIÓN 1: RESUMEN ══ */}
        {selectedSections.summary && (
          <div>
            {/* Encabezado */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', borderBottom: '2px solid #1e293b', paddingBottom: 12, marginBottom: 16 }}>
              <div>
                <p style={{ fontSize: '20px', fontWeight: 900, textTransform: 'uppercase', letterSpacing: '-0.5px', margin: 0 }}>Reporte Ejecutivo de Obra</p>
                <p style={{ fontSize: '10px', color: '#94a3b8', margin: '3px 0 0' }}>{new Date().toLocaleDateString('es-ES', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</p>
              </div>
              {companyLogo
                ? <img src={companyLogo} alt="Logo" style={{ height: 52, objectFit: 'contain', maxWidth: 160 }} />
                : <div style={{ textAlign: 'right' }}><p style={{ margin: 0, fontWeight: 700, fontSize: '13px' }}>{nombreEmpresa(project.companyName, activeOrganization?.name) || 'Empresa constructora'}</p><p style={{ margin: 0, fontSize: '10px', color: '#94a3b8' }}>Obraflow ERP</p></div>
              }
            </div>
            {/* Info del proyecto */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 6, marginBottom: 14 }}>
              {([
                { label: 'Proyecto', value: project.name },
                { label: 'Cliente', value: project.client },
                { label: 'Ubicación', value: project.address || '—' },
                { label: 'Inicio', value: project.startDate ? project.startDate.slice(0, 10).split('-').reverse().join('/') : '—' },
                { label: 'Superficie', value: project.surface ? `${project.surface} m²` : '—' },
                { label: 'Sistema Constructivo', value: project.constructionSystem || '—' },
              ] as { label: string; value: string }[]).map(({ label, value }) => (
                <div key={label} style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 4, padding: '5px 7px' }}>
                  <p style={{ margin: 0, fontSize: '8px', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.8px' }}>{label}</p>
                  <p style={{ margin: '2px 0 0', fontWeight: 600, fontSize: '11px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{value}</p>
                </div>
              ))}
            </div>
            {/* Resumen económico */}
            {sectionHeader('Resumen Económico', '#2563eb')}
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '11px', marginBottom: 4 }}>
              <thead><tr style={{ background: '#1e293b', color: 'white' }}>
                <th style={{ padding: '6px 8px', textAlign: 'left', fontWeight: 700 }}>Categoría</th>
                <th style={{ padding: '6px 8px', textAlign: 'right', fontWeight: 700, width: 120 }}>Monto</th>
                <th style={{ padding: '6px 8px', textAlign: 'right', fontWeight: 700, width: 60 }}>%</th>
              </tr></thead>
              <tbody>
                {([
                  { label: 'Materiales', value: stats.totalMaterialCost },
                  { label: 'Mano de Obra', value: stats.totalLaborCost },
                  { label: 'Equipos', value: stats.totalToolCost },
                  { label: 'Subcontratos / Costos Fijos', value: stats.totalFixedCost },
                ] as { label: string; value: number }[]).filter(r => r.value > 0).map((row, i) => (
                  <tr key={row.label} style={{ background: i % 2 === 0 ? '#fff' : '#f8fafc', borderBottom: '1px solid #f1f5f9' }}>
                    <td style={{ padding: '5px 8px' }}>{row.label}</td>
                    <td style={{ padding: '5px 8px', textAlign: 'right', fontFamily: 'monospace', fontWeight: 700 }}>${row.value.toLocaleString('es-AR', { maximumFractionDigits: 0 })}</td>
                    <td style={{ padding: '5px 8px', textAlign: 'right', color: '#64748b' }}>{stats.totalCost > 0 ? `${((row.value / stats.totalCost) * 100).toLocaleString('es-AR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} %` : '—'}</td>
                  </tr>
                ))}
                <tr style={{ background: '#f1f5f9', fontWeight: 700, borderTop: '2px solid #94a3b8' }}>
                  <td style={{ padding: '5px 8px' }}>Costo directo</td>
                  <td style={{ padding: '5px 8px', textAlign: 'right', fontFamily: 'monospace' }}>${stats.totalCost.toLocaleString('es-AR', { maximumFractionDigits: 0 })}</td>
                  <td style={{ padding: '5px 8px', textAlign: 'right', color: '#64748b' }}>100 %</td>
                </tr>
                <tr style={{ background: '#fff', borderBottom: '1px solid #f1f5f9' }}>
                  <td style={{ padding: '5px 8px', color: '#475569' }}>Costos indirectos ({indirectPctLabel} %)</td>
                  <td style={{ padding: '5px 8px', textAlign: 'right', fontFamily: 'monospace', color: '#475569' }}>${stats.indirectCost.toLocaleString('es-AR', { maximumFractionDigits: 0 })}</td>
                  <td style={{ padding: '5px 8px', textAlign: 'right', color: '#94a3b8' }}>—</td>
                </tr>
                <tr style={{ background: '#1e293b', color: 'white', fontWeight: 900 }}>
                  <td style={{ padding: '6px 8px', textTransform: 'uppercase', fontSize: '12px' }}>TOTAL CON INDIRECTOS</td>
                  <td style={{ padding: '6px 8px', textAlign: 'right', fontFamily: 'monospace', fontSize: '14px' }}>${stats.totalCostWithIndirects.toLocaleString('es-AR', { maximumFractionDigits: 0 })}</td>
                  <td style={{ padding: '6px 8px' }}></td>
                </tr>
                <tr style={{ background: '#fff', borderBottom: '1px solid #f1f5f9' }}>
                  <td style={{ padding: '5px 8px', color: '#475569' }}>Precio de venta (K {sale.k.toLocaleString('es-AR', { minimumFractionDigits: 4, maximumFractionDigits: 4 })}, con beneficio e impuestos)</td>
                  <td style={{ padding: '5px 8px', textAlign: 'right', fontFamily: 'monospace', fontWeight: 700 }}>${sale.total.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                  <td style={{ padding: '5px 8px', textAlign: 'right', color: '#94a3b8' }}>—</td>
                </tr>
              </tbody>
            </table>
            {/* Estado de la obra: un ejecutivo de una obra terminada tiene que decirlo (QA obra 6). */}
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '11px', margin: '10px 0 4px' }}>
              <tbody>
                <tr style={{ background: '#f8fafc', borderBottom: '1px solid #f1f5f9' }}>
                  <td style={{ padding: '5px 8px', fontWeight: 700 }}>Estado de la obra</td>
                  <td style={{ padding: '5px 8px', textAlign: 'right', fontWeight: 700 }}>{obraStatus.label}</td>
                </tr>
                <tr style={{ background: '#fff', borderBottom: '1px solid #f1f5f9' }}>
                  <td style={{ padding: '5px 8px' }}>Avance físico (ponderado por costo)</td>
                  <td style={{ padding: '5px 8px', textAlign: 'right', fontFamily: 'monospace', fontWeight: 700 }}>{Math.round(obraStatus.physical * 100)} %</td>
                </tr>
                {obraStatus.certificates > 0 && (
                  <tr style={{ background: '#fff', borderBottom: '1px solid #f1f5f9' }}>
                    <td style={{ padding: '5px 8px' }}>Certificado acumulado ({obraStatus.certificates} {obraStatus.certificates === 1 ? 'certificado' : 'certificados'}{obraStatus.lastEnd ? `, al ${obraStatus.lastEnd.split('-').reverse().join('/')}` : ''})</td>
                    <td style={{ padding: '5px 8px', textAlign: 'right', fontFamily: 'monospace', fontWeight: 700 }}>
                      ${obraStatus.certified.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      {obraStatus.contract > 0 && <span style={{ color: '#64748b', fontWeight: 400 }}> de ${obraStatus.contract.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* ══ SECCIÓN 2: GRÁFICOS ══ */}
        {selectedSections.charts && (
          <div className="print-page-break">
            {miniPageHeader('Análisis Financiero', '#6366f1')}
            {costData.length === 0 && rubroChartData.length === 0 ? (
              <p style={{ color: '#94a3b8', fontSize: '11px', fontStyle: 'italic' }}>Sin datos cargados.</p>
            ) : (
              <div style={{ display: 'flex', gap: 16, alignItems: 'flex-start', flexWrap: 'wrap' }}>
                {costData.length > 0 && (
                  <div style={{ flex: '0 0 auto' }}>
                    <p style={{ fontSize: '9px', fontWeight: 700, textAlign: 'center', color: '#64748b', textTransform: 'uppercase', marginBottom: 4 }}>Distribución por Familia</p>
                    <PieChart width={230} height={170}>
                      <Pie data={costData} cx={115} cy={80} innerRadius={35} outerRadius={60} paddingAngle={4} dataKey="value" isAnimationActive={false}>
                        {costData.map((_, idx) => <Cell key={idx} fill={COLORS[idx % COLORS.length]} />)}
                      </Pie>
                      <Legend wrapperStyle={{ fontSize: '9px' }} />
                    </PieChart>
                  </div>
                )}
                {rubroChartData.length > 0 && (
                  <div style={{ flex: '1 1 0', minWidth: 0 }}>
                    <p style={{ fontSize: '9px', fontWeight: 700, textAlign: 'center', color: '#64748b', textTransform: 'uppercase', marginBottom: 4 }}>Costo por Rubro</p>
                    {/* Una línea por rubro: con muchos rubros los nombres se encimaban (QA obra 6). */}
                    <BarChart width={340} height={Math.max(170, rubroChartData.length * 20 + 30)} data={rubroChartData} layout="vertical" margin={{ left: 8, right: 8 }}>
                      <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                      <XAxis type="number" fontSize={8} tickFormatter={v => `$${Math.round(v/1000)}k`} />
                      <YAxis type="category" dataKey="name" fontSize={8} width={110} interval={0}
                        tickFormatter={(v: string) => (v.length > 24 ? `${v.slice(0, 23)}…` : v)} />
                      <Tooltip formatter={(v: number) => `$${v.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`} />
                      <Bar dataKey="value" fill="#0ea5e9" isAnimationActive={false} radius={[0, 3, 3, 0]} />
                    </BarChart>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* separator */}
        {selectedSections.budget && (selectedSections.summary || selectedSections.charts) && pageSep}

        {/* ══ SECCIÓN 3: PRESUPUESTO ══ */}
        {selectedSections.budget && (
          <div className="print-page-break">
            {miniPageHeader('Planilla de Presupuesto', '#1e293b')}
            {budgetReport.length === 0 ? (
              <p style={{ color: '#94a3b8', fontStyle: 'italic' }}>Sin datos cargados.</p>
            ) : (
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '10px' }}>
                <thead><tr style={{ background: '#1e293b', color: 'white' }}>
                  <th style={{ padding: '5px 6px', textAlign: 'left', fontWeight: 700 }}>Rubro / Tarea</th>
                  <th style={{ padding: '5px 6px', textAlign: 'right', fontWeight: 700, width: 70 }}>Cantidad</th>
                  <th style={{ padding: '5px 6px', textAlign: 'right', fontWeight: 700, width: 50 }}>Unidad</th>
                  <th style={{ padding: '5px 6px', textAlign: 'right', fontWeight: 700, width: 90 }}>P. Unitario</th>
                  <th style={{ padding: '5px 6px', textAlign: 'right', fontWeight: 700, width: 90 }}>Total</th>
                </tr></thead>
                <tbody>
                  {budgetReport.map(group => (
                    <React.Fragment key={group.rubro}>
                      <tr style={{ background: '#e2e8f0' }}>
                        <td colSpan={5} style={{ padding: '5px 6px', fontWeight: 700, textTransform: 'uppercase', fontSize: '9px', letterSpacing: '1px' }}>{group.rubro}</td>
                      </tr>
                      {group.items.map((item, ii) => (
                        <tr key={ii} style={{ background: ii % 2 === 0 ? '#fff' : '#f8fafc', borderBottom: '1px solid #f1f5f9' }}>
                          <td style={{ padding: '4px 6px 4px 12px' }}>{item.name}</td>
                          <td style={{ padding: '4px 6px', textAlign: 'right', fontFamily: 'monospace' }}>{item.qty.toLocaleString('es-AR', { maximumFractionDigits: 2 })}</td>
                          <td style={{ padding: '4px 6px', textAlign: 'right', color: '#64748b' }}>{item.unit}</td>
                          <td style={{ padding: '4px 6px', textAlign: 'right', fontFamily: 'monospace' }}>${item.unitPrice.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                          <td style={{ padding: '4px 6px', textAlign: 'right', fontFamily: 'monospace', fontWeight: 700 }}>${item.total.toLocaleString('es-AR', { maximumFractionDigits: 0 })}</td>
                        </tr>
                      ))}
                      <tr style={{ background: '#f1f5f9' }}>
                        <td colSpan={4} style={{ padding: '4px 6px', textAlign: 'right', fontSize: '9px', fontWeight: 700, textTransform: 'uppercase', color: '#475569' }}>Subtotal {group.rubro}</td>
                        <td style={{ padding: '4px 6px', textAlign: 'right', fontFamily: 'monospace', fontWeight: 700 }}>${group.subtotal.toLocaleString('es-AR', { maximumFractionDigits: 0 })}</td>
                      </tr>
                    </React.Fragment>
                  ))}
                  <tr style={{ background: '#e2e8f0', fontWeight: 700, borderTop: '2px solid #94a3b8' }}>
                    <td colSpan={4} style={{ padding: '5px 8px', textTransform: 'uppercase', fontSize: '10px' }}>Costo directo</td>
                    <td style={{ padding: '5px 8px', textAlign: 'right', fontFamily: 'monospace' }}>${stats.totalCost.toLocaleString('es-AR', { maximumFractionDigits: 0 })}</td>
                  </tr>
                  <tr style={{ background: '#fff', color: '#475569' }}>
                    <td colSpan={4} style={{ padding: '4px 8px', textTransform: 'uppercase', fontSize: '9px' }}>Costos indirectos ({indirectPctLabel} %)</td>
                    <td style={{ padding: '4px 8px', textAlign: 'right', fontFamily: 'monospace' }}>${stats.indirectCost.toLocaleString('es-AR', { maximumFractionDigits: 0 })}</td>
                  </tr>
                  <tr style={{ background: '#1e293b', color: 'white', fontWeight: 900 }}>
                    <td colSpan={4} style={{ padding: '6px 8px', textTransform: 'uppercase', fontSize: '11px' }}>TOTAL CON INDIRECTOS</td>
                    <td style={{ padding: '6px 8px', textAlign: 'right', fontFamily: 'monospace', fontSize: '13px' }}>${stats.totalCostWithIndirects.toLocaleString('es-AR', { maximumFractionDigits: 0 })}</td>
                  </tr>
                  <tr style={{ background: '#fff', color: '#1e293b', fontWeight: 700 }}>
                    <td colSpan={4} style={{ padding: '5px 8px', textTransform: 'uppercase', fontSize: '10px' }}>Precio de venta (K {sale.k.toLocaleString('es-AR', { minimumFractionDigits: 4, maximumFractionDigits: 4 })})</td>
                    <td style={{ padding: '5px 8px', textAlign: 'right', fontFamily: 'monospace' }}>${sale.total.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                  </tr>
                </tbody>
              </table>
            )}
          </div>
        )}

        {/* separator */}
        {selectedSections.materials && (selectedSections.summary || selectedSections.charts || selectedSections.budget) && pageSep}

        {/* ══ SECCIÓN 4: INSUMOS CONSOLIDADOS ══ */}
        {selectedSections.materials && (
          <div className="print-page-break">
            {miniPageHeader('Listado Consolidado de Insumos', '#059669')}
            {materialList.length === 0 ? (
              <p style={{ color: '#94a3b8', fontStyle: 'italic' }}>Sin datos cargados.</p>
            ) : (
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '10px' }}>
                <thead><tr style={{ background: '#1e293b', color: 'white' }}>
                  <th style={{ padding: '5px 6px', textAlign: 'left', fontWeight: 700 }}>Material / Insumo</th>
                  <th style={{ padding: '5px 6px', textAlign: 'right', fontWeight: 700, width: 50 }}>Unidad</th>
                  <th style={{ padding: '5px 6px', textAlign: 'right', fontWeight: 700, width: 90 }}>Cantidad Total</th>
                  <th style={{ padding: '5px 6px', textAlign: 'right', fontWeight: 700, width: 90 }}>P. Unit.</th>
                  <th style={{ padding: '5px 6px', textAlign: 'right', fontWeight: 700, width: 90 }}>Costo Est.</th>
                </tr></thead>
                <tbody>
                  {materialList.map((m, i) => (
                    <tr key={i} style={{ background: i % 2 === 0 ? '#fff' : '#f8fafc', borderBottom: '1px solid #f1f5f9' }}>
                      <td style={{ padding: '4px 6px', fontWeight: 500 }}>{m.name}</td>
                      <td style={{ padding: '4px 6px', textAlign: 'right', color: '#64748b' }}>{m.unit}</td>
                      <td style={{ padding: '4px 6px', textAlign: 'right', fontFamily: 'monospace', fontWeight: 700 }}>{m.totalQty.toLocaleString('es-AR', { maximumFractionDigits: 2 })}</td>
                      <td style={{ padding: '4px 6px', textAlign: 'right', fontFamily: 'monospace', color: m.cost > 0 ? '#475569' : '#d97706', fontWeight: m.cost === 0 ? 700 : 400 }}>
                        {m.cost > 0 ? `$${m.cost.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : 'S/P'}
                      </td>
                      <td style={{ padding: '4px 6px', textAlign: 'right', fontFamily: 'monospace' }}>
                        {m.cost > 0 ? `$${(m.totalQty * m.cost).toLocaleString('es-AR', { maximumFractionDigits: 0 })}` : '—'}
                      </td>
                    </tr>
                  ))}
                  <tr style={{ background: '#e2e8f0', fontWeight: 700 }}>
                    <td colSpan={4} style={{ padding: '5px 6px', textAlign: 'right', textTransform: 'uppercase', fontSize: '9px', letterSpacing: '1px' }}>Total Materiales</td>
                    <td style={{ padding: '5px 6px', textAlign: 'right', fontFamily: 'monospace' }}>${stats.totalMaterialCost.toLocaleString('es-AR', { maximumFractionDigits: 0 })}</td>
                  </tr>
                </tbody>
              </table>
            )}
          </div>
        )}

        {/* separator */}
        {selectedSections.apuSheets && (selectedSections.summary || selectedSections.charts || selectedSections.budget || selectedSections.materials) && pageSep}

        {/* ══ SECCIÓN 5: FICHAS APU ══ */}
        {selectedSections.apuSheets && (
          <div className="print-page-break">
            {miniPageHeader('Fichas Técnicas de Tareas / APUs', '#2563eb')}
            {taskDetailReport.length === 0 ? (
              <p style={{ color: '#94a3b8', fontStyle: 'italic' }}>Sin datos cargados.</p>
            ) : (
              <div>
                {taskDetailReport.map((t, idx) => (
                  <div key={t.id} className="print-avoid-break" style={{ border: '1px solid #e2e8f0', borderRadius: 4, overflow: 'hidden', marginBottom: 10 }}>
                    <div style={{ background: '#f1f5f9', padding: '6px 10px', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                      <div>
                        <p style={{ margin: 0, fontWeight: 700, fontSize: '11px' }}>#{idx + 1} {t.taskName}</p>
                        <p style={{ margin: '1px 0 0', fontSize: '9px', color: '#64748b' }}>{t.taskCategory}</p>
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 2, fontSize: '9px', fontFamily: 'monospace', flexShrink: 0 }}>
                        <span style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 3, padding: '1px 6px', fontWeight: 700 }}>
                          {t.quantity.toLocaleString('es-AR', { maximumFractionDigits: 2 })} {t.taskUnit}
                        </span>
                        {t.unitPrice > 0 && (
                          <span style={{ background: '#1e293b', color: 'white', borderRadius: 3, padding: '1px 6px', fontWeight: 700 }}>
                            P.U. ${t.unitPrice.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} | Total ${t.total.toLocaleString('es-AR', { maximumFractionDigits: 0 })}
                          </span>
                        )}
                        {t.taskDailyYield > 0 && <span style={{ color: '#64748b' }}>Rend. {t.taskDailyYield.toLocaleString('es-AR', { maximumFractionDigits: 4 })} {t.taskUnit}/día</span>}
                      </div>
                    </div>
                    {t.hasPriceWarning && (
                      <div style={{ background: '#fffbeb', borderBottom: '1px solid #fde68a', padding: '4px 10px', fontSize: '9px', color: '#92400e', fontWeight: 500 }}>
                        ⚠ Recursos sin precio definido — costo puede ser $0 o incompleto.
                      </div>
                    )}
                    <div style={{ padding: '8px 10px', display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 8, fontSize: '9px' }}>
                      <div>
                        <p style={{ margin: '0 0 4px', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.8px', fontSize: '8px' }}>Materiales</p>
                        {t.materials.length > 0
                          ? t.materials.map((m, i) => (
                              <div key={i} style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid #f8fafc', padding: '1px 0', gap: 4 }}>
                                <span style={{ color: m.hasNoPrice ? '#d97706' : '#374151', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{m.name}</span>
                                <span style={{ fontFamily: 'monospace', color: '#64748b', flexShrink: 0 }}>{m.totalNeeded.toLocaleString('es-AR', { maximumFractionDigits: 2 })} {m.unit}</span>
                              </div>
                            ))
                          : <p style={{ color: '#94a3b8', fontStyle: 'italic', margin: 0 }}>Sin datos</p>
                        }
                      </div>
                      <div>
                        <p style={{ margin: '0 0 4px', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.8px', fontSize: '8px' }}>Mano de Obra</p>
                        {t.laborItems.length > 0
                          ? t.laborItems.map((l, i) => (
                              <div key={i} style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid #f8fafc', padding: '1px 0', gap: 4 }}>
                                <span style={{ color: '#374151', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{l.name}</span>
                                <span style={{ fontFamily: 'monospace', color: '#64748b', flexShrink: 0 }}>{l.totalQty > 0 ? `${l.totalQty.toLocaleString('es-AR', { maximumFractionDigits: 2 })} jornales` : 'sin rendimiento'}</span>
                              </div>
                            ))
                          : <p style={{ color: '#94a3b8', fontStyle: 'italic', margin: 0 }}>Sin datos</p>
                        }
                      </div>
                      <div>
                        <p style={{ margin: '0 0 4px', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.8px', fontSize: '8px' }}>Equipos</p>
                        {t.tools.length > 0
                          ? t.tools.map((to, i) => (
                              <div key={i} style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid #f8fafc', padding: '1px 0', gap: 4 }}>
                                <span style={{ color: '#374151', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{to.name}</span>
                                <span style={{ fontFamily: 'monospace', color: '#64748b', flexShrink: 0 }}>{to.totalHours.toLocaleString('es-AR', { maximumFractionDigits: 1 })} hs</span>
                              </div>
                            ))
                          : <p style={{ color: '#94a3b8', fontStyle: 'italic', margin: 0 }}>Sin datos</p>
                        }
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Footer — visible solo en preview; en impresión lo maneja @page @bottom */}
        <div className="preview-sep" style={{ marginTop: 24, paddingTop: 10, borderTop: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <p style={{ margin: 0, fontSize: '8px', color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '1.5px' }}>
            Generado por Obraflow
          </p>
          <p style={{ margin: 0, fontSize: '8px', color: '#94a3b8' }}>
            {project.name} · {new Date().toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit', year: 'numeric' })}
          </p>
        </div>
      </div>
    );
  };

  if (budgetItemsLoading || !tasksLoaded) {
    return (
      <div className="flex items-center justify-center h-full">
        <p className="text-sm text-slate-400 animate-pulse">Cargando datos del proyecto...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-500 pb-20">
      
      {/* WIZARD OVERLAY */}
      {showWizard && <ProjectWizard onComplete={() => setShowWizard(false)} />}

      {/* CSS Injection for Print Media */}
      <style>{`
        @media print {
          @page {
            size: A4 portrait;
            margin: 16mm 14mm 14mm 14mm;
            @bottom-left {
              content: "Generado por Obraflow";
              font-size: 7pt;
              color: #94a3b8;
              font-family: Arial, sans-serif;
            }
            @bottom-right {
              content: "Página " counter(page);
              font-size: 7pt;
              color: #94a3b8;
              font-family: Arial, sans-serif;
            }
          }
          body > *:not(#print-portal) { display: none !important; }
          #print-portal {
            display: block !important;
            position: static !important;
            top: auto !important;
            left: auto !important;
            width: 100% !important;
            padding: 0 !important;
            transform: none !important;
            box-shadow: none !important;
            background: white !important;
            overflow: visible !important;
            z-index: auto !important;
            pointer-events: auto !important;
          }
          .print-page-break { break-before: page !important; page-break-before: always !important; }
          .print-avoid-break { break-inside: avoid !important; page-break-inside: avoid !important; }
          .preview-sep { display: none !important; }
        }
      `}</style>

      {/* Header & Tabs */}
      <div className="flex flex-col md:flex-row md:max-lg:flex-wrap justify-between items-start md:items-center gap-4">
        <div>
            <div className="flex items-center gap-2">
                <h2 className="text-2xl font-bold text-slate-800">{project.name}</h2>
                <button
                    onClick={handleOpenWizard}
                    className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-slate-500 hover:text-blue-600 hover:bg-slate-100 rounded-lg border border-slate-200 transition-colors"
                >
                    <FolderPlus size={14} /> Configurar proyecto
                </button>
            </div>
            <div className="flex items-center gap-2 mt-1">
                <span className="text-sm text-slate-500">Cliente: {project.client}</span>
                <span className="w-1 h-1 rounded-full bg-slate-300"></span>
                <span className="text-sm font-bold text-blue-600" title={`Costo directo $${stats.totalCost.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} más ${(indirectPct * 100).toLocaleString('es-AR', { maximumFractionDigits: 1 })} % de gastos generales (GGD + GGI del Cuadro Empresario)`}>Total con indirectos: ${stats.totalCostWithIndirects.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
            </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
           <button 
             onClick={() => { setShowPreview(true); setSelectedSections({ summary: true, charts: true, budget: true, materials: true, apuSheets: true }); }}
             className="px-4 py-2 bg-slate-900 hover:bg-black text-white rounded-lg text-sm font-bold flex items-center gap-2 shadow-lg transition-all"
           >
             <FileCheck size={16} /> Generar Reporte Completo
           </button>
           
           <div className="flex bg-white p-1 rounded-xl shadow-sm border border-slate-200">
               <button 
                 onClick={() => setActiveView('stats')}
                 className={`px-4 py-2 rounded-lg text-sm font-bold transition-all ${activeView === 'stats' ? 'bg-slate-100 text-slate-800' : 'text-slate-500 hover:bg-slate-50'}`}
               >
                 Estadísticas
               </button>
               <button 
                 onClick={() => setActiveView('reports')}
                 className={`px-4 py-2 rounded-lg text-sm font-bold transition-all ${activeView === 'reports' ? 'bg-slate-100 text-slate-800' : 'text-slate-500 hover:bg-slate-50'}`}
               >
                 Materiales y fichas
               </button>
           </div>
        </div>
      </div>

      {/* ── TARJETA DE ARRANQUE — solo cuando el proyecto está vacío ─── */}
      {project.items.length === 0 && (
        <OnboardingChecklist
          materialsCount={materials.length}
          apusCount={tasks.length}
          onNavigate={onNavigate}
        />
      )}

      {project.items.length > 0 && activeView === 'stats' && <ProjectDashboardHeader onNavigate={onNavigate} />}
      {project.items.length > 0 && <NextStepsCard onNavigate={onNavigate} />}

      {activeView === 'stats' ? (
        <>
          {/* KPI Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-4">
            
            {/* MATERIAL CARD */}
            <div 
                onClick={() => setDetailModalType('material')}
                className="bg-white p-4 rounded-xl shadow-sm border border-slate-100 flex items-center space-x-4 cursor-pointer hover:shadow-md hover:border-blue-200 transition-all group"
            >
                <div className="p-3 bg-blue-50 text-blue-600 rounded-full group-hover:bg-blue-600 group-hover:text-white transition-colors"><Package size={20} /></div>
                <div>
                    <p className="text-[10px] text-slate-500 uppercase font-bold group-hover:text-blue-600">Materiales</p>
                    <p className="text-lg font-bold">${stats.totalMaterialCost.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p>
                </div>
            </div>

            {/* LABOR CARD */}
            <div 
                onClick={() => setDetailModalType('labor')}
                className="bg-white p-4 rounded-xl shadow-sm border border-slate-100 flex items-center space-x-4 cursor-pointer hover:shadow-md hover:border-emerald-200 transition-all group"
            >
                <div className="p-3 bg-emerald-50 text-emerald-600 rounded-full group-hover:bg-emerald-600 group-hover:text-white transition-colors"><Hammer size={20} /></div>
                <div>
                    <p className="text-[10px] text-slate-500 uppercase font-bold group-hover:text-emerald-600">Mano de Obra</p>
                    <p className="text-lg font-bold">${stats.totalLaborCost.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p>
                </div>
            </div>

            {/* TOOLS CARD */}
            <div 
                onClick={() => setDetailModalType('tool')}
                className="bg-white p-4 rounded-xl shadow-sm border border-slate-100 flex items-center space-x-4 cursor-pointer hover:shadow-md hover:border-purple-200 transition-all group"
            >
                <div className="p-3 bg-purple-50 text-purple-600 rounded-full group-hover:bg-purple-600 group-hover:text-white transition-colors"><Wrench size={20} /></div>
                <div>
                    <p className="text-[10px] text-slate-500 uppercase font-bold group-hover:text-purple-600">Equipos</p>
                    <p className="text-lg font-bold">${stats.totalToolCost.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p>
                </div>
            </div>

            <div className="bg-white p-4 rounded-xl shadow-sm border border-slate-100 flex items-center space-x-4">
                <div className="p-3 bg-amber-50 text-amber-600 rounded-full"><ShoppingCart size={20} /></div>
                <div>
                    <p className="text-[10px] text-slate-500 uppercase font-bold">Subcontrato</p>
                    <p className="text-lg font-bold">${stats.totalFixedCost.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p>
                </div>
            </div>
            <div className="bg-white p-4 rounded-xl shadow-sm border border-slate-100 flex items-center space-x-4">
                <div className="p-3 bg-slate-100 text-slate-600 rounded-full"><Clock size={20} /></div>
                <div>
                    <p className="text-[10px] text-slate-500 uppercase font-bold">C. Indirecto</p>
                    <p className="text-lg font-bold">${stats.indirectCost.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p>
                </div>
            </div>
          </div>

          {/* Charts Row */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-100">
                <h3 className="text-sm font-bold mb-6 text-slate-400 uppercase tracking-widest flex items-center gap-2">
                    <PieChartIcon size={16} /> Distribución por Familia
                </h3>
                <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                            <Pie
                                data={costData}
                                cx="50%"
                                cy="50%"
                                innerRadius={60}
                                outerRadius={80}
                                paddingAngle={5}
                                dataKey="value"
                            >
                                {costData.map((entry, index) => (
                                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                                ))}
                            </Pie>
                            <Tooltip formatter={(value: number) => `$${value.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`} />
                            <Legend layout="vertical" align="right" verticalAlign="middle" />
                        </PieChart>
                    </ResponsiveContainer>
                </div>
            </div>

            <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-100">
                <h3 className="text-sm font-bold mb-6 text-slate-400 uppercase tracking-widest flex items-center gap-2">
                    <BarChart2 size={16} /> Costo Directo por Rubro
                </h3>
                <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                        <BarChart
                            data={Object.entries(stats.byRubro as Record<string, number>)
                                .sort((a, b) => b[1] - a[1])
                                .map(([name, value]) => ({ name, Costo: Math.round(value) }))}
                            layout="vertical"
                            margin={{ left: 8, right: 16 }}
                        >
                            <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#f1f5f9" />
                            <XAxis type="number" fontSize={10} axisLine={false} tickLine={false} tickFormatter={(v: number) => `$${(v/1000).toFixed(0)}k`} />
                            <YAxis type="category" dataKey="name" fontSize={10} axisLine={false} tickLine={false} width={90} />
                            <Tooltip cursor={{fill: '#f8fafc'}} formatter={(value: number) => [`$${value.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`, 'Costo directo']} />
                            <Bar dataKey="Costo" fill="#3b82f6" radius={[0, 4, 4, 0]} barSize={18} />
                        </BarChart>
                    </ResponsiveContainer>
                </div>
            </div>
          </div>
        </>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
          {/* Listado de Materiales */}
          <div className="xl:col-span-1 bg-white rounded-xl shadow-sm border border-slate-100 overflow-hidden flex flex-col h-[700px]">
            <div className="p-5 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
               <div>
                  <h3 className="font-bold text-slate-800 flex items-center gap-2">
                    <ShoppingCart size={18} className="text-emerald-500" /> Lista de Materiales
                    <span className="text-[10px] font-bold bg-emerald-100 text-emerald-700 px-1.5 py-0.5 rounded-full">Precios actuales</span>
                  </h3>
                  <p className="text-[10px] text-slate-400 mt-0.5">Cantidades del proyecto valorizadas con precios actuales del Catálogo de Empresa.</p>
               </div>
               <div className="flex gap-1">
                 <button
                   onClick={() => exportMaterialsXLSX(materialList, 'lista_materiales_obra')}
                   title="Exportar Excel"
                   className="flex items-center gap-1 px-2 py-1.5 text-xs font-bold text-emerald-700 hover:bg-emerald-50 rounded-lg transition-colors border border-emerald-200"
                 >
                   <FileSpreadsheet size={14} /> XLS
                 </button>
                 <button
                   onClick={() => exportCSV(materialList.map(m => ({ Insumo: m.name, Unidad: m.unit, 'Cant. Total': m.totalQty, 'Precio unitario': m.cost, 'Costo total': Math.round(m.totalQty * m.cost) })), 'lista_materiales_obra')}
                   title="Exportar CSV"
                   className="flex items-center gap-1 px-2 py-1.5 text-xs font-bold text-slate-500 hover:bg-slate-100 rounded-lg transition-colors border border-slate-200"
                 >
                   <Download size={14} /> CSV
                 </button>
               </div>
            </div>
            <div className="flex-1 overflow-auto">
               <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 sticky top-0 border-b">
                     <tr>
                        <th className="p-3 text-slate-500">Insumo</th>
                        <th className="p-3 text-slate-500 text-right">Cant. Total</th>
                        <th className="p-3 text-slate-500 text-right">Costo total</th>
                     </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                     {materialList.map((m, i) => (
                        <tr key={i} className="hover:bg-slate-50">
                           <td className="p-3">
                              <div className="font-bold text-slate-700">{m.name}</div>
                              <div className="text-[10px] text-slate-400 uppercase">{m.unit}</div>
                           </td>
                           <td className="p-3 text-right font-mono font-bold text-blue-600">
                              {m.totalQty.toLocaleString('es-AR', { maximumFractionDigits: 2 })}
                           </td>
                           <td className="p-3 text-right font-mono text-slate-600">
                              ${(m.totalQty * m.cost).toLocaleString('es-AR', { maximumFractionDigits: 0 })}
                           </td>
                        </tr>
                     ))}
                  </tbody>
                  {materialList.length > 0 && (
                    <tfoot>
                      <tr className="bg-slate-100 border-t-2 border-slate-200">
                        <td className="p-3 text-xs font-bold text-slate-500 uppercase tracking-wide" colSpan={2}>Total</td>
                        <td className="p-3 text-right font-mono font-bold text-slate-800">
                          ${materialListTotal.toLocaleString('es-AR', { maximumFractionDigits: 0 })}
                        </td>
                      </tr>
                    </tfoot>
                  )}
               </table>
            </div>
            <p className="px-4 py-2 text-[10px] text-slate-400 italic border-t border-slate-100 bg-slate-50/50 flex-shrink-0">
              Los valores pueden diferir de la Explosión de Insumos si los precios del catálogo cambiaron respecto de la fecha base del presupuesto.
            </p>
          </div>

          {/* Desglose de Tareas e Ingeniería */}
          <div className="xl:col-span-2 bg-white rounded-xl shadow-sm border border-slate-100 overflow-hidden flex flex-col h-[700px]">
            <div className="p-5 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
                <div>
                  <h3 className="font-bold text-slate-800 flex items-center gap-2"><FileText size={18} className="text-blue-500" /> Fichas Técnicas de Obra</h3>
                  <p className="text-[10px] text-slate-400 font-bold uppercase">Recursos por Actividad del Presupuesto</p>
                </div>
            </div>
            
            <div className="flex-1 overflow-auto p-6 space-y-8">
               {taskDetailReport.map((t, idx) => (
                  <div key={t.id} className="border border-slate-100 rounded-xl overflow-hidden shadow-sm hover:shadow-md transition-shadow">
                     <div className="bg-slate-50 p-4 border-b border-slate-100 flex justify-between items-center">
                        <div>
                           <span className="text-[10px] font-bold text-blue-600 bg-blue-50 px-2 py-0.5 rounded-full uppercase mb-1 inline-block">{t.taskCategory}</span>
                           <h4 className="font-bold text-slate-800 text-sm">{idx + 1}. {t.taskName}</h4>
                        </div>
                        <div className="text-right">
                           <div className="text-xs font-bold text-slate-600">Cant: {t.quantity} {t.taskUnit}</div>
                        </div>
                     </div>
                     
                     <div className="grid grid-cols-1 md:grid-cols-2">
                        {/* Materiales */}
                        <div className="p-4 border-r border-slate-50">
                           <h5 className="text-[10px] font-bold text-slate-400 uppercase mb-3 flex items-center gap-1">
                              <Package size={12} /> Materiales Requeridos
                           </h5>
                           <div className="space-y-2">
                              {t.materials.length > 0 ? t.materials.map((m, mi) => (
                                 <div key={mi} className="flex justify-between items-center text-xs">
                                    <span className="text-slate-600">{m.name}</span>
                                    <span className="font-mono font-bold text-slate-700">{m.totalNeeded.toLocaleString('es-AR', { maximumFractionDigits: 2 })} <span className="text-[10px] font-normal text-slate-400">{m.unit}</span></span>
                                 </div>
                              )) : <div className="text-xs text-slate-400 italic">Sin materiales asociados.</div>}
                           </div>
                        </div>
                        
                        {/* Equipos */}
                        <div className="p-4">
                           <h5 className="text-[10px] font-bold text-slate-400 uppercase mb-3 flex items-center gap-1">
                              <Wrench size={12} /> Equipos / Herramientas
                           </h5>
                           <div className="space-y-2">
                              {t.tools.length > 0 ? t.tools.map((eq, ei) => (
                                 <div key={ei} className="flex justify-between items-center text-xs">
                                    <span className="text-slate-600">{eq.name}</span>
                                    <span className="font-mono font-bold text-purple-700">{eq.totalHours.toLocaleString('es-AR', { maximumFractionDigits: 2 })} <span className="text-[10px] font-normal text-slate-400">hs</span></span>
                                 </div>
                              )) : <div className="text-xs text-slate-400 italic">No requiere maquinaria especial.</div>}
                           </div>
                        </div>
                     </div>
                  </div>
               ))}
            </div>
          </div>
        </div>
      )}

      {/* --- RESOURCE DETAIL MODAL --- */}
      {detailModalType && (
          <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in">
              <div className="bg-white rounded-2xl shadow-2xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden">
                  <div className="p-6 border-b border-slate-100 flex justify-between items-center bg-slate-50">
                      <div>
                          <div className="text-xs font-bold text-blue-600 uppercase mb-1">Informe Detallado</div>
                          <h3 className="text-xl font-bold text-slate-800 flex items-center gap-2">
                              {detailModalType === 'labor' && <><Hammer className="text-emerald-500" /> Mano de Obra</>}
                              {detailModalType === 'material' && <><Package className="text-blue-500" /> Insumos y Materiales</>}
                              {detailModalType === 'tool' && <><Wrench className="text-purple-500" /> Equipos y Herramientas</>}
                          </h3>
                      </div>
                      <button onClick={() => setDetailModalType(null)} className="p-2 hover:bg-slate-200 rounded-full text-slate-400 hover:text-slate-600"><X size={24}/></button>
                  </div>

                  <div className="flex-1 overflow-y-auto p-6">
                      
                      {/* Histogram Chart */}
                      <div className="mb-8">
                          <h4 className="text-sm font-bold text-slate-700 mb-4 flex items-center gap-2">
                              <TrendingUp size={18} /> Histograma de Recursos (Curva de Inversión Semanal)
                          </h4>
                          <div className="h-64 bg-slate-50 rounded-xl border border-slate-100 p-4">
                              <ResponsiveContainer width="100%" height="100%">
                                  <BarChart data={resourceHistogramData}>
                                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                                      <XAxis dataKey="name" fontSize={10} axisLine={false} tickLine={false} />
                                      <YAxis fontSize={10} axisLine={false} tickLine={false} tickFormatter={(v) => `$${v/1000}k`} />
                                      <Tooltip formatter={(value: number) => `$${value.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`} cursor={{fill: '#f1f5f9'}} />
                                      <Bar 
                                        dataKey="Monto" 
                                        fill={detailModalType === 'labor' ? '#10b981' : detailModalType === 'tool' ? '#a855f7' : '#3b82f6'} 
                                        radius={[4, 4, 0, 0]} 
                                      />
                                  </BarChart>
                              </ResponsiveContainer>
                          </div>
                          <p className="text-[10px] text-slate-400 mt-2 text-center">
                              Proyección estimada basada en la duración de las tareas y costo unitario.
                          </p>
                      </div>

                      {/* Top Resources Table */}
                      <div>
                          <h4 className="text-sm font-bold text-slate-700 mb-4 flex items-center gap-2">
                              <BarChart2 size={18} /> Mayores Consumos (Top 6)
                          </h4>
                          <div className="overflow-x-auto border border-slate-100 rounded-xl">
                              <table className="w-full text-sm text-left">
                                  <thead className="bg-slate-50 text-xs text-slate-500 uppercase font-semibold">
                                      <tr>
                                          <th className="p-3 pl-4">Recurso / Categoría</th>
                                          <th className="p-3 text-right">Incidencia Total</th>
                                          <th className="p-3 pr-4 w-1/3">Participación</th>
                                      </tr>
                                  </thead>
                                  <tbody className="divide-y divide-slate-100">
                                      {resourceBreakdownData.map((item, idx) => {
                                          const totalVal = detailModalType === 'labor' ? stats.totalLaborCost : detailModalType === 'material' ? stats.totalMaterialCost : stats.totalToolCost;
                                          const percentage = totalVal > 0 ? (item.value / totalVal) * 100 : 0;
                                          
                                          return (
                                              <tr key={idx} className="hover:bg-slate-50/50">
                                                  <td className="p-3 pl-4 font-medium text-slate-700">{item.name}</td>
                                                  <td className="p-3 text-right font-mono text-slate-600">${item.value.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                                                  <td className="p-3 pr-4">
                                                      <div className="flex items-center gap-2">
                                                          <div className="flex-1 bg-slate-100 rounded-full h-1.5 overflow-hidden">
                                                              <div 
                                                                className={`h-full rounded-full ${detailModalType === 'labor' ? 'bg-emerald-500' : detailModalType === 'tool' ? 'bg-purple-500' : 'bg-blue-500'}`} 
                                                                style={{ width: `${percentage}%` }}
                                                              />
                                                          </div>
                                                          <span className="text-[10px] font-bold text-slate-400 w-8 text-right">{percentage.toFixed(0)}%</span>
                                                      </div>
                                                  </td>
                                              </tr>
                                          )
                                      })}
                                  </tbody>
                              </table>
                          </div>
                      </div>

                  </div>
              </div>
          </div>
      )}

      {/* PRINT PORTAL — direct child of document.body, off-screen in browser, visible in @media print */}
      {showPreview && createPortal(
        <div
          id="print-portal"
          style={{
            position: 'fixed',
            top: -9999,
            left: 0,
            width: '210mm',
            padding: '15mm',
            background: 'white',
            zIndex: -9999,
            pointerEvents: 'none',
            overflow: 'visible',
            boxSizing: 'border-box',
          }}
        >
          {renderReport()}
        </div>,
        document.body
      )}

      {/* PRINT PREVIEW MODAL */}
      {showPreview && (
        <div className="fixed inset-0 z-50 bg-slate-700/40 backdrop-blur-sm flex flex-col">

          {/* Toolbar */}
          <div className="bg-white border-b border-slate-200 px-5 py-2.5 flex items-center gap-3 flex-shrink-0 flex-wrap">

            {/* Left: title + zoom + logo */}
            <div className="flex items-center gap-3">
              <h3 className="font-bold text-slate-800 flex items-center gap-2 text-sm whitespace-nowrap">
                <Eye size={18} className="text-blue-600" /> Vista Previa
              </h3>
              <div className="h-5 w-px bg-slate-200"></div>
              <div className="flex bg-slate-100 rounded-lg p-0.5 gap-0.5">
                <button onClick={() => setPrintScale(s => Math.max(0.4, s - 0.1))} className="p-1.5 hover:bg-white rounded text-slate-600" title="Alejar"><ZoomOut size={14}/></button>
                <span className="text-xs font-mono font-bold w-10 flex items-center justify-center text-slate-500">{Math.round(printScale * 100)}%</span>
                <button onClick={() => setPrintScale(s => Math.min(1.5, s + 0.1))} className="p-1.5 hover:bg-white rounded text-slate-600" title="Acercar"><ZoomIn size={14}/></button>
              </div>
              <button
                onClick={() => logoInputRef.current?.click()}
                className="flex items-center gap-1.5 px-2.5 py-1.5 bg-slate-100 hover:bg-blue-50 text-slate-600 text-xs font-bold rounded-lg border border-slate-200 transition-colors"
              >
                <ImageIcon size={13} /> {companyLogo ? 'Logo ✓' : 'Agregar Logo'}
              </button>
              <input type="file" ref={logoInputRef} className="hidden" accept="image/*" onChange={handleLogoUpload} />
            </div>

            {/* Center: section toggles */}
            <div className="flex items-center gap-1.5 flex-wrap flex-1 justify-center">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider hidden md:block">Secciones:</span>
              <button
                onClick={() => setSelectedSections({ summary: true, charts: true, budget: true, materials: true, apuSheets: true })}
                className="px-2.5 py-1 rounded-lg text-xs font-bold bg-slate-800 text-white hover:bg-black transition-colors"
              >Todo</button>
              <button
                onClick={() => setSelectedSections({ summary: false, charts: false, budget: false, materials: false, apuSheets: false })}
                className="px-2.5 py-1 rounded-lg text-xs font-bold bg-slate-100 text-slate-500 hover:bg-slate-200 transition-colors"
              >Limpiar</button>
              {([
                { key: 'summary' as const, label: 'Resumen' },
                { key: 'charts' as const, label: 'Gráficos' },
                { key: 'budget' as const, label: 'Presupuesto' },
                { key: 'materials' as const, label: 'Insumos' },
                { key: 'apuSheets' as const, label: 'Fichas APU' },
              ]).map(({ key, label }) => (
                <button
                  key={key}
                  onClick={() => toggleSection(key)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-colors ${
                    selectedSections[key]
                      ? 'bg-blue-600 text-white shadow-sm'
                      : 'bg-slate-100 text-slate-500 hover:bg-slate-200'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {/* Right: print + close */}
            <div className="flex items-center gap-2">
              <button
                onClick={handlePrint}
                disabled={project.items.length === 0}
                className="flex items-center gap-2 px-5 py-2 bg-blue-600 text-white rounded-lg font-bold text-sm shadow-md shadow-blue-200 hover:bg-blue-700 transition-all disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <Printer size={16} /> Imprimir / PDF
              </button>
              <button onClick={closePreview} aria-label="Cerrar vista previa" className="p-2 hover:bg-slate-100 rounded-lg text-slate-500"><X size={20}/></button>
            </div>
          </div>

          {/* Preview scroll area */}
          <div className="flex-1 overflow-auto bg-slate-400/20 py-8 flex flex-col items-center">
            {/* Paper — preview only, NOT the print source */}
            <div
              className="bg-white shadow-2xl flex-shrink-0"
              style={{
                width: '210mm',
                padding: '15mm',
                transform: `scale(${printScale})`,
                transformOrigin: 'top center',
                boxSizing: 'border-box',
              }}
            >
              {renderReport()}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};