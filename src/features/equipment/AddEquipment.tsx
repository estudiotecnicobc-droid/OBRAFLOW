import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ChevronRight } from 'lucide-react';
import { useERP } from '../../../context/ERPContext';
import type { Material } from '../../../types';
import { generateId } from '../../../utils/generateId';
import { customRental, planAdd, rentalFor } from './addedEquipment';
import { EQUIPMENT, EquipmentRef } from './equipmentCatalog';
import { equipmentService, RentalReference } from './equipmentService';

const money = (n: number) => `$ ${Math.round(n).toLocaleString('es-AR')}`;
const digits = (s: string) => Number(s.replace(/\D/g, '').slice(0, 9)) || 0;
const field = 'mt-1 w-full min-h-11 px-3 rounded-lg border border-slate-300 bg-white text-base text-slate-900 outline-none focus:ring-2 focus:ring-blue-500';
const perLabel = (ref: EquipmentRef) => (ref.rentals[0].unit === 'dia' ? 'por día' : 'por mes');

const Amount: React.FC<{ label: string; value: number; onChange: (n: number) => void; prefix?: boolean }> = ({ label, value, onChange, prefix }) => (
  <label className="block text-sm font-bold text-slate-800">
    {label}
    <input inputMode="numeric" className={field} value={value ? `${prefix ? '$ ' : ''}${value.toLocaleString('es-AR')}` : ''} placeholder={prefix ? '$' : ''} onChange={e => onChange(digits(e.target.value))} />
  </label>
);

/** Sumar una máquina que las tareas no piden: se elige, se dice por cuánto tiempo y queda como ítem del presupuesto. */
export const AddEquipment: React.FC<{ onDone: (addedName?: string) => void }> = ({ onDone }) => {
  const { project, tasks, yieldsIndex, materialsMap, addMaterial, updateMaterial, removeMaterial, addTask, removeTask, addTaskYield, addBudgetItem, updateBudgetItem } = useERP();
  const [catalog, setCatalog] = useState<Record<string, RentalReference> | null>(null);
  const [picked, setPicked] = useState<EquipmentRef | 'custom' | null>(null);
  const [count, setCount] = useState(1);
  const [time, setTime] = useState(1);
  const [name, setName] = useState('');
  const [price, setPrice] = useState(0);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let alive = true;
    equipmentService.listRentals(EQUIPMENT.map(e => e.rentalCode))
      .then(c => { if (alive) setCatalog(c); })
      .catch(e => { console.error('[AddEquipment]', e); if (alive) setCatalog({}); });
    return () => { alive = false; };
  }, []);

  const rentals = useMemo(
    () => new Map(EQUIPMENT.map(ref => [ref.id, rentalFor(ref, materialsMap, catalog ?? {})])),
    [materialsMap, catalog],
  );

  const isCustom = picked === 'custom';
  const monthly = !!picked && !isCustom && (picked as EquipmentRef).rentals[0].unit !== 'dia';
  const cleanName = name.trim().replace(/\s+/g, ' ').slice(0, 80);
  const rental: { material?: Material; reference: RentalReference } | null = !picked ? null
    : isCustom ? (cleanName && price ? { reference: customRental(cleanName, price) } : null)
    : rentals.get((picked as EquipmentRef).id) ?? null;
  const quantity = time * (monthly ? count : 1);

  const save = async () => {
    if (!picked || !rental || quantity <= 0 || saving) return;
    const label = isCustom ? cleanName : (picked as EquipmentRef).name;
    setSaving(true);
    setFailed(false);
    try {
      const plan = planAdd({
        name: label, unit: monthly ? 'mes' : 'día', quantity, ...rental, organizationId: project.organizationId,
        items: project.items, tasks, yieldsIndex, materials: materialsMap, newId: generateId,
      });
      if (plan.kind === 'increase') updateBudgetItem(plan.itemId, { quantity: plan.quantity });
      else {
        const taskId = plan.kind === 'item' ? plan.taskId : plan.task.id;
        if (plan.kind === 'task') {
          if (plan.newMaterial) addMaterial(plan.newMaterial);
          if (plan.price) updateMaterial(plan.price.id, { cost: plan.price.cost });
          try {
            await addTask(plan.task);
          } catch (e) {
            // Nada quedó guardado: se saca también de la pantalla para que reintentar empiece de cero.
            removeTask(plan.task.id);
            if (plan.newMaterial) removeMaterial(plan.newMaterial.id);
            throw e;
          }
          addTaskYield(plan.taskYield);
        }
        await addBudgetItem({ id: generateId(), taskId, quantity, progress: 0 });
      }
      onDone(label);
    } catch (e) {
      console.error('[AddEquipment.save]', e);
      setFailed(true);
      setSaving(false);
    }
  };

  const choose = (next: EquipmentRef | 'custom') => { setPicked(next); setCount(1); setTime(1); setFailed(false); };

  if (!picked) {
    return (
      <div className="space-y-3">
        <button onClick={() => onDone()} className="min-h-11 flex items-center gap-2 font-bold text-blue-700"><ArrowLeft size={18} /> Volver</button>
        <h3 className="text-lg font-bold text-slate-900">¿Qué máquina querés agregar?</h3>
        {!catalog ? <p role="status" className="text-sm text-slate-600">Cargando precios…</p> : (
          <ul className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
            <li>
              <button onClick={() => choose('custom')} className="w-full min-h-12 px-4 flex items-center justify-between gap-3 text-left hover:bg-blue-50 rounded-t-xl">
                <span className="font-bold text-blue-700">Otra que no está en la lista</span>
                <ChevronRight size={18} className="shrink-0 text-slate-500" />
              </button>
            </li>
            {[...EQUIPMENT].sort((a, b) => a.name.localeCompare(b.name, 'es')).map(ref => {
              const r = rentals.get(ref.id);
              return (
                <li key={ref.id}>
                  <button disabled={!r} onClick={() => choose(ref)} className="w-full min-h-12 px-4 flex items-center gap-3 text-left hover:bg-blue-50 disabled:opacity-50">
                    <span className="flex-1 font-bold text-slate-800">{ref.name}</span>
                    <span className="text-sm text-slate-600 tabular-nums">{r ? `${money(r.reference.cost)} ${perLabel(ref)}` : 'Sin precio'}</span>
                    <ChevronRight size={18} className="shrink-0 text-slate-500" />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-4 max-w-md">
      <button onClick={() => setPicked(null)} className="min-h-11 flex items-center gap-2 font-bold text-blue-700"><ArrowLeft size={18} /> Elegir otra</button>
      {isCustom ? (
        <>
          <label className="block text-sm font-bold text-slate-800">
            ¿Qué máquina o herramienta es?
            <input autoFocus className={field} value={name} maxLength={80} placeholder="Por ejemplo: cortadora de cerámicos" onChange={e => setName(e.target.value)} />
          </label>
          <Amount label="¿Cuánto querés cobrar por día?" prefix value={price} onChange={setPrice} />
        </>
      ) : <h3 className="text-lg font-bold text-slate-900">{(picked as EquipmentRef).name}</h3>}
      {monthly && <Amount label={(picked as EquipmentRef).id === 'andamio' ? '¿Cuántos cuerpos?' : '¿Cuántos puntales?'} value={count} onChange={setCount} />}
      <Amount label={monthly ? '¿Cuántos meses?' : '¿Cuántos días la vas a usar?'} value={time} onChange={setTime} />
      {rental && quantity > 0 && (
        <p className="text-slate-700">{isCustom ? 'Suma' : 'Alquilada suma'} <strong className="text-slate-900 tabular-nums">{money(quantity * rental.reference.cost)}</strong>.{!isCustom && ' Después elegís si es tuya o la pone el contratista.'}</p>
      )}
      {failed && <p role="alert" className="text-sm text-red-700">No se pudo agregar. Revisá la conexión y probá de nuevo.</p>}
      <button onClick={save} disabled={!rental || quantity <= 0 || saving} className="w-full min-h-12 rounded-xl bg-blue-600 text-white font-bold hover:bg-blue-700 disabled:opacity-50">
        {saving ? 'Agregando…' : 'Agregar al presupuesto'}
      </button>
    </div>
  );
};
