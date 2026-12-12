import React, { useMemo, useState } from 'react';
import { adminService, AdminOrganization } from './adminService';
import { estadoSuscripcion, fmtFecha, fmtFechaHora, haceCuanto, normalizar } from './adminFormat';
import { Badge, Chip, LoadState, SearchBox, Th, useAdminData, useSort } from './AdminUi';

type Filtro = 'todas' | 'enPrueba' | 'pruebaVencida' | 'sinObra';

const FILTROS: { id: Filtro; label: string; test: (o: AdminOrganization) => boolean }[] = [
  { id: 'todas', label: 'Todas', test: () => true },
  { id: 'enPrueba', label: 'En prueba', test: o => o.subscriptionStatus === 'trialing' && !o.trialVencido },
  { id: 'pruebaVencida', label: 'Prueba vencida', test: o => o.trialVencido },
  { id: 'sinObra', label: 'Sin obra propia', test: o => o.obras === 0 },
];

type Col = 'nombre' | 'alta' | 'miembros' | 'obras' | 'items' | 'actividad';

export const OrganizationsTab: React.FC = () => {
  const { data, error, loading, reload } = useAdminData(adminService.listOrganizations);
  const [q, setQ] = useState('');
  const [filtro, setFiltro] = useState<Filtro>('todas');

  const rows = data ?? [];
  const filtradas = useMemo(() => {
    const nq = normalizar(q.trim());
    const f = FILTROS.find(x => x.id === filtro)!;
    return rows.filter(o => f.test(o) && (!nq || normalizar(`${o.name} ${o.ownerEmail ?? ''}`).includes(nq)));
  }, [rows, q, filtro]);

  const { sorted, key, dir, toggle } = useSort<AdminOrganization, Col>(filtradas, {
    nombre: o => normalizar(o.name),
    alta: o => o.createdAt,
    miembros: o => o.miembros,
    obras: o => o.obras,
    items: o => o.itemsPresupuesto,
    actividad: o => o.ultimaActividad,
  }, 'alta');

  return (
    <LoadState loading={loading} error={error} onRetry={reload}>
      <div className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
          <SearchBox value={q} onChange={setQ} placeholder="Buscar por empresa o email del dueño" />
          <div className="flex flex-wrap gap-2">
            {FILTROS.map(f => (
              <Chip key={f.id} active={filtro === f.id} onClick={() => setFiltro(f.id)} count={rows.filter(f.test).length}>{f.label}</Chip>
            ))}
          </div>
        </div>

        <div className="bg-white rounded-lg border border-slate-200 overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-slate-500 text-xs">
              <tr>
                <Th label="Empresa" active={key === 'nombre'} dir={dir} onClick={() => toggle('nombre')} />
                <Th label="Alta" active={key === 'alta'} dir={dir} onClick={() => toggle('alta')} />
                <Th label="Miembros" align="right" active={key === 'miembros'} dir={dir} onClick={() => toggle('miembros')} />
                <Th label="Obras" align="right" active={key === 'obras'} dir={dir} onClick={() => toggle('obras')} />
                <Th label="Ítems" align="right" active={key === 'items'} dir={dir} onClick={() => toggle('items')} />
                <Th label="Última actividad" active={key === 'actividad'} dir={dir} onClick={() => toggle('actividad')} />
                <th className="px-3 py-2.5 text-left font-medium">Suscripción</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {sorted.map(o => {
                const est = estadoSuscripcion(o.subscriptionStatus, o.trialEndsAt, o.trialVencido);
                return (
                  <tr key={o.organizationId} className="hover:bg-slate-50">
                    <td className="px-3 py-2.5">
                      <div className="font-medium text-slate-800">{o.name}</div>
                      <div className="text-xs text-slate-500">{o.ownerEmail ?? 'Sin dueño'}</div>
                    </td>
                    <td className="px-3 py-2.5 text-slate-600 whitespace-nowrap">{fmtFecha(o.createdAt)}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums">{o.miembros}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums">
                      {o.obras}
                      {o.obrasEjemplo > 0 && <span className="text-xs text-slate-400" title="Obras de ejemplo"> +{o.obrasEjemplo} ej.</span>}
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums">{o.itemsPresupuesto.toLocaleString('es-AR')}</td>
                    <td className="px-3 py-2.5 text-slate-600 whitespace-nowrap" title={fmtFechaHora(o.ultimaActividad)}>{haceCuanto(o.ultimaActividad)}</td>
                    <td className="px-3 py-2.5"><Badge tone={est.tone}>{est.label}</Badge></td>
                  </tr>
                );
              })}
              {sorted.length === 0 && (
                <tr><td colSpan={7} className="p-8 text-center text-slate-400">Ninguna cuenta coincide con la búsqueda.</td></tr>
              )}
            </tbody>
          </table>
        </div>
        <p className="text-xs text-slate-400">
          {sorted.length} de {rows.length} cuentas. «Última actividad» es el último cambio en una obra o en sus ítems de presupuesto.
        </p>
      </div>
    </LoadState>
  );
};
