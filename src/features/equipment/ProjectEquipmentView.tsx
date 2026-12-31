import React, { useMemo } from 'react';
import { AlertTriangle } from 'lucide-react';
import { useERP } from '../../../context/ERPContext';
import { getProjectStage } from '../../../components/ProjectStage';
import { UNIT_DAYS } from './equipmentCatalog';
import { amountLabel, EquipmentSource, EquipmentUse, equipmentUse } from './equipmentCost';
import { NumberField } from './NumberField';
import { useEquipment, useProjectEquipmentContext } from './useEquipmentStore';

const money = (n: number) => `$ ${Math.round(n).toLocaleString('es-AR')}`;

const OPTIONS: { id: EquipmentSource; label: string }[] = [
  { id: 'own', label: 'Ya tengo' },
  { id: 'rent', label: 'Alquilo' },
  { id: 'contractor', label: 'Contratista' },
];

const explain = (use: EquipmentUse, chargeWear: boolean) => {
  if (use.source === 'contractor') return 'Lo pone el contratista: ya está en su precio.';
  if (use.source === 'rent') {
    const per = use.amounts[0].unit === 'dia' ? 'por día' : 'por mes';
    return `Alquiler: ${money(use.rentUnitCost)} ${per}${use.amounts[0].unit === 'm2-mes' ? ' y m²' : ''}.`;
  }
  if (!chargeWear) return 'Es tuyo: no se cobra.';
  if (use.wear === null) return 'Falta el precio de compra. Mientras tanto se cuenta el alquiler.';
  return `Desgaste: ${money(use.wear * UNIT_DAYS.dia)} por día${use.amounts[0].unit === 'dia' ? '' : ' cada uno'}.`;
};

export const ProjectEquipmentView: React.FC<{ onNavigate: (tab: string) => void }> = ({ onNavigate }) => {
  const { project, yieldsIndex, materialsMap } = useERP();
  const { status, saveFailed, updateProject, updateCompany, load, organizationId } = useEquipment();
  const ctx = useProjectEquipmentContext();
  const uses = useMemo(() => equipmentUse(project.items, yieldsIndex, materialsMap, ctx), [project.items, yieldsIndex, materialsMap, ctx]);
  const total = uses.reduce((s, u) => s + u.cost, 0);
  const allRented = uses.reduce((s, u) => s + u.rentCost, 0);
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

  return (
    <div className="max-w-3xl space-y-5">
      <div>
        <h2 className="text-xl font-bold text-slate-800">Máquinas de la obra</h2>
        <p className="mt-1 text-slate-600">¿Quién pone cada una? Elegí y el presupuesto se actualiza solo.</p>
      </div>

      {saveFailed && <p role="alert" className="flex gap-2 text-sm text-red-700"><AlertTriangle size={16} className="shrink-0 mt-0.5" /> No se pudo guardar el último cambio. Revisá la conexión y probá de nuevo.</p>}

      {uses.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
          <p className="text-slate-700">Las tareas de este presupuesto no usan máquinas. Cuando agregues una que sí, aparece acá.</p>
          <button onClick={() => onNavigate('budget')} className="font-bold text-blue-600 hover:underline min-h-11">Ir al presupuesto</button>
        </div>
      ) : (
        <>
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <p className="text-sm text-slate-600">Costo de las máquinas</p>
            <p className="text-3xl font-bold text-slate-900 tabular-nums">{money(total)}</p>
            {Math.round(total) !== Math.round(allRented) && <p className="text-sm text-slate-600">Alquilando todo serían {money(allRented)}.</p>}
          </div>

          {getProjectStage(project.status) === 'works' && (
            <p className="flex gap-2 text-sm text-amber-800"><AlertTriangle size={16} className="shrink-0 mt-0.5" /> El presupuesto ya está aprobado: si cambiás algo acá, cambia su costo.</p>
          )}

          <ul className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
            {uses.map(use => (
              <li key={use.ref.id} className="p-4 space-y-3">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="font-bold text-slate-800">{use.ref.name}</p>
                    <p className="text-sm text-slate-600">{amountLabel(use)}</p>
                  </div>
                  <p className="font-bold text-slate-900 tabular-nums whitespace-nowrap">{money(use.cost)}</p>
                </div>
                <div role="group" aria-label={`Quién pone: ${use.ref.name}`} className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-xl">
                  {OPTIONS.map(o => (
                    <button
                      key={o.id}
                      type="button"
                      aria-pressed={use.source === o.id}
                      onClick={() => choose(use.ref.id, o.id)}
                      className={`min-h-11 px-1 rounded-lg text-sm font-bold transition-colors ${use.source === o.id ? 'bg-blue-600 text-white' : 'text-slate-700 hover:bg-white'}`}
                    >
                      {o.label}
                    </button>
                  ))}
                </div>
                <p className="text-sm text-slate-600">{explain(use, ctx.project.chargeWear)}</p>
                {use.source === 'own' && ctx.project.chargeWear && use.wear === null && (
                  <NumberField label="¿Cuánto cuesta comprarlo hoy?" prefix="$" onSave={purchasePrice => updateCompany(use.ref.id, { purchasePrice })} />
                )}
              </li>
            ))}
          </ul>

          {uses.some(u => u.source === 'own') && (
            <label className="flex items-start gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={ctx.project.chargeWear}
                onChange={e => updateProject(project.id, { chargeWear: e.target.checked })}
                className="mt-1 h-5 w-5 shrink-0 accent-blue-600"
              />
              <span>
                <span className="font-bold text-slate-800">Cobrar el desgaste de lo mío</span>
                <span className="block text-sm text-slate-600">Es lo que conviene guardar por cada día de uso para arreglar la máquina y comprar otra cuando se rompa. No incluye combustible ni discos.</span>
              </span>
            </label>
          )}

          <button onClick={() => onNavigate('company_equipment')} className="min-h-11 font-bold text-blue-600 hover:underline">Marcar todas las que tengo, para mis próximas obras</button>
        </>
      )}
    </div>
  );
};
