import { medicionesReemplazadas } from '../../services/avanceRows';
import React, { useEffect, useMemo, useState } from 'react';
import { X, History, Pencil } from 'lucide-react';
import { ProgressEntry, planningHistoryService } from '../../services/planningHistoryService';
import { todayInBuenosAires } from '../../services/evmCurve';
import { notifyPlanningHistoryChanged } from '../../hooks/usePlanningHistory';
import { useERP } from '../../context/ERPContext';

/** Medición mostrada en el historial: de un ítem o de una tarea del plan. */
type HistoryEntry = Pick<ProgressEntry,
  'id' | 'measuredOn' | 'recordedAt' | 'method' | 'quantityDone' | 'cumulativePercent' | 'supersedesEntryId' | 'correctionReason' | 'note'>;

export interface RecordParams {
  measuredOn: string; method: 'percent' | 'quantity'; value: number; note?: string; supersedes?: string; reason?: string;
}

interface Props {
  projectId: string;
  item: { id: string; name: string; unit: string; quantity: number; progress: number };
  entries: HistoryEntry[];
  /** Cómo se guarda la medición; por defecto, en el ítem (record_progress). */
  onRecord?: (params: RecordParams) => Promise<{ progress: number }>;
  title?: string;
  /** Aclaración debajo del título. */
  hint?: string;
  /** Solo 0 % o 100 % (hitos). */
  binary?: boolean;
  canEdit: boolean;
  onClose: () => void;
  /** Avance vigente devuelto por el servidor, para actualizar la pantalla. */
  onSaved: (progress: number) => void;
}

const fmtDate = (d: string) => d.split('-').reverse().join('/');
/** Último «Medido por» elegido en la sesión: la carga siguiente arranca igual. */
let ultimoMetodo: 'percent' | 'quantity' | null = null;
const fmtNum = (v: number) => v.toLocaleString('es-AR', { maximumFractionDigits: 2 });

export const ProgressDialog: React.FC<Props> = ({ projectId, item, entries, onRecord, title, hint, binary, canEdit, onClose, onSaved }) => {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  const today = todayInBuenosAires();
  const { project } = useERP();
  const obraStart = project.id === projectId && project.startDate ? project.startDate.slice(0, 10) : null;
  const canUseQuantity = item.quantity > 0 && !binary;
  const [measuredOn, setMeasuredOn] = useState(today);
  const [method, setMethod] = useState<'percent' | 'quantity'>(canUseQuantity && ultimoMetodo === 'quantity' ? 'quantity' : 'percent');
  const [value, setValue] = useState('');
  const [note, setNote] = useState('');
  const [correcting, setCorrecting] = useState<HistoryEntry | null>(null);
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const superseded = useMemo(() => medicionesReemplazadas(entries), [entries]);
  const history = useMemo(
    () => [...entries].sort((a, b) => (b.measuredOn + b.recordedAt).localeCompare(a.measuredOn + a.recordedAt)),
    [entries],
  );

  const numeric = parseFloat(value.replace(',', '.'));
  const previewPct = method === 'quantity' && canUseQuantity && Number.isFinite(numeric)
    ? Math.min(100, (numeric / item.quantity) * 100) : null;

  const startCorrection = (e: HistoryEntry) => {
    setCorrecting(e);
    setMeasuredOn(e.measuredOn);
    setMethod(e.method === 'quantity' && canUseQuantity ? 'quantity' : 'percent');
    setValue('');
    setReason('');
    setError(null);
  };

  const save = async () => {
    setError(null);
    if (!Number.isFinite(numeric) || numeric < 0) { setError('Ingresá un valor válido.'); return; }
    if (method === 'percent' && numeric > 100) { setError('El avance no puede superar el 100 %.'); return; }
    if (binary && numeric !== 0 && numeric !== 100) { setError('Un hito está cumplido (100 %) o no (0 %).'); return; }
    if (measuredOn > today) { setError('La fecha de medición no puede ser futura.'); return; }
    if (correcting && !reason.trim()) { setError('Indicá el motivo de la corrección.'); return; }
    setSaving(true);
    try {
      const params: RecordParams = {
        measuredOn, method, value: numeric,
        note: note.trim() || undefined,
        supersedes: correcting?.id, reason: correcting ? reason.trim() : undefined,
      };
      const res = onRecord
        ? await onRecord(params)
        : await planningHistoryService.recordProgress({ budgetItemId: item.id, ...params });
      if (!correcting && !binary) ultimoMetodo = method;
      onSaved(res.progress);
      notifyPlanningHistoryChanged(projectId);
      setValue(''); setNote(''); setCorrecting(null); setReason('');
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby="progress-dialog-title">
      <div className="bg-white rounded-2xl shadow-xl max-w-lg w-full max-h-[90dvh] overflow-y-auto">
        <div className="flex items-start justify-between gap-4 p-5 border-b border-slate-100">
          <div>
            <h2 id="progress-dialog-title" className="text-lg font-bold text-slate-800">{title ?? 'Avance de la tarea'}</h2>
            <p className="text-sm text-slate-500">{item.name}{item.quantity > 0 ? ` · ${fmtNum(item.quantity)} ${item.unit}` : ''} · vigente {fmtNum(item.progress)} %</p>
            {hint && <p className="text-xs text-slate-500 mt-1">{hint}</p>}
          </div>
          <button onClick={onClose} aria-label="Cerrar" className="text-slate-400 hover:text-slate-700 p-1"><X size={18} /></button>
        </div>

        {canEdit && (
          <div className="p-5 space-y-3 border-b border-slate-100">
            {correcting && (
              <div className="text-xs bg-amber-50 border border-amber-200 text-amber-800 rounded-lg p-2">
                Corregís la medición del {fmtDate(correcting.measuredOn)} ({fmtNum(correcting.cumulativePercent)} %). La original queda en el historial.
                <button onClick={() => setCorrecting(null)} className="ml-2 underline">Cancelar</button>
              </div>
            )}
            <div className="grid grid-cols-2 gap-3">
              <label className="text-xs font-bold text-slate-600">Fecha de medición
                <input type="date" value={measuredOn} max={today} onChange={e => setMeasuredOn(e.target.value)}
                  className="mt-1 w-full p-2 border border-slate-300 rounded-lg text-sm font-normal" />
              </label>
              <label className="text-xs font-bold text-slate-600">Medido por
                <select value={method} onChange={e => setMethod(e.target.value as 'percent' | 'quantity')}
                  className="mt-1 w-full p-2 border border-slate-300 rounded-lg text-sm font-normal">
                  {canUseQuantity && <option value="quantity">Cantidad ({item.unit})</option>}
                  <option value="percent">Porcentaje</option>
                </select>
              </label>
            </div>
            <label className="block text-xs font-bold text-slate-600">
              {method === 'quantity' ? `Cantidad acumulada ejecutada (${item.unit})` : 'Avance acumulado (%)'}
              <input inputMode="decimal" value={value} onChange={e => setValue(e.target.value)}
                className="mt-1 w-full p-2 border border-slate-300 rounded-lg text-sm font-normal" placeholder={method === 'quantity' ? `de ${fmtNum(item.quantity)}` : binary ? '0 o 100' : '0 a 100'} />
            </label>
            {obraStart && measuredOn < obraStart && (
              <p role="note" className="text-xs bg-amber-50 border border-amber-200 text-amber-800 rounded-lg p-2">
                Esta fecha es anterior al inicio de la obra ({fmtDate(obraStart)}). Se registra igual y cuenta como avance previo al inicio.
              </p>
            )}
            {previewPct != null && <p className="text-xs text-slate-500">Equivale a {fmtNum(previewPct)} %.</p>}
            {correcting ? (
              <label className="block text-xs font-bold text-slate-600">Motivo de la corrección
                <input value={reason} onChange={e => setReason(e.target.value)} className="mt-1 w-full p-2 border border-slate-300 rounded-lg text-sm font-normal" />
              </label>
            ) : (
              <label className="block text-xs font-bold text-slate-600">Nota (opcional)
                <input value={note} onChange={e => setNote(e.target.value)} className="mt-1 w-full p-2 border border-slate-300 rounded-lg text-sm font-normal" />
              </label>
            )}
            {error && <p className="text-sm text-red-600" role="alert">{error}</p>}
            <div className="flex justify-end">
              <button onClick={save} disabled={saving || value === ''}
                className="px-4 py-2.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-bold disabled:opacity-40">
                {saving ? 'Guardando…' : correcting ? 'Guardar corrección' : 'Registrar avance'}
              </button>
            </div>
          </div>
        )}

        <div className="p-5">
          <h3 className="text-sm font-bold text-slate-700 flex items-center gap-2 mb-2"><History size={16} /> Historial</h3>
          {history.length === 0 ? (
            <p className="text-sm text-slate-500">Todavía no hay mediciones registradas.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {history.map(e => {
                const isSuperseded = superseded.has(e.id);
                return (
                  <li key={e.id} className={`py-2 flex items-start gap-3 text-sm ${isSuperseded ? 'opacity-50' : ''}`}>
                    <span className="font-mono text-slate-600 w-20 shrink-0">{fmtDate(e.measuredOn)}</span>
                    <span className={`font-bold w-16 shrink-0 ${isSuperseded ? 'line-through' : 'text-slate-800'}`}>{fmtNum(e.cumulativePercent)} %</span>
                    <span className="flex-1 text-xs text-slate-500">
                      {e.method === 'quantity' && e.quantityDone != null && `${fmtNum(e.quantityDone)} ${item.unit}. `}
                      {e.correctionReason && `Corrección: ${e.correctionReason}. `}
                      {e.note}
                      {isSuperseded && (superseded.get(e.id) === 'corregida' ? ' (corregida)' : ' (reemplazada por otra del mismo día)')}
                    </span>
                    {canEdit && !isSuperseded && (
                      <button onClick={() => startCorrection(e)} className="text-xs text-blue-600 hover:underline flex items-center gap-1 shrink-0"><Pencil size={12} /> Corregir</button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
};
