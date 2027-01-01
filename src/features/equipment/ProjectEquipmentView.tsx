import React, { useMemo, useState } from 'react';
import { AlertTriangle, Check, Plus, Trash2 } from 'lucide-react';
import { useERP } from '../../../context/ERPContext';
import { getProjectStage } from '../../../components/ProjectStage';
import { AddEquipment } from './AddEquipment';
import { AddedEquipment, addedEquipment } from './addedEquipment';
import { amountLabel, EquipmentSource, equipmentUse, monthlyLabel } from './equipmentCost';
import { NumberField } from './NumberField';
import { useEquipment, useProjectEquipmentContext } from './useEquipmentStore';

const money = (n: number) => `$ ${Math.round(n).toLocaleString('es-AR')}`;
const addedLabel = ({ item: { quantity: n }, unit, equipmentId }: AddedEquipment) =>
  (unit === 'mes' ? monthlyLabel(equipmentId, n) : `${n.toLocaleString('es-AR')} ${n === 1 ? 'día' : 'días'}`);

const OPTIONS: { id: EquipmentSource; label: string }[] = [
  { id: 'own', label: 'Es mía' },
  { id: 'rent', label: 'La alquilo' },
  { id: 'contractor', label: 'Del contratista' },
];

/** Cantidad y «Quitar» de una máquina agregada a mano. */
const AddedControls: React.FC<{ added: AddedEquipment }> = ({ added }) => {
  const { updateBudgetItem, removeBudgetItem } = useERP();
  const [open, setOpen] = useState(false);
  return (
    <div className="text-sm text-slate-600">
      <span>Agregaste {addedLabel(added)}.</span>{' '}
      <button onClick={() => setOpen(o => !o)} aria-expanded={open} aria-label={`Cambiar ${added.name}`} className="min-h-11 px-1 font-bold text-blue-700 hover:underline">{open ? 'Listo' : 'Cambiar'}</button>
      {open && (
        <div className="flex items-end gap-2 pb-1">
          <div className="w-36"><NumberField label={added.unit === 'mes' ? 'Cantidad por un mes' : 'Días de uso'} value={added.item.quantity} onSave={q => q && updateBudgetItem(added.item.id, { quantity: q })} /></div>
          <button onClick={() => removeBudgetItem(added.item.id)} className="min-h-11 px-3 flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white font-bold text-red-700"><Trash2 size={16} /> Quitar</button>
        </div>
      )}
    </div>
  );
};

export const ProjectEquipmentView: React.FC<{ onNavigate: (tab: string) => void; startAdding?: boolean }> = ({ onNavigate, startAdding = false }) => {
  const { project, tasks, yieldsIndex, materialsMap } = useERP();
  const { status, saveFailed, updateProject, updateCompany, load, organizationId } = useEquipment();
  const ctx = useProjectEquipmentContext();
  const [adding, setAdding] = useState(startAdding);
  const [justAdded, setJustAdded] = useState('');
  const uses = useMemo(() => equipmentUse(project.items, yieldsIndex, materialsMap, ctx), [project.items, yieldsIndex, materialsMap, ctx]);
  const added = useMemo(
    () => addedEquipment(project.items, Object.fromEntries(tasks.map(t => [t.id, t])), yieldsIndex, materialsMap),
    [project.items, tasks, yieldsIndex, materialsMap],
  );
  const custom = added.filter(a => !a.equipmentId);
  const total = uses.reduce((s, u) => s + u.costs[u.source], 0) + custom.reduce((s, a) => s + a.item.quantity * a.rentUnitCost, 0);
  const choose = (id: string, source: EquipmentSource) =>
    updateProject(project.id, { choices: { ...ctx.project.choices, [id]: source } });

  if (status === 'loading' || status === 'idle') return <p className="text-sm text-slate-600">Cargando máquinas…</p>;
  if (status !== 'ready') {
    return (
      <div className="max-w-2xl space-y-3" role="alert">
        <p className="text-slate-700">No se pudieron cargar las máquinas. El presupuesto las cuenta como alquiladas.</p>
        <button onClick={() => load(organizationId)} className="min-h-11 px-4 rounded-lg bg-blue-600 text-white font-bold hover:bg-blue-700">Volver a intentar</button>
      </div>
    );
  }
  if (adding) return <AddEquipment onDone={name => { setAdding(false); setJustAdded(name ?? ''); }} />;

  const empty = uses.length === 0 && custom.length === 0;
  const addButton = (
    <button onClick={() => setAdding(true)} className="min-h-11 px-4 shrink-0 flex items-center justify-center gap-2 rounded-xl bg-blue-600 text-white font-bold hover:bg-blue-700"><Plus size={18} /> Agregar máquina</button>
  );

  return (
    <div className="max-w-4xl space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <p className="text-slate-700">Suman al presupuesto <strong className="text-xl text-slate-900 tabular-nums whitespace-nowrap">{money(total)}</strong></p>
        {!empty && addButton}
      </div>

      {justAdded && <p role="status" className="flex gap-2 text-sm font-bold text-emerald-800"><Check size={18} className="shrink-0" /> {justAdded}: ya está en el presupuesto.</p>}
      {saveFailed && <p role="alert" className="flex gap-2 text-sm text-red-700"><AlertTriangle size={16} className="shrink-0 mt-0.5" /> No se pudo guardar el último cambio. Revisá la conexión y probá de nuevo.</p>}
      {getProjectStage(project.status) === 'works' && (
        <p className="flex gap-2 text-sm text-amber-800"><AlertTriangle size={16} className="shrink-0 mt-0.5" /> El presupuesto ya está aprobado: si cambiás algo acá, cambia su costo.</p>
      )}

      {empty ? (
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <p className="text-slate-700">Las tareas de este presupuesto no usan máquinas. Si vas a usar alguna, agregala.</p>
          {addButton}
        </div>
      ) : (
        <>
          {uses.length > 0 && <p className="text-slate-700">Tocá quién pone cada máquina. Abajo de cada opción está lo que suma.</p>}
          <ul className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
            {uses.map(use => {
              const mine = added.filter(a => a.equipmentId === use.ref.id);
              const needsPrice = use.source === 'own' && ctx.project.chargeWear && use.wear === null;
              return (
                <li key={use.ref.id} className="p-3 sm:px-4 grid sm:grid-cols-[minmax(0,1fr)_minmax(0,25rem)] gap-x-4 gap-y-2 sm:items-center">
                  <div>
                    <p className="font-bold text-slate-900">{use.ref.name}</p>
                    <p className="text-sm text-slate-600">{amountLabel(use)}</p>
                    {mine.map(a => <React.Fragment key={a.item.id}><AddedControls added={a} /></React.Fragment>)}
                  </div>
                  <div role="group" aria-label={`Quién pone: ${use.ref.name}`} className="grid grid-cols-3 gap-1.5">
                    {OPTIONS.map(o => {
                      const on = use.source === o.id;
                      const unknown = o.id === 'own' && ctx.project.chargeWear && use.wear === null;
                      return (
                        <button
                          key={o.id}
                          type="button"
                          aria-pressed={on}
                          onClick={() => choose(use.ref.id, o.id)}
                          className={`min-h-14 px-1 py-1.5 rounded-lg border-2 text-center transition-colors ${on ? 'border-blue-600 bg-blue-600 text-white' : 'border-slate-300 bg-white text-slate-800 hover:border-blue-400'}`}
                        >
                          <span className="block text-xs sm:text-sm font-bold whitespace-nowrap">{o.label}</span>
                          <span className="block text-sm tabular-nums whitespace-nowrap">{unknown ? 'Falta precio' : money(use.costs[o.id])}</span>
                        </button>
                      );
                    })}
                  </div>
                  {needsPrice && (
                    <div className="sm:col-span-2 max-w-sm space-y-1">
                      <NumberField label="¿Cuánto cuesta comprarla hoy?" prefix="$" onSave={purchasePrice => updateCompany(use.ref.id, { purchasePrice })} />
                      <p className="text-sm text-slate-600">Mientras tanto se cuenta el alquiler.</p>
                    </div>
                  )}
                </li>
              );
            })}
            {custom.map(a => (
              <li key={a.item.id} className="p-3 sm:px-4 flex items-start justify-between gap-4">
                <div>
                  <p className="font-bold text-slate-900">{a.name}</p>
                  <AddedControls added={a} />
                </div>
                <p className="font-bold text-slate-900 tabular-nums whitespace-nowrap">{money(a.item.quantity * a.rentUnitCost)}</p>
              </li>
            ))}
          </ul>

          {uses.some(u => u.source === 'own') && (
            <label className="flex items-start gap-3 cursor-pointer py-1">
              <input type="checkbox" checked={ctx.project.chargeWear} onChange={e => updateProject(project.id, { chargeWear: e.target.checked })} className="mt-1 h-5 w-5 shrink-0 accent-blue-600" />
              <span>
                <span className="font-bold text-slate-800">Cobrar el desgaste de lo mío</span>
                <span className="block text-sm text-slate-600">Es lo que conviene guardar por cada día de uso para arreglarla y comprar otra cuando se rompa.</span>
              </span>
            </label>
          )}
          <button onClick={() => onNavigate('company_equipment')} className="min-h-11 text-left font-bold text-blue-700 hover:underline">Ver mis máquinas y sus precios</button>
        </>
      )}
    </div>
  );
};
