
import React, { useMemo, useState, useRef, useEffect, useCallback } from 'react';
import { takeReportIntent } from '../src/features/reports/reportIntents';
import { useERP } from '../context/ERPContext';
import { useProjectSchedule } from '../hooks/useProjectSchedule';
import {
  Calendar, Clock, AlertCircle, ArrowDown, Calculator,
  ChevronsRight, Users, Check, Layout, List, PenTool,
  ZoomIn, ZoomOut, MoveRight, Download, Printer, FileText, ChevronLeft, ChevronRight, DollarSign, TrendingUp, Crosshair,
  ChevronsDownUp, ChevronsUpDown, Eye, EyeOff, Flag, GitBranch, Activity, CalendarDays, Sparkles,
  Maximize2, Minimize2, SlidersHorizontal, ListTree, Pencil,
  Columns3,
} from 'lucide-react';
import { LinkType, ProjectDependency, ProjectPlan } from '../types';
import { toLocalDate, diffDays } from '../services/calculationService';
import { schedulePlan, planFinish, itemDatesFromTasks, itemDependenciesFromPlan, criticalTasks, stretchOverheadTasks } from '../services/taskPlan';
import { computeSchedule, resolveDependencies } from '../services/scheduleEngine';
import { comparePlanVsReal } from '../services/planVsReal';
import { APUBuilder } from './APUBuilder';
import { ResizableSplitPane } from './ResizableSplitPane';
import { AutoPlanModal } from './AutoPlanModal';
import { setSinglePredecessor } from '../services/dependencyEdit';
import { useAuth } from '../context/AuthContext';
import { usePlanningHistory, notifyPlanningHistoryChanged } from '../hooks/usePlanningHistory';
import { useFixBaseline } from '../hooks/useFixBaseline';
import { planningHistoryService, BaselineItem } from '../services/planningHistoryService';
import { ProgressDialog } from './planning/ProgressDialog';
import { useIsMobile } from '../hooks/useMediaQuery';
import { useDragToPan } from '../hooks/useDragToPan';
import { abrirAvanceYControlEn } from '../services/controlNavigation';
import { useProjectTaskPlan } from '../hooks/useProjectTaskPlan';
import { PlanTasks } from './PlanTasks';
import { TaskDatesDialog } from './planning/TaskDatesDialog';
import { longDay } from './planning/ReprogramDialogs';
import { countWorkingDays, taskActuals } from '../services/reprogram';
import { AskDialog } from './AskDialog';
import { PLAN_BASE_NAME, planBaseRefresh, lineasBaseParaElegir } from '../services/planBase';

interface PlanningProps {
  /** 'plan': armar y fijar el plan. 'control': solo el seguimiento (dentro de Avance y control). */
  mode?: 'plan' | 'control';
  onNavigate?: (tab: string) => void;
}

/** Columnas de la tabla de planificación que se pueden ocultar (Actividad queda siempre). */
const PLAN_COLUMNS: { key: string; label: string }[] = [
  { key: 'id', label: 'ID' },
  { key: 'avance', label: 'Avance %' },
  { key: 'estado', label: 'Estado' },
  { key: 'computo', label: 'Cómputo' },
  { key: 'frentes', label: 'Frentes (cuadrillas)' },
  { key: 'rend', label: 'Rendimiento base' },
  { key: 'prod', label: 'Producción total' },
  { key: 'duracion', label: 'Duración' },
  { key: 'prec', label: 'Precedencia' },
  { key: 'inicio', label: 'Fecha de inicio' },
  { key: 'fin', label: 'Fecha de fin' },
  { key: 'costo', label: 'Costo total' },
];
/** «Compacta»: lo que se calcula solo y se puede ver en otra parte. */
const COMPACT_HIDDEN = ['id', 'estado', 'rend', 'prod', 'costo'];

const DEFAULT_WORKING_DAYS = [1, 2, 3, 4, 5];

export const Planning: React.FC<PlanningProps> = ({ mode = 'plan', onNavigate }) => {
  const {
    project, tasks, tasksMap, updateBudgetItem,
    createSnapshot, snapshots, measurementSheets,
    updateProjectSettings
  } = useERP();

  const { evm, itemCosts, scheduledItems, cpmItems: cpmItemsBudget, criticalPathStats } = useProjectSchedule();
  const { hasPermission } = useAuth();

  // Plan de tareas (capa separada de los ítems). Si la base no tiene la
  // migración, planState.status = 'unavailable' y la pestaña no aparece.
  const { planState, items: planItems } = useProjectTaskPlan();
  const tasksViewAvailable = planState.status === 'ready' || planState.status === 'error';

  const canEditProgress = hasPermission(['admin', 'project_manager']);
  // Línea base fija y avance con fecha en Supabase. Si la base todavía no tiene las tablas
  // (useDb = false) se sigue usando la línea base del navegador como antes.
  const history = usePlanningHistory(project.id);
  // Hasta saber si la base tiene las tablas nuevas se muestra el modo anterior.
  const useDb = history.available && !history.loading;
  const fixBaseline = useFixBaseline();
  const [progressItemId, setProgressItemId] = useState<string | null>(null);
  const baselineTouched = useRef(false);
  const [dbBaselineItems, setDbBaselineItems] = useState<Record<string, BaselineItem[]>>({});

  // --- UI STATE ---
  // El Gantt dejó de ser una pestaña aparte (Etapa B): ahora es un panel que se abre al
  // lado de la tabla de Planificación, con scroll vertical compartido.
  const [viewMode, setViewMode] = useState<'table' | 'control' | 'tasks'>(mode === 'control' ? 'control' : 'table');
  const isControlMode = mode === 'control';
  // En Planificación el avance no se carga: se va a Avance y control (si no hay navegación, se abre el diálogo).
  const irACargarAvance = onNavigate && useDb ? () => { abrirAvanceYControlEn('cargar'); onNavigate('management'); } : null;
  // En el celular la tabla y el Gantt no entran lado a lado: arranca en la tabla y el botón Gantt cambia de vista.
  const [showGanttPanel, setShowGanttPanel] = useState(
      () => !(typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(max-width: 767px)').matches));
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [selectedSnapshotId, setSelectedSnapshotId] = useState<string | null>(null);
  // Modo lectura por defecto: nadie cambia cantidad/avance/precedencia sin querer. "Editar"
  // habilita los inputs de la tabla (no afecta el panel de ajuste de rendimiento del APU).
  const [editMode, setEditMode] = useState(false);
  // Columnas de la tabla que el usuario ocultó (se recuerdan en este navegador).
  const [hiddenCols, setHiddenCols] = useState<Set<string>>(() => {
      try { return new Set(JSON.parse(localStorage.getItem('obraflow_plan_hidden_cols') || '[]')); }
      catch { return new Set(); }
  });
  const toggleCol = (k: string) => setHiddenCols(prev => {
      const next = new Set(prev);
      if (next.has(k)) next.delete(k); else next.add(k);
      try { localStorage.setItem('obraflow_plan_hidden_cols', JSON.stringify([...next])); } catch { /* sin almacenamiento local */ }
      return next;
  });
  const [colsMenu, setColsMenu] = useState(false);
  const [showAutoPlan, setShowAutoPlan] = useState(false);
  // Color de barra del Gantt a elección: por estado automático (default), por partida, o
  // el binario crítica/normal de antes de la Etapa B.
  const [barColorMode, setBarColorMode] = useState<'status' | 'category' | 'critical'>('status');
  // Cursor de fecha: "YYYY-MM-DD" elegido por el usuario, o null si está apagado.
  const [cursorDate, setCursorDate] = useState<string | null>(null);
  // Etapa C1: capas del Gantt que se prenden y apagan (solo vista, no escriben datos).
  const [showProgressLayer, setShowProgressLayer] = useState(true);
  const [showDependencies, setShowDependencies] = useState(true);
  const [showBaseline, setShowBaseline] = useState(true);
  // Vista compacta: las opciones del Gantt se despliegan a pedido (se recuerda) y hay pantalla completa.
  // En el celular se recuerda aparte y arranca cerrada: abierta ocupa media pantalla (QA obra 5).
  const optionsKey = typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(max-width: 767px)').matches
      ? 'obraflow_planning_options_open_m' : 'obraflow_planning_options_open';
  const [showOptions, setShowOptionsState] = useState<boolean>(() => {
      try { return localStorage.getItem(optionsKey) === '1'; } catch { return false; }
  });
  const setShowOptions = (fn: (v: boolean) => boolean) => setShowOptionsState(v => {
      const next = fn(v);
      try { localStorage.setItem(optionsKey, next ? '1' : '0'); } catch { /* sin almacenamiento */ }
      return next;
  });
  const [fullscreen, setFullscreen] = useState(false);
  useEffect(() => {
      if (!fullscreen) return;
      const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setFullscreen(false); };
      window.addEventListener('keydown', onKey);
      return () => window.removeEventListener('keydown', onKey);
  }, [fullscreen]);

  // Gantt Specific State
  const isMobile = useIsMobile();
  // En el celular la escala semanal muestra varias semanas en el ancho de la pantalla.
  const [timeScale, setTimeScale] = useState<'day' | 'week' | 'month' | 'quarter' | 'project'>(
      () => (typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(max-width: 767px)').matches ? 'week' : 'day'));
  const [ganttScale, setGanttScale] = useState(40); // Pixels per day
  const [controlSubView, setControlSubView] = useState<'table' | 'gantt'>(mode === 'control' ? 'gantt' : 'table');
  // scrollContainerRef: panel del Gantt (compartido entre el panel de Tabla y el de Control,
  // nunca se montan los dos a la vez). tableScrollRef: tabla de Planificación cuando el panel
  // de Gantt está abierto. sidebarRef: lista simplificada del Gantt en Seguimiento y Control.
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const { arrastrando: panning, panProps } = useDragToPan(scrollContainerRef);
  const tableScrollRef = useRef<HTMLDivElement>(null);
  const sidebarRef = useRef<HTMLDivElement>(null);

  // Fila de la tabla = barra del Gantt: misma altura en los dos, para que el scroll
  // vertical compartido alinee de verdad una con la otra.
  const ROW_HEIGHT = 44;
  const HEADER_HEIGHT = 40;
  const BAR_HEIGHT = 20;
  const BAR_Y_OFFSET = (ROW_HEIGHT - BAR_HEIGHT) / 2;

  // Collapsed Summaries State
  const [collapsedSummaries, setCollapsedSummaries] = useState<Set<string>>(new Set());

  const toggleSummary = (summaryId: string) => {
    setCollapsedSummaries(prev => {
      const next = new Set(prev);
      if (next.has(summaryId)) {
        next.delete(summaryId);
      } else {
        next.add(summaryId);
      }
      return next;
    });
  };

  // Scroll sync: el sidebar list (Control) o la tabla (Planificación) comparten el scroll
  // vertical con el SVG del Gantt. Nunca están montados los dos paneles a la vez.
  const handleChartScroll = useCallback((e: React.UIEvent<HTMLDivElement>) => {
    const top = (e.target as HTMLDivElement).scrollTop;
    if (sidebarRef.current) sidebarRef.current.scrollTop = top;
    if (tableScrollRef.current) tableScrollRef.current.scrollTop = top;
  }, []);
  const handleSidebarScroll = useCallback((e: React.UIEvent<HTMLDivElement>) => {
    if (scrollContainerRef.current) scrollContainerRef.current.scrollTop = (e.target as HTMLDivElement).scrollTop;
  }, []);
  const handleTableScroll = useCallback((e: React.UIEvent<HTMLDivElement>) => {
    if (scrollContainerRef.current) scrollContainerRef.current.scrollTop = (e.target as HTMLDivElement).scrollTop;
  }, []);

  // Para colorear días no hábiles en el Gantt
  const workingDays = project.workingDays || DEFAULT_WORKING_DAYS;

  // Plan de tareas guardado (vista Tareas): si existe, manda en el fin de obra y en Plan vs Real,
  // igual que la línea base fijada desde ese plan.
  const savedPlan = planState.status === 'ready' && planState.plan && planState.plan.revision !== null && !planState.dirty ? planState.plan : null;
  const savedPlanSchedule = useMemo(
      () => (savedPlan ? schedulePlan(savedPlan, project.startDate, workingDays, project.nonWorkingDates || []) : null),
      [savedPlan, project.startDate, workingDays, project.nonWorkingDates],
  );
  const savedPlanEnd = savedPlanSchedule ? planFinish(savedPlanSchedule) : null;
  // Plan que mandan la Tabla y su Gantt: el de tareas, guardado o con cambios sin guardar. Un plan
  // automático sin tocar tiene las mismas fechas que el cronograma por ítem y no hace falta.
  const draftPlan = planState.status === 'ready' && planState.plan && (planState.plan.revision !== null || planState.dirty) ? planState.plan : null;
  const shownPlan = isControlMode ? savedPlan : draftPlan;
  const shownSchedule = useMemo(
      () => (shownPlan ? schedulePlan(shownPlan, project.startDate, workingDays, project.nonWorkingDates || []) : null),
      [shownPlan, project.startDate, workingDays, project.nonWorkingDates],
  );
  // Con plan de tareas, duración, frentes y vínculos se cambian en las tareas, no en el ítem.
  const datesFromPlan = !!shownPlan;

  // Cada ítem va de su primera a su última tarea (esperas incluidas), como en la línea base fijada
  // desde ese plan. Los ítems sin tareas (fuera del plan o pendientes) no tienen fechas.
  const cpmItems = useMemo(() => {
      if (!shownPlan || !shownSchedule) return cpmItemsBudget;
      const holidays = project.nonWorkingDates || [];
      const dates = itemDatesFromTasks(shownPlan, shownSchedule);
      const critical = criticalTasks(shownPlan, project.startDate, workingDays, holidays, shownSchedule);
      const tasksOf = new Map<string, string[]>();
      shownPlan.allocations.forEach(a => tasksOf.set(a.budgetItemId, [...(tasksOf.get(a.budgetItemId) ?? []), a.taskId]));
      const taskById = new Map(shownPlan.tasks.map(t => [t.id, t]));
      return cpmItemsBudget.map(i => {
          const d = dates.get(i.id);
          if (!d) return { ...i, outOfPlan: true, isCritical: false };
          const ids = tasksOf.get(i.id) ?? [];
          const only = ids.length === 1 ? taskById.get(ids[0]) : undefined;
          const crewSize = only?.crews ?? i.crewSize;
          // Sin rendimiento, el plan automático le pone 1 día: sigue siendo un dato que falta, no una duración cargada.
          const sinDato = !!only && !i.hasYield && !i.manualDuration && only.durationDays === 1;
          return {
              ...i, start: d.start, end: d.end,
              duration: only ? shownSchedule.get(only.id)!.duration : countWorkingDays(d.start, d.end, { workingDays, holidays }),
              earlyStart: new Date(d.start + 'T00:00:00').getTime(),
              earlyFinish: new Date(d.end + 'T00:00:00').getTime(),
              crewSize,
              dailyCapacity: i.dailyCapacity / i.crewSize * crewSize,
              manualDuration: only?.durationMode === 'manual' && !sinDato ? only.durationDays : undefined,
              hasYield: !sinDato,
              hasCycleError: ids.some(id => shownSchedule.get(id)?.hasCycleError),
              isCritical: ids.some(id => critical.has(id)),
          };
      });
  }, [shownPlan, shownSchedule, cpmItemsBudget, project.startDate, project.nonWorkingDates, workingDays]);
  // Fin del encabezado: con cambios sin guardar en la vista Tareas, el del plan que se está editando,
  // así coincide con lo que se ve ahí (antes caía al cronograma por ítem y mostraba otro fin).
  const editingPlan = planState.status === 'ready' && planState.plan && planState.plan.revision !== null && planState.dirty ? planState.plan : null;
  const editingPlanEnd = useMemo(
      () => (editingPlan ? planFinish(schedulePlan(editingPlan, project.startDate, workingDays, project.nonWorkingDates || [])) : null),
      [editingPlan, project.startDate, workingDays, project.nonWorkingDates],
  );
  const planEndShown = editingPlanEnd ?? savedPlanEnd;
  const finishDate = useMemo(
      () => (planEndShown ? toLocalDate(planEndShown) : criticalPathStats.finishDate),
      [planEndShown, criticalPathStats],
  );

  // --- ESTADO AUTOMÁTICO POR TAREA (Etapa B) ---
  // Calculado solo a partir de fechas/avance, sin tocar nada que el usuario cargó.
  const todayMidnight = useMemo(() => {
      const d = new Date();
      d.setHours(0, 0, 0, 0);
      return d.getTime();
  }, []);

  const STATUS_COLORS: Record<string, string> = {
      no_iniciada: '#94a3b8', // slate-400
      en_curso: '#3b82f6',    // blue-500
      completada: '#22c55e',  // emerald-500
      atrasada: '#ef4444',    // red-500
  };
  const STATUS_LABELS: Record<string, string> = {
      no_iniciada: 'No iniciada',
      en_curso: 'En curso',
      completada: 'Completada',
      atrasada: 'Atrasada',
  };

  const getItemStatus = useCallback((item: { start: string; end: string; progress?: number }): keyof typeof STATUS_COLORS => {
      if ((item.progress || 0) >= 100) return 'completada';
      const start = toLocalDate(item.start).getTime();
      const end = toLocalDate(item.end).getTime();
      if (todayMidnight < start) return 'no_iniciada';
      if (todayMidnight > end) return 'atrasada';
      return 'en_curso';
  }, [todayMidnight]);

  // Color por partida (Etapa B, color a elección): hash determinístico sobre el nombre de
  // la categoría, así la misma partida siempre sale del mismo color en toda la obra.
  const CATEGORY_PALETTE = ['#3b82f6', '#8b5cf6', '#f59e0b', '#10b981', '#ec4899', '#06b6d4', '#f97316', '#84cc16'];
  const getCategoryColor = useCallback((category: string): string => {
      let hash = 0;
      for (let i = 0; i < category.length; i++) hash = (hash * 31 + category.charCodeAt(i)) >>> 0;
      return CATEGORY_PALETTE[hash % CATEGORY_PALETTE.length];
  }, []);

  // Cursor de fecha (Etapa B): "¿cuánto debería estar hecho a esta fecha?", sin CPM —
  // interpolación lineal del costo planificado de cada tarea entre su inicio y su fin, igual
  // criterio que ya usa evm.PV en useProjectSchedule pero para una fecha elegida, no "hoy".
  const cursorStats = useMemo(() => {
      if (!cursorDate) return null;
      const target = toLocalDate(cursorDate).getTime();
      let planned = 0;
      let total = 0;
      cpmItems.forEach(item => {
          const cost = item.totalCost || 0;
          total += cost;
          const start = toLocalDate(item.start).getTime();
          const end = toLocalDate(item.end).getTime();
          let frac = 0;
          if (target >= end) frac = 1;
          else if (target > start) frac = (target - start) / (end - start);
          planned += cost * frac;
      });
      return { percent: total > 0 ? Math.round((planned / total) * 100) : 0 };
  }, [cursorDate, cpmItems]);

  const cursorLineX = useMemo(() => {
      if (!cursorDate) return null;
      const projectStart = toLocalDate(project.startDate).getTime();
      const target = toLocalDate(cursorDate).getTime();
      const diffDaysFromStart = Math.floor((target - projectStart) / 86400000);
      return diffDaysFromStart * ganttScale + ganttScale / 2;
  }, [cursorDate, project.startDate, ganttScale]);

  // Posición X de la línea de HOY (null si el proyecto todavía no arrancó) — se reutiliza
  // para dibujar la línea y para el botón "Ir a HOY".
  const todayLineX = useMemo(() => {
      const projectStart = toLocalDate(project.startDate).getTime();
      if (todayMidnight < projectStart) return null;
      const diffDaysFromStart = Math.floor((todayMidnight - projectStart) / 86400000);
      return diffDaysFromStart * ganttScale + ganttScale / 2;
  }, [project.startDate, todayMidnight, ganttScale]);

  // Duración corrida (de calendario). criticalPathStats.totalDays también es corrido: los
  // días hábiles se cuentan aparte con el calendario del proyecto (workingDays + feriados).
  const naturalDays = useMemo(() => {
      if (criticalPathStats.totalDays === 0 && !planEndShown) return 0;
      const f = finishDate;
      const finishStr = `${f.getFullYear()}-${String(f.getMonth() + 1).padStart(2, '0')}-${String(f.getDate()).padStart(2, '0')}`;
      return diffDays(project.startDate, finishStr);
  }, [criticalPathStats, planEndShown, finishDate, project.startDate]);

  const workingDaysCount = useMemo(() => {
      if (criticalPathStats.totalDays === 0 && !planEndShown) return 0;
      const holidays = new Set((project.nonWorkingDates || []).map(h => h.date));
      const d = toLocalDate(project.startDate);
      const end = finishDate;
      let count = 0;
      while (d <= end) {
          const ymd = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
          if (workingDays.includes(d.getDay()) && !holidays.has(ymd)) count++;
          d.setDate(d.getDate() + 1);
      }
      return count;
  }, [criticalPathStats, planEndShown, finishDate, project.startDate, project.nonWorkingDates, workingDays]);

  const goToToday = () => {
      if (scrollContainerRef.current && todayLineX != null) {
          scrollContainerRef.current.scrollLeft = Math.max(0, todayLineX - scrollContainerRef.current.clientWidth / 2);
      }
  };

  // --- SNAPSHOT HANDLER ---
  // evm.BAC es la suma de totalCost de todos los ítems — equivalente al reduce anterior.
  const [askBaseline, setAskBaseline] = useState<null | 'fix' | 'rename'>(null);
  const handleSnapshot = () => {
      if (useDb && planState.status === 'ready' && planState.dirty) {
          alert('El plan de tareas tiene cambios sin guardar. Guardalo (o descartá los cambios) antes de fijar la línea base.');
          return;
      }
      setAskBaseline('fix');
  };
  const confirmSnapshot = async (name: string) => {
      if (useDb) {
          try {
              const id = await fixBaseline(name);
              baselineTouched.current = true;
              setSelectedSnapshotId(id);
          } catch (e) {
              throw new Error(`No se pudo fijar la línea base: ${e instanceof Error ? e.message : e}`);
          }
          return;
      }
      createSnapshot(name, evm.BAC);
  };
  const confirmRename = async (name: string) => {
      if (!selectedSnapshotId) return;
      await planningHistoryService.renameBaseline(selectedSnapshotId, name);
      notifyPlanningHistoryChanged(project.id);
  };

  // Plan Base: hasta el primer certificado se vuelve a fijar solo cada vez que se guarda el plan.
  const [planBaseNotice, setPlanBaseNotice] = useState<string | null>(null);
  const refreshPlanBase = useCallback(async () => {
      if (!useDb) return;
      const inBaseline = new Set(history.activeItems.map(i => i.sourceBudgetItemId));
      const additionals = history.activeBaseline ? project.items.filter(i => !inBaseline.has(i.id)).length : 0;
      const hasProgress = history.entries.length > 0 || history.taskEntries.length > 0;
      const refresh = planBaseRefresh(history.baselines, history.certificates, additionals, hasProgress);
      if (!refresh) {
          if (additionals > 0 && planBaseRefresh(history.baselines, history.certificates)) {
              setPlanBaseNotice(`El ${history.activeBaseline?.name ?? PLAN_BASE_NAME} no se actualizó: hay ${additionals === 1 ? 'un adicional' : `${additionals} adicionales`}. Para sumarlos al contrato, usá «Fijar».`);
          } else if (hasProgress && planBaseRefresh(history.baselines, history.certificates)) {
              setPlanBaseNotice(`El ${history.activeBaseline?.name ?? PLAN_BASE_NAME} no cambió: la obra ya tiene avance cargado y el plan se compara contra lo planeado. Para cambiarlo, usá «Fijar».`);
          }
          return;
      }
      try {
          const id = await fixBaseline(refresh.name);
          baselineTouched.current = false;
          setSelectedSnapshotId(id);
          setPlanBaseNotice(`${refresh.name} actualizado con el plan`);
      } catch (e) {
          setPlanBaseNotice(`No se pudo actualizar el ${refresh.name}: ${e instanceof Error ? e.message : e}`);
      }
  }, [useDb, history.baselines, history.certificates, history.activeItems, history.activeBaseline, history.entries, history.taskEntries, project.items, fixBaseline]);
  useEffect(() => {
      if (!planBaseNotice) return;
      const t = setTimeout(() => setPlanBaseNotice(null), 6000);
      return () => clearTimeout(t);
  }, [planBaseNotice]);
  // «Generar plan» cambia el cronograma por ítem: el Plan Base se fija en el render siguiente,
  // cuando el cronograma ya tiene las fechas nuevas. Con plan de tareas guardado no aplica.
  const [planBasePending, setPlanBasePending] = useState(false);
  const [askRebuild, setAskRebuild] = useState(false);
  useEffect(() => {
      if (!planBasePending) return;
      setPlanBasePending(false);
      refreshPlanBase();
  }, [planBasePending, refreshPlanBase]);
  const planStateWithBase = useMemo(() => ({
      ...planState,
      save: async (prepare?: (plan: ProjectPlan) => ProjectPlan, options?: { keepBaseline?: boolean }) => {
          const ok = await planState.save(p => stretchOverheadTasks(prepare ? prepare(p) : p, project.startDate, workingDays, project.nonWorkingDates || []));
          // Una reprogramación (actualizar con lo real, correr tareas) nunca vuelve a fijar el Plan Base.
          if (ok && !options?.keepBaseline) await refreshPlanBase();
          return ok;
      },
  }), [planState, refreshPlanBase, project.startDate, workingDays, project.nonWorkingDates]);

  // Línea base de Supabase: por defecto la vigente; los ítems de otras se cargan al elegirlas.
  useEffect(() => {
      if (useDb && !baselineTouched.current && !selectedSnapshotId && history.activeBaseline) setSelectedSnapshotId(history.activeBaseline.id);
  }, [useDb, history.activeBaseline, selectedSnapshotId]);
  useEffect(() => {
      if (!useDb || !selectedSnapshotId || dbBaselineItems[selectedSnapshotId]) return;
      if (history.activeBaseline?.id === selectedSnapshotId) {
          setDbBaselineItems(m => ({ ...m, [selectedSnapshotId]: history.activeItems }));
          return;
      }
      if (!history.baselines.some(b => b.id === selectedSnapshotId)) return;
      planningHistoryService.listBaselineItems(selectedSnapshotId)
          .then(items => setDbBaselineItems(m => ({ ...m, [selectedSnapshotId]: items })))
          .catch(() => undefined);
  }, [useDb, history.activeBaseline, history.activeItems, history.baselines, selectedSnapshotId, dbBaselineItems]);

  const baselineOptions = useDb
      ? lineasBaseParaElegir(history.baselines, selectedSnapshotId).map(b => ({ id: b.id, label: `${b.name} · ${new Date(b.createdAt).toLocaleDateString('es-AR')}` }))
      : snapshots.map(s => ({ id: s.id, label: `${s.name} · ${new Date(s.date).toLocaleDateString()}` }));

  const baselineQtyOf = (itemId: string, taskId: string): number => {
      if (useDb) {
          return (dbBaselineItems[selectedSnapshotId || ''] || []).find(i => i.sourceBudgetItemId === itemId)?.quantity || 0;
      }
      const snapshot = snapshots.find(s => s.id === selectedSnapshotId);
      return (snapshot ? (snapshot.items.find(i => i.id === itemId) || snapshot.items.find(i => i.taskId === taskId)) : undefined)?.quantity || 0;
  };

  /** Costo base de un ítem según la línea base elegida (Supabase o navegador). */
  const baselineCostOf = (itemId: string, taskId: string, unitCost: number): number => {
      if (useDb) {
          const bi = (dbBaselineItems[selectedSnapshotId || ''] || []).find(i => i.sourceBudgetItemId === itemId);
          return bi ? bi.totalCost : 0;
      }
      const snapshot = snapshots.find(s => s.id === selectedSnapshotId);
      const baseItem = snapshot ? (snapshot.items.find(i => i.id === itemId) || snapshot.items.find(i => i.taskId === taskId)) : undefined;
      return (baseItem?.quantity || 0) * unitCost;
  };

  // --- PLAN BASE EN EL GANTT (Etapa C1) ---
  // Las líneas base guardan los ítems, no las fechas: se recalculan con el mismo motor puro
  // (computeSchedule). Usa rendimientos y vínculos actuales — limitación documentada en la spec.
  const selectedSnapshot = useMemo(
      () => snapshots.find(s => s.id === selectedSnapshotId) || null,
      [snapshots, selectedSnapshotId],
  );

  const baselineSchedule = useMemo(() => {
      if (useDb) {
          const items = selectedSnapshotId ? dbBaselineItems[selectedSnapshotId] : undefined;
          if (!items) return null;
          // Foto fija: fechas guardadas al fijar la línea base, sin recalcular.
          return new Map(items.filter(i => i.startDate && i.endDate).map(i => [i.sourceBudgetItemId, { start: i.startDate!, end: i.endDate! }]));
      }
      if (!selectedSnapshot) return null;
      const items = selectedSnapshot.items || [];
      const deps = resolveDependencies(project.dependencies, items.map(i => ({ id: i.id, legacyDependencies: i.dependencies })));
      return computeSchedule(
          items.flatMap(item => {
              const task = tasks.find(t => t.id === item.taskId);
              if (!task) return [];
              return [{
                  id: item.id,
                  quantity: item.quantity || 0,
                  manualDuration: item.manualDuration,
                  startDate: item.startDate,
                  dailyYield: task.dailyYield,
                  crewSize: item.crewsAssigned || 1,
              }];
          }),
          deps,
          project.startDate,
          workingDays,
          project.nonWorkingDates || [],
      );
  }, [useDb, dbBaselineItems, selectedSnapshotId, selectedSnapshot, tasks, project.dependencies, project.startDate, project.nonWorkingDates, workingDays]);

  // Banda "Plan vs Real": contra la línea base si hay una elegida; si no, conteo por estado.
  const planVsReal = useMemo(() => {
      if (!baselineSchedule) return null;
      // Con plan de tareas guardado, cada ítem va de su primera a su última tarea (como la línea base).
      const planDates = savedPlan && savedPlanSchedule ? itemDatesFromTasks(savedPlan, savedPlanSchedule) : null;
      const current = cpmItems
          .filter(i => !planDates || planDates.has(i.id))
          .map(i => ({ id: i.id, name: i.taskName, end: planDates?.get(i.id)?.end ?? i.end }));
      const baseline = cpmItems
          .filter(i => baselineSchedule.has(i.id))
          .map(i => ({ id: i.id, name: i.taskName, end: baselineSchedule.get(i.id)!.end }));
      return comparePlanVsReal(current, baseline);
  }, [baselineSchedule, cpmItems, savedPlan, savedPlanSchedule]);

  const statusCounts = useMemo(() => {
      const counts: Record<string, number> = { atrasada: 0, en_curso: 0, completada: 0, no_iniciada: 0 };
      cpmItems.forEach(i => { if (!i.outOfPlan) counts[getItemStatus(i)]++; });
      return counts;
  }, [cpmItems, getItemStatus]);

  // Avance físico de la obra: avance ponderado por costo (EV / BAC).
  const physicalProgress = evm.BAC > 0 ? Math.round((evm.EV / evm.BAC) * 100) : 0;

  const allSummaryIds = useMemo(
      () => Array.from(new Set(cpmItems.map(i => `summary-${i.category || 'Sin Categoría'}`))),
      [cpmItems],
  );
  const allCollapsed = allSummaryIds.length > 0 && allSummaryIds.every(id => collapsedSummaries.has(id));
  const toggleCollapseAll = () => setCollapsedSummaries(allCollapsed ? new Set() : new Set(allSummaryIds));

  // --- DEPENDENCY NORMALIZATION ---
  const allDependencies = useMemo(() => {
      if (project.dependencies && project.dependencies.length > 0) {
          return project.dependencies;
      }
      // Fallback extraction
      const extracted: ProjectDependency[] = [];
      project.items.forEach(item => {
          if (item.dependencies) {
              item.dependencies.forEach(d => {
                  extracted.push({
                      id: `${item.id}-${d.predecessorId}`,
                      fromTaskId: d.predecessorId,
                      toTaskId: item.id,
                      type: d.type,
                      lag: d.lag
                  });
              });
          }
      });
      return extracted;
  }, [project.dependencies, project.items]);

  // Vínculos que se muestran: con plan de tareas, los del plan.
  const shownDependencies = useMemo(
      () => (shownPlan ? itemDependenciesFromPlan(shownPlan) : allDependencies),
      [shownPlan, allDependencies],
  );

  // --- GANTT ITEMS (WITH SUMMARIES) ---
  // scheduledItems, cpmItems y criticalPathStats vienen de useProjectSchedule.
  const ganttItems = useMemo(() => {
      if (cpmItems.length === 0) return [];

      // Group by Category
      const grouped: Record<string, typeof cpmItems> = {};
      const categories: string[] = []; 

      cpmItems.forEach(item => {
          const cat = item.category || 'Sin Categoría';
          if (!grouped[cat]) {
              grouped[cat] = [];
              categories.push(cat);
          }
          grouped[cat].push(item);
      });

      const results: any[] = [];
      
      categories.forEach(cat => {
          const items = grouped[cat];
          const dated = items.filter(i => !i.outOfPlan);
          const start = Math.min(...(dated.length ? dated : items).map(i => i.earlyStart));
          const end = Math.max(...(dated.length ? dated : items).map(i => i.earlyFinish));
          const duration = Math.ceil((end - start) / (1000 * 60 * 60 * 24));
          const totalCost = items.reduce((sum, i) => sum + (i.totalCost || 0), 0);
          const progress = totalCost > 0
              ? Math.round(items.reduce((sum, i) => sum + (i.totalCost || 0) * (i.progress || 0), 0) / totalCost)
              : 0;
          const summaryId = `summary-${cat}`;

          results.push({
              id: summaryId,
              taskId: summaryId,
              taskName: cat,
              type: 'summary',
              outOfPlan: dated.length === 0,
              start: new Date(start).toISOString().split('T')[0],
              end: new Date(end).toISOString().split('T')[0],
              duration,
              totalCost,
              progress,
              category: cat,
              earlyStart: start,
              earlyFinish: end,
              isCritical: items.some(i => i.isCritical)
          });
          
          if (!collapsedSummaries.has(summaryId)) {
              results.push(...items);
          }
      });

      return results;
  }, [cpmItems, collapsedSummaries]);

  // Días corridos que ocupa el eje: los del cronograma por ítem o los del plan de tareas, el que llegue más lejos.
  const ganttDays = Math.max(criticalPathStats.totalDays, planEndShown ? diffDays(project.startDate, planEndShown) : 0);

  // --- GANTT CONFIGURATION ---
  useEffect(() => {
      // Auto-adjust scale based on selected time mode
      switch (timeScale) {
          case 'day': setGanttScale(40); break;
          case 'week': setGanttScale(15); break;
          case 'month': setGanttScale(5); break;
          case 'quarter': setGanttScale(2); break;
          case 'project': 
              // Calculate scale to fit container
              if (scrollContainerRef.current && ganttDays > 0) {
                  const width = scrollContainerRef.current.clientWidth - 50; // padding
                  setGanttScale(Math.max(1, width / ganttDays));
              }
              break;
      }
  }, [timeScale, ganttDays]);

  const ganttHeaders = useMemo(() => {
      const months: any[] = [];
      const weeks: any[] = [];
      const totalDays = ganttDays + 45; // Buffer
      const startDate = toLocalDate(project.startDate);
      
      // Helper to get days diff
      const getDiff = (d1: Date, d2: Date) => Math.floor((d2.getTime() - d1.getTime()) / (1000 * 60 * 60 * 24));

      // 1. Months (Top Row)
      let curr = new Date(startDate);
      // Align to first day of month? No, project starts at specific date.
      // We iterate from project start, finding month boundaries.
      let offset = 0;
      
      // First partial month
      let y = curr.getFullYear();
      let m = curr.getMonth();
      let nextMonth = new Date(y, m + 1, 1);
      
      while (offset < totalDays) {
          const daysInSegment = getDiff(curr, nextMonth);
          // If segment goes beyond totalDays, clamp it
          const width = Math.min(daysInSegment, totalDays - offset);
          
          if (width > 0) {
              months.push({
                  label: curr.toLocaleDateString('es-ES', { month: 'long', year: 'numeric' }),
                  x: offset * ganttScale,
                  width: width * ganttScale
              });
          }
          
          offset += width;
          curr = nextMonth;
          y = curr.getFullYear();
          m = curr.getMonth();
          nextMonth = new Date(y, m + 1, 1);
      }

      // 2. Weeks (Bottom Row)
      // Simple 7-day chunks relative to start for now, labeled with date
      for (let i = 0; i < totalDays; i += 7) {
          const d = new Date(startDate);
          d.setDate(d.getDate() + i);
          const label = d.toLocaleDateString('es-ES', { day: 'numeric', month: 'short' });
          
          weeks.push({
              label,
              x: i * ganttScale,
              width: 7 * ganttScale
          });
      }

      return { months, weeks };
  }, [timeScale, ganttScale, ganttDays, project.startDate]);

  // --- EXPORT HANDLERS ---
  const handleExportProject = () => {
      // Generate MS Project XML (Simplified)
      let xml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Project xmlns="http://schemas.microsoft.com/project">
<Name>${project.name}</Name>
<StartDate>${project.startDate}T08:00:00</StartDate>
<Tasks>`;
      
      cpmItems.filter(i => !i.outOfPlan).forEach((item, idx) => {
          xml += `
    <Task>
        <UID>${idx + 1}</UID>
        <ID>${idx + 1}</ID>
        <Name>${item.taskName}</Name>
        <Start>${item.start}T08:00:00</Start>
        <Finish>${item.end}T17:00:00</Finish>
        <Duration>PT${item.duration * 8}H0M0S</Duration>
    </Task>`;
      });

      xml += `
</Tasks>
</Project>`;

      const blob = new Blob([xml], { type: 'application/xml' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${project.name || 'proyecto'}_gantt.xml`;
      a.click();
  };

  const handlePrint = () => {
      window.print();
  };

  // Abierto desde Reportes → Plan de trabajos: imprime cuando la vista terminó de dibujarse
  useEffect(() => {
      if (takeReportIntent('planning')) window.setTimeout(() => window.print(), 900);
  }, []);

  // --- HANDLERS ---
  const handleUpdate = (id: string, field: string, value: any) => {
      updateBudgetItem(id, { [field]: value });
  };

  const handleSetPredecessor = (itemId: string, predId: string) => {
      // Una sola escritura con la lista final: llamar a removeDependency y addDependency
      // en el mismo render dejaba la predecesora anterior duplicada.
      const result = setSinglePredecessor(allDependencies, itemId, predId);
      if (result.ok === false) {
          alert(result.reason === 'cycle'
              ? 'No se puede elegir esa predecesora porque generaría un ciclo.'
              : 'Una tarea no puede ser predecesora de sí misma.');
          return;
      }
      updateProjectSettings({ dependencies: result.dependencies });
  };

  // --- FECHAS DE LAS TAREAS ---
  // Tocar una fecha, una duración o una barra abre el diálogo. El cambio queda en el plan sin guardar:
  // se guarda con «Guardar plan», y el Plan Base sigue la regla de siempre.
  const canEditDates = !isControlMode && planState.status === 'ready' && !!planState.plan && !planState.saving && !planState.conflict && canEditProgress;
  const [editingDates, setEditingDates] = useState<string[] | null>(null);
  const [lastDates, setLastDates] = useState<{ prev: ProjectPlan; next: ProjectPlan; text: string } | null>(null);
  const datesCal = useMemo(() => ({ workingDays, holidays: project.nonWorkingDates || [] }), [workingDays, project.nonWorkingDates]);
  const datesActuals = useMemo(() => {
      const d = new Date(todayMidnight);
      return taskActuals(history.taskEntries, `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`);
  }, [history.taskEntries, todayMidnight]);
  const editItemDates = (itemId: string) => {
      const ids = planState.plan!.allocations.filter(a => a.budgetItemId === itemId).map(a => a.taskId);
      if (ids.length) setEditingDates(planState.plan!.tasks.filter(t => ids.includes(t.id)).map(t => t.id));
      else setViewMode('tasks');
  };
  const dateButton = (item: { id: string; taskName: string }, content: React.ReactNode, tone = '') => (
      <button type="button" onClick={() => editItemDates(item.id)} title={`Cambiar fechas y duración de ${item.taskName}`}
          className={`px-1.5 py-0.5 rounded border border-transparent underline decoration-dotted decoration-blue-400 underline-offset-2 hover:border-blue-300 hover:bg-blue-50 ${tone}`}>
          {content}
      </button>
  );
  // Deshacer solo vale mientras el plan siga siendo el que dejó ese cambio.
  const undoDates = lastDates && planState.plan === lastDates.next ? lastDates : null;

  // --- TABLA DE PRESUPUESTO/PLANIFICACIÓN ---
  // Cuando el panel de Gantt está abierto, las filas usan una altura fija (ROW_HEIGHT) y
  // contenido de una sola línea, para que calcen exactamente con las barras del SVG — ver
  // docs/specs/gantt-etapa-b2-panel-tabla.md. El encabezado deja de ser "sticky" en ese modo
  // porque el Gantt tampoco lo es: con los dos usando scroll "plano" alcanza con sincronizar
  // el scrollTop para que queden alineados.
  const renderBudgetTable = () => (
      <>
      {(hiddenCols.size > 0 || (isMobile && showGanttPanel)) && (
          // En el celular, al lado del Gantt la tabla muestra solo la actividad.
          <style>{(isMobile && showGanttPanel ? PLAN_COLUMNS.map(c => c.key) : [...hiddenCols]).map(k => `.plan-table [data-col="${k}"]{display:none}`).join('')}</style>
      )}
      <table className="plan-table w-full text-left border-collapse">
          <thead className={`bg-slate-100 text-slate-500 uppercase text-[10px] font-bold ${showGanttPanel ? '' : 'sticky top-0 z-10'}`}>
              <tr style={showGanttPanel ? { height: HEADER_HEIGHT, whiteSpace: 'nowrap' } : undefined}>
                  <th data-col="id" className="hidden md:table-cell p-3 border-r border-slate-200 w-12 text-center">ID</th>
                  <th className={`p-3 border-r border-slate-200 ${showGanttPanel ? 'w-[220px] min-w-[150px] max-w-[220px]' : 'min-w-[200px]'}`}>Actividad</th>
                  <th data-col="avance" className="p-3 border-r border-slate-200 w-24 text-center bg-emerald-50/50">Avance %</th>
                  <th data-col="estado" className="p-3 border-r border-slate-200 w-24 text-center">Estado</th>
                  <th data-col="computo" className="p-3 border-r border-slate-200 w-24 text-center bg-blue-50/50">Cómputo</th>
                  <th data-col="frentes" className="p-3 border-r border-slate-200 w-24 text-center bg-orange-50/50">Frentes (Cuadrillas)</th>
                  <th data-col="rend" className="p-3 border-r border-slate-200 w-24 text-center">Rend. Base (u/día)</th>
                  <th data-col="prod" className="p-3 border-r border-slate-200 w-24 text-center">Prod. Total</th>
                  <th data-col="duracion" className="p-3 border-r border-slate-200 w-24 text-center font-black text-slate-700">Duración (Días)</th>
                  <th data-col="prec" className="p-3 border-r border-slate-200 w-40 text-center">Precedencia</th>
                  <th data-col="inicio" className="p-3 border-r border-slate-200 w-28 text-center">Fecha Inicio</th>
                  <th data-col="fin" className="p-3 border-r border-slate-200 w-28 text-center">Fecha Fin</th>
                  <th data-col="costo" className="p-3 w-32 text-right bg-emerald-50/50 font-bold text-emerald-700">Costo Total</th>
              </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-xs">
              {ganttItems.map((item, idx) => {
                  const rowStyle = showGanttPanel ? { height: ROW_HEIGHT } : undefined;
                  if (item.type === 'summary') {
                      return (
                          <tr key={item.id} style={rowStyle} className="bg-slate-100 font-bold text-slate-700">
                              <td data-col="id" className="hidden md:table-cell p-2 text-center text-slate-400"></td>
                              <td className={`p-2 truncate ${showGanttPanel ? 'max-w-[220px]' : ''}`}>
                                  <button
                                      onClick={() => toggleSummary(item.id)}
                                      className="inline-flex items-center gap-2 hover:text-slate-900"
                                      title={collapsedSummaries.has(item.id) ? 'Expandir partida' : 'Colapsar partida'}
                                  >
                                      <ChevronRight size={14} className={`transition-transform ${collapsedSummaries.has(item.id) ? '' : 'rotate-90'}`} />
                                      <span className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ backgroundColor: getCategoryColor(item.category) }} />
                                      {item.taskName}
                                  </button>
                              </td>
                              <td data-col="avance" className="p-2 text-center text-[11px] text-slate-500">{item.progress}%</td>
                              <td data-col="estado" className="p-2"></td>
                              <td data-col="computo" className="p-2"></td>
                              <td data-col="frentes" className="p-2"></td>
                              <td data-col="rend" className="p-2"></td>
                              <td data-col="prod" className="p-2"></td>
                              <td data-col="duracion" className="p-2 text-center">{item.outOfPlan ? '—' : item.duration}</td>
                              <td data-col="prec" className="p-2"></td>
                              <td data-col="inicio" className="p-2 text-center">{item.outOfPlan ? '—' : toLocalDate(item.start).toLocaleDateString()}</td>
                              <td data-col="fin" className="p-2 text-center">{item.outOfPlan ? '—' : toLocalDate(item.end).toLocaleDateString()}</td>
                              <td data-col="costo" className="p-2 text-right font-mono text-emerald-700">
                                  ${(item.totalCost || 0).toLocaleString('es-AR', {minimumFractionDigits: 2, maximumFractionDigits: 2})}
                              </td>
                          </tr>
                      );
                  }

                  const sheet = measurementSheets.find(s => s.budgetItemId === item.id);
                  const medPercent = sheet && item.quantity > 0
                      ? Math.min(100, Math.round((sheet.totalQuantity / item.quantity) * 100))
                      : null;

                  return (
                  <tr key={item.id} style={rowStyle} className={`hover:bg-slate-50 transition-colors group ${item.isCritical ? 'bg-red-50/30' : ''}`}>
                      <td data-col="id" className="hidden md:table-cell p-2 text-center text-slate-400 font-mono">{item.index}</td>
                      <td className={`p-2 font-medium text-slate-700 ${showGanttPanel ? 'max-w-[220px]' : ''}`}>
                          <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2 min-w-0">
                                  {item.isCritical && <AlertCircle size={12} className="text-red-500 flex-shrink-0" />}
                                  {item.hasCycleError && (
                                      <span title="Ciclo de dependencias: se ignoraron sus vínculos para poder mostrarla">
                                          <AlertCircle size={12} className="text-amber-500 flex-shrink-0" />
                                      </span>
                                  )}
                                  {showGanttPanel ? (
                                      <div className="truncate" title={item.category ? `${item.taskName} · ${item.category}` : item.taskName}>
                                          {item.taskName}
                                          {item.category && <span className="text-slate-400 font-normal"> · {item.category}</span>}
                                      </div>
                                  ) : (
                                      <div className="min-w-0">
                                          {item.taskName}
                                          <div className="text-[9px] text-slate-400 font-normal">{item.category}</div>
                                      </div>
                                  )}
                              </div>
                              <button onClick={() => setEditingItemId(item.id)} className="text-purple-300 hover:text-purple-600 opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0" title="Ajustar Rendimiento Maestro">
                                  <PenTool size={14} />
                              </button>
                          </div>
                      </td>

                      {/* INPUT: Progress */}
                      <td data-col="avance" className="p-2 text-center bg-emerald-50/30">
                          <div
                            className={`flex items-center justify-center gap-1 ${showGanttPanel ? '' : 'flex-col'}`}
                            title={medPercent != null ? `Según Planilla de Mediciones: ${medPercent}%` : undefined}
                          >
                              {useDb ? (
                                  <button
                                    onClick={() => irACargarAvance ? irACargarAvance() : setProgressItemId(item.id)}
                                    className={`font-bold text-slate-700 rounded px-1.5 py-0.5 ${editMode ? 'border border-slate-300 hover:border-emerald-500' : 'hover:bg-slate-100'}`}
                                    title={irACargarAvance ? 'El avance se carga en Avance y control' : canEditProgress ? 'Registrar avance o ver el historial' : 'Ver historial de avance'}
                                  >
                                      {item.progress || 0}%
                                  </button>
                              ) : editMode ? (
                                  <div className="flex items-center gap-1">
                                      <input
                                        type="number"
                                        min="0"
                                        max="100"
                                        className="w-12 p-1 text-center border border-slate-300 rounded font-bold text-slate-700 focus:border-emerald-500 outline-none"
                                        value={item.progress || 0}
                                        onChange={(e) => {
                                            const v = parseFloat(e.target.value);
                                            if (Number.isFinite(v)) handleUpdate(item.id, 'progress', Math.min(100, Math.max(0, v)));
                                        }}
                                      />
                                      <span className="text-[10px] text-slate-400">%</span>
                                  </div>
                              ) : (
                                  <button
                                    onClick={() => setEditMode(true)}
                                    className="font-bold text-slate-700 rounded px-1.5 py-0.5 hover:bg-emerald-100"
                                    title="Tocá para editar el avance"
                                  >
                                      {item.progress || 0}%
                                  </button>
                              )}
                              {!showGanttPanel && medPercent != null && (
                                  <div className="text-[9px] text-slate-400">(Med: {medPercent}%)</div>
                              )}
                          </div>
                      </td>

                      {/* CALC: Estado automático */}
                      <td data-col="estado" className="p-2 text-center">
                          {(() => {
                              const status = getItemStatus(item);
                              return (
                                  <span
                                    className="inline-block px-2 py-0.5 rounded-full text-[9px] font-bold text-white"
                                    style={{ backgroundColor: STATUS_COLORS[status] }}
                                  >
                                      {STATUS_LABELS[status]}
                                  </span>
                              );
                          })()}
                      </td>

                      {/* INPUT: Quantity */}
                      <td data-col="computo" className="p-2 text-center bg-blue-50/30">
                          {editMode ? (
                              <input
                                type="number"
                                className="w-16 p-1 text-center border border-slate-300 rounded font-bold text-slate-700 focus:border-blue-500 outline-none"
                                value={item.quantity}
                                onChange={(e) => handleUpdate(item.id, 'quantity', parseFloat(e.target.value))}
                              />
                          ) : (
                              <span className="font-bold text-slate-700">{item.quantity}</span>
                          )}
                      </td>

                      {/* INPUT: Crew Size */}
                      <td data-col="frentes" className="p-2 text-center bg-orange-50/30">
                          <div className="flex justify-center items-center gap-1">
                              <Users size={12} className="text-orange-400" />
                              {canEditDates && datesFromPlan && editMode && !item.outOfPlan ? (
                                  dateButton(item, item.crewSize, 'font-bold')
                              ) : editMode && !datesFromPlan ? (
                                  <input
                                    type="number"
                                    min="1"
                                    className="w-12 p-1 text-center border border-slate-300 rounded font-bold text-slate-700 focus:border-orange-500 outline-none"
                                    value={item.crewSize}
                                    onChange={(e) => handleUpdate(item.id, 'crewsAssigned', parseInt(e.target.value))}
                                  />
                              ) : (
                                  <span className="font-bold text-slate-700">{item.crewSize}</span>
                              )}
                          </div>
                      </td>

                      {/* READ ONLY: Yield (Base) */}
                      <td data-col="rend" className="p-2 text-center text-slate-500">
                          {(item.dailyCapacity / item.crewSize).toFixed(2)}
                      </td>

                      {/* CALC: Daily Capacity */}
                      <td data-col="prod" className="p-2 text-center text-slate-500 font-mono">
                          {item.dailyCapacity.toFixed(2)}
                      </td>

                      {/* CALC: Duration */}
                      <td data-col="duracion" className="p-2 text-center font-black bg-slate-50 text-sm border-l border-r border-slate-100">
                          {item.outOfPlan ? (
                              <span className="font-normal text-slate-400">—</span>
                          ) : canEditDates ? (
                              item.hasYield || item.manualDuration
                                  ? dateButton(item, <>{item.duration}{item.manualDuration ? <span className="text-[9px] font-semibold align-top ml-0.5" title="Duración cargada a mano">m</span> : null}</>, 'text-blue-600')
                                  : dateButton(item, 'Sin rend.', 'text-amber-600')
                          ) : editMode ? (
                              <div className="flex flex-col items-center gap-0.5">
                                  <input
                                    type="number"
                                    min="1"
                                    step="1"
                                    aria-label={`Duración en días de ${item.taskName}`}
                                    title="Días de trabajo. Si la cambiás queda a mano y no se recalcula con el cómputo ni los frentes."
                                    className={`w-14 p-1 text-center border rounded font-bold outline-none focus:border-blue-500 ${item.manualDuration ? 'border-blue-400 text-blue-700' : 'border-slate-300 text-slate-700'}`}
                                    value={item.duration}
                                    onChange={(e) => {
                                        const v = Math.round(Number(e.target.value));
                                        if (v >= 1) handleUpdate(item.id, 'manualDuration', v);
                                    }}
                                  />
                                  {item.manualDuration ? (
                                      <button type="button" onClick={() => handleUpdate(item.id, 'manualDuration', 0)}
                                        className="text-[9px] font-semibold text-blue-600 hover:underline" title="Volver a calcularla con cómputo ÷ (rendimiento × frentes)">
                                          a mano · calcular
                                      </button>
                                  ) : null}
                              </div>
                          ) : item.manualDuration ? (
                              <span className="text-blue-600" title="Duración cargada a mano">{item.duration}<span className="text-[9px] font-semibold align-top ml-0.5">m</span></span>
                          ) : item.hasYield ? (
                              <span className="text-blue-600">{item.duration}</span>
                          ) : (
                              <span className="text-amber-600 font-bold" title="Sin rendimiento cargado en la tarea maestra: no se puede estimar la duración real.">
                                  Sin rend.
                              </span>
                          )}
                      </td>

                      {/* INPUT: Predecessor */}
                      <td data-col="prec" className="p-2 text-center">
                          {editMode && datesFromPlan ? (
                              <button type="button" onClick={() => setViewMode('tasks')} className="text-[10px] text-blue-700 hover:underline truncate block w-full" title="Con plan de tareas, los vínculos se cambian en la vista Tareas">
                                  {cpmItems.find(i => i.id === shownDependencies.find(d => d.toTaskId === item.id)?.fromTaskId)?.taskName ?? '-- Inicio --'}
                              </button>
                          ) : editMode ? (
                              <select
                                className="w-full p-1 border border-slate-200 rounded text-[10px] text-slate-600 truncate"
                                value={allDependencies.find(d => d.toTaskId === item.id)?.fromTaskId || ''}
                                onChange={(e) => handleSetPredecessor(item.id, e.target.value)}
                              >
                                  <option value="">-- Inicio --</option>
                                  {cpmItems
                                    .filter(i => i.id !== item.id) // Avoid self-loop
                                    .map(i => (
                                      <option key={i.id} value={i.id}>{i.taskName.substring(0, 30)}...</option>
                                  ))}
                              </select>
                          ) : (() => {
                              const predId = shownDependencies.find(d => d.toTaskId === item.id)?.fromTaskId;
                              const pred = predId ? cpmItems.find(i => i.id === predId) : null;
                              return (
                                  <span className="text-[10px] text-slate-500 truncate block" title={pred?.taskName}>
                                      {pred ? pred.taskName : '-- Inicio --'}
                                  </span>
                              );
                          })()}
                      </td>

                      {/* CALC: Dates */}
                      <td data-col="inicio" className="p-2 text-center text-slate-600">
                          {item.outOfPlan
                              ? <button type="button" onClick={() => setViewMode('tasks')} className="text-[10px] text-slate-400 hover:underline" title="No tiene tareas en el plan. Se agrega desde la vista Tareas.">Fuera del plan</button>
                              : canEditDates ? dateButton(item, toLocalDate(item.start).toLocaleDateString()) : toLocalDate(item.start).toLocaleDateString()}
                      </td>
                      <td data-col="fin" className="p-2 text-center font-bold text-slate-700">
                          {item.outOfPlan ? <span className="font-normal text-slate-400">—</span>
                              : canEditDates ? dateButton(item, toLocalDate(item.end).toLocaleDateString()) : toLocalDate(item.end).toLocaleDateString()}
                      </td>

                      {/* CALC: Total Cost */}
                      <td data-col="costo" className="p-2 text-right font-mono text-emerald-600 bg-emerald-50/30 font-medium">
                          ${(item.totalCost || 0).toLocaleString('es-AR', {minimumFractionDigits: 2, maximumFractionDigits: 2})}
                      </td>
                  </tr>
                  );
              })}
          </tbody>
      </table>
      </>
  );

  // --- GRÁFICO DE GANTT (SVG) ---
  // Compartido entre el panel de Planificación (al lado de renderBudgetTable) y la pestaña
  // Gantt de Seguimiento y Control (al lado de la lista simplificada). ROW_HEIGHT/HEADER_HEIGHT
  // son los mismos que usa renderBudgetTable, así el scroll compartido alinea fila con barra.
  const spanDays = (i: { start: string; end: string }) => Math.round((new Date(i.end).getTime() - new Date(i.start).getTime()) / 86400000) + 1;
  const renderGanttChart = () => (
      <svg
          style={{ display: 'block' }}
          width={Math.max(1000, ganttDays * ganttScale + 400)}
          height={ganttItems.length * ROW_HEIGHT + HEADER_HEIGHT}
          className="font-sans"
      >
          <defs>
              <pattern id="grid" width={ganttScale} height="100%" patternUnits="userSpaceOnUse">
                  <line x1={ganttScale} y1="0" x2={ganttScale} y2="100%" stroke="#e2e8f0" strokeWidth="1" />
              </pattern>
              <marker id="arrowhead" markerWidth="6" markerHeight="4" refX="0" refY="2" orient="auto">
                  <polygon points="0 0, 6 2, 0 4" fill="#94a3b8" />
              </marker>
          </defs>

          {/* Background Grid */}
          <rect width="100%" height="100%" fill="url(#grid)" y={HEADER_HEIGHT} />

          {/* Non-Working Days Background */}
          {Array.from({ length: ganttDays + 10 }).map((_, i) => {
              // Use local time construction to ensure getDay() is correct
              const currentDate = new Date(project.startDate + 'T00:00:00');
              currentDate.setDate(currentDate.getDate() + i);

              const dayOfWeek = currentDate.getDay(); // 0=Sun, 6=Sat
              const isWorking = workingDays.includes(dayOfWeek);

              if (!isWorking) {
                  return (
                      <rect
                          key={`nw-${i}`}
                          x={i * ganttScale}
                          y={HEADER_HEIGHT}
                          width={ganttScale}
                          height="100%"
                          fill="#f1f5f9"
                          fillOpacity="0.6"
                      />
                  );
              }
              return null;
          })}

          {/* Project Start Line */}
          <g>
              <line x1={0} y1={HEADER_HEIGHT} x2={0} y2="100%" stroke="#3b82f6" strokeWidth="2" strokeDasharray="4 2" />
              <text x={5} y="55" fontSize="9" fill="#3b82f6" fontWeight="bold">
                  INICIO · {toLocalDate(project.startDate).toLocaleDateString()}
              </text>
          </g>

          {/* Today Line */}
          {todayLineX != null && (
              <g>
                  <line x1={todayLineX} y1={HEADER_HEIGHT} x2={todayLineX} y2="100%" stroke="#ef4444" strokeWidth="2" strokeDasharray="4 2" />
                  <text x={todayLineX + 5} y="55" fontSize="9" fill="#ef4444" fontWeight="bold">HOY</text>
              </g>
          )}

          {/* Cursor de fecha */}
          {cursorLineX != null && cursorStats != null && (
              <g>
                  <line x1={cursorLineX} y1={HEADER_HEIGHT} x2={cursorLineX} y2="100%" stroke="#7c3aed" strokeWidth="2" strokeDasharray="2 2" />
                  <text x={cursorLineX + 5} y="67" fontSize="9" fill="#7c3aed" fontWeight="bold">
                      {toLocalDate(cursorDate!).toLocaleDateString()} · plan esperado {cursorStats.percent}%
                  </text>
              </g>
          )}

          {/* Timeline Header */}
          <g>
              {/* Top Row: Months */}
              {ganttHeaders.months.map((header: any, i: number) => (
                  <React.Fragment key={`m-${i}`}>
                      <rect x={header.x} y="0" width={header.width} height="20" fill="#e2e8f0" stroke="#cbd5e1" />
                      <text
                          x={header.x + 5}
                          y="14"
                          fontSize="10"
                          fill="#334155"
                          fontWeight="bold"
                          className="uppercase"
                      >
                          {header.label}
                      </text>
                  </React.Fragment>
              ))}

              {/* Bottom Row: Weeks */}
              {ganttHeaders.weeks.map((header: any, i: number) => (
                  <React.Fragment key={`w-${i}`}>
                      <rect x={header.x} y="20" width={header.width} height="20" fill="#f8fafc" stroke="#e2e8f0" />
                      <text
                          x={header.x + 5}
                          y="34"
                          fontSize="9"
                          fill="#64748b"
                      >
                          {header.label}
                      </text>
                  </React.Fragment>
              ))}

              {/* Minor Headers (Days) - Only show if scale is large enough */}
              {ganttScale > 20 && Array.from({ length: ganttDays + 5 }).map((_, i) => (
                  <text
                    key={i}
                    x={i * ganttScale + (ganttScale/2)}
                    y="52"
                    fontSize="8"
                    fill="#94a3b8"
                    textAnchor="middle"
                  >
                      {i+1}
                  </text>
              ))}
          </g>

          {/* Task Bars & Logic */}
          {ganttItems.map((item, index) => {
              if (item.outOfPlan) return null;
              const projectStart = new Date(project.startDate).getTime();
              const itemStart = new Date(item.start).getTime();

              // Calculate pixel offset days
              const startOffsetDay = Math.floor((itemStart - projectStart) / (1000 * 60 * 60 * 24));
              const x = startOffsetDay * ganttScale;
              // El eje es de días corridos: el ancho va de inicio a fin, no por los días hábiles que dura.
              const width = Math.max(2, spanDays(item) * ganttScale);
              const y = index * ROW_HEIGHT + HEADER_HEIGHT;

              // Summary Task Render
              if (item.type === 'summary') {
                  const isCollapsed = collapsedSummaries.has(item.id);
                  const summaryBarY = y + (ROW_HEIGHT - 8) / 2;
                  // Barra resumen de partida (C1): fina, con el color de la partida y su %.
                  const summaryColor = getCategoryColor(item.category);
                  const summaryProgressWidth = width * ((item.progress || 0) / 100);
                  return (
                      <g key={item.id} className="cursor-pointer hover:opacity-80" onClick={() => toggleSummary(item.id)}>
                          <title>{item.taskName} · {item.progress}% · click para {isCollapsed ? 'expandir' : 'colapsar'}</title>
                          <rect x={x} y={summaryBarY} width={width} height="8" fill={summaryColor} fillOpacity={0.3} rx="4" />
                          {showProgressLayer && summaryProgressWidth > 0 && (
                              <rect x={x} y={summaryBarY} width={summaryProgressWidth} height="8" fill={summaryColor} rx="4" />
                          )}
                          <text x={x + 2} y={summaryBarY - 3} fontSize="9" fill="#475569" fontWeight="bold">
                              {item.progress}%
                          </text>
                      </g>
                  );
              }

              // Color de barra a elección (Etapa B): por estado automático, por partida, o el
              // binario crítica/normal de antes de la Etapa B. La ruta crítica, cuando no es
              // el color elegido, se marca como borde — nunca compite con el color de barra.
              const status = getItemStatus(item);
              const barColor = barColorMode === 'status' ? STATUS_COLORS[status]
                  : barColorMode === 'category' ? getCategoryColor(item.category || 'Sin Categoría')
                  : (item.isCritical ? '#ef4444' : '#3b82f6');

              // Progress Calculation
              const progress = item.progress || 0;
              const progressWidth = width * (progress / 100);

              // Etiqueta "Nd · X%" (duración + avance): el nombre ya se ve en la tabla/
              // sidebar de al lado (Etapa B-2), así que adentro de la barra no hace falta
              // repetirlo — queda en el tooltip para consultarlo igual.
              const barLabel = `${item.hasYield ? `${item.duration}d` : 's/r'}${progress > 0 ? ` · ${progress}%` : ''}`;
              const charWidth = 6; // Approx
              const textWidth = barLabel.length * charWidth;
              const fitsInside = width > textWidth + 10;

              const task = tasksMap[item.taskId];
              const barY = y + BAR_Y_OFFSET;
              const labelY = barY + BAR_HEIGHT / 2 + 4;

              return (
                  <g key={item.id} className="group cursor-pointer" onClick={() => (canEditDates ? editItemDates(item.id) : setEditingItemId(item.id))}>
                      <title>
                          {task?.code ? `${task.code} - ` : ''}{item.taskName}
                          {' · '}{toLocalDate(item.start).toLocaleDateString()} → {toLocalDate(item.end).toLocaleDateString()}
                          {' · '}{item.hasYield ? `${item.duration} días` : 'sin rendimiento cargado'}
                          {' · '}{progress}% avance
                          {item.hasCycleError ? ' — ⚠ ciclo de dependencias: se ignoraron sus vínculos' : ''}
                      </title>
                      {/* Dependency Lines */}
                      {showDependencies && shownDependencies.filter(d => d.toTaskId === item.id).map((dep, depIdx) => {
                          const pred = ganttItems.find(p => p.id === dep.fromTaskId);
                          if (!pred || pred.outOfPlan) return null;

                          // Find predator index/position
                          const predIdx = ganttItems.indexOf(pred);
                          const predStartDay = Math.floor((new Date(pred.start).getTime() - projectStart) / (1000 * 60 * 60 * 24));
                          const predXEnd = (predStartDay + spanDays(pred)) * ganttScale;
                          const predY = predIdx * ROW_HEIGHT + HEADER_HEIGHT + ROW_HEIGHT / 2;

                          const currY = y + ROW_HEIGHT / 2;

                          // Draw Bezier Connector
                          const path = `M ${predXEnd} ${predY}
                                        C ${predXEnd + 15} ${predY}, ${x - 15} ${currY}, ${x} ${currY}`;

                          return (
                              <path
                                key={`${item.id}-dep-${depIdx}`}
                                d={path}
                                fill="none"
                                stroke="#94a3b8"
                                strokeWidth="1.5"
                                markerEnd="url(#arrowhead)"
                                className="opacity-50"
                              />
                          );
                      })}

                      {/* Plan base (C1): barra fina punteada con las fechas de la línea base elegida */}
                      {showBaseline && baselineSchedule?.has(item.id) && (() => {
                          const base = baselineSchedule.get(item.id)!;
                          const baseStartDay = Math.floor((new Date(base.start).getTime() - projectStart) / 86400000);
                          // La línea base guardada en Supabase trae inicio y fin, sin duración.
                          const baseDays = base.duration ?? Math.round((new Date(base.end).getTime() - new Date(base.start).getTime()) / 86400000) + 1;
                          return (
                              <rect
                                  x={baseStartDay * ganttScale}
                                  y={barY + BAR_HEIGHT + 3}
                                  width={Math.max(2, baseDays * ganttScale)}
                                  height={4}
                                  rx="2"
                                  fill="#cbd5e1"
                                  stroke="#94a3b8"
                                  strokeWidth="1"
                                  strokeDasharray="3 2"
                              >
                                  <title>Plan base: {toLocalDate(base.start).toLocaleDateString()} → {toLocalDate(base.end).toLocaleDateString()}</title>
                              </rect>
                          );
                      })()}

                      {/* Task Bar — resto (claro): todo el ancho, opacidad baja */}
                      <rect
                          x={x}
                          y={barY}
                          width={width}
                          height={BAR_HEIGHT}
                          rx="4"
                          fill={barColor}
                          fillOpacity={showProgressLayer ? 0.55 : 0.95}
                          stroke={item.isCritical ? '#991b1b' : 'none'}
                          strokeWidth={item.isCritical ? 2 : 0}
                          className="transition-all shadow-sm"
                      />

                      {/* Tramo real (sólido): solo el avance ejecutado, mismo color que el resto */}
                      {showProgressLayer && progress > 0 && (
                          <rect
                              x={x}
                              y={barY}
                              width={progressWidth}
                              height={BAR_HEIGHT}
                              fill={barColor}
                              fillOpacity={0.95}
                              rx="4"
                              clipPath={`inset(0 ${width - progressWidth}px 0 0)`}
                          />
                      )}

                      {/* Label: "Nd · X%" — texto oscuro si no queda totalmente sobre el
                          tramo sólido (progreso bajo/0%), porque ahí el fondo es el segmento
                          claro de 55% opacidad y el blanco pierde contraste */}
                      {fitsInside ? (
                          <text
                              x={x + 10}
                              y={labelY}
                              fontSize="10"
                              fill={(showProgressLayer ? progressWidth : width) >= textWidth + 10 ? 'white' : '#475569'}
                              fontWeight="bold"
                              pointerEvents="none"
                              className="select-none"
                          >
                              {barLabel}
                          </text>
                      ) : (
                          <text x={x + width + 5} y={labelY} fontSize="10" fill="#475569" fontWeight="medium">
                              {barLabel}
                          </text>
                      )}
                  </g>
              );
          })}
      </svg>
  );

  const fmtShortDate = (d: Date) => d.toLocaleDateString('es-AR', { day: 'numeric', month: 'short', year: '2-digit' });
  const hasSchedule = criticalPathStats.totalDays > 0;
  const showsGantt = (viewMode === 'table' && showGanttPanel) || (viewMode === 'control' && controlSubView === 'gantt');
  const planVsRealChip = planVsReal
      ? {
          tone: planVsReal.status === 'ok' ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : planVsReal.status === 'warning' ? 'bg-amber-50 border-amber-200 text-amber-800' : 'bg-red-50 border-red-200 text-red-800',
          // Compara la fecha de fin, no el avance: «La obra va N puntos adelantada» está en Avance y control.
          label: planVsReal.projectDelayDays > 0 ? `Fin ${planVsReal.projectDelayDays} d tarde` : planVsReal.projectDelayDays < 0 ? `Fin ${-planVsReal.projectDelayDays} d antes` : 'Fin en fecha',
          detail: `Fecha de fin de obra contra el plan base (el avance se compara en Avance y control). ${planVsReal.late} atrasadas · ${planVsReal.early} adelantadas · ${planVsReal.onTime} en tiempo` +
              (planVsReal.maxDelay ? ` · Mayor desfase: ${planVsReal.maxDelay.name} +${planVsReal.maxDelay.days} días` : ''),
        }
      : {
          tone: 'bg-slate-50 border-slate-200 text-slate-600',
          label: `${statusCounts.atrasada} atrasadas`,
          detail: `Sin plan base elegido. Hoy: ${statusCounts.atrasada} atrasadas · ${statusCounts.en_curso} en curso · ${statusCounts.completada} completadas · ${statusCounts.no_iniciada} sin iniciar`,
        };
  const segBtn = (active: boolean) => `px-2 md:px-2.5 py-1 text-[11px] font-bold rounded-md transition-colors ${active ? 'bg-blue-100 text-blue-700' : 'text-slate-500 hover:bg-slate-100'}`;
  const toolBtn = (active = false) => `flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-bold border transition-colors ${active ? 'bg-blue-50 text-blue-700 border-blue-200' : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'}`;

  return (
    <div className={fullscreen
        ? 'fixed inset-0 z-40 bg-slate-100 p-2 flex flex-col gap-2'
        : 'flex flex-col h-full gap-3 animate-in fade-in duration-500'}>

      {/* Cabecera compacta: título y datos de la obra en una sola línea (oculta en pantalla completa) */}
      {!fullscreen && !isControlMode && (
          <div className="bg-white px-4 py-2.5 rounded-xl shadow-sm border border-slate-100 flex items-center gap-x-6 gap-y-1 flex-wrap print:hidden [@media(max-height:520px)]:hidden">
              <h2 className="text-base font-bold text-slate-800 flex items-center gap-2 mr-auto">
                  <Calendar size={18} className="text-blue-600" /> Planificación de Obra
              </h2>
              <span className="text-xs text-slate-500 flex items-center gap-1"><CalendarDays size={13} className="text-emerald-600" /> Inicio <b className="text-slate-800">{fmtShortDate(toLocalDate(project.startDate))}</b></span>
              <span className="text-xs text-slate-500 flex items-center gap-1"><Clock size={13} className="text-blue-600" /> Fin <b className="text-slate-800">{hasSchedule || planEndShown ? fmtShortDate(finishDate) : '—'}</b>{editingPlanEnd && <span className="text-amber-600" title="Fin del plan con los cambios sin guardar de la vista Tareas">· sin guardar</span>}</span>
              <span className="hidden sm:inline text-xs text-slate-500" title={`${workingDaysCount} días hábiles · ${naturalDays} corridos`}>Duración <b className="text-slate-800">{Math.ceil(naturalDays / 7)} sem</b> <span className="text-slate-400">({workingDaysCount} háb.)</span></span>
              <span className="text-xs text-slate-500 flex items-center gap-1.5">Avance
                  <span className="w-16 h-1.5 bg-slate-200 rounded-full overflow-hidden inline-block"><span className="block h-full bg-orange-500" style={{ width: `${physicalProgress}%` }} /></span>
                  <b className="text-slate-800">{physicalProgress}%</b>
              </span>
              <span className={`md:hidden flex items-center gap-1 px-1.5 py-0.5 rounded border text-[11px] font-bold ${planVsRealChip.tone}`} title={planVsRealChip.detail}>
                  <Activity size={12} /> {planVsRealChip.label}
              </span>
          </div>
      )}

      {showAutoPlan && <AutoPlanModal onClose={() => setShowAutoPlan(false)} onApplied={() => {
          // Sin plan de tareas guardado, las tareas se rearman solas con el orden nuevo.
          if (planState.plan?.revision == null) setPlanBasePending(true);
          else setAskRebuild(true);
      }} />}
      {askRebuild && (
          history.taskEntries.length > 0 ? (
              <AskDialog
                  title="El plan de tareas no cambió"
                  message="El orden nuevo quedó en el cronograma por ítem, pero esta obra tiene un plan de tareas guardado con avance cargado, y las tareas con avance no se pueden quitar. Si querés este orden, ajustá los vínculos en la vista Tareas."
                  confirmLabel="Ir a Tareas"
                  onConfirm={() => setViewMode('tasks')}
                  onClose={() => setAskRebuild(false)}
              />
          ) : (
              <AskDialog
                  title="¿Rearmar también el plan de tareas?"
                  message="El orden nuevo quedó en el cronograma por ítem, pero esta obra ya tiene un plan de tareas guardado, que no cambia solo. Si lo rearmás con este orden se pierden los cambios hechos en Tareas (tareas desdobladas, esperas e hitos). Lo vas a poder revisar antes de guardarlo."
                  confirmLabel="Rearmar tareas"
                  onConfirm={() => { planState.rebuildFromBudget(); setViewMode('tasks'); }}
                  onClose={() => setAskRebuild(false)}
              />
          )
      )}
      {askBaseline === 'fix' && (
          <AskDialog
              title="Fijar una nueva línea base"
              message="Se guarda una foto del cronograma y de los costos de hoy. Pasa a ser la línea base vigente contra la que se mide el avance."
              inputLabel="Nombre"
              defaultValue={useDb ? `Línea base ${lineasBaseParaElegir(history.baselines).length + 1}` : `Línea base ${snapshots.length + 1}`}
              confirmLabel="Fijar"
              onConfirm={confirmSnapshot}
              onClose={() => setAskBaseline(null)}
          />
      )}
      {askBaseline === 'rename' && (
          <AskDialog
              title="Cambiar el nombre del plan base"
              message="Cambia solo el nombre. Las fechas y los costos de la línea base no se tocan."
              inputLabel="Nombre"
              defaultValue={history.baselines.find(b => b.id === selectedSnapshotId)?.name ?? ''}
              confirmLabel="Guardar nombre"
              onConfirm={confirmRename}
              onClose={() => setAskBaseline(null)}
          />
      )}
      {progressItemId && (() => {
          const bi = project.items.find(i => i.id === progressItemId);
          const ic = itemCosts.find(c => c.id === progressItemId);
          if (!bi) return null;
          return (
              <ProgressDialog
                  projectId={project.id}
                  item={{ id: bi.id, name: ic?.taskName || tasksMap[bi.taskId]?.name || 'Tarea', unit: ic?.unit || tasksMap[bi.taskId]?.unit || '', quantity: bi.quantity || 0, progress: bi.progress || 0 }}
                  entries={history.entries.filter(e => e.budgetItemId === bi.id)}
                  hint={planState.plan?.revision != null && planState.plan.allocations.some(a => a.budgetItemId === bi.id)
                      ? 'Este ítem se mide desde sus tareas (Planificación → Tareas). Cargá acá solo si querés certificar un avance distinto.'
                      : undefined}
                  canEdit={canEditProgress}
                  onClose={() => setProgressItemId(null)}
                  // El servidor ya guardó el avance; solo se refleja en pantalla.
                  onSaved={(progress) => updateBudgetItem(bi.id, { progress })}
              />
          );
      })()}

      {/* Main Content */}
      <div className={`flex-1 min-h-0 bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden flex flex-col ${fullscreen ? '' : isMobile ? 'min-h-[78dvh]' : 'min-h-[70vh]'} [@media(max-height:520px)]:min-h-[calc(100dvh-1.5rem)]`}>

          {/* Barra única: vistas, acciones y controles del Gantt de uso diario */}
          <div className="flex items-center gap-1.5 md:gap-2 px-2 md:px-3 py-2 border-b border-slate-200 bg-slate-50 print:hidden flex-wrap">
              {!isControlMode && (
              <div className="flex bg-white rounded-lg border border-slate-200 p-0.5">
                  <button onClick={() => setViewMode('table')} className={segBtn(viewMode === 'table')} aria-label="Tabla" title="Tabla"><span className="flex items-center gap-1"><List size={14} /> <span className="hidden md:inline">Tabla</span></span></button>
                  {tasksViewAvailable && (
                      <button onClick={() => setViewMode('tasks')} className={segBtn(viewMode === 'tasks')} aria-label="Tareas" title="Tareas del plan: desdoblar, juntar, esperas, hitos e ítems fuera del plan"><span className="flex items-center gap-1"><ListTree size={14} /> <span className="hidden md:inline">Tareas</span></span></button>
                  )}
              </div>
              )}
              {!isControlMode && irACargarAvance && (
                  <button onClick={irACargarAvance} className={toolBtn()} title="El avance de obra se carga en Avance y control" aria-label="Cargar avance">
                      <TrendingUp size={14} /> <span className="hidden 2xl:inline">Cargar avance</span>
                  </button>
              )}

              {viewMode === 'table' && (
                  <>
                      <button onClick={() => setShowGanttPanel(v => !v)} className={toolBtn(showGanttPanel)} title="El Gantt se abre al lado de la tabla, con el mismo scroll" aria-label="Mostrar u ocultar Gantt">
                          <Layout size={14} /> <span className="hidden md:inline">Gantt</span>
                      </button>
                      <button
                          onClick={() => setEditMode(v => !v)}
                          className={`hidden md:flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-bold border transition-colors ${editMode ? 'bg-amber-50 text-amber-700 border-amber-200' : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'}`}
                          title={editMode ? 'Volver a modo lectura' : 'Habilitar edición de cantidad, frentes, avance y precedencia'}
                      >
                          <PenTool size={14} /> {editMode ? 'Lectura' : 'Editar'}
                      </button>
                      <button
                          onClick={() => setShowAutoPlan(true)}
                          className="hidden md:flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-bold border bg-blue-600 text-white border-blue-600 hover:bg-blue-700"
                          title="Arma el orden y las fechas de las tareas a partir del presupuesto"
                      >
                          <Sparkles size={14} /> <span className="hidden 2xl:inline">Generar plan de trabajos</span><span className="2xl:hidden">Generar plan</span>
                      </button>
                  </>
              )}
              {viewMode === 'control' && (
                  <div className="flex bg-white rounded-lg border border-slate-200 p-0.5">
                      <button onClick={() => setControlSubView('table')} className={segBtn(controlSubView === 'table')} aria-label="Tabla de control" title="Tabla de control">{isMobile ? <List size={14} /> : 'Tabla'}</button>
                      <button onClick={() => setControlSubView('gantt')} className={segBtn(controlSubView === 'gantt')} aria-label="Gantt de control" title="Gantt de control">{isMobile ? <Layout size={14} /> : 'Gantt'}</button>
                  </div>
              )}

              {showsGantt && (
                  <>
                      <div className="w-px h-6 bg-slate-200 mx-1 hidden sm:block" />
                      {isMobile ? (
                          <select
                              value={timeScale}
                              onChange={(e) => setTimeScale(e.target.value as typeof timeScale)}
                              className="text-xs font-bold text-blue-700 bg-white border border-slate-200 rounded-lg px-1.5 py-1.5"
                              aria-label="Escala del Gantt"
                          >
                              <option value="day">Día</option>
                              <option value="week">Sem.</option>
                              <option value="month">Mes</option>
                              <option value="quarter">Trim.</option>
                              <option value="project">Todo</option>
                          </select>
                      ) : (
                      <div className="flex bg-white rounded-lg border border-slate-200 p-0.5">
                          {(['day', 'week', 'month', 'quarter', 'project'] as const).map(mode => (
                              <button key={mode} onClick={() => setTimeScale(mode)} className={segBtn(timeScale === mode)}>
                                  {mode === 'day' ? 'Día' : mode === 'week' ? 'Sem' : mode === 'month' ? 'Mes' : mode === 'quarter' ? 'Trim' : 'Todo'}
                              </button>
                          ))}
                      </div>
                      )}
                      <div className="hidden md:flex items-center bg-white rounded-lg p-0.5 border border-slate-200">
                          <button onClick={() => setGanttScale(s => Math.max(1, s * 0.8))} className="p-1 hover:bg-slate-100 rounded text-slate-500" title="Alejar" aria-label="Alejar"><ZoomOut size={15}/></button>
                          <button onClick={() => setGanttScale(s => Math.min(200, s * 1.2))} className="p-1 hover:bg-slate-100 rounded text-slate-500" title="Acercar" aria-label="Acercar"><ZoomIn size={15}/></button>
                      </div>
                      <button
                          onClick={goToToday}
                          disabled={todayLineX == null}
                          className="flex items-center gap-1.5 px-2.5 py-1.5 bg-white border border-slate-200 text-slate-600 hover:text-red-600 hover:border-red-200 rounded-lg text-xs font-bold transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                          title={todayLineX == null ? 'La obra todavía no arrancó' : 'Ir a la fecha de hoy'}
                          aria-label="Ir a hoy"
                      >
                          <CalendarDays size={14} /> <span className="hidden 2xl:inline">Hoy</span>
                      </button>
                  </>
              )}

              <div className="flex items-center gap-1.5 md:gap-2 ml-auto">
                  {showsGantt && (
                      <span className={`hidden md:flex items-center gap-1.5 px-2 py-1 rounded-lg border text-[11px] font-bold whitespace-nowrap ${planVsRealChip.tone}`} title={planVsRealChip.detail}>
                          <Activity size={13} /> {planVsRealChip.label}
                      </span>
                  )}
                  {(showsGantt || (isMobile && viewMode !== 'tasks')) && (
                      <button onClick={() => setShowOptions(v => !v)} className={toolBtn(showOptions)} aria-expanded={showOptions} aria-label="Opciones del Gantt" title="Opciones: colores, capas, cursor de fecha, plan base y exportar">
                          <SlidersHorizontal size={14} /> <span className="hidden 2xl:inline">Opciones</span>
                      </button>
                  )}
                  <button
                      onClick={() => setFullscreen(v => !v)}
                      className={toolBtn(fullscreen)}
                      title={fullscreen ? 'Salir de pantalla completa (Esc)' : 'Ver en pantalla completa'}
                      aria-label={fullscreen ? 'Salir de pantalla completa' : 'Pantalla completa'}
                  >
                      {fullscreen ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
                  </button>
              </div>
          </div>

          {/* Opciones del Gantt: se despliegan solo cuando se piden */}
          {(showsGantt || (isMobile && viewMode !== 'tasks')) && showOptions && (() => {
              const chip = (active: boolean) =>
                  `flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold border transition-colors ${active ? 'bg-white text-slate-700 border-slate-300 shadow-sm' : 'bg-white text-slate-400 border-slate-200 hover:text-slate-600'}`;
              return (
              <div className="px-3 py-2 border-b border-slate-200 bg-white flex items-center gap-2 flex-wrap print:hidden">
                  {isMobile && viewMode === 'table' && (
                      <>
                          <button onClick={() => setEditMode(v => !v)} className={chip(editMode)}>
                              <PenTool size={14} /> {editMode ? 'Modo lectura' : 'Editar'}
                          </button>
                          <button onClick={() => setShowAutoPlan(true)} className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold border bg-blue-600 text-white border-blue-600">
                              <Sparkles size={14} /> Generar plan de trabajos
                          </button>
                      </>
                  )}
                  {viewMode === 'table' && !isMobile && (
                      <div className="relative">
                          <button onClick={() => setColsMenu(v => !v)} className={chip(hiddenCols.size > 0)} aria-expanded={colsMenu}
                            title="Elegir qué columnas ver en la tabla">
                              <Columns3 size={14} /> Columnas{hiddenCols.size > 0 ? ` (${PLAN_COLUMNS.length - hiddenCols.size}/${PLAN_COLUMNS.length})` : ''}
                          </button>
                          {colsMenu && (
                              <div className="absolute left-0 top-full mt-1 z-30 w-56 bg-white border border-slate-200 rounded-lg shadow-lg p-2 space-y-0.5">
                                  {PLAN_COLUMNS.map(c => (
                                      <label key={c.key} className="flex items-center gap-2 px-1.5 py-1 text-xs text-slate-700 rounded hover:bg-slate-50 cursor-pointer">
                                          <input type="checkbox" checked={!hiddenCols.has(c.key)} onChange={() => toggleCol(c.key)} className="accent-blue-600" />
                                          {c.label}
                                      </label>
                                  ))}
                                  <div className="flex gap-2 pt-1 border-t border-slate-100 mt-1">
                                      <button onClick={() => { PLAN_COLUMNS.forEach(c => { if (COMPACT_HIDDEN.includes(c.key) !== hiddenCols.has(c.key)) toggleCol(c.key); }); }}
                                        className="text-[11px] font-semibold text-blue-600 hover:underline">Compacta</button>
                                      <button onClick={() => { hiddenCols.forEach(k => toggleCol(k)); }}
                                        className="text-[11px] font-semibold text-blue-600 hover:underline">Todas</button>
                                      <button onClick={() => setColsMenu(false)} className="ml-auto text-[11px] text-slate-500 hover:underline">Cerrar</button>
                                  </div>
                              </div>
                          )}
                      </div>
                  )}
                  {showsGantt && <>
                  {isMobile && (
                      <div className="flex items-center bg-white rounded-lg p-0.5 border border-slate-200">
                          <button onClick={() => setGanttScale(s => Math.max(1, s * 0.8))} className="p-1 hover:bg-slate-100 rounded text-slate-500" aria-label="Alejar"><ZoomOut size={15}/></button>
                          <button onClick={() => setGanttScale(s => Math.min(200, s * 1.2))} className="p-1 hover:bg-slate-100 rounded text-slate-500" aria-label="Acercar"><ZoomIn size={15}/></button>
                      </div>
                  )}
                  <button onClick={toggleCollapseAll} className={chip(true)} title={allCollapsed ? 'Expandir todas las partidas' : 'Colapsar todas las partidas'}>
                      {allCollapsed ? <ChevronsUpDown size={14} /> : <ChevronsDownUp size={14} />} {allCollapsed ? 'Expandir todo' : 'Colapsar todo'}
                  </button>

                  <div className="flex items-center gap-0.5 bg-white rounded-lg border border-slate-200 p-0.5">
                      <span className="text-[10px] font-bold text-slate-400 uppercase px-1.5">Color</span>
                      {(['status', 'category', 'critical'] as const).map(mode => (
                          <button
                              key={mode}
                              onClick={() => setBarColorMode(mode)}
                              className={`px-2.5 py-1 text-xs font-bold rounded-md ${barColorMode === mode ? 'bg-orange-500 text-white' : 'text-slate-500 hover:bg-slate-50'}`}
                              title={mode === 'status' ? 'Color por estado (atrasada/en curso/completada)' : mode === 'category' ? 'Color por partida' : 'Rojo = ruta crítica, azul = resto'}
                          >
                              {mode === 'status' ? 'Estado' : mode === 'category' ? 'Partida' : 'Ruta crítica'}
                          </button>
                      ))}
                  </div>

                  <button onClick={() => setShowProgressLayer(v => !v)} className={chip(showProgressLayer)} title="Mostrar el tramo de avance real dentro de cada barra">
                      {showProgressLayer ? <Eye size={14} /> : <EyeOff size={14} />} Avance real
                  </button>
                  <button onClick={() => setShowDependencies(v => !v)} className={chip(showDependencies)} title="Mostrar las líneas de dependencia entre tareas">
                      {showDependencies ? <Eye size={14} /> : <EyeOff size={14} />} Dependencias
                  </button>

                  <div className="flex items-center gap-1.5 bg-white rounded-lg border border-slate-200 px-2 py-1">
                      <Crosshair size={14} className="text-violet-500" />
                      <input
                          type="date"
                          value={cursorDate || ''}
                          onChange={(e) => setCursorDate(e.target.value || null)}
                          className="text-[11px] text-slate-600 outline-none w-28"
                          title="Cursor de fecha: ¿cuánto debería estar hecho a esta fecha?"
                      />
                      {cursorDate && cursorStats && (
                          <>
                              <span className="text-[11px] font-bold text-violet-600">{cursorStats.percent}% plan</span>
                              <button onClick={() => setCursorDate(null)} className="text-slate-300 hover:text-slate-500 text-xs leading-none" title="Apagar cursor">✕</button>
                          </>
                      )}
                  </div>

                  {/* Plan base: elegir línea base, mostrar/ocultar, fijar una nueva */}
                  <div className="flex items-center gap-1.5 bg-white rounded-lg border border-slate-200 px-2 py-1">
                      <Flag size={14} className="text-slate-500" />
                      <span className="text-xs font-bold text-slate-600">Plan base</span>
                      <select
                          value={selectedSnapshotId || ''}
                          onChange={(e) => { baselineTouched.current = true; setSelectedSnapshotId(e.target.value || null); }}
                          className="text-[11px] text-slate-600 outline-none bg-transparent max-w-[160px]"
                          title="Línea base contra la que se compara el cronograma"
                      >
                          <option value="">— ninguna —</option>
                          {baselineOptions.map(o => (
                              <option key={o.id} value={o.id}>{o.label}</option>
                          ))}
                      </select>
                      {useDb && selectedSnapshotId && hasPermission(['admin', 'project_manager']) && (
                          <button onClick={() => setAskBaseline('rename')} className="text-slate-400 hover:text-slate-600" title="Cambiar el nombre del plan base" aria-label="Cambiar el nombre del plan base">
                              <Pencil size={13} />
                          </button>
                      )}
                      {selectedSnapshotId && (
                          <button onClick={() => setShowBaseline(v => !v)} className="text-slate-400 hover:text-slate-600" title={showBaseline ? 'Ocultar plan base en el Gantt' : 'Mostrar plan base en el Gantt'}>
                              {showBaseline ? <Eye size={14} /> : <EyeOff size={14} />}
                          </button>
                      )}
                      <button
                          onClick={handleSnapshot}
                          className="ml-1 px-2 py-0.5 bg-slate-900 text-white hover:bg-black rounded text-[10px] font-bold"
                          title="Guardar el estado actual como nueva línea base"
                      >
                          Fijar
                      </button>
                  </div>
                  {planBaseNotice && <span className="text-[11px] font-medium text-slate-600" role="status">{planBaseNotice}</span>}

                  <div className="flex items-center gap-2 ml-auto">
                      <button onClick={handleExportProject} className="p-1.5 bg-white border border-slate-200 text-slate-600 hover:text-blue-600 hover:border-blue-200 rounded-lg transition-colors" title="Exportar a MS Project (XML)" aria-label="Exportar a MS Project">
                          <Download size={15} />
                      </button>
                      <button onClick={handlePrint} className="p-1.5 bg-white border border-slate-200 text-slate-600 hover:text-blue-600 hover:border-blue-200 rounded-lg transition-colors" title="Imprimir / PDF" aria-label="Imprimir">
                          <Printer size={15} />
                      </button>
                  </div>
                  </>}
              </div>
              );
          })()}

          {!isControlMode && (undoDates || (viewMode === 'table' && planState.dirty)) && (
              <div className="flex flex-wrap items-center gap-2 px-3 py-2 text-xs bg-amber-50 border-b border-amber-200 text-amber-900 print:hidden">
                  <p className="flex-1 min-w-[12rem] leading-snug">
                      {planState.conflict
                          ? 'El plan se guardó en otra pestaña o lo guardó otra persona. Volvé a cargarlo para ver esa versión (tus cambios sin guardar se pierden).'
                          : planState.error ? <b>{planState.error}</b>
                          : <>{undoDates && <b>{undoDates.text} </b>}El plan tiene cambios sin guardar.</>}
                  </p>
                  {planState.conflict ? (
                      <button onClick={planState.reload} className={toolBtn()}>Volver a cargar</button>
                  ) : <>
                      {undoDates && <button onClick={() => { planState.apply(() => undoDates.prev); setLastDates(null); }} disabled={planState.saving} className={toolBtn()}>Deshacer</button>}
                      {viewMode === 'table' && canEditProgress && <>
                          <button onClick={planState.discard} disabled={planState.saving} className={toolBtn()}>Descartar todo</button>
                          <button onClick={() => planStateWithBase.save()} disabled={planState.saving}
                              className="px-3 py-1.5 rounded-lg text-xs font-bold bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-40">
                              {planState.saving ? 'Guardando…' : 'Guardar plan'}
                          </button>
                      </>}
                  </>}
              </div>
          )}

          {viewMode === 'tasks' && (
              <div className="flex-1 overflow-y-auto bg-slate-50">
                  {planState.status === 'error' ? (
                      <div className="p-4 text-xs text-red-700">
                          No se pudo cargar el plan de tareas: {planState.error}.{' '}
                          <button onClick={planState.reload} className="underline font-bold">Reintentar</button>
                      </div>
                  ) : (
                      <PlanTasks
                          planState={planStateWithBase}
                          items={planItems}
                          startDate={project.startDate}
                          workingDays={project.workingDays || [1, 2, 3, 4, 5]}
                          holidays={project.nonWorkingDates || []}
                          canEdit={hasPermission(['admin', 'project_manager'])}
                          onEditDates={id => setEditingDates([id])}
                          progress={useDb ? {
                              projectId: project.id,
                              available: true,
                              entries: history.taskEntries,
                              baseline: new Map(history.activeTasks.map(t => [t.sourceTaskId, { start: t.startDate, end: t.endDate }])),
                              recordIn: irACargarAvance ?? undefined,
                              onSaved: async (_taskId, itemIds) => {
                                  // El servidor ya derivó el avance de los ítems: se refleja en pantalla.
                                  try {
                                      const current = await planningHistoryService.itemProgress(itemIds);
                                      current.forEach((value, id) => updateBudgetItem(id, { progress: value }));
                                  } catch (e) { console.error(e); }
                              },
                          } : undefined}
                      />
                  )}
              </div>
          )}

          {viewMode === 'table' && !showGanttPanel && (
              <div className="flex-1 overflow-auto">
                  {renderBudgetTable()}
              </div>
          )}

          {viewMode === 'table' && showGanttPanel && (
              <div className="flex-1 flex overflow-hidden">
                  <ResizableSplitPane
                      storageKey={isMobile ? 'planning-table-gantt-m' : 'planning-table-gantt-v2'}
                      initialLeftWidth={isMobile ? 170 : 480}
                      minLeftWidth={isMobile ? 110 : 200}
                      minRightWidth={isMobile ? 60 : 160}
                      splitterWidth={isMobile ? 14 : 12}
                      showControls
                      leftLabel="la tabla"
                      rightLabel="el Gantt"
                      left={
                          <div className="h-full overflow-auto" ref={tableScrollRef} onScroll={handleTableScroll}>
                              {renderBudgetTable()}
                          </div>
                      }
                      right={
                          <div className={`h-full overflow-auto bg-slate-50 select-none ${panning ? 'cursor-grabbing' : 'cursor-grab'}`} ref={scrollContainerRef} onScroll={handleChartScroll} {...panProps} title="Arrastrá con el mouse para mover el Gantt">
                              {renderGanttChart()}
                          </div>
                      }
                  />
              </div>
          )}


          {viewMode === 'control' && controlSubView === 'gantt' && (
              // --- GANTT: lista simplificada + SVG, con el mismo ROW_HEIGHT que renderBudgetTable ---
              <div className="flex-1 flex overflow-hidden">
                      <ResizableSplitPane
                          storageKey={isMobile ? 'planning-gantt-sidebar-m' : 'planning-gantt-sidebar'}
                          initialLeftWidth={isMobile ? 150 : 450}
                          minLeftWidth={isMobile ? 110 : 200}
                          minRightWidth={isMobile ? 60 : 160}
                          splitterWidth={isMobile ? 14 : 12}
                          showControls
                          leftLabel="la lista"
                          rightLabel="el Gantt"
                          left={
                              <div className="h-full bg-white overflow-y-auto flex flex-col print:hidden" ref={sidebarRef} onScroll={handleSidebarScroll}>
                          <div style={{ height: HEADER_HEIGHT }} className="shrink-0 bg-slate-100 border-b border-slate-200 flex items-center px-4 text-[11px] font-bold text-slate-600 uppercase sticky top-0 z-10 tracking-wide">
                              <div className="hidden md:block w-10 text-center border-r border-slate-200/50 mr-2">ID</div>
                              <div className="flex-1 px-2 border-r border-slate-200/50 mr-2">Tarea</div>
                              <div className="hidden md:block w-16 text-center border-r border-slate-200/50 mr-2">Dur.</div>
                              <div className="hidden md:block w-20 text-center border-r border-slate-200/50 mr-2">Inicio</div>
                              <div className="hidden md:block w-20 text-center">Fin</div>
                          </div>
                          {ganttItems.map((item, idx) => (
                              <div
                                  key={item.id}
                                  style={{ height: ROW_HEIGHT }}
                                  className={`flex shrink-0 items-center px-4 border-b border-slate-100 hover:bg-slate-50 text-xs group cursor-pointer transition-colors ${item.type === 'summary' ? 'bg-slate-50 font-bold text-slate-800' : 'text-slate-600'} ${item.isCritical && item.type !== 'summary' ? 'bg-red-50/20' : ''}`}
                                  onClick={() => item.type !== 'summary' && setEditingItemId(item.id)}
                              >
                                  <div className="hidden md:block w-10 text-center text-slate-400 font-mono text-[10px] border-r border-slate-100 mr-2">{item.index || ''}</div>
                                  <div className="flex-1 truncate font-medium px-2 flex items-center gap-2 border-r border-slate-100 mr-2" title={item.taskName}>
                                      {item.isCritical && item.type !== 'summary' && <div className="w-1.5 h-1.5 rounded-full bg-red-500 flex-shrink-0 shadow-sm" title="Ruta Crítica"></div>}
                                      {item.type === 'summary' ? (
                                          <span className="truncate uppercase text-[10px] tracking-wider text-slate-500">{item.taskName}</span>
                                      ) : (
                                          <span className="truncate pl-1">{item.taskName}</span>
                                      )}
                                  </div>
                                  <div className="hidden md:block w-16 text-center text-slate-500 font-mono text-[11px] border-r border-slate-100 mr-2">
                                      {item.outOfPlan ? '—' : item.type === 'summary' || item.hasYield ? `${item.duration}d` : (
                                          <span className="text-amber-600" title="Sin rendimiento cargado">s/r</span>
                                      )}
                                  </div>
                                  <div className="hidden md:block w-20 text-center text-slate-500 text-[10px] font-mono border-r border-slate-100 mr-2">{item.outOfPlan ? '—' : toLocalDate(item.start).toLocaleDateString()}</div>
                                  <div className="hidden md:block w-20 text-center text-slate-500 text-[10px] font-mono">{item.outOfPlan ? '—' : toLocalDate(item.end).toLocaleDateString()}</div>
                              </div>
                          ))}

                              </div>
                          }
                          right={
                              <div className={`h-full overflow-auto bg-slate-50 select-none ${panning ? 'cursor-grabbing' : 'cursor-grab'}`} ref={scrollContainerRef} onScroll={handleChartScroll} {...panProps} title="Arrastrá con el mouse para mover el Gantt">
                                  {renderGanttChart()}
                              </div>
                          }
                      />
              </div>
          )}


          {/* Leyenda de partidas (C1): al pie del Gantt cuando el color es por partida */}
          {barColorMode === 'category' && ((viewMode === 'table' && showGanttPanel) || (viewMode === 'control' && controlSubView === 'gantt')) && (
              <div className="flex items-center gap-4 flex-wrap px-4 py-2 border-t border-slate-200 bg-white text-[11px] text-slate-600">
                  <span className="font-bold text-slate-400 uppercase text-[10px]">Leyenda · Partidas</span>
                  {Array.from(new Set(cpmItems.map(i => i.category || 'Sin Categoría'))).map(cat => (
                      <span key={cat} className="flex items-center gap-1.5">
                          <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: getCategoryColor(cat) }} />
                          {cat}
                      </span>
                  ))}
              </div>
          )}

          {viewMode === 'control' && controlSubView === 'table' && (
              <div className="flex-1 flex flex-col overflow-hidden">
                  {/* Control Toolbar */}
                  <div className="p-4 bg-slate-50 border-b border-slate-200 flex items-center gap-4">
                      <div className="flex items-center gap-2">
                          <Clock size={16} className="text-slate-500" />
                          <span className="text-sm font-bold text-slate-700">Línea Base:</span>
                          <select 
                              className="text-sm border border-slate-300 rounded-lg p-1.5 bg-white focus:ring-2 focus:ring-blue-500 outline-none"
                              value={selectedSnapshotId || ''}
                              onChange={(e) => { baselineTouched.current = true; setSelectedSnapshotId(e.target.value || null); }}
                          >
                              <option value="">-- Seleccionar Snapshot --</option>
                              {baselineOptions.map(o => (
                                  <option key={o.id} value={o.id}>{o.label}</option>
                              ))}
                          </select>
                      </div>
                      
                      {selectedSnapshotId && (() => {
                          // Costos desde itemCosts — sin recálculo de calculateUnitPrice.
                          const controlData = project.items.map(item => {
                              const ic = itemCosts.find(c => c.id === item.id);
                              if (!ic) return null;
                              const currentCost  = ic.totalCost;
                              const baselineCost = baselineCostOf(item.id, item.taskId, ic.unitCost);
                              const earnedValue  = ic.earnedValue;
                              return { baselineCost, currentCost, earnedValue };
                          }).filter(Boolean) as any[];

                          const totals = controlData.reduce((acc, item) => ({
                              baseline: acc.baseline + item.baselineCost,
                              current: acc.current + item.currentCost,
                              earned: acc.earned + item.earnedValue
                          }), { baseline: 0, current: 0, earned: 0 });

                          return (
                              <div className="flex gap-6 ml-auto">
                                  <div className="text-right">
                                      <div className="text-[10px] text-slate-400 uppercase font-bold">Presupuesto Base</div>
                                      <div className="text-sm font-bold text-slate-600">${totals.baseline.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
                                  </div>
                                  <div className="text-right">
                                      <div className="text-[10px] text-slate-400 uppercase font-bold">Presupuesto Actual</div>
                                      <div className="text-sm font-bold text-blue-600">${totals.current.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
                                  </div>
                                  <div className="text-right">
                                      <div className="text-[10px] text-slate-400 uppercase font-bold">Valor Ganado (EV)</div>
                                      <div className="text-sm font-bold text-emerald-600">${totals.earned.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
                                  </div>
                                  <div className="text-right">
                                      <div className="text-[10px] text-slate-400 uppercase font-bold">Desviación</div>
                                      <div className={`text-sm font-bold ${totals.current - totals.baseline > 0 ? 'text-red-500' : 'text-emerald-500'}`}>
                                          ${(totals.current - totals.baseline).toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                      </div>
                                  </div>
                              </div>
                          );
                      })()}
                  </div>

                  {/* Control Table */}
                  <div className="flex-1 overflow-auto">
                      <table className="w-full text-sm text-left border-collapse">
                          <thead className="bg-slate-50 sticky top-0 z-10 text-[11px] uppercase text-slate-500 font-bold tracking-wide shadow-sm">
                              <tr>
                                  <th className="p-2 border-b border-slate-200 pl-4">Tarea / Ítem</th>
                                  <th className="p-2 border-b border-slate-200 text-center w-12">Und</th>
                                  <th className="p-2 border-b border-slate-200 text-center bg-slate-100/50 border-l border-slate-200" colSpan={2}>Línea Base</th>
                                  <th className="p-2 border-b border-slate-200 text-center bg-blue-50/30 border-l border-slate-200" colSpan={2}>Actual</th>
                                  <th className="p-2 border-b border-slate-200 text-center bg-emerald-50/30 border-l border-slate-200" colSpan={2}>Avance</th>
                                  <th className="p-2 border-b border-slate-200 text-right border-l border-slate-200 pr-4 w-24">Desviación</th>
                              </tr>
                              <tr className="text-[10px] text-slate-400">
                                  <th className="p-1 border-b border-slate-200"></th>
                                  <th className="p-1 border-b border-slate-200"></th>
                                  {/* Baseline Sub-headers */}
                                  <th className="p-1 border-b border-slate-200 text-right bg-slate-100/50 border-l border-slate-200 font-normal">Cant.</th>
                                  <th className="p-1 border-b border-slate-200 text-right bg-slate-100/50 font-normal pr-2">Costo</th>
                                  {/* Actual Sub-headers */}
                                  <th className="p-1 border-b border-slate-200 text-right bg-blue-50/30 border-l border-slate-200 font-normal">Cant.</th>
                                  <th className="p-1 border-b border-slate-200 text-right bg-blue-50/30 font-normal pr-2">Costo</th>
                                  {/* Progress Sub-headers */}
                                  <th className="p-1 border-b border-slate-200 text-center bg-emerald-50/30 border-l border-slate-200 font-normal">%</th>
                                  <th className="p-1 border-b border-slate-200 text-right bg-emerald-50/30 font-normal pr-2">Valor Ganado</th>
                                  {/* Deviation */}
                                  <th className="p-1 border-b border-slate-200 text-right border-l border-slate-200 font-normal pr-4">Costo</th>
                              </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                              {project.items.map((item, idx) => {
                                  const ic   = itemCosts.find(c => c.id === item.id);
                                  const task = tasks.find(t => t.id === item.taskId);
                                  if (!ic || !task) return null;

                                  // Costos desde itemCosts — sin recálculo de calculateUnitPrice.
                                  const currentCost  = ic.totalCost;
                                  const baselineCost = baselineCostOf(item.id, item.taskId, ic.unitCost);
                                  const baseQty      = baselineQtyOf(item.id, item.taskId);
                                  const deviation    = currentCost - baselineCost;
                                  const progress     = ic.progress;
                                  const earnedValue  = ic.earnedValue;

                                  return (
                                      <tr key={item.id} className="hover:bg-slate-50 transition-colors group h-10">
                                          <td className="px-4 py-2 border-r border-slate-50">
                                              <div className="font-medium text-slate-700 text-xs truncate max-w-[250px]" title={task.name}>{task.name}</div>
                                              <div className="text-[10px] text-slate-400 truncate max-w-[200px]">{task.category || 'S/C'}</div>
                                          </td>
                                          <td className="px-2 py-2 text-center text-[10px] text-slate-400 font-mono border-r border-slate-50">{task.unit}</td>
                                          
                                          {/* Baseline */}
                                          <td className="px-2 py-2 text-right font-mono text-xs text-slate-500 bg-slate-50/30 border-r border-slate-50">
                                              {baseQty > 0 ? baseQty.toLocaleString('es-AR', { maximumFractionDigits: 2 }) : '-'}
                                          </td>
                                          <td className="px-2 py-2 text-right font-mono text-xs text-slate-500 bg-slate-50/30 border-r border-slate-50">
                                              {baselineCost > 0 ? `$${baselineCost.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : '-'}
                                          </td>

                                          {/* Actual */}
                                          <td className="px-2 py-2 text-right font-mono text-xs text-slate-700 bg-blue-50/5 border-r border-slate-50 font-medium">
                                              {item.quantity.toLocaleString('es-AR', { maximumFractionDigits: 2 })}
                                          </td>
                                          <td className="px-2 py-2 text-right font-mono text-xs text-blue-600 bg-blue-50/5 font-medium">
                                              ${currentCost.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                          </td>

                                          {/* Progress */}
                                          <td className="px-2 py-2 text-center bg-emerald-50/5 border-r border-slate-50">
                                              <div className="flex items-center justify-center gap-1">
                                                  <div className="w-12 h-1.5 bg-slate-200 rounded-full overflow-hidden">
                                                      <div className="h-full bg-emerald-500" style={{ width: `${progress}%` }}></div>
                                                  </div>
                                                  <span className="text-[10px] font-bold text-emerald-700 w-8 text-right">{progress}%</span>
                                              </div>
                                          </td>
                                          <td className="px-2 py-2 text-right font-mono text-xs text-emerald-600 bg-emerald-50/5 font-medium">
                                              ${earnedValue.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                          </td>

                                          {/* Deviation */}
                                          <td className={`px-4 py-2 text-right font-mono text-xs font-bold ${deviation > 0 ? 'text-red-500' : deviation < 0 ? 'text-emerald-500' : 'text-slate-300'}`}>
                                              {deviation > 0 ? '+' : ''}{deviation !== 0 ? `$${deviation.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : '-'}
                                          </td>
                                      </tr>
                                  );
                              })}
                          </tbody>
                      </table>
                  </div>
              </div>
          )}
          
          <div className="hidden md:flex [@media(max-height:520px)]:hidden bg-slate-50 px-3 py-2 border-t border-slate-200 justify-between items-center text-[10px] text-slate-500">
              <div className="flex gap-4">
                  <div className="flex items-center gap-1.5">
                      <div className="w-2 h-2 bg-red-500 rounded-full"></div>
                      <span>Ruta Crítica</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                      <div className="w-2 h-2 bg-blue-500 rounded-full"></div>
                      <span>Tarea Normal</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                      <div className="w-6 h-1.5 bg-slate-600 rounded-sm"></div>
                      <span>Resumen</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                      <div className="w-2 h-2 bg-slate-200 border border-slate-300"></div>
                      <span>No Laborable</span>
                  </div>
              </div>
              <div className="inline-flex items-center gap-1.5 px-2 py-1 bg-blue-50 text-blue-700 rounded border border-blue-100">
                  <Calculator size={10} />
                  <span>Duración = Cómputo / (Rend. × Frentes)</span>
              </div>
          </div>
      </div>

      {editingDates && planState.plan && (
          <TaskDatesDialog
              plan={planState.plan}
              taskIds={editingDates}
              startDate={project.startDate}
              cal={datesCal}
              actuals={datesActuals}
              onApply={(update, task) => {
                  const end = update.endAfter && update.endShift !== 0 ? ` Fin de obra: ${longDay(update.endAfter)}.` : '';
                  setLastDates({ prev: planState.plan!, next: update.plan, text: `Cambiaron las fechas de «${task.name}».${end}` });
                  planState.apply(() => update.plan);
                  setEditingDates(null);
              }}
              onClose={() => setEditingDates(null)}
          />
      )}
      {editingItemId && (
          <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
              <div className="bg-white w-full max-w-5xl h-[90vh] rounded-2xl shadow-2xl overflow-hidden animate-in zoom-in-95">
                  <APUBuilder budgetItemId={editingItemId} onClose={() => setEditingItemId(null)} />
              </div>
          </div>
      )}
    </div>
  );
};
