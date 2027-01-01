import React from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Building2, Clock, FileSpreadsheet, HardHat, LogIn, Users } from 'lucide-react';
import { adminService } from './adminService';
import { fmtFecha, fmtFechaHora, pct } from './adminFormat';
import { Kpi, LoadState, Section, useAdminData } from './AdminUi';
import type { AdminTab } from './AdminConsole';
import type { AdminPending } from './adminUsageService';

const ParaAtender: React.FC<{ pending: AdminPending; onOpen: (t: AdminTab) => void }> = ({ pending: p, onOpen }) => {
  const filas = ([
    ['problemas', p.problemas, p.problemas === 1 ? 'problema informado' : 'problemas informados'],
    ['problemas', p.errores, p.errores === 1 ? 'falla nueva' : 'fallas nuevas'],
    ['obras', p.obrasSinRevisar, p.obrasSinRevisar === 1 ? 'obra sin revisar' : 'obras sin revisar'],
    ['cuentas', p.pruebasVencen7d, p.pruebasVencen7d === 1 ? 'prueba vence en 7 días' : 'pruebas vencen en 7 días'],
  ] as [AdminTab, number, string][]).filter(f => f[1] > 0);
  return (
    <Section title="Para atender">
      {filas.length === 0 ? <p className="text-sm text-slate-500">No hay nada pendiente.</p> : (
        <div className="flex flex-wrap gap-2">
          {filas.map(([tab, n, label]) => (
            <button key={label} onClick={() => onOpen(tab)} className="px-3 py-2 rounded-lg border border-slate-200 hover:border-slate-400 text-sm text-slate-700"><strong className="tabular-nums">{n}</strong> {label}</button>
          ))}
        </div>
      )}
    </Section>
  );
};

export const OverviewTab: React.FC<{ pending: AdminPending | null; onOpen: (t: AdminTab) => void }> = ({ pending, onOpen }) => {
  const { data, error, loading, reload } = useAdminData(adminService.overview);

  const semanas = (data?.altasPorSemana ?? []).map(s => ({ ...s, label: fmtFecha(s.semana).slice(0, 5) }));
  const embudo = data ? [
    { label: 'Se registraron', n: data.embudo.registrados },
    { label: 'Confirmaron el email', n: data.embudo.emailConfirmado },
    { label: 'Crearon una obra propia', n: data.embudo.conObraPropia },
    { label: 'Cargaron 10 ítems o más', n: data.embudo.con10Items },
  ] : [];
  const base = embudo[0]?.n ?? 0;

  return (
    <LoadState loading={loading} error={error} onRetry={reload}>
      {data && (
        <div className="space-y-5">
          {pending && <ParaAtender pending={pending} onOpen={onOpen} />}
          <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3">
            <Kpi icon={Users} label="Usuarios" value={data.usuariosTotal} hint={`+${data.altas7d} en 7 días · +${data.altas30d} en 30`} />
            <Kpi icon={LogIn} label="Iniciaron sesión (7 días)" value={data.ingresos7d} hint={`${data.ingresos1d} hoy · ${data.ingresos30d} en 30 días`} />
            <Kpi icon={Building2} label="Cuentas" value={data.cuentasTotal} hint={`${data.cuentasConObraPropia} con obra propia`} />
            <Kpi icon={HardHat} label="Obras propias" value={data.obrasTotal} hint={`+${data.obras30d} en 30 días · ${data.obrasEjemplo} de ejemplo aparte`} />
            <Kpi icon={FileSpreadsheet} label="Ítems de presupuesto" value={data.itemsPresupuestoTotal.toLocaleString('es-AR')} hint="Sin contar obras de ejemplo" />
            <Kpi icon={Clock} label="Pruebas vigentes" value={data.trialsVigentes} hint={`${data.trialsVencen7d} vencen en 7 días · ${data.trialsVencidos} vencidas · ${data.suscripcionesPagas} pagas`} />
          </div>

          <div className="grid lg:grid-cols-2 gap-5">
            <Section title="Altas por semana (últimas 12)">
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={semanas} margin={{ top: 4, right: 8, left: -20, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                    <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748b' }} tickLine={false} axisLine={false} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} tickLine={false} axisLine={false} />
                    <Tooltip
                      formatter={(v) => [v, 'Altas']}
                      labelFormatter={(l) => `Semana del ${l}`}
                      contentStyle={{ fontSize: 12, borderRadius: 8 }}
                    />
                    <Bar dataKey="altas" fill="#2563eb" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Section>

            <Section title="Embudo de activación">
              <ol className="space-y-3">
                {embudo.map((paso, i) => (
                  <li key={paso.label}>
                    <div className="flex items-baseline justify-between text-sm">
                      <span className="text-slate-600">{i + 1}. {paso.label}</span>
                      <span className="tabular-nums text-slate-800 font-semibold">
                        {paso.n} <span className="text-xs font-normal text-slate-400">{pct(paso.n, base)}</span>
                      </span>
                    </div>
                    <div className="mt-1 h-2.5 bg-slate-100 rounded-full overflow-hidden">
                      <div className="h-full bg-blue-600 rounded-full" style={{ width: base ? `${(paso.n / base) * 100}%` : 0 }} />
                    </div>
                  </li>
                ))}
              </ol>
              <p className="mt-4 text-xs text-slate-500">
                Las obras de ejemplo no cuentan. «Iniciaron sesión» toma el último ingreso con usuario y contraseña;
                quien deja la sesión abierta no figura. El uso real está en «Uso»{pending?.medicionDesde ? `, con datos desde el ${fmtFecha(pending.medicionDesde)}` : ''}.
              </p>
            </Section>
          </div>

          <p className="text-xs text-slate-400">Datos al {fmtFechaHora(data.generado)}</p>
        </div>
      )}
    </LoadState>
  );
};
