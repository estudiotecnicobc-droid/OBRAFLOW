import React, { useMemo, useState, useRef, useEffect } from 'react';
import { todayInBuenosAires } from '../services/evmCurve';
import { createPortal } from 'react-dom';
import XLSXStyle from 'xlsx-js-style';
import { useERP } from '../context/ERPContext';
import { useObraMaterialsMap } from '../src/features/equipment/useEquipmentStore';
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
import { useBudgetKStore, computeBudgetKSummary, DEFAULT_BUSINESS_CONFIG } from '../store/useBudgetKStore';
import { planningHistoryService, type Certificate } from '../services/planningHistoryService';


const COLORS = ['#0ea5e9', '#22c55e', '#9333ea', '#eab308', '#f97316', '#ef4444'];

/**
 * Reporte completo de la obra (resumen, gráficos, presupuesto, insumos y fichas APU) con vista previa
 * e impresión. Se abre desde Reportes → Obra completa.
 */
export const ExecutiveReportModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const { activeOrganization } = useAuth();
  const { project, tasks, materials, yields, tools, toolYields, yieldsIndex, toolYieldsIndex, toolsMap, receptions, snapshots, laborCategoriesMap, taskLaborYieldsIndex, taskCrewYieldsIndex, crewsMap } = useERP();
  const materialsMap = useObraMaterialsMap();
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
        hasNoPrice: !materialsMap[y.materialId] || (materialsMap[y.materialId].cost === 0 && !materialsMap[y.materialId].notPurchased),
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
          <span style={{ fontSize: '9px', color: '#94a3b8', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '1px' }}>{project.name} — Reporte completo</span>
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
                <p style={{ fontSize: '20px', fontWeight: 900, textTransform: 'uppercase', letterSpacing: '-0.5px', margin: 0 }}>Reporte completo de obra</p>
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

  return (
    <>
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

      {/* PRINT PORTAL — direct child of document.body, off-screen in browser, visible in @media print */}
      {createPortal(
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
      {(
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
              <button onClick={onClose} aria-label="Cerrar vista previa" className="p-2 hover:bg-slate-100 rounded-lg text-slate-500"><X size={20}/></button>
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
    </>
  );
};
