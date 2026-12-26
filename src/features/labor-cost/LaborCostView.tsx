import React, { useState } from 'react';
import { AlertTriangle, ChevronDown, Check } from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { usePersistentState } from '../../../hooks/usePersistentState';
import { ApplyToOficiosDialog } from './ApplyToOficiosDialog';
import {
  ALL_GROUPS, BURDEN_GROUPS, CATEGORIES, DEFAULT_PARAMS, LABOR_SCALE, ZONES,
  effectiveGroups, hourCost, hoursPerDay, readApplied, salaryFor, settingsKey, workedHoursPerMonth,
  type BurdenGroup, type BurdenMode, type LaborZone,
} from './laborCost';

interface Saved {
  mode: BurdenMode;
  chosen: Record<BurdenGroup, boolean>;
  month: string;
  zone: LaborZone;
}

const MODES: { id: BurdenMode; label: string; help: string }[] = [
  { id: 'con', label: 'Con cargas sociales', help: 'Personal registrado: incluye todo lo que paga la empresa además del salario.' },
  { id: 'sin', label: 'Sin cargas sociales', help: 'Solo el salario de la escala, sin aportes, aguinaldo ni seguros.' },
  { id: 'elegir', label: 'Elegir cuáles', help: 'Marcá qué querés sumar al salario.' },
];

const SEGMENTS = [
  { key: 'salary', label: 'Salario de la escala', color: 'bg-blue-700' },
  { key: 'extras', label: 'Adicionales y días pagos no trabajados', color: 'bg-blue-300' },
  { key: 'bonusAndCease', label: 'Aguinaldo y Fondo de Cese', color: 'bg-teal-600' },
  { key: 'contributions', label: 'Aportes, obra social y ART', color: 'bg-orange-600' },
] as const;

const money = (n: number) => '$' + Math.round(n).toLocaleString('es-AR');
const decimal = (n: number) => n.toLocaleString('es-AR', { maximumFractionDigits: 1 });
const pct = (n: number) => (n * 100).toLocaleString('es-AR', { maximumFractionDigits: 2 }) + ' %';

export const LaborCostView: React.FC = () => {
  const { activeOrganizationId } = useAuth();
  const [saved, setSaved] = usePersistentState<Saved>(settingsKey(activeOrganizationId), {
    mode: 'con', chosen: { ...ALL_GROUPS }, month: LABOR_SCALE[0].month, zone: 'A',
  });
  const [selected, setSelected] = useState(1);
  const [showAssumptions, setShowAssumptions] = useState(false);
  const [applying, setApplying] = useState(false);
  const [applied, setApplied] = useState(() => readApplied(activeOrganizationId));

  const month = LABOR_SCALE.some(s => s.month === saved.month) ? saved.month : LABOR_SCALE[0].month;
  const scale = LABOR_SCALE.find(s => s.month === month)!;
  const groups = effectiveGroups(saved.mode, saved.chosen);
  const allOn = BURDEN_GROUPS.every(g => groups[g.id]);
  const dayHours = hoursPerDay();
  const monthHours = workedHoursPerMonth();

  const rows = CATEGORIES.map(c => ({ ...c, cost: hourCost(salaryFor(month, saved.zone, c.id), groups) }));
  const sel = rows[selected];
  const update = (patch: Partial<Saved>) => setSaved(prev => ({ ...prev, ...patch }));
  const mode = MODES.find(m => m.id === saved.mode)!;

  return (
    <div className="space-y-5 max-w-6xl">
      <div className="flex flex-wrap items-end gap-4">
        <div className="flex-1 min-w-[260px]">
          <h2 className="text-xl font-bold text-slate-900">Valores UOCRA y cargas</h2>
          <p className="text-sm text-slate-600 mt-1">Cuánto cuesta cada hora de trabajo, según la escala de la UOCRA del mes. Vale para todas tus obras.</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <label className="flex flex-col gap-1 text-xs font-medium text-slate-600">
            Mes de la escala
            <select
              value={month}
              onChange={e => update({ month: e.target.value })}
              className="h-10 min-w-[150px] rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900"
            >
              {LABOR_SCALE.map(s => <option key={s.month} value={s.month}>{s.label}</option>)}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium text-slate-600">
            Zona
            <select
              value={saved.zone}
              onChange={e => update({ zone: e.target.value as LaborZone })}
              className="h-10 min-w-[150px] rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900"
            >
              {ZONES.map(z => <option key={z.id} value={z.id}>{z.label}</option>)}
            </select>
          </label>
        </div>
      </div>

      <section aria-labelledby="cargas-titulo" className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex-1 min-w-[240px]">
            <h3 id="cargas-titulo" className="text-base font-semibold text-slate-900">Cargas sociales</h3>
            <p className="text-sm text-slate-500 mt-1">{mode.help}</p>
          </div>
          <div role="group" aria-label="Cargas sociales" className="flex flex-wrap gap-0.5 rounded-xl bg-slate-100 p-1">
            {MODES.map(m => (
              <button
                key={m.id}
                type="button"
                aria-pressed={saved.mode === m.id}
                onClick={() => update({ mode: m.id })}
                className={`min-h-10 rounded-lg px-3.5 text-sm font-semibold ${
                  saved.mode === m.id ? 'bg-white text-blue-700 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-4 gap-y-2">
          {BURDEN_GROUPS.map(g => (
            <label
              key={g.id}
              className={`flex items-center gap-2.5 min-h-9 text-sm ${saved.mode === 'elegir' ? 'text-slate-900 cursor-pointer' : 'text-slate-500'}`}
            >
              <input
                type="checkbox"
                checked={groups[g.id]}
                disabled={saved.mode !== 'elegir'}
                onChange={() => update({ chosen: { ...saved.chosen, [g.id]: !saved.chosen[g.id] } })}
                className="h-[18px] w-[18px] shrink-0 accent-blue-600"
              />
              <span>{g.label}</span>
            </label>
          ))}
        </div>
        {!allOn && (
          <p className="flex items-start gap-2.5 rounded-lg border border-orange-200 bg-orange-50 px-3 py-2.5 text-sm text-orange-800">
            <AlertTriangle size={18} className="shrink-0 mt-px text-orange-700" aria-hidden="true" />
            <span>
              {saved.mode === 'sin'
                ? 'Sin cargas sociales: sirve para comparar o para un contratista que factura aparte. Con personal sin registrar, la empresa y el comitente quedan expuestos a reclamos y, ante un accidente, no hay ART.'
                : 'Algunas cargas no están incluidas. El costo queda por debajo de lo que paga una empresa con el personal registrado.'}
            </span>
          </p>
        )}
      </section>

      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3">
        <p className="flex-1 min-w-[240px] text-sm text-blue-900">
          {applied
            ? <><Check size={16} className="inline -mt-0.5 mr-1" aria-hidden="true" />Tus oficios usan la escala de {LABOR_SCALE.find(s => s.month === applied.month)?.label.toLowerCase() ?? applied.month}, {applied.mode === 'sin' ? 'sin cargas sociales' : `con cargas (+${Math.round(applied.surcharge * 100)} %)`}, desde el {new Date(applied.appliedAt).toLocaleDateString('es-AR')}.</>
            : 'Los análisis de precios usan el jornal y el % de cargas de tus oficios. Para que tomen estos valores, pasalos a tus oficios.'}
        </p>
        <button
          type="button"
          onClick={() => setApplying(true)}
          className="min-h-10 rounded-lg bg-blue-600 px-4 text-sm font-semibold text-white hover:bg-blue-700"
        >
          Usar estos valores en mis oficios
        </button>
      </div>

      <section aria-label="Costo por categoría" className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
        {rows.map(r => (
          <div key={r.id} className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col gap-2.5">
            <p className="text-sm font-semibold text-slate-700">{r.label}</p>
            <p className="text-2xl font-bold text-slate-900 tabular-nums">
              {money(r.cost.total)} <span className="text-sm font-medium text-slate-500">por hora</span>
            </p>
            <div className="flex flex-col gap-1 text-sm text-slate-600 tabular-nums">
              <span className="flex justify-between"><span>Por jornada ({decimal(dayHours)} h)</span><span className="font-medium text-slate-900">{money(r.cost.total * dayHours)}</span></span>
              <span className="flex justify-between"><span>Por mes ({decimal(monthHours)} h)</span><span className="font-medium text-slate-900">{money(r.cost.total * monthHours)}</span></span>
            </div>
            <span className={`self-start rounded-full px-2.5 py-0.5 text-xs font-semibold ${r.cost.surcharge > 0 ? 'bg-blue-50 text-blue-700' : 'bg-orange-50 text-orange-800'}`}>
              {r.cost.surcharge > 0 ? `+${Math.round(r.cost.surcharge * 100)} % sobre el salario` : 'Solo salario'}
            </span>
          </div>
        ))}
      </section>

      <section aria-labelledby="composicion-titulo" className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center gap-3">
          <h3 id="composicion-titulo" className="flex-1 min-w-[240px] text-base font-semibold text-slate-900">
            De qué se compone una hora de {sel.label.toLowerCase()}
          </h3>
          <div role="group" aria-label="Categoría" className="flex flex-wrap gap-1.5">
            {rows.map((r, k) => (
              <button
                key={r.id}
                type="button"
                aria-pressed={selected === k}
                onClick={() => setSelected(k)}
                className={`min-h-9 rounded-full border px-3 text-sm font-medium ${
                  selected === k ? 'border-blue-600 bg-blue-50 text-blue-700' : 'border-slate-300 bg-white text-slate-600 hover:text-slate-900'
                }`}
              >
                {r.short}
              </button>
            ))}
          </div>
        </div>
        <div
          role="img"
          aria-label={`Hora de ${sel.label}: ` + SEGMENTS.map(s => `${s.label} ${money(sel.cost[s.key])}`).join(', ')}
          className="flex h-7 overflow-hidden rounded-lg bg-slate-100"
        >
          {SEGMENTS.map(s => (
            <div key={s.key} className={`h-full ${s.color}`} style={{ width: `${(sel.cost[s.key] / sel.cost.total) * 100}%` }} />
          ))}
        </div>
        <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {SEGMENTS.map(s => (
            <li key={s.key} className="flex items-start gap-2">
              <span className={`mt-1 h-3 w-3 shrink-0 rounded-sm ${s.color}`} aria-hidden="true" />
              <span className="flex flex-col">
                <span className="text-sm text-slate-600">{s.label}</span>
                <span className="text-[15px] font-semibold text-slate-900 tabular-nums">
                  {money(sel.cost[s.key])} <span className="text-xs font-normal text-slate-500">{Math.round((sel.cost[s.key] / sel.cost.total) * 100)} %</span>
                </span>
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="tabla-titulo" className="bg-white border border-slate-200 rounded-xl p-5 pb-2">
        <h3 id="tabla-titulo" className="text-base font-semibold text-slate-900 mb-2">Todas las categorías, por hora</h3>
        <div className="overflow-x-auto">
          <table className="block sm:table w-full sm:min-w-[640px] text-sm">
            <thead className="hidden sm:table-header-group">
              <tr className="border-b border-slate-200 text-slate-600">
                <th scope="col" className="py-2.5 pr-3 text-left font-semibold">Categoría</th>
                <th scope="col" className="py-2.5 px-3 text-right font-semibold">Salario</th>
                <th scope="col" className="py-2.5 px-3 text-right font-semibold">Adicionales y días pagos</th>
                <th scope="col" className="py-2.5 px-3 text-right font-semibold">Aguinaldo y Fondo de Cese</th>
                <th scope="col" className="py-2.5 px-3 text-right font-semibold">Aportes y ART</th>
                <th scope="col" className="py-2.5 pl-3 text-right font-bold text-slate-900">Total</th>
              </tr>
            </thead>
            <tbody className="block sm:table-row-group tabular-nums">
              {rows.map(r => (
                <tr key={r.id} className="block sm:table-row py-3 sm:py-0 border-b border-slate-100 last:border-0">
                  <th scope="row" className="block sm:table-cell pb-1 sm:py-2.5 sm:pr-3 text-left font-medium text-slate-900">{r.label}</th>
                  <td className="flex justify-between gap-3 py-0.5 sm:table-cell sm:py-2.5 sm:px-3 sm:text-right"><span className="sm:hidden">Salario</span><span>{money(r.cost.salary)}</span></td>
                  <td className="flex justify-between gap-3 py-0.5 sm:table-cell sm:py-2.5 sm:px-3 sm:text-right"><span className="sm:hidden">Adicionales y días pagos</span><span>{money(r.cost.extras)}</span></td>
                  <td className="flex justify-between gap-3 py-0.5 sm:table-cell sm:py-2.5 sm:px-3 sm:text-right"><span className="sm:hidden">Aguinaldo y Fondo de Cese</span><span>{money(r.cost.bonusAndCease)}</span></td>
                  <td className="flex justify-between gap-3 py-0.5 sm:table-cell sm:py-2.5 sm:px-3 sm:text-right"><span className="sm:hidden">Aportes y ART</span><span>{money(r.cost.contributions)}</span></td>
                  <td className="flex justify-between gap-3 py-0.5 sm:table-cell sm:py-2.5 sm:pl-3 sm:text-right font-bold text-slate-900"><span className="sm:hidden">Total</span><span>{money(r.cost.total)}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-500">
          <span>Escala UOCRA, CCT 76/75 · {scale.agreement}, {scale.status}</span>
          <span>Sin IVA, herramientas ni gastos generales</span>
          <button
            type="button"
            aria-expanded={showAssumptions}
            onClick={() => setShowAssumptions(v => !v)}
            className="ml-auto flex items-center gap-1 text-sm font-medium text-blue-600 hover:text-blue-700"
          >
            Ver cómo se calcula <ChevronDown size={16} className={showAssumptions ? 'rotate-180' : ''} aria-hidden="true" />
          </button>
        </div>
        {showAssumptions && (
          <div className="bg-white border border-slate-200 rounded-xl p-5 text-sm text-slate-700 space-y-2">
            <p>Cada concepto se calcula sobre el salario de las horas efectivamente trabajadas, con el método de incidencia de cargas sociales de la Cámara Argentina de la Construcción.</p>
            <ul className="list-disc pl-5 space-y-1">
              <li>Jornada de {DEFAULT_PARAMS.weeklyHours} h semanales; {decimal(monthHours)} h trabajadas por mes, descontando {DEFAULT_PARAMS.holidays} feriados, vacaciones, {DEFAULT_PARAMS.sickDays} días de enfermedad, {DEFAULT_PARAMS.leaveDays} de licencias y {DEFAULT_PARAMS.rainDays} de lluvia por año.</li>
              <li>Asistencia {pct(DEFAULT_PARAMS.attendance)} con {pct(DEFAULT_PARAMS.attendanceCompliance)} de cumplimiento; ropa de trabajo {pct(DEFAULT_PARAMS.clothing)}; días de lluvia pagos al {pct(DEFAULT_PARAMS.rainPaidShare)}.</li>
              <li>Fondo de Cese Laboral {pct(DEFAULT_PARAMS.ceaseFundFirstYear)} (primer año, Ley 22.250).</li>
              <li>Contribuciones {pct(DEFAULT_PARAMS.socialSecurity)}, obra social {pct(DEFAULT_PARAMS.healthInsurance)}, adicional Ley 26.494 {pct(DEFAULT_PARAMS.specialRegime)} y contribución UOCRA {pct(DEFAULT_PARAMS.uocraContribution)} (vigente hasta el 28/02/2027).</li>
              <li>ART {pct(DEFAULT_PARAMS.artRate)} (promedio del sector) más {money(DEFAULT_PARAMS.artFixedMonthly)} fijos por trabajador y por mes.</li>
            </ul>
            <p className="text-slate-500">Son valores de referencia: la alícuota de ART y los días de lluvia dependen de cada empresa y cada obra.</p>
          </div>
        )}
      </div>
      {applying && (
        <ApplyToOficiosDialog
          orgId={activeOrganizationId}
          month={month}
          monthLabel={scale.label}
          zone={saved.zone}
          mode={saved.mode}
          groups={groups}
          onClose={() => { setApplying(false); setApplied(readApplied(activeOrganizationId)); }}
        />
      )}
    </div>
  );
};
