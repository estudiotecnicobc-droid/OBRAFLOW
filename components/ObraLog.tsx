import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Plus, FileText, Camera, X, Loader2, AlertTriangle, Pencil, NotebookPen, Info } from 'lucide-react';
import { useERP } from '../context/ERPContext';
import { useAuth } from '../context/AuthContext';
import { usePlanningHistory } from '../hooks/usePlanningHistory';
import { PlanningHistoryUnavailable } from '../services/planningHistoryService';
import { projectPlanService } from '../services/projectPlanService';
import { obraLogService } from '../services/obraLogService';
import {
  buildTimeline, CurrentEntry, dayLabel, DELAY_LABEL, DelayReason, KIND_LABEL, ObraLogEntry, ObraLogKind,
  periodSummary, TimelineFilter,
} from '../services/obraLog';
import { buildObraLogPdfHtml, openObraLogPdf } from '../services/obraLogPdf';
import { toLocalDate } from '../services/calculationService';

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const time = (ts: string) => new Date(ts).toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' });
const shortDay = (s: string) => toLocalDate(s).toLocaleDateString('es-AR', { day: 'numeric', month: 'short' }).replace('.', '');

const KIND_CHIP: Record<ObraLogKind, string> = {
  note: 'bg-slate-100 text-slate-700', delay: 'bg-amber-100 text-amber-800', visit: 'bg-violet-100 text-violet-800',
  reception: 'bg-emerald-100 text-emerald-800', incident: 'bg-red-100 text-red-800',
};
const AUTO_DOT = { progress: 'bg-emerald-600', certificate: 'bg-blue-600', baseline: 'bg-slate-500' } as const;
const FILTERS: [TimelineFilter, string][] = [['all', 'Todo'], ['entries', 'Entradas'], ['auto', 'Avance y certificados'], ['delays', 'Demoras'], ['photos', 'Con fotos']];
type Period = 'month' | 'prev' | 'all' | 'custom';

function periodRange(p: Period, today: string, from: string, to: string): [string | null, string | null] {
  const d = toLocalDate(today);
  if (p === 'month') return [iso(new Date(d.getFullYear(), d.getMonth(), 1)), today];
  if (p === 'prev') return [iso(new Date(d.getFullYear(), d.getMonth() - 1, 1)), iso(new Date(d.getFullYear(), d.getMonth(), 0))];
  if (p === 'custom') return [from || null, to || null];
  return [null, null];
}

/** Direcciones firmadas de las fotos que se muestran. */
function usePhotoUrls(paths: string[]) {
  const [urls, setUrls] = useState<Map<string, string>>(new Map());
  const key = paths.join('|');
  useEffect(() => {
    if (paths.length === 0) return;
    let alive = true;
    obraLogService.photoUrls(paths).then(m => { if (alive) setUrls(prev => new Map([...prev, ...m])); }).catch(() => undefined);
    return () => { alive = false; };
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  return urls;
}

export const ObraLog: React.FC<{ onNavigate?: (tab: string) => void }> = ({ onNavigate }) => {
  const { project, tasks: masterTasks } = useERP();
  const { hasPermission, activeOrganization } = useAuth();
  const canWrite = hasPermission(['admin', 'project_manager']);
  const history = usePlanningHistory(project?.id);
  const today = useMemo(() => iso(new Date()), []);

  const [entries, setEntries] = useState<ObraLogEntry[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'unavailable' | 'error'>('loading');
  const [error, setError] = useState<string | null>(null);
  const [tasks, setTasks] = useState<{ id: string; name: string }[]>([]);
  const [filter, setFilter] = useState<TimelineFilter>('all');
  const [period, setPeriod] = useState<Period>('month');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [editing, setEditing] = useState<{ correct?: CurrentEntry } | null>(null);
  const [printing, setPrinting] = useState(false);

  const load = useCallback(async () => {
    if (!project?.id) return;
    try {
      setEntries(await obraLogService.list(project.id));
      setStatus('ready');
    } catch (e) {
      if (e instanceof PlanningHistoryUnavailable) setStatus('unavailable');
      else { setStatus('error'); setError(e instanceof Error ? e.message : String(e)); }
    }
  }, [project?.id]);
  useEffect(() => { setStatus('loading'); load(); }, [load]);
  useEffect(() => {
    if (!project?.id) return;
    projectPlanService.fetch(project.id)
      .then(r => setTasks(r.status === 'ok' ? r.plan.tasks.filter(t => t.kind !== 'milestone').map(t => ({ id: t.id, name: t.name })) : []))
      .catch(() => setTasks([]));
  }, [project?.id]);

  const itemName = useMemo(() => {
    const taskName = new Map((masterTasks ?? []).map(t => [t.id, t.name]));
    const m = new Map((project?.items ?? []).map(i => [i.id, i.name || taskName.get(i.taskId) || i.description || 'Ítem']));
    return (id: string) => m.get(id) ?? 'Ítem';
  }, [project?.items, masterTasks]);
  const [rangeFrom, rangeTo] = periodRange(period, today, from, to);
  const sources = useMemo(() => ({
    entries,
    taskProgress: history.taskEntries,
    itemProgress: history.entries,
    itemName,
    certificates: history.certificates,
    baselines: history.baselines,
  }), [entries, history.taskEntries, history.entries, itemName, history.certificates, history.baselines]);
  const days = useMemo(() => buildTimeline(sources, filter, rangeFrom ?? undefined, rangeTo ?? undefined), [sources, filter, rangeFrom, rangeTo]);
  const summary = useMemo(() => periodSummary(entries, rangeFrom ?? undefined, rangeTo ?? undefined), [entries, rangeFrom, rangeTo]);
  const shownPhotos = useMemo(() => days.flatMap(d => d.items.flatMap(i => (i.type === 'entry' ? i.entry.photoPaths : []))), [days]);
  const photoUrls = usePhotoUrls(shownPhotos);

  const printPdf = async () => {
    setPrinting(true);
    try {
      const all = buildTimeline(sources, 'all', rangeFrom ?? undefined, rangeTo ?? undefined);
      const paths = all.flatMap(d => d.items.flatMap(i => (i.type === 'entry' ? i.entry.photoPaths : [])));
      const urls = paths.length ? await obraLogService.photoUrls(paths) : new Map<string, string>();
      const html = buildObraLogPdfHtml({
        companyName: activeOrganization?.name ?? project?.companyName ?? '',
        projectName: project?.name ?? '', from: rangeFrom, to: rangeTo, days: all, summary, photoUrls: urls, generatedOn: today,
      });
      if (!openObraLogPdf(html)) alert('El navegador bloqueó la ventana del PDF. Permití las ventanas emergentes de ObraFlow y probá de nuevo.');
    } finally {
      setPrinting(false);
    }
  };

  if (!project) return null;
  if (status === 'unavailable') {
    return <p className="p-4 text-sm text-slate-600">La bitácora todavía no está habilitada en esta base de datos.</p>;
  }

  return (
    <div className="space-y-4 max-w-6xl mx-auto">
      <div className="flex flex-wrap items-center gap-3">
        <div>
          <p className="text-xs text-slate-500">{project.name} › Obra</p>
          <h1 className="text-xl font-bold text-slate-800 flex items-center gap-2"><NotebookPen size={20} className="text-blue-600" /> Bitácora</h1>
        </div>
        <div className="md:ml-auto flex flex-wrap gap-2">
          <button onClick={printPdf} disabled={printing || status !== 'ready'}
            className="flex items-center gap-1.5 px-3.5 py-2.5 text-sm font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-50">
            {printing ? <Loader2 size={16} className="animate-spin" /> : <FileText size={16} />} PDF del período
          </button>
          {canWrite && (
            <button onClick={() => setEditing({})} className="hidden md:flex items-center gap-1.5 px-4 py-2.5 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700">
              <Plus size={16} /> Nueva entrada
            </button>
          )}
        </div>
      </div>

      <div className="flex flex-wrap gap-4 items-start">
        <div className="flex-[999_1_560px] min-w-0 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex flex-wrap bg-white border border-slate-200 rounded-lg p-0.5">
              {FILTERS.map(([id, label]) => (
                <button key={id} onClick={() => setFilter(id)} aria-pressed={filter === id}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md ${filter === id ? 'bg-slate-800 text-white' : 'text-slate-600 hover:bg-slate-100'}`}>{label}</button>
              ))}
            </div>
            <label className="sm:ml-auto flex items-center gap-1.5 text-xs text-slate-600">Período
              <select value={period} onChange={e => setPeriod(e.target.value as Period)} className="text-xs px-2 py-1.5 border border-slate-300 rounded-lg bg-white">
                <option value="month">Este mes</option><option value="prev">Mes anterior</option><option value="all">Toda la obra</option><option value="custom">Elegir fechas…</option>
              </select>
            </label>
            {period === 'custom' && (
              <span className="flex items-center gap-1 text-xs text-slate-600">
                <input type="date" aria-label="Desde" value={from} onChange={e => setFrom(e.target.value)} className="px-1.5 py-1 border border-slate-300 rounded-md" />
                a <input type="date" aria-label="Hasta" value={to} onChange={e => setTo(e.target.value)} className="px-1.5 py-1 border border-slate-300 rounded-md" />
              </span>
            )}
          </div>

          {status === 'loading' && <p className="text-sm text-slate-500 flex items-center gap-2"><Loader2 size={14} className="animate-spin" /> Cargando la bitácora…</p>}
          {status === 'error' && <p className="text-sm text-red-700">No se pudo cargar la bitácora: {error}</p>}
          {status === 'ready' && days.length === 0 && (
            <div className="bg-white border border-dashed border-slate-300 rounded-xl p-6 text-sm text-slate-600">
              {entries.length === 0 && history.taskEntries.length === 0
                ? <>Todavía no hay nada en la bitácora. {canWrite ? 'Tocá «Nueva entrada» para registrar lo que pasa en la obra: notas, demoras, visitas, recepciones e incidentes, con fotos.' : ''}</>
                : 'No hay registros con este filtro en el período elegido.'}
            </div>
          )}

          {days.map(day => (
            <section key={day.date} className="space-y-2">
              <div className="flex items-center gap-2 pt-1">
                <h2 className="text-xs font-bold text-slate-700">{dayLabel(day.date)}</h2>
                <span className="flex-1 h-px bg-slate-200" />
              </div>
              {day.items.map(it => it.type === 'auto' ? (
                <div key={`${it.label}-${it.sortKey}-${it.text}`} className="flex items-center gap-2.5 px-3.5 py-2 border border-dashed border-slate-300 rounded-lg bg-slate-50 text-xs">
                  <span className={`w-2 h-2 rounded-full shrink-0 ${AUTO_DOT[it.tone]}`} aria-hidden="true" />
                  <b className="text-slate-700">{it.label}</b>
                  <span className="flex-1 min-w-0 text-slate-600">{it.text}</span>
                  <span className="hidden sm:inline text-[11px] text-slate-500 whitespace-nowrap">automático</span>
                </div>
              ) : (
                <EntryCard key={it.entry.id} entry={it.entry} photoUrls={photoUrls} canWrite={canWrite}
                  onCorrect={() => setEditing({ correct: it.entry })} onPlan={onNavigate ? () => onNavigate('planning') : undefined} />
              ))}
            </section>
          ))}
        </div>

        <aside className="flex-[1_1_260px] space-y-3">
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <h2 className="text-sm font-bold text-slate-800">En el período</h2>
            <div className="grid grid-cols-2 gap-3 mt-2">
              <div><div className="text-xl font-bold">{summary.entries}</div><div className="text-xs text-slate-600">entradas</div></div>
              <div><div className="text-xl font-bold">{summary.photos}</div><div className="text-xs text-slate-600">fotos</div></div>
              <div><div className="text-xl font-bold text-amber-700">{summary.lostDays.toLocaleString('es-AR')}</div><div className="text-xs text-slate-600">días perdidos</div></div>
            </div>
            {summary.lostByReason.length > 0 && (
              <ul className="mt-3 space-y-1 text-xs text-slate-700">
                {summary.lostByReason.map(r => <li key={r.reason} className="flex justify-between"><span>{r.label}</span><b>{r.days.toLocaleString('es-AR')}</b></li>)}
              </ul>
            )}
          </div>
          <div className="flex gap-2 bg-blue-50 border border-blue-100 rounded-xl p-3 text-xs text-blue-900 leading-relaxed">
            <Info size={15} className="shrink-0 mt-0.5" aria-hidden="true" />
            <p>Las entradas no se borran: se corrigen y la anterior queda guardada. La bitácora es un registro de trabajo de la obra; no reemplaza el libro de órdenes de servicio de un contrato.</p>
          </div>
        </aside>
      </div>

      {canWrite && (
        <button onClick={() => setEditing({})}
          className="md:hidden fixed right-4 bottom-5 z-30 flex items-center gap-2 px-5 py-3.5 text-[15px] font-bold text-white bg-blue-600 rounded-full shadow-lg shadow-blue-600/30">
          <Plus size={18} /> Nueva entrada
        </button>
      )}

      {editing && (
        <EntryDialog
          projectId={project.id}
          organizationId={project.organizationId}
          today={today}
          tasks={tasks}
          correct={editing.correct}
          onClose={() => setEditing(null)}
          onSaved={async () => { setEditing(null); await load(); }}
        />
      )}
    </div>
  );
};

const EntryCard: React.FC<{
  entry: CurrentEntry; photoUrls: Map<string, string>; canWrite: boolean; onCorrect: () => void; onPlan?: () => void;
}> = ({ entry, photoUrls, canWrite, onCorrect, onPlan }) => {
  const [showOld, setShowOld] = useState(false);
  return (
    <article className="bg-white border border-slate-200 rounded-xl p-3.5 md:p-4 space-y-2.5">
      <div className="flex flex-wrap items-center gap-2">
        <span className={`text-[11px] font-bold rounded-full px-2.5 py-0.5 ${KIND_CHIP[entry.kind]}`}>{KIND_LABEL[entry.kind]}</span>
        <span className="text-xs text-slate-600">{time(entry.createdAt)} · {entry.authorName ?? 'Sin nombre'}</span>
        {entry.taskName && <span className="text-xs font-semibold text-blue-700">· {entry.taskName}</span>}
        {canWrite && (
          <button onClick={onCorrect} className="ml-auto flex items-center gap-1 px-2 py-1.5 text-[11px] font-semibold text-slate-600 rounded-md hover:bg-slate-100">
            <Pencil size={12} /> Corregir
          </button>
        )}
      </div>
      <p className="text-sm text-slate-800 leading-relaxed whitespace-pre-line">{entry.body}</p>
      {entry.kind === 'delay' && entry.delayReason && (
        <div className="flex flex-wrap items-center gap-2 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 text-xs">
          <b className="text-amber-900">
            {entry.lostDays ? `${entry.lostDays.toLocaleString('es-AR')} ${entry.lostDays === 1 ? 'día perdido' : 'días perdidos'}` : 'Demora'} · {DELAY_LABEL[entry.delayReason].toLowerCase()}
          </b>
          {onPlan && entry.lostDays && canWrite && (
            <button onClick={onPlan} className="ml-auto px-2.5 py-1.5 text-[11px] font-bold text-amber-900 bg-white border border-amber-400 rounded-md hover:bg-amber-100">
              Correr tareas en Planificación
            </button>
          )}
        </div>
      )}
      {entry.photoPaths.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {entry.photoPaths.map((p, i) => {
            const url = photoUrls.get(p);
            return url ? (
              <a key={p} href={url} target="_blank" rel="noreferrer" className="block">
                <img src={url} alt={`Foto ${i + 1} de la entrada`} loading="lazy" className="w-28 h-20 md:w-32 md:h-24 object-cover rounded-lg bg-slate-200" />
              </a>
            ) : <div key={p} className="w-28 h-20 md:w-32 md:h-24 rounded-lg bg-slate-200 animate-pulse" aria-label="Cargando foto" />;
          })}
        </div>
      )}
      {entry.history.length > 0 && (
        <div className="text-[11px] text-slate-500">
          Corregida: {entry.correctionReason} ·{' '}
          <button onClick={() => setShowOld(s => !s)} className="text-blue-700 hover:underline">{showOld ? 'ocultar' : 'ver'} {entry.history.length === 1 ? 'la anterior' : `las ${entry.history.length} anteriores`}</button>
          {showOld && (
            <ul className="mt-1.5 space-y-1">
              {entry.history.map(h => (
                <li key={h.id} className="pl-2 border-l-2 border-slate-200 line-through decoration-slate-300">
                  {shortDay(h.entryDate)} · {KIND_LABEL[h.kind]}: {h.body}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </article>
  );
};

const field = 'w-full px-3 py-2.5 text-[15px] border border-slate-300 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-blue-200';

const EntryDialog: React.FC<{
  projectId: string; organizationId: string; today: string; tasks: { id: string; name: string }[];
  correct?: CurrentEntry; onClose: () => void; onSaved: () => void;
}> = ({ projectId, organizationId, today, tasks, correct, onClose, onSaved }) => {
  const [kind, setKind] = useState<ObraLogKind>(correct?.kind ?? 'note');
  const [entryDate, setEntryDate] = useState(correct?.entryDate ?? today);
  const [body, setBody] = useState(correct?.body ?? '');
  const [delayReason, setDelayReason] = useState<DelayReason>(correct?.delayReason ?? 'rain');
  const [lostDays, setLostDays] = useState<string>(correct?.lostDays != null ? String(correct.lostDays) : '1');
  const [taskId, setTaskId] = useState(correct?.taskId ?? '');
  const [photos, setPhotos] = useState<{ path: string; preview: string; mine: boolean }[]>(
    () => (correct?.photoPaths ?? []).map(p => ({ path: p, preview: '', mine: false })),
  );
  const [uploading, setUploading] = useState(0);
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const existingUrls = usePhotoUrls(correct?.photoPaths ?? []);

  const addFiles = async (files: FileList | null) => {
    if (!files) return;
    const list = Array.from(files).slice(0, Math.max(0, 6 - photos.length));
    for (const file of list) {
      setUploading(u => u + 1);
      try {
        const path = await obraLogService.uploadPhoto(organizationId, projectId, file);
        setPhotos(p => [...p, { path, preview: URL.createObjectURL(file), mine: true }]);
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e));
      } finally {
        setUploading(u => u - 1);
      }
    }
  };
  const removePhoto = (path: string) => {
    const ph = photos.find(p => p.path === path);
    setPhotos(p => p.filter(x => x.path !== path));
    if (ph?.mine) obraLogService.discardPhotos([path]).catch(() => undefined);
  };
  const cancel = () => {
    const mine = photos.filter(p => p.mine).map(p => p.path);
    if (mine.length) obraLogService.discardPhotos(mine).catch(() => undefined);
    onClose();
  };
  const save = async () => {
    setError(null);
    if (!body.trim()) { setError('Escribí qué pasó.'); return; }
    if (correct && !reason.trim()) { setError('Indicá el motivo de la corrección.'); return; }
    const days = Number(String(lostDays).replace(',', '.'));
    if (kind === 'delay' && lostDays.trim() !== '' && (!Number.isFinite(days) || days <= 0 || days > 365)) {
      setError('Los días perdidos tienen que ser un número mayor que 0.'); return;
    }
    setSaving(true);
    try {
      await obraLogService.record({
        projectId, entryDate, kind, body: body.trim(),
        delayReason: kind === 'delay' ? delayReason : null,
        lostDays: kind === 'delay' && lostDays.trim() !== '' ? Math.round(days * 10) / 10 : null,
        taskId: taskId || null,
        photoPaths: photos.map(p => p.path),
        supersedes: correct?.id ?? null,
        reason: correct ? reason.trim() : null,
      });
      onSaved();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-end md:items-center justify-center" onClick={cancel}>
      <div role="dialog" aria-modal="true" aria-labelledby="obra-log-title"
        className="bg-white w-full md:max-w-lg max-h-[94vh] flex flex-col rounded-t-2xl md:rounded-2xl shadow-xl" onClick={e => e.stopPropagation()}>
        <div className="flex items-center gap-2 px-4 py-3 border-b border-slate-100">
          <h3 id="obra-log-title" className="flex-1 text-base font-bold text-slate-800">{correct ? 'Corregir entrada' : 'Nueva entrada'}</h3>
          <button onClick={cancel} className="p-2 -m-1 text-slate-500 hover:text-slate-700" aria-label="Cerrar"><X size={18} /></button>
        </div>
        <div className="p-4 space-y-4 overflow-y-auto text-sm">
          <div className="space-y-1.5">
            <span className="block text-xs font-bold text-slate-800">Tipo</span>
            <div className="flex flex-wrap gap-1.5">
              {(Object.keys(KIND_LABEL) as ObraLogKind[]).map(k => (
                <button key={k} type="button" onClick={() => setKind(k)} aria-pressed={kind === k}
                  className={`px-3 py-2 text-[13px] font-semibold rounded-full border ${kind === k ? 'bg-slate-800 border-slate-800 text-white' : 'bg-white border-slate-300 text-slate-700'}`}>
                  {KIND_LABEL[k]}
                </button>
              ))}
            </div>
          </div>
          <label className="block space-y-1.5">
            <span className="block text-xs font-bold text-slate-800">Qué pasó</span>
            <textarea rows={4} value={body} onChange={e => setBody(e.target.value)} maxLength={4000} className={`${field} resize-y`}
              placeholder={kind === 'delay' ? 'Por ejemplo: llovió toda la mañana y no se pudo hormigonar.' : kind === 'reception' ? 'Qué llegó, cuánto y el número de remito.' : 'Lo que pasó en la obra.'} />
          </label>
          {kind === 'delay' && (
            <div className="flex gap-2">
              <label className="flex-1 space-y-1.5">
                <span className="block text-xs font-bold text-slate-800">Motivo</span>
                <select value={delayReason} onChange={e => setDelayReason(e.target.value as DelayReason)} className={field}>
                  {(Object.keys(DELAY_LABEL) as DelayReason[]).map(r => <option key={r} value={r}>{DELAY_LABEL[r]}</option>)}
                </select>
              </label>
              <label className="w-28 space-y-1.5">
                <span className="block text-xs font-bold text-slate-800">Días perdidos</span>
                <input inputMode="decimal" value={lostDays} onChange={e => setLostDays(e.target.value)} className={`${field} text-center font-bold`} />
              </label>
            </div>
          )}
          <div className="flex gap-2">
            {tasks.length > 0 && (
              <label className="flex-1 min-w-0 space-y-1.5">
                <span className="block text-xs font-bold text-slate-800">Tarea <span className="font-normal text-slate-500">(opcional)</span></span>
                <select value={taskId} onChange={e => setTaskId(e.target.value)} className={field}>
                  <option value="">— Ninguna</option>
                  {tasks.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
                </select>
              </label>
            )}
            <label className="w-40 space-y-1.5">
              <span className="block text-xs font-bold text-slate-800">Fecha</span>
              <input type="date" max={today} value={entryDate} onChange={e => setEntryDate(e.target.value)} className={field} />
            </label>
          </div>
          <div className="space-y-1.5">
            <span className="block text-xs font-bold text-slate-800">Fotos <span className="font-normal text-slate-500">(hasta 6, se achican antes de subir)</span></span>
            <div className="grid grid-cols-3 gap-2">
              {photos.map((p, i) => {
                const src = p.preview || existingUrls.get(p.path);
                return (
                  <div key={p.path} className="relative aspect-square rounded-xl bg-slate-200 overflow-hidden">
                    {src && <img src={src} alt={`Foto ${i + 1}`} className="w-full h-full object-cover" />}
                    <button type="button" onClick={() => removePhoto(p.path)} aria-label={`Quitar foto ${i + 1}`}
                      className="absolute top-1 right-1 w-8 h-8 flex items-center justify-center rounded-full bg-slate-900/70 text-white"><X size={14} /></button>
                  </div>
                );
              })}
              {Array.from({ length: uploading }).map((_, i) => (
                <div key={`up${i}`} className="aspect-square rounded-xl bg-slate-100 flex items-center justify-center"><Loader2 size={18} className="animate-spin text-slate-500" /></div>
              ))}
              {photos.length + uploading < 6 && (
                <button type="button" onClick={() => fileRef.current?.click()}
                  className="aspect-square rounded-xl border-2 border-dashed border-blue-300 bg-blue-50 text-blue-700 text-xs font-bold flex flex-col items-center justify-center gap-1">
                  <Camera size={22} /> Sacar o elegir
                </button>
              )}
            </div>
            <input ref={fileRef} type="file" accept="image/*" multiple className="hidden"
              onChange={e => { addFiles(e.target.files); e.target.value = ''; }} />
          </div>
          {correct && (
            <label className="block space-y-1.5">
              <span className="block text-xs font-bold text-slate-800">Motivo de la corrección</span>
              <input value={reason} onChange={e => setReason(e.target.value)} className={field} placeholder="Por ejemplo: faltaba el resultado de la inspección." />
            </label>
          )}
          <p className="text-[11px] text-slate-500 leading-snug">Queda con tu nombre, la fecha y la hora. Después se puede corregir, pero no borrar.</p>
          {error && <p className="flex gap-1.5 text-xs text-red-700"><AlertTriangle size={14} className="shrink-0" /> {error}</p>}
        </div>
        <div className="border-t border-slate-100 px-4 py-3 flex justify-end gap-2 bg-slate-50 rounded-b-2xl">
          <button onClick={cancel} className="px-4 py-2.5 text-sm font-semibold text-slate-600 bg-white border border-slate-200 rounded-lg hover:bg-slate-100">Cancelar</button>
          <button onClick={save} disabled={saving || uploading > 0}
            className="flex-1 md:flex-none flex items-center justify-center gap-1.5 px-4 py-2.5 text-sm font-bold text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-50">
            {saving && <Loader2 size={15} className="animate-spin" />} {correct ? 'Guardar corrección' : 'Guardar entrada'}
          </button>
        </div>
      </div>
    </div>
  );
};
