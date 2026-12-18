import React, { useMemo, useState } from 'react';
import { X, FileCheck, Eye } from 'lucide-react';
import { Certificate, CertificateLine, planningHistoryService } from '../../services/planningHistoryService';
import { addCivilDays, todayInBuenosAires } from '../../services/evmCurve';
import { notifyPlanningHistoryChanged } from '../../hooks/usePlanningHistory';

interface Props {
  projectId: string;
  projectStart: string;
  certificates: Certificate[];
  /** Precio unitario vigente de los ítems que no están en la línea base (adicionales). */
  additionalPrices: Record<string, number>;
  /** K de la línea base vigente: 1 si certifica a costo directo (líneas base anteriores). */
  priceFactor?: number;
  onClose: () => void;
  onIssued: (certificateId: string) => void;
}

const money = (v: number) => `$${v.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export const CertificateIssueDialog: React.FC<Props> = ({ projectId, projectStart, certificates, additionalPrices, priceFactor = 1, onClose, onIssued }) => {
  const today = todayInBuenosAires();
  const lastEnd = useMemo(
    (): string | null => {
      const ends = certificates.filter(c => c.status !== 'voided').map(c => c.periodEnd).sort();
      return ends.length ? ends[ends.length - 1] : null;
    },
    [certificates],
  );
  const minStart = lastEnd ? addCivilDays(lastEnd, 1) : projectStart.slice(0, 10);
  const [periodStart, setPeriodStart] = useState(minStart > today ? today : minStart);
  const [periodEnd, setPeriodEnd] = useState(today);
  const [lines, setLines] = useState<CertificateLine[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Una clave por diálogo: si se reintenta la emisión no se duplica el certificado.
  const [idempotencyKey] = useState(() => crypto.randomUUID());

  const totals = useMemo(() => {
    if (!lines) return null;
    const sum = (f: (l: CertificateLine) => number) => lines.reduce((s, l) => s + f(l), 0);
    return {
      previous: sum(l => l.previousAmount),
      cumulative: sum(l => l.cumulativeAmount),
      period: sum(l => l.cumulativeAmount - l.previousAmount),
      additionals: lines.filter(l => l.isAdditional).length,
      changed: lines.filter(l => Math.abs(l.cumulativeAmount - l.previousAmount) >= 0.01).length,
    };
  }, [lines]);

  const validate = () => {
    if (periodEnd < periodStart) return 'La fecha de cierre no puede ser anterior al inicio.';
    if (periodEnd > today) return 'El período no puede terminar en el futuro.';
    if (lastEnd && periodStart <= lastEnd) return `El período tiene que empezar después del ${lastEnd.split('-').reverse().join('/')}.`;
    return null;
  };

  const preview = async () => {
    const v = validate();
    if (v) { setError(v); return; }
    setBusy(true); setError(null);
    try {
      setLines(await planningHistoryService.previewCertificate(projectId, periodEnd, additionalPrices));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally { setBusy(false); }
  };

  const issue = async () => {
    const v = validate();
    if (v) { setError(v); return; }
    setBusy(true); setError(null);
    try {
      const id = await planningHistoryService.issueCertificate({ projectId, periodStart, periodEnd, idempotencyKey, additionalPrices });
      notifyPlanningHistoryChanged(projectId);
      onIssued(id);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby="issue-cert-title">
      <div className="bg-white rounded-2xl shadow-xl max-w-xl w-full p-6 space-y-4 max-h-[90dvh] overflow-y-auto">
        <div className="flex items-start justify-between gap-4">
          <h2 id="issue-cert-title" className="text-xl font-bold text-slate-800 flex items-center gap-2"><FileCheck size={20} className="text-blue-600" /> Emitir certificado N° {certificates.reduce((m, c) => Math.max(m, c.number), 0) + 1}</h2>
          <button onClick={onClose} aria-label="Cerrar" className="text-slate-400 hover:text-slate-700 p-1"><X size={18} /></button>
        </div>
        <p className="text-sm text-slate-600">Se certifica el avance registrado hasta la fecha de cierre, {priceFactor !== 1
          ? <>a precio de venta: los precios de la línea base vigente por su coeficiente K ({priceFactor.toLocaleString('es-AR', { maximumFractionDigits: 4 })}). Los adicionales van a su precio de hoy, con el mismo K.</>
          : <>a los precios de la línea base vigente (costo directo).</>} Una vez emitido no se modifica: si después se corrige una medición, el ajuste entra en el certificado siguiente.</p>
        <p className="text-xs font-bold text-amber-800 bg-amber-50 border border-amber-200 rounded-lg p-2">Durante la beta los certificados son provisionales: documento interno, sin validación contractual.</p>
        <div className="grid grid-cols-2 gap-3">
          <label className="text-xs font-bold text-slate-600">Desde
            <input type="date" value={periodStart} min={minStart} max={today} onChange={e => { setPeriodStart(e.target.value); setLines(null); }}
              className="mt-1 w-full p-2 border border-slate-300 rounded-lg text-sm font-normal" />
          </label>
          <label className="text-xs font-bold text-slate-600">Hasta (cierre)
            <input type="date" value={periodEnd} min={periodStart} max={today} onChange={e => { setPeriodEnd(e.target.value); setLines(null); }}
              className="mt-1 w-full p-2 border border-slate-300 rounded-lg text-sm font-normal" />
          </label>
        </div>

        {totals && (
          <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 text-sm space-y-1">
            <div className="flex justify-between"><span className="text-slate-500">Certificado anterior (acumulado)</span><span className="font-mono">{money(totals.previous)}</span></div>
            <div className="flex justify-between"><span className="text-slate-500">Acumulado al cierre</span><span className="font-mono font-bold">{money(totals.cumulative)}</span></div>
            <div className="flex justify-between border-t border-slate-200 pt-1"><span className="font-bold text-slate-700">Este período</span><span className="font-mono font-bold text-emerald-700">{money(totals.period)}</span></div>
            <p className="text-xs text-slate-500 pt-1">{totals.changed === 1 ? '1 ítem' : `${totals.changed} ítems`} con movimiento{totals.additionals > 0 ? ` · ${totals.additionals === 1 ? '1 adicional' : `${totals.additionals} adicionales`} fuera de la línea base` : ''}.</p>
          </div>
        )}

        {error && <p className="text-sm text-red-600" role="alert">{error}</p>}
        <div className="flex justify-end gap-3 pt-2">
          <button onClick={preview} disabled={busy} className="px-4 py-2.5 rounded-lg border border-slate-300 text-sm font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-2 disabled:opacity-50"><Eye size={16} /> Vista previa</button>
          <button onClick={issue} disabled={busy || !lines} title={!lines ? 'Mirá primero la vista previa' : undefined}
            className="px-4 py-2.5 rounded-lg bg-slate-900 hover:bg-black text-white text-sm font-bold disabled:opacity-40">{busy ? 'Procesando…' : 'Emitir certificado'}</button>
        </div>
      </div>
    </div>
  );
};
