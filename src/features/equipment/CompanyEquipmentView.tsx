import React, { useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { ToolsManager } from '../../../components/ToolsManager';
import { EQUIPMENT } from './equipmentCatalog';
import { isOwned, wearPerDay } from './equipmentCost';
import { NumberField } from './NumberField';
import { useEquipment } from './useEquipmentStore';

const money = (n: number) => `$ ${Math.round(n).toLocaleString('es-AR')}`;

export const CompanyEquipmentView: React.FC = () => {
  const { status, company, saveFailed, setOwned, updateCompany, load, organizationId } = useEquipment();
  const [editing, setEditing] = useState<string | null>(null);

  if (status === 'loading' || status === 'idle') return <p className="text-sm text-slate-600">Cargando máquinas…</p>;
  if (status === 'unavailable') return <ToolsManager />;
  if (status === 'error') {
    return (
      <div className="max-w-2xl space-y-3" role="alert">
        <p className="text-slate-700">No se pudieron cargar tus máquinas.</p>
        <button onClick={() => load(organizationId)} className="min-h-11 px-4 rounded-lg bg-blue-600 text-white font-bold hover:bg-blue-700">Volver a intentar</button>
      </div>
    );
  }

  return (
    <div className="max-w-3xl space-y-5">
      <div>
        <h2 className="text-xl font-bold text-slate-800">Mis máquinas</h2>
        <p className="mt-1 text-slate-600">Marcá las que son tuyas: en tus próximas obras se suma solo el desgaste, no el alquiler. Las obras que ya cargaste no cambian.</p>
      </div>

      {saveFailed && <p role="alert" className="flex gap-2 text-sm text-red-700"><AlertTriangle size={16} className="shrink-0 mt-0.5" /> No se pudo guardar el último cambio. Revisá la conexión y probá de nuevo.</p>}

      <ul className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
        {EQUIPMENT.map(ref => {
          const mine = company[ref.id];
          const owned = isOwned(mine);
          const wear = wearPerDay(ref, mine);
          const price = mine?.purchasePrice ?? ref.price;
          const open = editing === ref.id || (owned && wear === null);
          return (
            <li key={ref.id} className="px-4 py-2">
              <div className="flex items-center gap-3">
                <label className="flex-1 min-w-0 flex items-center gap-3 min-h-11 cursor-pointer">
                  <input type="checkbox" checked={owned} onChange={e => setOwned(ref.id, e.target.checked)} className="h-5 w-5 shrink-0 accent-blue-600" />
                  <span>
                    <span className="block font-bold text-slate-800">{ref.name}</span>
                    <span className="block text-sm text-slate-600 tabular-nums">{price && wear !== null ? <>Cuesta {money(price)} · Desgaste {money(wear)} por día</> : 'Falta el precio de compra'}</span>
                  </span>
                </label>
                {!(owned && wear === null) && (
                  <button onClick={() => setEditing(open ? null : ref.id)} aria-expanded={open} aria-label={`${open ? 'Cerrar' : 'Cambiar precio de'} ${ref.name}`} className="min-h-11 px-2 text-sm font-bold text-blue-700 hover:underline">
                    {open ? 'Listo' : price ? 'Cambiar' : 'Cargar'}
                  </button>
                )}
              </div>
              {open && (
                <div className="grid sm:grid-cols-2 gap-3 pt-2 pb-3 pl-8">
                  <NumberField label="¿Cuánto cuesta comprarla hoy?" prefix="$" value={mine?.purchasePrice ?? ref.price ?? undefined} onSave={purchasePrice => updateCompany(ref.id, { purchasePrice })} />
                  <NumberField label="¿Cuántos días de uso te dura?" suffix="días" value={mine?.lifeDays ?? ref.lifeDays} onSave={lifeDays => updateCompany(ref.id, { lifeDays })} />
                </div>
              )}
            </li>
          );
        })}
      </ul>
      <p className="text-sm text-slate-600">Los precios y la duración son de referencia (diciembre de 2026). Si sabés los tuyos, cambialos.</p>

      <details>
        <summary className="cursor-pointer min-h-11 flex items-center font-bold text-slate-700">Avanzado: equipos con costo por hora</summary>
        <div className="pt-3"><ToolsManager /></div>
      </details>
    </div>
  );
};
