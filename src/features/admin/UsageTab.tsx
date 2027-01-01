import React, { useState } from 'react';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { CalendarCheck, Clock, Users } from 'lucide-react';
import { adminUsageService, AdminUsage, AdminUsageUser } from './adminUsageService';
import { haceCuanto, pct } from './adminFormat';
import { hechoLabel, pantallaLabel } from './adminLabels';
import { Kpi, LoadState, Section, Th, useAdminData, useSort } from './AdminUi';
import { BarList, Dias, Drawer } from './AdminDrawer';
import { ActivityList } from './ActivityTab';

const duracion = (min: number) => (min < 60 ? `${min} min` : `${Math.floor(min / 60)} h ${min % 60 ? `${min % 60} min` : ''}`.trim());
const dia = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;

export const SerieDiaria: React.FC<{ data: { dia: string; valor: number }[]; nombre: string }> = ({ data, nombre }) => (
  <div className="h-52">
    <ResponsiveContainer width="100%" height="100%">
      <LineChart data={data.map(d => ({ ...d, label: dia(d.dia) }))} margin={{ top: 4, right: 8, left: -20, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
        <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748b' }} tickLine={false} axisLine={false} minTickGap={24} />
        <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} tickLine={false} axisLine={false} />
        <Tooltip formatter={(v) => [v, nombre]} contentStyle={{ fontSize: 12, borderRadius: 8 }} />
        <Line type="linear" dataKey="valor" stroke="#2563eb" strokeWidth={2} dot={false} activeDot={{ r: 4 }} />
      </LineChart>
    </ResponsiveContainer>
  </div>
);

type Col = 'usuario' | 'dias' | 'minutos' | 'items' | 'reportes' | 'ultimo';

const Contenido: React.FC<{ data: AdminUsage }> = ({ data }) => {
  const [sel, setSel] = useState<AdminUsageUser | null>(null);
  const { sorted, key, dir, toggle } = useSort<AdminUsageUser, Col>(data.usuarios, {
    usuario: u => (u.nombre ?? u.email).toLowerCase(), dias: u => u.dias, minutos: u => u.minutos, items: u => u.items, reportes: u => u.reportes, ultimo: u => u.ultimo,
  }, 'ultimo');
  const pantallas = new Map<string, { veces: number; usuarios: number }>();
  for (const p of data.pantallas) {
    const label = pantallaLabel(p.pantalla);
    const prev = pantallas.get(label);
    pantallas.set(label, { veces: (prev?.veces ?? 0) + p.veces, usuarios: Math.max(prev?.usuarios ?? 0, p.usuarios) });
  }
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <Kpi icon={Users} label="Usuarios que la usaron" value={data.activos} />
        <Kpi icon={CalendarCheck} label="Volvieron otro día" value={data.volvieron} hint={pct(data.volvieron, data.activos)} />
        <Kpi icon={Clock} label="Tiempo de uso" value={duracion(data.minutos)} hint="Con la app a la vista y actividad" />
      </div>
      <Section title="Usuarios por día"><SerieDiaria data={data.porDia.map(d => ({ dia: d.dia, valor: d.usuarios }))} nombre="Usuarios" /></Section>
      <div className="grid lg:grid-cols-3 gap-5">
        <Section title="Pantallas más usadas (veces)">
          <BarList rows={[...pantallas].map(([label, p]) => ({ label, value: p.veces, hint: `· ${p.usuarios} us.` })).sort((a, b) => b.value - a.value)} empty="Sin datos todavía." />
        </Section>
        <Section title="Qué hicieron (usuarios)">
          <BarList rows={data.hechos.map(h => ({ label: hechoLabel(h.hecho), value: h.usuarios, hint: `· ${h.cantidad.toLocaleString('es-AR')}` }))} empty="Sin datos todavía." />
        </Section>
        <Section title="Última pantalla de quienes no volvieron">
          <BarList rows={data.abandono.map(a => ({ label: pantallaLabel(a.pantalla), value: a.usuarios }))} empty="Nadie lleva más de 7 días sin volver en este período." />
        </Section>
      </div>
      <div className="bg-white rounded-lg border border-slate-200 overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-slate-500 text-xs">
            <tr>
              <Th label="Usuario" active={key === 'usuario'} dir={dir} onClick={() => toggle('usuario')} />
              <Th label="Días con uso" align="right" active={key === 'dias'} dir={dir} onClick={() => toggle('dias')} />
              <Th label="Tiempo" align="right" active={key === 'minutos'} dir={dir} onClick={() => toggle('minutos')} />
              <Th label="Ítems cargados" align="right" active={key === 'items'} dir={dir} onClick={() => toggle('items')} />
              <Th label="Reportes" align="right" active={key === 'reportes'} dir={dir} onClick={() => toggle('reportes')} />
              <Th label="Último uso" active={key === 'ultimo'} dir={dir} onClick={() => toggle('ultimo')} />
              <th className="px-3 py-2.5 text-left font-medium">Última pantalla</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {sorted.map(u => (
              <tr key={u.userId} onClick={() => setSel(u)} className="hover:bg-slate-50 cursor-pointer">
                <td className="px-3 py-2.5"><button className="text-left"><div className="font-medium text-slate-800">{u.nombre ?? 'Sin nombre'}</div><div className="text-xs text-slate-500">{u.email}</div></button></td>
                <td className="px-3 py-2.5 text-right tabular-nums">{u.dias}</td>
                <td className="px-3 py-2.5 text-right tabular-nums whitespace-nowrap">{duracion(u.minutos)}</td>
                <td className="px-3 py-2.5 text-right tabular-nums">{u.items.toLocaleString('es-AR')}</td>
                <td className="px-3 py-2.5 text-right tabular-nums">{u.reportes}</td>
                <td className="px-3 py-2.5 whitespace-nowrap text-slate-600">{haceCuanto(u.ultimo)}</td>
                <td className="px-3 py-2.5 text-slate-600">{pantallaLabel(u.ultimaPantalla)}</td>
              </tr>
            ))}
            {sorted.length === 0 && <tr><td colSpan={7} className="p-8 text-center text-slate-400">Todavía no hay uso registrado en este período.</td></tr>}
          </tbody>
        </table>
      </div>
      {sel && <Drawer title={sel.nombre ?? sel.email} subtitle={sel.email} onClose={() => setSel(null)}><div className="px-5 py-3"><ActivityList userId={sel.userId} compact /></div></Drawer>}
    </div>
  );
};

const Periodo: React.FC<{ dias: number }> = ({ dias }) => {
  const { data, error, loading, reload } = useAdminData(() => adminUsageService.usage(dias));
  return <LoadState loading={loading} error={error} onRetry={reload}>{data && <Contenido data={data} />}</LoadState>;
};

export const UsageTab: React.FC = () => {
  const [dias, setDias] = useState(30);
  const { data: privacy } = useAdminData(adminUsageService.privacy);
  return (
    <div className="space-y-4">
      <Dias value={dias} onChange={setDias} />
      {privacy && <p className="text-sm text-slate-600">Se mide a quienes aceptaron la política de privacidad vigente: <strong className="tabular-nums">{privacy.aceptaron}</strong> de {privacy.usuarios} usuarios.</p>}
      <Periodo key={dias} dias={dias} />
    </div>
  );
};
