import React, { useMemo } from 'react';
import { ComposedChart, Area, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine } from 'recharts';
import { CheckCircle2, AlertTriangle, Clock, Info, Flag } from 'lucide-react';
import { CurvePoint, CurveSummary } from '../../services/evmCurve';
import { curvaEnPorcentaje, resumirObra, EstadoObra } from '../../services/obraStatus';

interface Props {
  points: CurvePoint[];
  summary: CurveSummary;
  today: string;
  /** Contra qué se compara: la línea base fijada o el cronograma actual. */
  comparadoContra: 'baseline' | 'current';
}

const pct = (v: number) => `${Math.round(v).toLocaleString('es-AR')} %`;
const money = (v: number) => `$ ${Math.round(v).toLocaleString('es-AR')}`;

const TONO: Record<EstadoObra, { caja: string; icono: React.ReactNode }> = {
  al_dia: { caja: 'bg-emerald-50 border-emerald-200 text-emerald-900', icono: <CheckCircle2 size={28} className="text-emerald-600" /> },
  adelantada: { caja: 'bg-emerald-50 border-emerald-200 text-emerald-900', icono: <CheckCircle2 size={28} className="text-emerald-600" /> },
  atrasada: { caja: 'bg-amber-50 border-amber-200 text-amber-900', icono: <AlertTriangle size={28} className="text-amber-600" /> },
  terminada: { caja: 'bg-blue-50 border-blue-200 text-blue-900', icono: <Flag size={28} className="text-blue-600" /> },
  sin_inicio: { caja: 'bg-slate-50 border-slate-200 text-slate-800', icono: <Clock size={28} className="text-slate-500" /> },
  sin_datos: { caja: 'bg-slate-50 border-slate-200 text-slate-800', icono: <Info size={28} className="text-slate-500" /> },
};

export const ObraStatusSummary: React.FC<Props> = ({ points, summary, today, comparadoContra }) => {
  const resumen = useMemo(() => resumirObra({ points, summary, today }), [points, summary, today]);
  const data = useMemo(
    () => curvaEnPorcentaje(points, summary.bac, { fecha: today, plan: summary.plannedPercent, hecho: summary.physicalPercent }),
    [points, summary.bac, summary.plannedPercent, summary.physicalPercent, today],
  );
  const tHoy = useMemo(() => data.find(d => d.fecha === today)?.t ?? null, [data, today]);
  const fmtT = (t: number) => { const d = new Date(t); return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`; };

  const muyAtrasada = resumen.estado === 'atrasada' && resumen.diferencia <= -10;
  const tono = muyAtrasada
    ? { caja: 'bg-red-50 border-red-200 text-red-900', icono: <AlertTriangle size={28} className="text-red-600" /> }
    : TONO[resumen.estado];
  const hayComparacion = resumen.estado !== 'sin_datos';

  return (
    <section className="space-y-4" aria-label="Cómo va la obra">
      <div className={`rounded-xl border p-5 flex items-start gap-4 ${tono.caja}`}>
        <div className="shrink-0 mt-0.5">{tono.icono}</div>
        <div className="space-y-1">
          <h3 className="text-xl font-bold">{resumen.titulo}</h3>
          <p className="text-sm opacity-90">{resumen.detalle}</p>
          {hayComparacion && (
            <p className="text-xs opacity-70">
              Comparado contra {comparadoContra === 'baseline' ? 'el plan fijado (línea base)' : 'el cronograma actual'}.
            </p>
          )}
        </div>
      </div>

      {hayComparacion && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <div className="text-xs font-bold text-slate-500">Debería estar hecho</div>
            <div className="text-3xl font-black text-blue-700 mt-1">{pct(resumen.deberia)}</div>
            <div className="text-xs text-slate-500 mt-1">según el plan, a hoy</div>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <div className="text-xs font-bold text-slate-500">Está hecho</div>
            <div className="text-3xl font-black text-emerald-700 mt-1">{pct(resumen.hecho)}</div>
            <div className="text-xs text-slate-500 mt-1">según el avance cargado</div>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <div className="text-xs font-bold text-slate-500">Diferencia</div>
            <div className={`text-3xl font-black mt-1 ${resumen.diferencia <= -2 ? 'text-amber-700' : 'text-slate-800'}`}>
              {resumen.diferencia > 0 ? '+' : resumen.diferencia < 0 ? '−' : ''}{Math.round(Math.abs(resumen.diferencia))} <span className="text-base font-bold">puntos</span>
            </div>
            <div className="text-xs text-slate-500 mt-1">
              {resumen.diasDeAtraso != null && resumen.diasDeAtraso > 0 && resumen.estado === 'atrasada' ? `≈ ${resumen.diasDeAtraso} días de atraso`
                : resumen.diasDeAtraso != null && resumen.diasDeAtraso < 0 && resumen.estado === 'adelantada' ? `≈ ${-resumen.diasDeAtraso} días de adelanto`
                : 'entre lo hecho y lo previsto'}
            </div>
          </div>
        </div>
      )}

      {data.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex flex-wrap justify-between items-start gap-3 mb-4">
            <div>
              <h3 className="font-bold text-slate-800">Avance de la obra, semana a semana</h3>
              <p className="text-xs text-slate-500">Cuánto de la obra debería estar hecho y cuánto está hecho, acumulado.</p>
            </div>
            <div className="flex gap-4 text-xs font-bold">
              <span className="flex items-center gap-1.5"><span className="w-5 border-t-2 border-dashed border-blue-500" /> Debería estar hecho</span>
              <span className="flex items-center gap-1.5"><span className="w-5 border-t-[3px] border-emerald-500" /> Está hecho</span>
            </div>
          </div>
          <div className="h-[320px]" role="img" aria-label={`Curva de avance: debería estar hecho ${pct(resumen.deberia)}, está hecho ${pct(resumen.hecho)}`}>
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={data} margin={{ top: 16, right: 16, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="colorPlanPct" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.18} />
                    <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis dataKey="t" type="number" scale="time" domain={['dataMin', 'dataMax']} tickFormatter={fmtT} fontSize={10} tickLine={false} axisLine={false} minTickGap={24} />
                <YAxis domain={[0, 100]} ticks={[0, 25, 50, 75, 100]} tickFormatter={v => `${v} %`} fontSize={10} tickLine={false} axisLine={false} width={56} />
                <Tooltip
                  formatter={(value: number | null, name: string) => [value == null ? '—' : pct(value), name]}
                  labelFormatter={(t: number) => (t === tHoy ? `Hoy, ${fmtT(t)}` : `Semana del ${fmtT(t)}`)}
                  contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                />
                {tHoy != null && <ReferenceLine x={tHoy} stroke="#ea580c" strokeDasharray="4 4" label={{ value: 'HOY', position: 'top', fill: '#ea580c', fontSize: 10, fontWeight: 700 }} />}
                <Area type="monotone" dataKey="plan" name="Debería estar hecho" stroke="#3b82f6" strokeWidth={2} strokeDasharray="7 5" fill="url(#colorPlanPct)" />
                <Line type="monotone" dataKey="hecho" name="Está hecho" stroke="#10b981" strokeWidth={3} dot={{ r: 3 }} activeDot={{ r: 6 }} connectNulls={false} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
          <p className="text-xs text-slate-500 mt-3">
            Cada tarea pesa según su costo en el presupuesto: terminar la estructura mueve la curva más que terminar la limpieza.
            La línea verde se arma con el avance que se carga con fecha.
          </p>
        </div>
      )}

      {hayComparacion && (
        <details className="bg-white border border-slate-200 rounded-xl px-5 py-3 text-sm group">
          <summary className="cursor-pointer font-bold text-slate-600 select-none">Detalle técnico (valor ganado)</summary>
          <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-3 mt-3 text-slate-700">
            <div><dt className="text-xs text-slate-500">Presupuesto total (BAC)</dt><dd className="font-mono font-bold">{money(summary.bac)}</dd></div>
            <div><dt className="text-xs text-slate-500">Valor planificado a hoy (PV)</dt><dd className="font-mono font-bold">{money(summary.pvToday)}</dd></div>
            <div><dt className="text-xs text-slate-500">Valor ganado a hoy (EV)</dt><dd className="font-mono font-bold">{money(summary.evToday)}</dd></div>
            <div><dt className="text-xs text-slate-500">Variación de cronograma (SV = EV − PV)</dt><dd className={`font-mono font-bold ${summary.sv < 0 ? 'text-amber-700' : ''}`}>{summary.sv < 0 ? '−' : '+'}{money(Math.abs(summary.sv))}</dd></div>
            <div><dt className="text-xs text-slate-500">Índice de cronograma (SPI = EV / PV)</dt><dd className="font-mono font-bold">{summary.spi == null ? '—' : summary.spi.toFixed(2)}</dd></div>
            <div className="sm:col-span-2 lg:col-span-1 text-xs text-slate-500 self-end">Costo real, CPI y estimado a conclusión: disponibles cuando se carguen los gastos reales de la obra.</div>
          </dl>
        </details>
      )}
    </section>
  );
};
