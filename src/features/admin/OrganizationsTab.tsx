import React, { useMemo, useState } from 'react';
import { adminService, AdminOrganization } from './adminService';
import { estadoSuscripcion, fmtFecha, fmtFechaHora, haceCuanto, normalizar } from './adminFormat';
import { Badge, Chip, LoadState, SearchBox, Th, useAdminData, useSort } from './AdminUi';
import { adminUsageService } from './adminUsageService';
import { Dato, Drawer, inputClass, primaryClass } from './AdminDrawer';
import { ActionRow } from './ActionsTab';
import { ActivityList } from './ActivityTab';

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
  const [selId, setSelId] = useState<string | null>(null);

  const rows = data ?? [];
  const sel = rows.find(o => o.organizationId === selId);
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
                  <tr key={o.organizationId} onClick={() => setSelId(o.organizationId)} className="hover:bg-slate-50 cursor-pointer">
                    <td className="px-3 py-2.5">
                      <button className="text-left font-medium text-slate-800">{o.name}</button>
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
      {sel && <OrganizationDrawer org={sel} onClose={() => { setSelId(null); reload(); }} />}
    </LoadState>
  );
};

const OrganizationDrawer: React.FC<{ org: AdminOrganization; onClose: () => void }> = ({ org: o, onClose }) => {
  const est = estadoSuscripcion(o.subscriptionStatus, o.trialEndsAt, o.trialVencido);
  const acciones = useAdminData(() => adminUsageService.listActions(o.organizationId));
  const [dias, setDias] = useState('30');
  const [motivo, setMotivo] = useState('');
  const [nota, setNota] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const run = async (fn: () => Promise<string>) => {
    setBusy(true);
    setMsg(null);
    try { setMsg({ ok: true, text: await fn() }); await acciones.reload(); }
    catch (e) { setMsg({ ok: false, text: e instanceof Error ? e.message : 'No se pudo guardar.' }); }
    finally { setBusy(false); }
  };
  const extender = () => run(async () => {
    const hasta = await adminUsageService.extendTrial(o.organizationId, Number(dias), motivo);
    setMotivo('');
    return `Prueba extendida hasta el ${fmtFecha(hasta)}.`;
  });
  const anotar = () => run(async () => { await adminUsageService.addNote(o.organizationId, nota); setNota(''); return 'Nota guardada.'; });
  const diasOk = Number.isInteger(Number(dias)) && Number(dias) >= 1 && Number(dias) <= 365;
  return (
    <Drawer title={o.name} subtitle={o.ownerEmail ?? 'Sin dueño'} onClose={onClose}>
      <div className="px-5 py-3 space-y-6">
        <dl>
          <Dato label="Suscripción"><Badge tone={est.tone}>{est.label}</Badge></Dato>
          <Dato label="Alta">{fmtFecha(o.createdAt)}</Dato>
          <Dato label="Miembros">{o.miembros}</Dato>
          <Dato label="Obras propias">{o.obras}</Dato>
          <Dato label="Última actividad">{haceCuanto(o.ultimaActividad)}</Dato>
        </dl>
        {msg && <p role="status" className={`text-sm ${msg.ok ? 'text-emerald-700' : 'text-red-700'}`}>{msg.text}</p>}
        {o.subscriptionStatus === 'trialing' && (
          <section className="space-y-2">
            <h3 className="text-sm font-semibold text-slate-700">Extender la prueba</h3>
            <div className="grid grid-cols-[6rem_1fr] gap-2">
              <label className="text-xs text-slate-500">Días<input type="number" min={1} max={365} value={dias} onChange={e => setDias(e.target.value)} className={`${inputClass} mt-1 text-slate-800`} /></label>
              <label className="text-xs text-slate-500">Motivo<input value={motivo} onChange={e => setMotivo(e.target.value)} maxLength={500} className={`${inputClass} mt-1 text-slate-800`} /></label>
            </div>
            <button onClick={extender} disabled={busy || !diasOk || motivo.trim().length < 3} className={primaryClass}>Extender</button>
          </section>
        )}
        <section className="space-y-2">
          <h3 className="text-sm font-semibold text-slate-700">Nota interna</h3>
          <textarea value={nota} onChange={e => setNota(e.target.value)} rows={2} maxLength={2000} aria-label="Nota interna" className={inputClass} />
          <button onClick={anotar} disabled={busy || !nota.trim()} className={primaryClass}>Guardar nota</button>
        </section>
        <section>
          <h3 className="text-sm font-semibold text-slate-700">Notas y acciones</h3>
          <LoadState loading={acciones.loading} error={acciones.error} onRetry={acciones.reload} empty={!acciones.data?.length} emptyText="Sin notas ni acciones.">
            <ul className="divide-y divide-slate-100">{acciones.data?.map(a => <ActionRow key={a.id} action={a} />)}</ul>
          </LoadState>
        </section>
        <section>
          <h3 className="text-sm font-semibold text-slate-700">Actividad</h3>
          <ActivityList organizationId={o.organizationId} compact />
        </section>
      </div>
    </Drawer>
  );
};
