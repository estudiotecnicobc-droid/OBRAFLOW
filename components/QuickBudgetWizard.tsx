import React, { useEffect, useMemo, useState } from 'react';
import { X, ArrowLeft, ArrowRight, Check, Zap, Loader2, Info, Search, Layers, BedDouble, Bath, DoorClosed, DoorOpen, AppWindow, CalendarDays, Ruler, Square } from 'lucide-react';
import type { MasterTask, Project } from '../types';
import { todayInBuenosAires } from '../services/evmCurve';
import { masterTasksService } from '../services/masterTasksSupabaseService';
import { QUICK_TEMPLATES } from '../src/features/quickBudget/templates';
import { DURLOCK_TEMPLATE } from '../src/features/quickBudget/durlockTemplate';
import { buildRows, defaultValues, evaluate, existingRoof, initialValues } from '../src/features/quickBudget/engine';
import type { QuickInput, QuickRow, QuickTemplate, V } from '../src/features/quickBudget/types';
import { makeUnitCost } from '../src/features/quickBudget/unitCost';
import {
  buildObraRows, GROUP_LABEL, OBRA_TYPES, obraProjectData, obraType, resolveObra, rubroValues, systemFromName,
  type ObraGroup, type ObraInput, type ObraTipo,
} from '../src/features/startWizard/obraModel';
import { hasOptionArt, OptionArt } from '../src/features/startWizard/optionArt';
import { ObraSketch } from '../src/features/startWizard/ObraSketch';
import { FIELD_HELP, OPTION_HELP } from '../src/features/startWizard/plainHelp';
import { STEEL_MARKER_CODE } from '../src/features/startWizard/steelTemplate';
import type { ObraAnswers } from '../src/features/startWizard/pendingBudget';
import { DecimalInput } from './DecimalInput';
import { FichaThumb } from '../src/features/catalog-media/TaskTechnicalDetail';
import { fichaImage, rubroFicha } from '../src/features/catalog-media/catalogMedia';

import { makeSourceResolver, type QuickSource } from '../src/features/quickBudget/resolveSource';
import { findSameWork, type FamilyTask } from '../src/features/quickBudget/taskFamilies';
export type { QuickSource };

export interface QuickSelection extends QuickRow {
  source: QuickSource;
  /** La tarea ya está en el presupuesto. */
  already?: boolean;
  /** Ítem del presupuesto (o de esta misma carga) que ya hace este trabajo, y por qué. */
  alreadyAs?: { name: string; reason: string; inThisLoad?: boolean };
}

interface Props {
  orgTasks: MasterTask[];
  onClose: () => void;
  /** Devuelve un resumen para mostrar al terminar. */
  onApply?: (rows: QuickSelection[], template: QuickTemplate, onProgress?: (done: number, total: number, phase: 'catalog' | 'items') => void) => Promise<string>;
  /** Abre el asistente directo en las tareas de este rubro (por ejemplo, "34 PINTURA"). */
  initialRubro?: string;
  /** Superficie de la obra: de ahí salen las medidas iniciales de cada rubro. */
  surface?: number;
  constructionSystem?: string;
  /** Medidas que se cargaron al crear la obra. */
  answers?: ObraAnswers;
  /** Se armó la obra completa dentro de una obra existente: datos para completar su ficha. */
  onObra?: (data: Partial<Project>, answers: ObraAnswers) => void;
  /**
   * Modo alta: el asistente arranca pidiendo los datos de la obra y, al final, la crea con (o sin)
   * su presupuesto. `rows` vacío = obra en blanco.
   */
  onCreate?: (data: Partial<Project>, rows: QuickSelection[], label: string, answers?: ObraAnswers) => void;
  /** Códigos y nombres de las tareas que ya están en el presupuesto. */
  existing?: { codes: string[]; names: string[]; items?: FamilyTask[] };
}

const norm = (s?: string) => (s ?? '').trim().toLowerCase();

const fmt = (x: number) => x.toLocaleString('es-AR', { maximumFractionDigits: 2 });
const money = (x: number) => `$ ${Math.round(x).toLocaleString('es-AR')}`;

/** Dibujo de cada tipo de obra en `OptionArt`. */
const OBRA_ART: Record<ObraTipo, number> = { casa: 1, ampliacion: 2, reforma: 3, local: 4 };
const FIELD_ICON: Record<string, React.ReactNode> = {
  sup: <Square size={15} />, dorm: <BedDouble size={15} />, ban: <Bath size={15} />, toi: <Bath size={15} />, priv: <DoorClosed size={15} />,
  fr: <Ruler size={15} />, fo: <Ruler size={15} />, h: <Ruler size={15} />, per: <Ruler size={15} />, lint: <Ruler size={15} />,
  nven: <AppWindow size={15} />, sven: <AppWindow size={15} />, pint: <DoorClosed size={15} />, pext: <DoorOpen size={15} />, mes: <CalendarDays size={15} />,
};
const GROUPS: ObraGroup[] = ['medidas', 'alcance', 'sistema', 'terminaciones', 'instalaciones', 'estimado'];

/** Suma de las cantidades de las tareas elegidas que cumplen el patrón. */
const sumQty = (rows: QuickSelection[], unit: string, rubros: RegExp, name = /./) =>
  rows.filter(r => r.included && r.task.unit === unit && rubros.test(r.rubro) && name.test(r.task.name)).reduce((a, r) => a + r.quantity, 0);

/** Las cantidades que más pesan, para controlar de un vistazo que las medidas tengan sentido. */
const KEY_QUANTITIES: { label: string; unit: string; of: (rows: QuickSelection[]) => number }[] = [
  { label: 'Hormigón armado', unit: 'm³', of: r => sumQty(r, 'm³', /^0[45]/, /H°A°|encadenado|columna|zapata|platea/i) },
  { label: 'Losas', unit: 'm²', of: r => sumQty(r, 'm²', /^05/, /losa de viguetas/i) },
  { label: 'Estructura de steel frame', unit: 'm²', of: r => sumQty(r, 'm²', /^05/, /steel frame/i) },
  { label: 'Muros y tabiques', unit: 'm²', of: r => sumQty(r, 'm²', /^06/, /^(muro|tabique)/i) },
  { label: 'Techo', unit: 'm²', of: r => sumQty(r, 'm²', /^16/, /^(membrana|chapa|teja|panel)/i) },
  { label: 'Pisos', unit: 'm²', of: r => sumQty(r, 'm²', /^11/) },
  { label: 'Pintura de paredes', unit: 'm²', of: r => sumQty(r, 'm²', /^34/, /^(látex interior|látex exterior|látex satinado)/i) },
  { label: 'Bocas eléctricas', unit: 'u', of: r => sumQty(r, 'u', /^26/, /^bocas de/i) },
];

/** Campo de una medida u opción; lo comparten las plantillas y la obra completa. */
const WizardField: React.FC<{
  id: string; input: QuickInput | ObraInput; value: number; options?: { value: number; label: string }[];
  onChange: (n: number) => void; hint?: string; onReset?: () => void;
  /** Con dibujos y explicaciones simples (obra completa). */
  illustrated?: boolean;
}> = ({ id, input: inp, value, options, onChange, hint, onReset, illustrated }) => (
  <div className="space-y-1">
    <label htmlFor={id} className="text-sm font-semibold text-slate-700 flex items-center gap-1.5">
      {illustrated && FIELD_ICON[inp.key] && <span className="text-slate-400" aria-hidden="true">{FIELD_ICON[inp.key]}</span>}
      {inp.label}
    </label>
    {illustrated && FIELD_HELP[inp.key] && <p className="text-xs text-slate-500">{FIELD_HELP[inp.key]}</p>}
    {inp.kind === 'option' && options && illustrated && options.some(o => hasOptionArt(inp.key, o.value)) ? (
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-1" role="radiogroup" aria-label={inp.label}>
        {options.map(o => {
          const on = value === o.value;
          return (
            <button key={o.value} type="button" role="radio" aria-checked={on} onClick={() => onChange(o.value)}
              className={`text-left rounded-lg border overflow-hidden flex flex-col ${on ? 'border-orange-500 ring-1 ring-orange-500 bg-orange-50' : 'border-slate-200 hover:border-slate-400'}`}>
              <span className="relative block w-full">
                <OptionArt art={inp.key} value={o.value} className="w-full h-auto block" />
                {on && <span className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-orange-600 text-white flex items-center justify-center"><Check size={13} /></span>}
              </span>
              <span className="block px-2.5 py-2">
                <span className={`block text-xs font-semibold ${on ? 'text-orange-900' : 'text-slate-800'}`}>{o.label}</span>
                {OPTION_HELP[inp.key]?.[o.value] && <span className="block text-xs text-slate-600 mt-0.5 leading-snug">{OPTION_HELP[inp.key][o.value]}</span>}
              </span>
            </button>
          );
        })}
      </div>
    ) : inp.kind === 'option' && options ? (
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2" role="radiogroup" aria-label={inp.label}>
        {options.map(o => (
          <button key={o.value} type="button" role="radio" aria-checked={value === o.value} onClick={() => onChange(o.value)}
            className={`text-left text-xs px-3 py-2 rounded-lg border ${value === o.value ? 'border-orange-500 bg-orange-50 text-orange-800 font-semibold' : 'border-slate-200 text-slate-600 hover:border-slate-300'}`}>
            {o.label}
          </button>
        ))}
      </div>
    ) : inp.kind === 'bool' ? (
      <div className="flex gap-2" role="radiogroup" aria-label={inp.label}>
        {([[1, 'Sí'], [0, 'No']] as const).map(([val, lab]) => (
          <button key={val} type="button" role="radio" aria-checked={value === val} onClick={() => onChange(val)}
            className={`text-xs px-4 py-1.5 rounded-lg border ${value === val ? 'border-orange-500 bg-orange-50 text-orange-800 font-semibold' : 'border-slate-200 text-slate-600'}`}>
            {lab}
          </button>
        ))}
      </div>
    ) : (
      <div className="flex items-center gap-2">
        {/* Acepta coma o punto decimal: con type="number", «8.66» quedaba en «066» (QA obra 6). */}
        <span className="w-28 block">
          <DecimalInput id={id} value={value} step={inp.unit === 'u' || inp.unit === 'meses' ? 1 : 0.1} onValue={onChange}
            className="px-3 py-1.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-400" />
        </span>
        <span className="text-xs text-slate-500">{inp.unit}</span>
        {onReset && (
          <button type="button" onClick={onReset} className="text-xs text-blue-700 hover:underline">Volver al calculado</button>
        )}
      </div>
    )}
    {inp.note && <p className="text-xs text-slate-500">{inp.note}</p>}
    {hint && <p role="status" className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-1.5">{hint}</p>}
  </div>
);

const SOURCE_BADGE: Record<QuickSource['kind'], { label: string; cls: string; title: string }> = {
  org: { label: 'En tu catálogo', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200', title: 'Se usa el análisis de precio de tu catálogo.' },
  global: { label: 'Catálogo ObraFlow', cls: 'bg-blue-50 text-blue-700 border-blue-200', title: 'Se copia a tu catálogo con su análisis de precio.' },
  none: { label: 'Precio a completar', cls: 'bg-amber-50 text-amber-700 border-amber-200', title: 'Todavía no tiene análisis de precio: se agrega la tarea y la cantidad, y el precio lo completás vos.' },
};

// La plantilla de placa de yeso se reemplaza por la de sistemas Durlock.
const OBRA_IMAGES = new Set(['cocina', 'muro', 'pintura', 'piso', 'terraza', 'durlock', 'frente', 'vereda', 'electrica', 'ampliacion']);
const obraImage = (id: string) => (OBRA_IMAGES.has(id) ? `/catalogo/obras/${id}.svg` : null);
/** Imagen del paso de datos: la de la obra completa o, si es un rubro, su esquema representativo. */
const stepImage = (t: QuickTemplate) => {
  const obra = obraImage(t.id);
  if (obra) return obra;
  const f = rubroFicha(t.rubros[0]?.rubro);
  return f ? fichaImage(f) : null;
};

const TEMPLATES = QUICK_TEMPLATES.map(t => (t.id === DURLOCK_TEMPLATE.id ? DURLOCK_TEMPLATE : t));

export const QuickBudgetWizard: React.FC<Props> = ({
  orgTasks, onClose, onApply, initialRubro, existing, surface, constructionSystem, answers, onObra, onCreate,
}) => {
  const creating = !!onCreate;
  const firstStep = creating ? 0 : 1;
  const [step, setStep] = useState<0 | 1 | 2 | 3 | 4>(firstStep);
  const [info, setInfo] = useState({ name: '', client: '', address: '', startDate: todayInBuenosAires() });
  // Obra completa: el tipo elegido y lo que tocó el usuario (lo demás se calcula).
  const [obra, setObra] = useState<ObraTipo | null>(null);
  const [touched, setTouched] = useState<V>({});
  const [showAll, setShowAll] = useState(false);
  /** Campo que se está cargando: el dibujo resalta esa parte. */
  const [focusKey, setFocusKey] = useState<string>();
  const [globalCosts, setGlobalCosts] = useState<Record<string, number>>({});
  const [globalLoaded, setGlobalLoaded] = useState(false);
  const [picked, setPicked] = useState<QuickTemplate[]>([]);
  const [inputsBy, setInputsBy] = useState<Record<string, V>>({});
  const [rubroTemplates, setRubroTemplates] = useState<QuickTemplate[]>([]);
  const [checked, setChecked] = useState<string[]>([]);
  const [search, setSearch] = useState('');
  const [overrides, setOverrides] = useState<Record<string, { included?: boolean; quantity?: number }>>({});
  const [globalTasks, setGlobalTasks] = useState<MasterTask[]>([]);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number; phase: 'catalog' | 'items' } | null>(null);
  // Lo que ya estaba en el presupuesto al abrir: mientras se agregan las tareas, el presupuesto
  // cambia y la lista no tiene que volver a marcarlas como «ya está».
  const [existingAtOpen] = useState(existing);
  const [result, setResult] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    masterTasksService.listGlobal().then(ts => {
      setGlobalTasks(ts);
      setGlobalLoaded(true);
      masterTasksService.listGlobalUnitCosts(ts).then(setGlobalCosts).catch(() => setGlobalCosts({}));
    }).catch(() => { setGlobalTasks([]); setGlobalLoaded(true); });
    import('../src/features/quickBudget/rubroTemplates')
      .then(m => {
        setRubroTemplates(m.RUBRO_TEMPLATES);
        if (creating) return;
        const num = initialRubro?.trim().slice(0, 2);
        if (!num || !/^\d\d$/.test(num)) return;
        const matches = m.RUBRO_TEMPLATES.filter(t => t.name.startsWith(num + ' '));
        if (matches.length === 1) {
          pick(matches, m.RUBRO_TEMPLATES);
          setStep(3);
        } else if (matches.length > 1) {
          setChecked(matches.map(t => t.id));
        }
      })
      .catch(() => setRubroTemplates([]));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Lo que ya hace el presupuesto: mismo código, mismo nombre (sin lo que va entre paréntesis) o
  // una tarea equivalente («Limpieza final de obra (global)» y «Limpieza final de obra» por m²).
  const existingItems = useMemo((): FamilyTask[] => existingAtOpen?.items
    ?? [...(existingAtOpen?.codes ?? []).map(code => ({ name: '', code })), ...(existingAtOpen?.names ?? []).map(name => ({ name }))],
  [existingAtOpen]);

  const roofAlready = useMemo(() => existingRoof(existingAtOpen?.names ?? []), [existingAtOpen]);

  const resolve = useMemo(() => makeSourceResolver(orgTasks, globalTasks), [orgTasks, globalTasks]);

  /** Medidas de cada rubro para esta obra: las que se cargaron al crearla o las que da su superficie. */
  const obraValues = (rubros: QuickTemplate[]): Record<string, V> | undefined => {
    if (answers) return rubroValues(rubros, answers.type, answers.touched);
    return surface && surface > 0 ? rubroValues(rubros, 'casa', { sup: surface, sis: systemFromName(constructionSystem) }) : undefined;
  };

  const pick = (ts: QuickTemplate[], rubros: QuickTemplate[] = rubroTemplates) => {
    const byObra = obraValues(rubros);
    setObra(null);
    setPicked(ts);
    setInputsBy(prev => Object.fromEntries(ts.map(t => [t.id, prev[t.id] ?? initialValues(t, { surface, existingNames: existingAtOpen?.names, obra: byObra })])));
    setOverrides({});
    setStep(2);
  };

  const pickObra = (id: ObraTipo) => {
    if (id !== obra) {
      const saved = answers?.type === id ? answers.touched : {};
      setTouched({ ...saved, ...(surface && surface > 0 && saved.sup === undefined ? { sup: surface, ...(constructionSystem ? { sis: systemFromName(constructionSystem) } : {}) } : {}) });
      setOverrides({});
    }
    setPicked([]);
    setFocusKey(undefined);
    setObra(id);
    setStep(2);
  };

  // El steel frame se ofrece cuando el catálogo ya tiene sus análisis de precio.
  const hasSteel = useMemo(() => globalTasks.some(t => t.code === STEEL_MARKER_CODE), [globalTasks]);
  const type = obra ? obraType(obra) : null;
  const obraV = useMemo(
    () => (type ? resolveObra(type, touched.sis === 3 && globalLoaded && !hasSteel ? { ...touched, sis: 1 } : touched) : null),
    [type, touched, hasSteel, globalLoaded],
  );
  const setAnswer = (key: string, n: number) => setTouched(t => ({ ...t, [key]: n }));
  const resetAnswer = (key: string) => setTouched(({ [key]: _drop, ...rest }) => rest);

  const tpl: Pick<QuickTemplate, 'name'> | null = type ? { name: type.name } : picked.length === 0 ? null
    : picked.length === 1 ? picked[0]
    : { ...picked[0], id: 'combinado', name: `${picked.length} rubros`, description: picked.map(t => t.name).join(', ') };

  const toggleChecked = (id: string) =>
    setChecked(c => (c.includes(id) ? c.filter(x => x !== id) : [...c, id]));

  const visibleRubros = useMemo(() => {
    const q = norm(search);
    if (!q) return rubroTemplates;
    return rubroTemplates.filter(t =>
      norm(t.name).includes(q) || norm(t.description).includes(q) ||
      t.rubros.some(r => r.tasks.some(k => norm(k.name).includes(q))));
  }, [rubroTemplates, search]);

  const setInput = (tid: string, key: string, val: number) =>
    setInputsBy(p => ({ ...p, [tid]: { ...p[tid], [key]: val } }));

  const evaluatedBy = useMemo(
    () => Object.fromEntries(picked.map(t => [t.id, evaluate(t, inputsBy[t.id] ?? defaultValues(t, { surface }))])),
    [picked, inputsBy, surface],
  );
  const baseRows = useMemo(
    () => (obra && obraV ? buildObraRows(obra, obraV, rubroTemplates)
      : picked.flatMap(t => buildRows(t, inputsBy[t.id] ?? defaultValues(t, { surface })))),
    [obra, obraV, rubroTemplates, picked, inputsBy, surface],
  );
  // Clave estable de cada fila: los cambios a mano sobreviven si se vuelve a las medidas.
  const rowKeys = useMemo(() => {
    const seen = new Map<string, number>();
    return baseRows.map(r => {
      const k = `${r.rubro}|${r.task.code ?? r.task.name}`;
      const n = seen.get(k) ?? 0;
      seen.set(k, n + 1);
      return n ? `${k}#${n}` : k;
    });
  }, [baseRows]);
  const rows: QuickSelection[] = useMemo(() => {
    // Las tareas que ya entran en esta carga cuentan como existentes para las siguientes: dos
    // plantillas juntas (Durlock y pintura) no tienen que traer dos veces la limpieza final.
    const loaded: (FamilyTask & { inThisLoad: true })[] = [];
    return baseRows.map((r, i) => {
      const prev = findSameWork(r.task, existingItems);
      // La obra completa ya viene sin tareas repetidas.
      const inLoad = prev || obra ? undefined : findSameWork(r.task, loaded);
      const hit = prev ?? inLoad;
      const ov = overrides[rowKeys[i]];
      const included = ov?.included ?? (r.included && !hit);
      const quantity = ov?.quantity ?? r.quantity;
      if (included && quantity > 0) loaded.push({ name: r.task.name, code: r.task.code, inThisLoad: true });
      return {
        ...r,
        included,
        quantity,
        source: resolve(r.task.name, r.task.code, r.task.unit),
        already: !!hit,
        alreadyAs: hit ? { name: hit.match.name, reason: hit.reason, inThisLoad: !prev } : undefined,
      };
    });
  }, [baseRows, rowKeys, overrides, resolve, existingItems, obra]);
  const selected = rows.filter(r => r.included && r.quantity > 0);
  const unitCost = useMemo(() => makeUnitCost(globalTasks, globalCosts), [globalTasks, globalCosts]);
  const costOf = (r: QuickSelection) => (unitCost(r.source) ?? 0) * r.quantity;
  const estimate = useMemo(() => {
    let total = 0, missing = 0;
    for (const r of selected) {
      const c = unitCost(r.source);
      if (c === undefined) missing++; else total += c * r.quantity;
    }
    return { total, missing };
  }, [selected, unitCost]);
  const pricesReady = Object.keys(globalCosts).length > 0;
  const estimateArea = obraV?.sup ?? 0;
  const counts = selected.reduce((a, r) => ({ ...a, [r.source.kind]: (a[r.source.kind] ?? 0) + 1 }), {} as Record<string, number>);

  const groups = useMemo(() => {
    const out: { rubro: string; items: { row: QuickSelection; idx: number }[] }[] = [];
    rows.forEach((row, idx) => {
      // En la obra completa se muestra lo que va; el resto se puede desplegar para sumarlo.
      if (obra && !showAll && !row.included && !overrides[rowKeys[idx]] && !row.already) return;
      const g = out[out.length - 1];
      if (g && g.rubro === row.rubro) g.items.push({ row, idx });
      else out.push({ rubro: row.rubro, items: [{ row, idx }] });
    });
    return out;
  }, [rows, obra, showAll, overrides, rowKeys]);

  const setOv = (i: number, patch: { included?: boolean; quantity?: number }) =>
    setOverrides(o => ({ ...o, [rowKeys[i]]: { ...o[rowKeys[i]], ...patch } }));
  const clearQty = (i: number) =>
    setOverrides(o => ({ ...o, [rowKeys[i]]: { included: o[rowKeys[i]]?.included } }));

  const currentAnswers = (): ObraAnswers | undefined => (obra ? { type: obra, touched } : undefined);
  const technicalData = (): Partial<Project> => {
    const d = obra && obraV ? obraProjectData(obra, obraV) : undefined;
    return { surface: d?.surface, constructionSystem: d?.constructionSystem, structureType: d?.structureType, foundationType: d?.foundationType };
  };
  const create = (withBudget: boolean) => {
    if (!onCreate) return;
    const months = withBudget && obraV ? Math.max(1, Math.round(obraV.mes)) : 0;
    const end = new Date(`${info.startDate}T12:00:00Z`);
    if (months) end.setUTCMonth(end.getUTCMonth() + months);
    onCreate({
      name: info.name.trim(), client: info.client.trim(), address: info.address.trim(), startDate: info.startDate,
      endDate: months ? end.toISOString().slice(0, 10) : undefined,
      ...(withBudget ? technicalData() : { surface: undefined, constructionSystem: undefined, structureType: undefined, foundationType: undefined }),
    }, withBudget ? selected : [], tpl?.name ?? '', withBudget ? currentAnswers() : undefined);
  };

  const apply = async () => {
    if (!tpl) return;
    if (creating) { create(true); return; }
    if (!onApply) return;
    const a = currentAnswers();
    if (a) onObra?.(technicalData(), a);
    setBusy(true); setError(''); setProgress({ done: 0, total: selected.length, phase: 'items' });
    try {
      setResult(await onApply(selected, tpl as QuickTemplate, (done, total, phase) => setProgress({ done, total, phase })));
      setStep(4);
    } catch (e: any) {
      setError(e?.message ?? 'No se pudo cargar el presupuesto.');
    } finally {
      setBusy(false);
      setProgress(null);
    }
  };

  const titles = creating
    ? ['Datos de la obra', 'Elegí qué vas a presupuestar', 'Medidas y opciones', 'Revisá las tareas']
    : ['', 'Elegí qué vas a presupuestar', 'Medidas y opciones', 'Revisá las tareas', 'Listo'];

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby="qb-title">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-5xl max-h-[92vh] flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-orange-100 flex items-center justify-center"><Zap size={18} className="text-orange-600" /></div>
          <div className="flex-1 min-w-0">
            <h2 id="qb-title" className="font-bold text-slate-800">{creating ? info.name.trim() || 'Nueva obra' : 'Presupuesto rápido'}{tpl && step > 1 ? ` · ${tpl.name}` : ''}</h2>
            <p className="text-xs text-slate-500">Paso {creating ? step + 1 : step} de 4 · {titles[step]}</p>
          </div>
          <button onClick={onClose} aria-label="Cerrar" className="p-2 rounded-full hover:bg-slate-100 text-slate-500"><X size={18} /></button>
        </div>

        <div className="flex-1 overflow-auto p-6">
          {step === 0 && (
            <form className="max-w-xl space-y-4" onSubmit={e => { e.preventDefault(); if (info.name.trim()) setStep(1); }} id="qb-info">
              <div>
                <label htmlFor="qb-name" className="text-sm font-semibold text-slate-700 block mb-1">Nombre de la obra</label>
                <input id="qb-name" autoFocus required value={info.name} onChange={e => setInfo(i => ({ ...i, name: e.target.value }))} placeholder="Ej.: Casa Belgrano"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-400" />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="qb-client" className="text-sm font-semibold text-slate-700 block mb-1">Cliente <span className="font-normal text-slate-500">(opcional)</span></label>
                  <input id="qb-client" value={info.client} onChange={e => setInfo(i => ({ ...i, client: e.target.value }))}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-400" />
                </div>
                <div>
                  <label htmlFor="qb-start" className="text-sm font-semibold text-slate-700 block mb-1">Inicio previsto</label>
                  <input id="qb-start" type="date" required value={info.startDate} onChange={e => setInfo(i => ({ ...i, startDate: e.target.value || i.startDate }))}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-400" />
                </div>
              </div>
              <div>
                <label htmlFor="qb-address" className="text-sm font-semibold text-slate-700 block mb-1">Dirección <span className="font-normal text-slate-500">(opcional)</span></label>
                <input id="qb-address" value={info.address} onChange={e => setInfo(i => ({ ...i, address: e.target.value }))}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-400" />
              </div>
            </form>
          )}

          {step === 1 && (
            <div className="space-y-6">
              <section>
                <h3 className="text-sm font-bold text-slate-800">Una obra completa</h3>
                <p className="text-xs text-slate-500 mb-2">Cargás la superficie, el sistema constructivo y las terminaciones, y se calculan las cantidades de todos los rubros.</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {OBRA_TYPES.map(t => (
                    <button key={t.id} onClick={() => pickObra(t.id)} disabled={rubroTemplates.length === 0}
                      className="text-left p-4 border border-slate-200 rounded-xl hover:border-orange-400 hover:shadow-sm transition-all flex gap-3 items-start disabled:opacity-50">
                      <OptionArt art="tipo" value={OBRA_ART[t.id]} className="w-28 h-auto rounded-lg shrink-0" />
                      <span className="min-w-0">
                        <span className="block font-bold text-sm text-slate-800">{t.name}</span>
                        <span className="block text-xs text-slate-500 mt-1 leading-relaxed">{t.description}</span>
                      </span>
                    </button>
                  ))}
                </div>
              </section>

              <section>
                <h3 className="text-sm font-bold text-slate-800 mb-2">Un trabajo puntual</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {TEMPLATES.map(t => {
                    const n = t.rubros.reduce((a, r) => a + r.tasks.length, 0);
                    return (
                      <button key={t.id} onClick={() => pick([t])}
                        className="text-left p-4 border border-slate-200 rounded-xl hover:border-orange-400 hover:shadow-sm transition-all flex gap-3 items-start">
                        {obraImage(t.id) && <img src={obraImage(t.id)!} alt="" className="w-24 h-16 object-cover rounded-lg shrink-0" loading="lazy" />}
                        <span className="min-w-0">
                          <span className="block font-bold text-sm text-slate-800">{t.name}</span>
                          <span className="block text-xs text-slate-500 mt-1 leading-relaxed">{t.description}</span>
                          <span className="block text-[11px] text-slate-400 mt-2">{n} tareas posibles</span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              </section>

              <section>
                <div className="flex flex-wrap items-end gap-3 mb-2">
                  <div className="flex-1 min-w-[200px]">
                    <h3 className="text-sm font-bold text-slate-800">Por rubro</h3>
                    <p className="text-xs text-slate-500">
                      Elegí uno o varios rubros: cada uno trae todas sus tareas con opciones y cantidades {answers || (surface && surface > 0)
                        ? 'calculadas con las medidas de esta obra' : 'de una vivienda tipo de 70 m²'} para que las ajustes.
                    </p>
                  </div>
                  <div className="relative">
                    <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Buscar rubro o tarea"
                      aria-label="Buscar rubro o tarea"
                      className="pl-8 pr-3 py-1.5 text-sm border border-slate-200 rounded-lg w-56 focus:outline-none focus:ring-2 focus:ring-orange-400" />
                  </div>
                </div>
                {rubroTemplates.length === 0 ? (
                  <p className="text-xs text-slate-400 flex items-center gap-1"><Loader2 size={12} className="animate-spin" /> Cargando rubros…</p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                    {visibleRubros.map(t => {
                      const n = t.rubros.reduce((a, r) => a + r.tasks.length, 0);
                      const on = checked.includes(t.id);
                      return (
                        <label key={t.id}
                          className={`flex gap-2 items-start p-3 border rounded-xl cursor-pointer transition-all ${on ? 'border-orange-500 bg-orange-50' : 'border-slate-200 hover:border-slate-300'}`}>
                          <input type="checkbox" checked={on} onChange={() => toggleChecked(t.id)} className="mt-0.5 accent-orange-600" />
                          <span className="min-w-0">
                            <span className="block font-semibold text-sm text-slate-800">{t.name}</span>
                            <span className="block text-[11px] text-slate-500 leading-snug">{t.description}</span>
                            <span className="block text-[11px] text-slate-400 mt-0.5">{n} tareas</span>
                          </span>
                          <span className="ml-auto"><FichaThumb task={{ category: t.rubros[0]?.rubro }} /></span>
                        </label>
                      );
                    })}
                    {visibleRubros.length === 0 && <p className="text-xs text-slate-400">No hay rubros ni tareas con ese nombre.</p>}
                  </div>
                )}
              </section>
            </div>
          )}

          {step === 2 && type && obraV && (
            <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
              <div className="lg:col-span-3 space-y-4">
                {GROUPS.map(g => {
                  const inputs = type.inputs.filter(i => i.group === g && (!i.show || i.show(obraV))
                    // Con una sola posibilidad no hay nada que elegir.
                    && (i.allowed?.(obraV).length ?? 2) > 1);
                  if (inputs.length === 0) return null;
                  return (
                    <details key={g} open={g !== 'estimado'} className="border border-slate-200 rounded-xl">
                      <summary className="px-4 py-2 bg-slate-50 text-sm font-bold text-slate-700 cursor-pointer rounded-xl">{GROUP_LABEL[g]}</summary>
                      <div className="p-4 space-y-4">
                        {g === 'estimado' && <p className="text-xs text-slate-500">Salen de lo que cargaste arriba. Si tenés el plano, corregilas acá y se recalcula todo.</p>}
                        <div className={g === 'medidas' || g === 'estimado' || g === 'alcance' ? 'grid grid-cols-1 sm:grid-cols-2 gap-4' : 'space-y-4'}>
                          {inputs.map(i => {
                            const allowed = i.allowed?.(obraV);
                            const options = i.options?.filter(o => (!allowed || allowed.includes(o.value)) && !(i.key === 'sis' && o.value === 3 && !hasSteel));
                            return (
                              <div key={i.key} onFocusCapture={() => setFocusKey(i.key)} onClickCapture={() => setFocusKey(i.key)}
                                className={`scroll-mt-56 lg:scroll-mt-0 [&_input]:scroll-mt-64 lg:[&_input]:scroll-mt-0 ${(g === 'medidas' || g === 'alcance') && i.kind === 'option' ? 'sm:col-span-2' : ''}`}>
                                <WizardField illustrated id={`qb-obra-${i.key}`} input={i} value={obraV[i.key]} options={options}
                                  onChange={n => setAnswer(i.key, n)} hint={i.hint?.(obraV)}
                                  onReset={i.auto && i.kind === 'number' && touched[i.key] !== undefined ? () => resetAnswer(i.key) : undefined} />
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </details>
                  );
                })}
              </div>
              {/* En celular el dibujo queda fijo arriba, para verlo mientras se carga. */}
              <div className="contents lg:block lg:col-span-2 lg:sticky lg:top-0 lg:self-start lg:space-y-4">
              <div className="order-first lg:order-none sticky lg:static -top-6 z-10 max-w-[17rem] sm:max-w-sm lg:max-w-none w-full mx-auto">
                <ObraSketch type={type.id} v={obraV} focus={focusKey} />
              </div>
              <aside className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-4" aria-live="polite">
                <div>
                  <p className="text-sm font-semibold text-slate-700">Costo directo estimado</p>
                  <p className="text-2xl font-bold text-slate-900">{pricesReady ? money(estimate.total) : 'Calculando…'}</p>
                  {pricesReady && estimateArea > 0 && <p className="text-sm text-slate-600">{money(estimate.total / estimateArea)} por m²</p>}
                  <p className="text-xs text-slate-500 mt-1">
                    {selected.length} tareas, con precios de referencia del Catálogo ObraFlow. Sin gastos generales, beneficio ni impuestos.
                    {estimate.missing > 0 && ` ${estimate.missing} sin precio, no sumadas.`}
                  </p>
                </div>
                <dl className="space-y-1.5 border-t border-slate-200 pt-3">
                  {KEY_QUANTITIES.map(k => ({ ...k, q: k.of(rows) })).filter(k => k.q > 0).map(k => (
                    <div key={k.label} className="flex justify-between gap-3 text-sm">
                      <dt className="text-slate-600">{k.label}</dt>
                      <dd className="font-semibold text-slate-800 whitespace-nowrap">{fmt(k.q)} {k.unit}</dd>
                    </div>
                  ))}
                </dl>
                <p className="text-xs text-slate-500 border-t border-slate-200 pt-3">Es un anteproyecto: ajustá las cantidades cuando tengas los planos y el cálculo estructural.</p>
              </aside>
              </div>
            </div>
          )}

          {step === 2 && picked.length > 0 && (
            <div className="space-y-4">
              {roofAlready && picked.some(t => t.id === 'rubro-05_estructuras_resistentes') && (
                <p className="text-sm text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-4 py-3">
                  El presupuesto ya tiene techo («{roofAlready}»), así que la losa arranca en «Sin losa».
                  Elegí una losa solo si es un entrepiso o un techo distinto, y con la superficie de esa losa.
                </p>
              )}
              {picked.map(t => {
                const ev = evaluatedBy[t.id];
                const vals = inputsBy[t.id] ?? {};
                return (
                  <details key={t.id} open={picked.length <= 2} className="border border-slate-200 rounded-xl">
                    <summary className="px-4 py-2 bg-slate-50 text-sm font-bold text-slate-700 cursor-pointer rounded-t-xl">
                      {t.name} <span className="font-normal text-xs text-slate-400">· {t.inputs.length} datos</span>
                    </summary>
                    <div className="grid grid-cols-1 lg:grid-cols-5 gap-6 p-4">
                      <div className="lg:col-span-3 space-y-3">
                        {t.inputs.map(inp => (
                          <WizardField key={inp.key} id={`qb-${t.id}-${inp.key}`} input={inp} value={vals[inp.key] ?? 0} options={inp.options}
                            onChange={n => setInput(t.id, inp.key, n)} hint={inp.hint?.(ev?.values ?? vals)} />
                        ))}
                      </div>
                      {((t.calcs.length > 0 && ev) || stepImage(t)) && (
                        <div className="lg:col-span-2 space-y-3 lg:sticky lg:top-0 self-start">
                          {stepImage(t) && (
                            <img src={stepImage(t)!} alt={t.name} className="w-full rounded-xl border border-slate-200 bg-white" loading="lazy" />
                          )}
                          {t.calcs.length > 0 && ev && (
                          <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2">
                            <div className="text-xs font-bold text-slate-500 uppercase">Se calcula solo</div>
                            {t.calcs.map(c => (
                              <div key={c.key} className="flex justify-between gap-3 text-sm">
                                <span className="text-slate-600">{c.label}</span>
                                <span className="font-semibold text-slate-800 whitespace-nowrap">
                                  {ev.labels[c.key] ?? `${fmt(ev.values[c.key] ?? 0)} ${c.unit}`}
                                </span>
                              </div>
                            ))}
                          </div>
                          )}
                        </div>
                      )}
                    </div>
                  </details>
                );
              })}
            </div>
          )}

          {step === 3 && (
            <div className="space-y-5">
              {pricesReady && (
                <div className="flex flex-wrap items-baseline gap-x-6 gap-y-1">
                  <p className="text-lg font-bold text-slate-900">{money(estimate.total)} <span className="text-sm font-normal text-slate-600">de costo directo estimado</span></p>
                  {estimateArea > 0 && <p className="text-sm text-slate-600">{money(estimate.total / estimateArea)} por m²</p>}
                  {estimate.missing > 0 && <p className="text-sm text-amber-700">{estimate.missing} {estimate.missing === 1 ? 'tarea sin precio' : 'tareas sin precio'}, no {estimate.missing === 1 ? 'sumada' : 'sumadas'}</p>}
                </div>
              )}
              <div className="flex flex-wrap gap-2 text-xs items-center">
                {(['org', 'global', 'none'] as const).map(k => (
                  <span key={k} title={SOURCE_BADGE[k].title} className={`px-2 py-1 border rounded ${SOURCE_BADGE[k].cls}`}>
                    {SOURCE_BADGE[k].label}: {counts[k] ?? 0}
                  </span>
                ))}
                {obra && (
                  <label className="ml-auto flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                    <input type="checkbox" checked={showAll} onChange={e => setShowAll(e.target.checked)} className="accent-orange-600" />
                    Mostrar también lo que no va, para sumarlo
                  </label>
                )}
              </div>
              {groups.map((g, gi) => {
                const subtotal = g.items.reduce((acc, { row }) => acc + (row.included ? costOf(row) : 0), 0);
                const anyIncluded = g.items.some(({ row }) => row.included);
                return (
                  <details key={`${g.rubro}-${gi}`} open={anyIncluded && !obra} className="border border-slate-200 rounded-xl overflow-hidden">
                    <summary className="px-4 py-2 bg-slate-50 text-xs font-bold text-slate-700 cursor-pointer after:content-[''] after:block after:clear-both">
                      {g.rubro} <span className="font-normal text-slate-400">· {g.items.filter(i => i.row.included).length} de {g.items.length}{!anyIncluded ? (g.items.every(({ row }) => row.already) ? ' · ya está en el presupuesto' : ' · no corresponde con lo elegido') : ''}</span>
                      {pricesReady && subtotal > 0 && <span className="float-right font-semibold text-slate-700">{money(subtotal)}</span>}
                    </summary>
                    <ul className="divide-y divide-slate-100">
                      {g.items.map(({ row, idx }) => (
                        <li key={idx} className={`px-4 py-3 flex flex-wrap sm:flex-nowrap gap-3 items-start ${row.included ? '' : 'opacity-50'}`}>
                          <input type="checkbox" checked={row.included} aria-label={`Incluir ${row.task.name}`}
                            onChange={e => setOv(idx, { included: e.target.checked })} className="mt-1 accent-orange-600" />
                          <div className="flex-1 min-w-[70%] sm:min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-sm font-semibold text-slate-800">{row.task.name}</span>
                              <span title={SOURCE_BADGE[row.source.kind].title} className={`text-[10px] px-1.5 py-0.5 border rounded ${SOURCE_BADGE[row.source.kind].cls}`}>
                                {SOURCE_BADGE[row.source.kind].label}
                              </span>
                              {row.already && (
                                <span title="Ya está: no se agrega salvo que la tildes. Si la tildás, se agrega como otro ítem y el que ya está no cambia." className="text-[10px] px-1.5 py-0.5 border rounded bg-amber-50 text-amber-700 border-amber-200">
                                  {row.alreadyAs?.inThisLoad ? 'Repetida en esta carga' : 'Ya incluida'}
                                </span>
                              )}
                            </div>
                            <div className="flex gap-3 items-start mt-0.5">
                              <p className="text-xs text-slate-600 flex-1">{row.task.includes}</p>
                              <FichaThumb task={{ name: row.task.name, category: row.rubro }} size="md" />
                            </div>
                            {row.task.note && <p className="text-[11px] text-slate-400 mt-0.5">{row.task.note}</p>}
                            {row.already && row.alreadyAs?.name && (
                              <p className="text-[11px] text-amber-700 mt-0.5">
                                {row.alreadyAs.inThisLoad ? 'Ya la trae otra tarea de esta carga' : 'Ya está en el presupuesto'}: «{row.alreadyAs.name}»{row.alreadyAs.reason !== 'misma tarea' ? ` (${row.alreadyAs.reason})` : ''}.
                              </p>
                            )}
                            {row.already && row.included && (
                              <p className="text-[11px] text-amber-700 mt-0.5">Se agrega como otro ítem; el que ya está en el presupuesto no cambia. Para corregir su cantidad, editala en el presupuesto.</p>
                            )}
                          </div>
                          <div className="shrink-0 text-right ml-auto">
                          <div className="flex items-center justify-end gap-1">
                            <span className="w-20 block">
                              <DecimalInput value={row.quantity} aria-label={`Cantidad de ${row.task.name}`} step={0.1}
                                onValue={n => setOv(idx, { quantity: n })}
                                className="px-2 py-1 text-sm text-right border border-slate-200 rounded-lg" />
                            </span>
                            <span className="text-xs text-slate-500 w-7 text-left">{row.task.unit}</span>
                          </div>
                          {pricesReady && row.included && (unitCost(row.source) !== undefined
                            ? <p className="text-xs text-slate-500 mt-1">{money(costOf(row))}</p>
                            : <p className="text-xs text-amber-700 mt-1">Sin precio</p>)}
                          {overrides[rowKeys[idx]]?.quantity !== undefined && overrides[rowKeys[idx]]?.quantity !== baseRows[idx].quantity && (
                            <button type="button" onClick={() => clearQty(idx)} className="text-xs text-blue-700 hover:underline mt-0.5">Volver a {fmt(baseRows[idx].quantity)}</button>
                          )}
                          </div>
                        </li>
                      ))}
                    </ul>
                  </details>
                );
              })}
            </div>
          )}

          {step === 4 && (
            <div className="max-w-md mx-auto text-center py-10 space-y-3">
              <div className="w-12 h-12 rounded-full bg-emerald-100 flex items-center justify-center mx-auto"><Check className="text-emerald-600" /></div>
              <p className="font-bold text-slate-800">Tareas agregadas al presupuesto</p>
              <p className="text-sm text-slate-600 whitespace-pre-line">{result}</p>
            </div>
          )}
        </div>

        {error && <div className="mx-6 mb-2 text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">{error}</div>}

        <div className="px-4 sm:px-6 py-4 border-t border-slate-200 flex items-center gap-2 sm:gap-3">
          {step === 3 && (
            <p className="text-xs text-slate-500 hidden sm:flex items-center gap-1 flex-1">
              <Info size={14} /> {selected.length} tareas seleccionadas. Podés cambiar cantidades y precios después en el presupuesto.
            </p>
          )}
          {step === 3 && <div className="flex-1 sm:hidden" />}
          {step === 2 && obra && pricesReady && (
            <p className="lg:hidden text-sm font-bold text-slate-900 flex-1"><span className="whitespace-nowrap">{money(estimate.total)}</span><span className="block text-xs font-normal text-slate-500">costo directo estimado</span></p>
          )}
          {step !== 3 && <div className={`flex-1 ${step === 2 && obra ? 'hidden lg:block' : ''}`} />}
          {creating && step <= 1 && (
            <button onClick={() => create(false)} disabled={!info.name.trim()}
              className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg disabled:opacity-40">
              Crear la obra sin presupuesto
            </button>
          )}
          {step > firstStep && step < 4 && (
            <button onClick={() => setStep(s => (s - 1) as 0 | 1 | 2 | 3)} disabled={busy}
              className="px-4 py-2 text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-lg flex items-center gap-1">
              <ArrowLeft size={14} /> Volver
            </button>
          )}
          {step === 0 && (
            <button type="submit" form="qb-info" disabled={!info.name.trim()}
              className="px-4 py-2 text-xs font-bold text-white bg-orange-600 hover:bg-orange-700 rounded-lg flex items-center gap-1 disabled:opacity-40">
              Continuar <ArrowRight size={14} />
            </button>
          )}
          {step === 1 && checked.length > 0 && (
            <button onClick={() => pick(rubroTemplates.filter(t => checked.includes(t.id)))}
              className="px-4 py-2 text-xs font-bold text-white bg-orange-600 hover:bg-orange-700 rounded-lg flex items-center gap-1">
              <Layers size={14} /> Continuar con {checked.length} {checked.length === 1 ? 'rubro' : 'rubros'} <ArrowRight size={14} />
            </button>
          )}
          {step === 2 && (
            <button onClick={() => setStep(3)} disabled={!!obraV && !(obraV.sup > 0)}
              className="px-4 py-2 text-xs font-bold text-white bg-orange-600 hover:bg-orange-700 rounded-lg flex items-center gap-1 disabled:opacity-40">
              Ver tareas <ArrowRight size={14} />
            </button>
          )}
          {step === 3 && (
            <button onClick={apply} disabled={busy || selected.length === 0}
              className="px-4 py-2 text-xs font-bold text-white bg-orange-600 hover:bg-orange-700 rounded-lg flex items-center gap-1 disabled:opacity-40">
              {busy ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />}
              {busy && progress
                ? progress.phase === 'catalog'
                  ? `Copiando análisis de precio ${progress.done} de ${progress.total}…`
                  : `Agregando ${Math.min(progress.done + 1, progress.total)} de ${progress.total}…`
                : creating ? `Crear la obra con ${selected.length} tareas` : `Agregar ${selected.length} tareas al presupuesto`}
            </button>
          )}
          {step === 4 && (
            <button onClick={onClose} className="px-4 py-2 text-xs font-bold text-white bg-slate-800 hover:bg-slate-900 rounded-lg">Ver presupuesto</button>
          )}
        </div>
      </div>
    </div>
  );
};
