import React, { useMemo, useState } from 'react';
import { adminUsageService, AdminProject } from './adminUsageService';
import { fmtFechaHora, haceCuanto, normalizar } from './adminFormat';
import { ESTADOS_REVISION } from './adminLabels';
import { Badge, Chip, LoadState, SearchBox, Section, Th, useAdminData, useSort } from './AdminUi';
import { Drawer, StatusForm } from './AdminDrawer';
import { AVISOS, Aviso, buildProjectReview, ProjectReview } from './projectReview';

type Filtro = 'sinRevisar' | 'avisos' | 'cambio' | 'pendientes' | 'todas' | 'ejemplo';
const conAvisos = (p: AdminProject) => p.sinCantidad + p.sinPrecio + p.repetidos > 0;
const FILTROS: { id: Filtro; label: string; test: (p: AdminProject) => boolean }[] = [
  { id: 'sinRevisar', label: 'Sin revisar', test: p => !p.esEjemplo && p.items > 0 && !p.reviewStatus },
  { id: 'avisos', label: 'Con avisos', test: p => !p.esEjemplo && conAvisos(p) },
  { id: 'cambio', label: 'Cambiaron después de revisarlas', test: p => p.cambioDespues },
  { id: 'pendientes', label: 'A revisar o con problemas', test: p => p.reviewStatus === 'revisar' || p.reviewStatus === 'con_problemas' },
  { id: 'todas', label: 'Todas', test: p => !p.esEjemplo },
  { id: 'ejemplo', label: 'Obras de ejemplo', test: p => p.esEjemplo },
];
type Col = 'obra' | 'cuenta' | 'items' | 'avisos' | 'cambio';

export const ProjectsTab: React.FC = () => {
  const { data, error, loading, reload } = useAdminData(adminUsageService.listProjects);
  const [q, setQ] = useState('');
  const [filtro, setFiltro] = useState<Filtro>('sinRevisar');
  const [sel, setSel] = useState<AdminProject | null>(null);
  const { data: privacy } = useAdminData(adminUsageService.privacy);
  const rows = data ?? [];
  const filtradas = useMemo(() => {
    const nq = normalizar(q.trim());
    const f = FILTROS.find(x => x.id === filtro)!;
    return rows.filter(p => f.test(p) && (!nq || normalizar(`${p.name} ${p.organizationName ?? ''} ${p.ownerEmail ?? ''}`).includes(nq)));
  }, [rows, q, filtro]);
  const { sorted, key, dir, toggle } = useSort<AdminProject, Col>(filtradas, {
    obra: p => normalizar(p.name), cuenta: p => normalizar(p.organizationName ?? ''), items: p => p.items,
    avisos: p => p.sinCantidad + p.sinPrecio + p.repetidos, cambio: p => p.updatedAt,
  }, 'cambio');

  return (
    <LoadState loading={loading} error={error} onRetry={reload}>
      <div className="space-y-3">
        <SearchBox value={q} onChange={setQ} placeholder="Buscar por obra, empresa o email" />
        <div className="flex flex-wrap gap-2">
          {FILTROS.map(f => <Chip key={f.id} active={filtro === f.id} onClick={() => setFiltro(f.id)} count={rows.filter(f.test).length}>{f.label}</Chip>)}
        </div>
        <div className="bg-white rounded-lg border border-slate-200 overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-slate-500 text-xs">
              <tr>
                <Th label="Obra" active={key === 'obra'} dir={dir} onClick={() => toggle('obra')} />
                <Th label="Cuenta" active={key === 'cuenta'} dir={dir} onClick={() => toggle('cuenta')} />
                <Th label="Ítems" align="right" active={key === 'items'} dir={dir} onClick={() => toggle('items')} />
                <Th label="Avisos" active={key === 'avisos'} dir={dir} onClick={() => toggle('avisos')} />
                <Th label="Último cambio" active={key === 'cambio'} dir={dir} onClick={() => toggle('cambio')} />
                <th className="px-3 py-2.5 text-left font-medium">Revisión</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {sorted.map(p => {
                const est = ESTADOS_REVISION.find(e => e.id === p.reviewStatus);
                return (
                  <tr key={p.projectId} onClick={() => setSel(p)} className="hover:bg-slate-50 cursor-pointer">
                    <td className="px-3 py-2.5"><button className="text-left font-medium text-slate-800">{p.name}</button>{privacy && !privacy.obrasConAceptacion.has(p.projectId) && <span className="ml-2"><Badge tone="muted">No aceptó la política</Badge></span>}<div className="text-xs text-slate-500">{p.status === 'active' ? 'En obra' : 'En presupuesto'}{p.surface ? ` · ${p.surface.toLocaleString('es-AR')} m²` : ''}</div></td>
                    <td className="px-3 py-2.5"><div className="text-slate-700">{p.organizationName ?? '—'}</div><div className="text-xs text-slate-500">{p.ownerEmail}</div></td>
                    <td className="px-3 py-2.5 text-right tabular-nums">{p.items}</td>
                    <td className="px-3 py-2.5">
                      <div className="flex flex-wrap gap-1">
                        {p.sinPrecio > 0 && <Badge tone="bad">{p.sinPrecio} sin precio</Badge>}
                        {p.sinCantidad > 0 && <Badge tone="warn">{p.sinCantidad} sin cantidad</Badge>}
                        {p.repetidos > 0 && <Badge tone="muted">{p.repetidos} repetidos</Badge>}
                      </div>
                    </td>
                    <td className="px-3 py-2.5 whitespace-nowrap text-slate-600" title={fmtFechaHora(p.updatedAt)}>{haceCuanto(p.updatedAt)}</td>
                    <td className="px-3 py-2.5">{est ? <Badge tone={est.tone}>{est.label}</Badge> : <span className="text-slate-400">Sin revisar</span>}{p.cambioDespues && <div className="text-xs text-amber-700 mt-0.5">Cambió después</div>}</td>
                  </tr>
                );
              })}
              {sorted.length === 0 && <tr><td colSpan={6} className="p-8 text-center text-slate-400">Ninguna obra coincide.</td></tr>}
            </tbody>
          </table>
        </div>
        <p className="text-xs text-slate-400">{sorted.length} {sorted.length === 1 ? 'obra' : 'obras'}. Al abrir una, queda anotado en «Registro» quién la vio y cuándo.</p>
      </div>
      {sel && <ProjectDrawer project={sel} onClose={() => setSel(null)} onSaved={reload} />}
    </LoadState>
  );
};

const ProjectDrawer: React.FC<{ project: AdminProject; onClose: () => void; onSaved: () => void }> = ({ project: p, onClose, onSaved }) => {
  const { data, error, loading, reload } = useAdminData(async () => buildProjectReview(await adminUsageService.openProject(p.projectId)));
  const [saved, setSaved] = useState(false);
  const close = () => { onClose(); if (saved) onSaved(); };
  return (
    <Drawer wide title={p.name} subtitle={[p.organizationName, p.ownerEmail].filter(Boolean).join(' · ')} onClose={close}>
      <div className="p-5 space-y-5">
        <StatusForm options={ESTADOS_REVISION} status={p.reviewStatus} note={p.reviewNote}
          onSave={async (s, n) => { await adminUsageService.reviewProject(p.projectId, s, n); setSaved(true); }} />
        <LoadState loading={loading} error={error} onRetry={reload}>{data && <ReviewBody review={data} />}</LoadState>
      </div>
    </Drawer>
  );
};

const ReviewBody: React.FC<{ review: ProjectReview }> = ({ review: r }) => {
  const [soloAvisos, setSoloAvisos] = useState(false);
  const money = (v: number) => v.toLocaleString('es-AR', { style: 'currency', currency: r.currency === 'USD' ? 'USD' : 'ARS', maximumFractionDigits: 0 });
  const s = r.summary;
  const pctOf = (v: number) => `${(v * 100).toLocaleString('es-AR', { maximumFractionDigits: 1 })} %`;
  const marcas = (Object.entries(r.avisos) as [Aviso, number][]).filter(([, n]) => n > 0);
  const filas: [string, number][] = [
    ['Costo directo', s.directCost],
    [`Gastos generales directos (${pctOf(s.businessConfig.ggdPct)})`, s.ggdAmount],
    [`Gastos generales indirectos (${pctOf(s.businessConfig.ggiPct)})`, s.ggiAmount],
    [`Beneficio (${pctOf(s.businessConfig.profitPct)})`, s.profitAmount],
    [`Impuestos (${pctOf(s.businessConfig.taxPct)})`, s.taxAmount],
  ];
  const rubros = r.rubros.map(g => ({ ...g, items: soloAvisos ? g.items.filter(i => i.avisos.length > 0) : g.items })).filter(g => g.items.length > 0);
  return (
    <>
      <div className="grid md:grid-cols-2 gap-5">
        <Section title="Precio">
          <dl className="text-sm space-y-1.5">
            {filas.map(([l, v]) => <div key={l} className="flex justify-between gap-3"><dt className="text-slate-500">{l}</dt><dd className="tabular-nums">{money(v)}</dd></div>)}
            <div className="flex justify-between gap-3 pt-2 border-t border-slate-200 font-semibold text-slate-800"><dt>Precio de venta</dt><dd className="tabular-nums">{money(s.finalSalePrice)}</dd></div>
            {r.surface ? <div className="flex justify-between gap-3 text-slate-500"><dt>Por m² ({r.surface.toLocaleString('es-AR')} m²)</dt><dd className="tabular-nums">{money(s.finalSalePrice / r.surface)}</dd></div> : null}
          </dl>
          {r.margenesPorDefecto && <p className="mt-3 text-xs text-slate-500">La obra no tiene márgenes guardados: se usan los que trae ObraFlow por defecto. Si el usuario los cambió sin guardar los ajustes, puede ver otro total.</p>}
        </Section>
        <Section title="Avisos">
          {marcas.length === 0 ? <p className="text-sm text-slate-500">Sin ítems para revisar.</p> : (
            <ul className="text-sm space-y-1.5">{marcas.map(([k, n]) => <li key={k} className="flex justify-between"><span className="text-slate-600">{AVISOS[k]}</span><span className="tabular-nums font-semibold">{n}</span></li>)}</ul>
          )}
          <p className="mt-3 text-xs text-slate-500">{[r.client && `Cliente: ${r.client}`, r.address].filter(Boolean).join(' · ')}</p>
        </Section>
      </div>
      <label className="inline-flex items-center gap-2 text-sm text-slate-600"><input type="checkbox" checked={soloAvisos} onChange={e => setSoloAvisos(e.target.checked)} /> Solo ítems con avisos</label>
      <div className="border border-slate-200 rounded-lg overflow-x-auto">
        <table className="w-full text-sm min-w-[640px]">
          <thead className="bg-slate-50 text-slate-500 text-xs">
            <tr>
              <th className="px-3 py-2 text-left font-medium">Ítem</th><th className="px-3 py-2 text-right font-medium">Cantidad</th>
              <th className="px-3 py-2 text-right font-medium">Materiales y equipos</th><th className="px-3 py-2 text-right font-medium">Mano de obra</th>
              <th className="px-3 py-2 text-right font-medium">Costo unitario</th><th className="px-3 py-2 text-right font-medium">Costo total</th>
            </tr>
          </thead>
          {rubros.map(g => (
            <tbody key={g.rubro} className="divide-y divide-slate-100 border-t border-slate-200">
              <tr className="bg-slate-50/60"><th colSpan={5} scope="rowgroup" className="px-3 py-2 text-left font-semibold text-slate-700">{g.rubro}</th><td className="px-3 py-2 text-right tabular-nums font-semibold">{money(g.total)}</td></tr>
              {g.items.map(i => (
                <tr key={i.id}>
                  <td className="px-3 py-2"><span className="text-slate-800">{i.name}</span>{i.avisos.length > 0 && <span className="ml-2 inline-flex flex-wrap gap-1">{i.avisos.map(a => <Badge key={a} tone={a === 'repetido' ? 'muted' : a === 'sin_precio' || a === 'tarea_borrada' ? 'bad' : 'warn'}>{AVISOS[a]}</Badge>)}</span>}</td>
                  <td className="px-3 py-2 text-right tabular-nums whitespace-nowrap">{i.quantity.toLocaleString('es-AR')} {i.unit}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{money(i.materiales)}</td><td className="px-3 py-2 text-right tabular-nums">{money(i.manoObra)}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{money(i.unitario)}</td><td className="px-3 py-2 text-right tabular-nums">{money(i.total)}</td>
                </tr>
              ))}
            </tbody>
          ))}
        </table>
        {rubros.length === 0 && <p className="p-6 text-center text-sm text-slate-400">{soloAvisos ? 'Ningún ítem con avisos.' : 'La obra no tiene ítems.'}</p>}
      </div>
    </>
  );
};
