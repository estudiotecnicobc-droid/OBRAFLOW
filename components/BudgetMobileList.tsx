import React, { useState } from 'react';
import { ArrowDown, ArrowUp, ChevronDown, ChevronRight, MoreVertical, PenTool, Plus, Settings, Trash2, Wrench } from 'lucide-react';
import type { BudgetItem, MeasurementSheet, Task } from '../types';
import type { BudgetItemSaleBreakdown } from '../services/budgetItemBreakdown';
import type { RubroIndexEntry } from '../src/features/budgets/components/BudgetRubroIndex';
import { rubroCode, rubroLabel } from '../src/features/budgets/rubroGroups';
import { getQuantitySource } from '../utils/quantitySource';
import { DecimalInput } from './DecimalInput';
import { QuantitySourceBadge } from './QuantitySourceBadge';

export interface BudgetMobileRow {
  item: BudgetItem;
  task: Task;
  unitMatEq: number;
  unitLab: number;
  totalMatEq: number;
  totalLab: number;
  totalItem: number;
}

interface Props {
  sections: { label: string; amount: number; entries: RubroIndexEntry[] }[];
  grouped: Record<string, BudgetMobileRow[]>;
  total: number;
  sale: boolean;
  breakdowns: Record<string, BudgetItemSaleBreakdown>;
  measurementSheets: MeasurementSheet[];
  expandedRubros: Set<string>;
  highlightIds: Set<string>;
  focusItemId: string | null;
  additionalIds: Set<string>;
  onToggleRubro: (rubro: string) => void;
  onAddTask: (rubro: string) => void;
  onQuantity: (item: BudgetItem, quantity: number) => void;
  onMeasure: (itemId: string) => void;
  onMove: (rubro: string, index: number, direction: 'up' | 'down') => void;
  onEdit: (item: BudgetItem) => void;
  onEditApu: (taskId: string) => void;
  onRemove: (itemId: string) => void;
  machinesOf: (taskId: string) => string[];
  onMachines: () => void;
}

const money = (n: number) => `$${n.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const moneyRound = (n: number) => `$${n.toLocaleString('es-AR', { maximumFractionDigits: 0 })}`;

/** Ítems del presupuesto en tarjetas, para pantallas donde la tabla no entra. Scrollea con la página. */
export const BudgetMobileList: React.FC<Props> = ({
  sections, grouped, total, sale, breakdowns, measurementSheets, expandedRubros, highlightIds, focusItemId, additionalIds,
  onToggleRubro, onAddTask, onQuantity, onMeasure, onMove, onEdit, onEditApu, onRemove, machinesOf, onMachines,
}) => {
  const [openId, setOpenId] = useState<string | null>(null);
  // En pantalla táctil es fácil tocar de más: «Eliminar» pide un segundo toque.
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);

  const action = 'flex items-center justify-center gap-1.5 min-h-[44px] rounded-lg border border-slate-200 bg-white text-xs font-bold text-slate-700 active:bg-slate-100 disabled:opacity-40';

  const renderItem = (row: BudgetMobileRow, index: number, rubro: string, count: number) => {
    const { item, task } = row;
    const bd = breakdowns[item.id];
    const unit = sale ? bd?.salePriceUnit ?? 0 : row.unitMatEq + row.unitLab;
    const rowTotal = sale ? bd?.salePriceTotal ?? 0 : row.totalItem;
    const src = getQuantitySource(item, measurementSheets);
    const open = openId === item.id;
    const machines = machinesOf(task.id);
    const mark = focusItemId === item.id ? 'bg-teal-100 ring-2 ring-inset ring-teal-600'
      : highlightIds.has(item.id) ? 'bg-teal-50 ring-2 ring-inset ring-teal-300' : '';

    return (
      <li key={item.id} data-budget-item-id={item.id} className={`scroll-mt-28 px-3 py-2.5 ${mark}`}>
        <div className="flex items-start gap-1">
          <p className="flex-1 min-w-0 text-sm font-medium leading-snug text-slate-800 break-words">
            {task.name}
            {additionalIds.has(item.id) && (
              <span className="ml-1.5 align-middle text-[10px] font-bold uppercase bg-amber-100 text-amber-800 border border-amber-200 px-1.5 py-0.5 rounded">Adicional</span>
            )}
          </p>
          <button
            onClick={() => { setOpenId(open ? null : item.id); setConfirmId(null); }}
            aria-expanded={open}
            aria-label={`Detalle y acciones de ${task.name}`}
            className={`-mt-2 -mr-2 w-11 h-11 shrink-0 flex items-center justify-center rounded-lg ${open ? 'bg-slate-100 text-slate-800' : 'text-slate-500'}`}
          >
            <MoreVertical size={18} />
          </button>
        </div>

        <div className="mt-1.5 flex items-center gap-2">
          {editingId === item.id ? (
            <div className="w-32 shrink-0">
              <DecimalInput
                autoFocus
                aria-label={`Cantidad de ${task.name}`}
                className="h-10 px-2 border-2 border-blue-500 rounded-lg text-base font-bold text-slate-800 outline-none"
                value={item.quantity}
                onValue={n => onQuantity(item, n)}
                onFocus={e => e.currentTarget.select()}
                onBlur={() => setEditingId(null)}
                onKeyDown={e => { if (e.key === 'Enter') setEditingId(null); }}
              />
            </div>
          ) : (
            <button
              onClick={() => (src.kind === 'medido' ? onMeasure(item.id) : setEditingId(item.id))}
              aria-label={`${src.kind === 'medido' ? 'Abrir la planilla de medición' : 'Cambiar la cantidad'} de ${task.name}`}
              className="h-10 px-3 shrink-0 rounded-lg border border-slate-300 bg-white text-sm font-bold text-slate-800 whitespace-nowrap active:bg-blue-50"
            >
              {Number(item.quantity).toLocaleString('es-AR', { maximumFractionDigits: 2 })} <span className="font-medium text-slate-500">{task.unit}</span>
            </button>
          )}
          <div className="flex-1 min-w-0 text-right">
            <div className={`text-sm font-bold tabular-nums ${sale ? 'text-emerald-800' : 'text-slate-900'}`}>{money(rowTotal)}</div>
            <div className="text-xs text-slate-500 tabular-nums">{money(unit)} / {task.unit}</div>
          </div>
        </div>

        {machines.length > 0 && (
          <button onClick={onMachines} className="mt-1 min-h-[40px] w-full flex items-center gap-1.5 text-left text-xs font-bold text-blue-700">
            <Wrench size={14} className="shrink-0" /> <span>{machines.join(', ')}</span>
          </button>
        )}

        {open && (
          <div className="mt-3 space-y-3">
            <dl className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-1 text-xs text-slate-600">
              {!sale && (
                <>
                  <dt>Material y equipos</dt><dd className="text-right font-semibold tabular-nums text-slate-800">{money(row.totalMatEq)}</dd>
                  <dt>Mano de obra</dt><dd className="text-right font-semibold tabular-nums text-slate-800">{money(row.totalLab)}</dd>
                </>
              )}
              {task.code && <><dt>Código</dt><dd className="text-right">{task.code}</dd></>}
              <dt>Origen de la cantidad</dt><dd className="text-right"><QuantitySourceBadge source={src} /></dd>
            </dl>
            <div className="grid grid-cols-2 gap-2">
              <button className={action} onClick={() => onMeasure(item.id)}>Planilla de medición</button>
              <button className={action} onClick={() => onEdit(item)}><Settings size={14} /> Cambiar tarea</button>
              <button className={action} onClick={() => onEditApu(task.id)}><PenTool size={14} /> Editar APU</button>
              <button className={`${action} ${confirmId === item.id ? '!bg-red-700 !border-red-700 !text-white' : '!text-red-700'}`}
                onClick={() => (confirmId === item.id ? onRemove(item.id) : setConfirmId(item.id))}>
                <Trash2 size={14} /> {confirmId === item.id ? 'Confirmar' : 'Eliminar'}
              </button>
              <button className={action} disabled={index === 0} onClick={() => onMove(rubro, index, 'up')}><ArrowUp size={14} /> Subir</button>
              <button className={action} disabled={index === count - 1} onClick={() => onMove(rubro, index, 'down')}><ArrowDown size={14} /> Bajar</button>
            </div>
          </div>
        )}
      </li>
    );
  };

  return (
    <div className="space-y-2">
      {sections.map(section => (
        <React.Fragment key={section.label || 'all'}>
          {section.label && (
            <div className="flex items-baseline justify-between gap-3 px-1 pt-2 text-xs">
              <span className="font-bold text-slate-700">{section.label}</span>
              <span className="shrink-0 tabular-nums text-slate-600">
                {moneyRound(section.amount)} · {total > 0 ? ((section.amount / total) * 100).toFixed(1) : '0.0'}%
              </span>
            </div>
          )}
          {section.entries.map(({ rubro, count, amount }) => {
            const rows = grouped[rubro] || [];
            const expanded = expandedRubros.has(rubro);
            const code = rubroCode(rubro);
            return (
              <section key={rubro} data-rubro-row={rubro} className="scroll-mt-[var(--app-bar,0px)] bg-white border border-slate-200 rounded-xl">
                {/* El encabezado del rubro queda a la vista mientras se recorren sus ítems, debajo de la barra de la obra. */}
                <h3 className="sticky top-[var(--app-bar,0px)] z-10">
                  <button
                    onClick={() => onToggleRubro(rubro)}
                    aria-expanded={expanded}
                    className={`w-full min-h-[48px] flex items-center gap-2 px-3 py-2 bg-slate-800 text-white text-left ${expanded ? 'rounded-t-xl' : 'rounded-xl'}`}
                  >
                    {expanded ? <ChevronDown size={16} className="shrink-0" /> : <ChevronRight size={16} className="shrink-0" />}
                    <span className="flex-1 min-w-0 text-sm font-bold leading-tight">
                      {code !== null && <span className="text-slate-400">{String(code).padStart(2, '0')} </span>}
                      {rubroLabel(rubro).replace(/^\s*-\s*/, '')}
                    </span>
                    <span className="shrink-0 text-right leading-tight">
                      <span className={`block text-sm font-bold tabular-nums ${sale ? 'text-emerald-300' : ''}`}>{moneyRound(amount)}</span>
                      <span className="block text-[11px] text-slate-300">{count === 0 ? 'sin ítems' : `${count} ${count === 1 ? 'ítem' : 'ítems'}`}</span>
                    </span>
                  </button>
                </h3>
                {expanded && (
                  <>
                    <ul className="divide-y divide-slate-100">{rows.map((r, i) => renderItem(r, i, rubro, rows.length))}</ul>
                    <button
                      onClick={() => onAddTask(rubro)}
                      className="w-full min-h-[44px] flex items-center justify-center gap-1.5 border-t border-slate-100 text-sm font-bold text-blue-700 active:bg-blue-50 rounded-b-xl"
                    >
                      <Plus size={15} /> Agregar tarea
                    </button>
                  </>
                )}
              </section>
            );
          })}
        </React.Fragment>
      ))}
    </div>
  );
};
