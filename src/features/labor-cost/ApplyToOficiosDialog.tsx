import React, { useState } from 'react';
import { X } from 'lucide-react';
import { useERP } from '../../../context/ERPContext';
import { generateId } from '../../../utils/generateId';
import {
  CATEGORIES, appliedKey, guessCategory, hourCost, mappingKey, salaryFor,
  type AppliedRecord, type BurdenGroup, type BurdenMode, type LaborCategory as UocraCategory, type LaborZone,
} from './laborCost';

interface Props {
  orgId: string;
  month: string;
  monthLabel: string;
  zone: LaborZone;
  mode: BurdenMode;
  groups: Record<BurdenGroup, boolean>;
  onClose: () => void;
}

const money = (n: number) => '$' + Math.round(n).toLocaleString('es-AR');
const percent = (n: number) => n.toLocaleString('es-AR', { maximumFractionDigits: 1 }) + ' %';
const round2 = (n: number) => Math.round(n * 100) / 100;

function readMapping(orgId: string): Record<string, UocraCategory | ''> {
  try {
    return JSON.parse(localStorage.getItem(mappingKey(orgId)) ?? '{}');
  } catch {
    return {};
  }
}

export const ApplyToOficiosDialog: React.FC<Props> = ({ orgId, month, monthLabel, zone, mode, groups, onClose }) => {
  const { laborCategories, updateLaborCategory, addLaborCategory } = useERP();
  const [mapping, setMapping] = useState<Record<string, UocraCategory | ''>>(() => {
    const saved = readMapping(orgId);
    return Object.fromEntries(laborCategories.map(lc => [lc.id, lc.id in saved ? saved[lc.id] : (guessCategory(lc.role) ?? '')]));
  });

  const proposal = (cat: UocraCategory) => {
    const r = hourCost(salaryFor(month, zone, cat), groups);
    return { basic: Math.round(r.salary), charges: round2(r.surcharge * 100) };
  };

  const rows = laborCategories.map(lc => {
    const cat = mapping[lc.id];
    return { lc, cat, next: cat ? proposal(cat) : null };
  });
  const toUpdate = rows.filter(r => r.next);

  const remember = (surcharge: number) => {
    const record: AppliedRecord = { month, zone, mode, surcharge, appliedAt: new Date().toISOString() };
    try {
      localStorage.setItem(mappingKey(orgId), JSON.stringify(mapping));
      localStorage.setItem(appliedKey(orgId), JSON.stringify(record));
    } catch {
      // Sin almacenamiento local solo se pierde el recuerdo de la asignación; los oficios se actualizan igual.
    }
  };

  const apply = () => {
    toUpdate.forEach(({ lc, next }) => {
      updateLaborCategory(lc.id, { basicHourlyRate: next!.basic, socialChargesPercent: next!.charges, insurancePercent: 0 });
    });
    remember(hourCost(salaryFor(month, zone, 'oficial'), groups).surcharge);
    onClose();
  };

  const createUocraOficios = () => {
    CATEGORIES.forEach(c => {
      const next = proposal(c.id);
      addLaborCategory({
        id: generateId(), organizationId: orgId, role: c.label, basicHourlyRate: next.basic,
        socialChargesPercent: next.charges, insurancePercent: 0, description: 'CCT 76/75',
      });
    });
    remember(hourCost(salaryFor(month, zone, 'oficial'), groups).surcharge);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4" role="dialog" aria-modal="true" aria-labelledby="aplicar-titulo">
      <div className="w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-xl bg-white shadow-xl">
        <div className="flex items-start gap-3 border-b border-slate-200 p-5">
          <div className="flex-1">
            <h3 id="aplicar-titulo" className="text-lg font-bold text-slate-900">Usar estos valores en mis oficios</h3>
            <p className="mt-1 text-sm text-slate-600">
              Escala de {monthLabel.toLowerCase()}, zona {zone === 'C_AUSTRAL' ? 'C Austral' : zone}, {mode === 'sin' ? 'sin cargas sociales' : mode === 'con' ? 'con cargas sociales' : 'con las cargas elegidas'}.
              Los análisis de precios y los presupuestos toman el jornal y el % de cargas de cada oficio.
            </p>
          </div>
          <button type="button" onClick={onClose} aria-label="Cerrar" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100">
            <X size={18} />
          </button>
        </div>

        {laborCategories.length === 0 ? (
          <div className="space-y-4 p-5 text-sm text-slate-700">
            <p>Todavía no tenés oficios cargados. Podés crear los cuatro de la UOCRA con estos valores y después renombrarlos o sumar otros en «Oficios y cuadrillas».</p>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={onClose} className="min-h-10 rounded-lg border border-slate-300 px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50">Cancelar</button>
              <button type="button" onClick={createUocraOficios} className="min-h-10 rounded-lg bg-blue-600 px-4 text-sm font-semibold text-white hover:bg-blue-700">Crear los 4 oficios</button>
            </div>
          </div>
        ) : (
          <div className="space-y-4 p-5">
            <p className="text-sm text-slate-600">Elegí a qué categoría de la UOCRA corresponde cada oficio. Los que dejes en «No cambiar» quedan como están.</p>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[620px] text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-600">
                    <th scope="col" className="py-2 pr-3 text-left font-semibold">Oficio</th>
                    <th scope="col" className="py-2 px-3 text-left font-semibold">Categoría UOCRA</th>
                    <th scope="col" className="py-2 px-3 text-right font-semibold">Jornal hora</th>
                    <th scope="col" className="py-2 pl-3 text-right font-semibold">% cargas</th>
                  </tr>
                </thead>
                <tbody className="tabular-nums">
                  {rows.map(({ lc, cat, next }) => {
                    const current = (lc.socialChargesPercent || 0) + (lc.insurancePercent || 0);
                    return (
                      <tr key={lc.id} className="border-b border-slate-100 last:border-0">
                        <th scope="row" className="py-2 pr-3 text-left font-medium text-slate-900">{lc.role}</th>
                        <td className="py-2 px-3">
                          <select
                            aria-label={`Categoría UOCRA de ${lc.role}`}
                            value={cat}
                            onChange={e => setMapping(m => ({ ...m, [lc.id]: e.target.value as UocraCategory | '' }))}
                            className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2 text-sm"
                          >
                            <option value="">No cambiar</option>
                            {CATEGORIES.map(c => <option key={c.id} value={c.id}>{c.label}</option>)}
                          </select>
                        </td>
                        <td className="py-2 px-3 text-right">
                          {next ? <><span className="text-slate-400 line-through">{money(lc.basicHourlyRate)}</span> <span className="font-semibold text-slate-900">{money(next.basic)}</span></> : money(lc.basicHourlyRate)}
                        </td>
                        <td className="py-2 pl-3 text-right">
                          {next ? <><span className="text-slate-400 line-through">{percent(current)}</span> <span className="font-semibold text-slate-900">{percent(next.charges)}</span></> : percent(current)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <p className="text-xs text-slate-500">El % de cargas nuevo ya incluye la ART y los seguros, así que el campo «Seguros» de esos oficios queda en 0.</p>
            <div className="flex flex-wrap justify-end gap-2">
              <button type="button" onClick={onClose} className="min-h-10 rounded-lg border border-slate-300 px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50">Cancelar</button>
              <button
                type="button"
                onClick={apply}
                disabled={toUpdate.length === 0}
                className="min-h-10 rounded-lg bg-blue-600 px-4 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-slate-300"
              >
                {toUpdate.length === 1 ? 'Actualizar 1 oficio' : `Actualizar ${toUpdate.length} oficios`}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
